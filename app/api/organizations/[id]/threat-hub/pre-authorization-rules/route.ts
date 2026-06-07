import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"
import { safeFetch } from "@/lib/api-utils"
import { requireActorPermission } from "@/lib/server/internal-rbac-check"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const resolvedParams = await params
    const authHeader = request.headers.get("authorization")
    const { id } = resolvedParams

    if (!authHeader) {
      return NextResponse.json({ error: "Authorization header is required" }, { status: 401 })
    }

    const { data, status } = await safeFetch(
      `${API_CONFIG.baseURL}/organizations/${encodeURIComponent(id)}/threat-hub/pre-authorization-rules`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: authHeader,
        },
      },
    )

    if (status >= 400) {
      return NextResponse.json(data ?? { error: "Request failed" }, { status })
    }

    return NextResponse.json(data ?? [], { status })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error"
    console.error("Organizations pre-authorization GET route error:", {
      message,
      apiUrl: API_CONFIG.baseURL,
    })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const resolvedParams = await params
    const authHeader = request.headers.get("authorization")
    const { id } = resolvedParams

    if (!authHeader) {
      return NextResponse.json({ error: "Authorization header is required" }, { status: 401 })
    }

    const authError = await requireActorPermission(request, {
      internal: ["modify_pre_auth"],
      client: ["adjust_pre_auth_rules"],
    })
    if (authError) return authError

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
    }

    const { data, status } = await safeFetch(
      `${API_CONFIG.baseURL}/organizations/${encodeURIComponent(id)}/threat-hub/pre-authorization-rules`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: authHeader,
        },
        body: JSON.stringify(body ?? {}),
      },
    )

    if (status >= 400) {
      return NextResponse.json(data ?? { error: "Request failed" }, { status })
    }

    return NextResponse.json(data ?? [], { status })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error"
    console.error("Organizations pre-authorization PATCH route error:", {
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
      "Access-Control-Allow-Methods": "GET, PATCH, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  })
}
