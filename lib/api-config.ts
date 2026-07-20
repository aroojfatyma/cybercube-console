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

/**
 * True when the URL is an https endpoint pointing at a bare IP address.
 * A TLS certificate can never list a raw IP as a subject alternative name in a
 * way that standard clients accept, so certificate verification is guaranteed to
 * fail for such hosts (e.g. https://51.21.168.24).
 */
export function isBareIpHttpsUrl(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url)
    if (protocol !== 'https:') return false
    // IPv4 (e.g. 51.21.168.24)
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return true
    // IPv6 (URL#hostname strips the surrounding brackets, so detect by colons)
    if (hostname.includes(':')) return true
    return false
  } catch {
    return false
  }
}

/**
 * Whether TLS certificate verification must be skipped when talking to the drp-be
 * backend. This is true when DRP_BE_INSECURE_TLS=true is set explicitly, or when the
 * backend is configured as a bare-IP https host (whose cert can never verify).
 *
 * Skipping verification is applied process-wide (see instrumentation.ts) because
 * Node's built-in fetch has no reliable per-host TLS override. Only ever configure the
 * backend as a bare IP over https in dev/staging — never in production.
 */
export function shouldSkipDrpBeTlsVerification(): boolean {
  if (process.env.DRP_BE_INSECURE_TLS === 'true') return true
  return isBareIpHttpsUrl(API_CONFIG.baseURL)
}

