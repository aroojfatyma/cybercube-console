import { NextRequest, NextResponse } from 'next/server'
import { safeFetchWithAuth } from '@/lib/api-utils'

/**
 * Catch-all proxy route handler
 * Forwards any API request to the backend server
 * Handles CORS by proxying through Next.js server-side
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  try {
    const path = params.path.join('/')
    const endpoint = `/${path}`
    
    // Forward query parameters
    let queryString = ''
    try {
      const { searchParams } = new URL(request.url)
      queryString = searchParams.toString()
    } catch (urlError) {
      console.error('Failed to parse request.url:', {
        url: request.url,
        error: urlError instanceof Error ? urlError.message : String(urlError),
      })
      // Continue without query string if URL parsing fails
    }
    
    const fullEndpoint = queryString ? `${endpoint}?${queryString}` : endpoint

    // For /users endpoint, don't require auth (used for login verification)
    const requireAuth = endpoint !== '/users'

    const { data, status } = await safeFetchWithAuth(
      request,
      fullEndpoint,
      {
        method: 'GET',
      },
      requireAuth
    )

    return NextResponse.json(data, { status })
  } catch (error: any) {
    const path = params.path.join('/')
    const endpoint = `/${path}`
    
    console.error('Proxy GET route error:', {
      message: error.message,
      stack: error.stack,
      path: params.path,
      endpoint,
      url: request.url,
      errorName: error.name,
      errorCause: error.cause,
    })
    return NextResponse.json(
      { 
        error: error.message || 'Internal server error',
        details: process.env.NODE_ENV === 'development' ? {
          stack: error.stack,
          name: error.name,
          endpoint,
        } : undefined
      },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  try {
    const path = params.path.join('/')
    const endpoint = `/${path}`
    
    // Try to parse body, but handle empty body gracefully
    let body: any = undefined
    try {
      const text = await request.text()
      // Only parse if text is not empty and not just whitespace
      if (text && text.trim()) {
        body = JSON.parse(text)
      }
    } catch (parseError) {
      // If body is empty or invalid, leave it as undefined
      body = undefined
    }

    const fetchOptions: RequestInit = {
      method: 'POST',
      headers: {
        'accept': 'application/json',
      },
    }
    
    // Only add body if it's defined
    if (body !== undefined) {
      fetchOptions.body = JSON.stringify(body)
    }

    // For /users endpoint, don't require auth (used for login verification)
    const requireAuth = endpoint !== '/users'

    const { data, status } = await safeFetchWithAuth(
      request,
      endpoint,
      fetchOptions,
      requireAuth
    )

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('Proxy POST route error:', {
      message: error.message,
      stack: error.stack,
      path: params.path,
      endpoint,
      url: request.url,
    })
    return NextResponse.json(
      { 
        error: error.message || 'Internal server error',
        details: process.env.NODE_ENV === 'development' ? error.stack : undefined
      },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  try {
    const path = params.path.join('/')
    const endpoint = `/${path}`
    
    const body = await request.json()

    const { data, status } = await safeFetchWithAuth(
      request,
      endpoint,
      {
        method: 'PUT',
        headers: {
          'accept': 'application/json',
        },
        body: JSON.stringify(body),
      }
    )

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('Proxy PUT route error:', {
      message: error.message,
      stack: error.stack,
      path: params.path,
    })
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  try {
    const path = params.path.join('/')
    const endpoint = `/${path}`
    
    const body = await request.json()

    const { data, status } = await safeFetchWithAuth(
      request,
      endpoint,
      {
        method: 'PATCH',
        headers: {
          'accept': 'application/json',
        },
        body: JSON.stringify(body),
      }
    )

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('Proxy PATCH route error:', {
      message: error.message,
      stack: error.stack,
      path: params.path,
    })
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { path: string[] } }
) {
  try {
    const path = params.path.join('/')
    const endpoint = `/${path}`

    const { data, status } = await safeFetchWithAuth(
      request,
      endpoint,
      {
        method: 'DELETE',
      }
    )

    // Pass through the status code from the backend, even if it's an error
    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('Proxy DELETE route error:', {
      message: error.message,
      stack: error.stack,
      path: params.path,
    })
    
    // If the error has a status code, use it; otherwise default to 500
    const errorStatus = error.status || 500
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: errorStatus }
    )
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  })
}

