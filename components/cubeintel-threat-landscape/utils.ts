/** Time range to publishedSince timestamp (ms). Dashboard uses 7d, 30d, 90d. */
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
