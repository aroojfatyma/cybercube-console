/**
 * CubeSight asset enrichment (drp-be cs-asset-enrichment).
 * Separate from legacy /cs-domains/scan/* and findings/jobs-server scans.
 */

export type AssetEnrichmentJobStatus = 'pending' | 'running' | 'completed' | 'failed'

export type AssetEnrichmentJobPayload = {
  job?: {
    id?: number
    jobId?: string
    status?: AssetEnrichmentJobStatus | string
    error?: string | null
    message?: string
    metadata?: Record<string, unknown> | null
  }
  message?: string
  domain?: unknown
  dnsRecords?: unknown[]
  ips?: unknown[]
  hostnames?: unknown[]
  websites?: unknown[]
  certificates?: unknown[]
  technologies?: unknown[]
  socialMediaProfiles?: unknown[]
  mobileApps?: unknown[]
  auditLogs?: unknown[]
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
}

export function extractEnrichmentJobStatus(data: AssetEnrichmentJobPayload | null | undefined): string {
  return (
    data?.job?.status ||
    (data as { status?: string } | null | undefined)?.status ||
    'pending'
  )
}

export function countEnrichmentAssets(data: AssetEnrichmentJobPayload | null | undefined): AssetEnrichmentAssetCounts {
  const domainCount = data?.domain ? 1 : 0
  return {
    domains: domainCount,
    dnsRecords: Array.isArray(data?.dnsRecords) ? data.dnsRecords.length : 0,
    hostnames: Array.isArray(data?.hostnames) ? data.hostnames.length : 0,
    ips: Array.isArray(data?.ips) ? data.ips.length : 0,
    certificates: Array.isArray(data?.certificates) ? data.certificates.length : 0,
    websites: Array.isArray(data?.websites) ? data.websites.length : 0,
    technologies: Array.isArray(data?.technologies) ? data.technologies.length : 0,
    socialMediaProfiles: Array.isArray(data?.socialMediaProfiles) ? data.socialMediaProfiles.length : 0,
    mobileApps: Array.isArray(data?.mobileApps) ? data.mobileApps.length : 0,
  }
}

/** Poll enrichment job without api-client GET cache. */
export async function fetchAssetEnrichmentJobUncached(
  jobId: string,
): Promise<AssetEnrichmentJobPayload> {
  const apiUrl = `/api/proxy/cs-asset-enrichment/domains/enrich/job/${encodeURIComponent(jobId)}`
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

  const response = await fetch(apiUrl, {
    method: 'GET',
    headers,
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

  return (await response.json()) as AssetEnrichmentJobPayload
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
