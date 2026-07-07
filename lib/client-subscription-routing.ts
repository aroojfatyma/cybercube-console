import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import {
  needsClientSubscriptionSelection,
  setClientActiveSubscriptionId,
  type ClientSubscriptionOption,
} from "@/lib/client-active-subscription"

type RawSubscription = {
  id?: number | string
  name?: string
  subscriptionName?: string
  status?: string
}

function mapSubscriptionRow(sub: RawSubscription): ClientSubscriptionOption | null {
  const idRaw = sub.id
  const id = typeof idRaw === "number" ? idRaw : Number(idRaw)
  if (!Number.isInteger(id) || id < 1) return null
  return {
    id,
    name: sub.subscriptionName || sub.name || `Subscription #${id}`,
    status: sub.status,
  }
}

/**
 * After login, client users with multiple subscriptions are sent to the picker
 * when no valid active subscription is stored yet.
 */
export async function resolvePostLoginPath(redirectPath: string): Promise<string> {
  try {
    const profileRes = await apiClient.get<{ userType?: string }>("/auth/profile")
    const userType = String(profileRes.data?.userType ?? "").toLowerCase()
    if (userType !== "client") {
      return redirectPath
    }

    const subRes = await apiClient.get<RawSubscription[]>("/auth/me/subscriptions")
    if (subRes.error) {
      return redirectPath
    }

    const byId = new Map<number, ClientSubscriptionOption>()
    for (const row of extractArrayData(subRes)) {
      const mapped = mapSubscriptionRow(row)
      if (mapped && !byId.has(mapped.id)) byId.set(mapped.id, mapped)
    }
    const subscriptions = Array.from(byId.values())

    if (subscriptions.length <= 1) {
      if (subscriptions[0]) setClientActiveSubscriptionId(subscriptions[0].id)
      return redirectPath
    }

    if (needsClientSubscriptionSelection(subscriptions)) {
      return `/select-subscription?redirect=${encodeURIComponent(redirectPath)}`
    }

    return redirectPath
  } catch {
    return redirectPath
  }
}
