import type { ClientSubscriptionOption } from "@/lib/client-active-subscription"
import {
  extractSubscriptionOrgNamesFromApi,
  type SubscriptionOrgSource,
} from "@/lib/subscription-linked-orgs"

/** Sentinel while subscription display name is loading — never expose numeric ids in UI. */
export const PENDING_SUBSCRIPTION_DISPLAY_NAME = ""

export function pendingSubscriptionDisplayName(): string {
  return PENDING_SUBSCRIPTION_DISPLAY_NAME
}

type RawSubscription = SubscriptionOrgSource & {
  id?: number | string
  name?: string
  subscriptionName?: string
  status?: string
  /** Legacy / alternate field — prefer `organizations` from `/auth/me/subscriptions`. */
  organizationNames?: string[]
}

export function mapSubscriptionRow(sub: RawSubscription): ClientSubscriptionOption | null {
  const idRaw = sub.id
  const id = typeof idRaw === "number" ? idRaw : Number(idRaw)
  if (!Number.isInteger(id) || id < 1) return null

  const fromOrganizations = extractSubscriptionOrgNamesFromApi(sub)
  const fromLegacyNames = Array.isArray(sub.organizationNames)
    ? sub.organizationNames.filter((name) => typeof name === "string" && name.trim().length > 0)
    : []
  const organizationNames =
    fromOrganizations.length > 0
      ? fromOrganizations
      : fromLegacyNames.length > 0
        ? fromLegacyNames
        : undefined

  return {
    id,
    name: sub.subscriptionName || sub.name || pendingSubscriptionDisplayName(),
    status: sub.status,
    organizationNames,
  }
}

function optionsFromProfileIds(subscriptionIds: number[]): ClientSubscriptionOption[] {
  const byId = new Map<number, ClientSubscriptionOption>()
  for (const rawId of subscriptionIds) {
    const id = typeof rawId === "number" ? rawId : Number(rawId)
    if (!Number.isInteger(id) || id < 1 || byId.has(id)) continue
    byId.set(id, { id, name: pendingSubscriptionDisplayName() })
  }
  return Array.from(byId.values())
}

function mergeSubscriptionOptions(
  primary: ClientSubscriptionOption[],
  fallback: ClientSubscriptionOption[],
): ClientSubscriptionOption[] {
  const byId = new Map<number, ClientSubscriptionOption>()
  for (const option of fallback) {
    byId.set(option.id, option)
  }
  for (const option of primary) {
    byId.set(option.id, option)
  }
  return Array.from(byId.values())
}

export function subscriptionOptionsFromProfileIds(
  subscriptionIds: number[] | undefined,
  enriched: ClientSubscriptionOption[] = [],
): ClientSubscriptionOption[] {
  const fallback = optionsFromProfileIds(subscriptionIds ?? [])
  return mergeSubscriptionOptions(enriched, fallback)
}

export function isPlaceholderSubscriptionName(name: string, id?: number): boolean {
  if (!name || name === PENDING_SUBSCRIPTION_DISPLAY_NAME) return true
  // Legacy placeholders from older builds that exposed subscription ids
  if (/^Subscription #\d+$/.test(name.trim())) return true
  if (id != null && name === `Subscription #${id}`) return true
  return false
}
