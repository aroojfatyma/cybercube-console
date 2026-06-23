import { NextRequest, NextResponse } from 'next/server'
import { API_CONFIG } from '@/lib/api-config'
import { safeFetch } from '@/lib/api-utils'

async function handleOTPRequest(action: 'send' | 'verify', body: any) {
  const endpoint = action === 'verify' 
    ? '/auth/verify-otp' 
    : '/auth/send-otp'
  
  // Remove org_id from body if present (auth endpoints should not include org_id)
  const { org_id, ...bodyWithoutOrgId } = body
  
  const { data, status } = await safeFetch(`${API_CONFIG.baseURL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(bodyWithoutOrgId),
  })

  return {
    data,
    status,
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const normalizedBody = { ...body }
    if (typeof normalizedBody.email === 'string' && normalizedBody.email.includes('@')) {
      normalizedBody.email = normalizedBody.email.trim().toLowerCase()
    }
    const { data, status } = await handleOTPRequest('verify', normalizedBody)
    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error('Verify OTP route error:', {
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
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  })
}

