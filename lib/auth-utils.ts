/**
 * Server-side authentication utilities
 * For use in Next.js API routes
 */

import { NextRequest } from 'next/server'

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

