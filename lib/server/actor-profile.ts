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
}

export async function fetchActorProfileFromRequest(
  request: Request,
): Promise<ServerActorProfile | null> {
  const authorization = request.headers.get("Authorization")
  if (!authorization) return null

  const base = API_CONFIG.baseURL.replace(/\/$/, "")
  try {
    const res = await fetch(`${base}/auth/profile`, {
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
    const apiInternalPermissions = Array.isArray(data.internalPermissions)
      ? (data.internalPermissions as string[])
      : []
    const resolvedClient = resolveClientGrantedPermissionKeys(
      roleClient,
      clientPermissionOverrides,
    )
    const apiClientPermissions = Array.isArray(data.clientPermissions)
      ? (data.clientPermissions as string[])
      : []
    return {
      userType: String(data.userType ?? "").toLowerCase(),
      internalPermissions:
        resolvedInternal.length > 0 ? resolvedInternal : apiInternalPermissions,
      clientPermissions:
        resolvedClient.length > 0 ? resolvedClient : apiClientPermissions,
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
