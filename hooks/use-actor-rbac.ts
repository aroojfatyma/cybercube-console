"use client"

import { useMemo } from "react"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { resolveClientGrantedPermissionKeys } from "@/lib/client-rbac-matrix"
import {
  isInternalTraineeRole,
  resolveInternalGrantedPermissionKeys,
} from "@/lib/internal-rbac-matrix"

export function useActorRbac() {
  const { profile, isLoading, isInternalUser, isClientUser, refetch } = useCurrentUserProfile()

  const internalPermissions = useMemo(() => {
    if (!isInternalUser || !profile) return new Set<string>()
    const fromApi = Array.isArray(profile.internalPermissions) ? profile.internalPermissions : null
    const keys =
      fromApi && fromApi.length > 0
        ? fromApi
        : resolveInternalGrantedPermissionKeys(
            profile.roleInternal ?? profile.role ?? null,
            profile.internalPermissionOverrides,
          )
    return new Set(keys)
  }, [isInternalUser, profile])

  const clientPermissions = useMemo(() => {
    if (!isClientUser || !profile) return new Set<string>()
    const fromApi = Array.isArray(profile.clientPermissions) ? profile.clientPermissions : null
    const keys =
      fromApi && fromApi.length > 0
        ? fromApi
        : resolveClientGrantedPermissionKeys(
            profile.roleClient ?? profile.role ?? null,
            profile.clientPermissionOverrides,
          )
    return new Set(keys)
  }, [isClientUser, profile])

  const hasInternalPermission = (key: string) =>
    isInternalUser && internalPermissions.has(key)

  const hasClientPermission = (key: string) =>
    isClientUser && clientPermissions.has(key)

  const isInternalTrainee =
    isInternalUser && isInternalTraineeRole(profile?.roleInternal ?? profile?.role ?? null)

  return {
    profile,
    isLoading,
    isInternalUser,
    isClientUser,
    isInternalTrainee,
    internalPermissions,
    clientPermissions,
    hasInternalPermission,
    hasClientPermission,
    refetch,
  }
}
