import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'
import { requireInternalPermission } from '@/lib/server/internal-rbac-check'

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    const body = await request.json()

    const denied = await requireInternalPermission(request, ['invite_users'])
    if (denied) return denied

    if (body?.roleInternal === 'internal_super_admin') {
      const superAdminDenied = await requireInternalPermission(request, ['manage_super_admin_accounts'])
      if (superAdminDenied) return superAdminDenied
    }
    
    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header is required' },
        { status: 401 }
      )
    }

    const { data, status } = await safeFetch(`${API_CONFIG.baseURL}/internal/users`, {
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
    console.error('Internal users create route error:', {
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

