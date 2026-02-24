/**
 * Shared logic for which organization IDs to fetch when "All organizations"
 * is selected in the CubeX header (selectedOrganizations empty) vs when
 * specific org(s) are selected.
 *
 * Used by: Dashboard (via useThreats, useLeakCounts, workspace hooks),
 * Threats Hub, Workspace, Leaks, Breached Credentials, Submitted Threats.
 * Identifiers page does not use this (has its own "all orgs" logic).
 */

export type OrgWithId = { id: string }

/**
 * Returns the list of organization IDs to use for data fetching.
 * - When one or more orgs are selected in the header: returns those IDs.
 * - When none are selected (header shows "All organizations"): returns first org only (fast, single-org data).
 */
export function getOrgIdsToFetch(
  organizations: OrgWithId[],
  selectedOrganizations: string[]
): string[] {
  if (selectedOrganizations.length > 0) {
    return selectedOrganizations
  }
  return organizations[0] ? [organizations[0].id] : []
}
