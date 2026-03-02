import { NextRequest, NextResponse } from 'next/server'
import { safeFetchWithAuth } from '@/lib/api-utils'

const defaultAssetCounts = {
  domains: 0,
  hosts: 0,
  ips: 0,
  portsServices: 0,
  totalFour: 0,
  total: 0,
}

const defaultKeyMetrics = {
  totalIssues: 0,
  assetsWithActiveIssues: 0,
  assetsWithCriticalIssues: 0,
  inProgressCount: 0,
  completedLast7Days: 0,
  issueCountByDay: [] as { date: string; label: string; count: number }[],
}

const defaultSeverityCounts = {
  critical: 0,
  high: 0,
  medium: 0,
  low: 0,
  info: 0,
}

/** Normalize dashboard response so frontend always receives asset counts + issue counts (keyMetrics, severityCounts, totalIssues). */
function normalizeDashboardData(raw: Record<string, unknown> | null) {
  const ac = raw?.assetCounts as Record<string, number> | undefined
  const km = raw?.keyMetrics as Record<string, unknown> | undefined
  const sev = raw?.severityCounts as Record<string, number> | undefined
  return {
    assetCounts: {
      ...defaultAssetCounts,
      ...(ac && typeof ac === 'object' ? ac : {}),
    },
    keyMetrics: {
      ...defaultKeyMetrics,
      ...(km && typeof km === 'object' ? km : {}),
      issueCountByDay: Array.isArray(km?.issueCountByDay) ? (km?.issueCountByDay as { date: string; label: string; count: number }[]) : defaultKeyMetrics.issueCountByDay,
    },
    severityCounts: {
      ...defaultSeverityCounts,
      ...(sev && typeof sev === 'object' ? sev : {}),
    },
    issueTypeCounts: (raw?.issueTypeCounts && typeof raw.issueTypeCounts === 'object') ? raw.issueTypeCounts as Record<string, number> : {},
    totalIssues: Number((raw as { totalIssues?: number })?.totalIssues) ?? 0,
  }
}

/**
 * GET /api/dashboard
 * Proxies to drp-be GET /dashboard. Backend returns asset counts + issue metrics (from jobs-server scans).
 * Ensure SCANS_API_BASE_URL is set in drp-be so issue counts are populated.
 * Query: org_id (optional) – string id or comma-separated ids. Omit for all allowed orgs.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const orgIdParam = searchParams.get('org_id') ?? ''

    const dashboardEndpoint = orgIdParam
      ? `/dashboard?org_id=${encodeURIComponent(orgIdParam)}`
      : '/dashboard'

    const { data, status } = await safeFetchWithAuth(
      request,
      dashboardEndpoint,
      { method: 'GET' },
      true
    )

    if (status !== 200 || !data) {
      return NextResponse.json(
        { error: (data as { error?: string })?.error ?? 'Failed to load dashboard data' },
        { status: status >= 400 ? status : 500 }
      )
    }

    const payload = normalizeDashboardData(data as Record<string, unknown>)
    return NextResponse.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
      },
    })
  } catch (error: unknown) {
    console.error('[api/dashboard] error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load dashboard data' },
      { status: 500 }
    )
  }
}
