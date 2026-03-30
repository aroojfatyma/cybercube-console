/**
 * Build scans API org_id query (comma-separated numeric IDs), aligned with CubeSight assets organization_id.
 * Jobs-server has no subscription context; omitting org_id returns every org in the DB, so we always pass
 * explicit IDs for the user's subscription when listing findings.
 */

export type FindingsOrgRecord = {
  id: string | number
  /** Numeric org id used by jobs-server nuclei_scans.orgId */
  numericId?: number
}

/** Sorted unique numeric org IDs for the subscription list (for API org_id when "all organizations"). */
export function subscriptionNumericOrgIds(organizations: FindingsOrgRecord[]): number[] {
  const seen = new Set<number>()
  for (const o of organizations) {
    if (o.numericId != null && Number.isInteger(o.numericId) && o.numericId >= 1) {
      seen.add(o.numericId)
      continue
    }
    const n = Number(o.id)
    if (Number.isInteger(n) && n >= 1) seen.add(n)
  }
  return [...seen].sort((a, b) => a - b)
}

/**
 * Comma-separated sorted numeric IDs for GET /api/scans?org_id=...
 * - No CubeSight selection → all subscription orgs (like passing explicit organization_id list for assets).
 * - Some orgs selected → only those (resolved to numeric ids).
 */
export function getFindingsOrgQueryKey(
  organizations: FindingsOrgRecord[],
  selectedOrganizations: (number | string)[]
): string {
  if (selectedOrganizations.length > 0) {
    const seen = new Set<number>()
    for (const selectedId of selectedOrganizations) {
      const org = organizations.find(
        (o) => o.numericId === selectedId || String(o.id) === String(selectedId)
      )
      const fromOrg =
        org?.numericId ??
        (typeof selectedId === "number" && Number.isFinite(selectedId) ? selectedId : NaN)
      if (Number.isInteger(fromOrg) && (fromOrg as number) >= 1) {
        seen.add(fromOrg as number)
        continue
      }
      const n = Number(selectedId)
      if (Number.isInteger(n) && n >= 1) seen.add(n)
    }
    return [...seen].sort((a, b) => a - b).join(",")
  }
  return subscriptionNumericOrgIds(organizations).join(",")
}
