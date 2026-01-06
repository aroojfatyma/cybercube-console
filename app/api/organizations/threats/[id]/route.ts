import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params
    const authHeader = request.headers.get('authorization')
    const { id } = resolvedParams
    
    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header is required' },
        { status: 401 }
      )
    }
    
    // Basic validation: ensure id is not empty and is a valid format (hash or alphanumeric)
    if (!id || id.trim().length === 0) {
      return NextResponse.json(
        { error: 'Invalid organization ID' },
        { status: 400 }
      )
    }
    
    // Validate id format: should be alphanumeric with possible hyphens (for hash IDs or numeric IDs)
    if (!/^[a-f0-9\-]+$/i.test(id)) {
      return NextResponse.json(
        { error: 'Invalid organization ID format' },
        { status: 400 }
      )
    }

    // Get query parameters from the request URL
    const { searchParams } = new URL(request.url)
    const queryString = searchParams.toString()
    const endpoint = queryString 
      ? `${API_CONFIG.baseURL}/organizations/threats/${id}?${queryString}`
      : `${API_CONFIG.baseURL}/organizations/threats/${id}`

    const { data, status } = await safeFetch(endpoint, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader,
      },
    })

    // Forward error responses with proper status code
    if (status >= 400) {
      return NextResponse.json(data || { error: 'Request failed' }, { status })
    }

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('Organization threats GET route error:', {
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
