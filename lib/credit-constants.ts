/**
 * Global credit behavior (applies to all credit types):
 * - Total credits: defined per subscription per credit type
 * - Consumed: count of actions performed
 * - Remaining: Total − Consumed
 * - Counter display: "X / Y Used" (e.g. "3 / 10 takedowns used")
 * - Validation: checked before allowing the action
 * - Enforcement: action blocked if no credits remain
 * - User feedback: clear inline message when limit is reached
 *
 * Org-scoped actions: the backend resolves the single active subscription that covers the
 * organization for the relevant product line (DRP / EASM), then checks and debits credits on
 * that subscription—not a user-level pool.
 *
 * Internal users (console): balances and pre-checks use GET
 * `/subscriptions/organizations/:organizationId/credits/balances`. When the header has all orgs
 * or multiple orgs selected, the UI prompts to pick one organization before credit actions.
 * Client users continue to use `/auth/me/subscriptions` for display.
 */

/** Display label for "X / Y [label] used" (e.g. "takedowns", "user seats") */
export const CREDIT_TYPE_LABELS: Record<string, string> = {
  user_seats: 'user seats',
  issues_rescan: 'rescans',
  third_party_watchlist: 'third party watchlist credits',
  tprm_vendors: 'TPRM vendor slots',
  takedown: 'takedowns',
  vvip_profile: 'VVIP profiles',
  dns_monitors: 'DNS monitors',
  uptime_monitors: 'uptime monitors',
  custom_analysis: 'custom analyses',
  cubex_keywords: 'Sentiment keywords',
  cubex_identifier: 'Sentiment keywords',
}

/** Partial API messages when no / ambiguous subscription covers the org (DRP/EASM billing) */
export const ORG_SUBSCRIPTION_CREDIT_HINTS = [
  'No subscription',
  'Credits cannot be billed',
  'Multiple subscriptions',
  'configure exactly one',
  'Multiple active subscriptions',
  'not linked to an organization',
  "organization's subscription",
  'No subscription is linked',
  'No subscription covers',
] as const

/** Known limit-reached messages from API (for consistent user feedback) */
export const CREDIT_LIMIT_MESSAGES: Record<string, string> = {
  'User seat limit reached for this subscription.': 'user_seats',
  'No rescan credits remaining.': 'issues_rescan',
  'No third party watchlist credits remaining.': 'third_party_watchlist',
  'Vendor limit reached for this subscription.': 'tprm_vendors',
  'Takedown request limit reached.': 'takedown',
  'You have no takedown credits remaining. Contact your administrator to request more.': 'takedown',
  'VVIP monitoring limit reached.': 'vvip_profile',
  'DNS monitor limit reached for this subscription.': 'dns_monitors',
  'Uptime monitor limit reached for this subscription.': 'uptime_monitors',
  'Uptime monitor limit reached': 'uptime_monitors',
  'Custom analysis request limit reached.': 'custom_analysis',
  'Sentiment keyword limit reached for this subscription (Sentiment Analysis keywords share one pool).':
    'cubex_keywords',
  'Identifier keywords limit reached for this subscription (generated and manual entries share one pool).':
    'cubex_keywords',
  "Identifiers' keywords limit reached for this subscription (generated and manual entries share one pool).":
    'cubex_keywords',
  'CubeX identifier keyword limit reached for this subscription (generated and manual keywords share one pool).':
    'cubex_keywords',
}

export function getCreditTypeLabel(creditType: string): string {
  const key = (creditType ?? '').toLowerCase().trim()
  return (CREDIT_TYPE_LABELS[key] ?? key.replace(/_/g, ' ')) || 'credits'
}

/** Returns true if the error message is a known credit limit message */
export function isCreditLimitError(message: string | undefined): boolean {
  if (!message || typeof message !== 'string') return false
  const trimmed = message.trim()
  return Object.keys(CREDIT_LIMIT_MESSAGES).some((msg) => trimmed === msg || trimmed.endsWith(msg))
}

/** Credit limit or org subscription billing errors (for toasts and inline handling). */
export function isCreditRelatedError(message: string | undefined): boolean {
  return isCreditLimitError(message) || isOrgSubscriptionCreditError(message)
}

/** Subscription resolution / org billing errors from drp-be (403/400) */
export function isOrgSubscriptionCreditError(message: string | undefined): boolean {
  if (!message || typeof message !== 'string') return false
  const t = message.trim()
  return ORG_SUBSCRIPTION_CREDIT_HINTS.some((h) => t.includes(h))
}

/** User-facing copy for org ↔ subscription billing errors from the API. */
export function formatCreditErrorMessage(
  message: string | undefined,
  options?: { organizationName?: string | null },
): string {
  if (!message || typeof message !== 'string') return 'Credit action could not be completed.'
  const t = message.trim()
  const orgLabel = options?.organizationName?.trim()

  const notLinkedMessage = orgLabel
    ? `${orgLabel} is not linked to any subscription.`
    : 'The selected organization is not linked to any subscription.'

  if (
    (t.includes('No subscription') || t.includes('No active subscription')) &&
    (t.includes('covers this organization') ||
      t.includes('linked to this organization') ||
      t.includes('cannot be billed'))
  ) {
    return notLinkedMessage
  }

  if (t.includes('No subscription is linked to this organization')) {
    return notLinkedMessage
  }

  if (t.includes('No subscription covers this organization')) {
    return notLinkedMessage
  }

  if (t.includes('Multiple subscriptions') && t.toLowerCase().includes('cover')) {
    return orgLabel
      ? `Multiple subscriptions are linked to ${orgLabel}. Configure exactly one subscription for credit billing in Global Settings.`
      : 'Multiple subscriptions are linked to the selected organization. Configure exactly one subscription for credit billing in Global Settings.'
  }

  if (t.includes('does not include') && t.includes('platform access')) {
    return t
      .replace(/\bDRP\b/g, 'CubeX')
      .replace(/\bEASM\b/g, 'CubeSight')
      .replace(/\bCUBEINTEL\b/g, 'CubeIntel')
      .replace(/\bCUBEVISION\b/g, 'CubeVision')
      .replace(/ platform access/gi, ' access')
  }

  if (t.includes('Credits cannot be billed')) {
    return notLinkedMessage
  }

  return t
}
