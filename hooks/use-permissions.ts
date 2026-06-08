"use client"

import { useMemo } from "react"
import { useAuth } from "@/contexts/auth-context"
import { isCreditRequired } from "@/lib/permissions"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useSettingsRbac } from "@/hooks/use-settings-rbac"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"

/** Fallback when profile is not loaded yet. `client_admin` is a client role, not internal. */
export function roleSlugIndicatesClient(role: string | null | undefined): boolean {
  if (!role) return true
  const r = String(role).toLowerCase()
  if (r.startsWith("client_")) return true
  if (r.startsWith("internal_")) return false
  return !r.includes("internal")
}

/**
 * Client vs internal from GET /auth/profile userType, with role-slug fallback.
 */
export function useIsClientUser(): boolean {
  const { isClientUser, profile } = useCurrentUserProfile()
  const { user } = useAuth()
  return useMemo(() => {
    if (profile?.userType) return isClientUser
    return roleSlugIndicatesClient(user?.role)
  }, [profile?.userType, isClientUser, user?.role])
}

export interface UsePermissionsReturn {
  /** True if current user is a client (not internal/admin) */
  isClient: boolean
  /** True if current user is internal or admin */
  isInternal: boolean
  /** Can current user perform this platform action? (from profile RBAC + legacy client matrix) */
  can: (platform: string, module: string, action: string) => boolean
  /** Does this action require credits? (client blocked when no credits) */
  requiresCredit: (platform: string, module: string, action: string) => boolean
  // Settings visibility (client-only gates)
  canSeeTagInventory: boolean
  canSeeAuditLogs: boolean
  canCreateOrganization: boolean
  canEditOrganization: boolean
  canDeleteOrganization: boolean
  canEditSubscription: boolean
  canDeleteSubscription: boolean
  canCreateSubscription: boolean
  canManageEasmInitialScan: boolean
  canModifyPreAuth: boolean
}

export function usePermissions(): UsePermissionsReturn {
  const settings = useSettingsRbac()
  const platform = usePlatformRbac()
  const isClient = settings.isClientUser
  const isInternal = settings.isInternalUser

  return useMemo(
    () => ({
      isClient,
      isInternal,
      can: (platformName: string, module: string, action: string) =>
        platform.can(platformName, module, action),
      requiresCredit: (platform: string, module: string, action: string) =>
        isCreditRequired(platform, module, action),
      canSeeTagInventory: settings.canSeeTagInventory,
      canSeeAuditLogs: settings.canSeeAuditLogs,
      canCreateOrganization: settings.canCreateOrganization,
      canEditOrganization: settings.canEditOrganization,
      canDeleteOrganization: settings.canDeleteOrganization,
      canEditSubscription: settings.canEditSubscription,
      canDeleteSubscription: settings.canDeleteSubscription,
      canCreateSubscription: settings.canCreateSubscription,
      canManageEasmInitialScan: settings.canManageEasmInitialScan,
      canModifyPreAuth: settings.canModifyPreAuth,
    }),
    [isClient, isInternal, platform, settings],
  )
}
