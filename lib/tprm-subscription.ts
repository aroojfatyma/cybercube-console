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
