"use client"

import { useMemo } from "react"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { resolveClientGrantedPermissionKeys } from "@/lib/client-rbac-matrix"
import { resolveInternalGrantedPermissionKeys } from "@/lib/internal-rbac-matrix"

export function useActorRbac() {
  const { profile, isLoading, isInternalUser, isClientUser, refetch } = useCurrentUserProfile()

  const internalPermissions = useMemo(() => {
    if (!isInternalUser) return new Set<string>()
    if (profile && Array.isArray(profile.internalPermissions)) {
      return new Set(profile.internalPermissions)
    }
    return new Set(
      resolveInternalGrantedPermissionKeys(
        profile?.roleInternal ?? null,
        profile?.internalPermissionOverrides,
      ),
    )
  }, [
    isInternalUser,
    profile?.roleInternal,
    profile?.internalPermissionOverrides,
    profile?.internalPermissions,
  ])

  const clientPermissions = useMemo(() => {
    if (!isClientUser) return new Set<string>()
    if (profile && Array.isArray(profile.clientPermissions)) {
      return new Set(profile.clientPermissions)
    }
    return new Set(
      resolveClientGrantedPermissionKeys(
        profile?.roleClient ?? null,
        profile?.clientPermissionOverrides,
      ),
    )
  }, [
    isClientUser,
    profile?.roleClient,
    profile?.clientPermissionOverrides,
    profile?.clientPermissions,
  ])

  const hasInternalPermission = (key: string) =>
    isInternalUser && internalPermissions.has(key)

  const hasClientPermission = (key: string) =>
    isClientUser && clientPermissions.has(key)

  return {
    profile,
    isLoading,
    isInternalUser,
    isClientUser,
    internalPermissions,
    clientPermissions,
    hasInternalPermission,
    hasClientPermission,
    refetch,
  }
}
