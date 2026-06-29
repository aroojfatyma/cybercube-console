import { NextRequest, NextResponse } from "next/server"
import { safeFetchWithAuth } from "@/lib/api-utils"

/** Manual urlscan runs can exceed default gateway timeouts. */
export const maxDuration = 300

const RUN_ENDPOINT_TIMEOUT_MS = 300_000

type RouteParams = {
  id: string
  path?: string[]
}

function buildEndpoint(params: RouteParams): string {
  const suffix = params.path?.length ? `/${params.path.join("/")}` : ""
  return `/organizations/${encodeURIComponent(params.id)}/domain-discovery${suffix}`
}

async function parseBody(request: NextRequest): Promise<string | undefined> {
  const text = await request.text()
  return text.trim() ? text : undefined
}

async function proxyDomainDiscoveryRequest(
  request: NextRequest,
  params: Promise<RouteParams> | RouteParams,
  method: "GET" | "POST" | "PATCH" | "DELETE",
) {
  const resolvedParams = params instanceof Promise ? await params : params
  const endpoint = buildEndpoint(resolvedParams)

  let queryString = ""
  try {
    const { searchParams } = new URL(request.url)
    queryString = searchParams.toString()
  } catch {
    queryString = ""
  }
  const fullEndpoint = queryString ? `${endpoint}?${queryString}` : endpoint

  try {
    const fetchOptions: RequestInit = {
      method,
      headers: {
        accept: "application/json",
      },
    }

    if (method === "POST" || method === "PATCH") {
      const body = await parseBody(request)
      if (body) {
        fetchOptions.body = body
      }
    }

    const isRunEndpoint = resolvedParams.path?.includes("run") ?? false

    const { data, status } = await safeFetchWithAuth(
      request,
      fullEndpoint,
      fetchOptions,
      true,
      undefined,
      isRunEndpoint ? RUN_ENDPOINT_TIMEOUT_MS : undefined,
    )
    return NextResponse.json(data, { status })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error"
    const stack = error instanceof Error ? error.stack : undefined
    console.error(`Organization domain-discovery ${method} route error:`, {
      message,
      stack,
      endpoint: fullEndpoint,
    })

    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<RouteParams> | RouteParams },
) {
  return proxyDomainDiscoveryRequest(request, params, "GET")
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<RouteParams> | RouteParams },
) {
  return proxyDomainDiscoveryRequest(request, params, "POST")
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<RouteParams> | RouteParams },
) {
  return proxyDomainDiscoveryRequest(request, params, "PATCH")
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<RouteParams> | RouteParams },
) {
  return proxyDomainDiscoveryRequest(request, params, "DELETE")
}
