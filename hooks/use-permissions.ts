"use client"

import { useMemo } from "react"
import { useAuth } from "@/contexts/auth-context"
import {
  isClientAllowed,
  isCreditRequired,
  mayClientSeeTagInventory,
  mayClientSeeAuditLogs,
  mayClientCreateOrganization,
  mayClientEditOrganization,
  mayClientDeleteOrganization,
  mayClientEditSubscription,
  mayClientDeleteSubscription,
  mayClientCreateSubscription,
} from "@/lib/permissions"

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
  /** Can current user perform this action? (internal always true; client per matrix) */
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
}

export function usePermissions(): UsePermissionsReturn {
  const isClient = useIsClientUser()
  const isInternal = !isClient

  return useMemo(() => ({
    isClient,
    isInternal,
    can: (platform: string, module: string, action: string) =>
      isInternal || isClientAllowed(platform, module, action),
    requiresCredit: (platform: string, module: string, action: string) =>
      isCreditRequired(platform, module, action),
    canSeeTagInventory: isInternal || mayClientSeeTagInventory(),
    canSeeAuditLogs: isInternal || mayClientSeeAuditLogs(),
    canCreateOrganization: isInternal || mayClientCreateOrganization(),
    canEditOrganization: isInternal || mayClientEditOrganization(),
    canDeleteOrganization: isInternal || mayClientDeleteOrganization(),
    canEditSubscription: isInternal || mayClientEditSubscription(),
    canDeleteSubscription: isInternal || mayClientDeleteSubscription(),
    canCreateSubscription: isInternal || mayClientCreateSubscription(),
  }), [isClient, isInternal])
}
