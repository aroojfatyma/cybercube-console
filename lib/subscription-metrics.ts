type SubscriptionLike = {
  status?: string
  endDate?: string
  termEnd?: string
  organizations?: Array<{
    id?: number | string
    org_id?: number | string
    organization_id?: number | string
  }>
  organization?: {
    id?: number | string
    org_id?: number | string
    organization_id?: number | string
    brandName?: string
    brand_name?: string
    name?: string
  }
  orgs?: unknown
  orgNames?: string[]
}

type OrgLike = {
  id?: number | string
  org_id?: number | string
  organization_id?: number | string
  brandName?: string
  brand_name?: string
  name?: string
  assignedSubscriptions?: string[]
  subscription?: string
}

export function isSubscriptionActive(sub: SubscriptionLike): boolean {
  const raw = String(sub.status || "").toLowerCase()
  if (raw === "draft" || raw === "suspended" || raw === "closed" || raw === "expired") {
    return false
  }
  const endValue = sub.endDate || sub.termEnd
  if (endValue) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const end = new Date(endValue)
    end.setHours(23, 59, 59, 999)
    if (today > end) return false
  }
  return raw === "active" || raw === "poc" || !raw
}

function orgKey(org: OrgLike): string | null {
  const id = org.id ?? org.org_id ?? org.organization_id
  if (id == null || id === "") return null
  return String(id)
}

function orgLabel(org: OrgLike): string {
  return (org.brandName || org.brand_name || org.name || "").trim().toLowerCase()
}

function addOrgId(keys: Set<string>, id: unknown) {
  if (id == null || id === "") return
  keys.add(String(id))
}

/** Unique organization keys linked to a subscription (ids preferred, names as fallback). */
export function collectSubscriptionOrgKeys(sub: SubscriptionLike): Set<string> {
  const keys = new Set<string>()

  if (Array.isArray(sub.organizations)) {
    for (const org of sub.organizations) {
      addOrgId(keys, org.id ?? org.org_id ?? org.organization_id)
    }
  }

  if (sub.organization) {
    addOrgId(keys, sub.organization.id ?? sub.organization.org_id ?? sub.organization.organization_id)
    const label = (sub.organization.brandName || sub.organization.brand_name || sub.organization.name || "")
      .trim()
      .toLowerCase()
    if (label) keys.add(`name:${label}`)
  }

  const rawOrgs = sub.orgs
  if (Array.isArray(rawOrgs)) {
    for (const entry of rawOrgs) {
      if (typeof entry === "number" || typeof entry === "string") {
        addOrgId(keys, entry)
      } else if (entry && typeof entry === "object") {
        const o = entry as { id?: number | string; org_id?: number | string; organization_id?: number | string }
        addOrgId(keys, o.id ?? o.org_id ?? o.organization_id)
      }
    }
  }

  for (const name of sub.orgNames ?? []) {
    const label = String(name || "").trim().toLowerCase()
    if (label) keys.add(`name:${label}`)
  }

  return keys
}

function orgMatchesSubscriptionKeys(org: OrgLike, keys: Set<string>): boolean {
  const id = orgKey(org)
  if (id && keys.has(id)) return true
  const label = orgLabel(org)
  return label.length > 0 && keys.has(`name:${label}`)
}

/** Organizations covered by at least one active subscription. */
export function countOrganizationsWithActiveSubscription(
  subscriptions: SubscriptionLike[],
  organizations: OrgLike[],
): number {
  const activeKeys = new Set<string>()
  for (const sub of subscriptions) {
    if (!isSubscriptionActive(sub)) continue
    for (const key of collectSubscriptionOrgKeys(sub)) {
      activeKeys.add(key)
    }
  }

  if (activeKeys.size === 0) {
    return organizations.filter(
      (o) =>
        (o.assignedSubscriptions?.length ?? 0) > 0 ||
        (typeof o.subscription === "string" && o.subscription.trim() !== ""),
    ).length
  }

  return organizations.filter((org) => orgMatchesSubscriptionKeys(org, activeKeys)).length
}

export function countActiveSubscriptions(subscriptions: SubscriptionLike[]): number {
  return subscriptions.filter(isSubscriptionActive).length
}
