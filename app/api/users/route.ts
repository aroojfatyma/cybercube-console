import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    const { searchParams } = new URL(request.url)
    let emailOrUsername = searchParams.get('emailOrUsername')
    if (emailOrUsername && emailOrUsername.includes('@')) {
      emailOrUsername = emailOrUsername.trim().toLowerCase()
    }
    
    // Build the URL with query parameter if provided
    let url = `${API_CONFIG.baseURL}/users`
    if (emailOrUsername) {
      url += `?emailOrUsername=${encodeURIComponent(emailOrUsername)}`
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'accept': 'application/json',
    }

    // Add authorization header if available (optional for this endpoint)
    if (authHeader) {
      headers['Authorization'] = authHeader
    }

    const { data, status } = await safeFetch(url, {
      method: 'GET',
      headers,
    })

    // Forward error responses with proper status code
    if (status >= 400) {
      return NextResponse.json(data || { error: 'Request failed' }, { status })
    }

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('Users GET route error:', {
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

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    
    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header is required' },
        { status: 401 }
      )
    }

    const body = await request.json()

    const { data, status } = await safeFetch(`${API_CONFIG.baseURL}/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader,
      },
      body: JSON.stringify(body),
    })

    // Forward error responses with proper status code
    if (status >= 400) {
      return NextResponse.json(data || { error: 'Request failed' }, { status })
    }

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('Users POST route error:', {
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
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  })
}

