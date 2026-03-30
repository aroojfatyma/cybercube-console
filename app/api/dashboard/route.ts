import { NextRequest, NextResponse } from 'next/server'
import {
  fetchDashboardAssetCounts,
  fetchDashboardIssuesStats,
  getScansBaseUrl,
  mergeDashboardPayload,
  resolveDashboardOrgContext,
} from '@/lib/dashboard-bff'

/**
 * GET /api/dashboard
 * Full payload (assets + issues). Same behavior as parallel GET /api/dashboard/assets + /issues.
 * Kept for backward compatibility and single-hop clients.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const orgIdParam = searchParams.get('org_id') ?? ''
    const orgIdNumericParam = searchParams.get('org_id_numeric') ?? ''

    const resolved = await resolveDashboardOrgContext(request, orgIdParam, orgIdNumericParam)
    if (!resolved.ok) return resolved.errorResponse

    const ctx = resolved.ctx
    const scansBase = getScansBaseUrl()

    const [assetCounts, stats] = await Promise.all([
      fetchDashboardAssetCounts(request, ctx),
      fetchDashboardIssuesStats(scansBase, ctx),
    ])

    const body = mergeDashboardPayload(assetCounts, stats)

    return NextResponse.json(body, {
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
