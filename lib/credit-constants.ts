/**
 * Global credit behavior (applies to all credit types):
 * - Total credits: defined per subscription per credit type
 * - Consumed: count of actions performed
 * - Remaining: Total − Consumed
 * - Counter display: "X / Y Used" (e.g. "3 / 10 takedowns used")
 * - Validation: checked before allowing the action
 * - Enforcement: action blocked if no credits remain
 * - User feedback: clear inline message when limit is reached
 */

/** Display label for "X / Y [label] used" (e.g. "takedowns", "user seats") */
export const CREDIT_TYPE_LABELS: Record<string, string> = {
  user_seats: 'user seats',
  issues_rescan: 'rescans',
  third_party_watchlist: 'vendors',
  takedown: 'takedowns',
  vvip_profile: 'VVIP profiles',
  custom_analysis: 'custom analyses',
}

/** Known limit-reached messages from API (for consistent user feedback) */
export const CREDIT_LIMIT_MESSAGES: Record<string, string> = {
  'User seat limit reached for this subscription.': 'user_seats',
  'No rescan credits remaining.': 'issues_rescan',
  'Vendor limit reached for this subscription.': 'third_party_watchlist',
  'Takedown request limit reached.': 'takedown',
  'You have no takedown credits remaining. Contact your administrator to request more.': 'takedown',
  'VVIP monitoring limit reached.': 'vvip_profile',
  'Custom analysis request limit reached.': 'custom_analysis',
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
