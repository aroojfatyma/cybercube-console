"use client"

import { useMemo } from "react"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"

export function useActorRbac() {
  const { profile, isLoading, isInternalUser, isClientUser, refetch } = useCurrentUserProfile()

  const internalPermissions = useMemo(
    () => new Set(profile?.internalPermissions ?? []),
    [profile?.internalPermissions],
  )

  const clientPermissions = useMemo(
    () => new Set(profile?.clientPermissions ?? []),
    [profile?.clientPermissions],
  )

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
