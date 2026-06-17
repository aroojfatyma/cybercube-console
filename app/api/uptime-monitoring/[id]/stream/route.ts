import { NextRequest } from "next/server"
import { getApiUrl } from "@/lib/api-config"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } },
) {
  const resolvedParams = params instanceof Promise ? await params : params
  const authHeader = request.headers.get("authorization")

  if (!authHeader) {
    return new Response(JSON.stringify({ message: "Authorization header is required" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    })
  }

  const upstream = await fetch(getApiUrl(`/uptime-monitoring/${resolvedParams.id}/stream`), {
    method: "GET",
    headers: {
      Authorization: authHeader,
      Accept: "text/event-stream",
    },
    cache: "no-store",
  })

  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text().catch(() => "")
    return new Response(text || upstream.statusText, {
      status: upstream.status,
      headers: { "Content-Type": upstream.headers.get("content-type") || "text/plain" },
    })
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("content-type") || "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  })
}
