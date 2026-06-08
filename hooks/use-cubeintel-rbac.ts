"use client"

import { useMemo } from "react"
import { useActorRbac } from "@/hooks/use-actor-rbac"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"
import { usePermissions } from "@/hooks/use-permissions"

export function useCubeIntelRbac() {
  const {
    isLoading,
    isInternalUser,
    isClientUser,
    internalPermissions,
    clientPermissions,
  } = useActorRbac()
  const { canAccessPlatform } = usePlatformRbac()
  const { can } = usePermissions()

  return useMemo(
    () => ({
      isLoading,
      isInternalActor: isInternalUser,
      isClientActor: isClientUser,
      canViewCubeIntel: canAccessPlatform("CUBEINTEL"),
      /** Editorial modules (claims, news) — internal only. */
      canViewEditorial: isInternalUser && canAccessPlatform("CUBEINTEL"),
      canManageAdversaryClaims:
        isInternalUser && can("CubeIntel", "Adversary Claims", "Manage claims"),
      canSyncNews: isInternalUser && can("CubeIntel", "News", "Sync news"),
      canManageIntegrations:
        (isInternalUser && can("CubeIntel", "Integrations", "Manage integrations")) ||
        (isClientUser && clientPermissions.has("manage_integrations_keys")),
      canManageApiKeys:
        (isInternalUser && internalPermissions.has("configure_integrations")) ||
        (isClientUser && clientPermissions.has("manage_integrations_keys")),
    }),
    [
      can,
      canAccessPlatform,
      clientPermissions,
      internalPermissions,
      isClientUser,
      isInternalUser,
      isLoading,
    ],
  )
}
