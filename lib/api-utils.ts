/**
 * API Utility Functions
 * Helper functions for working with API responses
 */

import { ApiResponse } from './api-client'
import { API_CONFIG, getApiUrl } from './api-config'
import { NextRequest } from 'next/server'

/**
 * Extracts error message from API response or error object
 * Prioritizes message field over error field as per API error response format
 */
export function getErrorMessage(
  response: ApiResponse<any> | any,
  fallback: string = 'An error occurred'
): string {
  if (response && typeof response === 'object') {
    if (response.data && typeof response.data === 'object') {
      if (response.data.message) {
        return response.data.message
      }
      if (response.data.error) {
        return response.data.error
      }
    }
    
    if (response.message) {
      return response.message
    }
    
    if (response.error) {
      return response.error
    }
    
    if (response.error?.message) {
      return response.error.message
    }
  }
  
  if (response instanceof Error) {
    return response.message || fallback
  }
  
  if (typeof response === 'string') {
    return response
  }
  
  return fallback
}

/**
 * Safely handles fetch requests with proper error handling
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

    const text = await response.text()
    
    let data: any
    if (!text || text.trim() === '') {
      data = {}
    } else if (isJson) {
      try {
        data = JSON.parse(text)
      } catch (parseError) {
        console.error('Failed to parse JSON response:', {
          error: parseError,
          url,
          status: response.status,
          text: text.substring(0, 200), // First 200 chars for debugging
        })
        data = {
          error: text || 'Invalid response format',
          rawResponse: text,
        }
      }
    } else {
      data = {
        message: text,
        rawResponse: text,
      }
    }

    // Log error responses for debugging
    if (response.status >= 400) {
      console.error('API request failed:', {
        url,
        status: response.status,
        statusText: response.statusText,
        data,
        method: options.method || 'GET',
      })
    }

    return {
      data,
      status: response.status,
      response,
    }
  } catch (error: any) {
    console.error('safeFetch error:', {
      url,
      error: error.message,
      name: error.name,
      method: options.method || 'GET',
    })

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
 * Safely fetches from backend API with bearer token authentication
 * Automatically forwards the Authorization header and org_id from the request
 */
export async function safeFetchWithAuth(
  request: NextRequest,
  endpoint: string,
  options: RequestInit = {},
  requireAuth: boolean = true,
  orgId?: string | null
): Promise<{ data: any; status: number; response: Response }> {
  const authHeader = request.headers.get('authorization')
  
  if (requireAuth && !authHeader) {
    throw new Error('Authorization header is required')
  }
  
  // Get org_id from parameter, query params, or request body
  let finalOrgId = orgId
  if (!finalOrgId) {
    // Check query parameters first
    try {
      const { searchParams } = new URL(request.url)
      finalOrgId = searchParams.get('org_id')
    } catch (urlError) {
      // If request.url is invalid, try to extract from endpoint
      console.warn('Could not parse request.url, extracting from endpoint:', {
        url: request.url,
        endpoint,
        error: urlError instanceof Error ? urlError.message : String(urlError),
      })
      if (endpoint.includes('?')) {
        try {
          const endpointUrl = new URL(endpoint, 'http://localhost')
          finalOrgId = endpointUrl.searchParams.get('org_id')
        } catch (e) {
          // Ignore
        }
      }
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
  // all other endpoints to http://13.60.179.238
  // Split endpoint into path and query string before calling getApiUrl
  const endpointParts = endpoint.split('?')
  const path = endpointParts[0]
  const queryString = endpointParts[1]
  
  let url: string
  if (endpoint.startsWith('http')) {
    url = endpoint
  } else {
    const baseUrl = getApiUrl(path)
    url = queryString ? `${baseUrl}?${queryString}` : baseUrl
  }
  
  // Add org_id to query parameters for GET requests
  // Skip org_id for organizations endpoints (to get all organizations)
  const isOrganizationsEndpoint = path === '/organizations' || 
                                  path.startsWith('/organizations/')
  // Check if org_id is already in the URL to avoid duplicates
  if (finalOrgId && (options.method === 'GET' || !options.method) && !isOrganizationsEndpoint) {
    try {
      const urlObj = new URL(url)
      // Only add org_id if it's not already present
      if (!urlObj.searchParams.has('org_id')) {
        urlObj.searchParams.set('org_id', finalOrgId)
        url = urlObj.toString()
      }
    } catch (urlError) {
      // If URL manipulation fails, log but continue with original URL
      console.error('Failed to add org_id to URL:', {
        url,
        orgId: finalOrgId,
        error: urlError instanceof Error ? urlError.message : String(urlError),
      })
      // Continue without org_id rather than failing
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
  
  return safeFetch(url, {
    ...options,
    headers,
    body,
  })
}

