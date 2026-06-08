import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"
import { safeFetch } from "@/lib/api-utils"
import { mergeBillingHeaders } from "@/lib/forward-billing-headers"

/** Bulk updates can run many incidents; allow longer than default platform limits. */
export const maxDuration = 300

/**
 * POST /api/organizations/threat/bulk-update
 * Proxies to backend POST /organizations/threat/bulk-update for bulk incident updates
 * (attachment, screenshot, status, severity, reportedBy, etc.)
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
      `${API_CONFIG.baseURL}/organizations/threat/bulk-update`,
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
    console.error("Organizations threat bulk-update route error:", {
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
