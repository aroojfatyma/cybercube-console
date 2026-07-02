export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { requireInternalPermission } from "@/lib/server/internal-rbac-check"
import { convertIocsToStixObjects } from "@/lib/cubeintel/ioc-stix-conversion"

type ConvertIocsRequestBody = {
  limit?: number
  dryRun?: boolean
  unconvertedOnly?: boolean
}

async function isAuthorized(request: NextRequest): Promise<NextResponse | null> {
  const secret = process.env.CUBEINTEL_INTERNAL_NOTIFICATION_SECRET
  const providedSecret = request.headers.get("x-cubeintel-internal-secret")

  if (secret && providedSecret === secret) {
    return null
  }

  return requireInternalPermission(request, ["configure_integrations"])
}

export async function POST(request: NextRequest) {
  const authResponse = await isAuthorized(request)
  if (authResponse) {
    return authResponse
  }

  let body: ConvertIocsRequestBody = {}
  try {
    const text = await request.text()
    body = text.trim() ? (JSON.parse(text) as ConvertIocsRequestBody) : {}
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const limit =
    typeof body.limit === "number" && Number.isFinite(body.limit)
      ? Math.max(1, Math.min(Math.trunc(body.limit), 1000))
      : 25

  try {
    const result = await convertIocsToStixObjects({
      limit,
      dryRun: body.dryRun !== false,
      unconvertedOnly: body.unconvertedOnly !== false,
    })

    return NextResponse.json({
      ok: true,
      ...result,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error("[convert-iocs-to-stix]", message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
