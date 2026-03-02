import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'

const getScansBaseUrl = () =>
  (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL ?? 'http://13.49.137.39:3000'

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
  const url = base.replace(/\/$/, '') + `/scans/${idNum}`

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
    return NextResponse.json(data, { status: res.status })
  } catch (err: unknown) {
    console.error('[api/scans/[id]] proxy error:', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch scan' },
      { status: 500 }
    )
  }
}
