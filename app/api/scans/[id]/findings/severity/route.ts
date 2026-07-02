import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { requireScanRoutePermission } from '@/lib/server/scans-route-rbac'

const getScansBaseUrl = () =>
  (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL ?? 'http://13.49.137.39:3000'

/**
 * Proxy PATCH /api/scans/[id]/findings/severity → jobs-server PATCH /scans/:id/findings/severity
 * Body: { cve_id: string, severity: string } (CVE-specific severity update for findings rows).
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
    return NextResponse.json({ error: 'Invalid scan ID' }, { status: 400 })
  }

  let body: { cve_id?: string; severity?: string | null } = {}
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const cveId = typeof body.cve_id === 'string' ? body.cve_id.trim() : ''
  if (!cveId) {
    return NextResponse.json({ error: 'cve_id is required' }, { status: 400 })
  }

  const base = getScansBaseUrl()
  const url = `${base.replace(/\/$/, '')}/scans/${idNum}/findings/severity`

  try {
    const res = await fetch(url, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(request.headers.get('Authorization') ? { Authorization: request.headers.get('Authorization')! } : {}),
      },
      body: JSON.stringify({
        cve_id: cveId,
        severity: body.severity ?? null,
      }),
      cache: 'no-store',
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.message ?? data?.error ?? `Update failed (${res.status})` },
        { status: res.status }
      )
    }
    return NextResponse.json(data, { status: res.status })
  } catch (err: unknown) {
    console.error('[api/scans/[id]/findings/severity] proxy error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update finding severity' },
      { status: 500 }
    )
  }
}
