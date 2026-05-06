import crypto from "crypto"
import pool from "@/lib/db/connection"

type StixIndicatorRow = {
  object_id: string
  stix_id: string
  external_id: string | null
  object_json: Record<string, unknown>
}

type BuildIocStixBundlesOptions = {
  limit?: number
  dryRun?: boolean
  unbundledOnly?: boolean
}

type BundleSample = {
  externalId: string | null
  objectId: string
  stixId: string
  stixBundleId: string
  objectCount: number
}

type BundleUpsert = {
  stix_bundle_id: string
  external_id: string | null
  bundle_json: Record<string, unknown>
  object_id: string
}

export type BuildIocStixBundlesResult = {
  dryRun: boolean
  limit: number
  unbundledOnly: boolean
  sampled: number
  bundled: number
  insertedOrUpdated: number
  failed: number
  skippedExisting: number
  bundleSamples: BundleSample[]
  failures: Array<{
    objectId: string
    stixId: string
    externalId: string | null
    error: string
  }>
}

function deterministicUuid(input: string): string {
  const bytes = crypto.createHash("sha256").update(input).digest().subarray(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x50
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = bytes.toString("hex")
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function buildBundle(row: StixIndicatorRow): BundleUpsert {
  const bundleSourceId = row.external_id || row.stix_id
  const stixBundleId = `bundle--${deterministicUuid(`falconfeeds:ioc-bundle:${bundleSourceId}`)}`

  return {
    stix_bundle_id: stixBundleId,
    external_id: row.external_id,
    object_id: row.object_id,
    bundle_json: {
      type: "bundle",
      id: stixBundleId,
      objects: [row.object_json],
    },
  }
}

export async function buildIocStixBundles(options: BuildIocStixBundlesOptions = {}): Promise<BuildIocStixBundlesResult> {
  const limit = Math.max(1, Math.min(Math.trunc(options.limit ?? 25), 1000))
  const dryRun = options.dryRun !== false
  const unbundledOnly = options.unbundledOnly !== false

  const existingResult = unbundledOnly
    ? await pool.query<{ count: string }>(
        `
          SELECT COUNT(*) AS count
          FROM cti_stix_objects o
          WHERE o.type = 'indicator'
            AND EXISTS (
              SELECT 1
              FROM cti_stix_bundle_objects bo
              WHERE bo.object_id = o.id
            )
        `,
      )
    : null

  const result = await pool.query<StixIndicatorRow>(
    `
      SELECT o.id AS object_id, o.stix_id, o.external_id, o.object_json
      FROM cti_stix_objects o
      WHERE o.type = 'indicator'
        AND (
          $2::boolean = FALSE
          OR NOT EXISTS (
            SELECT 1
            FROM cti_stix_bundle_objects bo
            WHERE bo.object_id = o.id
          )
        )
      ORDER BY o.created_at ASC
      LIMIT $1
    `,
    [limit, unbundledOnly],
  )

  const bundleSamples: BundleSample[] = []
  const failures: BuildIocStixBundlesResult["failures"] = []
  const upserts: BundleUpsert[] = []

  for (const row of result.rows) {
    try {
      const bundle = buildBundle(row)
      upserts.push(bundle)
      bundleSamples.push({
        externalId: row.external_id,
        objectId: row.object_id,
        stixId: row.stix_id,
        stixBundleId: bundle.stix_bundle_id,
        objectCount: 1,
      })
    } catch (error) {
      failures.push({
        objectId: row.object_id,
        stixId: row.stix_id,
        externalId: row.external_id,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  let insertedOrUpdated = 0

  if (!dryRun && upserts.length > 0) {
    await pool.query(
      `
        WITH input AS (
          SELECT *
          FROM jsonb_to_recordset($1::jsonb) AS x(
            stix_bundle_id text,
            external_id text,
            bundle_json jsonb,
            object_id uuid
          )
        ),
        upserted AS (
          INSERT INTO cti_stix_bundles (stix_bundle_id, source, external_id, bundle_json, updated_at)
          SELECT stix_bundle_id, 'falconfeeds', external_id, bundle_json, NOW()
          FROM input
          ON CONFLICT (stix_bundle_id)
          DO UPDATE SET
            source = EXCLUDED.source,
            external_id = EXCLUDED.external_id,
            bundle_json = EXCLUDED.bundle_json,
            updated_at = NOW()
          RETURNING id, stix_bundle_id
        )
        INSERT INTO cti_stix_bundle_objects (bundle_id, object_id)
        SELECT u.id, i.object_id
        FROM upserted u
        JOIN input i ON i.stix_bundle_id = u.stix_bundle_id
        ON CONFLICT (bundle_id, object_id) DO NOTHING
      `,
      [JSON.stringify(upserts)],
    )
    insertedOrUpdated = upserts.length
  }

  return {
    dryRun,
    limit,
    unbundledOnly,
    sampled: result.rows.length,
    bundled: bundleSamples.length,
    insertedOrUpdated,
    failed: failures.length,
    skippedExisting: existingResult ? Number(existingResult.rows[0]?.count || 0) : 0,
    bundleSamples: bundleSamples.slice(0, 10),
    failures: failures.slice(0, 25),
  }
}
