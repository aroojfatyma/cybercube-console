import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import type { ClientSubscriptionOption } from "@/lib/client-active-subscription"
import {
  mapSubscriptionRow,
  subscriptionOptionsFromProfileIds,
} from "@/lib/client-subscription-options"

type RawSubscription = {
  id?: number | string
  name?: string
  subscriptionName?: string
  status?: string
  organizationNames?: string[]
  organizations?: Array<{ id?: number; name?: string; [key: string]: unknown }>
  orgNames?: string[]
  organization?: { id?: number; name?: string; [key: string]: unknown }
}

type ProfileShape = {
  subscriptionIds?: number[]
}

let cachedOptions: ClientSubscriptionOption[] | null = null
let inflight: Promise<ClientSubscriptionOption[]> | null = null

export function clearClientSubscriptionCache(): void {
  cachedOptions = null
  inflight = null
}

export function getCachedClientSubscriptionOptions(): ClientSubscriptionOption[] | null {
  return cachedOptions
}

export function primeClientSubscriptionCache(options: ClientSubscriptionOption[]): void {
  if (options.length === 0) return
  cachedOptions = options
}

/**
 * Loads subscription options with in-flight deduplication. Fetches profile and
 * `/auth/me/subscriptions` in parallel when profile ids are not already known.
 */
export async function loadClientSubscriptionOptions(
  profileIds?: number[],
): Promise<ClientSubscriptionOption[]> {
  if (cachedOptions && cachedOptions.length > 0) {
    return cachedOptions
  }

  if (inflight) {
    return inflight
  }

  inflight = (async () => {
    const hasProfileIds = Array.isArray(profileIds) && profileIds.length > 0

    const [profileRes, subRes] = await Promise.all([
      hasProfileIds
        ? Promise.resolve<{ data?: ProfileShape; error?: string }>({ data: { subscriptionIds: profileIds } })
        : apiClient.get<ProfileShape>("/auth/profile"),
      apiClient.get<RawSubscription[]>("/auth/me/subscriptions"),
    ])

    const ids = Array.isArray(profileRes.data?.subscriptionIds)
      ? profileRes.data.subscriptionIds
      : profileIds ?? []

    const byId = new Map<number, ClientSubscriptionOption>()
    for (const row of extractArrayData(subRes)) {
      const mapped = mapSubscriptionRow(row)
      if (mapped && !byId.has(mapped.id)) byId.set(mapped.id, mapped)
    }

    const merged = subscriptionOptionsFromProfileIds(ids, Array.from(byId.values()))
    if (merged.length > 0) {
      cachedOptions = merged
    }
    return merged
  })()

  try {
    return await inflight
  } finally {
    inflight = null
  }
}

/** Fire-and-forget enrichment so names/status load without blocking navigation. */
export function prefetchClientSubscriptionOptions(profileIds?: number[]): void {
  void loadClientSubscriptionOptions(profileIds)
}

export async function fetchClientSubscriptionOptions(
  profileIds?: number[],
): Promise<ClientSubscriptionOption[]> {
  const cached = getCachedClientSubscriptionOptions()
  if (cached && cached.length > 0) return cached
  return loadClientSubscriptionOptions(profileIds)
}
