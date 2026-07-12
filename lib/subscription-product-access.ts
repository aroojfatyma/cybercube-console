/**
 * Server-side subscription product checks for Next.js API routes.
 * Client users must have the product enabled on their selected subscription (via drp-be module-access).
 */
import { NextRequest, NextResponse } from "next/server"
import { safeFetchWithAuth } from "@/lib/api-utils"
import { getCurrentUserProfile, isAuthenticated } from "@/lib/auth-utils"
import type { PlatformKey } from "@/hooks/use-subscription-module-access"

type ModuleAccessPayload = {
  allowedModules?: Array<{ product: string; subModules?: string[] }> | null
}

function resolveActiveSubscriptionId(request: NextRequest): number | null {
  const fromHeader =
    request.headers.get("x-active-subscription-id") ||
    request.headers.get("X-Active-Subscription-Id")
  const fromCookie = request.cookies.get("cybercube_active_subscription_id")?.value
  const raw = (fromHeader || fromCookie || "").trim()
  if (!raw || !/^\d+$/.test(raw)) return null
  const n = Number(raw)
  return Number.isInteger(n) && n >= 1 ? n : null
}

async function fetchAllowedModules(request: NextRequest): Promise<ModuleAccessPayload | null> {
  const activeId = resolveActiveSubscriptionId(request)
  const endpoint =
    activeId != null
      ? `/auth/me/module-access?subscriptionId=${activeId}`
      : "/auth/me/module-access"
  const res = await safeFetchWithAuth(request, endpoint, { method: "GET" }, true)
  if (res.status >= 400 || !res.data || typeof res.data !== "object") {
    return null
  }
  return res.data as ModuleAccessPayload
}

function modulesIncludeProduct(
  modules: Array<{ product: string; subModules?: string[] }> | null | undefined,
  product: PlatformKey,
): boolean {
  if (!modules?.length) return false
  return modules.some(
    (entry) => entry.product === product && (entry.subModules?.length ?? 0) > 0,
  )
}

/** Returns true when the authenticated user may access the given subscription product. */
export async function userHasSubscriptionProduct(
  request: NextRequest,
  product: PlatformKey,
): Promise<boolean> {
  if (!isAuthenticated(request)) return false

  const profile = await getCurrentUserProfile(request)
  const userType = String(profile?.userType ?? "").toLowerCase()
  const internalPermissions = Array.isArray(profile?.internalPermissions)
    ? profile.internalPermissions
    : []

  if (userType === "internal" && internalPermissions.includes("access_all_products")) {
    return true
  }

  const payload = await fetchAllowedModules(request)
  if (!payload) return false

  const { allowedModules } = payload
  if (allowedModules == null) {
    return userType === "internal"
  }

  return modulesIncludeProduct(allowedModules, product)
}

/** Returns a 401/403 response, or null when access is allowed. */
export async function requireSubscriptionProductAccess(
  request: NextRequest,
  product: PlatformKey,
): Promise<NextResponse | null> {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized. Please authenticate first." }, { status: 401 })
  }

  const allowed = await userHasSubscriptionProduct(request, product)
  if (!allowed) {
    return NextResponse.json(
      { error: `${product} is not included in your subscription` },
      { status: 403 },
    )
  }

  return null
}

export function requireCubeIntelAccess(request: NextRequest) {
  return requireSubscriptionProductAccess(request, "CUBEINTEL")
}
