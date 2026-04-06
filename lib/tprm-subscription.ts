/** Subscription field: max approved third-party vendors per org (empty form → 0). */

export type TprmVendorLimitParse =
  | { kind: "limit"; value: number }
  | { kind: "invalid"; message: string }

export function tprmVendorLimitToFormValue(v: unknown): string {
  if (v === null || v === undefined) return ""
  const n = typeof v === "number" ? v : Number(v)
  if (!Number.isFinite(n) || n < 0) return ""
  return String(Math.floor(n))
}

export function parseTprmVendorLimitInput(raw: string): TprmVendorLimitParse {
  const t = raw.trim()
  if (t === "") return { kind: "limit", value: 0 }
  if (!/^\d+$/.test(t)) {
    return {
      kind: "invalid",
      message: "TPRM vendor limit must be a whole number (0 or greater).",
    }
  }
  return { kind: "limit", value: parseInt(t, 10) }
}

/**
 * Ensures `third_party_watchlist` credit allocation matches the subscription TPRM vendor limit
 * (vendor requests enforce this credit type on drp-be).
 */
export function mergeThirdPartyWatchlistAllocation(
  allocations: { creditType: string; allocated: number }[],
  tprmParsed: TprmVendorLimitParse,
): { creditType: string; allocated: number }[] {
  if (tprmParsed.kind === "invalid") return allocations
  const allocated = Math.max(0, tprmParsed.value)
  const rest = allocations.filter((a) => a.creditType !== "third_party_watchlist")
  rest.push({ creditType: "third_party_watchlist", allocated })
  return rest
}
