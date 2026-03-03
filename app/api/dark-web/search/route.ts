import { NextRequest, NextResponse } from "next/server"
import { isAuthenticated } from "@/lib/auth-utils"

const LEAKRADAR_BASE = "https://api.leakradar.io"

export async function POST(request: NextRequest) {
  if (!isAuthenticated(request)) {
    return NextResponse.json(
      { error: "Unauthorized. Please authenticate first." },
      { status: 401 }
    )
  }

  const apiKey = process.env.LEAKRADAR_API_KEY
  if (!apiKey) {
    return NextResponse.json(
      { error: "Dark web search is not configured." },
      { status: 503 }
    )
  }

  let body: { query?: string; page?: number; page_size?: number }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400 }
    )
  }

  const query = typeof body.query === "string" ? body.query.trim() : ""
  if (!query) {
    return NextResponse.json(
      { error: "query is required." },
      { status: 400 }
    )
  }

  const page = Math.max(1, Number(body.page) || 1)
  const page_size = Math.min(100, Math.max(1, Number(body.page_size) || 20))

  const url = new URL(`${LEAKRADAR_BASE}/search/dark-web`)
  url.searchParams.set("page", String(page))
  url.searchParams.set("page_size", String(page_size))

  try {
    const res = await fetch(url.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ query }),
    })

    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      const raw = data.detail ?? data.message ?? "Dark web search failed."
      const errorMessage =
        typeof raw === "string"
          ? raw
          : Array.isArray(raw)
            ? raw.map((o: any) => (o && typeof o.msg === "string" ? o.msg : String(o))).join(". ")
            : typeof raw === "object" && raw !== null && typeof (raw as any).msg === "string"
              ? (raw as any).msg
              : "Dark web search failed."
      return NextResponse.json(
        { error: errorMessage },
        { status: res.status }
      )
    }
    return NextResponse.json(data)
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Dark web search request failed." },
      { status: 502 }
    )
  }
}
