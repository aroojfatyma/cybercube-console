"use client"

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import { useAuth } from '@/contexts/auth-context'
import { apiClient } from '@/lib/api-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Loader2, Shield, ArrowLeft, Mail, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import {
  SESSION_EXPIRED_MESSAGE,
  SUBSCRIPTION_EXPIRED_ACCESS_MESSAGE,
} from '@/lib/auth-access-messages'
import { resolvePostLoginPath } from '@/lib/client-subscription-routing'

type AuthInputMode = 'totp' | 'email_otp'

type LoginSuccessPayload = {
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
}

const OTP_RESEND_COOLDOWN_SEC = 60

function maskEmail(email: string): string {
  const [local, domain] = email.split('@')
  if (!local || !domain) return email
  const visible = local.length <= 2 ? local[0] ?? '' : local.slice(0, 2)
  return `${visible}***@${domain}`
}

type LoginInitiateResponse = {
  availableAuthMethods?: Array<string | { method?: string; label?: string }>
  emailOtpAvailable?: boolean
}

function hasEmailOtpAuthMethod(payload?: LoginInitiateResponse | null): boolean {
  if (!payload) return false
  if (payload.emailOtpAvailable === true) return true
  const methods = payload.availableAuthMethods ?? []
  return methods.some((entry) => {
    if (typeof entry === 'string') return entry === 'email_otp'
    return entry?.method === 'email_otp'
  })
}

function readEmailOtpEnabledFromUser(userData?: {
  emailOtpEnabled?: boolean
  email_otp_enabled?: boolean
  isTotpEnabled?: boolean
  user?: {
    emailOtpEnabled?: boolean
    email_otp_enabled?: boolean
    isTotpEnabled?: boolean
  }
}): boolean {
  if (!userData) return false
  return Boolean(
    userData.emailOtpEnabled ??
      userData.email_otp_enabled ??
      userData.user?.emailOtpEnabled ??
      userData.user?.email_otp_enabled,
  )
}

function readIsTotpEnabledFromUser(userData?: {
  isTotpEnabled?: boolean
  user?: { isTotpEnabled?: boolean }
}): boolean {
  if (!userData) return false
  return userData.isTotpEnabled === true || userData.user?.isTotpEnabled === true
}

function resolveDefaultAuthMode(
  emailOtpAvailable: boolean,
  totpAvailable: boolean,
): AuthInputMode {
  if (emailOtpAvailable && !totpAvailable) return 'email_otp'
  if (totpAvailable) return 'totp'
  if (emailOtpAvailable) return 'email_otp'
  return 'totp'
}

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [totpCode, setTotpCode] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isVerifyingUser, setIsVerifyingUser] = useState(false)
  const [showTotpInput, setShowTotpInput] = useState(false)
  const [authInputMode, setAuthInputMode] = useState<AuthInputMode>('totp')
  const [emailOtpAvailable, setEmailOtpAvailable] = useState(false)
  const [totpAvailable, setTotpAvailable] = useState(false)
  const [loginEmail, setLoginEmail] = useState('')
  const [isSendingOtp, setIsSendingOtp] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [mounted, setMounted] = useState(false)
  const resendTimerRef = useRef<number | null>(null)
  const { isAuthenticated, isLoading: authLoading, syncAuthFromStorage } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isRedirecting, setIsRedirecting] = useState(false)

  const clearResendTimer = useCallback(() => {
    if (resendTimerRef.current != null) {
      window.clearInterval(resendTimerRef.current)
      resendTimerRef.current = null
    }
  }, [])

  const startResendCooldown = useCallback(() => {
    clearResendTimer()
    setResendCooldown(OTP_RESEND_COOLDOWN_SEC)
    resendTimerRef.current = window.setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          clearResendTimer()
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }, [clearResendTimer])

  useEffect(() => {
    setMounted(true)
    return () => clearResendTimer()
  }, [clearResendTimer])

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

  useEffect(() => {
    const accessRevoked =
      searchParams?.get('sessionExpired') === 'true' ||
      searchParams?.get('subscriptionExpired') === 'true'

    if (accessRevoked) {
      return
    }

    if (mounted && !authLoading && isAuthenticated && !isRedirecting) {
      setIsRedirecting(true)
      const redirectPath = searchParams?.get('redirect') || '/'
      void resolvePostLoginPath(redirectPath).then((path) => router.push(path))
    }
  }, [mounted, isAuthenticated, authLoading, router, isRedirecting, searchParams])

  const completeLogin = useCallback(
    async (payload: LoginSuccessPayload) => {
      const accessToken = payload.accessToken
      const refreshToken = payload.refreshToken

      if (!accessToken) {
        toast.error('No access token received. Please try again.')
        return false
      }

      apiClient.setAuthToken(accessToken)

      if (refreshToken && typeof window !== 'undefined') {
        localStorage.setItem('cybercube_refresh_token', refreshToken)
      }

      if (payload.user) {
        const userData = payload.user
        const userToStore = {
          id: String(userData.id),
          username: userData.username,
          email: userData.email,
          role: userData.role || userData.userType || 'User',
        }
        localStorage.setItem('cybercube_user', JSON.stringify(userToStore))
      }

      syncAuthFromStorage()

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('cybercube-auth-sync'))
      }

      try {
        const orgResponse = await apiClient.get<unknown[]>('/organizations')
        if (!orgResponse.error && orgResponse.data) {
          const { extractArrayData } = await import('@/lib/api-utils')
          const organizations = extractArrayData(orgResponse)

          if (organizations.length > 0 && typeof window !== 'undefined') {
            localStorage.setItem('cybercube_organizations', JSON.stringify(organizations))
          }
        }
      } catch (orgError) {
        console.warn('Failed to fetch organizations on login:', orgError)
      }

      toast.success(payload.message || 'Login successful!')
      setIsRedirecting(true)
      const redirectPath = searchParams?.get('redirect') || '/'
      const nextPath = await resolvePostLoginPath(redirectPath)
      setTimeout(() => {
        router.push(nextPath)
      }, 300)
      return true
    },
    [router, searchParams, syncAuthFromStorage],
  )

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

  if (isAuthenticated) {
    return null
  }

  const normalizeLoginIdentifier = (value: string) => {
    const trimmed = value.trim()
    return trimmed.includes('@') ? trimmed.toLowerCase() : trimmed
  }

  const resolveLoginEmail = (userData?: {
    email?: string
    user?: { email?: string }
  }) => {
    const fromApi = userData?.email ?? userData?.user?.email
    if (fromApi?.trim()) return fromApi.trim().toLowerCase()
    const normalized = normalizeLoginIdentifier(username)
    return normalized.includes('@') ? normalized : ''
  }

  const checkEmailOtpAvailability = async (
    email: string,
    userData?: {
      emailOtpEnabled?: boolean
      email_otp_enabled?: boolean
      isTotpEnabled?: boolean
      user?: {
        emailOtpEnabled?: boolean
        email_otp_enabled?: boolean
        isTotpEnabled?: boolean
      }
    },
  ): Promise<boolean> => {
    if (readEmailOtpEnabledFromUser(userData)) {
      return true
    }

    try {
      const initiate = await apiClient.post<LoginInitiateResponse>(
        '/auth/login/initiate',
        { email, username: email, usernameOrEmail: email },
      )
      if (initiate.error) {
        return false
      }
      return hasEmailOtpAuthMethod(initiate.data)
    } catch {
      return false
    }
  }

  const resolveLoginAuthMethods = async (
    email: string,
    userData?: {
      emailOtpEnabled?: boolean
      email_otp_enabled?: boolean
      isTotpEnabled?: boolean
      user?: {
        emailOtpEnabled?: boolean
        email_otp_enabled?: boolean
        isTotpEnabled?: boolean
      }
    },
  ) => {
    const totpEnabled = readIsTotpEnabledFromUser(userData)
    const emailOtpEnabled = await checkEmailOtpAvailability(email, userData)
    const defaultMode = resolveDefaultAuthMode(emailOtpEnabled, totpEnabled)
    return {
      emailOtpAvailable: emailOtpEnabled,
      totpAvailable: totpEnabled,
      defaultMode,
    }
  }

  const sendEmailOtp = async (email: string, showSuccessToast = true) => {
    setIsSendingOtp(true)
    try {
      const response = await apiClient.post<{ message?: string }>('/auth/send-otp', { email })
      if (response.error) {
        toast.error(response.error || 'Failed to send email OTP. Please try again.')
        return false
      }
      if (showSuccessToast) {
        toast.success(response.data?.message || 'OTP sent to your email address.')
      }
      startResendCooldown()
      return true
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Failed to send email OTP.')
      return false
    } finally {
      setIsSendingOtp(false)
    }
  }

  const handleSwitchToEmailOtp = async () => {
    if (!loginEmail) {
      toast.error('A registered email address is required for email OTP.')
      return
    }
    const sent = await sendEmailOtp(loginEmail)
    if (!sent) return
    setAuthInputMode('email_otp')
    setTotpCode('')
  }

  const handleSwitchToTotp = () => {
    setAuthInputMode('totp')
    setTotpCode('')
    clearResendTimer()
    setResendCooldown(0)
  }

  const handleResendOtp = async () => {
    if (!loginEmail || resendCooldown > 0 || isSendingOtp) return
    await sendEmailOtp(loginEmail)
  }

  const resetAuthStep = () => {
    setShowTotpInput(false)
    setAuthInputMode('totp')
    setEmailOtpAvailable(false)
    setTotpAvailable(false)
    setLoginEmail('')
    setTotpCode('')
    clearResendTimer()
    setResendCooldown(0)
  }

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!username.trim()) {
      toast.error('Please enter your username or email')
      return
    }

    setIsVerifyingUser(true)

    try {
      const response = await apiClient.get<{
        id?: number
        username?: string
        email?: string
        userType?: string
        isTotpEnabled?: boolean
        emailOtpEnabled?: boolean
        email_otp_enabled?: boolean
        found?: boolean
        user?: {
          id: number
          username: string
          email: string
          userType?: string
          isTotpEnabled: boolean
          emailOtpEnabled?: boolean
          email_otp_enabled?: boolean
        }
        message?: string
      }>(`/users?emailOrUsername=${encodeURIComponent(normalizeLoginIdentifier(username))}`)

      if (response.error || response.status === 404 || (!response.data?.id && !response.data?.user && !response.data?.found)) {
        toast.error(response.error || 'User not found. Please check your username or email.')
        setIsVerifyingUser(false)
        return
      }

      if (response.data?.id || response.data?.user || response.data?.found === true) {
        const email = resolveLoginEmail(response.data)
        setLoginEmail(email)
        setShowTotpInput(true)

        const methods = await resolveLoginAuthMethods(email, response.data)
        setEmailOtpAvailable(methods.emailOtpAvailable)
        setTotpAvailable(methods.totpAvailable)
        setAuthInputMode(methods.defaultMode)
        setTotpCode('')

        if (methods.defaultMode === 'email_otp' && email) {
          await sendEmailOtp(email)
        }
      } else {
        toast.error('User not found. Please check your username or email.')
      }
      setIsVerifyingUser(false)
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'An error occurred. Please try again.')
      setIsVerifyingUser(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!showTotpInput) {
      handleContinue(e)
      return
    }

    if (!username.trim()) {
      toast.error('Please enter your username or email')
      return
    }

    if (!totpCode.trim()) {
      toast.error(authInputMode === 'email_otp' ? 'Please enter the email OTP code' : 'Please enter the TOTP code')
      return
    }

    if (totpCode.length < 6) {
      toast.error('Code must be 6 digits')
      return
    }

    setIsLoading(true)

    try {
      if (authInputMode === 'email_otp') {
        if (!loginEmail) {
          toast.error('Email address is required for OTP verification.')
          setIsLoading(false)
          return
        }

        const response = await apiClient.post<LoginSuccessPayload>('/auth/verify-otp', {
          email: loginEmail,
          otp: totpCode.trim(),
        })

        if (response.error) {
          toast.error(response.error || 'Invalid or expired email OTP. Please try again.')
          setIsLoading(false)
          return
        }

        const ok = await completeLogin(response.data ?? {})
        if (!ok) setIsLoading(false)
        return
      }

      const response = await apiClient.post<LoginSuccessPayload>('/auth/login/totp', {
        usernameOrEmail: normalizeLoginIdentifier(username),
        totpCode: totpCode.trim(),
      })

      if (response.error) {
        toast.error(response.error || 'Invalid username or TOTP code. Please try again.')
        setIsLoading(false)
        return
      }

      const ok = await completeLogin(response.data ?? {})
      if (!ok) setIsLoading(false)
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'An error occurred. Please try again.')
      setIsLoading(false)
    }
  }

  const codeLabel = authInputMode === 'email_otp' ? 'Email OTP Code' : 'Authenticator Code'
  const verifySubtitle =
    authInputMode === 'email_otp'
      ? loginEmail
        ? `We sent a 6-digit code to ${maskEmail(loginEmail)}`
        : 'Enter the 6-digit code sent to your email'
      : 'Enter the 6-digit code from your authenticator app'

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
                <div className="flex flex-col items-center justify-center text-center">
                  <Image
                    src="/cybercube-logo-console.svg"
                    alt="CyberCube"
                    width={199}
                    height={84}
                    className="object-contain block mb-0 w-full max-w-[180px] h-auto"
                    priority
                    unoptimized
                  />
                  {!showTotpInput ? (
                    <>
                      <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground mt-4">
                        CyberCube
                      </p>
                      <p className="text-muted-foreground text-sm font-medium mt-2">
                        Secure Access Portal
                      </p>
                    </>
                  ) : (
                    <>
                      <h1 className="mt-5 text-lg font-semibold text-foreground">
                        Verify Your Identity
                      </h1>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Enter your credentials to access the platform
                      </p>
                    </>
                  )}
                </div>

                <form onSubmit={handleSubmit} className="w-full space-y-4">
                  {!showTotpInput ? (
                    <div className="space-y-2">
                      <Label htmlFor="username" className="text-left">
                        Username or Email
                      </Label>
                      <Input
                        id="username"
                        type="text"
                        placeholder="Enter your username or email"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        disabled={isLoading || isVerifyingUser}
                        className="h-11 bg-background/50 border-border/50"
                        autoFocus
                      />
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <Label className="text-left text-muted-foreground">Username or Email</Label>
                        <div className="flex h-11 items-center rounded-md border border-border/50 bg-muted/30 px-3 text-sm text-muted-foreground">
                          {username}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="totp-code" className="text-left">
                          {codeLabel}
                        </Label>
                        <div className="relative">
                          {authInputMode === 'email_otp' ? (
                            <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          ) : (
                            <Shield className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          )}
                          <Input
                            id="totp-code"
                            type="text"
                            inputMode="numeric"
                            placeholder="000000"
                            value={totpCode}
                            onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            disabled={isLoading || isSendingOtp}
                            className="h-12 border-border/50 bg-background/50 pl-10 text-center text-2xl tracking-[0.35em]"
                            maxLength={6}
                            autoComplete="one-time-code"
                            autoCorrect="off"
                            autoCapitalize="off"
                            spellCheck="false"
                            autoFocus
                          />
                        </div>
                        <p className="text-sm text-muted-foreground">{verifySubtitle}</p>
                      </div>

                      <Button
                        type="submit"
                        className="h-11 w-full font-semibold bg-primary hover:bg-primary/90"
                        disabled={isLoading || isVerifyingUser || isSendingOtp}
                      >
                        {isLoading ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Signing In...
                          </>
                        ) : (
                          <>
                            {authInputMode === 'email_otp' ? (
                              <Mail className="mr-2 h-4 w-4" />
                            ) : (
                              <Shield className="mr-2 h-4 w-4" />
                            )}
                            Sign In
                          </>
                        )}
                      </Button>

                      {emailOtpAvailable && totpAvailable ? (
                        <>
                          <div className="relative flex items-center py-1">
                            <div className="flex-grow border-t border-border/60" />
                            <span className="mx-3 shrink-0 text-xs text-muted-foreground">
                              or sign in another way
                            </span>
                            <div className="flex-grow border-t border-border/60" />
                          </div>

                          <Button
                            type="button"
                            variant="outline"
                            className="h-11 w-full border-border/60 bg-transparent font-normal"
                            onClick={() =>
                              authInputMode === 'email_otp'
                                ? handleSwitchToTotp()
                                : void handleSwitchToEmailOtp()
                            }
                            disabled={isLoading || isSendingOtp || isVerifyingUser}
                          >
                            {authInputMode === 'email_otp' ? (
                              <>
                                <Shield className="mr-2 h-4 w-4" />
                                Use Authenticator App instead
                              </>
                            ) : isSendingOtp ? (
                              <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Sending OTP…
                              </>
                            ) : (
                              <>
                                <Mail className="mr-2 h-4 w-4" />
                                Use Email OTP instead
                              </>
                            )}
                          </Button>
                        </>
                      ) : null}

                      <div className="flex items-center justify-between pt-1 text-sm">
                        <button
                          type="button"
                          className="inline-flex items-center text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
                          onClick={resetAuthStep}
                          disabled={isLoading || isSendingOtp}
                        >
                          <ArrowLeft className="mr-1.5 h-4 w-4" />
                          Back
                        </button>

                        {authInputMode === 'email_otp' ? (
                          <div className="inline-flex items-center gap-1.5 text-muted-foreground">
                            {resendCooldown > 0 ? (
                              <>
                                <span>Resend code in</span>
                                <span className="font-medium text-primary">{resendCooldown}s</span>
                              </>
                            ) : (
                              <button
                                type="button"
                                className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline disabled:opacity-50"
                                onClick={() => void handleResendOtp()}
                                disabled={isLoading || isSendingOtp}
                              >
                                {isSendingOtp ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    Sending…
                                  </>
                                ) : (
                                  <>
                                    Resend code
                                    <RefreshCw className="h-3.5 w-3.5" />
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        ) : (
                          <span />
                        )}
                      </div>
                    </>
                  )}

                  {!showTotpInput ? (
                    <Button
                      type="submit"
                      className="h-11 w-full font-semibold bg-primary hover:bg-primary/90"
                      disabled={isLoading || isVerifyingUser || isSendingOtp}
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
                      ) : (
                        'Continue'
                      )}
                    </Button>
                  ) : null}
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
