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
