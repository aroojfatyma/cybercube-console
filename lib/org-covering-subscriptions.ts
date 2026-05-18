import { apiClient } from "@/lib/api-client"

export type OrgCoveringSubscription = {
  id: number
  name: string
  status?: string
  platformAccess?: string[]
}

function normalizeSubscriptionRow(raw: unknown): OrgCoveringSubscription | null {
  if (!raw || typeof raw !== "object") return null
  const row = raw as Record<string, unknown>
  const idRaw = row.id ?? row.subscriptionId
  const id = typeof idRaw === "number" ? idRaw : Number(idRaw)
  if (!Number.isInteger(id) || id < 1) return null
  const name =
    (typeof row.subscriptionName === "string" && row.subscriptionName.trim()) ||
    (typeof row.name === "string" && row.name.trim()) ||
    `Subscription #${id}`
  const platformAccess = Array.isArray(row.platformAccess)
    ? row.platformAccess.filter((p): p is string => typeof p === "string")
    : undefined
  const status = typeof row.status === "string" ? row.status : undefined
  return { id, name, status, platformAccess }
}

/** Subscriptions linked to an organization (primary org or subscription_organizations). */
export async function fetchCoveringSubscriptionsForOrganization(
  organizationNumericId: number,
): Promise<OrgCoveringSubscription[]> {
  if (!Number.isInteger(organizationNumericId) || organizationNumericId < 1) return []
  const res = await apiClient.get<unknown[]>(
    `/subscriptions/by-organization/${organizationNumericId}`,
    undefined,
    true,
  )
  if (res.error || !Array.isArray(res.data)) return []
  const seen = new Set<number>()
  const out: OrgCoveringSubscription[] = []
  for (const row of res.data) {
    const normalized = normalizeSubscriptionRow(row)
    if (!normalized || seen.has(normalized.id)) continue
    seen.add(normalized.id)
    out.push(normalized)
  }
  return out.sort((a, b) => a.name.localeCompare(b.name))
}

export function filterSubscriptionsForPlatform(
  subscriptions: OrgCoveringSubscription[],
  platform: "DRP" | "EASM",
): OrgCoveringSubscription[] {
  return subscriptions.filter((s) => {
    const access = s.platformAccess
    if (!access || access.length === 0) return true
    return access.includes(platform)
  })
}
