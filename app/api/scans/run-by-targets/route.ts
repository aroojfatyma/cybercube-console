import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'

/**
 * Proxy POST /api/scans/run-by-targets to the external scans API.
 * Request body: { targets: string[], asset_input: string, org_id: number, templates?: string[] }
 * Returns jobId; client can poll GET /scans/jobs/:jobId for progress.
 */
export async function POST(request: NextRequest) {
  const base = (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL
  const url = `${base?.replace(/\/$/, '')}/scans/run-by-targets`
  if (!url) {
    return NextResponse.json(
      { error: 'Scans API base URL not configured' },
      { status: 500 }
    )
  }
  try {
    const body = await request.json()
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(request.headers.get('Authorization') ? { Authorization: request.headers.get('Authorization')! } : {}),
      },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.message ?? data?.error ?? `Scans API returned ${res.status}` },
        { status: res.status }
      )
    }
    return NextResponse.json(data, { status: res.status })
  } catch (err: any) {
    console.error('[scans/run-by-targets] proxy error:', err)
    return NextResponse.json(
      { error: err?.message ?? 'Failed to call scans API' },
      { status: 500 }
    )
  }
}
