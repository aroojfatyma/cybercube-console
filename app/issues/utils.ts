import type { Scan } from "./types"

/**
 * Only scans with a non-empty finding_score are treated as "actual issues"
 * for display and for all dashboard counts.
 */
export function scanHasScore(scan: Scan): boolean {
  const v = scan.finding_score
  return v != null && String(v).trim() !== ""
}
