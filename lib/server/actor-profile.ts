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
  /** Active subscription for data/billing/module context (client users). */
  subscriptionId: number | null
  /** All subscription bindings for the user (client users). */
  subscriptionIds: number[]
}

function normalizePositiveInteger(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) return null
  return parsed
}

export async function fetchActorProfileFromRequest(
  request: Request,
  options?: { subscriptionId?: number },
): Promise<ServerActorProfile | null> {
  const authorization = request.headers.get("Authorization")
  if (!authorization) return null

  const base = API_CONFIG.baseURL.replace(/\/$/, "")
  // Role/permissions are user-level. subscriptionId sets active data/billing context.
  const subscriptionId = normalizePositiveInteger(options?.subscriptionId)
  const profilePath =
    subscriptionId != null
      ? `${base}/auth/profile?subscriptionId=${subscriptionId}`
      : `${base}/auth/profile`
  try {
    const res = await fetch(profilePath, {
      headers: { Authorization: authorization, Accept: "application/json" },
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
      subscriptionId: normalizePositiveInteger(data.subscriptionId) ?? subscriptionId,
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
