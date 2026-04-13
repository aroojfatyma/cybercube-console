export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { syncNewAdversaryClaimNotifications } from "@/lib/cubeintel-claim-notification-sync"

export async function POST(request: NextRequest) {
  const secret = process.env.CUBEINTEL_INTERNAL_NOTIFICATION_SECRET
  if (!secret) {
    return NextResponse.json(
      { error: "CUBEINTEL_INTERNAL_NOTIFICATION_SECRET is not configured" },
      { status: 503 },
    )
  }

  if (request.headers.get("x-cubeintel-internal-secret") !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  let body: { limit?: number } = {}
  try {
    const text = await request.text()
    body = text.trim() ? (JSON.parse(text) as { limit?: number }) : {}
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const limit =
    typeof body.limit === "number" && Number.isFinite(body.limit)
      ? Math.max(1, Math.min(Math.trunc(body.limit), 200))
      : undefined

  try {
    const result = await syncNewAdversaryClaimNotifications({ limit })
    return NextResponse.json({
      ok: true,
      ...result,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error("[sync-adversary-claim-notifications]", message)
    return NextResponse.json(
      { error: message },
      { status: message === "NOTIFICATION_EVENT_EMIT_TOKEN is not configured" ? 503 : 502 },
    )
  }
}
