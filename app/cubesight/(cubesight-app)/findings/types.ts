/**
 * Shape returned by GET /scans API (list and detail).
 */
export type ScanFinding = {
  host?: string
  url?: string
  /** Top-level CVE id (jobs-server filter / some payloads). */
  cve_id?: string
  disclosure?: { cve_id?: string; [key: string]: unknown }
  info?: {
    name?: string
    severity?: string
    description?: string
    impact?: string
    remediation?: string
    tags?: string[]
    classification?: Record<string, unknown>
  }
  type?: string
  [key: string]: unknown
}

/** Taxonomy payload embedded in scan API response (issues_taxonomy). */
export type IssuesTaxonomy = {
  id: number
  issue_key: string
  issue_name: string
  exposure_vector?: string
  asset_input?: string
  issue_type?: string
  severity?: string
  source_sheet?: string
  exposure_domain?: string
  impact?: {
    details?: string
    summary?: string
  }
  remediation?: {
    steps?: string[]
    summary?: string
    validation_steps?: string[]
  }
  scan?: {
    template?: string | null
    repo_root?: string
    templates?: string[] | null
    scanmethod?: string
    mapping_note?: string | null
  }
  scan_mapping?: {
    templates?: string[]
    matched_by?: string | null
  }
  createdAt?: string
  updatedAt?: string
}

export type Scan = {
  id: number
  orgId: number
  asset_type: string
  asset_value: string
  asset_id: number
  template: string
  issue_key: string
  status: string
  findings: ScanFinding[] | null
  finding_score: string | null
  severity?: string | null
  error: string | null
  /** Internal-only: "manual" when created via manual issue flow; not sent to client. */
  source?: string | null
  startedAt: string
  completedAt: string | null
  createdAt: string
  updatedAt: string
  issues_taxonomy?: IssuesTaxonomy | null
}

/**
 * Shape returned by GET /issues API (list and detail).
 * Main row fields: id, issue_key, issue_name, severity, issue_type, exposure_vector, exposure_domain, asset_input, createdAt, updatedAt.
 * Detail-only: impact, remediation, scan, scan_mapping, source_sheet.
 */
export type ApiIssue = {
  id: number
  issue_key: string
  issue_name: string
  exposure_vector: string
  asset_input: string
  issue_type: string
  severity: string
  source_sheet?: string
  exposure_domain: string
  impact?: {
    details?: string
    summary?: string
  }
  remediation?: {
    steps?: string[]
    summary?: string
    validation_steps?: string[]
  }
  scan?: {
    template?: string | null
    repo_root?: string
    templates?: string[] | null
    scanmethod?: string
    mapping_note?: string | null
  }
  scan_mapping?: {
    matched_by?: string | null
    template_id?: string
    template_name?: string
    templates?: string[]
  }
  createdAt?: string
  updatedAt?: string
}
