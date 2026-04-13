import pool from "@/lib/db/connection"
import { buildAdversaryClaimNotificationEmit } from "@/lib/cubeintel-notification-build"
import { emitDrpNotificationEvent } from "@/lib/drp-notification-emit"

export const CUBEINTEL_ADVERSARY_CLAIM_SYNC_JOB = "cubeintel-adversary-claim-notifications"

const DEFAULT_SYNC_BATCH_SIZE = 50

type ClaimNotificationRow = Record<string, unknown> & {
  notification_claim_id?: string
  notification_ingested_at?: Date | string
}

export interface ClaimNotificationCheckpoint {
  lastProcessedIngestedAt: string
  lastProcessedClaimId: string
}

export interface AdversaryClaimSyncResult {
  mode: "warmup" | "sync"
  processed: number
  emitted: number
  emittedClaimIds: string[]
  lastProcessedIngestedAt: string | null
  lastProcessedClaimId: string | null
  hasMore: boolean
}

function ensureEmitConfigured(): void {
  if (!process.env.NOTIFICATION_EVENT_EMIT_TOKEN) {
    throw new Error("NOTIFICATION_EVENT_EMIT_TOKEN is not configured")
  }
}

function parseTags(value: unknown): string[] {
  if (!value) return []
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value
    return Array.isArray(parsed) ? parsed.map((tag) => String(tag)) : []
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

function toCheckpoint(row: ClaimNotificationRow): ClaimNotificationCheckpoint {
  const ingestedAtRaw = row.notification_ingested_at
  const ingestedAt =
    ingestedAtRaw instanceof Date
      ? ingestedAtRaw.toISOString()
      : typeof ingestedAtRaw === "string"
        ? new Date(ingestedAtRaw).toISOString()
        : null
  const claimId = String(row.notification_claim_id ?? row.id ?? "").trim()

  if (!ingestedAt || !claimId) {
    throw new Error("Claim row is missing checkpoint fields")
  }

  return {
    lastProcessedIngestedAt: ingestedAt,
    lastProcessedClaimId: claimId,
  }
}

function rowToEmitBody(dbClaim: ClaimNotificationRow) {
  const threatActor =
    dbClaim.threat_actor_name != null && String(dbClaim.threat_actor_name).trim()
      ? String(dbClaim.threat_actor_name)
      : dbClaim.threat_actor != null && String(dbClaim.threat_actor).trim()
        ? String(dbClaim.threat_actor)
        : undefined

  return buildAdversaryClaimNotificationEmit({
    id: String(dbClaim.notification_claim_id ?? dbClaim.id ?? ""),
    title: String(dbClaim.title ?? ""),
    category: dbClaim.category ? String(dbClaim.category) : undefined,
    threatActor,
    content: dbClaim.content ? String(dbClaim.content) : undefined,
    victimRegion: stringifyArrayOrScalar(dbClaim.victim_region),
    victimIndustry: dbClaim.victim_industry ? String(dbClaim.victim_industry) : undefined,
    victimName: dbClaim.victim_name ? String(dbClaim.victim_name) : undefined,
    victimDomain: dbClaim.victim_domain ? String(dbClaim.victim_domain) : undefined,
    country: stringifyArrayOrScalar(dbClaim.country),
    subregion: stringifyArrayOrScalar(dbClaim.subregion),
    tags: parseTags(dbClaim.tags),
    source: dbClaim.source ? String(dbClaim.source) : undefined,
    claimUrl: dbClaim.claim_url ? String(dbClaim.claim_url) : undefined,
  })
}

async function ensureSyncStateTable(): Promise<void> {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS cubeintel_notification_sync_state (
      job_name TEXT PRIMARY KEY,
      last_processed_ingested_at TIMESTAMPTZ,
      last_processed_claim_id TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
  )
}

async function getCheckpoint(jobName = CUBEINTEL_ADVERSARY_CLAIM_SYNC_JOB): Promise<ClaimNotificationCheckpoint | null> {
  const result = await pool.query(
    `SELECT last_processed_ingested_at, last_processed_claim_id
     FROM cubeintel_notification_sync_state
     WHERE job_name = $1`,
    [jobName],
  )

  const row = result.rows[0]
  if (!row?.last_processed_ingested_at || !row?.last_processed_claim_id) {
    return null
  }

  return {
    lastProcessedIngestedAt: new Date(row.last_processed_ingested_at).toISOString(),
    lastProcessedClaimId: String(row.last_processed_claim_id),
  }
}

async function saveCheckpoint(
  checkpoint: ClaimNotificationCheckpoint,
  jobName = CUBEINTEL_ADVERSARY_CLAIM_SYNC_JOB,
): Promise<void> {
  await pool.query(
    `INSERT INTO cubeintel_notification_sync_state (
       job_name,
       last_processed_ingested_at,
       last_processed_claim_id,
       updated_at
     )
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (job_name)
     DO UPDATE SET
       last_processed_ingested_at = EXCLUDED.last_processed_ingested_at,
       last_processed_claim_id = EXCLUDED.last_processed_claim_id,
       updated_at = NOW()`,
    [jobName, checkpoint.lastProcessedIngestedAt, checkpoint.lastProcessedClaimId],
  )
}

async function fetchClaimRowById(claimId: string): Promise<ClaimNotificationRow | null> {
  const result = await pool.query(
    `SELECT
       c.*,
       c.id::text AS notification_claim_id,
       c.ingested_at AS notification_ingested_at,
       COALESCE(
         c.threat_actor,
         (SELECT ta.name
          FROM tip_claim_threat_actors cta
          JOIN tip_threat_actors ta ON cta.threat_actor_id = ta.id
          WHERE cta.claim_id = c.id
          LIMIT 1)
       ) AS threat_actor_name
     FROM tip_claims c
     WHERE c.id::text = $1 AND c.is_active = TRUE`,
    [claimId],
  )

  return (result.rows[0] as ClaimNotificationRow | undefined) ?? null
}

async function fetchLatestClaimForWarmup(): Promise<ClaimNotificationRow | null> {
  const result = await pool.query(
    `SELECT
       c.id::text AS notification_claim_id,
       c.ingested_at AS notification_ingested_at
     FROM tip_claims c
     WHERE c.is_active = TRUE AND c.ingested_at IS NOT NULL
     ORDER BY c.ingested_at DESC, c.id::text DESC
     LIMIT 1`,
  )

  return (result.rows[0] as ClaimNotificationRow | undefined) ?? null
}

async function fetchClaimsAfterCheckpoint(
  checkpoint: ClaimNotificationCheckpoint,
  limit: number,
): Promise<ClaimNotificationRow[]> {
  const result = await pool.query(
    `SELECT
       c.*,
       c.id::text AS notification_claim_id,
       c.ingested_at AS notification_ingested_at,
       COALESCE(
         c.threat_actor,
         (SELECT ta.name
          FROM tip_claim_threat_actors cta
          JOIN tip_threat_actors ta ON cta.threat_actor_id = ta.id
          WHERE cta.claim_id = c.id
          LIMIT 1)
       ) AS threat_actor_name
     FROM tip_claims c
     WHERE c.is_active = TRUE
       AND c.ingested_at IS NOT NULL
       AND (
         c.ingested_at > $1
         OR (c.ingested_at = $1 AND c.id::text > $2)
       )
     ORDER BY c.ingested_at ASC, c.id::text ASC
     LIMIT $3`,
    [checkpoint.lastProcessedIngestedAt, checkpoint.lastProcessedClaimId, limit],
  )

  return result.rows as ClaimNotificationRow[]
}

export async function emitAdversaryClaimNotificationById(claimId: string): Promise<void> {
  ensureEmitConfigured()

  const row = await fetchClaimRowById(claimId)
  if (!row) {
    throw new Error("Claim not found")
  }

  await emitDrpNotificationEvent(rowToEmitBody(row))
}

export async function syncNewAdversaryClaimNotifications(options?: {
  limit?: number
  jobName?: string
}): Promise<AdversaryClaimSyncResult> {
  ensureEmitConfigured()
  await ensureSyncStateTable()

  const jobName = options?.jobName || CUBEINTEL_ADVERSARY_CLAIM_SYNC_JOB
  const limit = Math.max(1, Math.min(options?.limit ?? DEFAULT_SYNC_BATCH_SIZE, 200))
  const checkpoint = await getCheckpoint(jobName)

  if (!checkpoint) {
    const latestClaim = await fetchLatestClaimForWarmup()
    if (!latestClaim) {
      return {
        mode: "warmup",
        processed: 0,
        emitted: 0,
        emittedClaimIds: [],
        lastProcessedIngestedAt: null,
        lastProcessedClaimId: null,
        hasMore: false,
      }
    }

    const latestCheckpoint = toCheckpoint(latestClaim)
    await saveCheckpoint(latestCheckpoint, jobName)

    return {
      mode: "warmup",
      processed: 0,
      emitted: 0,
      emittedClaimIds: [],
      lastProcessedIngestedAt: latestCheckpoint.lastProcessedIngestedAt,
      lastProcessedClaimId: latestCheckpoint.lastProcessedClaimId,
      hasMore: false,
    }
  }

  const rows = await fetchClaimsAfterCheckpoint(checkpoint, limit)
  const emittedClaimIds: string[] = []
  let latestCheckpoint = checkpoint

  for (const row of rows) {
    await emitDrpNotificationEvent(rowToEmitBody(row))
    latestCheckpoint = toCheckpoint(row)
    await saveCheckpoint(latestCheckpoint, jobName)
    emittedClaimIds.push(latestCheckpoint.lastProcessedClaimId)
  }

  return {
    mode: "sync",
    processed: rows.length,
    emitted: emittedClaimIds.length,
    emittedClaimIds,
    lastProcessedIngestedAt: latestCheckpoint.lastProcessedIngestedAt,
    lastProcessedClaimId: latestCheckpoint.lastProcessedClaimId,
    hasMore: rows.length === limit,
  }
}
