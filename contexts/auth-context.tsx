"use client"

import React, { createContext, useContext, useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { apiClient } from '@/lib/api-client'
import { toast } from 'sonner'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { setAuth, clearAuth, setLoading as setAuthLoading } from '@/store/slices/authSlice'

interface User {
  id: string
  username: string
  email: string
  role: string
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
  const syncAuthFromStorage = React.useCallback(() => {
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

      if (token) {
        // Store the bearer token
        apiClient.setAuthToken(token)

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

  const logout = () => {
    // Clear Redux state
    dispatch(clearAuth())
    
    // Clear user state
    setUser(null)
    
    // Remove auth token
    apiClient.removeAuthToken()
    
    // Clear all stored authentication data (for backward compatibility)
    if (typeof window !== 'undefined') {
      localStorage.removeItem('cybercube_user')
      localStorage.removeItem('cybercube_token')
      localStorage.removeItem('cyber_cube_auth_token')
      localStorage.removeItem('cybercube_refresh_token')
      localStorage.removeItem('cybercube_organizations')
      localStorage.removeItem('cyber_cube_login_data')
      localStorage.removeItem('persisted_organization')
      localStorage.removeItem('cybercube_token_backup')
      localStorage.removeItem('cybercube_user_backup')
      
      // Clear sessionStorage as well
      sessionStorage.clear()
    }
    
    // Redirect to login page
    router.push('/login')
  }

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

