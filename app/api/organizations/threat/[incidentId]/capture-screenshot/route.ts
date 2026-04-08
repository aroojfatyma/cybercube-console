import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"
import { safeFetch } from "@/lib/api-utils"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ incidentId: string }> },
) {
  try {
    const resolvedParams = await params
    const authHeader = request.headers.get("authorization")
    const { incidentId } = resolvedParams

    if (!authHeader) {
      return NextResponse.json({ error: "Authorization header is required" }, { status: 401 })
    }

    if (!incidentId || incidentId.trim().length === 0) {
      return NextResponse.json({ error: "Invalid incident ID" }, { status: 400 })
    }

    const { data, status } = await safeFetch(
      `${API_CONFIG.baseURL}/organizations/threat/${encodeURIComponent(incidentId)}/capture-screenshot`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: authHeader,
        },
      },
    )

    if (status >= 400) {
      return NextResponse.json(data ?? { error: "Request failed" }, { status })
    }

    return NextResponse.json(data ?? {}, { status })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error"
    console.error("Organizations threat capture-screenshot POST route error:", {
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
