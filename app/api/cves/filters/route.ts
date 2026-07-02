export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"
import { safeFetch } from "@/lib/api-utils"
import { requireCubeIntelAccess } from "@/lib/subscription-product-access"

export async function GET(request: NextRequest) {
  const denied = await requireCubeIntelAccess(request)
  if (denied) return denied

  try {
    const authHeader = request.headers.get("authorization")
    const { data, status } = await safeFetch(`${API_CONFIG.baseURL}/cves/filters`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: authHeader ?? "",
      },
    })

    return NextResponse.json(data, { status })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load CVE filters"
    console.error("[CVE Filters] Proxy error:", {
      message,
      apiUrl: API_CONFIG.baseURL,
    })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
