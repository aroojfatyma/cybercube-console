import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { token } = body

    if (!token) {
      return NextResponse.json(
        { error: 'Token is required' },
        { status: 400 }
      )
    }

    // Forward the entire body to the backend API (includes token, firstname, lastname, phone, linkedin)
    const { data, status, response } = await safeFetch(`${API_CONFIG.baseURL}/invites/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })

    // If there's an error from the backend, preserve it
    if (status >= 400) {
      return NextResponse.json(
        data || { error: `HTTP ${status}: Request failed` },
        { status }
      )
    }

    return NextResponse.json(data || { message: 'Invite completed successfully' }, { status })
  } catch (error: any) {
    console.error('Invites complete route error:', {
      message: error.message,
      stack: error.stack,
      apiUrl: API_CONFIG.baseURL,
    })
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  })
}

