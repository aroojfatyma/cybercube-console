import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'

/**
 * GET /api/subscriptions/[id]/credits
 * Returns credit summary (allocated, consumed, remaining) per type from backend GET /subscriptions/:id/credits
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authHeader = request.headers.get('authorization')
    const { id } = await params

    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header is required' },
        { status: 401 }
      )
    }

    const { data, status } = await safeFetch(`${API_CONFIG.baseURL}/subscriptions/${id}/credits`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
    })

    if (status >= 400) {
      return NextResponse.json(data || { error: 'Request failed' }, { status })
    }

    return NextResponse.json(data, { status })
  } catch (error: unknown) {
    const err = error as Error
    console.error('Subscription get credits route error:', {
      message: err.message,
      stack: err.stack,
      apiUrl: API_CONFIG.baseURL,
    })
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

/**
 * PUT /api/subscriptions/[id]/credits
 * Set credit limits (allocated) per type. Replaces existing limits; values are set, not added.
 * Body: { allocations: Array<{ creditType: string, allocated: number }> }
 */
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

    const { data, status } = await safeFetch(`${API_CONFIG.baseURL}/subscriptions/${id}/credits`, {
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
    const err = error as Error
    console.error('Subscription set credits route error:', {
      message: err.message,
      stack: err.stack,
      apiUrl: API_CONFIG.baseURL,
    })
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 }
    )
  }
}
