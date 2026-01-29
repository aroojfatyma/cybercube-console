import { NextRequest, NextResponse } from "next/server"
import { getAuthTokenFromRequest } from "@/lib/auth-utils"

/**
 * Proxies a GET request to an attachment/screenshot URL so the client can
 * download the file without CORS issues. Requires ?url= to be a valid URL.
 */
export async function GET(request: NextRequest) {
  if (!getAuthTokenFromRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const url = request.nextUrl.searchParams.get("url")
  if (!url || (!url.startsWith("http://") && !url.startsWith("https://"))) {
    return NextResponse.json({ error: "Valid url query parameter required" }, { status: 400 })
  }

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { "User-Agent": "CyberCube-Console/1.0" },
      cache: "no-store",
    })
    if (!res.ok) {
      return NextResponse.json(
        { error: `Upstream returned ${res.status}` },
        { status: res.status }
      )
    }
    const contentType = res.headers.get("content-type") || "application/octet-stream"
    const contentDisposition = res.headers.get("content-disposition")
    const body = await res.arrayBuffer()
    const headers = new Headers()
    headers.set("Content-Type", contentType)
    if (contentDisposition) headers.set("Content-Disposition", contentDisposition)
    return new NextResponse(body, { status: 200, headers })
  } catch (e) {
    console.error("Attachment proxy fetch error:", e)
    return NextResponse.json(
      { error: "Failed to fetch attachment" },
      { status: 502 }
    )
  }
}
