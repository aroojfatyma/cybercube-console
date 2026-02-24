/**
 * Queries for hz_cubex_vvip_profiles (read and write).
 * Does not touch any other tables.
 */

import pool from "@/lib/db/connection"

export interface HzCubexVvipProfileRow {
  id: string
  organization_id: string
  name: string
  title: string | null
  email: string | null
  added_by_type: string
  added_by_id: string | null
  status: string
  social_profiles: unknown
  name_variants: unknown
  nicknames: unknown
  aliases: unknown
  images: unknown
  platforms: unknown
  platform_config: unknown
  created_at: string
  updated_at: string
  removed_at: string | null
  removed_by_id: string | null
}

function dbToUiStatus(status: string): string {
  const u = (status || "").toUpperCase()
  if (u === "ACTIVE") return "Active"
  if (u === "INACTIVE") return "Inactive"
  if (u === "UNDER_REVIEW") return "Under Review"
  return "Inactive"
}

function dbToUiAddedBy(addedByType: string): string {
  const u = (addedByType || "").toUpperCase()
  if (u === "INTERNAL") return "System"
  if (u === "MEMBER") return "Member"
  return "Member"
}

export interface ListVvipProfilesFilters {
  organizationId?: string
  organizationIds?: string[]
  status?: string
  search?: string
}

/**
 * List VVIP profiles for an org (or all orgs when organizationId omitted). Excludes REMOVED unless requested.
 */
export async function listHzCubexVvipProfiles(
  filters: ListVvipProfilesFilters
): Promise<HzCubexVvipProfileRow[]> {
  const conditions: string[] = ["status <> 'REMOVED'"]
  const params: unknown[] = []
  let paramIndex = 1
  if (Array.isArray(filters.organizationIds) && filters.organizationIds.length > 0) {
    const normalizedOrgIds = filters.organizationIds
      .map((id) => String(id).replace(/-/g, "").toLowerCase())
      .filter(Boolean)
    conditions.push(`replace(lower(organization_id::text), '-', '') = ANY($${paramIndex}::text[])`)
    params.push(normalizedOrgIds)
    paramIndex++
  } else if (filters.organizationId != null && filters.organizationId !== "") {
    const normalizedOrgId = String(filters.organizationId).replace(/-/g, "").toLowerCase()
    conditions.push(`replace(lower(organization_id::text), '-', '') = $${paramIndex}`)
    params.push(normalizedOrgId)
    paramIndex++
  }

  if (filters.status && filters.status !== "all") {
    conditions.push(`status = $${paramIndex}`)
    params.push(filters.status.toUpperCase())
    paramIndex++
  }
  if (filters.search && filters.search.trim()) {
    conditions.push(`(name ILIKE $${paramIndex} OR title ILIKE $${paramIndex} OR email ILIKE $${paramIndex})`)
    params.push(`%${filters.search.trim()}%`)
    paramIndex++
  }

  const whereClause = conditions.join(" AND ")
  const query = `
    SELECT id, organization_id, name, title, email,
           added_by_type, added_by_id, status,
           social_profiles, name_variants, nicknames, aliases, images, platforms, platform_config,
           created_at, updated_at, removed_at, removed_by_id
    FROM hz_cubex_vvip_profiles
    WHERE ${whereClause}
    ORDER BY updated_at DESC
  `
  const result = await pool.query(query, params)
  return result.rows as HzCubexVvipProfileRow[]
}

/** Map DB row to UI VVIP profile shape */
export function mapVvipRowToUi(
  r: HzCubexVvipProfileRow,
  getOrgName?: (orgId: string) => string
): Record<string, unknown> {
  const socialProfiles = Array.isArray(r.social_profiles) ? r.social_profiles : []
  const nameVariants = Array.isArray(r.name_variants) ? r.name_variants : []
  const nicknames = Array.isArray(r.nicknames) ? r.nicknames : []
  const aliases = Array.isArray(r.aliases) ? r.aliases : []
  const images = Array.isArray(r.images) ? r.images : []
  const platforms = Array.isArray(r.platforms) ? r.platforms : []

  return {
    id: r.id,
    organizationId: r.organization_id,
    name: r.name,
    title: r.title || "",
    email: r.email || "",
    organization: getOrgName ? getOrgName(r.organization_id) : undefined,
    addedBy: dbToUiAddedBy(r.added_by_type),
    status: dbToUiStatus(r.status),
    updatedAt: r.updated_at != null ? new Date(r.updated_at).toISOString().slice(0, 10) : undefined,
    socialProfiles: socialProfiles.map((sp: Record<string, unknown>) => ({
      id: sp.id ?? `sp-${Math.random()}`,
      platform: sp.platform ?? "",
      url: sp.url ?? "",
    })),
    nameVariants: nameVariants.map((nv: Record<string, unknown>) => ({
      id: nv.id ?? `nv-${Math.random()}`,
      value: nv.value ?? "",
      frequency: nv.frequency ?? "Daily",
      customTime: nv.customTime ?? nv.custom_time ?? undefined,
    })),
    nicknames: nicknames.map((n: Record<string, unknown>) => ({
      id: n.id ?? `nn-${Math.random()}`,
      value: n.value ?? "",
      frequency: n.frequency ?? "Daily",
      customTime: n.customTime ?? n.custom_time ?? undefined,
    })),
    aliases: aliases.map((a: Record<string, unknown>) => ({
      id: a.id ?? `al-${Math.random()}`,
      value: a.value ?? "",
      frequency: a.frequency ?? "Daily",
      customTime: a.customTime ?? a.custom_time ?? undefined,
    })),
    /** Single merged list for UI: name variants + nicknames + aliases (Name and Keywords kept separate in output). */
    keywords: [
      ...nameVariants.map((nv: Record<string, unknown>) => ({
        id: nv.id ?? `nv-${Math.random()}`,
        value: nv.value ?? "",
        frequency: nv.frequency ?? "Daily",
        customTime: nv.customTime ?? nv.custom_time ?? undefined,
      })),
      ...nicknames.map((n: Record<string, unknown>) => ({
        id: n.id ?? `nn-${Math.random()}`,
        value: n.value ?? "",
        frequency: n.frequency ?? "Daily",
        customTime: n.customTime ?? n.custom_time ?? undefined,
      })),
      ...aliases.map((a: Record<string, unknown>) => ({
        id: a.id ?? `al-${Math.random()}`,
        value: a.value ?? "",
        frequency: a.frequency ?? "Daily",
        customTime: a.customTime ?? a.custom_time ?? undefined,
      })),
    ],
    images,
    platforms,
    scanConfig: (r.platform_config && typeof r.platform_config === "object" && Object.keys(r.platform_config as object).length > 0)
      ? (r.platform_config as Record<string, string>)
      : undefined,
  }
}

export interface CreateVvipProfileInput {
  organization_id: string
  name: string
  title?: string | null
  email?: string | null
  added_by_type: string
  added_by_id?: string | null
  status?: string
  social_profiles?: unknown
  name_variants?: unknown
  nicknames?: unknown
  aliases?: unknown
  images?: unknown
  platforms?: unknown
  platform_config?: unknown
}

/** Insert one row into hz_cubex_vvip_profiles. Returns the created row. */
export async function createHzCubexVvipProfile(
  input: CreateVvipProfileInput
): Promise<HzCubexVvipProfileRow> {
  const query = `
    INSERT INTO hz_cubex_vvip_profiles (
      organization_id, name, title, email,
      added_by_type, added_by_id, status,
      social_profiles, name_variants, nicknames, aliases, images, platforms, platform_config
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7,
      $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb, $12::jsonb, $13::jsonb, $14::jsonb
    )
    RETURNING id, organization_id, name, title, email,
      added_by_type, added_by_id, status,
      social_profiles, name_variants, nicknames, aliases, images, platforms, platform_config,
      created_at, updated_at, removed_at, removed_by_id
  `
  const params = [
    input.organization_id,
    input.name.trim(),
    input.title ?? null,
    input.email ?? null,
    input.added_by_type,
    input.added_by_id ?? null,
    (input.status ?? "UNDER_REVIEW").toUpperCase(),
    JSON.stringify(input.social_profiles ?? []),
    JSON.stringify(input.name_variants ?? []),
    JSON.stringify(input.nicknames ?? []),
    JSON.stringify(input.aliases ?? []),
    JSON.stringify(input.images ?? []),
    JSON.stringify(input.platforms ?? []),
    JSON.stringify(input.platform_config ?? {}),
  ]
  const result = await pool.query(query, params)
  return result.rows[0] as HzCubexVvipProfileRow
}

export interface UpdateVvipProfileInput {
  name?: string
  title?: string | null
  email?: string | null
  status?: string
  social_profiles?: unknown
  name_variants?: unknown
  nicknames?: unknown
  aliases?: unknown
  images?: unknown
  platforms?: unknown
  platform_config?: unknown
}

/** Update one row in hz_cubex_vvip_profiles by id. Returns the updated row or null. */
export async function updateHzCubexVvipProfile(
  id: string,
  input: UpdateVvipProfileInput
): Promise<HzCubexVvipProfileRow | null> {
  const updates: string[] = ["updated_at = now()"]
  const params: unknown[] = []
  let idx = 1
  if (input.name !== undefined) {
    updates.push(`name = $${idx}`)
    params.push(input.name.trim())
    idx++
  }
  if (input.title !== undefined) {
    updates.push(`title = $${idx}`)
    params.push(input.title)
    idx++
  }
  if (input.email !== undefined) {
    updates.push(`email = $${idx}`)
    params.push(input.email)
    idx++
  }
  if (input.status !== undefined) {
    updates.push(`status = $${idx}`)
    params.push(input.status.toUpperCase())
    idx++
  }
  if (input.social_profiles !== undefined) {
    updates.push(`social_profiles = $${idx}::jsonb`)
    params.push(JSON.stringify(input.social_profiles))
    idx++
  }
  if (input.name_variants !== undefined) {
    updates.push(`name_variants = $${idx}::jsonb`)
    params.push(JSON.stringify(input.name_variants))
    idx++
  }
  if (input.nicknames !== undefined) {
    updates.push(`nicknames = $${idx}::jsonb`)
    params.push(JSON.stringify(input.nicknames))
    idx++
  }
  if (input.aliases !== undefined) {
    updates.push(`aliases = $${idx}::jsonb`)
    params.push(JSON.stringify(input.aliases))
    idx++
  }
  if (input.images !== undefined) {
    updates.push(`images = $${idx}::jsonb`)
    params.push(JSON.stringify(input.images))
    idx++
  }
  if (input.platforms !== undefined) {
    updates.push(`platforms = $${idx}::jsonb`)
    params.push(JSON.stringify(input.platforms))
    idx++
  }
  if (input.platform_config !== undefined) {
    updates.push(`platform_config = $${idx}::jsonb`)
    params.push(JSON.stringify(input.platform_config))
    idx++
  }
  if (params.length === 0) return null
  params.push(id)
  const query = `
    UPDATE hz_cubex_vvip_profiles SET ${updates.join(", ")}
    WHERE id = $${idx} AND status <> 'REMOVED'
    RETURNING id, organization_id, name, title, email,
      added_by_type, added_by_id, status,
      social_profiles, name_variants, nicknames, aliases, images, platforms, platform_config,
      created_at, updated_at, removed_at, removed_by_id
  `
  const result = await pool.query(query, params)
  return (result.rows[0] as HzCubexVvipProfileRow) ?? null
}

/** Hard delete one VVIP profile by id. Returns true if a row was deleted. */
export async function deleteHzCubexVvipProfile(id: string): Promise<boolean> {
  const result = await pool.query("DELETE FROM hz_cubex_vvip_profiles WHERE id = $1", [id])
  return (result.rowCount ?? 0) > 0
}
