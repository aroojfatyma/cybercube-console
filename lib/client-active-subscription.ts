const CLIENT_ACTIVE_SUB_STORAGE_KEY = "shared.clientActiveSubscriptionId"

export const CLIENT_ACTIVE_SUBSCRIPTION_CHANGED = "client-active-subscription-changed"

export type ClientSubscriptionOption = {
  id: number
  name: string
  status?: string
  organizationNames?: string[]
}

function readStoredId(): number | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(CLIENT_ACTIVE_SUB_STORAGE_KEY)
    if (!raw) return null
    const parsed = Number(raw)
    return Number.isInteger(parsed) && parsed >= 1 ? parsed : null
  } catch {
    return null
  }
}

export function getClientActiveSubscriptionId(): number | null {
  return readStoredId()
}

export function setClientActiveSubscriptionId(subscriptionId: number): void {
  if (typeof window === "undefined") return
  if (!Number.isInteger(subscriptionId) || subscriptionId < 1) return
  window.localStorage.setItem(CLIENT_ACTIVE_SUB_STORAGE_KEY, String(subscriptionId))
  window.dispatchEvent(
    new CustomEvent(CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, {
      detail: { subscriptionId },
    }),
  )
}

export function clearClientActiveSubscriptionId(): void {
  if (typeof window === "undefined") return
  window.localStorage.removeItem(CLIENT_ACTIVE_SUB_STORAGE_KEY)
  window.dispatchEvent(
    new CustomEvent(CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, {
      detail: { subscriptionId: null },
    }),
  )
}

export function resolveClientActiveSubscriptionId(
  subscriptions: ClientSubscriptionOption[],
  preferredId?: number | null,
): number | null {
  if (subscriptions.length === 0) return null
  const ids = new Set(subscriptions.map((s) => s.id))
  const stored = readStoredId()
  if (stored != null && ids.has(stored)) return stored
  if (preferredId != null && ids.has(preferredId)) return preferredId
  if (subscriptions.length > 1) return null
  const active = subscriptions.find((s) => (s.status ?? "").toLowerCase() === "active")
  return active?.id ?? subscriptions[0]?.id ?? null
}

/** True when a client user must pick a subscription before using the app. */
export function needsClientSubscriptionSelection(
  subscriptions: ClientSubscriptionOption[],
): boolean {
  if (subscriptions.length <= 1) return false
  const stored = readStoredId()
  return stored == null || !subscriptions.some((s) => s.id === stored)
}
