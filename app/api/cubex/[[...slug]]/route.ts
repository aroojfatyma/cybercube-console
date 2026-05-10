/**
 * Proxy all /api/cubex/* traffic to drp-be /cubex/* (CubeX API moved out of Next.js).
 * Public paths and browser behavior stay the same: clients still call `/api/cubex/...` on the console origin.
 * Configure drp-be with NEXT_PUBLIC_API_URL / DRP_BE_URL (see lib/api-config.ts).
 */

import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"

/** Do not cache proxied API or PDF responses. */
export const dynamic = "force-dynamic"

const drpBase = API_CONFIG.baseURL.replace(/\/$/, "")

function forwardHeaders(req: NextRequest): HeadersInit {
  const h: Record<string, string> = {}
  const auth = req.headers.get("authorization")
  if (auth) h["authorization"] = auth
  const ct = req.headers.get("content-type")
  if (ct) h["content-type"] = ct
  const accept = req.headers.get("accept")
  if (accept) h["accept"] = accept
  for (const name of ["x-request-id", "x-correlation-id", "x-cubex-console-pdf-secret"] as const) {
    const v = req.headers.get(name)
    if (v) h[name] = v
  }
  return h
}

async function proxy(
  req: NextRequest,
  slug: string[] | undefined,
  method: string
): Promise<NextResponse> {
  const parts = Array.isArray(slug) ? slug : []
  if (parts.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }
  const path = parts.map((p) => encodeURIComponent(p)).join("/")
  const target = `${drpBase}/cubex/${path}${req.nextUrl.search}`

  const hasBody = !["GET", "HEAD"].includes(method)
  const body = hasBody ? await req.arrayBuffer() : undefined

  let res: Response
  try {
    res = await fetch(target, {
      method,
      headers: forwardHeaders(req),
      body: hasBody && body && body.byteLength > 0 ? body : undefined,
    })
  } catch (err) {
    console.error("[api/cubex proxy] upstream fetch failed:", target, err)
    return NextResponse.json(
      { error: "Bad gateway: could not reach API service" },
      { status: 502 }
    )
  }

  const out = new Headers()
  const pass = [
    "content-type",
    "content-disposition",
    "content-length",
    "cache-control",
    "etag",
  ]
  for (const name of pass) {
    const v = res.headers.get(name)
    if (v) out.set(name, v)
  }

  return new NextResponse(await res.arrayBuffer(), {
    status: res.status,
    headers: out,
  })
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ slug?: string[] }> }
) {
  const { slug } = await ctx.params
  return proxy(req, slug, "GET")
}

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ slug?: string[] }> }
) {
  const { slug } = await ctx.params
  return proxy(req, slug, "POST")
}

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ slug?: string[] }> }
) {
  const { slug } = await ctx.params
  return proxy(req, slug, "PATCH")
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ slug?: string[] }> }
) {
  const { slug } = await ctx.params
  return proxy(req, slug, "DELETE")
}
