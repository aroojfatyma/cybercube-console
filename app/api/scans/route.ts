import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'

/**
 * Proxy GET /api/scans to the external scans API.
 * List scans, optionally by organization ID. Query param org_id: "" for all, or numeric org id.
 */
export async function GET(request: NextRequest) {
  const orgId = request.nextUrl.searchParams.get('org_id') ?? ''
  const base = (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL ?? 'http://13.49.137.39:3000'
  const url = `${base.replace(/\/$/, '')}/scans?org_id=${encodeURIComponent(orgId)}`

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
        { error: data?.message ?? data?.error ?? `Scans API returned ${res.status}` },
        { status: res.status }
      )
    }
    return NextResponse.json(Array.isArray(data) ? data : data?.data ?? [], { status: res.status })
  } catch (err: unknown) {
    console.error('[api/scans] proxy error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to call scans API' },
      { status: 500 }
    )
  }
}
