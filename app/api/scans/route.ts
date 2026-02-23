import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'

/**
 * Proxy GET /api/scans to the external scans API.
 * Organization is optional: when "all" orgs are selected, do not send org_id (call API without it).
 * When a single org is selected, send org_id as an integer.
 */
export async function GET(request: NextRequest) {
  const orgIdRaw = request.nextUrl.searchParams.get('org_id') ?? ''
  const orgIdNum = orgIdRaw === '' ? NaN : Number(orgIdRaw)
  const orgIdValid = Number.isInteger(orgIdNum) ? String(orgIdNum) : null
  const base = (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL ?? 'http://13.49.137.39:3000'
  const path = base.replace(/\/$/, '') + '/scans'
  // Only add org_id when a valid integer is provided; otherwise call without it (all orgs)
  const url = orgIdValid != null ? `${path}?org_id=${orgIdValid}` : path

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...(request.headers.get('Authorization') ? { Authorization: request.headers.get('Authorization')! } : {}),
      },
      next: { revalidate: 60 },
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.message ?? data?.error ?? `Scans API returned ${res.status}` },
        { status: res.status }
      )
    }
    const body = Array.isArray(data) ? data : data?.data ?? []
    return NextResponse.json(body, {
      status: res.status,
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
      },
    })
  } catch (err: unknown) {
    console.error('[api/scans] proxy error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to call scans API' },
      { status: 500 }
    )
  }
}
