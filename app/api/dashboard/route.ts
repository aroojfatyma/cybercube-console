import { NextRequest, NextResponse } from 'next/server'
import { safeFetchWithAuth } from '@/lib/api-utils'
import { API_CONFIG } from '@/lib/api-config'
import { itemBelongsToOrgIds } from '@/lib/item-org-match'

const getScansBaseUrl = () =>
  (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL ?? 'http://13.49.137.39:3000'

/** Scan shape from scans API (minimal for aggregation). */
interface ScanLike {
  id: number
  orgId?: number
  asset_value?: string
  asset_id?: number
  status?: string
  finding_score?: string | number | null
  issues_taxonomy?: { severity?: string; issue_type?: string } | null
  completedAt?: string | null
  updatedAt?: string | null
  createdAt?: string | null
  [key: string]: unknown
}

/** Only scans with a non-empty finding_score count as actual issues (same rule as app/issues/utils). */
function scanHasScore(s: ScanLike): boolean {
  const v = s.finding_score
  return v != null && String(v).trim() !== ''
}

function parseScansResponse(data: unknown): ScanLike[] {
  if (Array.isArray(data)) return data as ScanLike[]
  if (data && typeof data === 'object' && 'data' in (data as object) && Array.isArray((data as { data: unknown }).data))
    return (data as { data: ScanLike[] }).data
  if (data && typeof data === 'object' && 'scans' in (data as object) && Array.isArray((data as { scans: unknown }).scans))
    return (data as { scans: ScanLike[] }).scans
  return []
}

function aggregateSeverity(scans: ScanLike[]): { critical: number; high: number; medium: number; low: number; info: number } {
  const out = { critical: 0, high: 0, medium: 0, low: 0, info: 0 }
  for (const s of scans) {
    const sev = (s.issues_taxonomy?.severity ?? '').toLowerCase().trim()
    const key = sev === 'informational' ? 'info' : (sev in out ? (sev as keyof typeof out) : null)
    if (key) out[key]++
    else if (sev) out.low++
  }
  return out
}

function aggregateIssueType(scans: ScanLike[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const s of scans) {
    const type = (s.issues_taxonomy?.issue_type ?? '').trim() || 'Other'
    out[type] = (out[type] ?? 0) + 1
  }
  return out
}

function buildKeyMetricsAndTrend(scans: ScanLike[]): {
  totalIssues: number
  assetsWithActiveIssues: number
  assetsWithCriticalIssues: number
  inProgressCount: number
  completedLast7Days: number
  issueCountByDay: { date: string; label: string; count: number }[]
} {
  const criticalAssetSet = new Set<string>()
  let inProgress = 0
  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
  sevenDaysAgo.setHours(0, 0, 0, 0)
  const dayCounts: Record<string, number> = {}

  for (const s of scans) {
    const key = String(s.asset_value ?? s.asset_id ?? s.id)
    const sev = (s.issues_taxonomy?.severity ?? '').toLowerCase().trim()
    if (sev === 'critical' && key) criticalAssetSet.add(key)
    if (s.status === 'running') inProgress++
    const completedAt = s.completedAt ?? s.updatedAt ?? s.createdAt
    if (completedAt) {
      const d = new Date(completedAt)
      if (d >= sevenDaysAgo) {
        const dateKey = d.toISOString().slice(0, 10)
        dayCounts[dateKey] = (dayCounts[dateKey] ?? 0) + 1
      }
    }
  }

  const issueCountByDay: { date: string; label: string; count: number }[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const dateKey = d.toISOString().slice(0, 10)
    const label = i === 0 ? 'Today' : i === 1 ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'short' })
    issueCountByDay.push({ date: dateKey, label, count: dayCounts[dateKey] ?? 0 })
  }

  return {
    totalIssues: scans.length,
    assetsWithActiveIssues: scans.length,
    assetsWithCriticalIssues: criticalAssetSet.size,
    inProgressCount: inProgress,
    completedLast7Days: 0,
    issueCountByDay,
  }
}

/**
 * GET /api/dashboard
 * Returns all dashboard data in one response: asset counts (from drp-be) and
 * scan-derived metrics. All data is restricted to the user's subscription
 * organizations only (CLIENT users see only their subscription orgs).
 * Query: org_id (optional) – string id for drp-be assets. org_id_numeric (optional) – numeric id for jobs-server scans/issues.
 * When one org is selected, send both so assets use string id and issues use numeric id.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const orgIdParam = searchParams.get('org_id') ?? ''
    const orgIdNumericParam = searchParams.get('org_id_numeric') ?? ''

    // 0) Fetch user's subscription organizations so we only include their data
    let subscriptionOrgIds: string[] = []
    try {
      const { data: orgsData, status } = await safeFetchWithAuth(
        request,
        '/organizations',
        { method: 'GET' },
        true
      )
      if (status === 200 && Array.isArray(orgsData)) {
        subscriptionOrgIds = [
          ...new Set(
            (orgsData as { id?: number; org_id?: string }[])
              .flatMap((o) => [o.id, o.org_id].filter(Boolean))
              .map(String)
          ),
        ]
      }
    } catch (err) {
      console.error('[api/dashboard] fetch organizations failed:', err)
      return NextResponse.json(
        { error: 'Failed to load user organizations' },
        { status: 500 }
      )
    }

    // 1) Fetch asset counts from drp-be (already scoped to subscription orgs)
    const dashboardEndpoint = orgIdParam ? `/dashboard?org_id=${encodeURIComponent(orgIdParam)}` : '/dashboard'
    let assetCounts = {
      domains: 0,
      hosts: 0,
      ips: 0,
      portsServices: 0,
      totalFour: 0,
      total: 0,
    }
    try {
      const { data: dashboardData, status } = await safeFetchWithAuth(
        request,
        dashboardEndpoint,
        { method: 'GET' },
        true
      )
      if (status === 200 && dashboardData?.assetCounts) {
        assetCounts = dashboardData.assetCounts
      }
    } catch (err) {
      console.error('[api/dashboard] drp-be dashboard fetch failed:', err)
    }

    // 2) Fetch scans from jobs-server (paginated). Restrict to selected orgs (and to subscription only for client users).
    const scansBase = getScansBaseUrl().replace(/\/$/, '')
    const limitPerPage = 100
    const requestedOrgIds = orgIdParam ? orgIdParam.split(',').map((s) => s.trim()).filter(Boolean) : []
    const requestedNumericIds = orgIdNumericParam ? orgIdNumericParam.split(',').map((s) => s.trim()).filter(Boolean) : []
    const subscriptionSet = new Set(subscriptionOrgIds.map((id) => String(id).toLowerCase().trim()))
    const orgFilterIds: string[] = [
      ...requestedOrgIds.filter((id) => subscriptionSet.has(String(id).toLowerCase().trim())),
      ...requestedNumericIds.filter((id) => subscriptionSet.has(String(id).toLowerCase().trim())),
    ]
    const useOrgFilter = orgFilterIds.length > 0
    const scansOrgIdForRequest = requestedNumericIds.length === 1 ? requestedNumericIds[0] : requestedOrgIds.length === 1 && Number.isInteger(Number(requestedOrgIds[0])) ? requestedOrgIds[0] : ''
    let scans: ScanLike[] = []
    let totalScansFromApi = 0
    try {
      let page = 1
      let hasMore = true
      const maxPages = 50
      while (hasMore && page <= maxPages) {
        const query = new URLSearchParams({ page: String(page), limit: String(limitPerPage) })
        if (scansOrgIdForRequest) query.set('org_id', scansOrgIdForRequest)
        const scansRes = await fetch(`${scansBase}/scans?${query.toString()}`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          next: { revalidate: 60 },
        })
        const scansJson = await scansRes.json().catch(() => ({}))
        const rawList = parseScansResponse(scansJson)
        const paginatedTotal = typeof (scansJson as { total?: number }).total === 'number' ? (scansJson as { total: number }).total : rawList.length
        if (page === 1) totalScansFromApi = paginatedTotal
        if (subscriptionOrgIds.length === 0) {
          scans = []
          hasMore = false
        } else if (useOrgFilter) {
          const filtered = rawList.filter((s) => itemBelongsToOrgIds(s as Record<string, unknown>, orgFilterIds))
          scans = page === 1 ? filtered : [...scans, ...filtered]
          hasMore = rawList.length === limitPerPage && scans.length < totalScansFromApi
        } else {
          const filtered = rawList.filter((s) => itemBelongsToOrgIds(s as Record<string, unknown>, subscriptionOrgIds))
          scans = page === 1 ? filtered : [...scans, ...filtered]
          hasMore = rawList.length === limitPerPage && scans.length < totalScansFromApi
        }
        page++
        if (rawList.length < limitPerPage) hasMore = false
      }
    } catch (err) {
      console.error('[api/dashboard] scans fetch failed:', err)
    }

    // Only count scans that have a finding_score as actual issues (same as Issues page)
    const issuesOnly = scans.filter(scanHasScore)
    const totalIssues = issuesOnly.length
    const severityCounts = aggregateSeverity(issuesOnly)
    const issueTypeCounts = aggregateIssueType(issuesOnly)
    const keyMetrics = buildKeyMetricsAndTrend(issuesOnly)

    return NextResponse.json(
      {
        assetCounts,
        keyMetrics: {
          ...keyMetrics,
          totalIssues,
          assetsWithActiveIssues: totalIssues,
        },
        severityCounts,
        issueTypeCounts,
        totalIssues,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
        },
      }
    )
  } catch (error: unknown) {
    console.error('[api/dashboard] error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load dashboard data' },
      { status: 500 }
    )
  }
}
