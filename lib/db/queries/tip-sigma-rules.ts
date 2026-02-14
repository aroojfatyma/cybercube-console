import pool from "@/lib/db/connection"

export interface TipSigmaRule {
  id: string
  title: string | null
  description: string | null
  logsource: string | null
  level: string | null
  author: string | null
  tags: string[]
  detection: unknown
  reference: string[]
  raw_yaml: string | null
  date_added: string | null
  ingested_at: Date
  updated_at: Date
  is_active: boolean
}

export interface SigmaRuleFilters {
  logsource?: string
  level?: string
  keyword?: string
}

export interface SigmaRuleSortOptions {
  field: string
  direction: "asc" | "desc"
}

export async function getTipSigmaRulesWithFilters(
  filters: SigmaRuleFilters = {},
  sort: SigmaRuleSortOptions = { field: "date_added", direction: "desc" },
  limit: number = 25,
  offset: number = 0
): Promise<TipSigmaRule[]> {
  const conditions: string[] = ["is_active = true"]
  const params: unknown[] = []
  let paramIndex = 1

  if (filters.logsource && filters.logsource !== "all") {
    conditions.push(`logsource = $${paramIndex}`)
    params.push(filters.logsource)
    paramIndex++
  }
  if (filters.level && filters.level !== "all") {
    conditions.push(`LOWER(level) = LOWER($${paramIndex})`)
    params.push(filters.level)
    paramIndex++
  }
  if (filters.keyword) {
    const keyword = `%${filters.keyword.toLowerCase()}%`
    conditions.push(`(
        LOWER(title) LIKE $${paramIndex} OR
        LOWER(description) LIKE $${paramIndex} OR
        LOWER(author) LIKE $${paramIndex} OR
        EXISTS (
          SELECT 1 FROM jsonb_array_elements_text(tags) AS tag
          WHERE LOWER(tag) LIKE $${paramIndex}
        )
      )`)
    params.push(keyword)
    paramIndex++
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""

  let orderByClause = ""
  switch (sort.field) {
    case "title":
      orderByClause = `ORDER BY LOWER(title) ${sort.direction.toUpperCase()}`
      break
    case "logsource":
      orderByClause = `ORDER BY LOWER(logsource) ${sort.direction.toUpperCase()}`
      break
    case "level":
      orderByClause = `ORDER BY 
          CASE LOWER(level)
            WHEN 'critical' THEN 5
            WHEN 'high' THEN 4
            WHEN 'medium' THEN 3
            WHEN 'low' THEN 2
            WHEN 'informational' THEN 1
            ELSE 0
          END ${sort.direction === "asc" ? "ASC" : "DESC"}`
      break
    case "author":
      orderByClause = `ORDER BY LOWER(author) ${sort.direction.toUpperCase()}`
      break
    case "date_added":
    default:
      orderByClause = `ORDER BY 
          CASE WHEN date_added = 'N/A' THEN 1 ELSE 0 END,
          date_added ${sort.direction.toUpperCase()} NULLS LAST`
      break
  }

  const query = `
      SELECT id, title, description, logsource, level, author,
        tags, detection, reference, raw_yaml, date_added,
        ingested_at, updated_at, is_active
      FROM tip_sigma_rules
      ${whereClause}
      ${orderByClause}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `
  params.push(limit, offset)

  const result = await pool.query(query, params)
  return result.rows.map((row: Record<string, unknown>) => ({
    ...row,
    tags: Array.isArray(row.tags) ? row.tags : [],
    reference: Array.isArray(row.reference) ? row.reference : [],
  })) as TipSigmaRule[]
}

export async function getTipSigmaRulesCountWithFilters(
  filters: SigmaRuleFilters = {}
): Promise<number> {
  const conditions: string[] = ["is_active = true"]
  const params: unknown[] = []
  let paramIndex = 1

  if (filters.logsource && filters.logsource !== "all") {
    conditions.push(`logsource = $${paramIndex}`)
    params.push(filters.logsource)
    paramIndex++
  }
  if (filters.level && filters.level !== "all") {
    conditions.push(`LOWER(level) = LOWER($${paramIndex})`)
    params.push(filters.level)
    paramIndex++
  }
  if (filters.keyword) {
    const keyword = `%${filters.keyword.toLowerCase()}%`
    conditions.push(`(
        LOWER(title) LIKE $${paramIndex} OR
        LOWER(description) LIKE $${paramIndex} OR
        LOWER(author) LIKE $${paramIndex} OR
        EXISTS (
          SELECT 1 FROM jsonb_array_elements_text(tags) AS tag
          WHERE LOWER(tag) LIKE $${paramIndex}
        )
      )`)
    params.push(keyword)
    paramIndex++
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""
  const query = `SELECT COUNT(*) as count FROM tip_sigma_rules ${whereClause}`
  const result = await pool.query(query, params)
  return parseInt(String(result.rows[0]?.count), 10)
}

export async function getUniqueLogsources(): Promise<string[]> {
  const result = await pool.query(
    `SELECT DISTINCT logsource FROM tip_sigma_rules
       WHERE is_active = true AND logsource IS NOT NULL AND TRIM(logsource) <> ''
       ORDER BY logsource ASC`
  )
  return result.rows.map((row) => row.logsource).filter(Boolean) as string[]
}

export async function getUniqueLevels(): Promise<string[]> {
  const result = await pool.query(
    `SELECT level FROM (
         SELECT DISTINCT level FROM tip_sigma_rules
         WHERE is_active = true AND level IS NOT NULL AND TRIM(level) <> ''
       ) AS distinct_levels
       ORDER BY CASE LOWER(level)
         WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3
         WHEN 'low' THEN 4 WHEN 'informational' THEN 5 ELSE 6 END, level ASC`
  )
  return result.rows.map((row) => row.level).filter(Boolean) as string[]
}

export async function getTipSigmaRuleById(id: string): Promise<TipSigmaRule | null> {
  const result = await pool.query(
    `SELECT id, title, description, logsource, level, author,
        tags, detection, reference, raw_yaml, date_added,
        ingested_at, updated_at, is_active
       FROM tip_sigma_rules WHERE id = $1 AND is_active = true`,
    [id]
  )
  if (result.rows.length === 0) return null
  const row = result.rows[0] as Record<string, unknown>
  return {
    ...row,
    tags: Array.isArray(row.tags) ? row.tags : [],
    reference: Array.isArray(row.reference) ? row.reference : [],
  } as TipSigmaRule
}
