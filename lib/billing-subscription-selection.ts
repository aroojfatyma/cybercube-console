const BILLING_SUB_BY_ORG_STORAGE_KEY = "shared.billingSubscriptionByOrg"

export type BillingSubscriptionByOrgMap = Record<string, number>

function readMap(): BillingSubscriptionByOrgMap {
  if (typeof window === "undefined") return {}
  try {
    const raw = window.localStorage.getItem(BILLING_SUB_BY_ORG_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== "object") return {}
    const out: BillingSubscriptionByOrgMap = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const orgId = Number(k)
      const subId = typeof v === "number" ? v : Number(v)
      if (Number.isInteger(orgId) && orgId >= 1 && Number.isInteger(subId) && subId >= 1) {
        out[String(orgId)] = subId
      }
    }
    return out
  } catch {
    return {}
  }
}

function writeMap(map: BillingSubscriptionByOrgMap): void {
  if (typeof window === "undefined") return
  const keys = Object.keys(map)
  if (keys.length === 0) {
    window.localStorage.removeItem(BILLING_SUB_BY_ORG_STORAGE_KEY)
  } else {
    window.localStorage.setItem(BILLING_SUB_BY_ORG_STORAGE_KEY, JSON.stringify(map))
  }
  window.dispatchEvent(
    new CustomEvent("billing-subscription-changed", {
      detail: { map: { ...map } },
    }),
  )
}

export function getBillingSubscriptionIdForOrg(organizationNumericId: number): number | null {
  if (!Number.isInteger(organizationNumericId) || organizationNumericId < 1) return null
  const subId = readMap()[String(organizationNumericId)]
  return subId != null && subId >= 1 ? subId : null
}

export function setBillingSubscriptionIdForOrg(
  organizationNumericId: number,
  subscriptionId: number,
): void {
  if (!Number.isInteger(organizationNumericId) || organizationNumericId < 1) return
  if (!Number.isInteger(subscriptionId) || subscriptionId < 1) return
  const map = readMap()
  map[String(organizationNumericId)] = subscriptionId
  writeMap(map)
}

export function clearBillingSubscriptionForOrg(organizationNumericId: number): void {
  if (!Number.isInteger(organizationNumericId) || organizationNumericId < 1) return
  const map = readMap()
  delete map[String(organizationNumericId)]
  writeMap(map)
}

export function clearBillingSubscriptionsForOrgs(organizationNumericIds: number[]): void {
  if (organizationNumericIds.length === 0) return
  const map = readMap()
  let changed = false
  for (const orgId of organizationNumericIds) {
    const key = String(orgId)
    if (map[key] != null) {
      delete map[key]
      changed = true
    }
  }
  if (changed) writeMap(map)
}

export const BILLING_SUBSCRIPTION_ID_HEADER = "X-Billing-Subscription-Id"

export function creditBillingSubscriptionHeaders(
  subscriptionId: number | null | undefined,
): Record<string, string> {
  if (subscriptionId == null || !Number.isInteger(subscriptionId) || subscriptionId < 1) {
    return {}
  }
  return { [BILLING_SUBSCRIPTION_ID_HEADER]: String(subscriptionId) }
}
