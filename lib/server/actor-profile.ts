import { API_CONFIG } from "@/lib/api-config"
import { resolveClientGrantedPermissionKeys } from "@/lib/client-rbac-matrix"
import { resolveInternalGrantedPermissionKeys } from "@/lib/internal-rbac-matrix"
import {
  clientCanAccessPlatform,
  isClientPlatformActionAllowed,
  isInternalPlatformActionAllowed,
} from "@/lib/platform-rbac"

export type ServerActorProfile = {
  userType: string
  internalPermissions: string[]
  clientPermissions: string[]
  /** Active subscription from /auth/profile (client users). */
  subscriptionId: number | null
  /** All subscription bindings for the user (client users). */
  subscriptionIds: number[]
}

function normalizePositiveInteger(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) return null
  return parsed
}

function resolveActiveSubscriptionId(request: Request): number | null {
  const header =
    request.headers.get("x-active-subscription-id") ||
    request.headers.get("X-Active-Subscription-Id")
  const cookieHeader = request.headers.get("cookie") || ""
  const cookieMatch = cookieHeader.match(/(?:^|;\s*)cybercube_active_subscription_id=([^;]*)/)
  const fromCookie = cookieMatch?.[1] ? decodeURIComponent(cookieMatch[1].trim()) : ""
  const raw = (header || fromCookie || "").trim()
  if (!raw || !/^\d+$/.test(raw)) return null
  return normalizePositiveInteger(raw)
}

export async function fetchActorProfileFromRequest(
  request: Request,
  options?: { subscriptionId?: number },
): Promise<ServerActorProfile | null> {
  const authorization = request.headers.get("Authorization")
  if (!authorization) return null

  const base = API_CONFIG.baseURL.replace(/\/$/, "")
  const subscriptionId =
    normalizePositiveInteger(options?.subscriptionId) ?? resolveActiveSubscriptionId(request)
  const profileUrl = new URL(`${base}/auth/profile`)
  if (subscriptionId != null) {
    profileUrl.searchParams.set("subscriptionId", String(subscriptionId))
  }

  try {
    const headers: Record<string, string> = {
      Authorization: authorization,
      Accept: "application/json",
    }
    if (subscriptionId != null) {
      headers["X-Active-Subscription-Id"] = String(subscriptionId)
    }
    const res = await fetch(profileUrl.toString(), {
      headers,
      cache: "no-store",
    })
    if (!res.ok) return null
    const data = (await res.json()) as Record<string, unknown>
    const roleClient =
      typeof data.roleClient === "string" ? data.roleClient : null
    const clientPermissionOverrides =
      data.clientPermissionOverrides &&
      typeof data.clientPermissionOverrides === "object" &&
      !Array.isArray(data.clientPermissionOverrides)
        ? (data.clientPermissionOverrides as Record<string, boolean>)
        : null
    const roleInternal =
      typeof data.roleInternal === "string" ? data.roleInternal : null
    const internalPermissionOverrides =
      data.internalPermissionOverrides &&
      typeof data.internalPermissionOverrides === "object" &&
      !Array.isArray(data.internalPermissionOverrides)
        ? (data.internalPermissionOverrides as Record<string, boolean>)
        : null
    const resolvedInternal = resolveInternalGrantedPermissionKeys(
      roleInternal,
      internalPermissionOverrides,
    )
    const resolvedClient = resolveClientGrantedPermissionKeys(roleClient, clientPermissionOverrides)
    const subscriptionIds = Array.isArray(data.subscriptionIds)
      ? data.subscriptionIds
          .map((id) => normalizePositiveInteger(id))
          .filter((id): id is number => id != null)
      : []
    return {
      userType: String(data.userType ?? "").toLowerCase(),
      internalPermissions: resolvedInternal,
      clientPermissions: resolvedClient,
      subscriptionId: normalizePositiveInteger(data.subscriptionId),
      subscriptionIds,
    }
  } catch {
    return null
  }
}

export function actorCanPlatformAction(
  profile: ServerActorProfile,
  platform: string,
  module: string,
  action: string,
): boolean {
  const internal = new Set(profile.internalPermissions)
  const client = new Set(profile.clientPermissions)
  if (profile.userType === "internal") {
    return isInternalPlatformActionAllowed(internal, platform, module, action)
  }
  if (profile.userType === "client") {
    return clientCanAccessPlatform(client) && isClientPlatformActionAllowed(client, platform, module, action)
  }
  return false
}
