import { NextResponse, type NextRequest } from 'next/server'
import { safeFetchWithAuth } from '@/lib/api-utils'
import { API_CONFIG } from '@/lib/api-config'

export const defaultSeverityCounts = {
  critical: 0,
  high: 0,
  medium: 0,
  low: 0,
  info: 0,
} as const

export type DashboardAssetCounts = {
  domains: number
  hosts: number
  ips: number
  portsServices: number
  totalFour: number
  total: number
}

export const defaultAssetCounts: DashboardAssetCounts = {
  domains: 0,
  hosts: 0,
  ips: 0,
  portsServices: 0,
  totalFour: 0,
  total: 0,
}

export interface ScanLike {
  id: number
  orgId?: number
  organizationId?: number
  org_id?: string | number
  asset_value?: string
  asset_id?: number
  status?: string
  finding_score?: string | number | null
  issues_taxonomy?: { severity?: string; issue_type?: string } | null
  completedAt?: string | null
  updatedAt?: string | null
  createdAt?: string | null
}

export type DashboardOrgContext = {
  subscriptionOrgIds: string[]
  subscriptionNumericOrgIds: number[]
  scansOrgIdForRequest: string
  orgFilterNumericIds: number[]
  orgIdParam: string
}

export type IssuesStatsResult = {
  totalIssues: number
  severityCounts: typeof defaultSeverityCounts
  issueTypeCounts: Record<string, number>
  keyMetrics: ReturnType<typeof buildKeyMetricsAndTrend>
}

export function getScansBaseUrl(): string {
  return (
    (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL ?? 'http://13.49.137.39:3000'
  ).replace(/\/$/, '')
}

export function parseScansResponse(data: unknown): ScanLike[] {
  if (Array.isArray(data)) return data as ScanLike[]
  if (
    data &&
    typeof data === 'object' &&
    'data' in data &&
    Array.isArray((data as { data: unknown }).data)
  )
    return (data as { data: ScanLike[] }).data
  if (
    data &&
    typeof data === 'object' &&
    'scans' in data &&
    Array.isArray((data as { scans: unknown }).scans)
  )
    return (data as { scans: ScanLike[] }).scans
  return []
}

export function scanHasScore(s: ScanLike): boolean {
  const v = s.finding_score
  return v != null && String(v).trim() !== ''
}

export function itemBelongsToOrgIds(s: ScanLike, allowedNumericIds: number[]): boolean {
  if (allowedNumericIds.length === 0) return true
  const scanOrgId = s.orgId ?? s.organizationId ?? s.org_id
  if (scanOrgId == null) return false
  const id = typeof scanOrgId === 'number' ? scanOrgId : Number(scanOrgId)
  return !Number.isNaN(id) && allowedNumericIds.includes(id)
}

export function aggregateSeverity(scans: ScanLike[]): typeof defaultSeverityCounts {
  const out = { ...defaultSeverityCounts }
  for (const s of scans) {
    const sev = (s.issues_taxonomy?.severity ?? '').toLowerCase().trim()
    const key =
      sev === 'informational' ? 'info' : sev in out ? (sev as keyof typeof defaultSeverityCounts) : null
    if (key) out[key]++
    else if (sev) out.low++
  }
  return out
}

export function aggregateIssueType(scans: ScanLike[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const s of scans) {
    const type = (s.issues_taxonomy?.issue_type ?? '').trim() || 'Other'
    out[type] = (out[type] ?? 0) + 1
  }
  return out
}

export function buildKeyMetricsAndTrend(scans: ScanLike[]): {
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
    const label =
      i === 0 ? 'Today' : i === 1 ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'short' })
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

export function emptyIssuesDefaults(): IssuesStatsResult {
  const emptyTrend: { date: string; label: string; count: number }[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const dateKey = d.toISOString().slice(0, 10)
    const label =
      i === 0 ? 'Today' : i === 1 ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'short' })
    emptyTrend.push({ date: dateKey, label, count: 0 })
  }
  return {
    totalIssues: 0,
    severityCounts: { ...defaultSeverityCounts },
    issueTypeCounts: {},
    keyMetrics: {
      totalIssues: 0,
      assetsWithActiveIssues: 0,
      assetsWithCriticalIssues: 0,
      inProgressCount: 0,
      completedLast7Days: 0,
      issueCountByDay: emptyTrend,
    },
  }
}

export async function resolveDashboardOrgContext(
  request: NextRequest,
  orgIdParam: string,
  orgIdNumericParam: string
): Promise<
  | { ok: true; ctx: DashboardOrgContext }
  | { ok: false; errorResponse: NextResponse }
> {
  let subscriptionOrgIds: string[] = []
  let subscriptionNumericOrgIds: number[] = []
  try {
    const activeFromHeader =
      request.headers.get("x-active-subscription-id") ||
      request.headers.get("X-Active-Subscription-Id")
    const activeFromCookie = request.cookies.get("cybercube_active_subscription_id")?.value
    const raw = (activeFromHeader || activeFromCookie || "").trim()
    const activeId = raw && /^\d+$/.test(raw) ? Number(raw) : null
    const orgsEndpoint =
      activeId != null && Number.isInteger(activeId) && activeId >= 1
        ? `/organizations?subscriptionId=${activeId}`
        : "/organizations"
    const { data: orgsData, status } = await safeFetchWithAuth(
      request,
      orgsEndpoint,
      { method: 'GET' },
      true
    )
    if (status === 200 && Array.isArray(orgsData)) {
      const rows = orgsData as { id?: number; org_id?: string }[]
      subscriptionOrgIds = [
        ...new Set(rows.flatMap((o) => [o.id, o.org_id].filter(Boolean)).map(String)),
      ]
      subscriptionNumericOrgIds = [
        ...new Set(
          rows.map((o) => o.id).filter((id): id is number => id != null && Number.isFinite(id))
        ),
      ]
    }
  } catch (err) {
    console.error('[dashboard-bff] fetch organizations failed:', err)
    return {
      ok: false,
      errorResponse: NextResponse.json(
        { error: 'Failed to load user organizations' },
        { status: 500 }
      ),
    }
  }

  const requestedOrgIds = orgIdParam ? orgIdParam.split(',').map((s) => s.trim()).filter(Boolean) : []
  const requestedNumericIds = orgIdNumericParam
    ? orgIdNumericParam.split(',').map((s) => s.trim()).filter(Boolean)
    : []
  const subscriptionSet = new Set(subscriptionOrgIds.map((id) => String(id).toLowerCase().trim()))
  const allowedRequestedNumericIds = requestedNumericIds.filter((id) =>
    subscriptionSet.has(String(id).toLowerCase().trim())
  )
  const singleRequestedOrgIdIsAllowed =
    requestedOrgIds.length === 1 &&
    Number.isInteger(Number(requestedOrgIds[0])) &&
    subscriptionSet.has(String(requestedOrgIds[0]).toLowerCase().trim())
  const scansOrgIdForRequest =
    allowedRequestedNumericIds.length > 0
      ? allowedRequestedNumericIds.join(',')
      : singleRequestedOrgIdIsAllowed
        ? requestedOrgIds[0]
        : subscriptionNumericOrgIds.length > 0
          ? subscriptionNumericOrgIds.join(',')
          : ''

  const orgFilterNumericIds: number[] =
    allowedRequestedNumericIds.length > 0
      ? allowedRequestedNumericIds.map((id) => Number(id)).filter((n) => Number.isFinite(n))
      : singleRequestedOrgIdIsAllowed && requestedOrgIds[0]
        ? [Number(requestedOrgIds[0])]
        : subscriptionNumericOrgIds

  return {
    ok: true,
    ctx: {
      subscriptionOrgIds,
      subscriptionNumericOrgIds,
      scansOrgIdForRequest,
      orgFilterNumericIds,
      orgIdParam,
    },
  }
}

export async function fetchDashboardAssetCounts(
  request: NextRequest,
  ctx: DashboardOrgContext
): Promise<DashboardAssetCounts> {
  const dashboardParams = new URLSearchParams()
  dashboardParams.set('assets_only', 'true')
  if (ctx.orgIdParam) dashboardParams.set('org_id', ctx.orgIdParam)
  const dashboardEndpoint = `/dashboard?${dashboardParams.toString()}`
  try {
    const { data: dashboardData, status } = await safeFetchWithAuth(
      request,
      dashboardEndpoint,
      { method: 'GET' },
      true
    )
    if (status === 200 && dashboardData?.assetCounts) {
      return dashboardData.assetCounts as DashboardAssetCounts
    }
  } catch (err) {
    console.error('[dashboard-bff] drp-be dashboard fetch failed:', err)
  }
  return defaultAssetCounts
}

export async function fetchDashboardIssuesStats(
  scansBase: string,
  ctx: DashboardOrgContext
): Promise<IssuesStatsResult> {
  const defaults = emptyIssuesDefaults()
  if (ctx.subscriptionOrgIds.length === 0 || !ctx.scansOrgIdForRequest) {
    return defaults
  }
  const limitPerPage = 100
  const maxPages = 50
  const scans: ScanLike[] = []
  try {
    let page = 1
    let totalFromApi = 0
    let cumulativeRaw = 0
    while (page <= maxPages) {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limitPerPage),
        has_findings: 'true',
        org_id: ctx.scansOrgIdForRequest,
      })
      const res = await fetch(`${scansBase}/scans?${params.toString()}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        next: { revalidate: 60 },
      })
      const json: unknown = await res.json().catch(() => ({}))
      if (!res.ok) {
        console.error('[dashboard-bff] jobs-server scans failed:', res.status)
        break
      }
      const rawList = parseScansResponse(json)
      if (page === 1) {
        totalFromApi =
          typeof (json as { total?: number }).total === 'number'
            ? (json as { total: number }).total
            : rawList.length
      }
      cumulativeRaw += rawList.length
      const filtered = rawList.filter((s) => itemBelongsToOrgIds(s, ctx.orgFilterNumericIds))
      scans.push(...filtered)
      if (rawList.length === 0) break
      if (cumulativeRaw >= totalFromApi) break
      page++
    }
    const issuesOnly = scans.filter((s) => scanHasScore(s))
    const keyMetrics = buildKeyMetricsAndTrend(issuesOnly)
    return {
      totalIssues: issuesOnly.length,
      severityCounts: aggregateSeverity(issuesOnly),
      issueTypeCounts: aggregateIssueType(issuesOnly),
      keyMetrics,
    }
  } catch (err) {
    console.error('[dashboard-bff] jobs-server scans fetch failed:', err)
    return defaults
  }
}

export function mergeDashboardPayload(
  assetCounts: DashboardAssetCounts,
  stats: IssuesStatsResult
): {
  assetCounts: DashboardAssetCounts
  keyMetrics: IssuesStatsResult['keyMetrics'] & { totalIssues: number; assetsWithActiveIssues: number }
  severityCounts: IssuesStatsResult['severityCounts']
  issueTypeCounts: IssuesStatsResult['issueTypeCounts']
  totalIssues: number
} {
  return {
    assetCounts,
    keyMetrics: {
      ...stats.keyMetrics,
      totalIssues: stats.totalIssues,
      assetsWithActiveIssues: stats.totalIssues,
    },
    severityCounts: stats.severityCounts,
    issueTypeCounts: stats.issueTypeCounts,
    totalIssues: stats.totalIssues,
  }
}
