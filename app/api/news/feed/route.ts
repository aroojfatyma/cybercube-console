/**
 * News Intelligence feed API – cached, fast per-feed timeout, Cache-Control for CDN/browser.
 */
export const runtime = "nodejs"
export const maxDuration = 30

import { NextResponse } from "next/server"
import { getFeedCache, setFeedCache } from "@/lib/news-feed-cache"
import { buildFeed } from "@/lib/news-feed-build"
import { buildNewsNotificationEmit } from "@/lib/cubeintel-notification-build"
import { emitDrpNotificationEvent } from "@/lib/drp-notification-emit"
import { trackAndEmitNewNewsItems } from "@/lib/news-notification-tracker"

const CACHE_CONTROL_HEADER = "public, s-maxage=120, stale-while-revalidate=60"

export async function GET() {
  try {
    const cached = getFeedCache()
    if (cached) {
      return NextResponse.json(cached, {
        headers: { "Cache-Control": CACHE_CONTROL_HEADER },
      })
    }

    const body = await buildFeed()
    trackAndEmitNewNewsItems(body, async (item) => {
      await emitDrpNotificationEvent(buildNewsNotificationEmit(item))
    })
    setFeedCache(body)

    return NextResponse.json(body, {
      headers: { "Cache-Control": CACHE_CONTROL_HEADER },
    })
  } catch (error) {
    console.error("[news/feed] Error:", error)
    return NextResponse.json({ error: "Failed to fetch news" }, { status: 500 })
  }
}
