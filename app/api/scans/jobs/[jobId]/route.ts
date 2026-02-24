import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'

/**
 * Proxy GET /api/scans/jobs/:jobId to the external scans API.
 * Returns job status and result when completed (NucleiScan records).
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await context.params
  if (!jobId) {
    return NextResponse.json({ error: 'jobId is required' }, { status: 400 })
  }
  const base = (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL ?? 'http://13.49.137.39:3000'
  const url = `${base.replace(/\/$/, '')}/scans/jobs/${encodeURIComponent(jobId)}`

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
    return NextResponse.json(data, { status: res.status })
  } catch (err: any) {
    console.error('[scans/jobs/:jobId] proxy error:', err)
    return NextResponse.json(
      { error: err?.message ?? 'Failed to call scans API' },
      { status: 500 }
    )
  }
}
