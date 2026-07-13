import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"

export const dynamic = "force-dynamic"

const backendBaseUrl = API_CONFIG.baseURL.replace(/\/$/, "")

function forwardHeaders(request: NextRequest): HeadersInit {
  const headers: Record<string, string> = {}
  const authorization = request.headers.get("authorization")
  if (authorization) headers.authorization = authorization
  headers.accept = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  return headers
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> },
) {
  const { jobId } = await params
  const target = `${backendBaseUrl}/customized-reports/jobs/${encodeURIComponent(jobId)}/download`

  let response: Response
  try {
    response = await fetch(target, {
      method: "GET",
      headers: forwardHeaders(request),
      cache: "no-store",
    })
  } catch (error) {
    console.error("[customized-reports download] upstream fetch failed:", target, error)
    return NextResponse.json(
      { error: "Bad gateway: could not download report" },
      { status: 502 },
    )
  }

  const headers = new Headers()
  for (const name of ["content-type", "content-disposition", "content-length", "cache-control"]) {
    const value = response.headers.get(name)
    if (value) headers.set(name, value)
  }

  return new NextResponse(await response.arrayBuffer(), {
    status: response.status,
    headers,
  })
}
