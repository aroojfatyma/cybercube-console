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
    return new Set(
      resolveInternalGrantedPermissionKeys(
        profile.roleInternal ?? profile.role ?? null,
        profile.internalPermissionOverrides,
      ),
    )
  }, [
    isInternalUser,
    profile,
    profile?.role,
    profile?.roleInternal,
    profile?.internalPermissionOverrides,
  ])

  const clientPermissions = useMemo(() => {
    if (!isClientUser || !profile) return new Set<string>()
    return new Set(
      resolveClientGrantedPermissionKeys(
        profile.roleClient ?? profile.role ?? null,
        profile.clientPermissionOverrides,
      ),
    )
  }, [
    isClientUser,
    profile,
    profile?.role,
    profile?.roleClient,
    profile?.clientPermissionOverrides,
  ])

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
