import pool from "@/lib/db/connection"

type SyncTaxiiCollectionsOptions = {
  dryRun?: boolean
}

type CollectionDefinition = {
  collectionId: string
  title: string
  description: string
  filtersJson: Record<string, unknown>
  matchSql: string
}

type CollectionAssignmentResult = {
  collectionId: string
  title: string
  matchingBundles: number
  existingLinks: number
  insertedLinks: number
}

export type SyncTaxiiCollectionsResult = {
  dryRun: boolean
  collectionsSeeded: number
  assignments: CollectionAssignmentResult[]
}

const DEFAULT_COLLECTIONS: CollectionDefinition[] = [
  {
    collectionId: "all-iocs",
    title: "All IOCs",
    description: "All available IOC STIX bundles.",
    filtersJson: {},
    matchSql: "TRUE",
  },
  {
    collectionId: "high-confidence-iocs",
    title: "High Confidence IOCs",
    description: "IOC STIX bundles where the STIX indicator confidence is high.",
    filtersJson: { confidence: [85] },
    matchSql: "o.object_json->>'confidence' = '85'",
  },
  {
    collectionId: "ip-and-ipport",
    title: "IP and IP:Port IOCs",
    description: "IOC STIX bundles for IPv4 indicators and network traffic destination IP/port indicators.",
    filtersJson: { patterns: ["ipv4-addr", "network-traffic"] },
    matchSql: "(o.object_json->>'pattern' LIKE '[ipv4-addr:%' OR o.object_json->>'pattern' LIKE '[network-traffic:%')",
  },
  {
    collectionId: "malware-hashes",
    title: "Malware Hash IOCs",
    description: "IOC STIX bundles for MD5, SHA-1, and SHA-256 file hash indicators.",
    filtersJson: { patterns: ["file:hashes.MD5", "file:hashes.'SHA-1'", "file:hashes.'SHA-256'"] },
    matchSql: "o.object_json->>'pattern' LIKE '[file:hashes.%'",
  },
]

async function seedDefaultCollections(): Promise<number> {
  const valuesSql = DEFAULT_COLLECTIONS.map(
    (_, index) => `($${index * 4 + 1}, $${index * 4 + 2}, $${index * 4 + 3}, $${index * 4 + 4}::jsonb, NOW())`,
  ).join(", ")
  const params = DEFAULT_COLLECTIONS.flatMap((collection) => [
    collection.collectionId,
    collection.title,
    collection.description,
    JSON.stringify(collection.filtersJson),
  ])

  await pool.query(
    `
      INSERT INTO cti_taxii_collections (collection_id, title, description, filters_json, updated_at)
      VALUES ${valuesSql}
      ON CONFLICT (collection_id)
      DO UPDATE SET
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        filters_json = EXCLUDED.filters_json,
        is_enabled = TRUE,
        updated_at = NOW()
    `,
    params,
  )

  return DEFAULT_COLLECTIONS.length
}

async function getAssignmentCounts(collection: CollectionDefinition): Promise<{
  matchingBundles: number
  existingLinks: number
}> {
  const result = await pool.query<{ matching_bundles: string; existing_links: string }>(
    `
      WITH matching AS (
        SELECT DISTINCT b.id AS bundle_id
        FROM cti_stix_bundles b
        JOIN cti_stix_bundle_objects bo ON bo.bundle_id = b.id
        JOIN cti_stix_objects o ON o.id = bo.object_id
        WHERE o.type = 'indicator'
          AND (${collection.matchSql})
      ),
      collection AS (
        SELECT id
        FROM cti_taxii_collections
        WHERE collection_id = $1
      )
      SELECT
        (SELECT COUNT(*) FROM matching) AS matching_bundles,
        (
          SELECT COUNT(*)
          FROM cti_taxii_collection_bundles cb
          JOIN collection c ON c.id = cb.collection_id
          JOIN matching m ON m.bundle_id = cb.bundle_id
        ) AS existing_links
    `,
    [collection.collectionId],
  )

  return {
    matchingBundles: Number(result.rows[0]?.matching_bundles || 0),
    existingLinks: Number(result.rows[0]?.existing_links || 0),
  }
}

async function assignCollectionBundles(collection: CollectionDefinition): Promise<number> {
  const result = await pool.query<{ inserted_count: string }>(
    `
      WITH collection AS (
        SELECT id
        FROM cti_taxii_collections
        WHERE collection_id = $1
      ),
      matching AS (
        SELECT DISTINCT b.id AS bundle_id
        FROM cti_stix_bundles b
        JOIN cti_stix_bundle_objects bo ON bo.bundle_id = b.id
        JOIN cti_stix_objects o ON o.id = bo.object_id
        WHERE o.type = 'indicator'
          AND (${collection.matchSql})
      ),
      inserted AS (
        INSERT INTO cti_taxii_collection_bundles (collection_id, bundle_id)
        SELECT c.id, m.bundle_id
        FROM collection c
        CROSS JOIN matching m
        ON CONFLICT (collection_id, bundle_id) DO NOTHING
        RETURNING 1
      )
      SELECT COUNT(*) AS inserted_count
      FROM inserted
    `,
    [collection.collectionId],
  )

  return Number(result.rows[0]?.inserted_count || 0)
}

export async function syncDefaultTaxiiCollections(
  options: SyncTaxiiCollectionsOptions = {},
): Promise<SyncTaxiiCollectionsResult> {
  const dryRun = options.dryRun !== false
  const collectionsSeeded = dryRun ? 0 : await seedDefaultCollections()

  const assignments: CollectionAssignmentResult[] = []

  for (const collection of DEFAULT_COLLECTIONS) {
    const beforeCounts = await getAssignmentCounts(collection)
    const insertedLinks = dryRun ? 0 : await assignCollectionBundles(collection)
    const afterCounts = dryRun ? beforeCounts : await getAssignmentCounts(collection)

    assignments.push({
      collectionId: collection.collectionId,
      title: collection.title,
      matchingBundles: afterCounts.matchingBundles,
      existingLinks: afterCounts.existingLinks,
      insertedLinks,
    })
  }

  return {
    dryRun,
    collectionsSeeded,
    assignments,
  }
}
