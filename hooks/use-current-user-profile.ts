"use client"

import { useState, useEffect, useCallback } from 'react'
import { apiClient } from '@/lib/api-client'
import { useAuth } from '@/contexts/auth-context'
import {
  CLIENT_ACTIVE_SUBSCRIPTION_CHANGED,
  getClientActiveSubscriptionId,
} from '@/lib/client-active-subscription'

export interface CurrentUserProfile {
  id: number
  userType?: string
  subscriptionId?: number
  subscriptionIds?: number[]
  role?: string | null
  roleInternal?: string | null
  roleClient?: string | null
  isInternal?: boolean
  isClient?: boolean
  isSuperAdmin?: boolean
  isAdmin?: boolean
  isViewOnly?: boolean
  isCustom?: boolean
  internalPermissionOverrides?: Record<string, boolean> | null
  clientPermissionOverrides?: Record<string, boolean> | null
  internalPermissions?: string[]
  clientPermissions?: string[]
  firstname?: string
  lastname?: string
  username?: string
  email?: string
  phone?: string | null
  phoneCountryCode?: string | null
  phoneNumber?: string | null
  position?: string | null
  [key: string]: unknown
}

/**
 * Fetches current user profile from GET /auth/profile.
 * Client users pass the active subscription id so role/permissions match the selected subscription.
 */
export function useCurrentUserProfile() {
  const { isAuthenticated } = useAuth()
  const [profile, setProfile] = useState<CurrentUserProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [activeSubscriptionId, setActiveSubscriptionId] = useState<number | null>(() =>
    getClientActiveSubscriptionId(),
  )

  useEffect(() => {
    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ subscriptionId?: number | null }>).detail
      setActiveSubscriptionId(detail?.subscriptionId ?? getClientActiveSubscriptionId())
    }
    window.addEventListener(CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, onChanged)
    return () => window.removeEventListener(CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, onChanged)
  }, [])

  const fetchProfile = useCallback(async () => {
    if (!isAuthenticated) {
      setProfile(null)
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    try {
      const storedSubId = getClientActiveSubscriptionId()
      const profileEndpoint =
        storedSubId != null && storedSubId >= 1
          ? `/auth/profile?subscriptionId=${storedSubId}`
          : "/auth/profile"
      const res = await apiClient.get<CurrentUserProfile>(profileEndpoint, undefined, true)
      if (!res.error && res.data) {
        const data = res.data as CurrentUserProfile & {
          subscriptionId?: number
          subscriptionIds?: number[]
        }
        setProfile({
          ...data,
          id: data.id,
          userType: data.userType,
          subscriptionId: data.subscriptionId,
          subscriptionIds: data.subscriptionIds,
        })
      } else {
        setProfile(null)
      }
    } catch {
      setProfile(null)
    } finally {
      setIsLoading(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    void fetchProfile()
  }, [fetchProfile, activeSubscriptionId])

  useEffect(() => {
    const onAuthSync = () => {
      void fetchProfile()
    }
    window.addEventListener('cybercube-auth-sync', onAuthSync)
    return () => window.removeEventListener('cybercube-auth-sync', onAuthSync)
  }, [fetchProfile])

  const isClientUser = Boolean(
    profile?.isClient === true ||
      (profile?.userType && String(profile.userType).toLowerCase() === "client"),
  )
  const isInternalUser = Boolean(profile?.userType && String(profile.userType).toLowerCase() === 'internal')

  return { profile, isLoading, isClientUser, isInternalUser, refetch: fetchProfile }
}
