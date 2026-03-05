import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'

const getScansBaseUrl = () =>
  (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL ?? 'http://13.49.137.39:3000'

/** Remove internal-only fields from scan so client never sees e.g. manual-creation indicator. */
function stripInternalScanFields<T extends Record<string, unknown>>(scan: T): T {
  const { source: _source, ...rest } = scan
  return rest as T
}

/** True when request is from an internal user (analyst); then we include source etc. */
function isInternalRequest(request: NextRequest): boolean {
  return (
    request.headers.get('X-Internal-User') === 'true' ||
    request.nextUrl.searchParams.get('internal') === '1'
  )
}

/** Scan has actual issue (same rule as app/issues/utils: non-empty finding_score). */
function scanHasScore(scan: { finding_score?: string | number | null }): boolean {
  const v = scan.finding_score
  return v != null && String(v).trim() !== ''
}

/**
 * When issues_only=true: fetch jobs-server until we have collected up to scanLimit items with score, then return the requested UI page slice.
 */
const ISSUES_ONLY_PAGE_SIZE = 100 // UI: items per page
const DEFAULT_QUERY_LIMIT = 100 // default max scans to fetch when limit not provided
const JOBS_SERVER_PAGE_SIZE = 100
const MAX_SERVER_PAGES = 200 // safety: stop after this many backend pages

async function fetchIssuesOnlyPage(
  request: NextRequest,
  orgIdValid: string | null,
  page: number,
  scanLimit: number,
  includeInternalFields: boolean
): Promise<{ data: unknown[]; total: number; page: number; limit: number }> {
  const pageNum = Math.max(1, page)
  const skip = (pageNum - 1) * ISSUES_ONLY_PAGE_SIZE
  const base = getScansBaseUrl()
  const path = base.replace(/\/$/, '') + '/scans'
  const headers: HeadersInit = {
    Accept: 'application/json',
    ...(request.headers.get('Authorization') ? { Authorization: request.headers.get('Authorization')! } : {}),
  }
  const allWithScore: unknown[] = []
  let serverPage = 1

  // Call backend page 1, then page 2, then 3, ... until no more data; collect every item with score
  while (serverPage <= MAX_SERVER_PAGES) {
    const params = new URLSearchParams()
    if (orgIdValid != null) params.set('org_id', orgIdValid)
    params.set('page', String(serverPage))
    params.set('limit', String(JOBS_SERVER_PAGE_SIZE))
    const url = `${path}?${params.toString()}`
    const res = await fetch(url, { method: 'GET', headers, next: { revalidate: 60 } })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return {
        data: [],
        total: 0,
        page: pageNum,
        limit: ISSUES_ONLY_PAGE_SIZE,
      }
    }
    const list = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : []
    for (const item of list) {
      if (scanHasScore(item as { finding_score?: string | number | null })) {
        const scanItem = item as Record<string, unknown>
        allWithScore.push(includeInternalFields ? scanItem : stripInternalScanFields(scanItem))
        if (allWithScore.length >= scanLimit) break
      }
    }
    // Stop when we have enough or backend has no more data.
    if (list.length === 0 || allWithScore.length >= scanLimit) break
    serverPage++
  }

  const pageData = allWithScore.slice(skip, skip + ISSUES_ONLY_PAGE_SIZE)
  return {
    data: pageData,
    total: allWithScore.length,
    page: pageNum,
    limit: ISSUES_ONLY_PAGE_SIZE,
  }
}

/**
 * Proxy GET /api/scans to the jobs-server scans API.
 * Query params: org_id (optional), page (1-based), limit (default 20, max 100).
 * When issues_only=true: query param limit (default 100) caps how many scans with finding_score are fetched; 100 per UI page.
 * Returns { data, total, page, limit }.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const orgIdRaw = searchParams.get('org_id') ?? ''
  const orgIdNum = orgIdRaw === '' ? NaN : Number(orgIdRaw)
  const orgIdValid = Number.isInteger(orgIdNum) ? String(orgIdNum) : null
  const issuesOnly = searchParams.get('issues_only') === 'true' || searchParams.get('issues_only') === '1'

  const includeInternalFields = isInternalRequest(request)

  if (issuesOnly) {
    try {
      const pageRaw = searchParams.get('page') ?? '1'
      const page = Math.max(1, parseInt(pageRaw, 10) || 1)
      const limitRaw = searchParams.get('limit') ?? String(DEFAULT_QUERY_LIMIT)
      const queryLimit = Math.max(1, Math.min(500, parseInt(limitRaw, 10) || DEFAULT_QUERY_LIMIT))
      const body = await fetchIssuesOnlyPage(request, orgIdValid, page, queryLimit, includeInternalFields)
      return NextResponse.json(body, {
        status: 200,
        headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' },
      })
    } catch (err: unknown) {
      console.error('[api/scans] issues_only fetch error:', err)
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Failed to fetch issues' },
        { status: 500 }
      )
    }
  }

  const pageRaw = searchParams.get('page') ?? '1'
  const limitRaw = searchParams.get('limit') ?? '20'
  const page = Math.max(1, parseInt(pageRaw, 10) || 1)
  const limit = Math.min(100, Math.max(1, parseInt(limitRaw, 10) || 20))

  const base = getScansBaseUrl()
  const path = base.replace(/\/$/, '') + '/scans'
  const params = new URLSearchParams()
  if (orgIdValid != null) params.set('org_id', orgIdValid)
  params.set('page', String(page))
  params.set('limit', String(limit))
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
