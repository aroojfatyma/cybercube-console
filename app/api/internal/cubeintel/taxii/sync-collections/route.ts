export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { requireInternalPermission } from "@/lib/server/internal-rbac-check"
import { syncDefaultTaxiiCollections } from "@/lib/cubeintel/taxii-collections"

type SyncCollectionsRequestBody = {
  dryRun?: boolean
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

  let body: SyncCollectionsRequestBody = {}
  try {
    const text = await request.text()
    body = text.trim() ? (JSON.parse(text) as SyncCollectionsRequestBody) : {}
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  try {
    const result = await syncDefaultTaxiiCollections({
      dryRun: body.dryRun !== false,
    })

    return NextResponse.json({
      ok: true,
      ...result,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error("[sync-taxii-collections]", message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
