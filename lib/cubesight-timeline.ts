export type CubeSightDateFilterMode = "last24" | "last7" | "last30" | "last90" | "last365" | "custom"

/** Default CubeSight dashboard timeline when no persisted preference exists. */
export const DEFAULT_CUBESIGHT_DATE_FILTER_MODE: CubeSightDateFilterMode = "last365"

const DAY_MS = 24 * 60 * 60 * 1000

export function formatDateForApi(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function resolveCubeSightDateRange(
  mode: CubeSightDateFilterMode,
  customStartDate: string,
  customEndDate: string,
): { startDate: string; endDate: string } {
  const now = new Date()

  if (mode === "custom") {
    const fallbackStart = new Date(now.getTime() - 365 * DAY_MS)
    return {
      startDate: customStartDate || formatDateForApi(fallbackStart),
      endDate: customEndDate || formatDateForApi(now),
    }
  }

  const from = new Date(now)
  if (mode === "last24") {
    from.setHours(now.getHours() - 24)
  } else if (mode === "last7") {
    from.setDate(now.getDate() - 7)
  } else if (mode === "last30") {
    from.setDate(now.getDate() - 30)
  } else if (mode === "last90") {
    from.setDate(now.getDate() - 90)
  } else {
    from.setDate(now.getDate() - 365)
  }

  return {
    startDate: formatDateForApi(from),
    endDate: formatDateForApi(now),
  }
}
