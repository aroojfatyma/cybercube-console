/**
 * API Client
 * Handles all API requests with bearer token authentication
 */

import { getApiUrl } from './api-config'
import {
  buildLoginRedirectUrl,
  shouldTreatUnauthorizedAsSubscriptionExpired,
} from '@/lib/auth-access-messages'
import type {
  OrganizationSecurityScoreHistoryPoint,
  TprmDashboardResponse,
  TprmOrganizationVendor,
  TprmVendorDetailsResponse,
  TprmVendorRequest,
} from './tprm-types'
import {
  normalizeTprmDashboard,
  normalizeTprmOrganizationVendor,
  normalizeTprmOrganizationVendorList,
  normalizeTprmVendorDetails,
  normalizeTprmVendorRequest,
  normalizeTprmVendorRequestList,
} from './tprm-normalize'
import { store } from '@/store'
import { setToken, clearAuth } from '@/store/slices/authSlice'
import {
  setPendingRequest,
  removePendingRequest,
  selectIsPending,
  selectCachedData,
  selectIsCacheStale,
  setCache,
  clearCacheByPattern,
} from '@/store/slices/apiCacheSlice'
import { getCacheDuration, getStaleDuration } from './cache-config'
import { generateCacheKey, isCacheValid, isCacheStale } from './cache-utils'
import { formatUserFacingErrorMessage } from './user-facing-error-messages'
import { activeSubscriptionHeaders } from './client-active-subscription'
import {
  isBackendOutageStatus,
  reportBackendGatewayFailure,
  reportBackendSuccess,
} from './backend-availability'

// Store promises outside of Redux (non-serializable)
// This Map is used for request deduplication
const pendingRequestPromises = new Map<string, Promise<any>>()
const refreshPromises = new Map<string, Promise<any>>() // Background refresh promises

/** Drop Redux GET cache for TPRM after writes so the next read always misses (belt-and-suspenders with NO_CACHE). */
function invalidateTprmApiCache(): void {
  try {
    store.dispatch(clearCacheByPattern({ pattern: 'tprm' }))
  } catch {
    /* ignore */
  }
}

/**
 * drp-be `/tprm` accepts multiple client org ids as either:
 * - comma in one value: `clientOrganizationId=1%2C2`, or
 * - repeated keys (the `&` between pairs): `clientOrganizationId=1&clientOrganizationId=2`
 *
 * Controllers use `split(',')` on each string and flatten arrays (`tprm.controller.ts`, `TprmDashboardGetQueryDto`).
 * We use `append` so the wire format matches the repeated-key branch.
 */
function appendTprmClientOrganizationQuery(params: URLSearchParams, ids: number[]): void {
  const seen = new Set<number>()
  for (const id of ids) {
    if (Number.isInteger(id) && id >= 1 && !seen.has(id)) {
      seen.add(id)
      params.append('clientOrganizationId', String(id))
    }
  }
}

/** Repeated `vendorIds` matches drp-be TprmDashboardGetQueryDto (comma-separated also accepted server-side). */
function appendTprmVendorIdsQuery(params: URLSearchParams, vendorIds: number[]): void {
  const seen = new Set<number>()
  for (const id of vendorIds) {
    if (Number.isInteger(id) && id >= 1 && !seen.has(id)) {
      seen.add(id)
      params.append('vendorIds', String(id))
    }
  }
}

/** drp-be requires `startDate` (ISO 8601 date); default = 90 days ago UTC (YYYY-MM-DD). */
function defaultTprmDashboardStartDate(): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - 90)
  return d.toISOString().slice(0, 10)
}

export interface ApiResponse<T = any> {
  data?: T
  /** Total count from paginated API (for asset list endpoints) */
  total?: number
  error?: string
  message?: string
  status?: number
}

/** Paginated response shape from drp-be CubeSight asset list endpoints (cs-domains, cs-hostnames, etc.) */
export interface PaginatedAssetsResponse<T = any> {
  data: T[]
  total: number
  page: number
  limit: number
}

export interface PaginatedApiResponse<T = any> {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
  hasNext: boolean
  hasPrevious: boolean
}

// Performance optimization constants
const REQUEST_TIMEOUT = 180000 // 3 minutes
const MAX_RETRIES = 3
const RETRY_DELAY = 1000 // 1 second base delay

class ApiClient {
  private isRedirectingToLogin = false

  /**
   * Get current organization ID from Redux store (primary) or localStorage (fallback)
   * Checks Redux store first, then localStorage for backward compatibility
   */
  private getCurrentOrgId(): string | null {
    if (typeof window === 'undefined') return null
    
    try {
      // First check Redux store (primary source of truth)
      const state = store.getState()
      const reduxOrgId = state.organizations?.selectedOrganizationId
      if (reduxOrgId) {
        return reduxOrgId
      }
    } catch (error) {
      console.warn('[API] Error reading from Redux store:', error)
    }
    
    // Fallback to localStorage for backward compatibility
    // First check easm.selectedOrganization (used by useOrganizations)
    const easmSelectedOrg = localStorage.getItem('easm.selectedOrganization')
    if (easmSelectedOrg) {
      return easmSelectedOrg
    }
    
    // Then check selected_org_id (legacy - set by setCurrentOrgId)
    const selectedOrgId = localStorage.getItem('selected_org_id')
    if (selectedOrgId) {
      return selectedOrgId
    }
    
    // Finally check persisted_organization (legacy - from organization context)
    try {
      const persisted = localStorage.getItem('persisted_organization')
      if (persisted) {
        const parsed = JSON.parse(persisted)
        if (parsed.orgId) {
          return parsed.orgId
        }
      }
    } catch (error) {
      console.warn('[API] Error reading persisted organization:', error)
    }
    
    return null
  }

  private getAuthToken(): string | null {
    if (typeof window === 'undefined') return null
    
    try {
      // First check Redux store (primary source of truth)
      const state = store.getState()
      const reduxToken = state.auth?.token
      if (reduxToken) {
        return reduxToken
      }
    } catch (error) {
      console.warn('[API] Error reading token from Redux store:', error)
    }
    
    // Fallback to localStorage for backward compatibility
    // Check both token formats for cross-project compatibility
    let token = localStorage.getItem('cybercube_token') || localStorage.getItem('cyber_cube_auth_token')
    
    // If no token in primary storage, check backup
    if (!token) {
      try {
        const backupStr = localStorage.getItem('cybercube_token_backup')
        if (backupStr) {
          const backup = JSON.parse(backupStr)
          if (backup && backup.token && typeof backup.token === 'string') {
            const backupToken = backup.token.trim()
            if (backupToken.length > 0) {
              localStorage.setItem('cybercube_token', backupToken)
              localStorage.setItem('cyber_cube_auth_token', backupToken)
              token = backupToken
            }
          }
        }
      } catch (error) {
        console.warn('[API] Failed to get token from backup storage:', error)
      }
    }
    
    return token
  }

  private buildUrl(endpoint: string): string {
    const isClient = typeof window !== 'undefined'
    
    if (isClient) {
      // Extract query parameters if present
      const [path, queryString] = endpoint.split('?')
      const query = queryString ? `?${queryString}` : ''
      
      if (path === '/auth/send-otp') {
        return `/api/auth/send-otp${query}`
      }
      if (path === '/auth/verify-otp') {
        return `/api/auth/verify-otp${query}`
      }

      // Special handling for auth endpoints - route to specific API routes
      if (path.startsWith('/auth/login') || path.startsWith('/auth/totp')) {
        if (path === '/auth/login/totp') {
          return `/api/auth/login/totp${query}`
        } else if (path.startsWith('/auth/login/')) {
          const action = path.replace('/auth/login/', '')
          return `/api/auth/login/${action}${query}`
        } else if (path.startsWith('/auth/totp/')) {
          const action = path.replace('/auth/totp/', '')
          return `/api/auth/totp/${action}${query}`
        }
        return `/api/auth/login${query}`
      }
      
      // Special handling for users endpoint - route to specific API route
      if (path.startsWith('/users')) {
        // Route /users, /users/{id}, /users/{id}/bindings, etc. - preserve full path
        const userPath = path.replace(/^\/users/, '') || ''
        return `/api/users${userPath}${query}`
      }
      
      // Special handling for organizations endpoint - route to specific API route
      if (path.startsWith('/organizations')) {
        // Handle nested organization routes like /organizations/{id}/domains, /organizations/domains/shared/pending, etc.
        // Extract the path after /organizations and route it
        const orgPath = path.replace(/^\/organizations/, '')
        return `/api/organizations${orgPath}${query}`
      }
      
      // Special handling for subscriptions endpoint - route to specific API route
      if (path.startsWith('/subscriptions')) {
        // Handle nested subscription routes like /subscriptions/{id}/organizations, /subscriptions/{id}/credits, etc.
        // Route these through Next.js API routes (they will be handled by dynamic routes)
        // Extract the path after /subscriptions and route it
        const subPath = path.replace(/^\/subscriptions/, '')
        return `/api/subscriptions${subPath}${query}`
      }
      
      // Special handling for internal/users endpoint
      if (path.startsWith('/internal/users')) {
        // Route /internal/users/{id}/role to /api/internal/users/[id]/role
        const userIdRoleMatch = path.match(/^\/internal\/users\/([^\/]+)\/role$/)
        if (userIdRoleMatch) {
          return `/api/internal/users/${userIdRoleMatch[1]}/role${query}`
        }
        // Route /internal/users to /api/internal/users
        return `/api/internal/users${query}`
      }
      
      // Special handling for usage endpoint
      if (path.startsWith('/usage')) {
        // Route /usage/debit to /api/usage/debit
        return `/api${path}${query}`
      }
      
      // Special handling for invites endpoint
      if (path.startsWith('/invites')) {
        // Route /invites/verify to /api/invites/verify
        // Route /invites/complete to /api/invites/complete
        // Route /invites/send to /api/invites/send (if needed)
        const invitePath = path.replace(/^\/invites/, '')
        return `/api/invites${invitePath}${query}`
      }
      
      // CubeX – same URLs as before: /api/cubex/... on this origin; app route proxies to drp-be /cubex/...
      if (path.startsWith('/cubex/')) {
        return `/api${path}${query}`
      }
      
      // For all other endpoints: route through Next.js API proxy to avoid CORS issues
      const cleanEndpoint = path.startsWith('/') 
        ? path.slice(1)
        : path
      return `/api/proxy/${cleanEndpoint}${query}`
    }
    
    // Server-side: call external API directly (no CORS issues server-side)
    return getApiUrl(endpoint)
  }

  private async parseResponseBody(response: Response): Promise<any> {
    const contentType = response.headers.get('content-type')
    const isJson = contentType?.includes('application/json')

    if (isJson) {
      try {
        const text = await response.text()
        return text ? JSON.parse(text) : {}
      } catch {
        return {}
      }
    }

    const text = await response.text()
    return text ? { message: text } : {}
  }

  private isPublicAuthRoute(): boolean {
    if (typeof window === 'undefined') return false
    const path = window.location.pathname
    return path.startsWith('/login') || path.startsWith('/complete-invite')
  }

  private handleUnauthorizedRedirect(errorPayload?: unknown): void {
    if (typeof window === 'undefined' || this.isRedirectingToLogin) {
      return
    }

    // Invite onboarding uses short-lived tokens; let the page handle 401s locally.
    if (this.isPublicAuthRoute()) {
      return
    }

    this.isRedirectingToLogin = true

    try {
      // Clear Redux auth state
      store.dispatch(clearAuth())
      store.dispatch(clearCacheByPattern({ pattern: 'auth/profile' }))
      
      this.removeAuthToken()
      localStorage.removeItem('cybercube_user')
      localStorage.removeItem('cybercube_organizations')
      localStorage.removeItem('cyber_cube_login_data')
      localStorage.removeItem('persisted_organization')
      localStorage.removeItem('cybercube_refresh_token')
    } catch (error) {
      console.warn('[API] Failed to clear auth state after unauthorized response:', error)
    }

    // If we're already on the login page, just return
    if (window.location.pathname.startsWith('/login')) {
      this.isRedirectingToLogin = false
      return
    }

    const currentPath = window.location.pathname + window.location.search
    const reason = shouldTreatUnauthorizedAsSubscriptionExpired(errorPayload)
      ? 'subscriptionExpired'
      : 'sessionExpired'
    window.location.href = buildLoginRedirectUrl({
      reason,
      redirectPath: currentPath,
    })
  }

  // Retry mechanism with exponential backoff
  private async requestWithRetry<T>(
    url: string,
    options: RequestInit,
    retries: number
  ): Promise<ApiResponse<T>> {
    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT)
        
        const response = await fetch(url, {
          ...options,
          signal: controller.signal,
        })
        
        clearTimeout(timeoutId)

        // Handle 204 No Content (no body)
        if (response.status === 204) {
          reportBackendSuccess()
          return {
            data: { message: 'Operation completed successfully' } as T,
            status: response.status,
          }
        }

        let data = await this.parseResponseBody(response)

        if (!response.ok) {
          // Extract error message - handle both array (validation errors) and string messages
          let errorMessage: string
          if (Array.isArray(data?.message)) {
            // Join array of validation errors
            errorMessage = data.message.join('. ')
          } else if (data?.message) {
            errorMessage = data.message
          } else if (data?.error) {
            errorMessage = data.error
          } else {
            errorMessage = `HTTP ${response.status}: ${response.statusText}`
          }

          const rawMessage = Array.isArray(data?.message) ? data.message.join('. ') : data?.message
          const friendlyError = formatUserFacingErrorMessage(errorMessage)
          const friendlyMessage =
            typeof rawMessage === 'string'
              ? formatUserFacingErrorMessage(rawMessage)
              : rawMessage

          if (isBackendOutageStatus(response.status)) {
            reportBackendGatewayFailure(response.status)
          }

          if (response.status === 401) {
            this.handleUnauthorizedRedirect(data)
            return {
              error: friendlyError,
              message: friendlyMessage,
              status: response.status,
              data,
            }
          }

          return {
            error: friendlyError,
            message: friendlyMessage,
            status: response.status,
            data,
          }
        }

        reportBackendSuccess()
        return {
          data,
          status: response.status,
        }
      } catch (error: any) {
        const isLastAttempt = attempt === retries - 1
        
        if (error.name === 'AbortError') {
          if (isLastAttempt) {
            return {
              error: `Request timeout after ${REQUEST_TIMEOUT}ms. Please try again.`,
              status: 408,
            }
          }
          // Retry on timeout
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * (attempt + 1)))
          continue
        }
        
        // Network errors or other errors - retry if not last attempt
        if (!isLastAttempt && this.shouldRetry(error)) {
          const delay = RETRY_DELAY * Math.pow(2, attempt) // Exponential backoff
          console.warn(`[API] Request failed, retrying in ${delay}ms (attempt ${attempt + 1}/${retries}):`, error.message)
          await new Promise(resolve => setTimeout(resolve, delay))
          continue
        }
        
        // Last attempt or non-retryable error
        return {
          error: error.message || 'Network error. Please check your connection.',
          status: 0,
        }
      }
    }
    
    // Should never reach here, but TypeScript needs it
    return {
      error: 'Request failed after all retries',
      status: 0,
    }
  }

  private shouldRetry(error: any): boolean {
    // Retry on network errors, timeouts, and 5xx server errors
    return (
      error.name === 'AbortError' ||
      error.name === 'TypeError' ||
      error.message?.includes('fetch') ||
      error.message?.includes('network') ||
      error.message?.includes('Failed to fetch')
    )
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    skipOrgId: boolean = true // Default to true for backward compatibility
  ): Promise<ApiResponse<T>> {
    const token = this.getAuthToken()
    let url = this.buildUrl(endpoint)
    let body = options.body
    const method = options.method || 'GET'

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...activeSubscriptionHeaders(),
      ...(options.headers as Record<string, string>),
    }

    // Add bearer token if available
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    // Handle organization ID (opt-in when skipOrgId=false)
    // Skip organization_id for auth-related endpoints
    const isAuthEndpoint = endpoint.startsWith('/auth/') || 
                           endpoint.startsWith('/api/auth/') ||
                           endpoint.startsWith('/api/login') ||
                           endpoint.includes('/auth/login') ||
                           endpoint.includes('/auth/totp')
    
    const shouldSkipOrgId = skipOrgId || isAuthEndpoint
    const rawOrgId = shouldSkipOrgId ? null : this.getCurrentOrgId()
    // Backend expects organization_id as numeric id only (not org_id string). Only use when value is numeric.
    const orgId = rawOrgId != null && /^\d+$/.test(String(rawOrgId).trim()) ? String(rawOrgId).trim() : null

    // Add organization_id to query parameters for GET requests
    const isOrganizationsEndpoint = endpoint === '/organizations' || 
                                    endpoint.startsWith('/organizations/') ||
                                    url.includes('/organizations') && !url.includes('/organizations/threats') && !url.includes('/organizations/incidents')
    const isNotificationsEndpoint = endpoint.startsWith('/notifications')
    if (orgId && (method === 'GET' || !method) && !isOrganizationsEndpoint && !isNotificationsEndpoint) {
      const separator = url.includes('?') ? '&' : '?'
      url = `${url}${separator}organization_id=${encodeURIComponent(orgId)}`
    }
    
    // Create cache key for request deduplication (only for GET requests)
    // Do this AFTER URL is fully constructed with query params
    const cacheKey = method === 'GET' ? `${method}:${url}` : null
    const endpointForCachePolicy = cacheKey ? cacheKey.split('?')[0].replace(/^GET:/, '') : ''
    const skipClientResponseCache =
      cacheKey != null && getCacheDuration(endpointForCachePolicy) === 0

    // Check for pending request (deduplication) — always for GET
    if (cacheKey) {
      const existingPromise = pendingRequestPromises.get(cacheKey)
      if (existingPromise) {
        return existingPromise
      }

      // Redux response cache (skipped for NO_CACHE endpoints e.g. TPRM)
      if (!skipClientResponseCache) {
        const cachedData = selectCachedData(cacheKey)(store.getState())

        if (cachedData) {
          const isStale = selectIsCacheStale(cacheKey)(store.getState())

          if (isStale && !refreshPromises.has(cacheKey)) {
            const refreshPromise = this.requestWithRetry<T>(
              url,
              {
                ...options,
                headers,
                body,
              },
              MAX_RETRIES,
            )
              .then((response) => {
                if (response.data && !response.error) {
                  store.dispatch(setCache({ key: cacheKey, data: response.data }))
                }
                refreshPromises.delete(cacheKey)
              })
              .catch(() => {
                refreshPromises.delete(cacheKey)
              })

            refreshPromises.set(cacheKey, refreshPromise)
          }

          return { data: cachedData, status: 200 }
        }
      }
    }

    // Add organization_id to request body (numeric id only; do not use org_id string)
    if (orgId && body && (method === 'POST' || method === 'PUT' || method === 'PATCH') && !isNotificationsEndpoint) {
      try {
        const bodyObj = typeof body === 'string' ? JSON.parse(body) : body
        if (!bodyObj.organization_id && !bodyObj.organizationId && !bodyObj.org_id) {
          body = JSON.stringify({ ...bodyObj, organization_id: Number(orgId) || orgId })
        }
      } catch (error) {
        body = JSON.stringify({ organization_id: Number(orgId) || orgId })
      }
    } else if (orgId && (method === 'POST' || method === 'PUT' || method === 'PATCH') && !isNotificationsEndpoint) {
      body = JSON.stringify({ organization_id: Number(orgId) || orgId })
    }

    // Create the request with retry logic
    const requestPromise = this.requestWithRetry<T>(
      url,
      {
        ...options,
        headers,
        body,
      },
      MAX_RETRIES
    )
    
    // Store pending request for deduplication (only for GET requests)
    if (cacheKey && method === 'GET') {
      // Store promise in Map (outside Redux)
      pendingRequestPromises.set(cacheKey, requestPromise)
      
      // Mark as pending in Redux (boolean flag only)
      store.dispatch(setPendingRequest({ key: cacheKey }))
      
      // Clean up and cache result when request completes
      requestPromise
        .then((response) => {
          if (
            response.data &&
            !response.error &&
            !skipClientResponseCache
          ) {
            store.dispatch(setCache({ key: cacheKey, data: response.data }))
          }
          // Remove from both Map and Redux
          pendingRequestPromises.delete(cacheKey)
          store.dispatch(removePendingRequest(cacheKey))
        })
        .catch(() => {
          // Remove from both Map and Redux on error
          pendingRequestPromises.delete(cacheKey)
          store.dispatch(removePendingRequest(cacheKey))
        })
    }
    
    return requestPromise
  }

  async get<T = any>(endpoint: string, options?: RequestInit, skipOrgId: boolean = false): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'GET',
    }, skipOrgId)
  }

  async post<T = any>(endpoint: string, body?: any, options?: RequestInit, skipOrgId: boolean = false): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body !== undefined && body !== null ? JSON.stringify(body) : undefined,
    }, skipOrgId)
  }

  async put<T = any>(endpoint: string, body?: any, options?: RequestInit, skipOrgId: boolean = false): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    }, skipOrgId)
  }

  async patch<T = any>(endpoint: string, body?: any, options?: RequestInit, skipOrgId: boolean = false): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    }, skipOrgId)
  }

  async delete<T = any>(endpoint: string, options?: RequestInit, skipOrgId: boolean = false): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'DELETE',
    }, skipOrgId)
  }

  // Helper method to set auth token
  setAuthToken(token: string, options?: { syncRedux?: boolean }): void {
    if (typeof window !== 'undefined') {
      const syncRedux = options?.syncRedux !== false
      if (syncRedux) {
        try {
          // Update Redux store (primary source of truth)
          store.dispatch(setToken(token))
          store.dispatch(clearCacheByPattern({ pattern: 'auth/profile' }))
        } catch (error) {
          console.warn('[API] Failed to update token in Redux store:', error)
        }
      }

      // Also store in localStorage for backward compatibility
      localStorage.setItem('cybercube_token', token) // DRP format
      localStorage.setItem('cyber_cube_auth_token', token) // ESM format
    }
  }

  // Helper method to remove auth token
  removeAuthToken(): void {
    if (typeof window !== 'undefined') {
      // Remove both formats for cross-project compatibility
      localStorage.removeItem('cybercube_token') // DRP format
      localStorage.removeItem('cyber_cube_auth_token') // ESM format
    }
  }

  /** Clear Redux auth state and persisted session tokens (e.g. after invite onboarding). */
  clearAuthSession(): void {
    if (typeof window === 'undefined') return

    try {
      store.dispatch(clearAuth())
      store.dispatch(clearCacheByPattern({ pattern: 'auth/profile' }))
    } catch (error) {
      console.warn('[API] Failed to clear auth state:', error)
    }

    this.removeAuthToken()
    localStorage.removeItem('cybercube_user')
    localStorage.removeItem('cybercube_organizations')
    localStorage.removeItem('cyber_cube_login_data')
    localStorage.removeItem('persisted_organization')
    localStorage.removeItem('cybercube_refresh_token')
  }

  /**
   * Set current organization ID for API requests
   * This will be used when skipOrgId=false in API calls
   */
  setCurrentOrgId(orgId: string): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem('selected_org_id', orgId)
    }
  }

  /**
   * Clear cache (for future use)
   */
  clearCache(): void {
    // Placeholder for cache clearing functionality
    // Can be implemented if caching is added later
  }

  // ==================== Asset APIs ====================

  /**
   * Build query string for asset list.
   * When all organizations are selected: pass no orgId → no organization param (backend returns all allowed).
   * Single org: organization_id=104. Multiple: organization_ids=104,138.
   */
  private assetListQuery(orgId?: string, pagination?: { page?: number; limit?: number }): string {
    const params = new URLSearchParams()
    if (orgId != null && orgId !== '') {
      const ids = orgId.split(',').map((s) => s.trim()).filter((s) => /^\d+$/.test(s))
      if (ids.length === 1) {
        params.append('organization_id', ids[0])
      } else if (ids.length > 1) {
        params.append('organization_ids', ids.join(','))
      }
      // ids.length === 0: "all" or invalid → add no org param (same as no orgId)
    }
    if (pagination?.page != null) params.append('page', String(pagination.page))
    if (pagination?.limit != null) params.append('limit', String(pagination.limit))
    const q = params.toString()
    return q ? `?${q}` : ''
  }

  /** Fetch any asset list endpoint with page/limit and return normalized { data, total }. */
  private async getAssetListWithTotal(endpoint: string, orgId?: string): Promise<ApiResponse<any[]>> {
    const query = this.assetListQuery(orgId, { page: 1, limit: 100 })
    // Skip get() adding organization_id: we already put organization_id in query when needed; avoid duplicate from getCurrentOrgId()
    const res = await this.get<PaginatedAssetsResponse | any[]>(`${endpoint}${query}`, undefined, true)
    if (res.error || res.data === undefined) return res as ApiResponse<any[]>
    const normalized = this.normalizeAssetListResponse(res.data)
    return { ...res, data: normalized.data, total: normalized.total }
  }

  /** Fetch all pages for dashboards that derive sensitive aggregate metrics from the full API dataset. */
  private async getCompleteAssetListWithTotal(endpoint: string, orgId?: string): Promise<ApiResponse<any[]>> {
    const limit = 100
    const firstQuery = this.assetListQuery(orgId, { page: 1, limit })
    const firstResponse = await this.get<PaginatedAssetsResponse | any[]>(`${endpoint}${firstQuery}`, undefined, true)
    if (firstResponse.error || firstResponse.data === undefined) return firstResponse as ApiResponse<any[]>

    const firstPage = this.normalizeAssetListResponse(firstResponse.data)
    const total = firstPage.total ?? firstPage.data.length
    const totalPages = Math.ceil(total / limit)
    if (totalPages <= 1) {
      return { ...firstResponse, data: firstPage.data, total }
    }

    const remainingResponses = await Promise.all(
      Array.from({ length: totalPages - 1 }, async (_, index) => {
        const page = index + 2
        const query = this.assetListQuery(orgId, { page, limit })
        const response = await this.get<PaginatedAssetsResponse | any[]>(`${endpoint}${query}`, undefined, true)
        if (response.error || response.data === undefined) {
          return { error: response.error || `Failed to fetch page ${page}`, data: [] }
        }
        return { error: null, data: this.normalizeAssetListResponse(response.data).data }
      }),
    )
    const failedPage = remainingResponses.find((page) => page.error)
    if (failedPage?.error) {
      return { ...firstResponse, data: undefined, error: failedPage.error } as ApiResponse<any[]>
    }

    return {
      ...firstResponse,
      data: [firstPage.data, ...remainingResponses.map((page) => page.data)].flat(),
      total,
    }
  }

  /** Fetch a single page from any asset list endpoint. Query includes page & limit (e.g. page=2, limit=50). */
  async getAssetListPaginated(
    endpoint: string,
    orgId?: string,
    page: number = 1,
    limit: number = 50
  ): Promise<ApiResponse<PaginatedAssetsResponse>> {
    const query = this.assetListQuery(orgId, { page, limit })
    // Skip get() adding organization_id: we already put organization_id in query when needed; avoid duplicate from getCurrentOrgId()
    const res = await this.get<PaginatedAssetsResponse | any[]>(`${endpoint}${query}`, undefined, true)
    if (res.error) return res as ApiResponse<PaginatedAssetsResponse>
    const normalized = this.normalizeAssetListResponse(res.data)
    return {
      ...res,
      data: {
        data: normalized.data,
        total: normalized.total ?? normalized.data.length,
        page: normalized.page ?? page,
        limit: normalized.limit ?? limit,
      },
    }
  }

  /** Normalize asset list response: backend may return paginated { data, total, page, limit } or legacy array. */
  private normalizeAssetListResponse<T>(raw: any): { data: T[]; total?: number; page?: number; limit?: number } {
    if (raw && typeof raw === 'object' && Array.isArray(raw.data) && typeof raw.total === 'number') {
      return { data: raw.data, total: raw.total, page: raw.page, limit: raw.limit }
    }
    const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : []
    return { data: arr }
  }

  // Domains
  async getDomains(
    orgId?: string,
    pagination?: { page?: number; limit?: number }
  ): Promise<ApiResponse<any[] | PaginatedAssetsResponse>> {
    const query = this.assetListQuery(orgId, pagination ?? { page: 1, limit: 100 })
    const res = await this.get<PaginatedAssetsResponse | any[]>(`/cs-domains${query}`, undefined, true)
    if (res.error || res.data === undefined) return res
    const normalized = this.normalizeAssetListResponse(res.data)
    if (pagination) {
      return { ...res, data: { data: normalized.data, total: normalized.total ?? normalized.data.length, page: normalized.page ?? 1, limit: normalized.limit ?? 10 } }
    }
    return { ...res, data: normalized.data, total: normalized.total }
  }

  /** Get cs-domains with pagination. Returns { data, total, page, limit }. */
  async getDomainsPaginated(
    orgId?: string,
    page: number = 1,
    limit: number = 10
  ): Promise<ApiResponse<PaginatedAssetsResponse>> {
    const query = this.assetListQuery(orgId, { page, limit })
    const res = await this.get<PaginatedAssetsResponse | any[]>(`/cs-domains${query}`, undefined, true)
    if (res.error) return res as ApiResponse<PaginatedAssetsResponse>
    const normalized = this.normalizeAssetListResponse(res.data)
    return {
      ...res,
      data: {
        data: normalized.data,
        total: normalized.total ?? normalized.data.length,
        page: normalized.page ?? page,
        limit: normalized.limit ?? limit,
      },
    }
  }

  async getDomain(id: number): Promise<ApiResponse<any>> {
    return this.get(`/cs-domains/${id}`)
  }

  async createDomain(data: any): Promise<ApiResponse<any>> {
    return this.post('/cs-domains', data)
  }

  async updateDomain(id: number, data: any): Promise<ApiResponse<any>> {
    return this.patch(`/cs-domains/${id}`, data)
  }

  async deleteDomain(id: number): Promise<ApiResponse<void>> {
    return this.delete(`/cs-domains/${id}`)
  }

  // Asset enrichment (cs-asset-enrichment) — replaces legacy /cs-domains/scan/* for discovery
  async enrichDomainAssets(
    domain: string,
    orgId?: string,
  ): Promise<ApiResponse<{ message: string; domain: string; jobId: string }>> {
    const queryParams = new URLSearchParams()
    queryParams.append('domain', domain)
    if (orgId) {
      queryParams.append('organization_id', orgId)
    }
    return this.get(`/cs-asset-enrichment/domains/enrich?${queryParams.toString()}`, undefined, true)
  }

  async enrichOrganizationAssets(
    organizationId: string | number,
  ): Promise<ApiResponse<{ message: string; organizationId: number; jobId: string }>> {
    return this.post(`/cs-asset-enrichment/domains/enrich/organization/${organizationId}`, {})
  }

  async getAssetEnrichmentJob(jobId: string): Promise<ApiResponse<any>> {
    return this.get(`/cs-asset-enrichment/domains/enrich/job/${jobId}`)
  }

  /** Latest completed (fallback: any latest) enrichment job assets for an organization. */
  async getLatestOrganizationEnrichmentAssets(
    organizationId: string | number,
  ): Promise<ApiResponse<any>> {
    return this.get(
      `/cs-asset-enrichment/organizations/${organizationId}/enrich/latest/assets`,
      undefined,
      true,
    )
  }

  /** Latest enrichment job status + audit trail for an organization. */
  async getLatestOrganizationEnrichmentAuditLogs(
    organizationId: string | number,
  ): Promise<ApiResponse<any>> {
    return this.get(
      `/cs-asset-enrichment/organizations/${organizationId}/enrich/latest/audit-logs`,
      undefined,
      true,
    )
  }

  /** Organization enrichment scan audit trail (internal: view_audit_logs). */
  async getOrganizationScanAuditLogs(
    organizationId: string | number,
  ): Promise<ApiResponse<any>> {
    return this.get(
      `/cs-asset-enrichment/organizations/${organizationId}/scan-audit-logs`,
      undefined,
      true,
    )
  }

  async enrichDomainCertificates(
    domain: string,
    orgId?: string,
  ): Promise<ApiResponse<{ message: string; domain: string; jobId: string; organizationId?: number | null }>> {
    const queryParams = new URLSearchParams()
    queryParams.append('domain', domain)
    if (orgId) {
      queryParams.append('organization_id', orgId)
    }
    return this.get(`/cs-asset-enrichment/certificates/enrich?${queryParams.toString()}`, undefined, true)
  }

  async enrichOrganizationCertificates(
    organizationId: string | number,
  ): Promise<ApiResponse<{ message: string; organizationId: number; jobId: string }>> {
    return this.post(`/cs-asset-enrichment/certificates/enrich/organization/${organizationId}`, {})
  }

  /** @deprecated Prefer enrichDomainAssets — now routes to cs-asset-enrichment */
  async scanDomain(domain: string, orgId?: string): Promise<ApiResponse<{ message: string; domain: string; jobId: string }>> {
    return this.enrichDomainAssets(domain, orgId)
  }

  /** @deprecated Prefer getAssetEnrichmentJob */
  async getDomainScanJobStatus(jobId: string): Promise<ApiResponse<any>> {
    return this.getAssetEnrichmentJob(jobId)
  }

  // Website discovery (domain -> discover websites)
  async discoverWebsites(domain: string, orgId?: string): Promise<ApiResponse<any>> {
    const qs = new URLSearchParams()
    qs.append('domain', domain)
    if (orgId) qs.append('organization_id', orgId)
    return this.post(`/cs-domains/websites/discover?${qs.toString()}`, {}, undefined, true)
  }

  // Asset requests (CubeSight: request add / request removal with review flow)
  async createAssetRequest(body: {
    type: 'add' | 'remove'
    assetType: string
    payload?: Record<string, unknown>
    assetId?: number
    org_id?: string
  }): Promise<ApiResponse<any>> {
    return this.post('/asset-requests', body)
  }

  async getAssetRequests(params?: { status?: string; organization_id?: string | number }): Promise<ApiResponse<any[]>> {
    const qs = new URLSearchParams()
    if (params?.status) qs.append('status', params.status)
    if (params?.organization_id != null) qs.append('organization_id', String(params.organization_id))
    const query = qs.toString() ? `?${qs.toString()}` : ''
    return this.get(`/asset-requests${query}`)
  }

  async getAssetRequest(id: number): Promise<ApiResponse<any>> {
    return this.get(`/asset-requests/${id}`)
  }

  async approveAssetRequest(id: number, body?: { reviewNotes?: string }): Promise<ApiResponse<any>> {
    return this.patch(`/asset-requests/${id}/approve`, body ?? {})
  }

  async rejectAssetRequest(id: number, body: { reviewNotes?: string }): Promise<ApiResponse<any>> {
    return this.patch(`/asset-requests/${id}/reject`, body)
  }

  // Hostnames
  async getHostnames(
    orgId?: string,
    pagination?: { page?: number; limit?: number }
  ): Promise<ApiResponse<any[] | PaginatedAssetsResponse>> {
    const query = this.assetListQuery(orgId, pagination ?? { page: 1, limit: 100 })
    const res = await this.get<PaginatedAssetsResponse | any[]>(`/cs-hostnames${query}`, undefined, true)
    if (res.error || res.data === undefined) return res
    const normalized = this.normalizeAssetListResponse(res.data)
    if (pagination) {
      return { ...res, data: { data: normalized.data, total: normalized.total ?? normalized.data.length, page: normalized.page ?? 1, limit: normalized.limit ?? 10 } }
    }
    return { ...res, data: normalized.data, total: normalized.total }
  }

  /** Get cs-hostnames with pagination. Returns { data, total, page, limit }. */
  async getHostnamesPaginated(
    orgId?: string,
    page: number = 1,
    limit: number = 10
  ): Promise<ApiResponse<PaginatedAssetsResponse>> {
    const query = this.assetListQuery(orgId, { page, limit })
    const res = await this.get<PaginatedAssetsResponse | any[]>(`/cs-hostnames${query}`, undefined, true)
    if (res.error) return res as ApiResponse<PaginatedAssetsResponse>
    const normalized = this.normalizeAssetListResponse(res.data)
    return {
      ...res,
      data: {
        data: normalized.data,
        total: normalized.total ?? normalized.data.length,
        page: normalized.page ?? page,
        limit: normalized.limit ?? limit,
      },
    }
  }

  async getHostname(id: number): Promise<ApiResponse<any>> {
    return this.get(`/cs-hostnames/${id}`)
  }

  async createHostname(data: any): Promise<ApiResponse<any>> {
    return this.post('/cs-hostnames', data)
  }

  async updateHostname(id: number, data: any): Promise<ApiResponse<any>> {
    return this.patch(`/cs-hostnames/${id}`, data)
  }

  async deleteHostname(id: number): Promise<ApiResponse<void>> {
    return this.delete(`/cs-hostnames/${id}`)
  }

  // Hostname Scan
  async scanHostname(hostname: string, orgId?: string): Promise<ApiResponse<{ message: string; domain: string; jobId: string }>> {
    const queryParams = new URLSearchParams()
    queryParams.append('domain', hostname)
    if (orgId) {
      queryParams.append('organization_id', orgId)
    }
    return this.get(`/cs-hostnames/scan/complete?${queryParams.toString()}`, undefined, true)
  }

  async getHostnameScanJobStatus(jobId: string): Promise<ApiResponse<any>> {
    return this.get(`/cs-hostnames/scan/job/${jobId}`)
  }

  // IPs
  async getIps(orgId?: string): Promise<ApiResponse<any[]>> {
    return this.getAssetListWithTotal('/cs-ips', orgId)
  }

  async getIp(id: number): Promise<ApiResponse<any>> {
    return this.get(`/cs-ips/${id}`)
  }

  async createIp(data: any): Promise<ApiResponse<any>> {
    return this.post('/cs-ips', data)
  }

  async updateIp(id: number, data: any): Promise<ApiResponse<any>> {
    return this.patch(`/cs-ips/${id}`, data)
  }

  async deleteIp(id: number): Promise<ApiResponse<void>> {
    return this.delete(`/cs-ips/${id}`)
  }

  // IP Scan
  async scanIp(ip: string, orgId?: string): Promise<ApiResponse<{ message: string; ip: string; jobId: string }>> {
    const queryParams = new URLSearchParams()
    queryParams.append('ip', ip)
    if (orgId) {
      queryParams.append('organization_id', orgId)
    }
    return this.get(`/cs-ips/scan/complete?${queryParams.toString()}`, undefined, true)
  }

  async getIpScanJobStatus(jobId: string): Promise<ApiResponse<any>> {
    return this.get(`/cs-ips/scan/job/${jobId}`)
  }

  // Open Ports
  async getOpenPorts(orgId?: string): Promise<ApiResponse<any[]>> {
    return this.getAssetListWithTotal('/cs-open-ports', orgId)
  }

  async getOpenPort(id: number): Promise<ApiResponse<any>> {
    return this.get(`/cs-open-ports/${id}`)
  }

  async createOpenPort(data: any): Promise<ApiResponse<any>> {
    return this.post('/cs-open-ports', data)
  }

  async updateOpenPort(id: number, data: any): Promise<ApiResponse<any>> {
    return this.patch(`/cs-open-ports/${id}`, data)
  }

  async deleteOpenPort(id: number): Promise<ApiResponse<void>> {
    return this.delete(`/cs-open-ports/${id}`)
  }

  // Open Port Scan
  async scanOpenPort(ip: string, orgId?: string): Promise<ApiResponse<{ message: string; ip: string; jobId: string }>> {
    const queryParams = new URLSearchParams()
    queryParams.append('ip', ip)
    if (orgId) {
      queryParams.append('organization_id', orgId)
    }
    return this.get(`/cs-open-ports/scan/complete?${queryParams.toString()}`, undefined, true)
  }

  async getOpenPortScanJobStatus(jobId: string): Promise<ApiResponse<any>> {
    return this.get(`/cs-open-ports/scan/job/${jobId}`)
  }

  // Certificates
  async getCertificates(orgId?: string): Promise<ApiResponse<any[]>> {
    return this.getAssetListWithTotal('/cs-certificates', orgId)
  }

  async getCertificate(id: number): Promise<ApiResponse<any>> {
    return this.get(`/cs-certificates/${id}`)
  }

  async createCertificate(data: any): Promise<ApiResponse<any>> {
    return this.post('/cs-certificates', data)
  }

  async updateCertificate(id: number, data: any): Promise<ApiResponse<any>> {
    return this.patch(`/cs-certificates/${id}`, data)
  }

  async deleteCertificate(id: number): Promise<ApiResponse<void>> {
    return this.delete(`/cs-certificates/${id}`)
  }

  // Certificate Scan
  async scanCertificate(domain: string, orgId?: string): Promise<ApiResponse<{ message: string; domain: string; jobId: string }>> {
    const queryParams = new URLSearchParams()
    queryParams.append('domain', domain)
    if (orgId) {
      queryParams.append('organization_id', orgId)
    }
    return this.get(`/cs-certificates/scan/complete?${queryParams.toString()}`, undefined, true)
  }

  async getCertificateScanJobStatus(jobId: string): Promise<ApiResponse<any>> {
    return this.get(`/cs-certificates/scan/job/${jobId}`)
  }

  // Websites
  async getWebsites(orgId?: string): Promise<ApiResponse<any[]>> {
    if (orgId != null) return this.getAssetListWithTotal('/cs-websites', orgId)
    return this.get('/cs-websites', undefined, true)
  }

  async getWebsite(id: number): Promise<ApiResponse<any>> {
    return this.get(`/cs-websites/${id}`)
  }

  async createWebsite(data: any): Promise<ApiResponse<any>> {
    return this.post('/cs-websites', data)
  }

  async updateWebsite(id: number, data: any): Promise<ApiResponse<any>> {
    return this.patch(`/cs-websites/${id}`, data)
  }

  async deleteWebsite(id: number): Promise<ApiResponse<void>> {
    return this.delete(`/cs-websites/${id}`)
  }

  // Third-Party Website URLs
  async getThirdPartyWebsites(orgId?: string): Promise<ApiResponse<any[]>> {
    return this.getAssetListWithTotal('/cs-website-urls', orgId)
  }

  async getThirdPartyWebsite(id: number): Promise<ApiResponse<any>> {
    return this.get(`/cs-website-urls/${id}`)
  }

  async createThirdPartyWebsite(data: any): Promise<ApiResponse<any>> {
    return this.post('/cs-website-urls', data)
  }

  async updateThirdPartyWebsite(id: number, data: any): Promise<ApiResponse<any>> {
    return this.patch(`/cs-website-urls/${id}`, data)
  }

  async deleteThirdPartyWebsite(id: number): Promise<ApiResponse<void>> {
    return this.delete(`/cs-website-urls/${id}`)
  }

  // Technologies
  async getTechnologies(orgId?: string): Promise<ApiResponse<any[]>> {
    return this.getCompleteAssetListWithTotal('/cs-technologies', orgId)
  }

  async getTechnology(id: number): Promise<ApiResponse<any>> {
    return this.get(`/cs-technologies/${id}`)
  }

  async createTechnology(data: any): Promise<ApiResponse<any>> {
    return this.post('/cs-technologies', data)
  }

  async updateTechnology(id: number, data: any): Promise<ApiResponse<any>> {
    return this.patch(`/cs-technologies/${id}`, data)
  }

  async deleteTechnology(id: number): Promise<ApiResponse<void>> {
    return this.delete(`/cs-technologies/${id}`)
  }

  // DNS Records
  async getDnsRecords(orgId?: string): Promise<ApiResponse<any[]>> {
    return this.getAssetListWithTotal('/cs-dns-records', orgId)
  }

  async getDnsRecord(id: number): Promise<ApiResponse<any>> {
    return this.get(`/cs-dns-records/${id}`)
  }

  async createDnsRecord(data: any): Promise<ApiResponse<any>> {
    return this.post('/cs-dns-records', data)
  }

  async updateDnsRecord(id: number, data: any): Promise<ApiResponse<any>> {
    return this.patch(`/cs-dns-records/${id}`, data)
  }

  async deleteDnsRecord(id: number): Promise<ApiResponse<void>> {
    return this.delete(`/cs-dns-records/${id}`)
  }

  // DNS Monitoring
  async getDnsMonitors(params?: {
    page?: number
    limit?: number
    domain?: string
    healthStatus?: 'healthy' | 'warning' | 'error' | 'unknown'
    resolutionMode?: 'recursive' | 'authoritative' | 'both'
    isPaused?: boolean
    organizationId?: number
  }): Promise<ApiResponse<PaginatedApiResponse<any>>> {
    const query = new URLSearchParams()
    if (params?.page != null) query.set('page', String(params.page))
    if (params?.limit != null) query.set('limit', String(params.limit))
    if (params?.domain) query.set('domain', params.domain)
    if (params?.healthStatus) query.set('healthStatus', params.healthStatus)
    if (params?.resolutionMode) query.set('resolutionMode', params.resolutionMode)
    if (params?.isPaused !== undefined) query.set('isPaused', String(params.isPaused))
    if (params?.organizationId != null) query.set('organizationId', String(params.organizationId))
    const qs = query.toString()
    return this.get(`/dns-monitoring${qs ? `?${qs}` : ''}`, undefined, true)
  }

  async createDnsMonitor(payload: {
    organizationId: number
    name?: string
    domain: string
    recordTypes: string[]
    resolutionMode: 'recursive' | 'authoritative' | 'both'
    resolvers?: string[]
    intervalValue: number
    intervalUnit: 'seconds' | 'minutes' | 'hours'
    timeoutSeconds: number
    notificationEmail?: string | null
  }, options?: RequestInit): Promise<ApiResponse<any>> {
    return this.post('/dns-monitoring', payload, options, true)
  }

  async getDnsMonitor(id: number): Promise<ApiResponse<any>> {
    return this.get(`/dns-monitoring/${id}`, undefined, true)
  }

  async getDnsMonitorState(id: number): Promise<ApiResponse<any>> {
    return this.get(`/dns-monitoring/${id}/state`, undefined, true)
  }

  async updateDnsMonitor(
    id: number,
    payload: Partial<{
      organizationId: number
      name?: string
      domain: string
      recordTypes: string[]
      resolutionMode: 'recursive' | 'authoritative' | 'both'
      resolvers: string[]
      intervalValue: number
      intervalUnit: 'seconds' | 'minutes' | 'hours'
      timeoutSeconds: number
      notificationEmail?: string | null
    }>,
  ): Promise<ApiResponse<any>> {
    return this.patch(`/dns-monitoring/${id}`, payload, undefined, true)
  }

  async pauseDnsMonitor(id: number): Promise<ApiResponse<any>> {
    return this.patch(`/dns-monitoring/${id}/pause`, {}, undefined, true)
  }

  async resumeDnsMonitor(id: number): Promise<ApiResponse<any>> {
    return this.patch(`/dns-monitoring/${id}/resume`, {}, undefined, true)
  }

  async runDnsMonitorNow(id: number): Promise<ApiResponse<any>> {
    return this.post(`/dns-monitoring/${id}/run`, {}, undefined, true)
  }

  async deleteDnsMonitor(id: number): Promise<ApiResponse<void>> {
    return this.delete(`/dns-monitoring/${id}`, undefined, true)
  }

  async getDnsMonitorChecks(
    id: number,
    params?: { page?: number; limit?: number },
  ): Promise<ApiResponse<PaginatedApiResponse<any>>> {
    const query = new URLSearchParams()
    if (params?.page != null) query.set('page', String(params.page))
    if (params?.limit != null) query.set('limit', String(params.limit))
    const qs = query.toString()
    return this.get(`/dns-monitoring/${id}/checks${qs ? `?${qs}` : ''}`, undefined, true)
  }

  async getDnsMonitorChanges(
    id: number,
    params?: { page?: number; limit?: number },
  ): Promise<ApiResponse<PaginatedApiResponse<any>>> {
    const query = new URLSearchParams()
    if (params?.page != null) query.set('page', String(params.page))
    if (params?.limit != null) query.set('limit', String(params.limit))
    const qs = query.toString()
    return this.get(`/dns-monitoring/${id}/changes${qs ? `?${qs}` : ''}`, undefined, true)
  }

  async getDnsMonitorAlerts(
    id: number,
    params?: { page?: number; limit?: number },
  ): Promise<ApiResponse<PaginatedApiResponse<any>>> {
    const query = new URLSearchParams()
    if (params?.page != null) query.set('page', String(params.page))
    if (params?.limit != null) query.set('limit', String(params.limit))
    const qs = query.toString()
    return this.get(`/dns-monitoring/${id}/alerts${qs ? `?${qs}` : ''}`, undefined, true)
  }

  // Card BINs
  async getCardBins(orgId?: string): Promise<ApiResponse<any[]>> {
    return this.getAssetListWithTotal('/cs-card-bins', orgId)
  }

  async getCardBin(id: number): Promise<ApiResponse<any>> {
    return this.get(`/cs-card-bins/${id}`)
  }

  async createCardBin(data: any): Promise<ApiResponse<any>> {
    return this.post('/cs-card-bins', data)
  }

  async updateCardBin(id: number, data: any): Promise<ApiResponse<any>> {
    return this.patch(`/cs-card-bins/${id}`, data)
  }

  async deleteCardBin(id: number): Promise<ApiResponse<void>> {
    return this.delete(`/cs-card-bins/${id}`)
  }

  // Executives
  async getExecutives(orgId?: string): Promise<ApiResponse<any[]>> {
    if (orgId != null) return this.getAssetListWithTotal('/cs-executives', orgId)
    return this.get('/cs-executives', undefined, true)
  }

  async getExecutive(id: number): Promise<ApiResponse<any>> {
    return this.get(`/cs-executives/${id}`)
  }

  async createExecutive(data: any): Promise<ApiResponse<any>> {
    return this.post('/cs-executives', data)
  }

  async updateExecutive(id: number, data: any): Promise<ApiResponse<any>> {
    return this.patch(`/cs-executives/${id}`, data)
  }

  async deleteExecutive(id: number): Promise<ApiResponse<void>> {
    return this.delete(`/cs-executives/${id}`)
  }

  // Social Media Profiles
  async getSocialMediaProfiles(orgId?: string): Promise<ApiResponse<any[]>> {
    return this.getAssetListWithTotal('/cs-social-media-profiles', orgId)
  }

  async getSocialMediaProfile(id: number): Promise<ApiResponse<any>> {
    return this.get(`/cs-social-media-profiles/${id}`)
  }

  async createSocialMediaProfile(data: any): Promise<ApiResponse<any>> {
    return this.post('/cs-social-media-profiles', data)
  }

  async updateSocialMediaProfile(id: number, data: any): Promise<ApiResponse<any>> {
    return this.patch(`/cs-social-media-profiles/${id}`, data)
  }

  async deleteSocialMediaProfile(id: number): Promise<ApiResponse<void>> {
    return this.delete(`/cs-social-media-profiles/${id}`)
  }

  // ==================== Notification Center (drp-be) ====================

  /** GET /notifications/rules — list notification rules for current user */
  async getNotificationRules(limit = 50, offset = 0): Promise<ApiResponse<{ rules: any[]; total: number }>> {
    return this.get(`/notifications/rules?limit=${limit}&offset=${offset}`, undefined, true)
  }

  /** POST /notifications/rules — create a notification rule */
  async createNotificationRule(body: {
    platform: string
    orgScopeType?: string
    orgIds?: number[]
    events: string[]
    channels: string[]
    cubeIntelConditions?: {
      adversaryClaim?: {
        countries?: string[]
        industries?: string[]
        regions?: string[]
        textTerms?: string[]
      }
      news?: {
        textTerms?: string[]
      }
    }
    isEnabled?: boolean
  }): Promise<ApiResponse<any>> {
    return this.post('/notifications/rules', body, undefined, true)
  }

  /** PUT /notifications/rules/:id — update a notification rule */
  async updateNotificationRule(id: string, body: Record<string, unknown>): Promise<ApiResponse<any>> {
    return this.put(`/notifications/rules/${id}`, body, undefined, true)
  }

  /** DELETE /notifications/rules/:id — delete a notification rule */
  async deleteNotificationRule(id: string): Promise<ApiResponse<{ ok: boolean }>> {
    return this.delete(`/notifications/rules/${id}`, undefined, true)
  }

  /** PATCH /notifications/rules/:id/toggle — enable/disable a rule */
  async toggleNotificationRule(id: string, isEnabled: boolean): Promise<ApiResponse<any>> {
    return this.patch(`/notifications/rules/${id}/toggle`, { isEnabled }, undefined, true)
  }

  /** GET /notifications — list inbox notifications (query: platform?, orgId?, isRead?, from?, to?, search?, limit?, offset?) */
  async getNotifications(query?: {
    platform?: string
    orgId?: number
    isRead?: boolean
    from?: string
    to?: string
    search?: string
    limit?: number
    offset?: number
  }): Promise<ApiResponse<{ items: any[]; total: number; limit: number; offset: number }>> {
    const params = new URLSearchParams()
    if (query?.platform) params.append('platform', query.platform)
    if (query?.orgId != null) params.append('orgId', String(query.orgId))
    if (query?.isRead !== undefined) params.append('isRead', String(query.isRead))
    if (query?.from) params.append('from', query.from)
    if (query?.to) params.append('to', query.to)
    if (query?.search) params.append('search', query.search)
    if (query?.limit != null) params.append('limit', String(query.limit))
    if (query?.offset != null) params.append('offset', String(query.offset))
    const qs = params.toString()
    return this.get(`/notifications${qs ? `?${qs}` : ''}`, undefined, true)
  }

  /** GET /notifications/unread-count — unread count */
  async getNotificationUnreadCount(): Promise<ApiResponse<{ count: number }>> {
    return this.get('/notifications/unread-count', undefined, true)
  }

  /** PATCH /notifications/read-all — mark all as read */
  async markAllNotificationsRead(): Promise<ApiResponse<{ count: number }>> {
    return this.patch('/notifications/read-all', {}, undefined, true)
  }

  /** PATCH /notifications/:id/read — mark one as read */
  async markNotificationRead(id: string): Promise<ApiResponse<any>> {
    return this.patch(`/notifications/${id}/read`, {}, undefined, true)
  }

  /** DELETE /notifications/:id — soft delete a notification */
  async deleteNotification(id: string): Promise<ApiResponse<{ ok: boolean }>> {
    return this.delete(`/notifications/${id}`, undefined, true)
  }

  /** GET /notifications/catalog?platform= — event catalog for platform (filtered by role) */
  async getNotificationCatalog(platform: string): Promise<ApiResponse<{ platform: string; events: { key: string; label: string; internalOnly?: boolean }[] }>> {
    return this.get(`/notifications/catalog?platform=${encodeURIComponent(platform)}`, undefined, true)
  }

  /** GET /notifications/me/organizations — organizations for notification rule scope */
  async getNotificationMeOrganizations(): Promise<ApiResponse<{ id: number; org_id: string; brandName: string }[]>> {
    return this.get('/notifications/me/organizations', undefined, true)
  }

  // ==================== TPRM (/tprm) — skipOrgId: query/body carry client org ====================

  async getSubscriptionsByOrganization(organizationId: number): Promise<ApiResponse<any[]>> {
    return this.get(`/subscriptions/by-organization/${organizationId}`, undefined, true)
  }

  /** GET /organizations/:id/score-history — EASM security score samples (up to ~90 days). */
  async getOrganizationScoreHistory(
    organizationId: string | number,
  ): Promise<ApiResponse<OrganizationSecurityScoreHistoryPoint[]>> {
    const id = encodeURIComponent(String(organizationId))
    return this.get<OrganizationSecurityScoreHistoryPoint[]>(`/organizations/${id}/score-history`, undefined, true)
  }

  async createTprmVendorRequests(body: {
    clientOrganizationId: number
    domainsText: string
    note?: string
  }): Promise<ApiResponse<TprmVendorRequest[]>> {
    const res = await this.post<TprmVendorRequest[]>('/tprm/vendor-requests', body, undefined, true)
    if (!res.error && res.data != null) {
      res.data = normalizeTprmVendorRequestList(res.data)
    }
    if (!res.error) invalidateTprmApiCache()
    return res
  }

  /**
   * GET /tprm/vendor-requests — omit filter for all accessible orgs; else repeated `clientOrganizationId` (equivalent to comma-separated on drp-be).
   * @see {@link buildCubeSightNumericOrgScope} in `lib/cubesight-org-scope.ts`
   */
  async getTprmVendorRequests(clientOrganizationIds?: number | number[]): Promise<ApiResponse<TprmVendorRequest[]>> {
    const fetchList = async (path: string): Promise<ApiResponse<TprmVendorRequest[]>> => {
      const res = await this.get<TprmVendorRequest[]>(path, undefined, true)
      if (!res.error && res.data != null) {
        res.data = normalizeTprmVendorRequestList(res.data)
      }
      return res
    }
    if (clientOrganizationIds == null) {
      return fetchList('/tprm/vendor-requests')
    }
    const ids = Array.isArray(clientOrganizationIds) ? clientOrganizationIds : [clientOrganizationIds]
    if (ids.length === 0) {
      return fetchList('/tprm/vendor-requests')
    }
    const params = new URLSearchParams()
    appendTprmClientOrganizationQuery(params, ids)
    const q = params.toString()
    return fetchList(`/tprm/vendor-requests${q ? `?${q}` : ''}`)
  }

  async approveTprmVendorRequest(requestId: number): Promise<ApiResponse<TprmVendorRequest>> {
    const res = await this.patch<TprmVendorRequest>(
      `/tprm/vendor-requests/${requestId}/approve`,
      {},
      undefined,
      true,
    )
    if (!res.error && res.data != null) {
      const row = normalizeTprmVendorRequest(res.data)
      if (row) res.data = row
    }
    if (!res.error) invalidateTprmApiCache()
    return res
  }

  /** Body matches RejectVendorRequestDto: { reason } */
  async rejectTprmVendorRequest(
    requestId: number,
    body: { reason: string },
  ): Promise<ApiResponse<TprmVendorRequest>> {
    const res = await this.patch<TprmVendorRequest>(
      `/tprm/vendor-requests/${requestId}/reject`,
      body,
      undefined,
      true,
    )
    if (!res.error && res.data != null) {
      const row = normalizeTprmVendorRequest(res.data)
      if (row) res.data = row
    }
    if (!res.error) invalidateTprmApiCache()
    return res
  }

  /**
   * GET /tprm/vendors — optional filter by client org(s). Omit or pass [] for all accessible orgs.
   * Multiple IDs: repeated `clientOrganizationId` (drp-be also accepts one comma-separated value).
   * @see {@link buildCubeSightNumericOrgScope} in `lib/cubesight-org-scope.ts`
   */
  async getTprmVendors(
    clientOrganizationIds?: number | number[],
  ): Promise<ApiResponse<TprmOrganizationVendor[]>> {
    let path = '/tprm/vendors'
    if (clientOrganizationIds != null) {
      const ids = Array.isArray(clientOrganizationIds) ? clientOrganizationIds : [clientOrganizationIds]
      if (ids.length > 0) {
        const params = new URLSearchParams()
        appendTprmClientOrganizationQuery(params, ids)
        const qs = params.toString()
        path = qs ? `/tprm/vendors?${qs}` : '/tprm/vendors'
      }
    }
    return this.get<TprmOrganizationVendor[]>(path, undefined, true)
  }

  async updateTprmVendorRiskTier(
    vendorRowId: number,
    riskTier: 'Low' | 'Medium' | 'High' | 'Critical',
  ): Promise<ApiResponse<TprmOrganizationVendor>> {
    const res = await this.patch<TprmOrganizationVendor>(
      `/tprm/vendors/${vendorRowId}/risk-tier`,
      { riskTier },
      undefined,
      true,
    )
    if (!res.error) invalidateTprmApiCache()
    return res
  }

  /**
   * GET `/tprm/dashboard` or `/tprm/vendor-dashboard` — same query contract.
   * Omit `clientOrganizationIds` for all accessible orgs; else repeated `clientOrganizationId` (drp-be also accepts comma-separated).
   * drp-be requires query `startDate` (ISO date/datetime). When omitted here, defaults to 90 days ago UTC.
   * @see appendTprmClientOrganizationQuery
   */
  private async getTprmDashboardAtPath(
    path: '/tprm/dashboard' | '/tprm/vendor-dashboard',
    clientOrganizationIds?: number | number[],
    vendorIds?: number[],
    dateRange?: { startDate?: string; endDate?: string },
  ): Promise<ApiResponse<TprmDashboardResponse>> {
    const params = new URLSearchParams()
    const start = dateRange?.startDate?.trim() || defaultTprmDashboardStartDate()
    params.set('startDate', start)
    const end = dateRange?.endDate?.trim()
    if (end) params.set('endDate', end)
    if (clientOrganizationIds != null) {
      const ids = Array.isArray(clientOrganizationIds) ? clientOrganizationIds : [clientOrganizationIds]
      if (ids.length > 0) {
        appendTprmClientOrganizationQuery(params, ids)
      }
    }
    if (vendorIds?.length) {
      appendTprmVendorIdsQuery(params, vendorIds)
    }
    const q = params.toString()
    const res = await this.get<TprmDashboardResponse>(`${path}${q ? `?${q}` : ''}`, undefined, true)
    if (!res.error && res.data != null) {
      const dash = normalizeTprmDashboard(res.data)
      if (dash) {
        res.data = dash
      } else {
        res.data = undefined
        res.error = res.error ?? 'Invalid TPRM dashboard response'
      }
    }
    return res
  }

  /** GET /tprm/dashboard — client-org–scoped aggregates (CubeSight / nuclei for the client profile). */
  async getTprmDashboard(
    clientOrganizationIds?: number | number[],
    vendorIds?: number[],
    dateRange?: { startDate?: string; endDate?: string },
  ): Promise<ApiResponse<TprmDashboardResponse>> {
    return this.getTprmDashboardAtPath('/tprm/dashboard', clientOrganizationIds, vendorIds, dateRange)
  }

  /**
   * GET /tprm/vendor-dashboard — same response shape as `/tprm/dashboard`; nuclei findings and CubeX counts
   * are filtered for **vendor** organization profiles (TPRM vendor risk page).
   */
  async getTprmVendorDashboard(
    clientOrganizationIds?: number | number[],
    vendorIds?: number[],
    dateRange?: { startDate?: string; endDate?: string },
  ): Promise<ApiResponse<TprmDashboardResponse>> {
    return this.getTprmDashboardAtPath('/tprm/vendor-dashboard', clientOrganizationIds, vendorIds, dateRange)
  }

  async getTprmVendorDetails(vendorRowId: number): Promise<ApiResponse<TprmVendorDetailsResponse>> {
    const res = await this.get<TprmVendorDetailsResponse>(
      `/tprm/vendors/${vendorRowId}/details`,
      undefined,
      true,
    )
    if (!res.error && res.data != null) {
      const d = normalizeTprmVendorDetails(res.data)
      if (d) {
        res.data = d
      } else {
        res.data = undefined
        res.error = res.error ?? 'Invalid vendor details response'
      }
    }
    return res
  }

  // Domain Discovery (urlscan Hostname Search)
  async listDomainDiscoveryQueries(orgId: string | number): Promise<ApiResponse<any>> {
    return this.get(`/organizations/${orgId}/domain-discovery/queries`, undefined, true)
  }

  async getDomainDiscoveryQuery(orgId: string | number, queryId: string): Promise<ApiResponse<any>> {
    return this.get(`/organizations/${orgId}/domain-discovery/queries/${queryId}`, undefined, true)
  }

  async createDomainDiscoveryQuery(
    orgId: string | number,
    body: Record<string, unknown>,
  ): Promise<ApiResponse<any>> {
    return this.post(`/organizations/${orgId}/domain-discovery/queries`, body, undefined, true)
  }

  async updateDomainDiscoveryQuery(
    orgId: string | number,
    queryId: string,
    body: Record<string, unknown>,
  ): Promise<ApiResponse<any>> {
    return this.patch(`/organizations/${orgId}/domain-discovery/queries/${queryId}`, body, undefined, true)
  }

  async deleteDomainDiscoveryQuery(
    orgId: string | number,
    queryId: string,
  ): Promise<ApiResponse<any>> {
    return this.delete(`/organizations/${orgId}/domain-discovery/queries/${queryId}`, undefined, true)
  }

  async runDomainDiscoveryQuery(
    orgId: string | number,
    queryId: string,
  ): Promise<ApiResponse<any>> {
    return this.post(`/organizations/${orgId}/domain-discovery/queries/${queryId}/run`, {}, undefined, true)
  }

  async listDomainDiscoveryQueryRuns(
    orgId: string | number,
    queryId: string,
  ): Promise<ApiResponse<any>> {
    return this.get(`/organizations/${orgId}/domain-discovery/queries/${queryId}/runs`, undefined, true)
  }
}

// Export singleton instance
export const apiClient = new ApiClient()

