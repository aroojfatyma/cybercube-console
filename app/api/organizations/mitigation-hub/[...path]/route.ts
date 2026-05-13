import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"
import { safeFetch } from "@/lib/api-utils"

type RouteContext = {
  params: Promise<{ path: string[] }>
}

async function forwardMitigationHubRequest(
  request: NextRequest,
  context: RouteContext,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
) {
  try {
    const authHeader = request.headers.get("authorization")

    if (!authHeader) {
      return NextResponse.json({ error: "Authorization header is required" }, { status: 401 })
    }

    const { path } = await context.params
    const routePath = (path || []).map((segment) => encodeURIComponent(segment)).join("/")

    if (!routePath) {
      return NextResponse.json({ error: "Mitigation Hub path is required" }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const queryString = searchParams.toString()
    const endpoint = `${API_CONFIG.baseURL}/organizations/mitigation-hub/${routePath}${queryString ? `?${queryString}` : ""}`
    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: authHeader,
    }
    const init: RequestInit = { method, headers }

    if (method !== "GET") {
      const bodyText = await request.text()
      if (bodyText) {
        headers["Content-Type"] = request.headers.get("content-type") || "application/json"
        init.body = bodyText
      }
    }

    const { data, status } = await safeFetch(endpoint, init)

    if (status === 204) {
      return new NextResponse(null, { status: 204 })
    }

    if (method === "GET" && status === 404 && /\/timeline\/?$/.test(routePath)) {
      return NextResponse.json({ data: [] }, { status: 200 })
    }

    if (status >= 400) {
      return NextResponse.json(data ?? { error: "Request failed" }, { status })
    }

    return NextResponse.json(data ?? {}, { status })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error"
    console.error("Mitigation Hub API route error:", {
      message,
      method,
      apiUrl: API_CONFIG.baseURL,
    })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function GET(request: NextRequest, context: RouteContext) {
  return forwardMitigationHubRequest(request, context, "GET")
}

export async function POST(request: NextRequest, context: RouteContext) {
  return forwardMitigationHubRequest(request, context, "POST")
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return forwardMitigationHubRequest(request, context, "PUT")
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return forwardMitigationHubRequest(request, context, "PATCH")
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return forwardMitigationHubRequest(request, context, "DELETE")
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  })
}
