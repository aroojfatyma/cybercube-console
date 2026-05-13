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
 * Org-scoped actions (internal and client users): the backend resolves the single active
 * subscription that covers the selected organization for the relevant product line (DRP / EASM),
 * then checks and debits credits on that subscription—not a user-level pool.
 */

/** Display label for "X / Y [label] used" (e.g. "takedowns", "user seats") */
export const CREDIT_TYPE_LABELS: Record<string, string> = {
  user_seats: 'user seats',
  issues_rescan: 'rescans',
  third_party_watchlist: 'third party watchlist credits',
  tprm_vendors: 'TPRM vendor slots',
  takedown: 'takedowns',
  vvip_profile: 'VVIP profiles',
  custom_analysis: 'custom analyses',
  cubex_keywords: 'Sentiment keywords',
  cubex_identifier: 'Sentiment keywords',
}

/** Partial API messages when no / ambiguous subscription covers the org (DRP/EASM billing) */
export const ORG_SUBSCRIPTION_CREDIT_HINTS = [
  'No active subscription',
  'Credits cannot be billed',
  'Multiple active subscriptions',
  'configure exactly one',
  'not linked to an organization',
  "organization's subscription",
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

/** Subscription resolution / org billing errors from drp-be (403/400) */
export function isOrgSubscriptionCreditError(message: string | undefined): boolean {
  if (!message || typeof message !== 'string') return false
  const t = message.trim()
  return ORG_SUBSCRIPTION_CREDIT_HINTS.some((h) => t.includes(h))
}
