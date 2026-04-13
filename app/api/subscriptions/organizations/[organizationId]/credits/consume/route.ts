import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"
import { safeFetch } from "@/lib/api-utils"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const authHeader = request.headers.get("authorization")
    const { organizationId } = await params
    const platform = request.nextUrl.searchParams.get("platform") || "DRP"
    const body = await request.json()

    if (!authHeader) {
      return NextResponse.json({ error: "Authorization header is required" }, { status: 401 })
    }

    const qs = new URLSearchParams({ platform })
    const { data, status } = await safeFetch(
      `${API_CONFIG.baseURL}/subscriptions/organizations/${organizationId}/credits/consume?${qs.toString()}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: authHeader,
        },
        body: JSON.stringify(body),
      }
    )

    if (status >= 400) {
      return NextResponse.json(data || { error: "Request failed" }, { status })
    }

    return NextResponse.json(data, { status })
  } catch (error: unknown) {
    const err = error as Error
    console.error("Subscription org credit consume route error:", err.message)
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 })
  }
}
