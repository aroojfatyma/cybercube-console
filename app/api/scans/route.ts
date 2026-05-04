import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'

const getScansBaseUrl = () =>
  (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL ?? 'http://13.49.137.39:3000'

/** Remove internal-only fields from scan so client never sees e.g. manual-creation indicator. */
function stripInternalScanFields<T extends Record<string, unknown>>(scan: T): T {
  const { source: _source, ...rest } = scan
  return rest as T
}

/** Validate and normalize org_id for upstream: single ID or comma-separated positive integers. */
function normalizeOrgIdQueryParam(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const parts = trimmed.split(',').map((s) => s.trim()).filter(Boolean)
  for (const p of parts) {
    const n = Number(p)
    if (!Number.isInteger(n) || n < 1) return null
  }
  return parts.join(',')
}

const ALLOWED_SORT_BY = [
  'id',
  'createdAt',
  'updatedAt',
  'status',
  'completedAt',
  'startedAt',
  'finding_score',
] as const

function normalizeSortByQueryParam(raw: string | null): string | null {
  if (!raw) return null
  const value = raw.trim()
  return ALLOWED_SORT_BY.includes(value as (typeof ALLOWED_SORT_BY)[number]) ? value : null
}

function normalizeSortOrderQueryParam(raw: string | null): 'asc' | 'desc' | null {
  if (!raw) return null
  const value = raw.trim().toLowerCase()
  if (value === 'asc' || value === 'desc') return value
  return null
}

/** True when request is from an internal user (analyst); then we include source etc. */
function isInternalRequest(request: NextRequest): boolean {
  return (
    request.headers.get('X-Internal-User') === 'true' ||
    request.nextUrl.searchParams.get('internal') === '1'
  )
}

/**
 * Proxy GET /api/scans to the jobs-server scans API.
 * Query params: org_id (optional, single ID or comma-separated like assets), page (1-based), limit.
 * When has_findings=true: forwarded to jobs-server as has_findings=true (Findings list); limit defaults to 100, max 100.
 * Otherwise: limit defaults to 20, max 100.
 * Returns { data, total, page, limit }.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const orgIdRaw = searchParams.get('org_id') ?? ''
  const orgIdQuery = normalizeOrgIdQueryParam(orgIdRaw)
  const sortByQuery = normalizeSortByQueryParam(searchParams.get('sort_by'))
  const sortOrderQuery = normalizeSortOrderQueryParam(searchParams.get('sort_order'))
  const hasFindings =
    searchParams.get('has_findings') === 'true' || searchParams.get('has_findings') === '1'

  const includeInternalFields = isInternalRequest(request)

  const pageRaw = searchParams.get('page') ?? '1'
  const limitRaw = searchParams.get('limit') ?? (hasFindings ? '100' : '20')
  const page = Math.max(1, parseInt(pageRaw, 10) || 1)
  const limit = Math.min(100, Math.max(1, parseInt(limitRaw, 10) || (hasFindings ? 100 : 20)))

  const base = getScansBaseUrl()
  const path = base.replace(/\/$/, '') + '/scans'
  const params = new URLSearchParams()
  if (orgIdQuery != null) params.set('org_id', orgIdQuery)
  params.set('page', String(page))
  params.set('limit', String(limit))
  if (hasFindings) params.set('has_findings', 'true')
  if (sortByQuery) params.set('sort_by', sortByQuery)
  if (sortOrderQuery) params.set('sort_order', sortOrderQuery)
  const url = `${path}?${params.toString()}`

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
    const rawData = data && typeof data === 'object' && Array.isArray(data.data)
      ? data.data
      : Array.isArray(data)
        ? data
        : []
    const dataForClient = rawData.map((s: Record<string, unknown>) =>
      includeInternalFields ? s : stripInternalScanFields(s)
    )
    const body =
      data && typeof data === 'object' && Array.isArray(data.data)
        ? { data: dataForClient, total: data.total ?? data.data.length, page: data.page ?? page, limit: data.limit ?? limit }
        : Array.isArray(data)
          ? { data: dataForClient, total: data.length, page: 1, limit: data.length }
          : { data: [], total: 0, page: 1, limit }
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
