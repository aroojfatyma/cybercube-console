"use client"

import { useState, useEffect, useCallback } from 'react'
import { apiClient } from '@/lib/api-client'
import { useAuth } from '@/contexts/auth-context'

export interface CurrentUserProfile {
  id: number
  userType?: string
  subscriptionId?: number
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
 * Fetches current user profile from GET /auth/profile (includes subscriptionId for client users).
 * Use for global settings scoping: client users see only their subscription's orgs/users/subscriptions.
 */
export function useCurrentUserProfile() {
  const { isAuthenticated } = useAuth()
  const [profile, setProfile] = useState<CurrentUserProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const fetchProfile = useCallback(async () => {
    if (!isAuthenticated) {
      setProfile(null)
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    try {
      const res = await apiClient.get<CurrentUserProfile>('/auth/profile', undefined, true)
      if (!res.error && res.data) {
        const data = res.data as CurrentUserProfile & { subscriptionId?: number }
        setProfile({
          ...data,
          id: data.id,
          userType: data.userType,
          subscriptionId: data.subscriptionId,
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
  }, [fetchProfile])

  useEffect(() => {
    const onAuthSync = () => {
      void fetchProfile()
    }
    window.addEventListener('cybercube-auth-sync', onAuthSync)
    return () => window.removeEventListener('cybercube-auth-sync', onAuthSync)
  }, [fetchProfile])

  const isClientUser = Boolean(profile?.userType && String(profile.userType).toLowerCase() === 'client')
  const isInternalUser = Boolean(profile?.userType && String(profile.userType).toLowerCase() === 'internal')

  return { profile, isLoading, isClientUser, isInternalUser, refetch: fetchProfile }
}
