import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')

    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header is required' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const queryString = searchParams.toString()
    const endpoint = queryString
      ? `${API_CONFIG.baseURL}/organizations/threats?${queryString}`
      : `${API_CONFIG.baseURL}/organizations/threats`

    const { data, status } = await safeFetch(endpoint, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader,
      },
    })

    if (status >= 400) {
      return NextResponse.json(data || { error: 'Request failed' }, { status })
    }

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('Organization threats list GET route error:', {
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
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  })
}
