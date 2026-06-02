/** Backend expires subscriptions at 6:00 PM Asia/Riyadh on the configured end date. */
export const SUBSCRIPTION_EXPIRY_TIMEZONE = "Asia/Riyadh"
export const SUBSCRIPTION_EXPIRY_UTC_OFFSET = "+03:00"
export const SUBSCRIPTION_EXPIRY_HOUR = 18

export type SubscriptionStatusInput = {
  status?: string
  startDate?: string
  termStart?: string
  endDate?: string
  termEnd?: string
}

export function extractSubscriptionDatePart(value?: string): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/)
  return match?.[1] ?? null
}

/** Instant when the subscription term ends (6:00 PM Riyadh on endDate). */
export function getSubscriptionExpiryInstant(end?: string): Date | null {
  if (!end) return null
  const datePart = extractSubscriptionDatePart(end)
  if (datePart) {
    const hour = String(SUBSCRIPTION_EXPIRY_HOUR).padStart(2, "0")
    const instant = new Date(`${datePart}T${hour}:00:00${SUBSCRIPTION_EXPIRY_UTC_OFFSET}`)
    if (!Number.isNaN(instant.getTime())) return instant
  }
  const parsed = new Date(end)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export function getRiyadhCalendarDateParts(date: Date = new Date()): {
  year: number
  month: number
  day: number
} {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: SUBSCRIPTION_EXPIRY_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
  const parts = formatter.formatToParts(date)
  const read = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  return { year: read("year"), month: read("month"), day: read("day") }
}

export function isPastSubscriptionExpiry(end?: string, now: Date = new Date()): boolean {
  const instant = getSubscriptionExpiryInstant(end)
  if (!instant) return false
  return now.getTime() >= instant.getTime()
}

export function isBeforeSubscriptionStart(
  sub: Pick<SubscriptionStatusInput, "startDate" | "termStart">,
  now: Date = new Date(),
): boolean {
  const startValue = sub.startDate || sub.termStart
  const startPart = extractSubscriptionDatePart(startValue)
  if (!startPart) return false

  const [sy, sm, sd] = startPart.split("-").map(Number)
  const today = getRiyadhCalendarDateParts(now)
  const todayUtc = Date.UTC(today.year, today.month - 1, today.day)
  const startUtc = Date.UTC(sy, sm - 1, sd)
  return todayUtc < startUtc
}

export function formatSubscriptionStatusLabel(status?: string): string {
  const normalized = String(status || "").toLowerCase()
  if (normalized === "poc") return "PoC"
  if (!normalized) return "Active"
  return normalized.charAt(0).toUpperCase() + normalized.slice(1)
}

export function isSubscriptionExpiredApiStatus(status?: string): boolean {
  const normalized = String(status || "").toLowerCase()
  return normalized === "expired" || normalized === "closed"
}

/**
 * Display status: trust API `expired`/`closed`, then term dates at 6 PM Riyadh, else formatted API status.
 */
export function getEffectiveSubscriptionStatus(sub: SubscriptionStatusInput): string {
  if (isSubscriptionExpiredApiStatus(sub.status)) {
    return formatSubscriptionStatusLabel(sub.status)
  }

  const label = formatSubscriptionStatusLabel(sub.status)
  if (label === "Draft" || label === "Suspended") return label

  if (isBeforeSubscriptionStart(sub)) return "Pending"

  const endValue = sub.endDate || sub.termEnd
  if (endValue && isPastSubscriptionExpiry(endValue)) return "Expired"

  return label
}

/** Status string for subscription lists (users page, tables). */
export function resolveSubscriptionListStatus(sub: SubscriptionStatusInput): string {
  return getEffectiveSubscriptionStatus(sub)
}

export function isSubscriptionActive(sub: SubscriptionStatusInput): boolean {
  const raw = String(sub.status || "").toLowerCase()
  if (raw === "draft" || raw === "suspended" || raw === "closed" || raw === "expired") {
    return false
  }

  if (isBeforeSubscriptionStart(sub)) return false

  const endValue = sub.endDate || sub.termEnd
  if (endValue && isPastSubscriptionExpiry(endValue)) return false

  return raw === "active" || raw === "poc" || !raw
}

export const SUBSCRIPTION_EXPIRY_TIME_LABEL = "6:00 PM (Riyadh)"
