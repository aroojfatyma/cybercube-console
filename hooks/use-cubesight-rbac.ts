"use client"

import { useMemo } from "react"
import { usePermissions } from "@/hooks/use-permissions"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"

/**
 * CubeSight-specific RBAC helpers.
 * Use `isInternalActor` / `isClientActor` for API headers and data shape (user type).
 * Use `can*` flags for UI action visibility.
 */
export function useCubeSightRbac() {
  const { can, isInternal, isClient } = usePermissions()
  const { isInternalUser, isClientUser } = useCurrentUserProfile()
  const { canViewCubeSight, canAccessModule } = usePlatformRbac()

  return useMemo(
    () => ({
      isInternalActor: isInternalUser || isInternal,
      isClientActor: isClientUser || isClient,
      canViewCubeSight,
      canAccessModule,
      canViewAssets: can("CubeSight", "Assets", "View assets"),
      canAddAsset: can("CubeSight", "Assets", "Add asset"),
      canEditAsset: can("CubeSight", "Assets", "Edit asset"),
      canRemoveAsset: can("CubeSight", "Assets", "Remove asset"),
      canRequestAssetAddition: can("CubeSight", "Assets", "Request asset addition"),
      canRequestAssetRemoval: can("CubeSight", "Assets", "Request asset removal"),
      canViewIssues: can("CubeSight", "Issues", "View issues"),
      canCreateIssue: can("CubeSight", "Issues", "Create issue"),
      canEditIssue: can("CubeSight", "Issues", "Edit issue"),
      canDeleteIssue: can("CubeSight", "Issues", "Edit issue"),
      canChangeIssueSeverity: can("CubeSight", "Issues", "Change severity/status"),
      canRescanIssues: can("CubeSight", "Issues", "Re-scan issues"),
      canViewRemediation: can("CubeSight", "Remediation", "View workflows"),
      canCreateRemediation: can("CubeSight", "Remediation", "Create workflow"),
      canEditRemediation: can("CubeSight", "Remediation", "Edit workflow"),
      canUpdateRemediationStatus: can("CubeSight", "Remediation", "Update workflow status"),
      canManageDnsMonitors: can("CubeSight", "DNS Monitoring", "Manage monitors"),
      canManageUptimeMonitors: can("CubeSight", "Uptime Monitoring", "Manage monitors"),
      canAddVendor: can("Vendor Risk", "Vendor Risk", "Add company / vendor"),
      canRescanVendor: can("Vendor Risk", "Vendor Risk", "Rescan vendor"),
      canApproveVendorRequests: can("Vendor Risk", "Vendor Risk", "Approve vendor requests"),
      can,
    }),
    [can, canAccessModule, canViewCubeSight, isClient, isClientUser, isInternal, isInternalUser],
  )
}
