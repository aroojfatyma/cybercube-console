"use client"

import { useMemo } from "react"
import { useActorRbac } from "@/hooks/use-actor-rbac"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"
import { usePermissions } from "@/hooks/use-permissions"
import {
  internalCanManageAdversaryClaims,
  internalCanSyncNews,
} from "@/lib/cubeintel-rbac"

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
      canManageAdversaryClaims:
        isInternalUser && internalCanManageAdversaryClaims(internalPermissions),
      canSyncNews: isInternalUser && internalCanSyncNews(internalPermissions),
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
