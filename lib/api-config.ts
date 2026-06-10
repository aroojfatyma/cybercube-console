/**
 * API Configuration
 * Centralized configuration for API endpoints.
 *
 * Two backends:
 * - drp-be (baseURL / defaultBaseURL): auth, organizations, users proxy routes, subscriptions, etc.
 * - jobs-server (scansApiBaseURL): scans API — list/delete scans, run-by-targets, job status.
 *
 * drp-be URL resolution:
 * - Browser: DRP_BE_URL (trimmed), else default below.
 * - Server (Next API routes, etc.): DRP_BE_URL if set, else DRP_BE_URL, else default.
 */

const DEFAULT_DRP_BE_URL = 'http://13.48.56.36'

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '')
}

function resolveDrpBeBaseURL(): string {
  const raw =
    typeof window === 'undefined'
      ? process.env.DRP_BE_URL || process.env.DRP_BE_URL
      : process.env.DRP_BE_URL
  return normalizeBaseUrl(raw || DEFAULT_DRP_BE_URL)
}

const drpBeBaseURL = resolveDrpBeBaseURL()

export const API_CONFIG = {
  baseURL: drpBeBaseURL,
  /** Same as baseURL — used by getApiUrl() for non-portal paths */
  defaultBaseURL: drpBeBaseURL,
  /** jobs-server: scans API (GET/DELETE /scans, run-by-targets, jobs). Override with JOBS_SERVER_URL. */
  scansApiBaseURL: process.env.JOBS_SERVER_URL || 'http://13.49.137.39:3000',
  timeout: 180000, // 3 minutes
  /**
   * drp-be Socket.IO notifications namespace URL.
   * Connect with socket.io-client: io(API_CONFIG.notificationsSocketURL)
   */
  get notificationsSocketURL(): string {
    const base = this.baseURL.replace(/\/$/, '')
    return `${base}/notifications`
  },
  /**
   * drp-be Socket.IO uptime monitoring namespace.
   * Connect: io(API_CONFIG.uptimeMonitoringSocketURL, { auth: { token } })
   */
  get uptimeMonitoringSocketURL(): string {
    const base = this.baseURL.replace(/\/$/, '')
    return `${base}/uptime-monitoring`
  },
}

/**
 * Get the appropriate base URL based on the endpoint path
 * All endpoints use the drp-be base URL (DRP_BE_URL / DRP_BE_URL / default).
 */
const getBaseUrlForPath = (path: string): string => {  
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

