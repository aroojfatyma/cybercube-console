import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ action: string[] }> }
) {
  try {
    const resolvedParams = await params
    const action = resolvedParams.action?.[0] || 'setup'
    const authHeader = request.headers.get('authorization')
    
    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header is required' },
        { status: 401 }
      )
    }

    // Build the endpoint based on action
    const endpoint = `/auth/totp/${action}`
    const body = await request.json()
    
    // Remove org_id from body if present (auth endpoints should not include org_id)
    const { org_id, ...bodyWithoutOrgId } = body
    
    const { data, status } = await safeFetch(`${API_CONFIG.baseURL}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader,
      },
      body: JSON.stringify(bodyWithoutOrgId),
    })

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('TOTP route error:', {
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

