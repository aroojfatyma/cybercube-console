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

    // Normalize email to lowercase so login works regardless of casing (User@Example.com === user@example.com)
    const normalizedBody = { ...body }
    const id = normalizedBody.usernameOrEmail ?? normalizedBody.email ?? normalizedBody.username
    if (typeof id === 'string' && id.includes('@')) {
      normalizedBody.usernameOrEmail = id.trim().toLowerCase()
      if (normalizedBody.email !== undefined) normalizedBody.email = normalizedBody.usernameOrEmail
    }
    
    // Remove org_id from body if present (auth endpoints should not include org_id)
    const { org_id, ...bodyWithoutOrgId } = normalizedBody
    
    // Build the endpoint based on action
    let endpoint = '/auth/login'
    if (action === 'totp') {
      endpoint = '/auth/login/totp'
    } else if (action === 'verify') {
      endpoint = '/auth/login/verify'
    } else if (action === 'initiate') {
      endpoint = '/auth/login/initiate'
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }

    // Add authorization header if available (for verify endpoint)
    if (authHeader) {
      headers['Authorization'] = authHeader
    }

    const { data, status } = await safeFetch(`${API_CONFIG.baseURL}${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyWithoutOrgId),
    })

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('Login route error:', {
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

