/**
 * TPRM vendor quota on subscriptions: max approved third-party vendors per org under the subscription.
 * Pending requests do not count; available slots = limit − approved count (computed server-side for enforcement).
 */

export type TprmVendorLimitParse =
  | { kind: "unlimited" }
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
  if (t === "") return { kind: "unlimited" }
  if (!/^\d+$/.test(t)) {
    return {
      kind: "invalid",
      message:
        "TPRM vendor limit must be a whole number (0 or greater), or leave blank for unlimited.",
    }
  }
  return { kind: "limit", value: parseInt(t, 10) }
}
