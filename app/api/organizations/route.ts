import { NextRequest, NextResponse } from 'next/server'
import { safeFetchWithAuth } from '@/lib/api-utils'

export async function GET(request: NextRequest) {
  try {
    // Forward query params (e.g. subscriptionId for client subscription scoping)
    const queryString = request.nextUrl.searchParams.toString()
    const endpoint = queryString ? `/organizations?${queryString}` : '/organizations'

    // safeFetchWithAuth automatically uses getApiUrl() which routes to http://13.48.56.36
    // Organizations endpoint doesn't require org_id (handled automatically by safeFetchWithAuth)
    const { data, status } = await safeFetchWithAuth(
      request,
      endpoint,
      {
        method: 'GET',
      }
    )

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('Organizations GET route error:', {
      message: error.message,
      stack: error.stack,
    })
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Remove org_id from body if present (organizations endpoints should not include org_id)
    const { org_id, ...bodyWithoutOrgId } = body

    // safeFetchWithAuth automatically uses getApiUrl() which routes to http://13.48.56.36
    // Organizations endpoint doesn't require org_id (handled automatically by safeFetchWithAuth)
    const { data, status } = await safeFetchWithAuth(
      request,
      '/organizations',
      {
        method: 'POST',
        headers: {
          'accept': 'application/json',
        },
        body: JSON.stringify(bodyWithoutOrgId),
      }
    )

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('Organizations POST route error:', {
      message: error.message,
      stack: error.stack,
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

