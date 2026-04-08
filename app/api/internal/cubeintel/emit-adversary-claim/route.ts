/**
 * Service-to-service: load an active adversary claim and dispatch NEW_ADVERSARY_CLAIM_MATCH via drp-be.
 * Protect with CUBEINTEL_INTERNAL_NOTIFICATION_SECRET (header x-cubeintel-internal-secret).
 * Call this when the claim ingestion pipeline inserts/updates a claim (or from a trusted job).
 */
export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import pool from "@/lib/db/connection"
import { buildAdversaryClaimNotificationEmit } from "@/lib/cubeintel-notification-build"
import { emitDrpNotificationEvent } from "@/lib/drp-notification-emit"

async function fetchClaimRow(claimId: string) {
  const result = await pool.query(
    `SELECT
      c.*,
      COALESCE(
        c.threat_actor,
        (SELECT ta.name
         FROM tip_claim_threat_actors cta
         JOIN tip_threat_actors ta ON cta.threat_actor_id = ta.id
         WHERE cta.claim_id = c.id
         LIMIT 1)
      ) as threat_actor_name
     FROM tip_claims c
     WHERE c.id::text = $1 AND c.is_active = TRUE`,
    [claimId],
  )
  return result.rows[0] ?? null
}

function rowToEmitFields(dbClaim: Record<string, unknown>) {
  let tags: string[] = []
  if (dbClaim.tags) {
    try {
      tags =
        typeof dbClaim.tags === "string"
          ? JSON.parse(dbClaim.tags as string)
          : (dbClaim.tags as string[])
      if (!Array.isArray(tags)) tags = []
    } catch {
      tags = []
    }
  }

  const country = dbClaim.country
    ? Array.isArray(dbClaim.country)
      ? (dbClaim.country as string[]).join(", ")
      : String(dbClaim.country)
    : undefined
  const victimRegion = dbClaim.victim_region
    ? Array.isArray(dbClaim.victim_region)
      ? (dbClaim.victim_region as string[]).join(", ")
      : String(dbClaim.victim_region)
    : undefined
  const subregion = dbClaim.subregion
    ? Array.isArray(dbClaim.subregion)
      ? (dbClaim.subregion as string[]).join(", ")
      : String(dbClaim.subregion)
    : undefined

  const id = String(dbClaim.id ?? "")
  return buildAdversaryClaimNotificationEmit({
    id,
    title: String(dbClaim.title ?? ""),
    category: dbClaim.category ? String(dbClaim.category) : undefined,
    threatActor: dbClaim.threat_actor_name
      ? String(dbClaim.threat_actor_name)
      : dbClaim.threat_actor
        ? String(dbClaim.threat_actor)
        : undefined,
    content: dbClaim.content ? String(dbClaim.content) : undefined,
    victimRegion,
    victimIndustry: dbClaim.victim_industry ? String(dbClaim.victim_industry) : undefined,
    victimName: dbClaim.victim_name ? String(dbClaim.victim_name) : undefined,
    victimDomain: dbClaim.victim_domain ? String(dbClaim.victim_domain) : undefined,
    country,
    subregion,
    tags,
    source: dbClaim.source ? String(dbClaim.source) : undefined,
    claimUrl: dbClaim.claim_url ? String(dbClaim.claim_url) : undefined,
  })
}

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

  const row = await fetchClaimRow(claimId)
  if (!row) {
    return NextResponse.json({ error: "Claim not found" }, { status: 404 })
  }

  try {
    await emitDrpNotificationEvent(rowToEmitFields(row))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error("[emit-adversary-claim]", message)
    return NextResponse.json({ error: message }, { status: 502 })
  }

  return NextResponse.json({ ok: true, claimId })
}
