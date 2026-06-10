export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"
import { safeFetch } from "@/lib/api-utils"
import { isAuthenticated } from "@/lib/auth-utils"

export async function GET(request: NextRequest) {
  if (!isAuthenticated(request)) {
    return NextResponse.json(
      { error: "Unauthorized. Please authenticate first." },
      { status: 401 }
    )
  }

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
