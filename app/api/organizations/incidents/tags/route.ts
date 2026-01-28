import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"
import { safeFetch } from "@/lib/api-utils"

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization")

    if (!authHeader) {
      return NextResponse.json({ error: "Authorization header is required" }, { status: 401 })
    }

    const body = await request.json()

    const { data, status } = await safeFetch(`${API_CONFIG.baseURL}/organizations/incidents/tags`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: authHeader,
      },
      body: JSON.stringify(body),
    })

    if (status >= 400) {
      return NextResponse.json(data || { error: "Request failed" }, { status })
    }

    return NextResponse.json(data, { status })
  } catch (error: any) {
    console.error("Organizations incidents/tags POST route error:", {
      message: error?.message,
      stack: error?.stack,
      apiUrl: API_CONFIG.baseURL,
    })
    return NextResponse.json({ error: error?.message || "Internal server error" }, { status: 500 })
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

