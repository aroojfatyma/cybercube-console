"use client"

import { useState, useEffect, useCallback } from 'react'
import { apiClient } from '@/lib/api-client'

export interface CurrentUserProfile {
  id: number
  userType?: string
  subscriptionId?: number
  [key: string]: unknown
}

/**
 * Fetches current user profile from GET /auth/profile (includes subscriptionId for client users).
 * Use for global settings scoping: client users see only their subscription's orgs/users/subscriptions.
 */
export function useCurrentUserProfile() {
  const [profile, setProfile] = useState<CurrentUserProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const fetchProfile = useCallback(async () => {
    try {
      const res = await apiClient.get<CurrentUserProfile>('/auth/profile')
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
  }, [])

  useEffect(() => {
    fetchProfile()
  }, [fetchProfile])

  const isClientUser = Boolean(profile?.userType && String(profile.userType).toLowerCase() === 'client')
  const isInternalUser = Boolean(profile?.userType && String(profile.userType).toLowerCase() === 'internal')

  return { profile, isLoading, isClientUser, isInternalUser, refetch: fetchProfile }
}
