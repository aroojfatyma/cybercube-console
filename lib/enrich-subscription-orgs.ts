import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { getOrganizationDisplayName } from "@/lib/organization-brand"
import {
  getSubscriptionOrgCount,
  subscriptionNeedsOrgEnrichment,
  type SubscriptionOrgRef,
  type SubscriptionOrgSource,
} from "@/lib/subscription-linked-orgs"

const ENRICH_CONCURRENCY = 6

async function fetchSubscriptionOrganizations(
  subscriptionId: string | number,
): Promise<SubscriptionOrgRef[]> {
  const response = await apiClient.get<SubscriptionOrgRef[]>(
    `/subscriptions/${subscriptionId}/organizations`,
  )
  if (response.error) return []
  return extractArrayData(response)
}

export async function enrichSubscriptionsOrgDetails<
  T extends SubscriptionOrgSource & { id?: string | number },
>(subscriptions: T[]): Promise<T[]> {
  const pending = subscriptions.filter(
    (sub) => sub.id != null && sub.id !== "N/A" && subscriptionNeedsOrgEnrichment(sub),
  )
  if (pending.length === 0) return subscriptions

  const orgsById = new Map<string | number, SubscriptionOrgRef[]>()

  for (let i = 0; i < pending.length; i += ENRICH_CONCURRENCY) {
    const batch = pending.slice(i, i + ENRICH_CONCURRENCY)
    await Promise.all(
      batch.map(async (sub) => {
        const orgs = await fetchSubscriptionOrganizations(sub.id!)
        if (orgs.length > 0) orgsById.set(sub.id!, orgs)
      }),
    )
  }

  if (orgsById.size === 0) return subscriptions

  return subscriptions.map((sub) => {
    const fetched = orgsById.get(sub.id!)
    if (!fetched?.length) return sub

    const orgNames = namesFromFetchedOrgs(fetched)
    const orgCount = Math.max(
      getSubscriptionOrgCount(sub, fetched),
      fetched.length,
      orgNames.length,
    )

    return {
      ...sub,
      organizations: fetched,
      orgNames,
      orgs: orgCount,
    }
  })
}

function namesFromFetchedOrgs(orgs: SubscriptionOrgRef[]): string[] {
  const names = orgs.map((org) => getOrganizationDisplayName(org)).filter(Boolean)
  const seen = new Set<string>()
  return names.filter((name) => {
    const key = name.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
