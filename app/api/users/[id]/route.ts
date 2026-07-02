import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'
import { requireInternalPermission } from '@/lib/server/internal-rbac-check'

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

    const { data, status } = await safeFetch(`${API_CONFIG.baseURL}/users/${id}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader,
      },
    })

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('User GET route error:', {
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

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params
    const authHeader = request.headers.get('authorization')
    const { id } = resolvedParams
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
    if (targetUser?.roleInternal === 'internal_super_admin') {
      const superAdminDenied = await requireInternalPermission(request, ['manage_super_admin_accounts'])
      if (superAdminDenied) return superAdminDenied
    }

    const { data, status } = await safeFetch(`${API_CONFIG.baseURL}/users/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader,
      },
      body: JSON.stringify(body),
    })

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('User PATCH route error:', {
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

export async function DELETE(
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

    const { data, status, response } = await safeFetch(`${API_CONFIG.baseURL}/users/${id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader,
      },
    })

    // Handle 204 No Content (common for successful DELETE requests)
    if (status === 204) {
      return new NextResponse(null, { status: 204 })
    }

    // If there's an error from the backend, preserve it
    if (status >= 400) {
      return NextResponse.json(
        data || { error: `HTTP ${status}: Request failed` },
        { status }
      )
    }

    return NextResponse.json(data || { message: 'User deleted successfully' }, { status })
  } catch (error: any) {
    console.error('User DELETE route error:', {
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
      'Access-Control-Allow-Methods': 'GET, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  })
}

