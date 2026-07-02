import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'
import { requireInternalPermission } from '@/lib/server/internal-rbac-check'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const denied = await requireInternalPermission(request, ['assign_modify_roles'])
    if (denied) return denied

    const authHeader = request.headers.get('authorization')
    const { id } = await params
    const body = await request.json()

    if (body?.roleInternal === 'internal_super_admin') {
      const superAdminDenied = await requireInternalPermission(request, ['manage_super_admin_accounts'])
      if (superAdminDenied) return superAdminDenied
    }

    if (authHeader) {
      const { data: targetUser } = await safeFetch(`${API_CONFIG.baseURL}/users/${id}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader,
        },
      })
      if (targetUser?.roleInternal === 'internal_super_admin') {
        const superAdminDenied = await requireInternalPermission(request, ['manage_super_admin_accounts'])
        if (superAdminDenied) return superAdminDenied
      }
    }
    
    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header is required' },
        { status: 401 }
      )
    }

    const { data, status } = await safeFetch(`${API_CONFIG.baseURL}/internal/users/${id}/role`, {
      method: 'PUT',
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
    console.error('Internal users update role route error:', {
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

