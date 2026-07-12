/**
 * Server-side authentication utilities
 * For use in Next.js API routes
 */

import { NextRequest, NextResponse } from 'next/server'
import { safeFetchWithAuth } from '@/lib/api-utils'

/**
 * Extract and validate Bearer token from request headers
 * Returns the token if valid, null otherwise
 */
export function getAuthTokenFromRequest(request: NextRequest): string | null {
  const authHeader = request.headers.get('authorization')
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null
  }
  
  const token = authHeader.substring(7).trim()
  
  // Basic validation: token should not be empty
  if (!token || token.length < 10) {
    return null
  }
  
  return token
}

/**
 * Check if request is authenticated
 * Returns true if valid Bearer token is present
 */
export function isAuthenticated(request: NextRequest): boolean {
  const token = getAuthTokenFromRequest(request)
  return !!token
}

/**
 * Middleware function to check authentication
 * Returns null if authenticated, or a NextResponse with error if not
 */
export function requireAuth(request: NextRequest) {
  if (!isAuthenticated(request)) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized', message: 'Authentication required' }),
      {
        status: 401,
        headers: {
          'Content-Type': 'application/json',
        },
      }
    )
  }
  return null
}

type RequestUserProfile = {
  id?: string | number
  userType?: string
  role?: string
  subscriptionId?: number
  subscriptionIds?: number[]
}

/**
 * Resolve the current user profile from the backend using the bearer token.
 * Role/permissions are user-level. Active subscription (header/cookie → query)
 * sets profile.subscriptionId for data, billing, and module-access context.
 */
export async function getCurrentUserProfile(
  request: NextRequest
): Promise<RequestUserProfile | null> {
  if (!isAuthenticated(request)) {
    return null
  }

  try {
    const fromHeader =
      request.headers.get('x-active-subscription-id') ||
      request.headers.get('X-Active-Subscription-Id')
    const fromCookie = request.cookies.get('cybercube_active_subscription_id')?.value
    const raw = (fromHeader || fromCookie || '').trim()
    const activeId = raw && /^\d+$/.test(raw) ? Number(raw) : null
    const endpoint =
      activeId != null && Number.isInteger(activeId) && activeId >= 1
        ? `/auth/profile?subscriptionId=${activeId}`
        : '/auth/profile'
    const profileRes = await safeFetchWithAuth(request, endpoint, { method: 'GET' }, true)
    if (profileRes.status >= 400 || !profileRes.data || typeof profileRes.data !== 'object') {
      return null
    }

    return profileRes.data as RequestUserProfile
  } catch {
    return null
  }
}

/**
 * Returns true for internal/system/admin users and false for client users.
 */
export async function isInternalUserRequest(request: NextRequest): Promise<boolean> {
  const profile = await getCurrentUserProfile(request)
  if (!profile) return false

  const normalizedUserType = String(profile.userType ?? '').toLowerCase()
  if (normalizedUserType === 'internal' || normalizedUserType === 'system' || normalizedUserType === 'admin') {
    return true
  }

  const normalizedRole = String(profile.role ?? '').toLowerCase()
  return normalizedRole.includes('internal') || normalizedRole.includes('admin')
}

/**
 * Returns a 401/403 response when the current request is not from an internal user.
 */
export async function requireInternalUser(request: NextRequest): Promise<NextResponse | null> {
  if (!isAuthenticated(request)) {
    return NextResponse.json(
      { error: 'Unauthorized. Please authenticate first.' },
      { status: 401 }
    )
  }

  const isInternal = await isInternalUserRequest(request)
  if (!isInternal) {
    return NextResponse.json(
      { error: 'Forbidden. This action is restricted to internal users.' },
      { status: 403 }
    )
  }

  return null
}

