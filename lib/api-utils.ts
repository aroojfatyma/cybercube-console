/**
 * API Utility Functions
 * Helper functions for working with API responses
 */

import { ApiResponse } from './api-client'
import { API_CONFIG, getApiUrl, shouldSkipDrpBeTlsVerification } from './api-config'
import { formatUserFacingErrorMessage } from './user-facing-error-messages'
import { NextRequest } from 'next/server'

/**
 * When the backend is only reachable by IP (e.g. https://51.21.168.24), its TLS
 * certificate won't list the IP as a subject alternative name, so Node's fetch
 * rejects the handshake ("Network error: Unable to reach API server ...").
 *
 * TLS verification is skipped for server-side requests when the backend is an
 * IP-based https host or DRP_BE_INSECURE_TLS=true. This is normally configured once
 * at startup in instrumentation.ts; it is repeated here as a fallback in case this
 * module is loaded in a context where the instrumentation hook did not run. It
 * disables cert verification process-wide, so only use an IP-based https backend in
 * dev/staging — never in production.
 */
if (typeof window === 'undefined' && shouldSkipDrpBeTlsVerification()) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
}

/**
 * Extracts error message from API response or error object
 * Prioritizes message field over error field as per API error response format:
 * { message: "Invalid TOTP code", error: "Unauthorized", statusCode: 401 }
 * @param response - API response or error object
 * @param fallback - Fallback message if no error message found
 * @returns Error message string
 */
export function getErrorMessage(
  response: ApiResponse<any> | any,
  fallback: string = 'An error occurred'
): string {
  // Handle ApiResponse format
  if (response && typeof response === 'object') {
    // Check response.data first (for error responses with data field)
    if (response.data && typeof response.data === 'object') {
      if (response.data.message) {
        return formatUserFacingErrorMessage(response.data.message)
      }
      if (response.data.error) {
        return formatUserFacingErrorMessage(response.data.error)
      }
    }
    
    // Check top-level message field (prioritize message over error)
    if (response.message) {
      return formatUserFacingErrorMessage(response.message)
    }
    
    // Check top-level error field
    if (response.error) {
      return formatUserFacingErrorMessage(
        typeof response.error === 'string' ? response.error : response.error?.message,
      )
    }
    
    // Check error.message for Error objects
    if (response.error?.message) {
      return formatUserFacingErrorMessage(response.error.message)
    }
  }
  
  // Handle Error objects
  if (response instanceof Error) {
    return formatUserFacingErrorMessage(response.message || fallback)
  }
  
  // Handle string errors
  if (typeof response === 'string') {
    return formatUserFacingErrorMessage(response)
  }
  
  return formatUserFacingErrorMessage(fallback)
}

function formatErrorPayload(data: unknown): unknown {
  if (!data || typeof data !== 'object') return data
  const payload = { ...(data as Record<string, unknown>) }
  if (typeof payload.message === 'string') {
    payload.message = formatUserFacingErrorMessage(payload.message)
  }
  if (typeof payload.error === 'string') {
    payload.error = formatUserFacingErrorMessage(payload.error)
  }
  return payload
}

/**
 * Extracts array data from an API response
 * Handles both direct array responses and wrapped responses (e.g., { data: [...] })
 */
export function extractArrayData<T>(response: ApiResponse<T[]>): T[] {
  if (response.error || !response.data) {
    return []
  }

  // If response.data is already an array, return it
  if (Array.isArray(response.data)) {
    return response.data
  }

  // If response.data is an object, check for a nested 'data' property
  if (typeof response.data === 'object' && response.data !== null) {
    const nestedData = (response.data as any).data
    return Array.isArray(nestedData) ? nestedData : []
  }

  return []
}

/**
 * Safely handles fetch requests with proper error handling
 * Handles network errors, JSON parsing errors, and non-OK responses
 * @param url - The URL to fetch
 * @param options - Fetch options
 * @param timeout - Optional timeout in milliseconds (defaults to API_CONFIG.timeout)
 */
export async function safeFetch(
  url: string,
  options: RequestInit = {},
  timeout?: number
): Promise<{ data: any; status: number; response: Response }> {
  try {
    const controller = new AbortController()
    const requestTimeout = timeout ?? API_CONFIG.timeout
    const timeoutId = setTimeout(() => controller.abort(), requestTimeout)

    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    })

    clearTimeout(timeoutId)

    if (response.status === 204) {
      return {
        data: null,
        status: response.status,
        response,
      }
    }

    const contentType = response.headers.get('content-type')
    const isJson = contentType?.includes('application/json')

    // Get response text first to handle both JSON and non-JSON responses
    const text = await response.text()
    
    let data: any
    if (!text || text.trim() === '') {
      data = {}
    } else if (isJson) {
      try {
        // Try to parse as JSON
        data = JSON.parse(text)
      } catch (parseError) {
        // If not valid JSON, return the text as error message
        console.error('Failed to parse JSON response:', parseError)
        data = {
          error: text || 'Invalid response format',
          rawResponse: text,
        }
      }
    } else {
      // Non-JSON response
      data = {
        message: text,
        rawResponse: text,
      }
    }

    if (!response.ok) {
      data = formatErrorPayload(data)
    }

    return {
      data,
      status: response.status,
      response,
    }
  } catch (error: any) {
    // Handle network errors, timeouts, etc.
    if (error.name === 'AbortError') {
      const requestTimeout = timeout ?? API_CONFIG.timeout
      throw new Error(`Request timeout after ${requestTimeout}ms`)
    }
    
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error(
        `Network error: Unable to reach API server at ${url}. ` +
        `This may be due to network connectivity issues, CORS restrictions, ` +
        `or the server being unavailable.`
      )
    }

    throw error
  }
}

/**
 * Extracts the Authorization bearer token from a NextRequest
 * @param request - The NextRequest object
 * @returns The bearer token string or null if not found
 */
export function getBearerToken(request: NextRequest): string | null {
  const authHeader = request.headers.get('authorization')
  if (!authHeader) {
    return null
  }
  
  // Handle both "Bearer <token>" and just "<token>" formats
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7)
  }
  
  return authHeader
}

/**
 * Creates headers object with bearer token for backend API requests
 * @param request - The NextRequest object
 * @param additionalHeaders - Optional additional headers to include
 * @returns Headers object with Authorization bearer token
 * @throws Error if bearer token is required but not found
 */
export function createAuthHeaders(
  request: NextRequest,
  additionalHeaders: Record<string, string> = {},
  requireAuth: boolean = true
): Record<string, string> {
  const authHeader = request.headers.get('authorization')
  
  if (requireAuth && !authHeader) {
    throw new Error('Authorization header is required')
  }
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    ...additionalHeaders,
  }
  
  if (authHeader) {
    headers['Authorization'] = authHeader
  }
  
  return headers
}

/**
 * Gets the organization ID from request (query params or body)
 * @param request - The NextRequest object
 * @returns The organization ID or null
 */
function getOrgIdFromRequest(request: NextRequest): string | null {
  // Check query parameters first
  const { searchParams } = new URL(request.url)
  const orgIdFromQuery = searchParams.get('org_id')
  if (orgIdFromQuery) {
    return orgIdFromQuery
  }
  
  // For POST/PUT/PATCH, check if body has org_id
  // Note: This requires the body to be parsed, which should be done before calling this
  return null
}

/**
 * Safely fetches from backend API with bearer token authentication
 * Automatically forwards the Authorization header and org_id from the request
 */
export async function safeFetchWithAuth(
  request: NextRequest,
  endpoint: string,
  options: RequestInit = {},
  requireAuth: boolean = true,
  orgId?: string | null,
  timeout?: number,
): Promise<{ data: any; status: number; response: Response }> {
  try {
    const authHeader = request.headers.get('authorization')
    
    if (requireAuth && !authHeader) {
      throw new Error('Authorization header is required')
    }
    
    // Get org_id from parameter, query params, or request body
    let finalOrgId = orgId
    if (!finalOrgId) {
      try {
        // Check query parameters first
        const { searchParams } = new URL(request.url)
        finalOrgId = searchParams.get('org_id')
      } catch (urlError) {
        console.warn('[safeFetchWithAuth] Failed to parse request.url:', {
          url: request.url,
          error: urlError instanceof Error ? urlError.message : String(urlError),
        })
        finalOrgId = null
      }
    
    // For POST/PUT/PATCH, also check if body has org_id
    if (!finalOrgId && options.body && (options.method === 'POST' || options.method === 'PUT' || options.method === 'PATCH')) {
      try {
        const bodyObj = typeof options.body === 'string' ? JSON.parse(options.body) : options.body
        if (bodyObj && typeof bodyObj === 'object' && bodyObj.org_id) {
          finalOrgId = bodyObj.org_id
        }
      } catch (error) {
        // Body is not JSON or can't be parsed, ignore
      }
    }
  }
  
    // Use getApiUrl to route login and organization-limitations to portal,
    // all other endpoints to http://13.48.56.36
    let url = endpoint.startsWith('http') 
      ? endpoint 
      : getApiUrl(endpoint)
    
    console.log('[safeFetchWithAuth] Constructed URL:', {
      endpoint,
      url,
      finalOrgId,
      method: options.method || 'GET',
    })
    
    // Add org_id to query parameters for GET requests
    // Skip org_id for organizations endpoints (to get all organizations)
    // Skip org_id for endpoints that already have organization ID in the path (e.g., /organization/{id})
    const isOrganizationsEndpoint = endpoint === '/organizations' || 
                                    endpoint.startsWith('/organizations/') ||
                                    (url.includes('/organizations') && !url.includes('/organizations/incidents'))
    const hasOrgIdInPath = endpoint.includes('/organization/') || url.includes('/organization/')
    
    console.log('[safeFetchWithAuth] Org ID handling:', {
      isOrganizationsEndpoint,
      hasOrgIdInPath,
      willAddOrgId: finalOrgId && (options.method === 'GET' || !options.method) && !isOrganizationsEndpoint && !hasOrgIdInPath,
    })
    
    // Check if org_id is already in the URL to avoid duplicates
    if (finalOrgId && (options.method === 'GET' || !options.method) && !isOrganizationsEndpoint && !hasOrgIdInPath) {
      try {
        const urlObj = new URL(url)
        // Only add org_id if it's not already present
        if (!urlObj.searchParams.has('org_id')) {
          urlObj.searchParams.set('org_id', finalOrgId)
          url = urlObj.toString()
          console.log('[safeFetchWithAuth] Added org_id to URL:', url)
        }
      } catch (urlError) {
        console.error('[safeFetchWithAuth] Failed to add org_id to URL:', {
          url,
          error: urlError instanceof Error ? urlError.message : String(urlError),
        })
        // Continue without adding org_id
      }
    }
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    ...(options.headers as Record<string, string>),
  }
  
  if (authHeader) {
    headers['Authorization'] = authHeader
  }

  // Forward client-selected subscription so backend scopes modules/credits/RBAC.
  const activeFromHeader =
    request.headers.get('x-active-subscription-id') ||
    request.headers.get('X-Active-Subscription-Id')
  const activeFromCookie = request.cookies.get('cybercube_active_subscription_id')?.value
  const activeSubId = (activeFromHeader || activeFromCookie || '').trim()
  if (activeSubId && /^\d+$/.test(activeSubId) && !headers['X-Active-Subscription-Id']) {
    headers['X-Active-Subscription-Id'] = activeSubId
  }

  const billingFromHeader =
    request.headers.get('x-billing-subscription-id') ||
    request.headers.get('X-Billing-Subscription-Id')
  if (billingFromHeader?.trim() && !headers['X-Billing-Subscription-Id']) {
    headers['X-Billing-Subscription-Id'] = billingFromHeader.trim()
  }
  
  // Add org_id to request body for POST, PUT, PATCH requests
  let body = options.body
  if (finalOrgId && body && (options.method === 'POST' || options.method === 'PUT' || options.method === 'PATCH')) {
    try {
      const bodyObj = typeof body === 'string' ? JSON.parse(body) : body
      body = JSON.stringify({ ...bodyObj, org_id: finalOrgId })
    } catch (error) {
      // If body is not JSON, create new body with org_id
      body = JSON.stringify({ org_id: finalOrgId })
    }
  } else if (finalOrgId && (options.method === 'POST' || options.method === 'PUT' || options.method === 'PATCH')) {
    // If no body exists, create one with org_id
    body = JSON.stringify({ org_id: finalOrgId })
  }
  
    console.log('[safeFetchWithAuth] Calling safeFetch:', {
      url,
      method: options.method || 'GET',
      hasAuthHeader: !!authHeader,
    })

    const result = await safeFetch(url, {
      ...options,
      headers,
      body,
    }, timeout)

    console.log('[safeFetchWithAuth] safeFetch result:', {
      status: result.status,
      hasData: !!result.data,
      dataKeys: result.data ? Object.keys(result.data) : [],
    })

    return result
  } catch (error: any) {
    console.error('[safeFetchWithAuth] Error:', {
      message: error?.message,
      stack: error?.stack,
      name: error?.name,
      endpoint,
      url: request.url,
    })
    throw error
  }
}

/**
 * Extracts domains from organization rawData
 * Handles the rawData.domains array structure where domains can be:
 * - String values
 * - Objects with name property (string or object with nested name)
 * - Objects with domain property
 * @param rawData - The rawData object from organization
 * @returns Array of domain strings
 */
export function extractDomainsFromRawData(rawData: any): string[] {
  if (!rawData || typeof rawData !== 'object') {
    return []
  }

  const domains: string[] = []

  // Check if rawData has a domains array
  if (rawData.domains && Array.isArray(rawData.domains)) {
    rawData.domains.forEach((item: any) => {
      if (typeof item === 'string') {
        domains.push(item)
      } else if (typeof item === 'object' && item !== null) {
        // Handle nested name structure: { name: { name: "domain.com", supplier: 1 } }
        if (item.name) {
          if (typeof item.name === 'string') {
            domains.push(item.name)
          } else if (typeof item.name === 'object' && item.name.name) {
            domains.push(item.name.name)
          }
        }
        // Handle direct domain property
        if (item.domain && typeof item.domain === 'string') {
          domains.push(item.domain)
        }
      }
    })
  }

  // Also check for single domain/primaryDomain fields
  if (rawData.domain && typeof rawData.domain === 'string') {
    domains.push(rawData.domain)
  }
  if (rawData.primaryDomain && typeof rawData.primaryDomain === 'string') {
    domains.push(rawData.primaryDomain)
  }

  // Remove duplicates and filter out empty strings
  return [...new Set(domains.filter(domain => domain && domain.trim()))]
}

