/**
 * API Configuration
 * Centralized configuration for API endpoints.
 *
 * Two backends:
 * - drp-be (defaultBaseURL): auth, organizations, dashboard asset counts, subscriptions, etc.
 * - jobs-server (scansApiBaseURL): scans API — list/delete scans, run-by-targets, job status.
 */

/** Base URL for drp-be (cybercube-drp-be). Use NEXT_PUBLIC_API_URL to point frontend to your backend. */
const drpBeBaseURL = (process.env.NEXT_PUBLIC_API_URL || 'http://13.60.179.238').trim()

export const API_CONFIG = {
  baseURL: drpBeBaseURL,
  portalBaseURL: 'https://portal.attackmetricx.com',
  /** drp-be: auth, orgs, dashboard asset counts, subscriptions */
  defaultBaseURL: drpBeBaseURL,
  /** jobs-server: scans API (GET/DELETE /scans, run-by-targets, jobs). Override with JOBS_SERVER_URL. */
  scansApiBaseURL: process.env.JOBS_SERVER_URL || 'http://13.49.137.39:3000',
  timeout: 180000, // 3 minutes
}

/**
 * Get the appropriate base URL based on the endpoint path
 * Login and organization-limitations endpoints use portal.attackmetricx.com
 * All other endpoints use drp-be (NEXT_PUBLIC_API_URL or default).
 */
const getBaseUrlForPath = (path: string): string => {
  const lowerPath = path.toLowerCase()
  
  // Check if path contains login or organization-limitations/organization-limits
  if (
    lowerPath.includes('/login') ||
    lowerPath.includes('organization-limitations') ||
    lowerPath.includes('organization-limits')
  ) {
    return API_CONFIG.portalBaseURL
  }
  
  return API_CONFIG.defaultBaseURL
}

export const getApiUrl = (path: string): string => {
  // Remove leading slash if present to avoid double slashes
  const cleanPath = path.startsWith('/') ? path.slice(1) : path
  const baseUrl = getBaseUrlForPath(path)
  const normalizedBaseUrl = baseUrl.endsWith('/') 
    ? baseUrl.slice(0, -1) 
    : baseUrl
  return `${normalizedBaseUrl}/${cleanPath}`
}

