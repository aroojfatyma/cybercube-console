"use client"

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import { apiClient } from '@/lib/api-client'
import { getErrorMessage } from '@/lib/api-utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Loader2, ShieldCheck, Copy, Check } from 'lucide-react'
import { toast } from 'sonner'

function CompleteInviteContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams?.get('token') || null
  
  const [userInfo, setUserInfo] = useState({
    firstname: '',
    lastname: '',
    phone: '',
    linkedin: ''
  })
  const [totpCode, setTotpCode] = useState('')
  const [step, setStep] = useState<'loading' | 'email-username' | 'user-info' | 'totp' | 'verify-totp'>('loading')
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

        // Store user data
        if (response.data) {
          setUserData(response.data)
          // Show message from response if available (check both response.data.message and response.message)
          const userMessage = response.data.message || response.message
          if (userMessage) {
            toast.success(userMessage)
          }
        }

      // Skip user-info form and proceed directly to TOTP setup
      setIsLoading(false)
      
      // Always verify again to get the latest userId from the verify response
      const verifyResultNew = await verifyInviteToken()
      if (verifyResultNew === null) {
        setIsLoading(false)
        return
      }
      
      // Use userId and verifyData from the latest verify response
      const verifyResult = { 
        userId: verifyResultNew.userId, 
        verifyData: verifyResultNew.verifyData 
      }
      
      // Setup TOTP directly without user-info (pass verifyData with latest userId)
      await setupTOTPOnly(verifyResult.verifyData)
    } catch (error: any) {
      toast.error(getErrorMessage(error, 'An error occurred. Please try again.'))
      setIsLoading(false)
    }
  }

  const handleSubmitUserInfo = async (e: React.FormEvent) => {
    e.preventDefault()

    const firstname = userInfo.firstname.trim()
    const lastname = userInfo.lastname.trim()
    const phone = userInfo.phone.trim()
    const linkedin = userInfo.linkedin.trim()

    // Validate firstname
    if (!firstname) {
      toast.error('Please enter your first name')
      return
    }
    if (firstname.length < 2) {
      toast.error('First name must be at least 2 characters')
      return
    }
    if (firstname.length > 100) {
      toast.error('First name must be 100 characters or less')
      return
    }

    // Validate lastname
    if (!lastname) {
      toast.error('Please enter your last name')
      return
    }
    if (lastname.length < 2) {
      toast.error('Last name must be at least 2 characters')
      return
    }
    if (lastname.length > 100) {
      toast.error('Last name must be 100 characters or less')
      return
    }

    // Validate phone if provided
    if (phone && phone.length > 20) {
      toast.error('Phone number must be 20 characters or less')
      return
    }

    // Validate linkedin URL if provided
    if (linkedin) {
      if (linkedin.length > 255) {
        toast.error('LinkedIn URL must be 255 characters or less')
        return
      }
      try {
        new URL(linkedin)
      } catch {
        toast.error('Please enter a valid LinkedIn URL (e.g., https://linkedin.com/in/your-profile)')
        return
      }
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
    
    // Then proceed with complete and TOTP setup
    const userIdToUse = verifyResult.userId || null
    await setupInviteAndTOTP(userIdToUse, verifyResult.verifyData)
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
          apiClient.setAuthToken(existingToken)
          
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
          apiClient.setAuthToken(accessTokenValue)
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
        apiClient.setAuthToken(existingToken)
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
      // Prepare payload - only include optional fields if they have values
      const payload: any = {
        token: token,
        firstname: userInfo.firstname.trim(),
        lastname: userInfo.lastname.trim()
      }
      
      // Only add phone if provided
      if (userInfo.phone.trim()) {
        payload.phone = userInfo.phone.trim()
      }
      
      // Only add linkedin if provided
      if (userInfo.linkedin.trim()) {
        payload.linkedin = userInfo.linkedin.trim()
      }

      // First, complete/verify the invite with the token and user info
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
            apiClient.setAuthToken(existingToken)
            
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
                  // Store the bearer token
                  apiClient.setAuthToken(accessToken)
                  
                  // Store user data if available
                  if (retryResponse.data?.user) {
                    const userData = retryResponse.data.user
                    localStorage.setItem('cybercube_user', JSON.stringify(userData))
                  }
                }

                // Call /invites/complete API again to ensure invite is marked as complete
                if (token) {
                  try {
                    // Only token is required, other fields are optional
                    const completePayload: any = {
                      token: token,
                    }

                    const completeResponse = await apiClient.post('/invites/complete', completePayload)
                    
                    // Show message from complete response if available
                    if (completeResponse.data?.message || completeResponse.message) {
                      const completeMessage = completeResponse.data?.message || completeResponse.message
                      toast.success(completeMessage)
                    }
                  } catch (completeError: any) {
                    // Don't block redirect if complete API fails, just log it
                    console.error('Error calling /invites/complete:', completeError)
                  }
                }

                // Success - redirect to login page immediately
                // Show message from response if available, otherwise use default
                const retrySuccessMessage = retryResponse.data?.message || retryResponse.message
                toast.success(retrySuccessMessage || 'Invite completed successfully!')
                setIsLoading(false)
                setTimeout(() => {
                  router.push('/login')
                }, 1500)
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
            
            // Get firstname and lastname from form (userInfo)
            userPostPayload.firstname = userInfo.firstname.trim()
            userPostPayload.lastname = userInfo.lastname.trim()
            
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

      // On success, redirect to login immediately without any further API calls
      // Extract tokens and user data
      const accessToken = inviteResponse.data?.accessToken

      if (accessToken) {
        // Store the bearer token
        apiClient.setAuthToken(accessToken)
        
        // Store user data if available
        if (inviteResponse.data?.user) {
          const userData = inviteResponse.data.user
          localStorage.setItem('cybercube_user', JSON.stringify(userData))
        }
      }

      // Call /invites/complete API again to ensure invite is marked as complete
      if (token) {
        try {
          // Only token is required, other fields are optional
          const completePayload: any = {
            token: token,
          }

          const completeResponse = await apiClient.post('/invites/complete', completePayload)
          
          // Show message from complete response if available
          if (completeResponse.data?.message || completeResponse.message) {
            const completeMessage = completeResponse.data?.message || completeResponse.message
            toast.success(completeMessage)
          }
        } catch (completeError: any) {
          // Don't block redirect if complete API fails, just log it
          console.error('Error calling /invites/complete:', completeError)
        }
      }

      // Success - redirect to login page immediately
      // Show message from response if available, otherwise use default
      const inviteSuccessMessage = inviteResponse.data?.message || inviteResponse.message
      toast.success(inviteSuccessMessage || 'Invite completed successfully!')
      setIsLoading(false)
      setTimeout(() => {
        router.push('/login')
      }, 1500)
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

      // Clear existing logged in user data
      apiClient.removeAuthToken()
      
      if (typeof window !== 'undefined') {
        // Remove user data
        localStorage.removeItem('cybercube_user')
      }

      // Dispatch custom event to notify other components
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('cybercube-auth-sync'))
      }

      // Call /invites/complete API before redirecting to ensure invite is marked as complete
      if (token) {
        try {
          // Only token is required, other fields are optional
          const completePayload: any = {
            token: token,
          }

          const completeResponse = await apiClient.post('/invites/complete', completePayload)
          
          // Show message from complete response if available
          if (completeResponse.data?.message || completeResponse.message) {
            const completeMessage = completeResponse.data?.message || completeResponse.message
            toast.success(completeMessage)
          }
        } catch (completeError: any) {
          // Don't block redirect if complete API fails, just log it
          console.error('Error calling /invites/complete:', completeError)
        }
      }

      // Success - clear data and redirect to login page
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
    <div className="min-h-screen overflow-y-auto overflow-x-hidden login-page-bg">
      <div className="relative min-h-full login-page-gradient">
        <div className="radar-scan-bg">
          <div className="radar-blips" />
        </div>

        <main className="relative z-10 flex min-h-full flex-col items-center justify-start px-4 sm:px-6 py-8 pb-16">
          <div className="w-full max-w-md flex flex-col space-y-8">
            {/* Logo and Title */}
            <div className="text-center space-y-4">
              <div className="flex justify-center items-center min-h-12">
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
                <h1 className="text-2xl font-bold text-foreground">Complete Your Account Setup</h1>
                <p className="text-muted-foreground text-sm font-medium">
                  {step === 'email-username'
                    ? 'Enter your email or username to continue'
                    : step === 'user-info' 
                    ? 'Complete your profile information'
                    : step === 'totp' 
                    ? 'Setup Two-Factor Authentication'
                    : 'Verify TOTP Code'}
                </p>
              </div>
            </div>

            {/* Setup Card */}
            <Card 
              className="w-full border-border/50 bg-card/80 backdrop-blur-md shadow-lg"
              style={{
                borderRadius: '1rem',
              }}
            >
              <CardHeader className="space-y-1 pb-6">
                <CardTitle className="text-2xl text-center">
                  {step === 'email-username'
                    ? 'Enter Your Email or Username'
                    : step === 'user-info' 
                    ? 'Complete Your Profile' 
                    : step === 'totp' 
                    ? 'Setup Two-Factor Authentication' 
                    : 'Verify TOTP Code'}
                </CardTitle>
                <CardDescription className="text-center">
                  {step === 'email-username'
                    ? 'Please enter your email address or username to continue'
                    : step === 'user-info'
                    ? 'Please provide your information to complete your account setup'
                    : step === 'totp'
                    ? 'Scan the QR code with your authenticator app to enable two-factor authentication'
                    : 'Enter the 6-digit code from your authenticator app'
                  }
                </CardDescription>
              </CardHeader>
              <CardContent>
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
                  <form onSubmit={handleSubmitUserInfo} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="firstname">First Name *</Label>
                      <Input
                        id="firstname"
                        type="text"
                        placeholder="Enter your first name"
                        value={userInfo.firstname}
                        onChange={(e) => setUserInfo({ ...userInfo, firstname: e.target.value })}
                        disabled={isLoading}
                        className="h-11 bg-background/50 border-border/50"
                        required
                        autoFocus
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastname">Last Name *</Label>
                      <Input
                        id="lastname"
                        type="text"
                        placeholder="Enter your last name"
                        value={userInfo.lastname}
                        onChange={(e) => setUserInfo({ ...userInfo, lastname: e.target.value })}
                        disabled={isLoading}
                        className="h-11 bg-background/50 border-border/50"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone Number</Label>
                      <Input
                        id="phone"
                        type="tel"
                        placeholder="Enter your phone number"
                        value={userInfo.phone}
                        onChange={(e) => setUserInfo({ ...userInfo, phone: e.target.value })}
                        disabled={isLoading}
                        className="h-11 bg-background/50 border-border/50"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="linkedin">LinkedIn Profile URL</Label>
                      <Input
                        id="linkedin"
                        type="url"
                        placeholder="https://linkedin.com/in/your-profile"
                        value={userInfo.linkedin}
                        onChange={(e) => setUserInfo({ ...userInfo, linkedin: e.target.value })}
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
                      ) : (
                        <>
                          Continue to Setup
                        </>
                      )}
                    </Button>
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
                  <div className="space-y-5">
                    {/* What this is & steps */}
                    <div className="rounded-lg border border-border/60 bg-muted/30 p-4 space-y-3 text-left">
                      <p className="text-sm font-medium text-foreground">
                        What is this QR code?
                      </p>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        This QR code links your account to a two-factor authentication (2FA) app. After scanning, the app will generate temporary 6-digit codes that you’ll enter when signing in to keep your account secure.
                      </p>
                      <p className="text-sm font-medium text-foreground pt-1">
                        Steps to complete setup
                      </p>
                      <ol className="text-sm text-muted-foreground space-y-1.5 list-decimal list-inside leading-relaxed">
                        <li>Open one of the supported authenticator apps on your phone (see below).</li>
                        <li>Scan this QR code with the app, or enter the secret key manually.</li>
                        <li>Tap &quot;I&apos;ve Scanned the QR Code&quot; below, then enter the 6-digit code the app shows you.</li>
                      </ol>
                    </div>

                    {/* Supported authenticator apps */}
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-foreground text-center sm:text-left">
                        Works with these apps
                      </p>
                      <div className="flex flex-wrap justify-center sm:justify-start gap-3">
                        {[
                          { name: 'Google Authenticator', initial: 'G', color: 'bg-[#4285F4]/15 text-[#4285F4] border-[#4285F4]/40' },
                          { name: 'Microsoft Authenticator', initial: 'M', color: 'bg-[#00A4EF]/15 text-[#00A4EF] border-[#00A4EF]/40' },
                          { name: 'Authy', initial: 'A', color: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/40' },
                        ].map((app) => (
                          <div
                            key={app.name}
                            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium ${app.color}`}
                            title={app.name}
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-background/80 text-base font-bold shadow-sm">
                              {app.initial}
                            </span>
                            <span>{app.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-4">
                      {/* QR Code */}
                      <div className="flex flex-col items-center">
                        <div className="bg-white p-4 rounded-lg border-2 border-border shrink-0">
                          {qrCode ? (
                            <img
                              src={qrCode}
                              alt="TOTP QR Code"
                              className="w-64 h-64 max-w-[min(16rem,100%)] max-h-64 object-contain"
                            />
                          ) : (
                            <div className="w-64 h-64 max-w-[min(16rem,100%)] flex items-center justify-center bg-muted">
                              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                            </div>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground text-center mt-2 max-w-sm">
                          Scan the QR code with your authenticator app, or use the secret key below for manual entry.
                        </p>
                      </div>

                      {/* Secret Key */}
                      {secret && (
                        <div className="space-y-2">
                          <Label className="text-sm font-medium">Secret Key (if you prefer manual entry)</Label>
                          <div className="flex items-center gap-2 p-3 bg-muted rounded-md">
                            <code className="flex-1 text-sm font-mono break-all">{secret}</code>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 flex-shrink-0"
                              onClick={async () => {
                                await navigator.clipboard.writeText(secret)
                                setCopiedSecret(true)
                                setTimeout(() => setCopiedSecret(false), 2000)
                              }}
                            >
                              {copiedSecret ? (
                                <Check className="h-4 w-4 text-green-500" />
                              ) : (
                                <Copy className="h-4 w-4" />
                              )}
                            </Button>
                          </div>
                        </div>
                      )}

                      <div className="space-y-2 pt-2">
                        <Button
                          type="button"
                          className="w-full min-h-11 py-3 font-semibold bg-primary hover:bg-primary/90"
                          onClick={() => setStep('verify-totp')}
                        >
                          <ShieldCheck className="mr-2 h-4 w-4 shrink-0" />
                          I've Scanned the QR Code
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            {/* Copyright */}
            <div className="text-center shrink-0">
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

