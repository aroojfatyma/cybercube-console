"use client"

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { apiClient } from '@/lib/api-client'
import { toast } from 'sonner'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { setAuth, clearAuth, setLoading as setAuthLoading } from '@/store/slices/authSlice'
import { clearCache } from '@/store/slices/apiCacheSlice'
import {
  SUBSCRIPTION_EXPIRED_ACCESS_MESSAGE,
  ACCOUNT_DISABLED_ACCESS_MESSAGE,
  buildLoginRedirectUrl,
} from '@/lib/auth-access-messages'
import { clearClientSubscriptionCache } from '@/lib/client-subscription-cache'

interface User {
  id: string
  username: string
  email: string
  role: string
  status?: string
  accountStatus?: string
  token?: string
}

interface AuthContextType {
  user: User | null
  login: (username: string, password: string) => Promise<boolean>
  logout: () => void
  isLoading: boolean
  isAuthenticated: boolean
  syncAuthFromStorage: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)
const BLOCKED_USER_STATUSES = new Set(["disabled", "suspended", "deactivated"])

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch()
  const { user: reduxUser, token: reduxToken, isAuthenticated: reduxIsAuthenticated, isLoading: reduxIsLoading } = useAppSelector(state => state.auth)
  const router = useRouter()
  
  // Use Redux state as primary source, but maintain local state for backward compatibility
  const [user, setUser] = useState<User | null>(reduxUser)
  const [isLoading, setIsLoading] = useState(reduxIsLoading)

  // Sync Redux state to local state
  useEffect(() => {
    setUser(reduxUser)
    setIsLoading(reduxIsLoading)
  }, [reduxUser, reduxIsLoading])

  // Function to sync auth state from localStorage (for backward compatibility during migration)
  const syncAuthFromStorage = useCallback(() => {
    if (typeof window === 'undefined') return
    
    // Only sync from localStorage if Redux doesn't have auth data
    if (!reduxUser || !reduxToken) {
      const savedUser = localStorage.getItem('cybercube_user')
      const savedToken = localStorage.getItem('cybercube_token')
      
      if (savedUser && savedToken) {
        try {
          const userData = JSON.parse(savedUser)
          dispatch(setAuth({ user: userData, token: savedToken }))
        } catch (error) {
          localStorage.removeItem('cybercube_user')
          localStorage.removeItem('cybercube_token')
        }
      }
    }
  }, [reduxUser, reduxToken, dispatch])

  useEffect(() => {
    // Initial sync from localStorage on mount (for migration)
    syncAuthFromStorage()
    dispatch(setAuthLoading(false))
  }, [dispatch, syncAuthFromStorage])

  const getNormalizedStatus = (candidate: { status?: string; accountStatus?: string } | null | undefined) =>
    String(candidate?.status ?? candidate?.accountStatus ?? '').toLowerCase()

  const isBlockedUserStatus = (status: string) => BLOCKED_USER_STATUSES.has(status)

  const login = async (username: string, password: string): Promise<boolean> => {
    dispatch(setAuthLoading(true))
    
    try {
      // Call the login API endpoint
      const response = await apiClient.post<{
        token?: string
        access_token?: string
        user?: User
        data?: {
          token?: string
          access_token?: string
          user?: User
        }
      }>('/api/auth/login', {
        username,
        password,
      })

      if (response.error) {
        toast.error(response.error || 'Login failed. Please try again.')
        dispatch(setAuthLoading(false))
        return false
      }

      // Extract access_token as bearer token from response
      const token = 
        response.data?.access_token || 
        response.data?.data?.access_token ||
        response.data?.token || 
        response.data?.data?.token

      // Extract user data from response
      const userData = response.data?.user || response.data?.data?.user
      const normalizedUserStatus = getNormalizedStatus(userData)
      const isDisabledUser = isBlockedUserStatus(normalizedUserStatus)

      if (isDisabledUser) {
        toast.error(ACCOUNT_DISABLED_ACCESS_MESSAGE)
        apiClient.removeAuthToken()
        dispatch(clearAuth())
        dispatch(setAuthLoading(false))
        return false
      }

      if (token) {
        // Store the bearer token
        apiClient.setAuthToken(token)
        dispatch(clearCache())

        // Store user data (merge with token if needed)
        const userToStore: User = userData || {
          id: username,
          username,
          email: username.includes('@') ? username : `${username}@cybercube.com`,
          role: 'User',
        }
        
        // Update Redux store (this will persist automatically)
        dispatch(setAuth({ user: userToStore, token }))
        
        // Also update localStorage for backward compatibility
        if (typeof window !== 'undefined') {
          localStorage.setItem('cybercube_user', JSON.stringify(userToStore))
          localStorage.setItem('cybercube_token', token)
          window.dispatchEvent(new Event('cybercube-auth-sync'))
        }
        
        dispatch(setAuthLoading(false))
        return true
      } else {
        toast.error('No token received from API. Please try again.')
        dispatch(setAuthLoading(false))
        return false
      }
    } catch (error: any) {
      toast.error(error.message || 'An error occurred during login. Please try again.')
      dispatch(setAuthLoading(false))
      return false
    }
  }

  const clearSessionState = useCallback(() => {
    dispatch(clearAuth())
    dispatch(clearCache())
    clearClientSubscriptionCache()
    setUser(null)
    apiClient.removeAuthToken()
    if (typeof window !== 'undefined') {
      localStorage.clear()
      sessionStorage.clear()
    }
  }, [dispatch])

  const logout = useCallback(
    (reason?: 'subscriptionExpired' | 'sessionExpired') => {
      clearSessionState()
      router.push(buildLoginRedirectUrl({ reason }))
    },
    [clearSessionState, router],
  )

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/complete-invite')) {
      return
    }

    if (!reduxIsAuthenticated || !reduxToken) return

    const localStatus = getNormalizedStatus(reduxUser as User | null)
    if (isBlockedUserStatus(localStatus)) {
      toast.error(ACCOUNT_DISABLED_ACCESS_MESSAGE)
      logout()
      return
    }

    let cancelled = false
    const validateSessionUserStatus = async () => {
      // drp-be has GET /auth/profile (current user); there is no GET /auth/me — that path 404s via /api/proxy.
      const response = await apiClient.get<{ status?: string; accountStatus?: string }>(
        '/auth/profile',
        undefined,
        true,
      )
      if (cancelled || response.error || !response.data) return
      const remoteStatus = getNormalizedStatus(response.data)
      if (isBlockedUserStatus(remoteStatus)) {
        toast.error(ACCOUNT_DISABLED_ACCESS_MESSAGE)
        logout()
      }
    }

    void validateSessionUserStatus()
    const interval = window.setInterval(() => {
      void validateSessionUserStatus()
    }, 60_000)

    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [reduxIsAuthenticated, reduxToken, reduxUser, logout])

  // Use Redux state for authentication status
  const isAuthenticated = reduxIsAuthenticated

  const value: AuthContextType = {
    user,
    login,
    logout,
    isLoading,
    isAuthenticated,
    syncAuthFromStorage
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

