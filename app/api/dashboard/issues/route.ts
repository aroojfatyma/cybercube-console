import { NextRequest, NextResponse } from 'next/server'
import {
  fetchDashboardIssuesStats,
  getScansBaseUrl,
  resolveDashboardOrgContext,
} from '@/lib/dashboard-bff'

/**
 * GET /api/dashboard/issues
 * Issue metrics from jobs-server (paginated scans + same aggregation as legacy dashboard).
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const orgIdParam = searchParams.get('org_id') ?? ''
    const orgIdNumericParam = searchParams.get('org_id_numeric') ?? ''

    const resolved = await resolveDashboardOrgContext(request, orgIdParam, orgIdNumericParam)
    if (!resolved.ok) return resolved.errorResponse

    const stats = await fetchDashboardIssuesStats(getScansBaseUrl(), resolved.ctx)

    return NextResponse.json(
      {
        keyMetrics: {
          ...stats.keyMetrics,
          totalIssues: stats.totalIssues,
          assetsWithActiveIssues: stats.totalIssues,
        },
        severityCounts: stats.severityCounts,
        issueTypeCounts: stats.issueTypeCounts,
        totalIssues: stats.totalIssues,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
        },
      }
    )
  } catch (error: unknown) {
    console.error('[api/dashboard/issues] error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load issue metrics' },
      { status: 500 }
    )
  }
}
