export type OrgGeoFields = {
  country?: string | string[]
  countries?: string[]
  region?: string | string[]
  regions?: string[]
  subRegions?: string | string[]
  sub_regions?: string | string[]
  industry?: string | string[]
  industries?: string[]
}

/** API may return a string or string[] for the same field — always normalize to string[]. */
export function asOrganizationStringArray(value: unknown): string[] {
  if (value == null) return []
  if (Array.isArray(value)) {
    return value.flatMap((item) => asOrganizationStringArray(item))
  }
  if (typeof value === "string") {
    const trimmed = value.trim()
    return trimmed ? [trimmed] : []
  }
  return []
}

export function getOrgCountries(org: OrgGeoFields): string[] {
  return asOrganizationStringArray(org.countries ?? org.country)
}

export function getOrgRegions(org: OrgGeoFields): string[] {
  return asOrganizationStringArray(org.regions ?? org.region)
}

export function getOrgSubRegions(org: OrgGeoFields): string[] {
  return asOrganizationStringArray(org.subRegions ?? org.sub_regions)
}

/** Regions column: main regions + sub-regions when API splits them. */
export function getOrgRegionsForDisplay(org: OrgGeoFields): string[] {
  return [...getOrgRegions(org), ...getOrgSubRegions(org)]
}

export function getOrgIndustries(org: OrgGeoFields): string[] {
  return asOrganizationStringArray(org.industries ?? org.industry)
}

function toOrganizationTableTagLabel(item: unknown): string {
  if (item == null) return ""
  if (typeof item === "string") return item.trim()
  if (typeof item === "number" || typeof item === "boolean") return String(item)
  if (typeof item === "object") {
    const record = item as Record<string, unknown>
    const candidates = [
      record.subscriptionName,
      record.subscription_name,
      record.name,
      record.domain,
      record.label,
      record.value,
      record.title,
    ]
    for (const candidate of candidates) {
      if (typeof candidate === "string" && candidate.trim()) return candidate.trim()
    }
  }
  return ""
}

/** Normalize list/table cell values (strings, domain objects, subscription refs). */
export function normalizeOrganizationTags(items: unknown[]): string[] {
  return items.map(toOrganizationTableTagLabel).filter(Boolean)
}

export function orgMatchesCountryFilter(org: OrgGeoFields, countryFilter: string[]): boolean {
  if (countryFilter.length === 0) return true
  return getOrgCountries(org).some((c) => countryFilter.includes(c))
}

export function orgMatchesRegionFilter(org: OrgGeoFields, regionFilter: string[]): boolean {
  if (regionFilter.length === 0) return true
  return getOrgRegions(org).some((r) => regionFilter.includes(r))
}

export function orgMatchesSubRegionFilter(org: OrgGeoFields, subRegionFilter: string[]): boolean {
  if (subRegionFilter.length === 0) return true
  return getOrgSubRegions(org).some((sr) => subRegionFilter.includes(sr))
}

export function orgMatchesIndustryFilter(org: OrgGeoFields, industryFilter: string[]): boolean {
  if (industryFilter.length === 0) return true
  return getOrgIndustries(org).some((i) => industryFilter.includes(i))
}

export function anyOrgMatchesGeoFilters(
  orgs: OrgGeoFields[],
  filters: {
    countryFilter: string[]
    regionFilter: string[]
    subRegionFilter: string[]
    industryFilter: string[]
  },
): boolean {
  if (orgs.length === 0) return false
  return orgs.some(
    (org) =>
      orgMatchesCountryFilter(org, filters.countryFilter) &&
      orgMatchesRegionFilter(org, filters.regionFilter) &&
      orgMatchesSubRegionFilter(org, filters.subRegionFilter) &&
      orgMatchesIndustryFilter(org, filters.industryFilter),
  )
}
