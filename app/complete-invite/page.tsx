"use client"

import { useState, useEffect, useMemo, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import { apiClient } from '@/lib/api-client'
import { getErrorMessage } from '@/lib/api-utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Loader2, ShieldCheck, Copy, Check, QrCode, ChevronDown, Smartphone, Mail, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { getFrontendBaseUrl } from '@/lib/app-url'
import { PhoneNumberField } from '@/components/phone-country-code-input'
import { buildPhoneFieldsFromParts, getPhoneCountryOptions } from '@/lib/phone-utils'
import {
  DEFAULT_PHONE_COUNTRY_CODE,
  parseFullName,
  phoneFieldsFromUser,
} from '@/lib/user-management-utils'
import { joinUserNameParts } from '@/lib/user-display'

function maskEmail(email: string): string {
  const [local, domain] = email.split('@')
  if (!local || !domain) return email
  const visible = local.length <= 2 ? local[0] ?? '' : local.slice(0, 2)
  return `${visible}***@${domain}`
}

type InviteSetupAuthMethod = 'email_otp' | 'authenticator'

function readInviteSetupAuthMethod(data: unknown): InviteSetupAuthMethod {
  if (!data || typeof data !== 'object') return 'authenticator'
  const record = data as Record<string, unknown>
  const method = record.setupAuthMethod
  if (method === 'email_otp') return 'email_otp'
  if (method === 'authenticator') return 'authenticator'
  if (record.emailOtpEnabled === true) return 'email_otp'
  return 'authenticator'
}

function getNameFieldsFromFullName(fullName: string): { firstname: string; lastname?: string } {
  const trimmed = fullName.trim()
  const { firstname, lastname } = parseFullName(trimmed)
  const last = lastname.trim()
  return {
    firstname: firstname.trim() || trimmed,
    ...(last ? { lastname: last } : {}),
  }
}

function buildCompleteInvitePayload(
  token: string,
  userInfo: {
    fullName: string
    phoneCountryCode: string
    phoneNumber: string
    position: string
  },
): Record<string, string> | null {
  const phoneCountryCode = userInfo.phoneCountryCode.trim() || DEFAULT_PHONE_COUNTRY_CODE
  const phoneNumber = userInfo.phoneNumber.trim()
  const phoneFields = buildPhoneFieldsFromParts(phoneCountryCode, phoneNumber)
  if (!phoneFields) return null

  const { firstname, lastname } = getNameFieldsFromFullName(userInfo.fullName)
  const payload: Record<string, string> = {
    token,
    firstname,
    phone: phoneFields.phone,
    phoneCountryCode: phoneFields.phoneCountryCode,
    phoneNumber: phoneFields.phoneNumber,
  }
  if (lastname) payload.lastname = lastname
  if (userInfo.position.trim()) payload.position = userInfo.position.trim()
  const frontendBaseUrl = getFrontendBaseUrl()
  if (frontendBaseUrl) payload.frontendBaseUrl = frontendBaseUrl
  return payload
}

function CompleteInviteContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams?.get('token') || null
  
  const [userInfo, setUserInfo] = useState({
    fullName: '',
    phoneCountryCode: DEFAULT_PHONE_COUNTRY_CODE,
    phoneNumber: '',
    position: '',
  })
  const phoneCountryOptions = useMemo(() => getPhoneCountryOptions(), [])
  const [totpCode, setTotpCode] = useState('')
  const [emailOtpCode, setEmailOtpCode] = useState('')
  const [resendCooldown, setResendCooldown] = useState(0)
  const [setupAuthMethod, setSetupAuthMethod] = useState<InviteSetupAuthMethod>('authenticator')
  const [inviteEmail, setInviteEmail] = useState('')
  const [step, setStep] = useState<'loading' | 'email-username' | 'user-info' | 'verify-email-otp' | 'totp' | 'verify-totp'>('loading')
  const [isLoading, setIsLoading] = useState(false)
  const [emailOrUsername, setEmailOrUsername] = useState('')
  const [userData, setUserData] = useState<any>(null)
  const [qrCode, setQrCode] = useState<string>('')
  const [secret, setSecret] = useState<string>('')
  const [backupCodes, setBackupCodes] = useState<string[]>([])
  const [copiedSecret, setCopiedSecret] = useState(false)
  const [copiedCodes, setCopiedCodes] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [verifyResponseData, setVerifyResponseData] = useState<any>(null)

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendCooldown])

  useEffect(() => {
    // Wait for client-side hydration
    if (typeof window === 'undefined') return

    const trimmedToken = token?.trim()
    if (!trimmedToken) {
      toast.error('Invalid invite link. Missing token.')
      setTimeout(() => {
        router.push('/login')
      }, 1500)
      return
    }

    // First verify the token, then show email/username input
    const initializeFlow = async () => {
      setIsLoading(true)
      const verifyResult = await verifyInviteToken()
      
      if (verifyResult === null) {
        // Verification failed
        setIsLoading(false)
        return
      }
      
      // Verification succeeded - show email/username input
      setIsLoading(false)
      setStep('email-username')
    }

    initializeFlow()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  const handleSubmitEmailUsername = async (e: React.FormEvent) => {
    e.preventDefault()

    const emailOrUsernameValue = emailOrUsername.trim()
    if (!emailOrUsernameValue) {
      toast.error('Please enter your email or username')
      return
    }

    setIsLoading(true)

    try {
      // Call GET /users?emailOrUsername=...
      const response = await apiClient.get<{
        id?: number
        username?: string
        email?: string
        userType?: string
        firstname?: string
        lastname?: string
        isTotpEnabled?: boolean
        found?: boolean
        [key: string]: any
      }>(`/users?emailOrUsername=${encodeURIComponent(emailOrUsernameValue)}`)

      if (response.error) {
        toast.error(getErrorMessage(response, 'Failed to fetch user data. Please try again.'))
        setIsLoading(false)
        return
      }

        // Store user data and prefill profile fields when available
        if (response.data) {
          setUserData(response.data)
          const user = response.data
          if (typeof user.email === 'string' && user.email.includes('@')) {
            setInviteEmail(user.email.trim().toLowerCase())
          } else if (emailOrUsernameValue.includes('@')) {
            setInviteEmail(emailOrUsernameValue.trim().toLowerCase())
          }
          const phoneFields = phoneFieldsFromUser({
            phone: user.phone,
            phoneCountryCode: user.phoneCountryCode,
            phoneNumber: user.phoneNumber,
          })
          const prefilledFullName = joinUserNameParts(user.firstname, user.lastname)
          setUserInfo((prev) => ({
            ...prev,
            fullName: prefilledFullName || prev.fullName,
            phoneCountryCode: phoneFields.phoneNumber ? phoneFields.phoneCountryCode : prev.phoneCountryCode,
            phoneNumber: phoneFields.phoneNumber || prev.phoneNumber,
          }))
          const userMessage = response.data.message || response.message
          if (userMessage) {
            toast.success(userMessage)
          }
        }

      setIsLoading(false)
      setStep('user-info')
    } catch (error: any) {
      toast.error(getErrorMessage(error, 'An error occurred. Please try again.'))
      setIsLoading(false)
    }
  }

  const handleSubmitUserInfo = async (e: React.FormEvent) => {
    e.preventDefault()

    const fullName = userInfo.fullName.trim()
    const phoneNumber = userInfo.phoneNumber.trim()

    if (!fullName) {
      toast.error('Full name is required')
      return
    }
    const { firstname, lastname } = getNameFieldsFromFullName(fullName)
    if (firstname.length > 100) {
      toast.error('Name is too long (first part must be 100 characters or less)')
      return
    }
    if (lastname && lastname.length > 100) {
      toast.error('Name is too long (last part must be 100 characters or less)')
      return
    }

    if (!phoneNumber) {
      toast.error('Phone number is required')
      return
    }
    if (phoneNumber.length > 20) {
      toast.error('Phone number must be 20 characters or less')
      return
    }
    if (!buildPhoneFieldsFromParts(userInfo.phoneCountryCode, phoneNumber)) {
      toast.error('Please enter a valid phone number for the selected country code')
      return
    }

    setIsLoading(true)
    
    // Use stored verify response data (token was verified in useEffect)
    const verifyResult = { userId: userId, verifyData: verifyResponseData }
    
    if (!verifyResult.verifyData) {
      // If verify data is not available, verify again
      const verifyResultNew = await verifyInviteToken()
      if (verifyResultNew === null) {
        setIsLoading(false)
        return
      }
      verifyResult.userId = verifyResultNew.userId
      verifyResult.verifyData = verifyResultNew.verifyData
    }
    
    // Then proceed with auth setup
    const userIdToUse = verifyResult.userId || null

    if (setupAuthMethod === 'email_otp') {
      try {
        const sendResponse = await apiClient.post<{ message?: string }>(
          '/invites/send-verification-otp',
          { token },
        )
        if (sendResponse.error) {
          toast.error(getErrorMessage(sendResponse, 'Failed to send verification code. Please try again.'))
          setIsLoading(false)
          return
        }
        const sendMessage = sendResponse.data?.message || sendResponse.message
        toast.success(sendMessage || 'Verification code sent to your email.')
        setEmailOtpCode('')
        setResendCooldown(60)
        setStep('verify-email-otp')
        setIsLoading(false)
      } catch (error: unknown) {
        toast.error(getErrorMessage(error, 'Failed to send verification code. Please try again.'))
        setIsLoading(false)
      }
      return
    }

    await setupInviteAndTOTP(userIdToUse, verifyResult.verifyData)
  }

  const completeInviteAfterEmailOtp = async () => {
    if (!token) return false

    const payload = buildCompleteInvitePayload(token, userInfo)
    if (!payload) {
      toast.error('Please enter a valid phone number for the selected country code')
      return false
    }

    const inviteResponse = await apiClient.post<{
      message?: string
      accessToken?: string
      user?: unknown
    }>('/invites/complete', payload)

    if (inviteResponse.error) {
      toast.error(getErrorMessage(inviteResponse, 'Failed to complete account setup. Please try again.'))
      return false
    }

    apiClient.clearAuthSession()
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('cybercube-auth-sync'))
    }

    const successMessage = inviteResponse.data?.message || inviteResponse.message
    toast.success(successMessage || 'Account setup complete! Please sign in to continue.')
    setTimeout(() => {
      router.push('/login')
    }, 1500)
    return true
  }

  const handleResendInviteEmailOtp = async () => {
    if (!token || resendCooldown > 0 || isLoading) return

    setIsLoading(true)
    try {
      const sendResponse = await apiClient.post<{ message?: string }>(
        '/invites/send-verification-otp',
        { token },
      )
      if (sendResponse.error) {
        toast.error(getErrorMessage(sendResponse, 'Failed to resend code. Please try again.'))
        return
      }
      const sendMessage = sendResponse.data?.message || sendResponse.message
      toast.success(sendMessage || 'Verification code resent.')
      setResendCooldown(60)
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'Failed to resend code. Please try again.'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault()

    const otp = emailOtpCode.trim()
    if (!otp) {
      toast.error('Please enter the verification code')
      return
    }
    if (otp.length < 6) {
      toast.error('Verification code must be 6 digits')
      return
    }
    if (!token) {
      toast.error('Invalid invite link. Missing token.')
      return
    }

    setIsLoading(true)
    try {
      const verifyResponse = await apiClient.post<{ verified?: boolean; message?: string }>(
        '/invites/verify-email-otp',
        { token, otp },
      )
      if (verifyResponse.error) {
        toast.error(getErrorMessage(verifyResponse, 'Invalid verification code. Please try again.'))
        setIsLoading(false)
        return
      }

      const verified = verifyResponse.data?.verified
      if (verified === false) {
        toast.error('Invalid verification code. Please try again.')
        setIsLoading(false)
        return
      }

      await completeInviteAfterEmailOtp()
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, 'An error occurred. Please try again.'))
    } finally {
      setIsLoading(false)
    }
  }

  const setupTOTPOnly = async (verifyData: any = null) => {
    try {
      setIsLoading(true)
      
      // Always get fresh verify response to ensure we use the latest userId
      const verifyResult = await verifyInviteToken()
      
      let userIdValue: string | null = null
      if (verifyResult && verifyResult.verifyData) {
        // Use userId from the latest verify response
        userIdValue = verifyResult.verifyData.userId || verifyResult.userId || null
      } else if (verifyResult && verifyResult.userId) {
        userIdValue = verifyResult.userId
      } else if (verifyData) {
        // Fallback to passed verifyData parameter
        userIdValue = verifyData.userId || null
      } else if (verifyResponseData) {
        // Fallback to state verifyResponseData
        userIdValue = verifyResponseData.userId || null
      } else if (userId) {
        // Last resort: use state userId
        userIdValue = userId
      }
      
      // Prepare request body with userId
      const requestBody: any = {}
      if (userIdValue) {
        requestBody.userId = userIdValue
      }
      
      // Call TOTP setup endpoint directly with userId in body
      const totpResponse = await apiClient.post<{
        qrCodeUrl?: string
        secret?: string
        backupCodes?: string[]
      }>('/auth/totp/setup', requestBody)

      if (totpResponse.error) {
        toast.error(getErrorMessage(totpResponse, 'Failed to setup TOTP. Please try again.'))
        setIsLoading(false)
        return
      }

      // Extract QR code URL, secret, and backup codes from response
      const setupQrCodeUrl = totpResponse.data?.qrCodeUrl
      const setupSecretText = totpResponse.data?.secret
      const setupCodes = totpResponse.data?.backupCodes || []
      
      if (setupQrCodeUrl) {
        setQrCode(setupQrCodeUrl)
        if (setupSecretText) setSecret(setupSecretText)
        if (setupCodes.length > 0) setBackupCodes(setupCodes)
        setStep('totp')
        setIsLoading(false)
        // Show message from response if available, otherwise use default
        const totpMessage = totpResponse.data?.message || totpResponse.message
        toast.success(totpMessage || 'Scan the QR code with your authenticator app, or enter the secret manually')
      } else {
        const totpErrorMessage = totpResponse.data?.message || totpResponse.message || totpResponse.error
        toast.error(totpErrorMessage || 'QR code not received. Please try again.')
        setIsLoading(false)
      }
    } catch (error: any) {
      toast.error(getErrorMessage(error, 'An error occurred. Please try again.'))
      setIsLoading(false)
    }
  }

  const verifyInviteToken = async (): Promise<{ userId: string | null; verifyData: any | null } | null> => {
    if (!token) {
      toast.error('Invalid invite link. Missing token.')
      return null // Return null to indicate failure
    }

    try {
      let response = await apiClient.get<any>(`/invites/verify?token=${encodeURIComponent(token)}`)
      
      // Show success message if available (check both response.data.message and response.message)
      if (!response.error) {
        const message = response.data?.message || response.message
        if (message) {
          toast.success(message)
        }
      }
      
      // If verification fails with expired/invalid token error, try to relogin with existing token
      if (response.error && (response.error.includes('expired') || response.error.includes('Invalid') || response.error.includes('invalid'))) {
        // Check if user has an existing auth token
        const existingToken = typeof window !== 'undefined' 
          ? (localStorage.getItem('cybercube_token') || localStorage.getItem('cyber_cube_auth_token'))
          : null
        
        if (existingToken) {
          // User has an existing token, set it and retry verification
          apiClient.setAuthToken(existingToken, { syncRedux: false })
          
          // Retry verification with auth token
          try {
            const retryResponse = await apiClient.get<any>(`/invites/verify?token=${encodeURIComponent(token)}`)
            
            // If retry succeeds, use the retry response
            if (!retryResponse.error) {
              response = retryResponse
              // Show success message if available (check both response.data.message and response.message)
              const retryMessage = retryResponse.data?.message || retryResponse.message
              if (retryMessage) {
                toast.success(retryMessage)
              }
            } else {
              // Retry failed, but we'll proceed with existing auth token anyway
              // Don't show error - user is authenticated, allow them to proceed
              console.log('Invite token expired but user is authenticated, proceeding with auth token')
              // Clear the error so we can proceed
              response.error = undefined
            }
          } catch (retryError: any) {
            // Retry failed, but we'll continue with existing auth token
            console.log('Retry failed, but user is authenticated, proceeding')
            // Clear the error so we can proceed
            response.error = undefined
          }
        } else {
          // No existing token, show error
          toast.error(getErrorMessage(response, 'Invalid or expired invite token.'))
          return null
        }
      } else if (response.error) {
        // Other errors (not expired/invalid), show error
        toast.error(getErrorMessage(response, 'Invalid or expired invite token.'))
        return null
      }

      // Store verify response data for later use
      if (response.data) {
        setVerifyResponseData(response.data)
        setSetupAuthMethod(readInviteSetupAuthMethod(response.data))
        const email = response.data.email
        if (typeof email === 'string' && email.includes('@')) {
          setInviteEmail(email.trim().toLowerCase())
        }
      }

      // Extract user ID and access token from verify response if available
      // Check multiple possible field names for user ID and access token
      let userIdValue: string | null = null
      let accessTokenValue: string | null = null
      
      if (response.data) {
        userIdValue = response.data.userId || response.data.user_id || null
        accessTokenValue = response.data.accessToken || response.data.access_token || response.data.token || response.data.authToken || null
        
        // Set access token if available (for subsequent API calls)
        if (accessTokenValue) {
          apiClient.setAuthToken(accessTokenValue, { syncRedux: false })
        }
        
        if (userIdValue) {
          const userIdStr = String(userIdValue)
          setUserId(userIdStr)
          return { userId: userIdStr, verifyData: response.data }
        } else {
          // Token is valid but no userId found - return empty string to indicate success but no userId
          return { userId: null, verifyData: response.data }
        }
      }

      // Token is valid but no response data - check if we have existing auth
      const existingToken = typeof window !== 'undefined' 
        ? (localStorage.getItem('cybercube_token') || localStorage.getItem('cyber_cube_auth_token'))
        : null
      
      if (existingToken) {
        // User is authenticated, allow proceeding even without verify response data
        return { userId: null, verifyData: response.data || null }
      }

      // Token is valid but no response data
      return { userId: null, verifyData: response.data || null }
    } catch (error: any) {
      // On error, check if user has existing auth token
      const existingToken = typeof window !== 'undefined' 
        ? (localStorage.getItem('cybercube_token') || localStorage.getItem('cyber_cube_auth_token'))
        : null
      
      if (existingToken) {
        // User is authenticated, allow proceeding even if verification failed
        console.log('Verification error but user is authenticated, proceeding')
        apiClient.setAuthToken(existingToken, { syncRedux: false })
        return { userId: null, verifyData: null }
      }
      
      toast.error(getErrorMessage(error, 'Failed to verify invite token. Please try again.'))
      return null // Return null to indicate failure
    }
  }

  const setupInviteAndTOTP = async (verifiedUserId: string | null = null, verifyData: any = null) => {
    if (!token) return
    
    // Use verifyData parameter if provided, otherwise fall back to state
    const verifyResponseDataToUse = verifyData || verifyResponseData

    try {
      const payload = buildCompleteInvitePayload(token, userInfo)
      if (!payload) {
        toast.error('Please enter a valid phone number for the selected country code')
        setIsLoading(false)
        return
      }

      // Complete registration (activates account + triggers confirmation email on backend)
      const inviteResponse = await apiClient.post<{
        accessToken?: string
        user?: any
        qrCodeUrl?: string
        secret?: string
        backupCodes?: string[]
      }>('/invites/complete', payload)

      if (inviteResponse.error) {
        const errorMessage = inviteResponse.error || 'Invalid or expired invite token.'
        const errorData = inviteResponse.data as any
        
        // If error is expired/invalid token, check for existing auth token and retry
        const isExpiredError = 
          errorMessage.includes('expired') || 
          errorMessage.includes('Invalid') || 
          errorMessage.includes('invalid') ||
          errorData?.message?.includes('expired') ||
          errorData?.message?.includes('Invalid') ||
          errorData?.message?.includes('invalid')
        
        if (isExpiredError) {
          // Check if user has an existing auth token
          const existingToken = typeof window !== 'undefined' 
            ? (localStorage.getItem('cybercube_token') || localStorage.getItem('cyber_cube_auth_token'))
            : null
          
          if (existingToken) {
            // User has an existing token, set it and retry
            apiClient.setAuthToken(existingToken, { syncRedux: false })
            
            try {
              // Retry the complete invite request with auth token
              const retryResponse = await apiClient.post<{
                accessToken?: string
                user?: any
                qrCodeUrl?: string
                secret?: string
                backupCodes?: string[]
              }>('/invites/complete', payload)
              
              if (!retryResponse.error) {
                // Retry succeeded, use the retry response
                const accessToken = retryResponse.data?.accessToken

                if (accessToken) {
                  apiClient.setAuthToken(accessToken, { syncRedux: false })
                  if (retryResponse.data?.user) {
                    localStorage.setItem('cybercube_user', JSON.stringify(retryResponse.data.user))
                  }
                }

                const retrySuccessMessage = retryResponse.data?.message || retryResponse.message
                toast.success(retrySuccessMessage || 'Registration complete! Set up two-factor authentication next.')
                setIsLoading(false)
                await setupTOTPOnly(verifyResponseDataToUse)
                return
              } else {
                // Show error message from retry response if available
                toast.error(getErrorMessage(retryResponse, 'Failed to complete invite. Please try again.'))
              }
            } catch (retryError: any) {
              // Retry failed, continue with original error handling
              console.log('Retry with auth token failed, continuing with error handling')
            }
          }
        }
        
        // Check if error is "This invite has already been used" with statusCode 400
        const isAlreadyUsedError = 
          errorMessage === 'This invite has already been used' ||
          errorMessage?.includes('This invite has already been used') ||
          errorData?.message === 'This invite has already been used' ||
          (errorData?.statusCode === 400 && errorData?.message === 'This invite has already been used')
        
        // Call POST /users API even if complete API failed with "already used" error
        if (isAlreadyUsedError && (inviteResponse.status === 400 || errorData?.statusCode === 400)) {
          try {
            const userPostPayload: any = {}
            
            // Get properties from verify response
            // Verify response structure: { id, email, token, userType, userRole, subscriptionId, userId, ... }
            if (verifyResponseDataToUse) {
              // Required fields from verify response
              if (verifyResponseDataToUse.email) userPostPayload.email = verifyResponseDataToUse.email
              if (verifyResponseDataToUse.userType) userPostPayload.userType = verifyResponseDataToUse.userType
              
              // Map userRole to roles array
              if (verifyResponseDataToUse.userRole) {
                // If userRole is a string, convert to array
                userPostPayload.roles = Array.isArray(verifyResponseDataToUse.userRole) 
                  ? verifyResponseDataToUse.userRole 
                  : [verifyResponseDataToUse.userRole]
              }
              
              // Check nested user object if exists (fallback)
              if (verifyResponseDataToUse.user) {
                if (verifyResponseDataToUse.user.email && !userPostPayload.email) userPostPayload.email = verifyResponseDataToUse.user.email
                if (verifyResponseDataToUse.user.username && !userPostPayload.username) userPostPayload.username = verifyResponseDataToUse.user.username
                if (verifyResponseDataToUse.user.userType && !userPostPayload.userType) userPostPayload.userType = verifyResponseDataToUse.user.userType
                if (verifyResponseDataToUse.user.userRole && !userPostPayload.roles) {
                  userPostPayload.roles = Array.isArray(verifyResponseDataToUse.user.userRole)
                    ? verifyResponseDataToUse.user.userRole
                    : [verifyResponseDataToUse.user.userRole]
                }
              }
              
              // Generate username from email if not available
              if (!userPostPayload.username && userPostPayload.email) {
                userPostPayload.username = userPostPayload.email.split('@')[0]
              }
            }
            
            const { firstname, lastname } = getNameFieldsFromFullName(userInfo.fullName)
            userPostPayload.firstname = firstname
            if (lastname) userPostPayload.lastname = lastname
            
            // Use access token from verify response if available, otherwise try to get from storage
            const userPostResponse = await apiClient.post('/users', userPostPayload)
            
            if (userPostResponse.error) {
              const userPostErrorData = userPostResponse.data as any
              const userPostErrorMessage = userPostResponse.error || userPostErrorData?.message || ''
              
              // Check if error is 409 with "Username already exists" message
              const isUsernameExistsError = 
                userPostResponse.status === 409 &&
                (userPostErrorData?.statusCode === 409 || userPostResponse.status === 409) &&
                (userPostErrorData?.message === 'Username already exists' ||
                 userPostErrorMessage === 'Username already exists' ||
                 userPostErrorData?.message?.includes('Username already exists') ||
                 userPostErrorMessage?.includes('Username already exists'))
              
              if (isUsernameExistsError) {
                try {
                  // Always get fresh verify response to ensure we use the latest userId
                  const verifyResult = await verifyInviteToken()
                  
                  let userIdValue: string | null = null
                  if (verifyResult && verifyResult.verifyData) {
                    // Use userId from the latest verify response
                    userIdValue = verifyResult.verifyData.userId || verifyResult.userId || null
                  } else if (verifyResult && verifyResult.userId) {
                    userIdValue = verifyResult.userId
                  } else if (verifyResponseDataToUse) {
                    userIdValue = verifyResponseDataToUse.userId || verifyResponseDataToUse.user_id || null
                  } else if (userId) {
                    userIdValue = userId
                  }
                  
                  // Prepare request body with userId
                  const totpRequestBody: any = {}
                  if (userIdValue) {
                    totpRequestBody.userId = userIdValue
                  }
                  
                  // Call /auth/totp/setup API
                  const totpResponse = await apiClient.post<{
                    qrCodeUrl?: string
                    secret?: string
                    backupCodes?: string[]
                  }>('/auth/totp/setup', totpRequestBody)
                  
                  if (totpResponse.error) {
                    toast.error(getErrorMessage(totpResponse, 'Failed to setup TOTP.'))
                    setIsLoading(false)
                    return
                  } else if (totpResponse.data) {
                    // TOTP setup successful
                    const qrCodeUrl = totpResponse.data?.qrCodeUrl
                    const secretText = totpResponse.data?.secret
                    const codes = totpResponse.data?.backupCodes || []
                    
                    if (qrCodeUrl) {
                      setQrCode(qrCodeUrl)
                      if (secretText) setSecret(secretText)
                      if (codes.length > 0) setBackupCodes(codes)
                      setStep('totp')
                      setIsLoading(false)
                      // Show message from response if available, otherwise use default
                      const totpSetupMessage = totpResponse.data?.message || totpResponse.message
                      toast.success(totpSetupMessage || 'Setup Two-Factor Authentication by scanning the QR code.')
                      return // Don't show error message, proceed with TOTP setup
                    } else {
                      const totpInfoMessage = totpResponse.data?.message || totpResponse.message
                      toast.info(totpInfoMessage || 'TOTP setup initiated.')
                      setIsLoading(false)
                      return
                    }
                  }
                } catch (totpError: any) {
                  console.error('Error calling TOTP setup API:', totpError)
                  toast.error(getErrorMessage(totpError, 'Failed to setup TOTP.'))
                  setIsLoading(false)
                  return
                }
              } else {
                console.error('Error calling POST /users:', userPostResponse.error)
                toast.error(getErrorMessage(userPostResponse, 'Failed to create user record.'))
                setIsLoading(false)
                return
              }
            } else {
              // Show message from response if available, otherwise use default
              const userPostMessage = userPostResponse.data?.message || userPostResponse.message
              toast.success(userPostMessage || 'User record created successfully.')
            }
          } catch (userPostError: any) {
            console.error('Error calling POST /users:', userPostError)
            toast.error(getErrorMessage(userPostError, 'Failed to create user record.'))
          }
        }
        
        // Show error message if not handled above
        toast.error(getErrorMessage(inviteResponse, 'An error occurred. Please try again.'))
        setIsLoading(false)
        return
      }

      // Registration complete — continue to MFA setup (confirmation email sent by backend)
      const inviteSuccessMessage = inviteResponse.data?.message || inviteResponse.message
      toast.success(inviteSuccessMessage || 'Registration complete! Set up two-factor authentication next.')
      setIsLoading(false)
      await setupTOTPOnly(verifyResponseDataToUse)
      return
    } catch (error: any) {
      toast.error(getErrorMessage(error, 'An error occurred. Please try again.'))
      setIsLoading(false)
    }
  }

  const handleVerifyTOTP = async (e: React.FormEvent) => {
    e.preventDefault()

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
      // Always get fresh verify response to ensure we use the latest userId
      // Call verify again to get the most current response
      const verifyResult = await verifyInviteToken()
      
      let userIdValue: string | null = null
      if (verifyResult && verifyResult.verifyData) {
        // Use userId from the latest verify response
        userIdValue = verifyResult.verifyData.userId || verifyResult.userId || null
      } else if (verifyResult && verifyResult.userId) {
        userIdValue = verifyResult.userId
      } else if (verifyResponseData) {
        // Fallback to state verifyResponseData
        userIdValue = verifyResponseData.userId || verifyResponseData.user_id || null
      } else if (userId) {
        // Last resort: use state userId
        userIdValue = userId
      }
      
      // Prepare payload with totpCode and userId
      const enablePayload: any = {
        totpCode: totpCode.trim(),
      }
      
      if (userIdValue) {
        enablePayload.userId = userIdValue
      }
      
      // Ensure registration is completed (sends confirmation email if not already done)
      if (token && userInfo.phoneNumber.trim()) {
        try {
          const completePayload = buildCompleteInvitePayload(token, userInfo)
          if (completePayload) {
            await apiClient.post('/invites/complete', completePayload)
          }
        } catch (completeError: unknown) {
          console.error('Error completing invite before TOTP verify:', completeError)
        }
      }

      // Enable TOTP with the code
      const enableResponse = await apiClient.post<{
        message?: string
        accessToken?: string
        user?: any
      }>('/auth/totp/enable', enablePayload)

      if (enableResponse.error) {
        toast.error(getErrorMessage(enableResponse, 'Invalid TOTP code. Please try again.'))
        setIsLoading(false)
        return
      }

      // Clear invite onboarding session so global auth hooks do not treat it as a login
      apiClient.clearAuthSession()

      // Dispatch custom event to notify other components
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('cybercube-auth-sync'))
      }

      // Success — redirect to login
      const enableSuccessMessage = enableResponse.data?.message || enableResponse.message
      toast.success(enableSuccessMessage || 'TOTP enabled successfully! Please log in to continue.')
      setIsLoading(false)

      setTimeout(() => {
        router.push('/login')
      }, 1500)
    } catch (error: any) {
      toast.error(getErrorMessage(error, 'An error occurred. Please try again.'))
      setIsLoading(false)
    }
  }

  if (step === 'loading') {
    return (
      <div className="min-h-screen overflow-y-auto overflow-x-hidden login-page-bg">
        <div className="relative min-h-full login-page-gradient">
          <div className="radar-scan-bg">
            <div className="radar-blips" />
          </div>
          <main className="relative z-10 flex min-h-screen items-center justify-center px-6 py-14">
            <div className="flex flex-col items-center space-y-4">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-muted-foreground">Loading...</p>
            </div>
          </main>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen overflow-hidden login-page-bg">
      <div className="relative h-full login-page-gradient">
        <div className="radar-scan-bg">
          <div className="radar-blips" />
        </div>

        <main className="relative z-10 flex h-full min-h-0 flex-col items-center justify-center px-4 sm:px-6 py-6 sm:py-8">
          <div className={`w-full flex flex-1 min-h-0 flex-col items-center justify-center gap-6 sm:gap-8 ${step === 'totp' ? 'max-w-2xl' : step === 'email-username' || step === 'verify-totp' || step === 'verify-email-otp' ? 'max-w-sm' : 'max-w-md'}`}>
            {/* Logo and Title */}
            <div className="text-center shrink-0 space-y-3 w-full">
              <div className="flex justify-center items-center h-10 sm:h-12">
                <Image
                  src="/cybercube-logo-console.svg"
                  alt="CyberCube"
                  width={199}
                  height={84}
                  className="object-contain w-full max-w-[180px] h-auto"
                  priority
                  unoptimized
                />
              </div>
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground">
                  CyberCube
                </p>
                <h1 className="text-2xl font-bold text-foreground">
                  Complete Your Account Setup
                </h1>
                <p className="text-muted-foreground text-sm font-medium">
                  {step === 'email-username'
                    ? 'Enter your email or username to continue'
                    : step === 'user-info' 
                    ? 'Complete your profile information'
                    : step === 'verify-email-otp'
                    ? 'Verify your email address'
                    : step === 'totp' 
                    ? 'Setup Two-Factor Authentication'
                    : 'Verify TOTP Code'}
                </p>
              </div>
            </div>

            {/* Setup Card — content-sized for step 1 & verify-totp, fills space for user-info & totp */}
            <Card 
              className={`w-full border-border/50 bg-card/80 backdrop-blur-md shadow-lg ${step === 'email-username' || step === 'verify-totp' || step === 'verify-email-otp' ? 'shrink-0' : 'min-h-0 flex flex-1 flex-col'}`}
              style={{
                borderRadius: '1rem',
              }}
            >
              <CardHeader className={`shrink-0 space-y-1 ${step === 'email-username' || step === 'verify-totp' || step === 'verify-email-otp' ? 'px-4 pb-3 pt-4 sm:px-5' : 'pb-4 pt-4 sm:pb-5'}`}>
                <CardTitle className="text-xl sm:text-2xl text-center">
                  {step === 'email-username'
                    ? 'Enter Your Email or Username'
                    : step === 'user-info' 
                    ? 'Complete Your Profile' 
                    : step === 'verify-email-otp'
                    ? 'Verify Your Email'
                    : step === 'totp' 
                    ? 'Setup Two-Factor Authentication' 
                    : 'Verify TOTP Code'}
                </CardTitle>
                <CardDescription className="text-center">
                  {step === 'email-username'
                    ? 'Please enter your email address or username to continue'
                    : step === 'user-info'
                    ? 'Please provide your information to complete your account setup'
                    : step === 'verify-email-otp'
                    ? inviteEmail
                      ? `We sent a 6-digit code to ${maskEmail(inviteEmail)}`
                      : 'Enter the 6-digit code sent to your email'
                    : step === 'totp'
                    ? 'Scan the QR code with your authenticator app to enable two-factor authentication'
                    : 'Enter the 6-digit code from your authenticator app'
                  }
                </CardDescription>
              </CardHeader>
              <CardContent className={step === 'email-username' || step === 'verify-totp' || step === 'verify-email-otp' ? 'pt-0 px-4 sm:px-5 pb-4' : 'flex min-h-0 flex-1 flex-col pt-0 px-4 sm:px-6 pb-4 overflow-auto'}>
                {step === 'email-username' ? (
                  <form onSubmit={handleSubmitEmailUsername} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="email-username">Email or Username *</Label>
                      <Input
                        id="email-username"
                        type="text"
                        placeholder="Enter your email or username"
                        value={emailOrUsername}
                        onChange={(e) => setEmailOrUsername(e.target.value)}
                        disabled={isLoading}
                        className="h-11 bg-background/50 border-border/50"
                        required
                        autoFocus
                      />
                    </div>
                    <Button 
                      type="submit" 
                      className="w-full h-11 font-semibold bg-primary hover:bg-primary/90" 
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Checking...
                        </>
                      ) : (
                        'Continue'
                      )}
                    </Button>
                  </form>
                ) : step === 'user-info' ? (
                  <form onSubmit={handleSubmitUserInfo} className="flex min-h-0 flex-1 flex-col space-y-4 overflow-auto">
                    <div className="space-y-2">
                      <Label htmlFor="fullName">Full Name *</Label>
                      <Input
                        id="fullName"
                        type="text"
                        placeholder="Full name"
                        value={userInfo.fullName}
                        onChange={(e) => setUserInfo({ ...userInfo, fullName: e.target.value })}
                        disabled={isLoading}
                        className="h-11 bg-background/50 border-border/50"
                        required
                        autoFocus
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone Number *</Label>
                      <div className={isLoading ? 'pointer-events-none opacity-50' : undefined}>
                        <PhoneNumberField
                          countryCode={userInfo.phoneCountryCode}
                          phoneNumber={userInfo.phoneNumber}
                          onCountryCodeChange={(phoneCountryCode) =>
                            setUserInfo((prev) => ({ ...prev, phoneCountryCode }))
                          }
                          onPhoneNumberChange={(phoneNumber) =>
                            setUserInfo((prev) => ({ ...prev, phoneNumber }))
                          }
                          options={phoneCountryOptions}
                          className="h-11 max-w-none bg-background/50 border-border/50"
                          phonePlaceholder="Enter your phone number"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="position">Position / job title (optional)</Label>
                      <Input
                        id="position"
                        type="text"
                        placeholder="e.g. Security Analyst"
                        value={userInfo.position}
                        onChange={(e) => setUserInfo({ ...userInfo, position: e.target.value })}
                        disabled={isLoading}
                        className="h-11 bg-background/50 border-border/50"
                      />
                    </div>
                    <Button 
                      type="submit" 
                      className="w-full h-11 font-semibold bg-primary hover:bg-primary/90" 
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Processing...
                        </>
                      ) : setupAuthMethod === 'email_otp' ? (
                        'Continue to Email Verification'
                      ) : (
                        <>
                          Continue to Setup
                        </>
                      )}
                    </Button>
                  </form>
                ) : step === 'verify-email-otp' ? (
                  <form onSubmit={handleVerifyEmailOtp} className="space-y-4">
                    {inviteEmail ? (
                      <div className="space-y-2">
                        <Label htmlFor="invite-email">Email</Label>
                        <Input
                          id="invite-email"
                          type="email"
                          value={maskEmail(inviteEmail)}
                          readOnly
                          disabled
                          className="h-11 bg-background/50 border-border/50 text-muted-foreground"
                        />
                      </div>
                    ) : null}
                    <div className="space-y-2">
                      <Label htmlFor="email-otp-code">Verification Code</Label>
                      <Input
                        id="email-otp-code"
                        type="text"
                        inputMode="numeric"
                        placeholder="000000"
                        value={emailOtpCode}
                        onChange={(e) => setEmailOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        disabled={isLoading}
                        className="h-11 text-center text-2xl tracking-widest bg-background/50 border-border/50"
                        maxLength={6}
                        autoFocus
                        autoComplete="one-time-code"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck="false"
                      />
                    </div>

                    <Button
                      type="submit"
                      className="w-full h-11 font-semibold bg-primary hover:bg-primary/90"
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Verifying...
                        </>
                      ) : (
                        <>
                          <Mail className="mr-2 h-4 w-4" />
                          Verify Email
                        </>
                      )}
                    </Button>

                    <div className="flex items-center justify-between gap-3 text-sm">
                      <Button
                        type="button"
                        variant="link"
                        className="h-auto p-0 font-normal"
                        onClick={() => setStep('user-info')}
                        disabled={isLoading}
                      >
                        Back
                      </Button>
                      <Button
                        type="button"
                        variant="link"
                        className="h-auto p-0 font-normal"
                        onClick={handleResendInviteEmailOtp}
                        disabled={isLoading || resendCooldown > 0}
                      >
                        {resendCooldown > 0 ? (
                          `Resend in ${resendCooldown}s`
                        ) : (
                          <>
                            <RefreshCw className="mr-1 inline h-3.5 w-3.5" />
                            Resend code
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                ) : step === 'verify-totp' ? (
                  <form onSubmit={handleVerifyTOTP} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="totp-code">TOTP Code</Label>
                      <Input
                        id="totp-code"
                        type="text"
                        placeholder="000000"
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        disabled={isLoading}
                        className="h-11 text-center text-2xl tracking-widest bg-background/50 border-border/50"
                        maxLength={6}
                        autoFocus
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck="false"
                      />
                      <p className="text-sm text-muted-foreground text-center">
                        Enter the 6-digit code from your authenticator app
                      </p>
                    </div>

                    <Button 
                      type="submit" 
                      className="w-full h-11 font-semibold bg-primary hover:bg-primary/90" 
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Verifying...
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="mr-2 h-4 w-4" />
                          Verify TOTP
                        </>
                      )}
                    </Button>

                    <div className="text-center text-sm">
                      <Button
                        type="button"
                        variant="link"
                        className="p-0 h-auto font-normal"
                        onClick={() => setStep('totp')}
                        disabled={isLoading}
                      >
                        Back to QR Code
                      </Button>
                    </div>
                  </form>
                ) : step === 'totp' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-4 sm:gap-6 items-start h-full min-h-0">
                    {/* Left: QR code */}
                    <div className="flex flex-col items-center shrink-0">
                      <div
                        className="rounded-xl border border-border bg-card p-1 shadow-lg ring-2 ring-primary/20"
                        style={{ borderRadius: 'var(--radius)' }}
                      >
                        <div className="rounded-[calc(var(--radius)-4px)] overflow-hidden bg-white p-4">
                          {qrCode ? (
                            <img
                              src={qrCode}
                              alt="TOTP QR Code — scan with your authenticator app"
                              className="w-40 h-40 sm:w-48 sm:h-48 object-contain"
                            />
                          ) : (
                            <div className="w-40 h-40 sm:w-48 sm:h-48 flex items-center justify-center bg-muted/50">
                              <Loader2 className="h-10 w-10 animate-spin text-primary" />
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 mt-2 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                        <QrCode className="h-3 w-3" />
                        Secure 2FA
                      </span>
                    </div>

                    {/* Right: steps + actions */}
                    <div className="flex flex-col min-h-0 gap-3 sm:gap-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                          Step 2 of 3
                        </span>
                        <span className="h-1.5 w-6 rounded-full bg-muted" aria-hidden />
                        <span className="h-1.5 w-8 rounded-full bg-primary ring-2 ring-primary/30" aria-hidden />
                        <span className="h-1.5 w-6 rounded-full bg-muted" aria-hidden />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Scan with your authenticator app or use the secret key below.
                      </p>
                      <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                        <Smartphone className="h-4 w-4 shrink-0" />
                        Works with Google Authenticator, Microsoft Authenticator, Authy
                      </p>

                      {secret && (
                        <Collapsible className="rounded-lg border border-border/60 bg-muted/20">
                          <CollapsibleTrigger className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-foreground hover:bg-muted/30 transition-colors rounded-lg [&[data-state=open]>svg]:rotate-180">
                            <span>Manual entry — use secret key</span>
                            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform" />
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <div className="flex items-center gap-2 px-4 pb-4 pt-0">
                              <code className="flex-1 min-w-0 text-sm font-mono break-all text-muted-foreground bg-background/60 border border-border rounded-md px-3 py-2">
                                {secret}
                              </code>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-8 w-8 p-0 shrink-0 border-border"
                                onClick={async () => {
                                  await navigator.clipboard.writeText(secret)
                                  setCopiedSecret(true)
                                  setTimeout(() => setCopiedSecret(false), 2000)
                                  toast.success('Secret key copied')
                                }}
                              >
                                {copiedSecret ? (
                                  <Check className="h-4 w-4 text-primary" />
                                ) : (
                                  <Copy className="h-4 w-4" />
                                )}
                              </Button>
                            </div>
                          </CollapsibleContent>
                        </Collapsible>
                      )}

                      <Collapsible className="rounded-lg border border-border/50 bg-muted/10">
                        <CollapsibleTrigger className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted/20 transition-colors rounded-lg [&[data-state=open]>svg]:rotate-180">
                          <span>What is this QR code?</span>
                          <ChevronDown className="h-4 w-4 shrink-0 transition-transform" />
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <div className="px-4 pb-4 pt-0 text-sm text-muted-foreground leading-relaxed space-y-2">
                            <p>This QR code links your account to a two-factor authentication (2FA) app. After scanning, the app will generate temporary 6-digit codes that you’ll enter when signing in.</p>
                            <ol className="list-decimal list-inside space-y-1">
                              <li>Open a supported app on your phone.</li>
                              <li>Scan this QR code (or enter the secret key manually).</li>
                              <li>Tap &quot;I&apos;ve Scanned the QR Code&quot; below and enter the 6-digit code from the app.</li>
                            </ol>
                          </div>
                        </CollapsibleContent>
                      </Collapsible>

                      <Button
                        type="button"
                        className="w-full min-h-11 py-3 font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-md mt-auto shrink-0"
                        onClick={() => setStep('verify-totp')}
                      >
                        <ShieldCheck className="mr-2 h-4 w-4 shrink-0" />
                        I&apos;ve Scanned the QR Code
                      </Button>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            {/* Copyright */}
            <div className="shrink-0 pt-2 sm:pt-4 text-center">
              <p className="text-muted-foreground text-sm">© {new Date().getFullYear()} CyberCube. All rights reserved.</p>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

export default function CompleteInvitePage() {
  return (
    <Suspense fallback={
      <div className="h-screen overflow-hidden login-page-bg">
        <div className="relative h-full login-page-gradient">
          <div className="radar-scan-bg">
            <div className="radar-blips" />
          </div>
          <main className="relative z-10 flex min-h-screen items-center justify-center px-6 py-14">
            <div className="flex flex-col items-center space-y-4">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-muted-foreground">Loading...</p>
            </div>
          </main>
        </div>
      </div>
    }>
      <CompleteInviteContent />
    </Suspense>
  )
}

