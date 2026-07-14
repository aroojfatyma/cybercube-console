const CLIENT_ACTIVE_SUB_STORAGE_KEY = "shared.clientActiveSubscriptionId"
const CLIENT_ACTIVE_SUB_COOKIE = "cybercube_active_subscription_id"
const SHARED_SELECTED_ORGS_STORAGE_KEY = "shared.selectedOrganizations"
const PERSIST_ORGANIZATIONS_KEY = "persist:organizations"
const EASM_SELECTED_ORG_KEY = "easm.selectedOrganization"
const LEGACY_SELECTED_ORG_ID_KEY = "selected_org_id"
const LEGACY_PERSISTED_ORG_KEY = "persisted_organization"
/** Legacy CubeX/CubeSight org dump — must not survive a subscription switch. */
const CYBERCUBE_ORGANIZATIONS_KEY = "cybercube_organizations"

/** Forwarded on every API request so backend scopes modules/credits/RBAC. */
export const ACTIVE_SUBSCRIPTION_ID_HEADER = "X-Active-Subscription-Id"

function clearClientSubscriptionScopedStorage(): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.removeItem(PERSIST_ORGANIZATIONS_KEY)
    window.localStorage.removeItem(SHARED_SELECTED_ORGS_STORAGE_KEY)
    window.localStorage.removeItem(EASM_SELECTED_ORG_KEY)
    window.localStorage.removeItem(LEGACY_SELECTED_ORG_ID_KEY)
    window.localStorage.removeItem(LEGACY_PERSISTED_ORG_KEY)
    window.localStorage.removeItem(CYBERCUBE_ORGANIZATIONS_KEY)
  } catch {
    // Ignore storage errors
  }
}

function syncActiveSubscriptionCookie(subscriptionId: number | null): void {
  if (typeof document === "undefined") return
  try {
    if (subscriptionId == null || !Number.isInteger(subscriptionId) || subscriptionId < 1) {
      document.cookie = `${CLIENT_ACTIVE_SUB_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`
      return
    }
    document.cookie = `${CLIENT_ACTIVE_SUB_COOKIE}=${subscriptionId}; Path=/; Max-Age=31536000; SameSite=Lax`
  } catch {
    // Ignore cookie errors
  }
}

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

/** Headers to attach so backend uses the client's selected subscription. */
export function activeSubscriptionHeaders(
  subscriptionId?: number | null,
): Record<string, string> {
  const id = subscriptionId ?? getClientActiveSubscriptionId()
  if (id == null || !Number.isInteger(id) || id < 1) return {}
  return { [ACTIVE_SUBSCRIPTION_ID_HEADER]: String(id) }
}

export function setClientActiveSubscriptionId(subscriptionId: number): void {
  if (typeof window === "undefined") return
  if (!Number.isInteger(subscriptionId) || subscriptionId < 1) return
  
  const previousId = readStoredId()
  const isSubscriptionChange = previousId !== null && previousId !== subscriptionId
  
  // Clear all subscription-scoped data when switching subscriptions
  // This ensures clean state for the new subscription's organizations and data
  if (isSubscriptionChange || previousId === null) {
    clearClientSubscriptionScopedStorage()
  }
  
  window.localStorage.setItem(CLIENT_ACTIVE_SUB_STORAGE_KEY, String(subscriptionId))
  syncActiveSubscriptionCookie(subscriptionId)
  window.dispatchEvent(
    new CustomEvent(CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, {
      detail: { subscriptionId, previousSubscriptionId: previousId },
    }),
  )
}

export function clearClientActiveSubscriptionId(): void {
  if (typeof window === "undefined") return
  window.localStorage.removeItem(CLIENT_ACTIVE_SUB_STORAGE_KEY)
  syncActiveSubscriptionCookie(null)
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
