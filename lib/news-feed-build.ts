/**
 * Builds the news feed by fetching RSS sources in parallel. Used by /api/news/feed and /api/news/item.
 */
import Parser from "rss-parser"
import type { NewsFeedBody, NewsFeedItem } from "@/lib/news-feed-cache"

const MAX_ITEMS_PER_FEED = 10
const PER_FEED_TIMEOUT_MS = 8_000

const parser = new Parser({
  customFields: {
    item: [
      "media:content",
      "media:thumbnail",
      "media:group",
      "enclosure",
      "content:encoded",
      "content:encodedSnippet",
      "description",
      "summary",
      "content",
      "dc:description",
      "itunes:summary",
      "itunes:subtitle",
    ],
    feed: ["title", "description", "dc:description"],
  },
  requestOptions: {
    timeout: 10_000,
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      Accept: "application/rss+xml, application/xml, text/xml, */*",
    },
  },
})

const RSS_FEEDS = [
  "https://feeds.feedburner.com/TheHackersNews?format=xml",
  "https://krebsonsecurity.com/feed/",
  "https://www.csoonline.com/feed",
  "https://www.darkreading.com/rss.xml",
  "https://feeds.feedburner.com/eset/blog",
  "https://nakedsecurity.sophos.com/feed/",
  "https://www.securitymagazine.com/rss/15",
  "https://english.ncsc.nl/rss",
  "https://www.cisa.gov/news-events/cybersecurity-advisories/all.xml",
]

function stripHtml(html: string): string {
  if (!html) return ""
  let cleaned = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, "")
  cleaned = cleaned.replace(/<[^>]*>/g, " ")
  cleaned = cleaned
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&hellip;/g, "...")
  cleaned = cleaned.replace(/\s+/g, " ").trim()
  cleaned = cleaned.replace(/https?:\/\/[^\s]+/g, "")
  cleaned = cleaned.replace(/srcset=["'][^"']*["']/gi, "")
  cleaned = cleaned.replace(/data-[^=]*="[^"]*"/gi, "")
  cleaned = cleaned.replace(/src=["'][^"']*["']/gi, "")
  return cleaned.trim()
}

async function processFeed(
  feedUrl: string
): Promise<{ items: NewsFeedItem[]; source: string; error?: string }> {
  try {
    const feed = await parser.parseURL(feedUrl)
    const sourceName = feed.title || new URL(feedUrl).hostname
    const items: NewsFeedItem[] = []
    const itemsToProcess = (feed.items || []).slice(0, MAX_ITEMS_PER_FEED)

    for (const item of itemsToProcess) {
      const guid = item.guid || item.link || `${sourceName}-${item.title}`
      const safeId = Buffer.from(guid).toString("base64url")

      let image: string | undefined
      if (item.enclosure?.url && item.enclosure.type?.startsWith("image/")) {
        image = item.enclosure.url
      } else if ((item as Record<string, unknown>)["media:content"]?.$?.url) {
        image = ((item as Record<string, unknown>)["media:content"] as { $: { url: string } }).$.url
      } else if ((item as Record<string, unknown>)["media:thumbnail"]?.$?.url) {
        image = ((item as Record<string, unknown>)["media:thumbnail"] as { $: { url: string } }).$.url
      } else if (item.content) {
        const imgMatch = item.content.match(/<img[^>]+src="([^"]+)"/i)
        if (imgMatch) image = imgMatch[1]
      }

      const rawContent =
        (item as Record<string, unknown>)["content:encoded"] ||
        (item as Record<string, unknown>)["content:encodedSnippet"] ||
        item.content ||
        (item as Record<string, unknown>)["dc:description"] ||
        item.description ||
        item.contentSnippet ||
        (item as Record<string, unknown>)["summary"] ||
        (item as Record<string, unknown>)["itunes:summary"] ||
        (item as Record<string, unknown>)["itunes:subtitle"] ||
        ""

      let fullContent = rawContent as string
      if (fullContent && fullContent.includes("<")) {
        fullContent = fullContent
          .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
          .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
          .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, "")
          .replace(/on\w+="[^"]*"/gi, "")
          .trim()
      }

      let snippet = (item.contentSnippet || "") as string
      if (snippet) snippet = stripHtml(snippet)
      if (!snippet || snippet.length < 50) {
        if (fullContent) {
          const plainText = stripHtml(fullContent)
          snippet = plainText.substring(0, 300)
          const lastPeriod = snippet.lastIndexOf(".")
          if (lastPeriod > 100) snippet = snippet.substring(0, lastPeriod + 1)
        }
      }
      snippet = stripHtml(snippet).substring(0, 300).trim()

      const pubDate =
        (item as Record<string, unknown>).isoDate as string | undefined ||
        item.pubDate ||
        new Date().toISOString()

      items.push({
        id: safeId,
        title: item.title || "Untitled",
        link: item.link || "",
        pubDate,
        content: fullContent,
        contentSnippet: snippet,
        image,
        source: sourceName,
        guid,
      })
    }

    return { items, source: sourceName }
  } catch (error) {
    const sourceName = new URL(feedUrl).hostname
    console.error(`[news/feed] Error fetching ${feedUrl}:`, error)
    return {
      items: [],
      source: sourceName,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Request timed out after ${ms}ms`)), ms)
    ),
  ])
}

export async function buildFeed(): Promise<NewsFeedBody> {
  const allNews: NewsFeedItem[] = []
  const seenGuids = new Set<string>()
  const feedErrors: Array<{ source: string; error: string }> = []

  const feedPromises = RSS_FEEDS.map((feedUrl) =>
    withTimeout(processFeed(feedUrl), PER_FEED_TIMEOUT_MS)
  )
  const feedResults = await Promise.allSettled(feedPromises)

  for (const result of feedResults) {
    if (result.status === "fulfilled") {
      const { items, source, error } = result.value
      if (error) feedErrors.push({ source, error })
      for (const item of items) {
        const dedupeKey = `${item.source}:${item.guid || item.id}`
        if (seenGuids.has(dedupeKey)) continue
        seenGuids.add(dedupeKey)
        allNews.push(item)
      }
    } else {
      const idx = feedResults.indexOf(result)
      const feedUrl = RSS_FEEDS[idx]
      const sourceName = feedUrl ? new URL(feedUrl).hostname : "unknown"
      feedErrors.push({
        source: sourceName,
        error: result.reason instanceof Error ? result.reason.message : "Failed to fetch feed",
      })
    }
  }

  allNews.sort((a, b) => {
    const dateA = new Date(a.pubDate || 0).getTime()
    const dateB = new Date(b.pubDate || 0).getTime()
    return dateB - dateA
  })

  return {
    news: allNews,
    errors: feedErrors.length > 0 ? feedErrors : undefined,
    stats: {
      total: allNews.length,
      sources: RSS_FEEDS.length,
      failed: feedErrors.length,
    },
  }
}
