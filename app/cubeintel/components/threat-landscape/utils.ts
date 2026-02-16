/** Time range to publishedSince timestamp (ms). Dashboard uses 7d, 30d, 90d, custom. */
export function getPublishedSince(timeRange: string): number {
  const now = Date.now()
  switch (timeRange) {
    case "7d":
      return now - 7 * 24 * 60 * 60 * 1000
    case "30d":
      return now - 30 * 24 * 60 * 60 * 1000
    case "90d":
      return now - 90 * 24 * 60 * 60 * 1000
    default:
      return now - 7 * 24 * 60 * 60 * 1000
  }
}

/** Start of day (local) for YYYY-MM-DD string, in ms. */
function startOfDayMs(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1).getTime()
}

/** End of day (local) for YYYY-MM-DD string, in ms. */
function endOfDayMs(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1, 23, 59, 59, 999).getTime()
}

/** Params for landscape API: publishedSince and optional publishedUntil (custom range). */
export function getTimeRangeParams(
  timeRange: string,
  customDateStart?: string,
  customDateEnd?: string
): { publishedSince: number; publishedUntil?: number } {
  if (timeRange === "custom" && customDateStart && customDateEnd) {
    return {
      publishedSince: startOfDayMs(customDateStart),
      publishedUntil: endOfDayMs(customDateEnd),
    }
  }
  const publishedSince = getPublishedSince(timeRange)
  return { publishedSince }
}
