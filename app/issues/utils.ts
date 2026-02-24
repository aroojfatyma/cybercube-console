import type { Scan } from "./types"

/**
 * Single source of truth: only scans with a non-empty finding_score count as "issues".
 * Used on the Issues page (list + counts) and in all dashboard hooks (severity, issue type, key metrics).
 * Every issue count everywhere must be based on scans filtered by this.
 */
export function scanHasScore(scan: Scan): boolean {
  const v = scan.finding_score
  return v != null && String(v).trim() !== ""
}
