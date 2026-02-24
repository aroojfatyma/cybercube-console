/**
 * Queries for hz_cubex_on_demand_requests only.
 * Does not touch hz_cubex_on_demand_audit_log or any other table.
 */

import pool from "@/lib/db/connection"

export interface HzCubexOnDemandRequestRow {
  id: string
  organization_id: string
  type: string
  priority: string
  status: string
  requested_by: string
  requested_by_id: string | null
  assigned_to_id: string | null
  notes: string | null
  requested_at: string
  in_process_at: string | null
  completed_at: string | null
  created_at: string
  updated_at: string
  email_body: string | null
  url: string | null
  url_context: string | null
  description: string | null
  content_attachments: unknown
  executive_summary: string | null
  technical_observations: string | null
  verdict: string | null
  severity: string | null
  indicators: unknown
  findings_attachments: unknown
  removed_at: string | null
  removed_by_id: string | null
}

export interface ListOnDemandFilters {
  organizationId?: string
  organizationIds?: string[]
  status?: string
  type?: string
  priority?: string
  search?: string
}

/** UI-facing request shape (camelCase). organization left for frontend to resolve from org list. */
export interface OnDemandRequestUi {
  id: string
  type: string
  organization?: string
  orgId: string
  priority: string
  status: string
  requestedBy: string
  dateCreated: string
  requestedAt: string
  inProgressAt: string
  completedAt: string
  content: {
    email?: string
    url?: string
    context?: string
    description?: string
    attachments: Array<{ name: string; kind: string }>
  }
  findings: {
    executiveSummary?: string
    technicalObservations?: string
    indicatorsStructured: { domains: string[]; urls: string[]; ips: string[]; hashes: string[]; emails: string[] }
    verdict?: string
    severity?: string
    attachments: Array<{ name: string; kind: string }>
  }
  notes?: string
}

function dbTypeToUi(t: string): string {
  const u = (t || "").toUpperCase()
  if (u === "EMAIL") return "Email"
  if (u === "FILE") return "File"
  if (u === "URL") return "URL"
  if (u === "IMAGE") return "Image"
  if (u === "CUSTOM") return "Custom"
  return t || "Custom"
}

function dbStatusToUi(s: string): string {
  const u = (s || "").toUpperCase()
  if (u === "REQUESTED") return "Requested"
  if (u === "IN_PROCESS") return "In Process"
  if (u === "COMPLETED") return "Completed"
  return s || "Requested"
}

function dbPriorityToUi(p: string): string {
  const u = (p || "").toUpperCase()
  if (u === "LOW") return "Low"
  if (u === "MEDIUM") return "Medium"
  if (u === "HIGH") return "High"
  return p || "Medium"
}

const defaultIndicators = { domains: [] as string[], urls: [], ips: [], hashes: [], emails: [] }

function parseIndicators(v: unknown): typeof defaultIndicators {
  if (v == null || typeof v !== "object") return defaultIndicators
  const o = v as Record<string, unknown>
  return {
    domains: Array.isArray(o.domains) ? o.domains.map(String) : [],
    urls: Array.isArray(o.urls) ? o.urls.map(String) : [],
    ips: Array.isArray(o.ips) ? o.ips.map(String) : [],
    hashes: Array.isArray(o.hashes) ? o.hashes.map(String) : [],
    emails: Array.isArray(o.emails) ? o.emails.map(String) : [],
  }
}

function parseAttachments(v: unknown): Array<{ name: string; kind: string }> {
  if (!Array.isArray(v)) return []
  return v.map((a) => {
    const x = a as Record<string, unknown>
    return {
      name: typeof x.name === "string" ? x.name : "",
      kind: typeof x.kind === "string" ? x.kind : "File",
    }
  })
}

/** Normalize DB date (Date or ISO string) to YYYY-MM-DD. */
function toDateString(v: string | Date | null | undefined): string {
  if (v == null) return "--"
  if (typeof v === "string") return v.slice(0, 10)
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  return "--"
}

/** Single place: DB row → UI shape. */
export function rowToUi(row: HzCubexOnDemandRequestRow): OnDemandRequestUi {
  const contentAttachments = parseAttachments(row.content_attachments)
  const findingsAttachments = parseAttachments(row.findings_attachments)
  const indicators = parseIndicators(row.indicators)
  const requestedAt = toDateString(row.requested_at) !== "--" ? toDateString(row.requested_at) : toDateString(row.created_at)
  const dateCreated = toDateString(row.created_at) !== "--" ? toDateString(row.created_at) : requestedAt
  return {
    id: row.id,
    type: dbTypeToUi(row.type),
    orgId: row.organization_id,
    priority: dbPriorityToUi(row.priority),
    status: dbStatusToUi(row.status),
    requestedBy: row.requested_by,
    dateCreated,
    requestedAt,
    inProgressAt: toDateString(row.in_process_at),
    completedAt: toDateString(row.completed_at),
    content: {
      email: row.email_body ?? undefined,
      url: row.url ?? undefined,
      context: row.url_context ?? undefined,
      description: row.description ?? undefined,
      attachments: contentAttachments,
    },
    findings: {
      executiveSummary: row.executive_summary ?? undefined,
      technicalObservations: row.technical_observations ?? undefined,
      indicatorsStructured: indicators,
      verdict: row.verdict ?? undefined,
      severity: row.severity ?? undefined,
      attachments: findingsAttachments,
    },
    notes: row.notes ?? undefined,
  }
}

function uiTypeToDb(v: string): string {
  const u = (v || "").toUpperCase()
  if (["EMAIL", "FILE", "URL", "IMAGE", "CUSTOM"].includes(u)) return u
  return "CUSTOM"
}

function uiStatusToDb(v: string): string {
  const u = (String(v || "").toLowerCase()).replace(/\s+/g, "_")
  if (u === "requested") return "REQUESTED"
  if (u === "in_process" || u === "in process") return "IN_PROCESS"
  if (u === "completed") return "COMPLETED"
  return "REQUESTED"
}

function uiPriorityToDb(v: string): string {
  const u = (v || "").toUpperCase()
  if (["LOW", "MEDIUM", "HIGH"].includes(u)) return u
  return "MEDIUM"
}

export async function listHzCubexOnDemandRequests(
  filters: ListOnDemandFilters
): Promise<HzCubexOnDemandRequestRow[]> {
  const conditions: string[] = ["(removed_at IS NULL)"]
  const params: unknown[] = []
  let idx = 1

  if (Array.isArray(filters.organizationIds) && filters.organizationIds.length > 0) {
    const normalized = filters.organizationIds.map((id) => String(id).replace(/-/g, "").toLowerCase())
    conditions.push(`replace(lower(organization_id::text), '-', '') = ANY($${idx}::text[])`)
    params.push(normalized)
    idx++
  } else if (filters.organizationId) {
    const norm = String(filters.organizationId).replace(/-/g, "").toLowerCase()
    conditions.push(`replace(lower(organization_id::text), '-', '') = $${idx}`)
    params.push(norm)
    idx++
  }

  if (filters.status && filters.status !== "all") {
    conditions.push(`status = $${idx}`)
    params.push(uiStatusToDb(filters.status))
    idx++
  }
  if (filters.type && filters.type !== "all") {
    conditions.push(`type = $${idx}`)
    params.push(uiTypeToDb(filters.type))
    idx++
  }
  if (filters.priority && filters.priority !== "all") {
    conditions.push(`priority = $${idx}`)
    params.push(uiPriorityToDb(filters.priority))
    idx++
  }
  if (filters.search && String(filters.search).trim()) {
    const term = `%${String(filters.search).trim()}%`
    conditions.push(
      `(id::text ILIKE $${idx} OR email_body ILIKE $${idx} OR url ILIKE $${idx} OR description ILIKE $${idx} OR executive_summary ILIKE $${idx})`
    )
    params.push(term)
    idx++
  }

  const query = `
    SELECT id, organization_id, type, priority, status, requested_by, requested_by_id, assigned_to_id,
           notes, requested_at, in_process_at, completed_at, created_at, updated_at,
           email_body, url, url_context, description, content_attachments,
           executive_summary, technical_observations, verdict, severity, indicators, findings_attachments,
           removed_at, removed_by_id
    FROM hz_cubex_on_demand_requests
    WHERE ${conditions.join(" AND ")}
    ORDER BY requested_at DESC
  `
  const result = await pool.query(query, params)
  return result.rows as HzCubexOnDemandRequestRow[]
}

export async function getHzCubexOnDemandRequestById(
  id: string
): Promise<HzCubexOnDemandRequestRow | null> {
  const result = await pool.query(
    `SELECT id, organization_id, type, priority, status, requested_by, requested_by_id, assigned_to_id,
            notes, requested_at, in_process_at, completed_at, created_at, updated_at,
            email_body, url, url_context, description, content_attachments,
            executive_summary, technical_observations, verdict, severity, indicators, findings_attachments,
            removed_at, removed_by_id
     FROM hz_cubex_on_demand_requests
     WHERE id = $1 AND removed_at IS NULL`,
    [id]
  )
  const row = result.rows[0]
  return (row as HzCubexOnDemandRequestRow) ?? null
}

export interface CreateOnDemandInput {
  organization_id: string
  type: string
  priority?: string
  requested_by: string
  requested_by_id?: string | null
  notes?: string | null
  email_body?: string | null
  url?: string | null
  url_context?: string | null
  description?: string | null
  content_attachments?: unknown
}

export async function createHzCubexOnDemandRequest(
  input: CreateOnDemandInput
): Promise<HzCubexOnDemandRequestRow> {
  const type = uiTypeToDb(input.type)
  const priority = uiPriorityToDb(input.priority ?? "MEDIUM")
  const attachments = Array.isArray(input.content_attachments) ? input.content_attachments : []

  const result = await pool.query(
    `INSERT INTO hz_cubex_on_demand_requests (
       organization_id, type, priority, status, requested_by, requested_by_id, notes,
       email_body, url, url_context, description, content_attachments
     ) VALUES ($1, $2, $3, 'REQUESTED', $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING id, organization_id, type, priority, status, requested_by, requested_by_id, assigned_to_id,
               notes, requested_at, in_process_at, completed_at, created_at, updated_at,
               email_body, url, url_context, description, content_attachments,
               executive_summary, technical_observations, verdict, severity, indicators, findings_attachments,
               removed_at, removed_by_id`,
    [
      input.organization_id,
      type,
      priority,
      input.requested_by,
      input.requested_by_id ?? null,
      input.notes ?? null,
      input.email_body ?? null,
      input.url ?? null,
      input.url_context ?? null,
      input.description ?? null,
      JSON.stringify(attachments),
    ]
  )
  return result.rows[0] as HzCubexOnDemandRequestRow
}

export interface UpdateOnDemandInput {
  status?: string
  in_process_at?: string | null
  completed_at?: string | null
  executive_summary?: string | null
  technical_observations?: string | null
  verdict?: string | null
  severity?: string | null
  indicators?: unknown
  findings_attachments?: unknown
  assigned_to_id?: string | null
}

export async function updateHzCubexOnDemandRequest(
  id: string,
  input: UpdateOnDemandInput
): Promise<HzCubexOnDemandRequestRow | null> {
  const updates: string[] = []
  const params: unknown[] = []
  let idx = 1

  if (input.status !== undefined) {
    updates.push(`status = $${idx}`)
    params.push(uiStatusToDb(input.status))
    idx++
  }
  if (input.in_process_at !== undefined) {
    updates.push(`in_process_at = $${idx}`)
    params.push(input.in_process_at)
    idx++
  }
  if (input.completed_at !== undefined) {
    updates.push(`completed_at = $${idx}`)
    params.push(input.completed_at)
    idx++
  }
  if (input.executive_summary !== undefined) {
    updates.push(`executive_summary = $${idx}`)
    params.push(input.executive_summary)
    idx++
  }
  if (input.technical_observations !== undefined) {
    updates.push(`technical_observations = $${idx}`)
    params.push(input.technical_observations)
    idx++
  }
  if (input.verdict !== undefined) {
    updates.push(`verdict = $${idx}`)
    params.push(input.verdict)
    idx++
  }
  if (input.severity !== undefined) {
    updates.push(`severity = $${idx}`)
    params.push(input.severity)
    idx++
  }
  if (input.indicators !== undefined) {
    updates.push(`indicators = $${idx}`)
    params.push(JSON.stringify(input.indicators))
    idx++
  }
  if (input.findings_attachments !== undefined) {
    updates.push(`findings_attachments = $${idx}`)
    params.push(
      Array.isArray(input.findings_attachments)
        ? JSON.stringify(input.findings_attachments)
        : "[]"
    )
    idx++
  }
  if (input.assigned_to_id !== undefined) {
    updates.push(`assigned_to_id = $${idx}`)
    params.push(input.assigned_to_id)
    idx++
  }

  if (updates.length === 0) return null

  updates.push(`updated_at = now()`)
  params.push(id)

  const query = `
    UPDATE hz_cubex_on_demand_requests
    SET ${updates.join(", ")}
    WHERE id = $${idx} AND removed_at IS NULL
    RETURNING id, organization_id, type, priority, status, requested_by, requested_by_id, assigned_to_id,
              notes, requested_at, in_process_at, completed_at, created_at, updated_at,
              email_body, url, url_context, description, content_attachments,
              executive_summary, technical_observations, verdict, severity, indicators, findings_attachments,
              removed_at, removed_by_id
  `
  const result = await pool.query(query, params)
  const row = result.rows[0]
  return (row as HzCubexOnDemandRequestRow) ?? null
}

/** Hard delete (no soft delete). Returns true if a row was deleted. */
export async function deleteHzCubexOnDemandRequest(id: string): Promise<boolean> {
  const result = await pool.query(
    "DELETE FROM hz_cubex_on_demand_requests WHERE id = $1 AND removed_at IS NULL",
    [id]
  )
  return (result.rowCount ?? 0) > 0
}
