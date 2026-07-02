export const SUBSCRIPTION_EXPIRED_ACCESS_MESSAGE =
  "Your subscription has expired. Please contact your organization administrator or CyberCube support to restore access."

export const SESSION_EXPIRED_MESSAGE = "Your session has expired. Please log in again."

export const ACCOUNT_DISABLED_ACCESS_MESSAGE =
  "This account is disabled. Please contact your administrator."

export type LoginRedirectReason = "subscriptionExpired" | "sessionExpired"

export function isSubscriptionExpiredAccessError(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return false

  const record = payload as Record<string, unknown>
  const code = String(record.code ?? record.errorCode ?? record.reason ?? "").toLowerCase()
  if (code === "subscription_expired" || code === "subscription-expired") return true
  if (code.includes("subscription") && code.includes("expir")) return true

  const message = String(record.message ?? record.error ?? "").toLowerCase()
  if (message.includes("subscription") && message.includes("expir")) return true
  if (message.includes("subscription has expired")) return true

  return false
}

/** Heuristic for 401 / profile responses when backend omits a structured code. */
export function shouldTreatUnauthorizedAsSubscriptionExpired(payload: unknown): boolean {
  if (isSubscriptionExpiredAccessError(payload)) return true
  if (!payload || typeof payload !== "object") return false

  const record = payload as Record<string, unknown>
  const message = String(record.message ?? record.error ?? "").toLowerCase()

  // Invite/session/token expiry must not be shown as subscription expiry.
  if (
    message.includes("invite") ||
    message.includes("session") ||
    (message.includes("token") && message.includes("expir"))
  ) {
    return false
  }

  return (
    message.includes("deactivat") ||
    message.includes("disabled") ||
    (message.includes("subscription") && message.includes("expir"))
  )
}

export function buildLoginRedirectUrl(options?: {
  reason?: LoginRedirectReason
  redirectPath?: string
}): string {
  const params = new URLSearchParams()
  if (options?.reason === "subscriptionExpired") {
    params.set("subscriptionExpired", "true")
  } else if (options?.reason === "sessionExpired") {
    params.set("sessionExpired", "true")
  }
  if (options?.redirectPath) {
    params.set("redirect", options.redirectPath)
  }
  const query = params.toString()
  return `/login${query ? `?${query}` : ""}`
}
