import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"
import { safeFetch } from "@/lib/api-utils"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const authHeader = request.headers.get("authorization")
    const { organizationId } = await params
    const platform = request.nextUrl.searchParams.get("platform") || "DRP"
    const subscriptionId = request.nextUrl.searchParams.get("subscriptionId")

    if (!authHeader) {
      return NextResponse.json({ error: "Authorization header is required" }, { status: 401 })
    }

    const qs = new URLSearchParams({ platform })
    if (subscriptionId?.trim()) {
      qs.set("subscriptionId", subscriptionId.trim())
    }
    const forwardHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: authHeader,
    }
    const billingHeader = request.headers.get("X-Billing-Subscription-Id")
    if (billingHeader?.trim()) {
      forwardHeaders["X-Billing-Subscription-Id"] = billingHeader.trim()
    }
    const { data, status } = await safeFetch(
      `${API_CONFIG.baseURL}/subscriptions/organizations/${organizationId}/credits/balances?${qs.toString()}`,
      {
        method: "GET",
        headers: forwardHeaders,
      }
    )

    if (status >= 400) {
      return NextResponse.json(data || { error: "Request failed" }, { status })
    }

    return NextResponse.json(data, { status })
  } catch (error: unknown) {
    const err = error as Error
    console.error("Subscription org credit balances route error:", err.message)
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 })
  }
}
