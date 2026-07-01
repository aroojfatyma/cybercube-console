import type { CubeIntelNotificationConditions } from "@/types/notification-center"

export type CubeIntelConditionFilter = {
  id: string
  label: string
  values: string[]
}

function normalizeList(value?: string[] | string): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value.filter(Boolean)
  return [value].filter(Boolean)
}

export function getCubeIntelConditionFilters(
  conditions?: CubeIntelNotificationConditions,
): CubeIntelConditionFilter[] {
  if (!conditions) return []

  const filters: CubeIntelConditionFilter[] = []
  const countries = normalizeList(
    conditions.adversaryClaim?.countries ?? conditions.countries ?? conditions.country,
  )
  const industries = normalizeList(
    conditions.adversaryClaim?.industries ?? conditions.industries ?? conditions.industry,
  )
  const regions = normalizeList(
    conditions.adversaryClaim?.regions ?? conditions.regions ?? conditions.region,
  )
  const adversaryTerms = normalizeList(
    conditions.adversaryClaim?.textTerms ?? conditions.textTerms ?? conditions.terms,
  )
  const newsTerms = normalizeList(conditions.news?.textTerms)
  const cveVendors = normalizeList(conditions.cve?.vendors)
  const cveProducts = normalizeList(conditions.cve?.products)

  if (countries.length) filters.push({ id: "countries", label: "Countries", values: countries })
  if (industries.length) filters.push({ id: "industries", label: "Industries", values: industries })
  if (regions.length) filters.push({ id: "regions", label: "Regions", values: regions })
  if (adversaryTerms.length) filters.push({ id: "adversary-terms", label: "Adversary terms", values: adversaryTerms })
  if (newsTerms.length) filters.push({ id: "news-terms", label: "News terms", values: newsTerms })
  if (cveVendors.length) filters.push({ id: "cve-vendors", label: "CVE vendors", values: cveVendors })
  if (cveProducts.length) filters.push({ id: "cve-products", label: "CVE products", values: cveProducts })

  return filters
}

export function formatCubeIntelFilterValues(values: string[], maxShown = 1): string {
  if (values.length === 0) return ""
  if (values.length === 1) return values[0]
  const shown = values.slice(0, maxShown).join(", ")
  return `${shown}, +${values.length - maxShown}`
}

export function formatCubeIntelConditions(conditions?: CubeIntelNotificationConditions): string | null {
  const filters = getCubeIntelConditionFilters(conditions)
  if (filters.length === 0) return null

  return filters
    .map((filter) => `${filter.label}: ${filter.values.join(", ")}`)
    .join(" | ")
}
