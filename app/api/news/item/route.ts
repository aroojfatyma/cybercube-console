/**
 * Returns a single news item by id. Uses feed cache so it's fast when feed was recently loaded.
 */
export const runtime = "nodejs"
export const maxDuration = 15

import { NextRequest, NextResponse } from "next/server"
import { requireCubeIntelAccess } from "@/lib/subscription-product-access"
import { getFeedCache, setFeedCache } from "@/lib/news-feed-cache"
import { buildFeed } from "@/lib/news-feed-build"
import { buildPersistedNewsFeed, getNewsArticleById } from "@/lib/cubeintel/news-articles"

export async function GET(request: NextRequest) {
  const denied = await requireCubeIntelAccess(request)
  if (denied) return denied

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json({ error: "id parameter is required" }, { status: 400 })
    }

    const persistedItem = await getNewsArticleById(id)
    if (persistedItem) {
      return NextResponse.json(persistedItem, {
        headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=60" },
      })
    }

    let body = getFeedCache()
    if (!body) {
      const rssBody = await buildFeed()
      body = await buildPersistedNewsFeed(rssBody)
      setFeedCache(body)
    }

    let item = body.news.find((n) => n.id === id)
    if (!item) {
      item = body.news.find((n) => {
        if (!n.guid) return false
        try {
          const safeId = Buffer.from(n.guid).toString("base64url")
          return safeId === id
        } catch {
          return false
        }
      })
    }

    if (!item) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 })
    }

    return NextResponse.json(item, {
      headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=60" },
    })
  } catch (error) {
    console.error("[news/item] Error:", error)
    return NextResponse.json({ error: "Failed to fetch item" }, { status: 500 })
  }
}
