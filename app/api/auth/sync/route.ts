import { NextRequest, NextResponse } from 'next/server'
import { getApiUrl } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'

// Sync endpoint - proxies to backend /auth/sync
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Remove org_id from body if present (auth endpoints should not include org_id)
    const { org_id, ...bodyWithoutOrgId } = body

    // Use the correct endpoint: /auth/sync
    const syncUrl = getApiUrl('/auth/sync')
    
    // Extract token from body for authorization header
    const token = bodyWithoutOrgId.token
    
    // Use a longer timeout for sync operations (5 minutes) as they can take a while
    const { data, status } = await safeFetch(syncUrl, {
      method: 'POST',
      headers: {
        'accept': '*/*',
        'accept-language': 'en-US,en;q=0.9',
        'authorization': token ? `Bearer ${token}` : '',
        'content-type': 'application/json',
      },
      body: JSON.stringify(bodyWithoutOrgId),
    }, 300000) // 5 minutes timeout

    // Return the response with the status from backend
    return NextResponse.json(data || {}, {
      status,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Accept, Accept-Language, Authorization',
      },
    })
  } catch (error: any) {
    console.error('Sync route error:', {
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
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept, Accept-Language',
      'Access-Control-Max-Age': '86400',
    },
  })
}

