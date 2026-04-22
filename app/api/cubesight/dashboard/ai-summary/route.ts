import { NextRequest, NextResponse } from "next/server"
import { safeFetchWithAuth } from "@/lib/api-utils"

/**
 * GET /api/cubesight/dashboard/ai-summary
 * Proxies to drp-be /dashboard/ai-summary with the same org/timeline params.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const endpointParams = new URLSearchParams()

    const orgId = searchParams.get("org_id")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")

    if (orgId) endpointParams.set("org_id", orgId)
    if (startDate) endpointParams.set("startDate", startDate)
    if (endDate) endpointParams.set("endDate", endDate)

    const endpoint = `/dashboard/ai-summary${endpointParams.toString() ? `?${endpointParams.toString()}` : ""}`
    const { data, status } = await safeFetchWithAuth(
      request,
      endpoint,
      { method: "GET" },
      true,
    )

    return NextResponse.json(data, {
      status,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    })
  } catch (error: unknown) {
    console.error("[api/cubesight/dashboard/ai-summary] error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load AI summary" },
      { status: 500 },
    )
  }
}
