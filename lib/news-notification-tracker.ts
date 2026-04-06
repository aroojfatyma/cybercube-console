/**
 * Tracks RSS news item ids across feed refreshes so we only emit NEW_NEWS_MATCH for newly seen items.
 * In-memory (per Node process): survives cache TTL; cleared on cold start.
 */
import type { NewsFeedBody, NewsFeedItem } from "@/lib/news-feed-cache"

const MAX_TRACKED_IDS = 8000

const seenNewsIds = new Set<string>()
let trackerWarmedUp = false

function trimTrackedIds(): void {
  while (seenNewsIds.size > MAX_TRACKED_IDS) {
    const first = seenNewsIds.values().next().value as string | undefined
    if (first === undefined) break
    seenNewsIds.delete(first)
  }
}

/**
 * After building a fresh news body, emit notifications for items not seen in a prior refresh.
 * First successful pass only seeds ids so the initial full feed does not notify everyone.
 */
export function trackAndEmitNewNewsItems(
  body: NewsFeedBody,
  emit: (item: NewsFeedItem) => Promise<void>,
): void {
  if (!process.env.NOTIFICATION_EVENT_EMIT_TOKEN) return

  if (!trackerWarmedUp) {
    for (const item of body.news) seenNewsIds.add(item.id)
    trackerWarmedUp = true
    trimTrackedIds()
    return
  }

  for (const item of body.news) {
    if (seenNewsIds.has(item.id)) continue
    seenNewsIds.add(item.id)
    void emit(item).catch((error) =>
      console.error("[news-notification-tracker] emit failed", error?.message ?? error),
    )
  }
  trimTrackedIds()
}
