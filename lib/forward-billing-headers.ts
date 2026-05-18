import { BILLING_SUBSCRIPTION_ID_HEADER } from "@/lib/billing-subscription-selection"

export function billingHeadersFromRequest(request: {
  headers: { get(name: string): string | null }
}): Record<string, string> {
  const value = request.headers.get(BILLING_SUBSCRIPTION_ID_HEADER)
  if (!value?.trim()) return {}
  return { [BILLING_SUBSCRIPTION_ID_HEADER]: value.trim() }
}

export function mergeBillingHeaders(
  base: Record<string, string>,
  request: { headers: { get(name: string): string | null } },
): Record<string, string> {
  return { ...base, ...billingHeadersFromRequest(request) }
}
