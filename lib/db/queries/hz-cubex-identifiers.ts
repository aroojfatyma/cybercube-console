/**
 * Read-only queries for hz_cubex_identifiers and hz_cubex_identifier_stats.
 * Does not touch any other tables.
 */

import pool from "@/lib/db/connection"

export interface HzCubexIdentifierRow {
  id: string
  organization_id: string
  section: string
  identifier_type: string
  identifier_value: string
  match_type: string
  status: string
  added_by_type: string
  added_by_id: string | null
  added_at: string
  updated_at: string
  frequency: string
  custom_time: string | null
  timezone: string
  next_run_at: string | null
  last_run_at: string | null
  platform_config: Record<string, unknown>
  config: Record<string, unknown>
  location: string | null
  legit_app_url: string | null
  hash: string | null
  rule_type: string | null
  sensitive: boolean
  logo_image_url: string | null
  removed_at: string | null
  removed_by_id: string | null
  version: number
  total_matches?: number
  threat_matches?: number
  noise_matches?: number
}

/** Map (section, identifier_type) to UI incident type key for grouping */
function toIncidentType(section: string, identifierType: string): string {
  const s = section.toUpperCase()
  const t = (identifierType || "").toUpperCase()
  if (s === "DOMAIN_WATCH") return "impersonated-domains"
  if (s === "BRAND_IMPERSONATION") return "brand-impersonation"
  if (s === "MALICIOUS_SITES") {
    if (t === "TITLE") return "malicious-sites-titles"
    if (t === "PHRASE") return "malicious-sites-phrases"
    if (t === "FAVICON_HASH" || t === "HASH") return "malicious-sites-favicons"
    return "malicious-sites-titles"
  }
  if (s === "DATA_EXPOSURE") {
    if (t === "PROFILE_URL" || t === "DEV_PROFILE") return "exposed-dev-profiles"
    if (t === "KEYWORD") return "exposed-docs"
    if (t === "TOKEN") return "exposed-tokens"
    if (t === "REPO") return "exposed-repositories"
    if (t === "PASTE") return "exposed-pastes"
    return "exposed-docs"
  }
  if (s === "FAKE_ADS") {
    if (t === "GOOGLE_ADS") return "google-ads"
    return "social-media-ads"
  }
  if (s === "FAKE_HIRING") return "fake-hiring"
  if (s === "ROGUE_APPS") return "rogue-apps"
  if (s === "LEAD_GENERATION") return "lead-generation"
  if (s === "FAKE_LOCATION") return "fake-location"
  if (s === "MALWARE") return "malware"
  if (s === "SENTIMENT_ANALYSIS") return "sentiment-analysis"
  if (s === "LEAKS") {
    if (t === "BIN") return "leaks-bins"
    return "leaks-hostnames"
  }
  if (s === "LOGOS") return "logos"
  return "brand-impersonation"
}

/** DB enum/value to UI label (for display); status and added_by only */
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

function dbToUiMatchType(matchType: string): string {
  const u = (matchType || "").toUpperCase()
  if (u === "EXACT") return "Exact"
  if (u === "FUZZY") return "Fuzzy"
  if (u === "REGEX") return "Regex"
  if (u === "LOCATION") return "Exact"
  return "Exact"
}

function dbToUiFrequency(frequency: string): string {
  const u = (frequency || "").toUpperCase()
  if (u === "HOURLY") return "Every Hour"
  if (u === "DAILY") return "Daily"
  if (u === "WEEKLY") return "Weekly"
  if (u === "MONTHLY") return "Monthly"
  if (u === "CUSTOM") return "Custom"
  return "Daily"
}

export interface ListIdentifiersFilters {
  organizationId?: string
  organizationIds?: string[]
  section?: string
  status?: string
  addedBy?: string
  search?: string
}

/**
 * List identifiers for an org (or all orgs when organizationId omitted). Returns rows from
 * hz_cubex_identifiers only (left join stats for breakdown). Excludes REMOVED unless explicitly requested.
 */
export async function listHzCubexIdentifiers(
  filters: ListIdentifiersFilters
): Promise<HzCubexIdentifierRow[]> {
  const conditions: string[] = ["i.status <> 'REMOVED'"]
  const params: unknown[] = []
  let paramIndex = 1
  if (Array.isArray(filters.organizationIds) && filters.organizationIds.length > 0) {
    const normalizedOrgIds = filters.organizationIds
      .map((id) => String(id).replace(/-/g, "").toLowerCase())
      .filter(Boolean)
    conditions.push(`replace(lower(i.organization_id::text), '-', '') = ANY($${paramIndex}::text[])`)
    params.push(normalizedOrgIds)
    paramIndex++
  } else if (filters.organizationId != null && filters.organizationId !== "") {
    const normalizedOrgId = String(filters.organizationId).replace(/-/g, "").toLowerCase()
    conditions.push(`replace(lower(i.organization_id::text), '-', '') = $${paramIndex}`)
    params.push(normalizedOrgId)
    paramIndex++
  }

  if (filters.section) {
    conditions.push(`i.section = $${paramIndex}`)
    params.push(filters.section)
    paramIndex++
  }
  if (filters.status && filters.status !== "all") {
    conditions.push(`i.status = $${paramIndex}`)
    params.push(filters.status.toUpperCase())
    paramIndex++
  }
  if (filters.addedBy && filters.addedBy !== "all") {
    conditions.push(`i.added_by_type = $${paramIndex}`)
    params.push(filters.addedBy === "System" ? "INTERNAL" : "MEMBER")
    paramIndex++
  }
  if (filters.search && filters.search.trim()) {
    conditions.push(`i.identifier_value ILIKE $${paramIndex}`)
    params.push(`%${filters.search.trim()}%`)
    paramIndex++
  }

  const whereClause = conditions.join(" AND ")
  const query = `
    SELECT
      i.id, i.organization_id, i.section, i.identifier_type, i.identifier_value,
      i.match_type, i.status, i.added_by_type, i.added_by_id,
      i.added_at, i.updated_at, i.frequency, i.custom_time, i.timezone,
      i.next_run_at, i.last_run_at, i.platform_config, i.config,
      i.location, i.legit_app_url, i.hash, i.rule_type, i.sensitive, i.logo_image_url,
      i.removed_at, i.removed_by_id, i.version,
      s.total_matches, s.threat_matches, s.noise_matches
    FROM hz_cubex_identifiers i
    LEFT JOIN hz_cubex_identifier_stats s ON s.identifier_id = i.id
    WHERE ${whereClause}
    ORDER BY i.updated_at DESC
  `
  const result = await pool.query(query, params)
  return result.rows as HzCubexIdentifierRow[]
}

/**
 * Map DB rows to UI shape: Record<incidentType, entries[]> and org name lookup.
 * Caller can pass getOrgName(id) if they have org list; otherwise organization field may be empty.
 */
export function mapIdentifiersToUiByType(
  rows: HzCubexIdentifierRow[],
  getOrgName?: (orgId: string) => string
): Record<string, unknown[]> {
  const byType: Record<string, unknown[]> = {}
  for (const r of rows) {
    const incidentType = toIncidentType(r.section, r.identifier_type)
    if (!byType[incidentType]) byType[incidentType] = []

    const entry = {
      id: r.id,
      value: r.identifier_value,
      matchType: dbToUiMatchType(r.match_type),
      frequency: dbToUiFrequency(r.frequency),
      customTime: r.custom_time || undefined,
      status: dbToUiStatus(r.status),
      updatedAt: r.updated_at != null ? new Date(r.updated_at).toISOString().slice(0, 10) : undefined,
      organizationId: r.organization_id,
      organization: getOrgName ? getOrgName(r.organization_id) : undefined,
      addedBy: dbToUiAddedBy(r.added_by_type),
      resultsBreakdown:
        r.total_matches != null || r.threat_matches != null || r.noise_matches != null
          ? {
              threats: Number(r.threat_matches) || 0,
              noise: Number(r.noise_matches) || 0,
            }
          : undefined,
      legitAppUrl: r.legit_app_url || undefined,
      hash: r.hash || undefined,
      location: r.location || undefined,
      imageUrl: r.logo_image_url || undefined,
      ruleType: r.rule_type === "Regex" ? "Regex" : "Keyword",
      scanConfig: (r.platform_config && Object.keys(r.platform_config).length > 0 ? r.platform_config : undefined) as Record<string, string> | undefined,
    }
    byType[incidentType].push(entry)
  }
  return byType
}

export interface CreateIdentifierInput {
  organization_id: string
  section: string
  identifier_type: string
  identifier_value: string
  match_type: string
  status: string
  added_by_type: string
  added_by_id?: string | null
  frequency: string
  custom_time?: string | null
  platform_config?: Record<string, unknown>
  config?: Record<string, unknown>
  location?: string | null
  legit_app_url?: string | null
  hash?: string | null
  rule_type?: string | null
  sensitive?: boolean
  logo_image_url?: string | null
}

/**
 * Check if an identifier already exists for the same org, section, type and value (case-insensitive, trimmed).
 * Only considers non-REMOVED rows to match list behavior.
 */
export async function existsHzCubexIdentifier(
  organizationId: string,
  section: string,
  identifierType: string,
  identifierValue: string
): Promise<boolean> {
  const normalizedOrgId = String(organizationId).replace(/-/g, "").toLowerCase()
  const trimmedValue = (identifierValue ?? "").trim()
  if (!trimmedValue) return false
  const query = `
    SELECT 1 FROM hz_cubex_identifiers
    WHERE replace(lower(organization_id::text), '-', '') = $1
      AND section = $2
      AND identifier_type = $3
      AND LOWER(TRIM(identifier_value)) = LOWER(TRIM($4))
      AND status <> 'REMOVED'
    LIMIT 1
  `
  const result = await pool.query(query, [
    normalizedOrgId,
    section,
    identifierType,
    trimmedValue,
  ])
  return result.rowCount != null && result.rowCount > 0
}

/** Insert one row into hz_cubex_identifiers. Returns the created row. */
export async function createHzCubexIdentifier(
  input: CreateIdentifierInput
): Promise<HzCubexIdentifierRow> {
  const query = `
    INSERT INTO hz_cubex_identifiers (
      organization_id, section, identifier_type, identifier_value,
      match_type, status, added_by_type, added_by_id,
      frequency, custom_time, platform_config, config,
      location, legit_app_url, hash, rule_type, sensitive, logo_image_url
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
      $11::jsonb, $12::jsonb, $13, $14, $15, $16, $17, $18
    )
    RETURNING id, organization_id, section, identifier_type, identifier_value,
      match_type, status, added_by_type, added_by_id, added_at, updated_at,
      frequency, custom_time, timezone, next_run_at, last_run_at,
      platform_config, config, location, legit_app_url, hash, rule_type, sensitive, logo_image_url,
      removed_at, removed_by_id, version
  `
  const params = [
    input.organization_id,
    input.section,
    input.identifier_type,
    input.identifier_value.trim(),
    input.match_type,
    input.status,
    input.added_by_type,
    input.added_by_id ?? null,
    input.frequency,
    input.custom_time ?? null,
    JSON.stringify(input.platform_config ?? {}),
    JSON.stringify(input.config ?? {}),
    input.location ?? null,
    input.legit_app_url ?? null,
    input.hash ?? null,
    input.rule_type ?? null,
    input.sensitive ?? false,
    input.logo_image_url ?? null,
  ]
  const result = await pool.query(query, params)
  return result.rows[0] as HzCubexIdentifierRow
}

export interface UpdateIdentifierInput {
  identifier_value?: string
  match_type?: string
  status?: string
  frequency?: string
  custom_time?: string | null
  platform_config?: Record<string, unknown>
  config?: Record<string, unknown>
  location?: string | null
  legit_app_url?: string | null
  hash?: string | null
  rule_type?: string | null
  sensitive?: boolean
  logo_image_url?: string | null
}

/** Update one row in hz_cubex_identifiers by id. Returns the updated row or null. */
export async function updateHzCubexIdentifier(
  id: string,
  input: UpdateIdentifierInput
): Promise<HzCubexIdentifierRow | null> {
  const updates: string[] = ["updated_at = now()", "version = version + 1"]
  const params: unknown[] = []
  let idx = 1
  if (input.identifier_value !== undefined) {
    updates.push(`identifier_value = $${idx}`)
    params.push(input.identifier_value.trim())
    idx++
  }
  if (input.match_type !== undefined) {
    updates.push(`match_type = $${idx}`)
    params.push(input.match_type)
    idx++
  }
  if (input.status !== undefined) {
    updates.push(`status = $${idx}`)
    params.push(input.status)
    idx++
  }
  if (input.frequency !== undefined) {
    updates.push(`frequency = $${idx}`)
    params.push(input.frequency)
    idx++
  }
  if (input.custom_time !== undefined) {
    updates.push(`custom_time = $${idx}`)
    params.push(input.custom_time)
    idx++
  }
  if (input.platform_config !== undefined) {
    updates.push(`platform_config = $${idx}::jsonb`)
    params.push(JSON.stringify(input.platform_config))
    idx++
  }
  if (input.config !== undefined) {
    updates.push(`config = $${idx}::jsonb`)
    params.push(JSON.stringify(input.config))
    idx++
  }
  if (input.location !== undefined) {
    updates.push(`location = $${idx}`)
    params.push(input.location)
    idx++
  }
  if (input.legit_app_url !== undefined) {
    updates.push(`legit_app_url = $${idx}`)
    params.push(input.legit_app_url)
    idx++
  }
  if (input.hash !== undefined) {
    updates.push(`hash = $${idx}`)
    params.push(input.hash)
    idx++
  }
  if (input.rule_type !== undefined) {
    updates.push(`rule_type = $${idx}`)
    params.push(input.rule_type)
    idx++
  }
  if (input.sensitive !== undefined) {
    updates.push(`sensitive = $${idx}`)
    params.push(input.sensitive)
    idx++
  }
  if (input.logo_image_url !== undefined) {
    updates.push(`logo_image_url = $${idx}`)
    params.push(input.logo_image_url)
    idx++
  }
  if (params.length === 0) return null
  params.push(id)
  const query = `
    UPDATE hz_cubex_identifiers SET ${updates.join(", ")} WHERE id = $${idx} AND status <> 'REMOVED'
    RETURNING id, organization_id, section, identifier_type, identifier_value,
      match_type, status, added_by_type, added_by_id, added_at, updated_at,
      frequency, custom_time, timezone, next_run_at, last_run_at,
      platform_config, config, location, legit_app_url, hash, rule_type, sensitive, logo_image_url,
      removed_at, removed_by_id, version
  `
  const result = await pool.query(query, params)
  return (result.rows[0] as HzCubexIdentifierRow) ?? null
}

/** Hard delete one identifier by id. Returns true if a row was deleted. */
export async function deleteHzCubexIdentifier(id: string): Promise<boolean> {
  const result = await pool.query("DELETE FROM hz_cubex_identifiers WHERE id = $1", [id])
  return (result.rowCount ?? 0) > 0
}
