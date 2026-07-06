import { NextRequest, NextResponse } from "next/server"

import { getApiUrl } from "@/lib/api-config"
import { getAuthTokenFromRequest } from "@/lib/auth-utils"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> | { path: string[] } }
) {
  try {
    const token = getAuthTokenFromRequest(request)
    if (!token) {
      return NextResponse.json({ error: "Authorization required" }, { status: 401 })
    }

    const resolvedParams = params instanceof Promise ? await params : params
    const backendPath = `/${resolvedParams.path.join("/")}`
    const { searchParams } = new URL(request.url)
    const query = searchParams.toString()
    const backendUrl = getApiUrl(query ? `${backendPath}?${query}` : backendPath)

    const backendResponse = await fetch(backendUrl, {
      method: "GET",
      headers: {
        Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    })

    const headers = new Headers()
    const contentType = backendResponse.headers.get("Content-Type")
    const contentDisposition = backendResponse.headers.get("Content-Disposition")
    const contentLength = backendResponse.headers.get("Content-Length")

    if (contentType) headers.set("Content-Type", contentType)
    if (contentDisposition) headers.set("Content-Disposition", contentDisposition)
    if (contentLength) headers.set("Content-Length", contentLength)
    headers.set("Cache-Control", "no-store")

    return new NextResponse(backendResponse.body, {
      status: backendResponse.status,
      headers,
    })
  } catch (error) {
    console.error("[export/backend]", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Export download failed" },
      { status: 500 }
    )
  }
}
