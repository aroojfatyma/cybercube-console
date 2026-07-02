import { NextRequest, NextResponse } from 'next/server'
import { safeFetchWithAuth } from '@/lib/api-utils'

/**
 * GET /api/dashboard
 * Proxies dashboard aggregation to drp-be /dashboard.
 * Supports timeline params (startDate required, endDate optional).
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const endpointParams = new URLSearchParams()
    const orgId = searchParams.get('org_id')
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const assetsOnly = searchParams.get('assets_only')

    if (orgId) endpointParams.set('org_id', orgId)
    if (startDate) endpointParams.set('startDate', startDate)
    if (endDate) endpointParams.set('endDate', endDate)
    if (assetsOnly) endpointParams.set('assets_only', assetsOnly)

    const endpoint = `/dashboard${endpointParams.toString() ? `?${endpointParams.toString()}` : ''}`
    const { data, status } = await safeFetchWithAuth(
      request,
      endpoint,
      { method: 'GET' },
      true,
    )

    return NextResponse.json(data, {
      status,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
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
