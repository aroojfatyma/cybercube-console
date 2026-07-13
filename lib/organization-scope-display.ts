import type { OrganizationSwitchItem } from "@/components/organization-switch-dialog"

export const ORG_SCOPE_MAX_VISIBLE_LOGOS = 3

function uniqueOrganizationsById(organizations: OrganizationSwitchItem[]): OrganizationSwitchItem[] {
  const seen = new Set<number>()
  const unique: OrganizationSwitchItem[] = []

  for (const organization of organizations) {
    if (seen.has(organization.id)) continue
    seen.add(organization.id)
    unique.push(organization)
  }

  return unique
}

export type OrganizationScopeDisplay = {
  scopedOrganizations: OrganizationSwitchItem[]
  totalCount: number
  isAllOrganizations: boolean
  visibleOrganizations: OrganizationSwitchItem[]
  overflowCount: number
  subtitle: string
}

export function resolveOrganizationScopeDisplay(
  organizations: OrganizationSwitchItem[],
  selectedIds: number[],
): OrganizationScopeDisplay {
  const isAllOrganizations = selectedIds.length === 0
  const uniqueSelectedIds = Array.from(new Set(selectedIds))

  const scopedOrganizations = uniqueOrganizationsById(
    isAllOrganizations
      ? organizations
      : uniqueSelectedIds
          .map((id) => organizations.find((org) => org.id === id))
          .filter((org): org is OrganizationSwitchItem => org != null),
  )

  const totalCount = scopedOrganizations.length
  const showOverflow = totalCount > ORG_SCOPE_MAX_VISIBLE_LOGOS
  const visibleOrganizations = showOverflow
    ? scopedOrganizations.slice(0, ORG_SCOPE_MAX_VISIBLE_LOGOS)
    : scopedOrganizations
  const overflowCount = showOverflow ? totalCount - visibleOrganizations.length : 0

  let subtitle: string
  if (isAllOrganizations) {
    subtitle = totalCount > 0 ? `All organizations (${totalCount})` : "All organizations"
  } else if (totalCount === 1) {
    subtitle = scopedOrganizations[0]?.name ?? `Org #${uniqueSelectedIds[0]}`
  } else if (totalCount > 1) {
    subtitle = `${totalCount} organizations`
  } else {
    subtitle = "Organizations"
  }

  return {
    scopedOrganizations,
    totalCount,
    isAllOrganizations,
    visibleOrganizations,
    overflowCount,
    subtitle,
  }
}
