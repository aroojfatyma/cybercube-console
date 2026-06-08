import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authHeader = request.headers.get('authorization')
    const { id } = await params

    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header is required' },
        { status: 401 }
      )
    }

    let body: { frontendBaseUrl?: string } = {}
    try {
      body = await request.json()
    } catch {
      body = {}
    }

    const { data, status } = await safeFetch(`${API_CONFIG.baseURL}/users/${id}/resend-invite`, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })

    if (status >= 400) {
      return NextResponse.json(data || { error: 'Request failed' }, { status })
    }

    return NextResponse.json(data ?? {}, { status: status || 200 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error'
    console.error('User resend-invite POST route error:', {
      message,
      apiUrl: API_CONFIG.baseURL,
    })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
