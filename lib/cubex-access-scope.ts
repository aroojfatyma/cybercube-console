import { NextRequest } from "next/server"
import { safeFetchWithAuth } from "@/lib/api-utils"

export type CubexAccessScope = {
  isInternalOrSystem: boolean
  allowedOrgIds: string[]
}

type ScopeCacheEntry = {
  expiresAt: number
  value?: CubexAccessScope
  inFlight?: Promise<CubexAccessScope>
}

const SCOPE_TTL_MS = 5 * 60_000
const scopeCache = new Map<string, ScopeCacheEntry>()
let lastPruneAt = 0

function toStringOrgId(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim()
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  return null
}

export function normalizeOrgId(value: string | null | undefined): string {
  return String(value ?? "").replace(/-/g, "").toLowerCase()
}

function extractArrayData(data: unknown): unknown[] {
  if (Array.isArray(data)) return data
  if (data && typeof data === "object" && Array.isArray((data as { data?: unknown[] }).data)) {
    return (data as { data: unknown[] }).data
  }
  return []
}

async function resolveScopeFromBackend(request: NextRequest): Promise<CubexAccessScope> {
  const profileRes = await safeFetchWithAuth(request, "/auth/profile", { method: "GET" }, true)
  if (profileRes.status >= 400 || !profileRes.data || typeof profileRes.data !== "object") {
    throw new Error("Failed to resolve user profile for Cubex scope")
  }

  const profile = profileRes.data as { id?: string | number; userType?: string }
  const normalizedUserType = String(profile.userType ?? "").toLowerCase()
  const isInternalOrSystem = normalizedUserType === "internal" || normalizedUserType === "system"
  if (isInternalOrSystem) {
    return { isInternalOrSystem: true, allowedOrgIds: [] }
  }

  const userId = toStringOrgId(profile.id)
  void userId // retained for future claim-based optimization path
  const activeFromHeader =
    request.headers.get("x-active-subscription-id") ||
    request.headers.get("X-Active-Subscription-Id")
  const activeFromCookie = request.cookies.get("cybercube_active_subscription_id")?.value
  const raw = (activeFromHeader || activeFromCookie || "").trim()
  const activeId = raw && /^\d+$/.test(raw) ? Number(raw) : null
  const orgsEndpoint =
    activeId != null && Number.isInteger(activeId) && activeId >= 1
      ? `/organizations?subscriptionId=${activeId}`
      : "/organizations"
  const orgsRes = await safeFetchWithAuth(request, orgsEndpoint, { method: "GET" }, true)

  if (orgsRes.status >= 400) {
    throw new Error("Failed to resolve allowed organizations for Cubex scope")
  }

  const orgs = extractArrayData(orgsRes.data)
  const allowedOrgIds = Array.from(
    new Set(
      orgs
        .map((org) => {
          if (!org || typeof org !== "object") return null
          const o = org as Record<string, unknown>
          return toStringOrgId(o.org_id) ?? toStringOrgId(o.organization_id) ?? toStringOrgId(o.id)
        })
        .filter((v): v is string => Boolean(v))
        .map((v) => normalizeOrgId(v))
    )
  )

  return { isInternalOrSystem: false, allowedOrgIds }
}

export async function resolveCubexAccessScope(request: NextRequest): Promise<CubexAccessScope> {
  const now = Date.now()
  if (now - lastPruneAt > SCOPE_TTL_MS) {
    for (const [cacheKey, entry] of scopeCache.entries()) {
      if (entry.expiresAt <= now && !entry.inFlight) {
        scopeCache.delete(cacheKey)
      }
    }
    lastPruneAt = now
  }

  const authHeader = request.headers.get("authorization")?.trim()
  if (!authHeader) {
    throw new Error("Authorization header is required")
  }

  const key = authHeader
  const existing = scopeCache.get(key)

  if (existing?.value && existing.expiresAt > now) {
    return existing.value
  }
  if (existing?.inFlight) {
    return existing.inFlight
  }

  const inFlight = resolveScopeFromBackend(request)
    .then((scope) => {
      scopeCache.set(key, {
        value: scope,
        expiresAt: Date.now() + SCOPE_TTL_MS,
      })
      return scope
    })
    .catch((err) => {
      // If we had a previous (possibly stale) scope, reuse it as fallback.
      if (existing?.value) {
        scopeCache.set(key, {
          value: existing.value,
          expiresAt: Date.now() + 5_000,
        })
        return existing.value
      }
      scopeCache.delete(key)
      throw err
    })

  scopeCache.set(key, {
    expiresAt: now + SCOPE_TTL_MS,
    value: existing?.value,
    inFlight,
  })

  return inFlight
}

