"use client"

import { useMemo } from "react"
import { useActorRbac } from "@/hooks/use-actor-rbac"
import {
  clientCanAccessCubeIntelModule,
  internalCanAccessCubeIntelModule,
} from "@/lib/cubeintel-rbac"
import {
  clientCanAccessPlatform,
  clientHasFullProductAccess,
  internalCanAccessEasmModule,
  internalCanAccessPlatform,
  internalHasFullProductAccess,
  isClientPlatformActionAllowed,
  isInternalPlatformActionAllowed,
} from "@/lib/platform-rbac"
import {
  type AllowedByProduct,
  type PlatformKey,
  isModuleAllowed,
} from "@/hooks/use-subscription-module-access"

export function usePlatformRbac() {
  const {
    isLoading,
    isInternalUser,
    isClientUser,
    internalPermissions,
    clientPermissions,
  } = useActorRbac()

  return useMemo(() => {
    const canAccessPlatform = (platform: PlatformKey) => {
      if (isInternalUser) return internalCanAccessPlatform(internalPermissions, platform)
      if (isClientUser) return clientCanAccessPlatform(clientPermissions)
      return false
    }

    const canAccessModule = (
      platform: PlatformKey,
      moduleKey: string,
      allowedByProduct: AllowedByProduct | null,
    ) => {
      // TPRM: allow module access from TPRM-specific RBAC without requiring general EASM view.
      if (platform === "EASM" && moduleKey === "vendor_risk") {
        if (!isModuleAllowed(allowedByProduct, platform, moduleKey)) return false
        if (isInternalUser) {
          if (internalHasFullProductAccess(internalPermissions)) return true
          return internalCanAccessEasmModule(internalPermissions, moduleKey)
        }
        if (isClientUser) {
          if (clientHasFullProductAccess(clientPermissions)) return true
          return (
            clientPermissions.has("access_specific_modules") ||
            clientPermissions.has("request_add_vendors_tprm")
          )
        }
        return false
      }

      if (!canAccessPlatform(platform)) return false
      if (isInternalUser) {
        if (internalHasFullProductAccess(internalPermissions)) {
          return allowedByProduct == null || isModuleAllowed(allowedByProduct, platform, moduleKey)
        }
        if (platform === "EASM" && !internalCanAccessEasmModule(internalPermissions, moduleKey)) {
          return false
        }
        if (
          platform === "CUBEINTEL" &&
          !internalCanAccessCubeIntelModule(internalPermissions, moduleKey)
        ) {
          return false
        }
      }
      if (isClientUser) {
        if (
          platform === "CUBEINTEL" &&
          !clientCanAccessCubeIntelModule(clientPermissions, moduleKey)
        ) {
          return false
        }
        if (!clientHasFullProductAccess(clientPermissions)) {
          if (!clientPermissions.has("access_specific_modules")) return false
        }
      }
      return isModuleAllowed(allowedByProduct, platform, moduleKey)
    }

    const can = (platform: string, module: string, action: string) => {
      if (isInternalUser) {
        return isInternalPlatformActionAllowed(internalPermissions, platform, module, action)
      }
      if (isClientUser) {
        return isClientPlatformActionAllowed(clientPermissions, platform, module, action)
      }
      return false
    }

    return {
      isLoading,
      isInternalUser,
      isClientUser,
      canAccessPlatform,
      canAccessModule,
      can,
      canViewCubeSight: canAccessPlatform("EASM"),
      canViewCubeX: canAccessPlatform("DRP"),
      canViewCubeIntel: canAccessPlatform("CUBEINTEL"),
      canViewCubeVision: canAccessPlatform("CUBEVISION"),
      canManageAssets: can("CubeSight", "Assets", "Add asset"),
      canRequestAssetChanges:
        can("CubeSight", "Assets", "Request asset addition") ||
        can("CubeSight", "Assets", "Request asset removal"),
      canEditFindings: can("CubeSight", "Issues", "Edit issue"),
      canRescanIssues: can("CubeSight", "Issues", "Re-scan issues"),
      canManageVendorRisk: can("Vendor Risk", "Vendor Risk", "Add company / vendor"),
      canRescanVendor: can("Vendor Risk", "Vendor Risk", "Rescan vendor"),
      canApproveVendorRequests: can("Vendor Risk", "Vendor Risk", "Approve vendor requests"),
      canManageRemediation: can("CubeSight", "Remediation", "Create workflow"),
      canConfigureIntegrations:
        (isInternalUser && internalPermissions.has("configure_integrations")) ||
        (isClientUser && clientPermissions.has("manage_integrations_keys")),
    }
  }, [clientPermissions, internalPermissions, isClientUser, isInternalUser, isLoading])
}
