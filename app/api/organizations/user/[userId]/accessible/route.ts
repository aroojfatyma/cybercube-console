import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'

/**
 * GET /api/organizations/user/:userId/accessible
 * Proxies to backend GET /organizations/user/:userId/accessible
 * Returns organizations accessible to the given user (for client scoped global settings).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params
    const authHeader = request.headers.get('authorization')

    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header is required' },
        { status: 401 }
      )
    }

    const { data, status } = await safeFetch(
      `${API_CONFIG.baseURL}/organizations/user/${userId}/accessible`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Authorization': authHeader,
        },
      }
    )

    return NextResponse.json(data, { status })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error'
    console.error('Organizations user accessible GET route error:', { message })
    return NextResponse.json(
      { error: message },
      { status: 500 }
    )
  }
}
