/**
 * Shared logic for which organization IDs to fetch when "All organizations"
 * is selected in the CubeX header (selectedOrganizations empty) vs when
 * specific org(s) are selected.
 *
 * Used by: Dashboard (via useThreats, useLeakCounts, workspace hooks),
 * Threats Hub, Workspace, Leaks, Breached Credentials, Submitted Threats.
 * Identifiers page does not use this (has its own "all orgs" logic).
 */

export type OrgWithNumericId = { id: string; numericId?: number }

export function getResolvedNumericOrgId(org: OrgWithNumericId): number | null {
  const numericId = org.numericId ?? Number(org.id)
  return Number.isFinite(numericId) ? numericId : null
}

export function matchesSelectedOrganization(
  org: OrgWithNumericId,
  selectedOrganizations: number[]
): boolean {
  const numericId = getResolvedNumericOrgId(org)
  return numericId != null && selectedOrganizations.includes(numericId)
}

export function findOrganizationBySelectedId<T extends OrgWithNumericId>(
  organizations: T[],
  selectedOrganizationId: number
): T | undefined {
  return organizations.find((org) => getResolvedNumericOrgId(org) === selectedOrganizationId)
}

/**
 * Returns the numeric organization ID for use in workspace GET endpoints (e.g. /domain-watch/impersonated-domains/organization/:organizationId).
 * Use this so the backend receives a numeric id in the path for tabs/section data.
 */
export function getNumericOrgId(
  organizations: OrgWithNumericId[],
  orgIdHash: string
): number | null {
  const org = organizations.find((o) => o.id === orgIdHash)
  return org ? getResolvedNumericOrgId(org) : null
}

/**
 * Returns the list of organization IDs to use for data fetching.
 * - When one or more orgs are selected in the header: returns those IDs.
 * - When none are selected (header shows "All organizations"): returns first org only (fast, single-org data).
 */
export function getOrgIdsToFetch(
  organizations: OrgWithNumericId[],
  selectedOrganizations: number[]
): string[] {
  if (selectedOrganizations.length > 0) {
    return selectedOrganizations
      .map((selectedOrganizationId) => findOrganizationBySelectedId(organizations, selectedOrganizationId)?.id ?? null)
      .filter((orgId): orgId is string => orgId != null)
  }
  return organizations[0] ? [organizations[0].id] : []
}

/** All org UUIDs from the current scoped organization list (e.g. active subscription). */
export function getAllOrganizationIds(organizations: OrgWithNumericId[]): string[] {
  return organizations
    .map((organization) => organization.id)
    .filter((organizationId): organizationId is string => Boolean(organizationId))
}

/** Comma-separated org_id values for dashboard/BFF queries.
 * Empty string means “all accessible orgs” — callers must omit `org_id` on the request.
 * Prefer omitting the param over expanding every org id when the header is “All organizations”.
 */
export function buildOrganizationScopeKey(
  organizations: OrgWithNumericId[],
  selectedOrganizations: number[],
  options?: { useAllWhenEmpty?: boolean },
): string {
  if (selectedOrganizations.length > 0) {
    const ids = [
      ...new Set(
        selectedOrganizations
          .map((selectedId) => findOrganizationBySelectedId(organizations, selectedId)?.id ?? null)
          .filter((orgId): orgId is string => orgId != null),
      ),
    ].sort()
    return ids.join(",")
  }

  // Deprecated path: expanding all ids creates huge URLs. Prefer "".
  if (options?.useAllWhenEmpty) {
    return getAllOrganizationIds(organizations).sort().join(",")
  }

  return ""
}

/** Drop selected org ids that are not in the current scoped organization list. */
export function filterSelectedOrganizationsToScope(
  organizations: OrgWithNumericId[],
  selectedOrganizations: number[],
): number[] {
  const validNumericIds = new Set(
    organizations
      .map((organization) => getResolvedNumericOrgId(organization))
      .filter((organizationId): organizationId is number => organizationId != null),
  )
  return selectedOrganizations.filter((organizationId) => validNumericIds.has(organizationId))
}

/** Match org by UUID or numeric id (API may return organizationId: 67). */
export function findOrganizationByEntityId<T extends OrgWithNumericId>(
  organizations: T[],
  entityId?: string | number | null,
): T | undefined {
  if (entityId == null || entityId === "") return undefined
  const normalized = String(entityId).trim()
  if (!normalized) return undefined

  return organizations.find((org) => {
    if (org.id === normalized) return true
    const numericId = getResolvedNumericOrgId(org)
    return numericId != null && String(numericId) === normalized
  })
}

export function resolveOrganizationUuid(
  organizations: OrgWithNumericId[],
  entityId?: string | number | null,
): string | null {
  return findOrganizationByEntityId(organizations, entityId)?.id ?? null
}
