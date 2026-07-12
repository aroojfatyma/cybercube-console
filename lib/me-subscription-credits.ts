import { apiClient } from "@/lib/api-client"
import { getClientActiveSubscriptionId } from "@/lib/client-active-subscription"

export type MeSubscriptionCreditBalanceRow = {
  creditType?: string
  balance?: number
  remaining?: number
  allocated?: number
  consumed?: number
  unlimited?: boolean
}

/** Normalized row for UI (remaining is meaningful when `unlimited` is false). */
export type CreditRowSummary = {
  remaining: number
  consumed: number
  allocated: number
  unlimited: boolean
}

export type CreditBalanceFetchResult = {
  summary: CreditRowSummary | null
  error?: string
}

function subscriptionRowsFromResponse(res: unknown): Array<{ id?: number | string }> {
  const data = (res as { data?: unknown }).data
  return Array.isArray(data) ? (data as Array<{ id?: number | string }>) : []
}

function balancesFromResponse(res: unknown): MeSubscriptionCreditBalanceRow[] {
  const data = (res as { data?: unknown }).data
  return Array.isArray(data) ? (data as MeSubscriptionCreditBalanceRow[]) : []
}

/** Row type matches requested credit (handles legacy `cubex_identifier` → `cubex_keywords`). */
function balancesMatchCreditType(rowCreditType: string, want: string): boolean {
  const t = rowCreditType.trim().toLowerCase()
  const w = want.trim().toLowerCase()
  if (t === w) return true
  if (w === "cubex_keywords" && t === "cubex_identifier") return true
  return false
}

export function normalizeSubscriptionCreditRow(row: MeSubscriptionCreditBalanceRow): CreditRowSummary {
  const unlimited = row.unlimited === true
  const allocated = typeof row.allocated === "number" ? row.allocated : 0
  const remainingRaw = row.remaining ?? row.balance
  const remainingNum = typeof remainingRaw === "number" ? Math.max(0, remainingRaw) : 0
  const consumedExplicit = row.consumed
  const consumed =
    typeof consumedExplicit === "number"
      ? consumedExplicit
      : unlimited
        ? 0
        : Math.max(0, allocated - remainingNum)
  if (unlimited) {
    return {
      remaining: 0,
      consumed: typeof consumedExplicit === "number" ? consumedExplicit : 0,
      allocated,
      unlimited: true,
    }
  }
  return {
    remaining: remainingNum,
    consumed,
    allocated,
    unlimited: false,
  }
}

/**
 * First `/auth/me/subscriptions` row whose `/subscriptions/:id/credits/balances` list includes `creditType`.
 * Omit `platform` to match Threats Hub (`loadHubTakedownCredits`): plain balances URL, no `?platform=`.
 * Pass `platform` when the caller wants the query string (e.g. org-scoped flows that expect it).
 */
/**
 * Credits for the active subscription linked to `organizationNumericId` (drp-be org-scoped balances).
 */
export async function fetchCreditSummaryForOrganization(
  organizationNumericId: number,
  creditTypeSnake: string,
  platform: "DRP" | "EASM" = "DRP",
  subscriptionId?: number | null,
): Promise<CreditBalanceFetchResult> {
  const want = creditTypeSnake.trim().toLowerCase()
  if (!Number.isInteger(organizationNumericId) || organizationNumericId < 1) {
    return { summary: null }
  }
  const params = new URLSearchParams({ platform })
  if (subscriptionId != null && Number.isInteger(subscriptionId) && subscriptionId >= 1) {
    params.set("subscriptionId", String(subscriptionId))
  }
  const balRes = await apiClient.get<MeSubscriptionCreditBalanceRow[]>(
    `/subscriptions/organizations/${organizationNumericId}/credits/balances?${params.toString()}`,
  )
  const apiError = (balRes as { error?: string }).error
  if (apiError) {
    return { summary: null, error: apiError }
  }
  const balances = balancesFromResponse(balRes)
  const hit = balances.find((b) => balancesMatchCreditType(b.creditType ?? "", want))
  if (hit != null) return { summary: normalizeSubscriptionCreditRow(hit) }
  return { summary: null }
}

/** Direct balances for a known subscription (used when org has an explicit billing subscription pick). */
export async function fetchCreditSummaryForSubscription(
  subscriptionId: number,
  creditTypeSnake: string,
  platform?: "DRP" | "EASM",
): Promise<CreditBalanceFetchResult> {
  const want = creditTypeSnake.trim().toLowerCase()
  if (!Number.isInteger(subscriptionId) || subscriptionId < 1) {
    return { summary: null }
  }
  const qs = platform != null ? `?platform=${encodeURIComponent(platform)}` : ""
  const balRes = await apiClient.get<MeSubscriptionCreditBalanceRow[]>(
    `/subscriptions/${subscriptionId}/credits/balances${qs}`,
  )
  const apiError = (balRes as { error?: string }).error
  if (apiError) {
    return { summary: null, error: apiError }
  }
  const balances = balancesFromResponse(balRes)
  const hit = balances.find((b) => balancesMatchCreditType(b.creditType ?? "", want))
  if (hit != null) return { summary: normalizeSubscriptionCreditRow(hit) }
  return { summary: null }
}

export async function fetchCreditSummaryFromMeSubscriptions(
  creditTypeSnake: string,
  platform?: "DRP" | "EASM",
): Promise<CreditRowSummary | null> {
  const want = creditTypeSnake.trim().toLowerCase()
  const activeId = getClientActiveSubscriptionId()
  if (activeId != null && Number.isInteger(activeId) && activeId >= 1) {
    const direct = await fetchCreditSummaryForSubscription(activeId, creditTypeSnake, platform)
    if (direct.summary != null) return direct.summary
  }
  const subRes = await apiClient.get<Array<{ id?: number | string }>>("/auth/me/subscriptions")
  if ((subRes as { error?: string }).error) return null
  const subList = subscriptionRowsFromResponse(subRes)
  const qs = platform != null ? `?platform=${encodeURIComponent(platform)}` : ""
  for (const sub of subList) {
    const subId = sub.id != null ? String(sub.id) : ""
    if (!subId) continue
    if (activeId != null && String(activeId) === subId) continue
    const balRes = await apiClient.get<MeSubscriptionCreditBalanceRow[]>(
      `/subscriptions/${subId}/credits/balances${qs}`,
    )
    if ((balRes as { error?: string }).error) continue
    const balances = balancesFromResponse(balRes)
    const hit = balances.find((b) => balancesMatchCreditType(b.creditType ?? "", want))
    if (hit != null) return normalizeSubscriptionCreditRow(hit)
  }
  return null
}

export type ClientCreditFetchContext = {
  subscriptionId?: number | null
  organizationNumericId?: number | null
}

/**
 * Client action credit lookup without requiring `view_subscription_usage_credits`.
 * Tries known subscription/org context first, then `/auth/me/subscriptions`.
 */
export async function fetchClientActionCreditSummary(
  creditTypeSnake: string,
  platform: "DRP" | "EASM" = "DRP",
  context: ClientCreditFetchContext = {},
): Promise<CreditRowSummary | null> {
  const subId = context.subscriptionId ?? getClientActiveSubscriptionId()
  if (subId != null && Number.isInteger(subId) && subId >= 1) {
    const direct = await fetchCreditSummaryForSubscription(subId, creditTypeSnake, platform)
    if (direct.summary != null) return direct.summary
  }

  const orgId = context.organizationNumericId
  if (orgId != null && Number.isInteger(orgId) && orgId >= 1) {
    const orgResult = await fetchCreditSummaryForOrganization(orgId, creditTypeSnake, platform, subId)
    if (orgResult.summary != null) return orgResult.summary
  }

  const fromMe = await fetchCreditSummaryFromMeSubscriptions(creditTypeSnake, platform)
  if (fromMe != null) return fromMe

  if (subId == null || !Number.isInteger(subId) || subId < 1) {
    const profileQuerySubId = getClientActiveSubscriptionId()
    const profileRes = await apiClient.get<{ subscriptionId?: number }>(
      "/auth/profile",
      profileQuerySubId != null ? { subscriptionId: String(profileQuerySubId) } : undefined,
      true,
    )
    const profileSubId = profileRes.data?.subscriptionId
    if (profileSubId != null && Number.isInteger(profileSubId) && profileSubId >= 1) {
      const direct = await fetchCreditSummaryForSubscription(profileSubId, creditTypeSnake, platform)
      if (direct.summary != null) return direct.summary
    }
  }

  return null
}

/** Remaining count for UI (unlimited subscriptions show as 0). */
export function creditDisplayRemaining(summary: CreditRowSummary | null | undefined): number {
  if (!summary || summary.unlimited) return 0
  return Math.max(0, summary.remaining)
}

/** Optimistic decrement for increment-type rows; unlimited rows are unchanged. */
export function applyCreditRowConsumption(
  prev: CreditRowSummary | null,
  consumed: number,
  priorRemainingFromPrecheck?: number | null,
): CreditRowSummary | null {
  if (consumed <= 0) return prev
  if (prev?.unlimited) return prev
  if (prev) {
    return {
      ...prev,
      remaining: Math.max(0, prev.remaining - consumed),
      consumed: prev.consumed + consumed,
    }
  }
  if (typeof priorRemainingFromPrecheck === "number") {
    return {
      remaining: Math.max(0, priorRemainingFromPrecheck - consumed),
      consumed: 0,
      allocated: 0,
      unlimited: false,
    }
  }
  return prev
}
