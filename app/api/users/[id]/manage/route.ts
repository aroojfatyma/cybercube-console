import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'
import { requireInternalPermission } from '@/lib/server/internal-rbac-check'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authHeader = request.headers.get('authorization')
    const { id } = await params
    const body = await request.json()

    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header is required' },
        { status: 401 }
      )
    }

    const { data: targetUser } = await safeFetch(`${API_CONFIG.baseURL}/users/${id}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
    })

    const roleInternal = body?.roleInternal
    const existingSuperAdmin = targetUser?.roleInternal === 'internal_super_admin'
    const targetSuperAdmin = roleInternal === 'internal_super_admin'

    if (existingSuperAdmin || targetSuperAdmin) {
      const superAdminDenied = await requireInternalPermission(request, ['manage_super_admin_accounts'])
      if (superAdminDenied) return superAdminDenied
    }

    if (body?.clientAccess?.memberships?.length || body?.roleInternal) {
      const roleDenied = await requireInternalPermission(request, ['assign_modify_roles'])
      if (roleDenied) return roleDenied
    }

    const hasPermissionOverrides =
      body?.internalPermissionOverrides != null ||
      body?.clientPermissionOverrides != null ||
      body?.clientAccess?.memberships?.some(
        (m: { permissionOverrides?: unknown }) => m?.permissionOverrides != null,
      )

    if (hasPermissionOverrides) {
      const permDenied = await requireInternalPermission(request, ['manage_client_users'])
      if (permDenied) return permDenied
    }

    const { data, status } = await safeFetch(`${API_CONFIG.baseURL}/users/${id}/manage`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify(body),
    })

    if (status >= 400) {
      return NextResponse.json(data || { error: 'Request failed' }, { status })
    }

    return NextResponse.json(data, { status })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error'
    console.error('User manage route error:', {
      message,
      apiUrl: API_CONFIG.baseURL,
    })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
