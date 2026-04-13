/**
 * Service-to-service: load an active adversary claim and dispatch NEW_ADVERSARY_CLAIM_MATCH via drp-be.
 * Protect with CUBEINTEL_INTERNAL_NOTIFICATION_SECRET (header x-cubeintel-internal-secret).
 * Call this when the claim ingestion pipeline inserts/updates a claim (or from a trusted job).
 */
export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { emitAdversaryClaimNotificationById } from "@/lib/cubeintel-claim-notification-sync"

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

  let body: { claimId?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const claimId = body.claimId?.trim()
  if (!claimId) {
    return NextResponse.json({ error: "claimId is required" }, { status: 400 })
  }

  try {
    await emitAdversaryClaimNotificationById(claimId)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error("[emit-adversary-claim]", message)
    return NextResponse.json(
      { error: message },
      {
        status:
          message === "Claim not found"
            ? 404
            : message === "NOTIFICATION_EVENT_EMIT_TOKEN is not configured"
              ? 503
              : 502,
      },
    )
  }

  return NextResponse.json({ ok: true, claimId })
}
