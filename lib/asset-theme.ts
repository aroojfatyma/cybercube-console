/**
 * CubeSight Assets theme helpers.
 *
 * - ASSET_PURPLE / chart fills: brand decoration only (donuts, bar series, chips).
 * - score* / risk* / status*: semantic green / amber / red for health & risk.
 */

export const ASSET_PURPLE = {
  chart1: "#7c5bc8",
  chart2: "#8c70d2",
  chart3: "#7d5fa8",
  chart4: "#a78bfa",
  chart5: "#362766",
  primary: "#6f4ab1",
} as const

export const ASSET_CHART_FILLS = [
  ASSET_PURPLE.chart1,
  ASSET_PURPLE.chart2,
  ASSET_PURPLE.chart3,
  ASSET_PURPLE.chart4,
  ASSET_PURPLE.chart5,
] as const

export const DNS_TYPE_FILLS: Record<string, string> = {
  NS: ASSET_PURPLE.chart1,
  TXT: ASSET_PURPLE.chart3,
  MX: ASSET_PURPLE.chart2,
  A: ASSET_PURPLE.chart5,
  CNAME: ASSET_PURPLE.chart4,
}

/** Percentage / health score text: green ≥80, amber ≥60, red otherwise */
export function scoreToneClass(score: number): string {
  const clamped = Math.max(0, Math.min(100, score))
  if (clamped >= 80) return "text-emerald-400"
  if (clamped >= 60) return "text-amber-300"
  return "text-rose-400"
}

/** Percentage / health score bar fill */
export function scoreBarClass(score: number): string {
  const clamped = Math.max(0, Math.min(100, score))
  if (clamped >= 80) return "bg-emerald-500"
  if (clamped >= 60) return "bg-amber-400"
  return "bg-rose-500"
}

/** High / Medium / Low risk badges */
export function riskBadgeClass(risk: string): string {
  const normalized = risk.toLowerCase()
  if (normalized === "high" || normalized === "critical") {
    return "border-rose-500/40 bg-rose-500/10 text-rose-300"
  }
  if (normalized === "medium") {
    return "border-amber-500/40 bg-amber-500/10 text-amber-300"
  }
  return "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
}

/**
 * Status / state badges (active, expired, open, verified, etc.).
 * Uses semantic colors — not brand purple.
 */
export function statusBadgeClass(status: string): string {
  const normalized = status.toLowerCase()

  // Positive / healthy
  if (
    normalized.includes("active") ||
    normalized.includes("ok") ||
    normalized === "valid" ||
    normalized === "yes" ||
    normalized === "verified" ||
    normalized === "managed" ||
    normalized === "secure" ||
    normalized === "restricted" ||
    normalized === "private" ||
    normalized === "low" ||
    normalized === "https" ||
    (normalized.includes("https") && normalized.includes("yes"))
  ) {
    return "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
  }

  // Neutral closed / offline
  if (normalized === "closed" || normalized === "down" || normalized === "offline" || normalized === "dormant") {
    return "border-muted-foreground/40 bg-muted/30 text-muted-foreground"
  }

  // Caution (open ports, public exposure, pending)
  if (
    normalized === "open" ||
    normalized === "public" ||
    normalized === "exposed" ||
    normalized.includes("expir") ||
    normalized.includes("monitor") ||
    normalized.includes("medium") ||
    normalized.includes("pending") ||
    normalized.includes("filter") ||
    normalized.includes("warning") ||
    normalized.includes("unmanaged")
  ) {
    if (normalized.includes("expired") || normalized.includes("unmanaged")) {
      return "border-rose-500/40 bg-rose-500/10 text-rose-300"
    }
    return "border-amber-500/40 bg-amber-500/10 text-amber-300"
  }

  // Danger
  if (
    normalized.includes("critical") ||
    normalized === "high" ||
    normalized === "no"
  ) {
    return "border-rose-500/40 bg-rose-500/10 text-rose-300"
  }

  return "border-border/70 bg-muted/30 text-muted-foreground"
}

/** Cert validity bar by days remaining */
export function certValidityBarClass(days: number | null): string {
  if (days != null && days < 0) return "bg-rose-500"
  if (days != null && days < 30) return "bg-amber-400"
  return "bg-emerald-500"
}
