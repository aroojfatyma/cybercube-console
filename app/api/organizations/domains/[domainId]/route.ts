import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ domainId: string }> }
) {
  try {
    const resolvedParams = await params
    const authHeader = request.headers.get('authorization')
    const { domainId } = resolvedParams
    
    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header is required' },
        { status: 401 }
      )
    }

    const { data, status, response } = await safeFetch(`${API_CONFIG.baseURL}/organizations/domains/${domainId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader,
      },
    })

    // Handle 204 No Content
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

    return NextResponse.json(data || { message: 'Domain removed successfully' }, { status })
  } catch (error: any) {
    console.error('Remove domain route error:', {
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

