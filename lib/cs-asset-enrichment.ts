/**
 * CubeSight asset enrichment (drp-be cs-asset-enrichment).
 * Separate from legacy /cs-domains/scan/* and findings/jobs-server scans.
 */

export type AssetEnrichmentJobStatus = 'pending' | 'running' | 'completed' | 'failed'

export type AssetEnrichmentAuditLog = {
  id?: number
  step?: string
  status?: string
  domain?: string | null
  hostname?: string | null
  message?: string | null
  details?: Record<string, unknown> | null
  createdAt?: string
  recordedAt?: string
}

export type AssetEnrichmentJobPayload = {
  job?: {
    id?: number
    jobId?: string
    status?: AssetEnrichmentJobStatus | string
    error?: string | null
    message?: string
    target?: string
    asset_type?: string
    metadata?: Record<string, unknown> | null
    createdAt?: string
    completedAt?: string | null
  }
  message?: string
  domain?: unknown
  domains?: unknown[]
  dnsRecords?: unknown[]
  ips?: unknown[]
  hostnames?: unknown[]
  websites?: unknown[]
  certificates?: unknown[]
  technologies?: unknown[]
  socialMediaProfiles?: unknown[]
  mobileApps?: unknown[]
  openPorts?: unknown[]
  auditLogs?: AssetEnrichmentAuditLog[]
}

export type AssetEnrichmentAssetCounts = {
  domains: number
  dnsRecords: number
  hostnames: number
  ips: number
  certificates: number
  websites: number
  technologies: number
  socialMediaProfiles: number
  mobileApps: number
  openPorts: number
}

export type LatestOrganizationEnrichmentAssets = AssetEnrichmentJobPayload & {
  domains?: unknown[]
  openPorts?: unknown[]
}

export type LatestOrganizationEnrichmentAuditLogs = {
  job?: AssetEnrichmentJobPayload['job']
  auditLogs?: AssetEnrichmentAuditLog[]
}

function authHeaders(): Record<string, string> {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('cybercube_token') || localStorage.getItem('cyber_cube_auth_token')
      : null

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
  }
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

async function fetchEnrichmentJsonUncached<T>(apiUrl: string): Promise<T> {
  const response = await fetch(apiUrl, {
    method: 'GET',
    headers: authHeaders(),
    cache: 'no-store',
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    throw new Error(
      (errorData as { message?: string; error?: string }).message ||
        (errorData as { error?: string }).error ||
        `HTTP ${response.status}`,
    )
  }

  return (await response.json()) as T
}

export function extractEnrichmentJobStatus(data: AssetEnrichmentJobPayload | null | undefined): string {
  return (
    data?.job?.status ||
    (data as { status?: string } | null | undefined)?.status ||
    'pending'
  )
}

export function countEnrichmentAssets(data: AssetEnrichmentJobPayload | null | undefined): AssetEnrichmentAssetCounts {
  const domains = data?.domains
  const dnsRecords = data?.dnsRecords
  const hostnames = data?.hostnames
  const ips = data?.ips
  const certificates = data?.certificates
  const websites = data?.websites
  const technologies = data?.technologies
  const socialMediaProfiles = data?.socialMediaProfiles
  const mobileApps = data?.mobileApps
  const openPorts = data?.openPorts

  const domainsFromArray = Array.isArray(domains) ? domains.length : 0
  const domainCount = domainsFromArray > 0 ? domainsFromArray : data?.domain ? 1 : 0

  return {
    domains: domainCount,
    dnsRecords: Array.isArray(dnsRecords) ? dnsRecords.length : 0,
    hostnames: Array.isArray(hostnames) ? hostnames.length : 0,
    ips: Array.isArray(ips) ? ips.length : 0,
    certificates: Array.isArray(certificates) ? certificates.length : 0,
    websites: Array.isArray(websites) ? websites.length : 0,
    technologies: Array.isArray(technologies) ? technologies.length : 0,
    socialMediaProfiles: Array.isArray(socialMediaProfiles) ? socialMediaProfiles.length : 0,
    mobileApps: Array.isArray(mobileApps) ? mobileApps.length : 0,
    openPorts: Array.isArray(openPorts) ? openPorts.length : 0,
  }
}

export function formatEnrichmentCountsSummary(counts: AssetEnrichmentAssetCounts): string {
  return [
    `Domains: ${counts.domains}`,
    `Hostnames: ${counts.hostnames}`,
    `IPs: ${counts.ips}`,
    `Open ports: ${counts.openPorts}`,
    `Certificates: ${counts.certificates}`,
    `Websites: ${counts.websites}`,
  ].join(', ')
}

/** Poll enrichment job without api-client GET cache. */
export async function fetchAssetEnrichmentJobUncached(
  jobId: string,
): Promise<AssetEnrichmentJobPayload> {
  const apiUrl = `/api/proxy/cs-asset-enrichment/domains/enrich/job/${encodeURIComponent(jobId)}`
  return fetchEnrichmentJsonUncached<AssetEnrichmentJobPayload>(apiUrl)
}

/** Latest completed (or latest any) org enrichment snapshot with all asset types. */
export async function fetchLatestOrganizationEnrichmentAssetsUncached(
  organizationId: string | number,
): Promise<LatestOrganizationEnrichmentAssets> {
  const apiUrl = `/api/proxy/cs-asset-enrichment/organizations/${encodeURIComponent(String(organizationId))}/enrich/latest/assets`
  return fetchEnrichmentJsonUncached<LatestOrganizationEnrichmentAssets>(apiUrl)
}

/** Latest enrichment job + audit trail for an organization. */
export async function fetchLatestOrganizationEnrichmentAuditLogsUncached(
  organizationId: string | number,
): Promise<LatestOrganizationEnrichmentAuditLogs> {
  const apiUrl = `/api/proxy/cs-asset-enrichment/organizations/${encodeURIComponent(String(organizationId))}/enrich/latest/audit-logs`
  return fetchEnrichmentJsonUncached<LatestOrganizationEnrichmentAuditLogs>(apiUrl)
}

export type PollEnrichmentOptions = {
  intervalMs?: number
  maxAttempts?: number
  onStatus?: (status: string, data: AssetEnrichmentJobPayload) => void
}

/**
 * Poll until completed/failed (or max attempts).
 * Returns the last payload and final normalized status.
 */
export async function pollAssetEnrichmentJob(
  jobId: string,
  options: PollEnrichmentOptions = {},
): Promise<{ status: string; data: AssetEnrichmentJobPayload | null; timedOut: boolean }> {
  const intervalMs = options.intervalMs ?? 10_000
  const maxAttempts = options.maxAttempts ?? 60
  let status = 'pending'
  let last: AssetEnrichmentJobPayload | null = null
  let lastShown: string | null = null

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise((r) => setTimeout(r, intervalMs))
    try {
      last = await fetchAssetEnrichmentJobUncached(jobId)
      status = extractEnrichmentJobStatus(last).toLowerCase()
      if (status !== lastShown) {
        options.onStatus?.(status, last)
        lastShown = status
      }
      if (status === 'completed' || status === 'success' || status === 'failed' || status === 'error') {
        return { status, data: last, timedOut: false }
      }
    } catch {
      // keep polling through transient errors
    }
  }

  return { status, data: last, timedOut: true }
}
