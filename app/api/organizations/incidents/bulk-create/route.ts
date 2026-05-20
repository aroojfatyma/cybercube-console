import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"
import { safeFetch } from "@/lib/api-utils"
import { mergeBillingHeaders } from "@/lib/forward-billing-headers"

/**
 * POST /api/organizations/incidents/bulk-create
 * Proxies to backend POST /organizations/incidents/bulk-create (Workspace incident creation + auto-screenshot).
 */
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization")
    if (!authHeader) {
      return NextResponse.json({ error: "Authorization header is required" }, { status: 401 })
    }

    let body: unknown
    try {
      const text = await request.text()
      body = text && text.trim() ? JSON.parse(text) : {}
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
    }

    const { data, status } = await safeFetch(
      `${API_CONFIG.baseURL}/organizations/incidents/bulk-create`,
      {
        method: "POST",
        headers: mergeBillingHeaders(
          {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: authHeader,
          },
          request,
        ),
        body: JSON.stringify(body),
      },
    )

    if (status >= 400) {
      return NextResponse.json(data ?? { error: "Request failed" }, { status })
    }

    return NextResponse.json(data ?? {}, { status })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error"
    console.error("Organizations incidents bulk-create route error:", {
      message,
      apiUrl: API_CONFIG.baseURL,
    })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  })
}
