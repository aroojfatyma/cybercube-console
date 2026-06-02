"use client"

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import { useAuth } from '@/contexts/auth-context'
import { apiClient } from '@/lib/api-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Loader2, Shield, ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import {
  SESSION_EXPIRED_MESSAGE,
  SUBSCRIPTION_EXPIRED_ACCESS_MESSAGE,
} from '@/lib/auth-access-messages'

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [totpCode, setTotpCode] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isVerifyingUser, setIsVerifyingUser] = useState(false)
  const [showTotpInput, setShowTotpInput] = useState(false)
  const [mounted, setMounted] = useState(false)
  const { isAuthenticated, isLoading: authLoading, syncAuthFromStorage } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isRedirecting, setIsRedirecting] = useState(false)

  // Track mount state to prevent hydration mismatches
  useEffect(() => {
    setMounted(true)
  }, [])

  // Show toast when access was revoked (subscription expiry or session end)
  useEffect(() => {
    const subscriptionExpired = searchParams?.get('subscriptionExpired') === 'true'
    const sessionExpired = searchParams?.get('sessionExpired') === 'true'
    if (!mounted) return
    if (subscriptionExpired) {
      toast.info(SUBSCRIPTION_EXPIRED_ACCESS_MESSAGE)
    } else if (sessionExpired) {
      toast.info(SESSION_EXPIRED_MESSAGE)
    }
  }, [mounted, searchParams])

  // Redirect if already authenticated (but not if session expired)
  useEffect(() => {
    const accessRevoked =
      searchParams?.get('sessionExpired') === 'true' ||
      searchParams?.get('subscriptionExpired') === 'true'

    // Don't redirect if session expired - let user stay on login page
    if (accessRevoked) {
      return
    }
    
    if (mounted && !authLoading && isAuthenticated && !isRedirecting) {
      setIsRedirecting(true)
      const redirectPath = searchParams?.get('redirect') || '/'
      router.push(redirectPath)
    }
  }, [mounted, isAuthenticated, authLoading, router, isRedirecting, searchParams])

  // Show loading while checking authentication or before mount
  if (!mounted || authLoading || isRedirecting) {
    return (
      <div className="h-screen overflow-hidden login-page-bg">
        <div className="relative h-full login-page-gradient">
          <div className="radar-scan-bg">
            <div className="radar-blips" />
          </div>
          <main className="relative z-10 flex min-h-screen items-center justify-center px-6 py-14">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </main>
        </div>
      </div>
    )
  }

  // Don't render if authenticated (will redirect)
  if (isAuthenticated) {
    return null
  }

  /** Emails are case-insensitive; normalize so User@Example.com and user@example.com both work. */
  const normalizeLoginIdentifier = (value: string) => {
    const trimmed = value.trim()
    return trimmed.includes('@') ? trimmed.toLowerCase() : trimmed
  }

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!username.trim()) {
      toast.error('Please enter your username or email')
      return
    }

    setIsVerifyingUser(true)

    try {
      // Call API to verify if user exists using users endpoint
      const response = await apiClient.get<{
        id?: number
        username?: string
        email?: string
        userType?: string
        isTotpEnabled?: boolean
        found?: boolean
        user?: {
          id: number
          username: string
          email: string
          userType?: string
          isTotpEnabled: boolean
        }
        message?: string
      }>(`/users?emailOrUsername=${encodeURIComponent(normalizeLoginIdentifier(username))}`)

      // Check if there's an error or if user was not found
      if (response.error || response.status === 404 || (!response.data?.id && !response.data?.user && !response.data?.found)) {
        toast.error(response.error || 'User not found. Please check your username or email.')
        setIsVerifyingUser(false)
        return
      }

      // User found - show TOTP input
      if (response.data?.id || response.data?.user || response.data?.found === true) {
        setShowTotpInput(true)
      } else {
        toast.error('User not found. Please check your username or email.')
      }
      setIsVerifyingUser(false)
    } catch (error: any) {
      toast.error(error.message || 'An error occurred. Please try again.')
      setIsVerifyingUser(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!showTotpInput) {
      // If TOTP input is not shown, call handleContinue instead
      handleContinue(e)
      return
    }

    if (!username.trim()) {
      toast.error('Please enter your username or email')
      return
    }

    if (!totpCode.trim()) {
      toast.error('Please enter the TOTP code')
      return
    }

    if (totpCode.length < 6) {
      toast.error('TOTP code must be 6 digits')
      return
    }

    setIsLoading(true)

    try {
      const response = await apiClient.post<{
        accessToken?: string
        refreshToken?: string
        user?: {
          id: number
          firstname: string
          lastname: string
          username: string
          email: string
          userType: string
          role?: string
          isTotpEnabled: boolean
        }
        message?: string
      }>('/auth/login/totp', {
        usernameOrEmail: normalizeLoginIdentifier(username),
        totpCode: totpCode.trim(),
      })

      if (response.error) {
        toast.error(response.error || 'Invalid username or TOTP code. Please try again.')
        setIsLoading(false)
        return
      }

      // Extract accessToken and refreshToken from response
      const accessToken = response.data?.accessToken
      const refreshToken = response.data?.refreshToken

      if (accessToken) {
        // Store the bearer token
        apiClient.setAuthToken(accessToken)
        
        // Store refresh token if available
        if (refreshToken && typeof window !== 'undefined') {
          localStorage.setItem('cybercube_refresh_token', refreshToken)
        }
        
        // Store user data if available
        if (response.data?.user) {
          const userData = response.data.user
          
          // Transform user data to match auth context User interface
          const userToStore = {
            id: String(userData.id),
            username: userData.username,
            email: userData.email,
            role: userData.role || userData.userType || 'User',
          }
          localStorage.setItem('cybercube_user', JSON.stringify(userToStore))
        }

        // Sync auth context with the newly stored data
        syncAuthFromStorage()
        
        // Dispatch custom event to notify other components
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('cybercube-auth-sync'))
        }

        // Fetch organizations after successful login
        try {
          const orgResponse = await apiClient.get<any[]>('/organizations')
          if (!orgResponse.error && orgResponse.data) {
            const { extractArrayData } = await import('@/lib/api-utils')
            const organizations = extractArrayData(orgResponse)
            
            // Save organizations to localStorage in cubex-compatible format
            if (organizations.length > 0 && typeof window !== 'undefined') {
              localStorage.setItem('cybercube_organizations', JSON.stringify(organizations))
            }
          }
        } catch (orgError) {
          console.warn('Failed to fetch organizations on login:', orgError)
          // Don't block login if organization fetch fails
        }

        // Success - redirect to home or the redirect path
        toast.success(response.data?.message || 'Login successful!')
        
        // Wait a moment for auth context to update, then redirect
        setIsRedirecting(true)
        setTimeout(() => {
          const redirectPath = searchParams?.get('redirect') || '/'
          router.push(redirectPath)
        }, 300)
      } else {
        toast.error('No access token received. Please try again.')
        setIsLoading(false)
      }
    } catch (error: any) {
      toast.error(error.message || 'An error occurred. Please try again.')
      setIsLoading(false)
    }
  }

  return (
    <div className="h-screen overflow-hidden login-page-bg">
      <div className="relative h-full login-page-gradient">
        <div className="radar-scan-bg">
          <div className="radar-blips" />
        </div>

        <main className="relative z-10 flex min-h-screen items-center justify-center px-6 py-14">
          <Card 
            className="w-full max-w-[420px] border-border/50 bg-card/80 backdrop-blur-md shadow-lg"
            style={{
              borderRadius: '1rem',
            }}
          >
            <CardContent className="p-8">
              <div className="flex flex-col items-center justify-center space-y-6 w-full">
                {/* Centered Logo + Text */}
                <div className="flex flex-col items-center justify-center">
                  <Image
                    src="/cybercube-logo-console.svg"
                    alt="CyberCube"
                    width={199}
                    height={84}
                    className="object-contain block mb-0 w-full max-w-[180px] h-auto"
                    priority
                    unoptimized
                  />
                  <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground mt-4">
                    CyberCube
                  </p>
                  <p className="text-muted-foreground text-sm font-medium mt-2">
                    {showTotpInput ? 'Enter TOTP Code' : 'Secure Access Portal'}
                  </p>
                </div>

                {/* Login Form */}
                <form onSubmit={handleSubmit} className="w-full space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="username" className="text-left">
                      {showTotpInput ? 'Username or Email' : 'Username or Email'}
                    </Label>
                    <div className="relative">
                      <Input
                        id="username"
                        type="text"
                        placeholder="Enter your username or email"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        disabled={isLoading || isVerifyingUser || showTotpInput}
                        className="h-11 bg-background/50 border-border/50"
                        autoFocus={!showTotpInput}
                      />
                    </div>
                  </div>

                  {showTotpInput && (
                    <div className="space-y-2">
                      <Label htmlFor="totp-code" className="text-left">TOTP Code</Label>
                      <div className="relative">
                        <Shield className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="totp-code"
                          type="text"
                          placeholder="000000"
                          value={totpCode}
                          onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          disabled={isLoading}
                          className="h-11 pl-10 text-center text-2xl tracking-widest bg-background/50 border-border/50"
                          maxLength={6}
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="off"
                          spellCheck="false"
                          autoFocus
                        />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Enter the 6-digit code from your authenticator app
                      </p>
                    </div>
                  )}

                  <div className="flex gap-2">
                    {showTotpInput && (
                      <Button
                        type="button"
                        variant="outline"
                        className="h-11"
                        onClick={() => {
                          setShowTotpInput(false)
                          setTotpCode('')
                        }}
                        disabled={isLoading}
                      >
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Back
                      </Button>
                    )}
                    <Button 
                      type="submit" 
                      className={`h-11 font-semibold bg-primary hover:bg-primary/90 ${showTotpInput ? 'flex-1' : 'w-full'}`}
                      disabled={isLoading || isVerifyingUser}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Signing In...
                        </>
                      ) : isVerifyingUser ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Verifying...
                        </>
                      ) : showTotpInput ? (
                        <>
                          <Shield className="mr-2 h-4 w-4" />
                          Sign In
                        </>
                      ) : (
                        'Continue'
                      )}
                    </Button>
                  </div>
                </form>

                <div className="w-full border-t border-border/50 my-3" />

                <div className="flex flex-col space-y-1 w-full text-center">
                  <p className="text-muted-foreground text-sm">
                    Secure Enterprise Threat Intelligence Platform
                  </p>
                  <p className="text-muted-foreground/60 text-xs">
                    © {new Date().getFullYear()} CyberCube. All rights reserved.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
