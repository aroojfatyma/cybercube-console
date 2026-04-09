export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import pool from "@/lib/db/connection"
import { isAuthenticated } from "@/lib/auth-utils"

type DbClaim = Record<string, unknown>

function parseStringArray(value: unknown): string[] {
  if (!value) return []
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : []
  } catch {
    return []
  }
}

function stringifyArrayOrScalar(value: unknown): string | undefined {
  if (value == null) return undefined
  if (Array.isArray(value)) {
    const normalized = value.map((item) => String(item).trim()).filter(Boolean)
    return normalized.length ? normalized.join(", ") : undefined
  }
  const normalized = String(value).trim()
  return normalized || undefined
}

function transformClaim(dbClaim: DbClaim) {
  const publishedDate =
    dbClaim.published_date != null
      ? new Date(String(dbClaim.published_date)).toISOString()
      : new Date().toISOString()

  return {
    id: String(dbClaim.id ?? ""),
    title: String(dbClaim.title ?? ""),
    category: String(dbClaim.category ?? ""),
    threatActor:
      dbClaim.threat_actor_name != null && String(dbClaim.threat_actor_name).trim()
        ? String(dbClaim.threat_actor_name)
        : dbClaim.threat_actor != null && String(dbClaim.threat_actor).trim()
          ? String(dbClaim.threat_actor)
          : "Unknown",
    content: String(dbClaim.content ?? ""),
    publishedDate,
    victimRegion: stringifyArrayOrScalar(dbClaim.victim_region),
    victimIndustry: dbClaim.victim_industry ? String(dbClaim.victim_industry) : undefined,
    victimName: dbClaim.victim_name ? String(dbClaim.victim_name) : undefined,
    victimDomain: dbClaim.victim_domain ? String(dbClaim.victim_domain) : undefined,
    country: stringifyArrayOrScalar(dbClaim.country),
    subregion: stringifyArrayOrScalar(dbClaim.subregion),
    imageUuids: parseStringArray(dbClaim.image_uuids),
    tags: parseStringArray(dbClaim.tags),
    source: dbClaim.source ? String(dbClaim.source) : "unknown",
    claimUrl: dbClaim.claim_url ? String(dbClaim.claim_url) : undefined,
    isManual: Boolean(dbClaim.is_manual),
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAuthenticated(request)) {
    return NextResponse.json(
      { error: "Unauthorized. Please authenticate first." },
      { status: 401 }
    )
  }

  try {
    const { id } = await params
    if (!id) {
      return NextResponse.json({ error: "Claim ID is required" }, { status: 400 })
    }

    const result = await pool.query(
      `SELECT
         c.*,
         COALESCE(
           c.threat_actor,
           (
             SELECT ta.name
             FROM tip_claim_threat_actors cta
             JOIN tip_threat_actors ta ON cta.threat_actor_id = ta.id
             WHERE cta.claim_id = c.id
             LIMIT 1
           )
         ) AS threat_actor_name
       FROM tip_claims c
       WHERE c.id::text = $1 AND c.is_active = TRUE`,
      [id],
    )

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Claim not found" }, { status: 404 })
    }

    return NextResponse.json({
      data: transformClaim(result.rows[0] as DbClaim),
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch claim details"
    console.error("[Threat Claim Detail] Error:", message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
