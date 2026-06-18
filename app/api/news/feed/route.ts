/**
 * News Intelligence feed API - DB-backed and cached for fast page loads.
 */
export const runtime = "nodejs"
export const maxDuration = 15

import { NextRequest, NextResponse } from "next/server"
import { requireCubeIntelAccess } from "@/lib/subscription-product-access"
import { getFeedCache, setFeedCache } from "@/lib/news-feed-cache"
import { listNewsArticles } from "@/lib/cubeintel/news-articles"

const CACHE_CONTROL_HEADER = "public, s-maxage=120, stale-while-revalidate=60"

export async function GET(request: NextRequest) {
  const denied = await requireCubeIntelAccess(request)
  if (denied) return denied

  try {
    const cached = getFeedCache()
    if (cached) {
      return NextResponse.json(cached, {
        headers: { "Cache-Control": CACHE_CONTROL_HEADER },
      })
    }

    const news = await listNewsArticles({ taggedOnly: true })
    const body = {
      news,
      stats: {
        total: news.length,
        sources: 0,
        failed: 0,
      },
    }
    setFeedCache(body)

    return NextResponse.json(body, {
      headers: { "Cache-Control": CACHE_CONTROL_HEADER },
    })
  } catch (error) {
    console.error("[news/feed] Error:", error)
    return NextResponse.json({ error: "Failed to fetch news" }, { status: 500 })
  }
}
