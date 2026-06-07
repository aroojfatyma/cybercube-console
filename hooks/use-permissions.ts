"use client"

import { useMemo } from "react"
import { useAuth } from "@/contexts/auth-context"
import { isCreditRequired } from "@/lib/permissions"
import { useSettingsRbac } from "@/hooks/use-settings-rbac"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"

/**
 * Determines if the current user is a client user (vs internal/admin).
 * Internal: role contains "internal" or "admin" (case-insensitive).
 */
export function useIsClientUser(): boolean {
  const { user } = useAuth()
  return useMemo(() => {
    if (!user?.role) return true
    const r = String(user.role).toLowerCase()
    return !r.includes("internal") && !r.includes("admin")
  }, [user?.role])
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
  const isClient = useIsClientUser()
  const isInternal = !isClient
  const settings = useSettingsRbac()
  const platform = usePlatformRbac()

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
