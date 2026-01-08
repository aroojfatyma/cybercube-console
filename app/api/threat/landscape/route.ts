export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server"

/**
 * GET /api/threat/landscape - Proxy to threat intelligence backend
 * This route proxies requests to the threat intelligence project's API
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    
    // Get the threat intelligence API URL from environment
    // Default to localhost:3001 if THREAT_INTEL_API_URL is not set
    // (assuming threat intelligence project runs on 3001 and console on 3000)
    const threatIntelApiUrl = process.env.THREAT_INTEL_API_URL || 'http://localhost:3001'
    
    // Build the proxy URL
    const proxyUrl = `${threatIntelApiUrl}/api/threat/landscape?${searchParams.toString()}`
    
    // Get authorization header from request - check multiple possible header formats
    let authHeader = request.headers.get('authorization')
    
    // If no authorization header, try to get token from cookie or other sources
    if (!authHeader) {
      // Try to get from cookie as fallback (some setups use cookies)
      const cookieHeader = request.headers.get('cookie')
      if (cookieHeader) {
        // Extract token from cookie if present
        const tokenMatch = cookieHeader.match(/(?:^|;\s*)token=([^;]+)/)
        if (tokenMatch) {
          authHeader = `Bearer ${tokenMatch[1]}`
        }
      }
    }
    
    // Prepare headers for the proxy request
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    
    // Add authorization header if available
    if (authHeader) {
      headers['Authorization'] = authHeader
    }
    
    // Forward the request to threat intelligence API
    const response = await fetch(proxyUrl, {
      method: 'GET',
      headers,
    })
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Failed to fetch threat landscape data' }))
      console.error("[Threat Landscape Proxy] Error response:", {
        status: response.status,
        statusText: response.statusText,
        error: errorData,
        url: proxyUrl,
        hasAuth: !!authHeader,
      })
      return NextResponse.json(errorData, { status: response.status })
    }
    
    const data = await response.json()
    return NextResponse.json(data)
  } catch (error: any) {
    console.error("[Threat Landscape Proxy] Error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch threat landscape data" },
      { status: 500 }
    )
  }
}

