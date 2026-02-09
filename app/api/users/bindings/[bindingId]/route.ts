import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ bindingId: string }> }
) {
  try {
    const authHeader = request.headers.get('authorization')
    const { bindingId } = await params

    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header is required' },
        { status: 401 }
      )
    }

    const { data, status } = await safeFetch(
      `${API_CONFIG.baseURL}/users/bindings/${bindingId}`,
      {
        method: 'DELETE',
        headers: {
          'Authorization': authHeader,
        },
      }
    )

    if (status === 204) {
      return new NextResponse(null, { status: 204 })
    }
    if (status >= 400) {
      return NextResponse.json(data || { error: 'Request failed' }, { status })
    }

    return NextResponse.json(data ?? {}, { status })
  } catch (error: any) {
    console.error('User binding DELETE route error:', {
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
