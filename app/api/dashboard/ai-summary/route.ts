import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'

/**
 * POST /api/dashboard/ai-summary
 * Proxies to drp-be POST /cubex/dashboard/ai-summary (OpenAI runs on drp-be).
 */
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const drpBase = API_CONFIG.baseURL.replace(/\/$/, '')
  const target = `${drpBase}/cubex/dashboard/ai-summary`

  const auth = request.headers.get('authorization')
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  }
  if (auth) headers['Authorization'] = auth

  let body: string
  try {
    body = await request.text()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  let res: Response
  try {
    res = await fetch(target, {
      method: 'POST',
      headers,
      body: body.length > 0 ? body : undefined,
    })
  } catch (err) {
    console.error('[api/dashboard/ai-summary] upstream fetch failed:', target, err)
    return NextResponse.json(
      { error: 'Bad gateway: could not reach API service' },
      { status: 502 },
    )
  }

  const contentType = res.headers.get('content-type') || 'application/json'
  const text = await res.text()
  return new NextResponse(text, {
    status: res.status,
    headers: { 'Content-Type': contentType },
  })
}
