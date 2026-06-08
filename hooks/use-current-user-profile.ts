"use client"

import { useState, useEffect, useCallback } from 'react'
import { apiClient } from '@/lib/api-client'
import {
  resolveGrantedPermissionKeys,
  sanitizePermissionOverrides,
} from '@/lib/internal-rbac-matrix'
import {
  resolveGrantedClientPermissionKeys,
  sanitizeClientPermissionOverrides,
} from '@/lib/client-rbac-matrix'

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

const INTERNAL_ROLE_TO_DISPLAY: Record<string, string> = {
  internal_super_admin: 'Super Admin',
  super_admin: 'Super Admin',
  'super admin': 'Super Admin',
  internal_security_analyst: 'Security Analyst',
  security_analyst: 'Security Analyst',
  admin_analyst: 'Security Analyst',
  'security analyst': 'Security Analyst',
  internal_trainee: 'Trainee',
  trainee: 'Trainee',
  analyst: 'Trainee',
}

const CLIENT_ROLE_TO_DISPLAY: Record<string, string> = {
  client_admin: 'Admin',
  admin: 'Admin',
  client_custom: 'Custom',
  custom: 'Custom',
  client_view_only: 'View-Only',
  view_only: 'View-Only',
  'view-only': 'View-Only',
  'view only': 'View-Only',
}

function normalizeRoleDisplay(value: unknown, roleMap: Record<string, string>, fallback: string) {
  if (typeof value !== 'string' || !value.trim()) return fallback
  const normalized = value.trim().toLowerCase()
  return roleMap[normalized] ?? value.trim()
}

function normalizeProfilePermissions(data: CurrentUserProfile): CurrentUserProfile {
  const userType = String(data.userType ?? '').toLowerCase()
  if (userType === 'internal' && (!Array.isArray(data.internalPermissions) || data.internalPermissions.length === 0)) {
    const role = normalizeRoleDisplay(data.roleInternal ?? data.role, INTERNAL_ROLE_TO_DISPLAY, 'Security Analyst')
    const overrides = sanitizePermissionOverrides(role, data.internalPermissionOverrides)
    return {
      ...data,
      internalPermissions: resolveGrantedPermissionKeys(role, overrides),
    }
  }

  if (userType === 'client' && (!Array.isArray(data.clientPermissions) || data.clientPermissions.length === 0)) {
    const role = normalizeRoleDisplay(data.roleClient ?? data.role, CLIENT_ROLE_TO_DISPLAY, 'View-Only')
    const overrides = sanitizeClientPermissionOverrides(role, data.clientPermissionOverrides)
    return {
      ...data,
      clientPermissions: resolveGrantedClientPermissionKeys(role, overrides),
    }
  }

  return data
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
        setProfile(normalizeProfilePermissions({
          ...data,
          id: data.id,
          userType: data.userType,
          subscriptionId: data.subscriptionId,
        }))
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
    const timeoutId = window.setTimeout(() => {
      void fetchProfile()
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [fetchProfile])

  const isClientUser = Boolean(profile?.userType && String(profile.userType).toLowerCase() === 'client')
  const isInternalUser = Boolean(profile?.userType && String(profile.userType).toLowerCase() === 'internal')

  return { profile, isLoading, isClientUser, isInternalUser, refetch: fetchProfile }
}
