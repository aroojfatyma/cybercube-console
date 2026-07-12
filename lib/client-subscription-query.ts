import { getClientActiveSubscriptionId } from "@/lib/client-active-subscription"

/** Append active subscription scope for client organization/profile reads. */
export function withClientSubscriptionQuery(
  endpoint: string,
  subscriptionId?: number | null,
): string {
  const activeId = subscriptionId ?? getClientActiveSubscriptionId()
  if (activeId == null || !Number.isInteger(activeId) || activeId < 1) {
    return endpoint
  }
  const separator = endpoint.includes("?") ? "&" : "?"
  return `${endpoint}${separator}subscriptionId=${activeId}`
}
