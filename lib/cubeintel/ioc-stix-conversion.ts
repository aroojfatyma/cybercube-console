import crypto from "crypto"
import pool from "@/lib/db/connection"

type IocRow = {
  uuid: string
  indicator: string
  type: string
  threat_type: string | null
  confidence: string | null
  tags: unknown
  created_at: number | string | Date | null
}

type ConvertIocsToStixOptions = {
  limit?: number
  dryRun?: boolean
  unconvertedOnly?: boolean
}

type ConvertedIoc = {
  externalId: string
  stixId: string
  iocType: string
  indicator: string
  pattern: string
  confidence?: number
}

type FailedIoc = {
  externalId: string
  iocType: string
  indicator: string
  error: string
}

type StixObjectUpsert = {
  stixId: string
  externalId: string
  objectJson: string
}

export type ConvertIocsToStixResult = {
  dryRun: boolean
  limit: number
  unconvertedOnly: boolean
  sampled: number
  converted: number
  insertedOrUpdated: number
  failed: number
  skippedExisting: number
  convertedSamples: ConvertedIoc[]
  failures: FailedIoc[]
}

const SUPPORTED_IOC_TYPES = new Set([
  "domain",
  "domain-name",
  "ip",
  "ipv4",
  "ipv4-addr",
  "ipv6",
  "ipv6-addr",
  "ip:port",
  "ip-port",
  "md5",
  "sha1",
  "sha256",
  "url",
])

function deterministicUuid(input: string): string {
  const bytes = crypto.createHash("sha256").update(input).digest().subarray(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x50
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = bytes.toString("hex")
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function escapeStixString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'")
}

function buildStixPattern(type: string, indicator: string): string {
  const normalizedType = String(type || "").toLowerCase().trim()
  const value = String(indicator || "").trim()
  const escaped = escapeStixString(value)

  if (!value) {
    throw new Error("Missing indicator value")
  }

  if (!SUPPORTED_IOC_TYPES.has(normalizedType)) {
    throw new Error(`Unsupported IOC type: ${type}`)
  }

  if (["ip", "ipv4", "ipv4-addr"].includes(normalizedType)) {
    return `[ipv4-addr:value = '${escaped}']`
  }
  if (["ipv6", "ipv6-addr"].includes(normalizedType)) {
    return `[ipv6-addr:value = '${escaped}']`
  }
  if (["domain", "domain-name"].includes(normalizedType)) {
    return `[domain-name:value = '${escaped}']`
  }
  if (normalizedType === "url") {
    return `[url:value = '${escaped}']`
  }
  if (normalizedType === "sha256") {
    return `[file:hashes.'SHA-256' = '${escaped}']`
  }
  if (normalizedType === "sha1") {
    return `[file:hashes.'SHA-1' = '${escaped}']`
  }
  if (normalizedType === "md5") {
    return `[file:hashes.MD5 = '${escaped}']`
  }

  const ipPortMatch = value.match(/^(.+):(\d+)$/)
  if (!ipPortMatch) {
    throw new Error("Invalid ip:port format")
  }

  const ip = escapeStixString(ipPortMatch[1])
  const port = Number(ipPortMatch[2])
  return `[network-traffic:dst_ref.value = '${ip}' AND network-traffic:dst_port = ${port}]`
}

function mapConfidence(value: string | null): number | undefined {
  switch (String(value || "").toLowerCase().trim()) {
    case "high":
      return 85
    case "elevated":
      return 70
    case "moderate":
      return 50
    case "limited":
      return 30
    default:
      return undefined
  }
}

function normalizeTags(value: unknown): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value.filter(Boolean).map(String)

  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value
    return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : []
  } catch {
    return []
  }
}

function toStixTimestamp(value: IocRow["created_at"]): string {
  let ms = 0

  if (typeof value === "number") {
    ms = value < 1000000000000 ? value * 1000 : value
  } else if (typeof value === "string" && /^\d+$/.test(value)) {
    const numericValue = Number(value)
    ms = numericValue < 1000000000000 ? numericValue * 1000 : numericValue
  } else if (value) {
    ms = new Date(value).getTime()
  }

  if (!ms || Number.isNaN(ms)) {
    return new Date().toISOString()
  }

  return new Date(ms).toISOString()
}

function convertIocRowToStixIndicator(row: IocRow) {
  const stixId = `indicator--${deterministicUuid(`falconfeeds:ioc:${row.uuid}`)}`
  const timestamp = toStixTimestamp(row.created_at)
  const labels = [...normalizeTags(row.tags), row.threat_type].filter(Boolean).map(String)
  const confidence = mapConfidence(row.confidence)
  const stixObject: Record<string, unknown> = {
    type: "indicator",
    spec_version: "2.1",
    id: stixId,
    created: timestamp,
    modified: timestamp,
    name: row.indicator,
    pattern: buildStixPattern(row.type, row.indicator),
    pattern_type: "stix",
    valid_from: timestamp,
    labels,
  }

  if (confidence !== undefined) {
    stixObject.confidence = confidence
  }

  return { stixId, stixObject, confidence }
}

export async function convertIocsToStixObjects(options: ConvertIocsToStixOptions = {}): Promise<ConvertIocsToStixResult> {
  const limit = Math.max(1, Math.min(Math.trunc(options.limit ?? 25), 1000))
  const dryRun = options.dryRun !== false
  const unconvertedOnly = options.unconvertedOnly !== false

  const existingResult = unconvertedOnly
    ? await pool.query<{ count: string }>(
        `
          SELECT COUNT(*) AS count
          FROM tip_iocs i
          WHERE i.is_active = TRUE
            AND EXISTS (
              SELECT 1
              FROM cti_stix_objects s
              WHERE s.external_id = i.uuid
                AND s.type = 'indicator'
            )
        `,
      )
    : null

  const result = await pool.query<IocRow>(
    `
      SELECT i.uuid, i.indicator, i.type, i.threat_type, i.confidence, i.tags, i.created_at
      FROM tip_iocs i
      WHERE i.is_active = TRUE
        AND (
          $2::boolean = FALSE
          OR NOT EXISTS (
            SELECT 1
            FROM cti_stix_objects s
            WHERE s.external_id = i.uuid
              AND s.type = 'indicator'
          )
        )
      ORDER BY i.created_at DESC
      LIMIT $1
    `,
    [limit, unconvertedOnly],
  )

  const convertedSamples: ConvertedIoc[] = []
  const failures: FailedIoc[] = []
  const upserts: StixObjectUpsert[] = []
  let insertedOrUpdated = 0

  for (const row of result.rows) {
    try {
      const { stixId, stixObject, confidence } = convertIocRowToStixIndicator(row)

      convertedSamples.push({
        externalId: row.uuid,
        stixId,
        iocType: row.type,
        indicator: row.indicator,
        pattern: String(stixObject.pattern),
        confidence,
      })

      if (!dryRun) {
        upserts.push({
          stixId,
          externalId: row.uuid,
          objectJson: JSON.stringify(stixObject),
        })
      }
    } catch (error) {
      failures.push({
        externalId: row.uuid,
        iocType: row.type,
        indicator: row.indicator,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  if (!dryRun && upserts.length > 0) {
    const valuesSql: string[] = []
    const queryParams: string[] = []

    upserts.forEach((item, index) => {
      const paramOffset = index * 3
      valuesSql.push(
        `($${paramOffset + 1}, 'indicator', '2.1', 'falconfeeds', $${paramOffset + 2}, $${paramOffset + 3}::jsonb, NOW())`,
      )
      queryParams.push(item.stixId, item.externalId, item.objectJson)
    })

    await pool.query(
      `
        INSERT INTO cti_stix_objects (stix_id, type, spec_version, source, external_id, object_json, updated_at)
        VALUES ${valuesSql.join(", ")}
        ON CONFLICT (stix_id)
        DO UPDATE SET
          type = EXCLUDED.type,
          spec_version = EXCLUDED.spec_version,
          source = EXCLUDED.source,
          external_id = EXCLUDED.external_id,
          object_json = EXCLUDED.object_json,
          updated_at = NOW()
      `,
      queryParams,
    )
    insertedOrUpdated = upserts.length
  }

  return {
    dryRun,
    limit,
    unconvertedOnly,
    sampled: result.rows.length,
    converted: convertedSamples.length,
    insertedOrUpdated,
    failed: failures.length,
    skippedExisting: existingResult ? Number(existingResult.rows[0]?.count || 0) : 0,
    convertedSamples: convertedSamples.slice(0, 10),
    failures: failures.slice(0, 25),
  }
}
