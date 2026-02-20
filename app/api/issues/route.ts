import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'

/**
 * Proxy GET /api/issues to the issues taxonomy API (GET /issues/taxonomy?asset_input=Domain).
 * Returns issues taxonomy for the given asset input type. Query param asset_input defaults to "Domain".
 */
// Previous GET /issues list API (commented out):
// const url = `${base}/issues`; fetch(url, ...); return list of issues.

export async function GET(request: NextRequest) {
  const base = (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL ?? 'http://13.49.137.39:3000'
  const assetInput = request.nextUrl.searchParams.get('asset_input') ?? 'Domain'
  const url = `${base.replace(/\/$/, '')}/issues/taxonomy?asset_input=${encodeURIComponent(assetInput)}`

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...(request.headers.get('Authorization') ? { Authorization: request.headers.get('Authorization')! } : {}),
      },
      cache: 'no-store',
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.message ?? data?.error ?? `Issues taxonomy API returned ${res.status}` },
        { status: res.status }
      )
    }
    return NextResponse.json(Array.isArray(data) ? data : data?.data ?? data?.issues ?? [], { status: res.status })
  } catch (err: unknown) {
    console.error('[api/issues] taxonomy proxy error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to call issues taxonomy API' },
      { status: 500 }
    )
  }
}
