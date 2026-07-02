import {
  findOrganizationBySelectedId,
  getResolvedNumericOrgId,
  type OrgWithNumericId,
} from "@/lib/cubex-org-ids"

export function isInternalStaffUserType(userType: string | null | undefined): boolean {
  const t = String(userType ?? "").toLowerCase()
  return t === "internal" || t === "system"
}

/** Internal users must pick one org when header has all orgs (0) or multiple (>1). */
export function internalCreditHeaderNeedsOrgPick(selectedOrganizations: number[]): boolean {
  return selectedOrganizations.length !== 1
}

/** Numeric org id when exactly one organization is selected in the header. */
export function resolveSingleHeaderOrgNumericId(
  selectedOrganizations: number[],
  organizations: OrgWithNumericId[],
): number | null {
  if (selectedOrganizations.length !== 1) return null
  const org = findOrganizationBySelectedId(organizations, selectedOrganizations[0])
  if (!org) return null
  const numericId = getResolvedNumericOrgId(org)
  return numericId != null && numericId >= 1 ? numericId : null
}

/** Organizations the user can pick for billing when header scope is ambiguous. */
export function organizationsForCreditBillingPick<T extends OrgWithNumericId>(
  selectedOrganizations: number[],
  organizations: T[],
): T[] {
  if (selectedOrganizations.length > 1) {
    return organizations.filter((org) => {
      const numericId = getResolvedNumericOrgId(org)
      return numericId != null && selectedOrganizations.includes(numericId)
    })
  }
  return organizations
}
