"use client"

import { useMemo } from "react"
import { useActorRbac } from "@/hooks/use-actor-rbac"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"
import { usePermissions } from "@/hooks/use-permissions"

export function useCubeVisionRbac() {
  const { isLoading, isInternalUser } = useActorRbac()
  const { canViewCubeVision } = usePlatformRbac()
  const { can } = usePermissions()

  return useMemo(
    () => ({
      isLoading,
      isInternalActor: isInternalUser,
      canViewCubeVision,
      canManageCollections: can("CubeVision", "Collections", "Manage collections"),
      canChangeBrandIncidentStatus: can("CubeVision", "Brand Protection", "Change incident status"),
      canAccessSettings: isInternalUser && canViewCubeVision,
    }),
    [can, canViewCubeVision, isInternalUser, isLoading],
  )
}
