import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'

const getScansBaseUrl = () =>
  (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL ?? 'http://13.49.137.39:3000'

/**
 * Proxy GET /api/scans to the external scans API.
 * Organization is optional: when "all" orgs are selected, do not send org_id (call API without it).
 * When a single org is selected, send org_id as an integer.
 */
export async function GET(request: NextRequest) {
  const orgIdRaw = request.nextUrl.searchParams.get('org_id') ?? ''
  const orgIdNum = orgIdRaw === '' ? NaN : Number(orgIdRaw)
  const orgIdValid = Number.isInteger(orgIdNum) ? String(orgIdNum) : null
  const base = getScansBaseUrl()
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

/**
 * Proxy DELETE /api/scans to the external scans API.
 * Request body: { ids: number[] }. Response: 200 with deletion result (deleted count, failed count).
 */
export async function DELETE(request: NextRequest) {
  const base = getScansBaseUrl()
  const url = base.replace(/\/$/, '') + '/scans'

  let body: { ids?: number[] }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body. Expected { ids: number[] }' },
      { status: 400 }
    )
  }

  const ids = Array.isArray(body?.ids) ? body.ids : []
  const validIds = ids.filter((id) => typeof id === 'number' && Number.isInteger(id))
  if (validIds.length === 0) {
    return NextResponse.json(
      { error: 'Request body must contain an array of scan ids' },
      { status: 400 }
    )
  }

  try {
    const res = await fetch(url, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(request.headers.get('Authorization') ? { Authorization: request.headers.get('Authorization')! } : {}),
      },
      body: JSON.stringify({ ids: validIds }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.message ?? data?.error ?? `Scans API returned ${res.status}` },
        { status: res.status }
      )
    }
    return NextResponse.json(data, { status: res.status })
  } catch (err: unknown) {
    console.error('[api/scans] DELETE proxy error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to call scans API' },
      { status: 500 }
    )
  }
}
