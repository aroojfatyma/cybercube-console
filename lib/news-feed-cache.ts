/**
 * In-memory cache for the news feed. Shared by /api/news/feed and /api/news/item.
 * TTL 3 minutes so repeat visits and item-by-id are fast.
 */
const CACHE_TTL_MS = 3 * 60 * 1000 // 3 minutes

export interface NewsFeedItem {
  id: string
  title: string
  link: string
  pubDate: string
  content: string
  contentSnippet: string
  image?: string
  source: string
  guid?: string
  aiTags?: Record<string, unknown>
  aiTaggingStatus?: string
  aiModel?: string
  aiTaggedAt?: string
}

export interface NewsFeedBody {
  news: NewsFeedItem[]
  errors?: Array<{ source: string; error: string }>
  stats: { total: number; sources: number; failed: number }
}

let cache: { body: NewsFeedBody; expires: number } | null = null

export function getFeedCache(): NewsFeedBody | null {
  if (!cache || Date.now() > cache.expires) return null
  return cache.body
}

export function setFeedCache(body: NewsFeedBody): void {
  cache = { body, expires: Date.now() + CACHE_TTL_MS }
}
