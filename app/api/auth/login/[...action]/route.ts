import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ action: string[] }> }
) {
  try {
    const resolvedParams = await params
    const action = resolvedParams.action?.[0] || 'login'
    const body = await request.json()
    const authHeader = request.headers.get('authorization')
    
    // Remove org_id from body if present (auth endpoints should not include org_id)
    const { org_id, ...bodyWithoutOrgId } = body
    
    // Build the endpoint based on action
    let endpoint = '/auth/login'
    if (action === 'totp') {
      endpoint = '/auth/login/totp'
    } else if (action === 'verify') {
      endpoint = '/auth/login/verify'
    }

    console.log('Login route:', {
      action,
      endpoint,
      portalBaseURL: API_CONFIG.portalBaseURL,
      fullUrl: `${API_CONFIG.portalBaseURL}${endpoint}`,
    })

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }

    // Add authorization header if available (for verify endpoint)
    if (authHeader) {
      headers['Authorization'] = authHeader
    }

    const { data, status } = await safeFetch(`${API_CONFIG.portalBaseURL}${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyWithoutOrgId),
    })

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('Login route error:', {
      message: error.message,
      stack: error.stack,
      apiUrl: API_CONFIG.portalBaseURL,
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

