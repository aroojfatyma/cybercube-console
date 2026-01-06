"use client"

import React, { createContext, useContext, useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { apiClient } from '@/lib/api-client'
import { toast } from 'sonner'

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
  // Initialize user from localStorage synchronously to avoid hydration errors
  const getInitialUser = (): User | null => {
    if (typeof window === 'undefined') return null
    try {
      const savedUser = localStorage.getItem('cybercube_user')
      const savedToken = localStorage.getItem('cybercube_token')
      
      if (savedUser && savedToken) {
        const userData = JSON.parse(savedUser)
        return userData
      }
    } catch (error) {
      // If parsing fails, clear corrupted data
      if (typeof window !== 'undefined') {
        localStorage.removeItem('cybercube_user')
        localStorage.removeItem('cybercube_token')
      }
    }
    return null
  }

  const [user, setUser] = useState<User | null>(getInitialUser)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  // Function to sync auth state from localStorage (for updates after initial load)
  const syncAuthFromStorage = React.useCallback(() => {
    if (typeof window === 'undefined') return
    
    const savedUser = localStorage.getItem('cybercube_user')
    const savedToken = localStorage.getItem('cybercube_token')
    
    if (savedUser && savedToken) {
      try {
        const userData = JSON.parse(savedUser)
        setUser(userData)
      } catch (error) {
        localStorage.removeItem('cybercube_user')
        localStorage.removeItem('cybercube_token')
        setUser(null)
      }
    } else {
      setUser(null)
    }
  }, [])

  useEffect(() => {
    // Sync on mount to catch any changes (though initial state is already set)
    syncAuthFromStorage()
    setIsLoading(false)
  }, [syncAuthFromStorage])

  // Listen for storage changes (e.g., from other tabs or direct localStorage updates)
  useEffect(() => {
    if (typeof window === 'undefined') return

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'cybercube_user' || e.key === 'cybercube_token') {
        syncAuthFromStorage()
      }
    }

    // Listen for custom storage events (for same-tab updates)
    const handleCustomStorageChange = () => {
      syncAuthFromStorage()
    }

    window.addEventListener('storage', handleStorageChange)
    window.addEventListener('cybercube-auth-sync', handleCustomStorageChange)
    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('cybercube-auth-sync', handleCustomStorageChange)
    }
  }, [syncAuthFromStorage])

  const login = async (username: string, password: string): Promise<boolean> => {
    setIsLoading(true)
    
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
        setIsLoading(false)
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
        
        setUser(userToStore)
        localStorage.setItem('cybercube_user', JSON.stringify(userToStore))
        setIsLoading(false)
        return true
      } else {
        toast.error('No token received from API. Please try again.')
        setIsLoading(false)
        return false
      }
    } catch (error: any) {
      toast.error(error.message || 'An error occurred during login. Please try again.')
      setIsLoading(false)
      return false
    }
  }

  const logout = () => {
    // Clear user state
    setUser(null)
    
    // Remove auth token
    apiClient.removeAuthToken()
    
    // Clear all stored authentication data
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

  // Check authentication status from both user state and localStorage
  const isAuthenticated = React.useMemo(() => {
    if (typeof window === 'undefined') return !!user
    const savedUser = localStorage.getItem('cybercube_user')
    const savedToken = localStorage.getItem('cybercube_token')
    return !!(user || (savedUser && savedToken))
  }, [user])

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

