import pool from "@/lib/db/connection"
import type { TaxiiClient } from "@/lib/cubeintel/taxii-auth"

type TaxiiCollectionRow = {
  id: string
  collection_id: string
  title: string
  description: string | null
  bundle_count: string
}

type TaxiiObjectRow = {
  object_json: Record<string, unknown>
}

export type TaxiiCollectionResponse = {
  id: string
  title: string
  description?: string
  can_read: boolean
  media_types: string[]
  object_count: number
}

export type TaxiiObjectsResponse = {
  more: boolean
  next?: string
  objects: Array<Record<string, unknown>>
}

const TAXII_MEDIA_TYPES = ["application/stix+json;version=2.1"]

function encodeCursor(offset: number): string {
  return Buffer.from(JSON.stringify({ offset }), "utf8").toString("base64url")
}

function decodeCursor(cursor: string | null): number {
  if (!cursor) return 0

  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"))
    const offset = Number(parsed?.offset)
    return Number.isFinite(offset) && offset >= 0 ? Math.trunc(offset) : 0
  } catch {
    return 0
  }
}

export async function listReadableCollections(client: TaxiiClient): Promise<TaxiiCollectionResponse[]> {
  const result = await pool.query<TaxiiCollectionRow>(
    `
      SELECT
        c.id,
        c.collection_id,
        c.title,
        c.description,
        COUNT(cb.bundle_id) AS bundle_count
      FROM cti_taxii_collections c
      JOIN cti_taxii_client_collections cc ON cc.collection_id = c.id
      LEFT JOIN cti_taxii_collection_bundles cb ON cb.collection_id = c.id
      WHERE cc.client_id = $1
        AND c.is_enabled = TRUE
      GROUP BY c.id, c.collection_id, c.title, c.description
      ORDER BY c.collection_id
    `,
    [client.id],
  )

  return result.rows.map((collection) => ({
    id: collection.collection_id,
    title: collection.title,
    ...(collection.description ? { description: collection.description } : {}),
    can_read: true,
    media_types: TAXII_MEDIA_TYPES,
    object_count: Number(collection.bundle_count || 0),
  }))
}

export async function clientCanReadCollection(client: TaxiiClient, collectionId: string): Promise<boolean> {
  const result = await pool.query<{ exists: boolean }>(
    `
      SELECT EXISTS (
        SELECT 1
        FROM cti_taxii_collections c
        JOIN cti_taxii_client_collections cc ON cc.collection_id = c.id
        WHERE c.collection_id = $1
          AND c.is_enabled = TRUE
          AND cc.client_id = $2
      ) AS exists
    `,
    [collectionId, client.id],
  )

  return result.rows[0]?.exists === true
}

export async function getTaxiiCollectionObjects(params: {
  client: TaxiiClient
  collectionId: string
  addedAfter?: string | null
  limit?: number
  next?: string | null
}): Promise<TaxiiObjectsResponse | "not-found" | "forbidden"> {
  const canRead = await clientCanReadCollection(params.client, params.collectionId)
  if (!canRead) {
    const collectionExists = await pool.query<{ exists: boolean }>(
      `
        SELECT EXISTS (
          SELECT 1
          FROM cti_taxii_collections
          WHERE collection_id = $1
            AND is_enabled = TRUE
        ) AS exists
      `,
      [params.collectionId],
    )
    return collectionExists.rows[0]?.exists ? "forbidden" : "not-found"
  }

  const limit = Math.max(1, Math.min(Math.trunc(params.limit ?? 100), 1000))
  const offset = decodeCursor(params.next ?? null)
  const queryLimit = limit + 1
  const addedAfter = params.addedAfter ? new Date(params.addedAfter) : null

  if (addedAfter && Number.isNaN(addedAfter.getTime())) {
    throw new Error("Invalid added_after timestamp")
  }

  const result = await pool.query<TaxiiObjectRow>(
    `
      SELECT o.object_json
      FROM cti_taxii_collections c
      JOIN cti_taxii_collection_bundles cb ON cb.collection_id = c.id
      JOIN cti_stix_bundles b ON b.id = cb.bundle_id
      JOIN cti_stix_bundle_objects bo ON bo.bundle_id = b.id
      JOIN cti_stix_objects o ON o.id = bo.object_id
      WHERE c.collection_id = $1
        AND c.is_enabled = TRUE
        AND o.type = 'indicator'
        AND ($2::timestamptz IS NULL OR cb.added_at > $2::timestamptz)
      ORDER BY cb.added_at ASC, b.id ASC, o.id ASC
      LIMIT $3 OFFSET $4
    `,
    [params.collectionId, addedAfter ? addedAfter.toISOString() : null, queryLimit, offset],
  )

  const hasMore = result.rows.length > limit
  const rows = hasMore ? result.rows.slice(0, limit) : result.rows

  return {
    more: hasMore,
    ...(hasMore ? { next: encodeCursor(offset + limit) } : {}),
    objects: rows.map((row) => row.object_json),
  }
}
