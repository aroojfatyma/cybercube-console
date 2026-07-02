import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { requireScanRoutePermission } from '@/lib/server/scans-route-rbac'

const getScansBaseUrl = () =>
  (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL ?? 'http://13.49.137.39:3000'

/** Remove internal-only fields (e.g. manual-creation indicator) so client never sees them. */
function stripInternalScanFields<T extends Record<string, unknown>>(scan: T): T {
  const { source: _source, ...rest } = scan
  return rest as T
}

function isInternalRequest(request: NextRequest): boolean {
  return request.headers.get('X-Internal-User') === 'true'
}

/**
 * Proxy POST /api/scans/manual to jobs-server POST /scans/manual.
 * Body: CreateManualScanDto — org_id?, asset_type?, asset_value?, asset_id?, template?, issue_key?, status?, findings?, finding_score?, error?
 */
export async function POST(request: NextRequest) {
  const denied = await requireScanRoutePermission(request, 'CubeSight', 'Issues', 'Create issue')
  if (denied) return denied

  const base = getScansBaseUrl()
  const url = base.replace(/\/$/, '') + '/scans/manual'

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body' },
      { status: 400 }
    )
  }

  const payload: Record<string, unknown> = {}
  if (body.org_id != null) payload.org_id = Number(body.org_id)
  if (body.asset_type != null) payload.asset_type = String(body.asset_type).trim() || undefined
  if (body.asset_value != null) payload.asset_value = String(body.asset_value).trim() || undefined
  if (body.asset_id != null) payload.asset_id = Number(body.asset_id)
  if (body.template != null) payload.template = String(body.template).trim() || undefined
  if (body.issue_key != null) payload.issue_key = String(body.issue_key).trim() || undefined
  if (body.status != null) payload.status = String(body.status).trim()
  if (Array.isArray(body.findings)) payload.findings = body.findings
  const score = body.finding_score != null ? Number(body.finding_score) : NaN
  if (Number.isFinite(score) && score >= 0) payload.finding_score = score
  if (body.error != null) payload.error = String(body.error).trim() || undefined

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(request.headers.get('Authorization') ? { Authorization: request.headers.get('Authorization')! } : {}),
      },
      body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.message ?? data?.error ?? `Scans API returned ${res.status}` },
        { status: res.status }
      )
    }
    const includeInternalFields = isInternalRequest(request)
    const dataForClient =
      data && typeof data === 'object' && !Array.isArray(data)
        ? includeInternalFields
          ? data
          : stripInternalScanFields(data as Record<string, unknown>)
        : data
    return NextResponse.json(dataForClient, { status: res.status })
  } catch (err: unknown) {
    console.error('[api/scans/manual] proxy error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create manual scan' },
      { status: 500 }
    )
  }
}
