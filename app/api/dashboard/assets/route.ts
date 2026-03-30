import { NextRequest, NextResponse } from 'next/server'
import { fetchDashboardAssetCounts, resolveDashboardOrgContext } from '@/lib/dashboard-bff'

/**
 * GET /api/dashboard/assets
 * CubeSight asset counts only (drp-be, assets_only).
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const orgIdParam = searchParams.get('org_id') ?? ''
    const orgIdNumericParam = searchParams.get('org_id_numeric') ?? ''

    const resolved = await resolveDashboardOrgContext(request, orgIdParam, orgIdNumericParam)
    if (!resolved.ok) return resolved.errorResponse

    const assetCounts = await fetchDashboardAssetCounts(request, resolved.ctx)

    return NextResponse.json({ assetCounts }, {
      status: 200,
      headers: {
        'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
      },
    })
  } catch (error: unknown) {
    console.error('[api/dashboard/assets] error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load asset counts' },
      { status: 500 }
    )
  }
}
