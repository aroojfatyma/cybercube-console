import pool from "@/lib/db/connection"

export interface TipYaraRule {
  id: string
  rule_name: string | null
  description: string | null
  author: string | null
  strings: string[]
  condition: string | null
  reference: string[]
  category: string | null
  raw_yar: string | null
  date_added: string | null
  ingested_at: Date
  updated_at: Date
  is_active: boolean
}

export interface YaraRuleFilters {
  category?: string
  author?: string
  keyword?: string
}

export interface YaraRuleSortOptions {
  field: string
  direction: "asc" | "desc"
}

export async function getTipYaraRulesWithFilters(
  filters: YaraRuleFilters = {},
  sort: YaraRuleSortOptions = { field: "date_added", direction: "desc" },
  limit: number = 25,
  offset: number = 0
): Promise<TipYaraRule[]> {
  const conditions: string[] = ["is_active = true"]
  const params: unknown[] = []
  let paramIndex = 1

  if (filters.category && filters.category !== "all") {
    conditions.push(`category = $${paramIndex}`)
    params.push(filters.category)
    paramIndex++
  }
  if (filters.author && filters.author !== "all") {
    conditions.push(`author = $${paramIndex}`)
    params.push(filters.author)
    paramIndex++
  }
  if (filters.keyword) {
    const keyword = `%${filters.keyword.toLowerCase()}%`
    conditions.push(`(
        LOWER(rule_name) LIKE $${paramIndex} OR
        LOWER(description) LIKE $${paramIndex} OR
        LOWER(author) LIKE $${paramIndex}
      )`)
    params.push(keyword)
    paramIndex++
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""

  let orderByClause = ""
  switch (sort.field) {
    case "rule_name":
      orderByClause = `ORDER BY LOWER(rule_name) ${sort.direction.toUpperCase()}`
      break
    case "category":
      orderByClause = `ORDER BY LOWER(category) ${sort.direction.toUpperCase()}`
      break
    case "author":
      orderByClause = `ORDER BY LOWER(author) ${sort.direction.toUpperCase()}`
      break
    case "strings":
      orderByClause = `ORDER BY array_length(strings, 1) ${sort.direction.toUpperCase()} NULLS LAST`
      break
    case "date_added":
    default:
      orderByClause = `ORDER BY
          CASE WHEN date_added = 'N/A' THEN 1 ELSE 0 END,
          date_added ${sort.direction.toUpperCase()} NULLS LAST`
      break
  }

  const query = `
      SELECT id, rule_name, description, author, strings, condition,
        reference, category, raw_yar, date_added,
        ingested_at, updated_at, is_active
      FROM tip_yara_rules
      ${whereClause}
      ${orderByClause}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `
  params.push(limit, offset)

  const result = await pool.query(query, params)
  return result.rows.map((row: Record<string, unknown>) => ({
    ...row,
    strings: Array.isArray(row.strings) ? row.strings : [],
    reference: Array.isArray(row.reference) ? row.reference : [],
  })) as TipYaraRule[]
}

export async function getTipYaraRulesCountWithFilters(
  filters: YaraRuleFilters = {}
): Promise<number> {
  const conditions: string[] = ["is_active = true"]
  const params: unknown[] = []
  let paramIndex = 1

  if (filters.category && filters.category !== "all") {
    conditions.push(`category = $${paramIndex}`)
    params.push(filters.category)
    paramIndex++
  }
  if (filters.author && filters.author !== "all") {
    conditions.push(`author = $${paramIndex}`)
    params.push(filters.author)
    paramIndex++
  }
  if (filters.keyword) {
    const keyword = `%${filters.keyword.toLowerCase()}%`
    conditions.push(`(
        LOWER(rule_name) LIKE $${paramIndex} OR
        LOWER(description) LIKE $${paramIndex} OR
        LOWER(author) LIKE $${paramIndex}
      )`)
    params.push(keyword)
    paramIndex++
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""
  const query = `SELECT COUNT(*) as count FROM tip_yara_rules ${whereClause}`
  const result = await pool.query(query, params)
  return parseInt(String(result.rows[0]?.count), 10)
}

export async function getUniqueCategories(): Promise<string[]> {
  const result = await pool.query(
    `SELECT DISTINCT category FROM tip_yara_rules
       WHERE is_active = true AND category IS NOT NULL AND category <> ''
       ORDER BY category ASC`
  )
  return result.rows.map((row) => row.category) as string[]
}

export async function getUniqueAuthors(): Promise<string[]> {
  const result = await pool.query(
    `SELECT DISTINCT author FROM tip_yara_rules
       WHERE is_active = true AND author IS NOT NULL AND author <> ''
       ORDER BY author ASC`
  )
  return result.rows.map((row) => row.author) as string[]
}

export async function getTipYaraRuleById(id: string): Promise<TipYaraRule | null> {
  const result = await pool.query(
    `SELECT id, rule_name, description, author, strings, condition,
        reference, category, raw_yar, date_added,
        ingested_at, updated_at, is_active
       FROM tip_yara_rules WHERE id = $1 AND is_active = true`,
    [id]
  )
  if (result.rows.length === 0) return null
  const row = result.rows[0] as Record<string, unknown>
  return {
    ...row,
    strings: Array.isArray(row.strings) ? row.strings : [],
    reference: Array.isArray(row.reference) ? row.reference : [],
  } as TipYaraRule
}
