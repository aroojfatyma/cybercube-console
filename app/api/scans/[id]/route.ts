import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { requireScanRoutePermission, resolveIncludeInternalScanFields } from '@/lib/server/scans-route-rbac'

const getScansBaseUrl = () =>
  (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL ?? 'http://13.49.137.39:3000'

/** Remove internal-only fields (e.g. manual-creation indicator) so client never sees them. */
function stripInternalScanFields<T extends Record<string, unknown>>(scan: T): T {
  const { source: _source, ...rest } = scan
  return rest as T
}

/**
 * Proxy GET /api/scans/[id] to jobs-server GET /scans/:id.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const idNum = parseInt(id, 10)
  if (!Number.isInteger(idNum) || idNum < 1) {
    return NextResponse.json(
      { error: 'Invalid scan ID' },
      { status: 400 }
    )
  }

  const base = getScansBaseUrl()
  const upstreamParams = new URLSearchParams()
  const cveId = request.nextUrl.searchParams.get('cve_id')
  if (cveId != null && cveId.trim() !== '') {
    upstreamParams.set('cve_id', cveId.trim())
  }
  const qs = upstreamParams.toString()
  const url = base.replace(/\/$/, '') + `/scans/${idNum}${qs ? `?${qs}` : ''}`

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
        { error: data?.message ?? data?.error ?? `Scan not found (${res.status})` },
        { status: res.status }
      )
    }
    const includeInternalFields = await resolveIncludeInternalScanFields(request)
    const dataForClient =
      data && typeof data === 'object' && !Array.isArray(data)
        ? includeInternalFields
          ? data
          : stripInternalScanFields(data as Record<string, unknown>)
        : data
    return NextResponse.json(dataForClient, { status: res.status })
  } catch (err: unknown) {
    console.error('[api/scans/[id]] proxy error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch scan' },
      { status: 500 }
    )
  }
}

/**
 * Proxy PATCH /api/scans/[id] to jobs-server PATCH /scans/:id (e.g. update severity).
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireScanRoutePermission(request, 'CubeSight', 'Issues', 'Change severity/status')
  if (denied) return denied

  const { id } = await params
  const idNum = parseInt(id, 10)
  if (!Number.isInteger(idNum) || idNum < 1) {
    return NextResponse.json(
      { error: 'Invalid scan ID' },
      { status: 400 }
    )
  }

  let body: { severity?: string | null } = {}
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body' },
      { status: 400 }
    )
  }

  const base = getScansBaseUrl()
  const url = base.replace(/\/$/, '') + `/scans/${idNum}`

  try {
    const res = await fetch(url, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(request.headers.get('Authorization') ? { Authorization: request.headers.get('Authorization')! } : {}),
      },
      body: JSON.stringify({ severity: body.severity ?? null }),
      cache: 'no-store',
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.message ?? data?.error ?? `Update failed (${res.status})` },
        { status: res.status }
      )
    }
    const includeInternalFields = await resolveIncludeInternalScanFields(request)
    const dataForClient =
      data && typeof data === 'object' && !Array.isArray(data)
        ? includeInternalFields
          ? data
          : stripInternalScanFields(data as Record<string, unknown>)
        : data
    return NextResponse.json(dataForClient, { status: res.status })
  } catch (err: unknown) {
    console.error('[api/scans/[id]] PATCH proxy error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update scan' },
      { status: 500 }
    )
  }
}
