import { apiClient } from "@/lib/api-client"
import {
  needsClientSubscriptionSelection,
  setClientActiveSubscriptionId,
  type ClientSubscriptionOption,
} from "@/lib/client-active-subscription"
import { prefetchClientSubscriptionOptions } from "@/lib/client-subscription-cache"
import { subscriptionOptionsFromProfileIds } from "@/lib/client-subscription-options"

/**
 * After login, client users with multiple subscriptions are sent to the picker
 * when no valid active subscription is stored yet. Uses profile only for a fast
 * routing decision; full names load in the background on the picker page.
 */
export async function resolvePostLoginPath(redirectPath: string): Promise<string> {
  try {
    const profileRes = await apiClient.get<{
      userType?: string
      isClient?: boolean
      subscriptionIds?: number[]
    }>("/auth/profile")

    const userType = String(profileRes.data?.userType ?? "").toLowerCase()
    const isClient = userType === "client" || profileRes.data?.isClient === true
    if (!isClient) {
      return redirectPath
    }

    const profileIds = Array.isArray(profileRes.data?.subscriptionIds)
      ? profileRes.data.subscriptionIds
      : []
    const subscriptions = subscriptionOptionsFromProfileIds(profileIds)

    if (subscriptions.length <= 1) {
      if (subscriptions[0]) setClientActiveSubscriptionId(subscriptions[0].id)
      return redirectPath
    }

    if (needsClientSubscriptionSelection(subscriptions)) {
      prefetchClientSubscriptionOptions(profileIds)
      return `/select-subscription?redirect=${encodeURIComponent(redirectPath)}`
    }

    prefetchClientSubscriptionOptions(profileIds)
    return redirectPath
  } catch {
    return redirectPath
  }
}

export type { ClientSubscriptionOption }
