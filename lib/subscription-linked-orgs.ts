import {
  getOrganizationDisplayName,
  type OrganizationBrandFields,
} from "@/lib/organization-brand"

export type SubscriptionOrgRef = OrganizationBrandFields & { id?: number }

export type SubscriptionOrgSource = {
  organizations?: SubscriptionOrgRef[]
  organization?: SubscriptionOrgRef
  orgs?: number | unknown[]
  orgNames?: string[]
}

function dedupeOrgNames(names: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const name of names) {
    const trimmed = name.trim()
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(trimmed)
  }
  return out
}

function namesFromOrgRefs(orgs: SubscriptionOrgRef[]): string[] {
  return dedupeOrgNames(orgs.map((org) => getOrganizationDisplayName(org)))
}

function resolveOrgRefsFromIds(
  ids: number[],
  catalog: SubscriptionOrgRef[],
): SubscriptionOrgRef[] {
  return ids.map((id) => {
    const match = catalog.find((org) => org.id === id)
    return match ?? { id, name: `Organization #${id}` }
  })
}

/** Collect display names from a raw API subscription before list mapping overwrites `orgs`. */
export function extractSubscriptionOrgNamesFromApi(
  sub: SubscriptionOrgSource,
): string[] {
  const fromApi = dedupeOrgNames(sub.orgNames ?? [])
  if (fromApi.length > 0) return fromApi

  const embedded = Array.isArray(sub.organizations) ? sub.organizations : []
  if (embedded.length > 0) return namesFromOrgRefs(embedded)

  const rawOrgs = sub.orgs
  if (Array.isArray(rawOrgs) && rawOrgs.length > 0) {
    const first = rawOrgs[0]
    if (typeof first === "object" && first !== null) {
      return namesFromOrgRefs(rawOrgs as SubscriptionOrgRef[])
    }
  }

  if (sub.organization) return [getOrganizationDisplayName(sub.organization)]

  return []
}

export function resolveSubscriptionLinkedOrgs(
  sub: SubscriptionOrgSource,
  catalog: SubscriptionOrgRef[] = [],
): SubscriptionOrgRef[] {
  const embedded = Array.isArray(sub.organizations) ? sub.organizations : []
  if (embedded.length > 0) return embedded

  const rawOrgs = sub.orgs
  if (Array.isArray(rawOrgs) && rawOrgs.length > 0) {
    const first = rawOrgs[0]
    if (typeof first === "object" && first !== null) {
      return rawOrgs as SubscriptionOrgRef[]
    }
    if (typeof first === "number") {
      return resolveOrgRefsFromIds(rawOrgs as number[], catalog)
    }
  }

  const names = (sub.orgNames ?? []).map((n) => n.trim()).filter(Boolean)
  if (names.length > 0) {
    if (catalog.length === 0) {
      return names.map((name) => ({ name }))
    }
    return names.map((name) => {
      const key = name.toLowerCase()
      const match = catalog.find(
        (org) => getOrganizationDisplayName(org).toLowerCase() === key,
      )
      return match ?? { name }
    })
  }

  if (sub.organization) return [sub.organization]

  return []
}

export function getSubscriptionOrgCount(
  sub: SubscriptionOrgSource,
  resolvedOrgs: SubscriptionOrgRef[],
): number {
  if (typeof sub.orgs === "number") return sub.orgs
  if (Array.isArray(sub.orgs)) return sub.orgs.length
  return resolvedOrgs.length
}

export function subscriptionNeedsOrgEnrichment(sub: SubscriptionOrgSource): boolean {
  const linked = resolveSubscriptionLinkedOrgs(sub)
  const total = getSubscriptionOrgCount(sub, linked)
  if (total <= 1) return false
  return linked.length < total
}

/** All organization names for tooltips — never uses "+N more" when names are known. */
export function resolveSubscriptionOrgDisplayNames(
  sub: SubscriptionOrgSource,
  catalog: SubscriptionOrgRef[] = [],
): string[] {
  const linked = resolveSubscriptionLinkedOrgs(sub, catalog)
  const fromLinked = namesFromOrgRefs(linked)
  const fromOrgNames = dedupeOrgNames(sub.orgNames ?? [])
  const merged = dedupeOrgNames([...fromOrgNames, ...fromLinked])
  const total = getSubscriptionOrgCount(sub, linked)

  if (merged.length >= total && total > 0) return merged.slice(0, total)
  if (merged.length > 0) return merged
  return []
}
