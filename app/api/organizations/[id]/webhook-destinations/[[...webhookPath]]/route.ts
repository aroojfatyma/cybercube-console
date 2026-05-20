import { NextRequest, NextResponse } from "next/server"
import { safeFetchWithAuth } from "@/lib/api-utils"

type RouteParams = {
  id: string
  webhookPath?: string[]
}

function buildEndpoint(params: RouteParams): string {
  const suffix = params.webhookPath?.length ? `/${params.webhookPath.join("/")}` : ""
  return `/organizations/${encodeURIComponent(params.id)}/webhook-destinations${suffix}`
}

async function parseBody(request: NextRequest): Promise<string | undefined> {
  const text = await request.text()
  return text.trim() ? text : undefined
}

async function proxyWebhookRequest(
  request: NextRequest,
  params: Promise<RouteParams> | RouteParams,
  method: "GET" | "POST" | "PATCH" | "DELETE",
) {
  const resolvedParams = params instanceof Promise ? await params : params
  const endpoint = buildEndpoint(resolvedParams)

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

    const { data, status } = await safeFetchWithAuth(request, endpoint, fetchOptions)
    return NextResponse.json(data, { status })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error"
    const stack = error instanceof Error ? error.stack : undefined
    console.error(`Organization webhook ${method} route error:`, {
      message,
      stack,
      endpoint,
    })

    return NextResponse.json(
      { error: message },
      { status: 500 },
    )
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<RouteParams> | RouteParams },
) {
  return proxyWebhookRequest(request, params, "GET")
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<RouteParams> | RouteParams },
) {
  return proxyWebhookRequest(request, params, "POST")
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<RouteParams> | RouteParams },
) {
  return proxyWebhookRequest(request, params, "PATCH")
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<RouteParams> | RouteParams },
) {
  return proxyWebhookRequest(request, params, "DELETE")
}
