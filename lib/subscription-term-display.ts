import {
  SUBSCRIPTION_EXPIRY_TIME_LABEL,
  extractSubscriptionDatePart,
  getRiyadhCalendarDateParts,
  isPastSubscriptionExpiry,
} from "@/lib/subscription-status"

export type SubscriptionExpiryDisplay = {
  primary: string
  secondary: string
  primaryClassName?: string
}

export function formatSubscriptionShortDate(value?: string): string {
  if (!value) return "Not set"
  const datePart = extractSubscriptionDatePart(value)
  if (datePart) {
    const [y, m, d] = datePart.split("-").map(Number)
    const date = new Date(Date.UTC(y, m - 1, d))
    if (!Number.isNaN(date.getTime())) {
      return new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(date)
    }
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date)
}

export function getSubscriptionStartDate(sub?: {
  termStart?: string
  startDate?: string
  createdAt?: string
}): string {
  return formatSubscriptionShortDate(sub?.createdAt || sub?.startDate || sub?.termStart)
}

export function daysUntilSubscriptionEnd(end?: string, now: Date = new Date()): number | null {
  const datePart = extractSubscriptionDatePart(end)
  if (!datePart) return null

  const [ey, em, ed] = datePart.split("-").map(Number)
  const today = getRiyadhCalendarDateParts(now)
  const todayUtc = Date.UTC(today.year, today.month - 1, today.day)
  const endDayUtc = Date.UTC(ey, em - 1, ed)
  const calendarDiff = Math.round((endDayUtc - todayUtc) / (1000 * 60 * 60 * 24))

  if (calendarDiff > 0) return calendarDiff
  if (calendarDiff < 0) return calendarDiff
  return isPastSubscriptionExpiry(end, now) ? -1 : 0
}

export function getSubscriptionExpiryDisplay(end?: string): SubscriptionExpiryDisplay {
  if (!end) {
    return {
      primary: "No end date",
      secondary: "Not configured",
    }
  }

  const formattedEnd = formatSubscriptionShortDate(end)
  const days = daysUntilSubscriptionEnd(end)

  if (days === null) {
    return {
      primary: "Review term",
      secondary: formattedEnd,
    }
  }

  if (days > 0) {
    return {
      primary: `Expires in ${days} day${days === 1 ? "" : "s"}`,
      secondary: `Ends ${formattedEnd} at ${SUBSCRIPTION_EXPIRY_TIME_LABEL}`,
      primaryClassName: days <= 30 ? "text-amber-400" : undefined,
    }
  }

  if (days === 0) {
    return {
      primary: "Expires today",
      secondary: `Ends at ${SUBSCRIPTION_EXPIRY_TIME_LABEL}`,
      primaryClassName: "text-amber-400",
    }
  }

  const daysAgo = Math.abs(days)
  return {
    primary: `Expired ${daysAgo} day${daysAgo === 1 ? "" : "s"} ago`,
    secondary: `Ended ${formattedEnd}`,
    primaryClassName: "text-destructive",
  }
}

/** Short line for KPI cards (e.g. Contract / Renewal subtext). */
export function getSubscriptionRenewalSummary(end?: string): string {
  return getSubscriptionExpiryDisplay(end).primary
}
