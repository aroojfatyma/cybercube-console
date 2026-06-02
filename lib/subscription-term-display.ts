export type SubscriptionExpiryDisplay = {
  primary: string
  secondary: string
  primaryClassName?: string
}

export function formatSubscriptionShortDate(value?: string): string {
  if (!value) return "Not set"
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

export function daysUntilSubscriptionEnd(end?: string): number | null {
  if (!end) return null
  const endDate = new Date(end)
  if (Number.isNaN(endDate.getTime())) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  endDate.setHours(0, 0, 0, 0)

  return Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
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
      secondary: `Ends ${formattedEnd}`,
      primaryClassName: days <= 30 ? "text-amber-400" : undefined,
    }
  }

  if (days === 0) {
    return {
      primary: "Expires today",
      secondary: `Ends ${formattedEnd}`,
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
