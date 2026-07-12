import crypto from "crypto"
import { NextRequest, NextResponse } from "next/server"
import type { PoolClient } from "pg"
import pool from "@/lib/db/connection"
import { getCurrentUserProfile, isAuthenticated } from "@/lib/auth-utils"
import { fetchActorProfileFromRequest } from "@/lib/server/actor-profile"
import { hashTaxiiApiKey } from "@/lib/cubeintel/taxii-auth"

type TaxiiKeyRow = {
  id: string
  client_name: string
  subscription_id: number
  key_prefix: string | null
  status: string
  rate_limit: number | null
  created_at: Date
  updated_at: Date
  revoked_at: Date | null
  disabled_reason: string | null
  last_used_at: Date | null
}

type TaxiiKeyCollectionRow = {
  client_id: string
  id: string
  collection_id: string
  title: string
  description: string | null
}

export type TaxiiKeyResponse = {
  id: string
  clientName: string
  subscriptionId: number
  keyPrefix: string | null
  status: string
  rateLimit: number | null
  createdAt: string
  updatedAt: string
  revokedAt: string | null
  disabledReason: string | null
  lastUsedAt: string | null
  collections: Array<{
    id: string
    collectionId: string
    title: string
    description: string | null
  }>
}

export type TaxiiCollectionOption = {
  id: string
  collectionId: string
  title: string
  description: string | null
}

export type TaxiiEnabledSubscription = {
  id: number
  name: string
  publicId: string | null
}

export type CreateTaxiiKeyInput = {
  subscriptionId: number
  clientName: string
  createdByUserId?: number | null
  rateLimit?: number | null
  collectionIds?: string[]
}

export type UpdateTaxiiKeyInput = {
  disabledReason?: string
  collectionIds?: string[]
  revoke?: boolean
}

function normalizePositiveInteger(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) return null
  return parsed
}

function normalizeCollectionIds(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return Array.from(
    new Set(
      value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  )
}

function formatTaxiiKey(row: TaxiiKeyRow, collections: TaxiiKeyCollectionRow[]): TaxiiKeyResponse {
  return {
    id: row.id,
    clientName: row.client_name,
    subscriptionId: row.subscription_id,
    keyPrefix: row.key_prefix,
    status: row.status,
    rateLimit: row.rate_limit,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    revokedAt: row.revoked_at?.toISOString() ?? null,
    disabledReason: row.disabled_reason,
    lastUsedAt: row.last_used_at?.toISOString() ?? null,
    collections: collections.map((collection) => ({
      id: collection.id,
      collectionId: collection.collection_id,
      title: collection.title,
      description: collection.description,
    })),
  }
}

function generateTaxiiApiKey(): string {
  return `cc_taxii_${crypto.randomBytes(32).toString("base64url")}`
}

export function parseSubscriptionId(value: unknown): number | null {
  return normalizePositiveInteger(value)
}

export async function requireTaxiiKeyManager(
  request: NextRequest,
  subscriptionId: number,
): Promise<NextResponse | null> {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized. Please authenticate first." }, { status: 401 })
  }

  const actorProfile = await fetchActorProfileFromRequest(request)
  if (actorProfile?.userType === "internal") {
    if (!actorProfile.internalPermissions.includes("configure_integrations")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    return null
  }

  const profile = await getCurrentUserProfile(request)
  const userId = normalizePositiveInteger(profile?.id)
  if (!userId) {
    return NextResponse.json({ error: "Forbidden. Unable to resolve current user." }, { status: 403 })
  }

  // Client admin is organization-wide across all associated subscriptions:
  // membership on the target sub + client_admin on any subscription binding.
  const result = await pool.query<{
    hasMembership: boolean
    isClientAdmin: boolean
  }>(
    `
      SELECT
        EXISTS (
          SELECT 1
          FROM user_bindings
          WHERE "userId" = $1
            AND "scopeType" = 'subscription'
            AND "scopeId" = $2
            AND ("expiresAt" IS NULL OR "expiresAt" > NOW())
        ) AS "hasMembership",
        EXISTS (
          SELECT 1
          FROM user_bindings
          WHERE "userId" = $1
            AND "scopeType" = 'subscription'
            AND "roleClient" = 'client_admin'
            AND ("expiresAt" IS NULL OR "expiresAt" > NOW())
        ) AS "isClientAdmin"
    `,
    [userId, subscriptionId],
  )

  const row = result.rows[0]
  if (row?.hasMembership === true && row?.isClientAdmin === true) {
    return null
  }

  // Custom roles may still opt into manage_integrations_keys via profile permissions.
  if (
    row?.hasMembership === true &&
    (actorProfile?.clientPermissions ?? []).includes("manage_integrations_keys")
  ) {
    return null
  }

  return NextResponse.json(
    { error: "Forbidden. TAXII key management requires client admin access for this subscription." },
    { status: 403 },
  )
}

export async function subscriptionHasTaxiiAccess(subscriptionId: number): Promise<boolean> {
  const result = await pool.query<{ exists: boolean }>(
    `
      SELECT EXISTS (
        SELECT 1
        FROM subscriptions s
        JOIN module_access ma ON ma."subscriptionId" = s.id
        WHERE s.id = $1
          AND s.status = 'active'
          AND 'CUBEINTEL' = ANY(s."platformAccess")
          AND ma.product = 'CUBEINTEL'
          AND ma."subModules" ? 'taxii_stix_api'
      ) AS exists
    `,
    [subscriptionId],
  )

  return result.rows[0]?.exists === true
}

export async function listEnabledTaxiiCollections(): Promise<TaxiiCollectionOption[]> {
  const result = await pool.query<{
    id: string
    collection_id: string
    title: string
    description: string | null
  }>(
    `
      SELECT id, collection_id, title, description
      FROM cti_taxii_collections
      WHERE is_enabled = TRUE
      ORDER BY collection_id
    `,
  )

  return result.rows.map((collection) => ({
    id: collection.id,
    collectionId: collection.collection_id,
    title: collection.title,
    description: collection.description,
  }))
}

export async function listTaxiiEnabledSubscriptions(): Promise<TaxiiEnabledSubscription[]> {
  const result = await pool.query<{
    id: number
    subscriptionName: string
    public_id: string | null
  }>(
    `
      SELECT DISTINCT s.id, s."subscriptionName", s.public_id
      FROM subscriptions s
      JOIN module_access ma ON ma."subscriptionId" = s.id
      WHERE s.status = 'active'
        AND 'CUBEINTEL' = ANY(s."platformAccess")
        AND ma.product = 'CUBEINTEL'
        AND ma."subModules" ? 'taxii_stix_api'
      ORDER BY s."subscriptionName", s.id
    `,
  )

  return result.rows.map((subscription) => ({
    id: subscription.id,
    name: subscription.subscriptionName,
    publicId: subscription.public_id,
  }))
}

async function assertEnabledCollectionIds(collectionIds: string[]): Promise<void> {
  if (collectionIds.length === 0) return

  const result = await pool.query<{ collection_id: string }>(
    `
      SELECT collection_id
      FROM cti_taxii_collections
      WHERE is_enabled = TRUE
        AND collection_id = ANY($1::text[])
    `,
    [collectionIds],
  )
  const existing = new Set(result.rows.map((row) => row.collection_id))
  const invalid = collectionIds.filter((collectionId) => !existing.has(collectionId))

  if (invalid.length > 0) {
    throw new Error(`Invalid or disabled TAXII collection IDs: ${invalid.join(", ")}`)
  }
}

async function getTaxiiKeyCollections(clientIds: string[]): Promise<Map<string, TaxiiKeyCollectionRow[]>> {
  if (clientIds.length === 0) return new Map()

  const result = await pool.query<TaxiiKeyCollectionRow>(
    `
      SELECT
        cc.client_id,
        c.id,
        c.collection_id,
        c.title,
        c.description
      FROM cti_taxii_client_collections cc
      JOIN cti_taxii_collections c ON c.id = cc.collection_id
      WHERE cc.client_id = ANY($1::uuid[])
      ORDER BY c.collection_id
    `,
    [clientIds],
  )

  const byClient = new Map<string, TaxiiKeyCollectionRow[]>()
  for (const row of result.rows) {
    const rows = byClient.get(row.client_id) ?? []
    rows.push(row)
    byClient.set(row.client_id, rows)
  }
  return byClient
}

export async function listTaxiiKeysForSubscription(subscriptionId: number): Promise<{
  subscriptionHasAccess: boolean
  availableCollections: TaxiiCollectionOption[]
  keys: TaxiiKeyResponse[]
}> {
  const result = await pool.query<TaxiiKeyRow>(
    `
      SELECT
        id,
        client_name,
        subscription_id,
        key_prefix,
        status,
        rate_limit,
        created_at,
        updated_at,
        revoked_at,
        disabled_reason,
        last_used_at
      FROM cti_taxii_clients
      WHERE subscription_id = $1
      ORDER BY created_at DESC
    `,
    [subscriptionId],
  )

  const collections = await getTaxiiKeyCollections(result.rows.map((row) => row.id))
  return {
    subscriptionHasAccess: await subscriptionHasTaxiiAccess(subscriptionId),
    availableCollections: await listEnabledTaxiiCollections(),
    keys: result.rows.map((row) => formatTaxiiKey(row, collections.get(row.id) ?? [])),
  }
}

async function replaceTaxiiKeyCollections(client: PoolClient, keyId: string, collectionIds: string[]): Promise<void> {
  await client.query("DELETE FROM cti_taxii_client_collections WHERE client_id = $1", [keyId])
  if (collectionIds.length === 0) return

  await client.query(
    `
      INSERT INTO cti_taxii_client_collections (client_id, collection_id)
      SELECT $1::uuid, id
      FROM cti_taxii_collections
      WHERE collection_id = ANY($2::text[])
        AND is_enabled = TRUE
    `,
    [keyId, collectionIds],
  )
}

export async function createTaxiiKey(input: CreateTaxiiKeyInput): Promise<{
  apiKey: string
  key: TaxiiKeyResponse
}> {
  if (!(await subscriptionHasTaxiiAccess(input.subscriptionId))) {
    throw new Error("Subscription does not have active CubeIntel TAXII/STIX API access.")
  }

  const apiKey = generateTaxiiApiKey()
  const apiKeyHash = hashTaxiiApiKey(apiKey)
  const keyPrefix = apiKey.slice(0, 16)
  const collectionIds = normalizeCollectionIds(input.collectionIds)
  await assertEnabledCollectionIds(collectionIds)
  const dbClient = await pool.connect()

  try {
    await dbClient.query("BEGIN")
    const inserted = await dbClient.query<TaxiiKeyRow>(
      `
        INSERT INTO cti_taxii_clients (
          client_name,
          subscription_id,
          created_by_user_id,
          api_key_hash,
          key_prefix,
          rate_limit,
          status,
          created_at,
          updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, 'active', NOW(), NOW())
        RETURNING
          id,
          client_name,
          subscription_id,
          key_prefix,
          status,
          rate_limit,
          created_at,
          updated_at,
          revoked_at,
          disabled_reason,
          last_used_at
      `,
      [
        input.clientName.trim(),
        input.subscriptionId,
        input.createdByUserId ?? null,
        apiKeyHash,
        keyPrefix,
        input.rateLimit ?? null,
      ],
    )

    const key = inserted.rows[0]
    await replaceTaxiiKeyCollections(dbClient, key.id, collectionIds)
    await dbClient.query("COMMIT")

    const collections = await getTaxiiKeyCollections([key.id])
    return {
      apiKey,
      key: formatTaxiiKey(key, collections.get(key.id) ?? []),
    }
  } catch (error) {
    await dbClient.query("ROLLBACK")
    throw error
  } finally {
    dbClient.release()
  }
}

export async function updateTaxiiKey(
  keyId: string,
  subscriptionId: number,
  input: UpdateTaxiiKeyInput,
): Promise<TaxiiKeyResponse | null> {
  const collectionIds =
    input.collectionIds === undefined ? undefined : normalizeCollectionIds(input.collectionIds)
  if (collectionIds !== undefined) {
    await assertEnabledCollectionIds(collectionIds)
  }
  const dbClient = await pool.connect()

  try {
    await dbClient.query("BEGIN")

    let updated = await dbClient.query<TaxiiKeyRow>(
      `
        SELECT
          id,
          client_name,
          subscription_id,
          key_prefix,
          status,
          rate_limit,
          created_at,
          updated_at,
          revoked_at,
          disabled_reason,
          last_used_at
        FROM cti_taxii_clients
        WHERE id = $1
          AND subscription_id = $2
        FOR UPDATE
      `,
      [keyId, subscriptionId],
    )

    if (updated.rows.length === 0) {
      await dbClient.query("ROLLBACK")
      return null
    }

    if (input.revoke === true) {
      updated = await dbClient.query<TaxiiKeyRow>(
        `
          UPDATE cti_taxii_clients
          SET
            status = 'disabled',
            revoked_at = COALESCE(revoked_at, NOW()),
            disabled_reason = COALESCE($3, disabled_reason),
            updated_at = NOW()
          WHERE id = $1
            AND subscription_id = $2
          RETURNING
            id,
            client_name,
            subscription_id,
            key_prefix,
            status,
            rate_limit,
            created_at,
            updated_at,
            revoked_at,
            disabled_reason,
            last_used_at
        `,
        [keyId, subscriptionId, input.disabledReason?.trim() || null],
      )
    }

    if (collectionIds !== undefined) {
      await replaceTaxiiKeyCollections(dbClient, keyId, collectionIds)
    }

    await dbClient.query("COMMIT")

    const collections = await getTaxiiKeyCollections([keyId])
    return formatTaxiiKey(updated.rows[0], collections.get(keyId) ?? [])
  } catch (error) {
    await dbClient.query("ROLLBACK")
    throw error
  } finally {
    dbClient.release()
  }
}
