/**
 * Builds the news feed by fetching RSS sources in parallel. Used by /api/news/feed and /api/news/item.
 */
import Parser from "rss-parser"
import type { NewsFeedBody, NewsFeedItem } from "@/lib/news-feed-cache"

const MAX_ITEMS_PER_FEED = 10
const PER_FEED_TIMEOUT_MS = 8_000

interface RssFeedSource {
  url: string
  sourceName?: string
}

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

const RSS_FEEDS: RssFeedSource[] = [
  { url: "https://feeds.feedburner.com/TheHackersNews?format=xml" },
  { url: "https://krebsonsecurity.com/feed/", sourceName: "Krebs on Security" },
  { url: "https://www.csoonline.com/feed", sourceName: "CSO Online" },
  { url: "https://www.darkreading.com/rss.xml", sourceName: "Dark Reading" },
  { url: "https://feeds.feedburner.com/eset/blog", sourceName: "ESET Blog" },
  { url: "https://nakedsecurity.sophos.com/feed/", sourceName: "Naked Security" },
  { url: "https://www.securitymagazine.com/rss/15", sourceName: "Security Magazine" },
  { url: "https://english.ncsc.nl/rss", sourceName: "NCSC Netherlands" },
  { url: "https://www.cisa.gov/news-events/cybersecurity-advisories/all.xml", sourceName: "CISA Advisories" },
  { url: "https://www.bleepingcomputer.com/feed/", sourceName: "BleepingComputer" },
  { url: "https://www.cyberscoop.com/feed/", sourceName: "CyberScoop" },
  { url: "https://feeds.feedburner.com/securityweek", sourceName: "SecurityWeek" },
  { url: "https://www.helpnetsecurity.com/feed/", sourceName: "Help Net Security" },
  { url: "https://www.infosecurity-magazine.com/rss/news/", sourceName: "InfoSecurity Magazine" },
  { url: "https://www.welivesecurity.com/feed/", sourceName: "WeLiveSecurity" },
  { url: "https://news.sophos.com/en-us/feed/", sourceName: "Sophos News" },
  { url: "https://www.trendmicro.com/en_us/research.html/rss.xml", sourceName: "Trend Micro Blog" },
  { url: "https://securelist.com/feed/", sourceName: "Kaspersky Securelist" },
  { url: "https://www.proofpoint.com/us/rss.xml", sourceName: "Proofpoint Blog" },
  { url: "https://blog.rapid7.com/rss/", sourceName: "Rapid7 Blog" },
  { url: "https://techcrunch.com/tag/security/feed/", sourceName: "TechCrunch Security" },
  { url: "https://www.zdnet.com/topic/security/rss.xml", sourceName: "ZDNet Security" },
  { url: "https://feeds.arstechnica.com/arstechnica/security", sourceName: "Ars Technica Security" },
  { url: "https://www.wired.com/feed/category/security/latest/rss", sourceName: "Wired Security" },
  { url: "https://cybernews.com/feed/", sourceName: "CyberNews" },
  { url: "https://www.hackread.com/feed/", sourceName: "Hackread" },
  { url: "https://securityaffairs.co/wordpress/feed", sourceName: "Security Affairs" },
  { url: "https://gbhackers.com/feed/", sourceName: "GBHackers" },
  { url: "https://latesthackingnews.com/feed/", sourceName: "Latest Hacking News" },
]

const SOURCE_NAME_NORMALIZATIONS: Record<string, string> = {
  "subscribe to security magazine": "Security Magazine",
}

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
  feedSource: RssFeedSource
): Promise<{ items: NewsFeedItem[]; source: string; error?: string }> {
  const { url: feedUrl, sourceName: sourceOverride } = feedSource
  try {
    const feed = await parser.parseURL(feedUrl)
    const sourceName = normalizeSourceName(sourceOverride || feed.title || new URL(feedUrl).hostname)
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
    const sourceName = normalizeSourceName(feedSource.sourceName || new URL(feedSource.url).hostname)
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

function normalizeSourceName(sourceName: string): string {
  const trimmed = sourceName.trim()
  const normalized = SOURCE_NAME_NORMALIZATIONS[trimmed.toLowerCase()]
  return normalized || trimmed
}

function normalizeLinkForDedupe(link: string): string {
  if (!link) return ""

  try {
    const url = new URL(link)
    url.hash = ""

    const trackingParams = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "utm_id",
      "fbclid",
      "gclid",
      "mc_cid",
      "mc_eid",
    ]

    for (const key of trackingParams) {
      url.searchParams.delete(key)
    }

    const sortedParams = new URLSearchParams(
      Array.from(url.searchParams.entries()).sort(([a], [b]) => a.localeCompare(b))
    )
    const pathname = url.pathname.replace(/\/+$/, "") || "/"
    const search = sortedParams.toString()

    return `${url.origin.toLowerCase()}${pathname}${search ? `?${search}` : ""}`
  } catch {
    return link.trim().replace(/\/+$/, "")
  }
}

function normalizeTitleForDedupe(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function getPublishedDay(pubDate: string): string {
  if (!pubDate) return ""
  const timestamp = new Date(pubDate).getTime()
  if (Number.isNaN(timestamp)) return ""
  return new Date(timestamp).toISOString().slice(0, 10)
}

export async function buildFeed(): Promise<NewsFeedBody> {
  const allNews: NewsFeedItem[] = []
  const seenArticleKeys = new Set<string>()
  const feedErrors: Array<{ source: string; error: string }> = []

  const feedPromises = RSS_FEEDS.map((feedSource) =>
    withTimeout(processFeed(feedSource), PER_FEED_TIMEOUT_MS)
  )
  const feedResults = await Promise.allSettled(feedPromises)

  for (const [idx, result] of feedResults.entries()) {
    if (result.status === "fulfilled") {
      const { items, source, error } = result.value
      if (error) feedErrors.push({ source, error })
      for (const item of items) {
        const normalizedLink = normalizeLinkForDedupe(item.link)
        const normalizedTitle = normalizeTitleForDedupe(item.title)
        const publishedDay = getPublishedDay(item.pubDate)
        const dedupeKey = normalizedLink || `${normalizedTitle}:${publishedDay}`

        if (dedupeKey && seenArticleKeys.has(dedupeKey)) continue
        if (dedupeKey) seenArticleKeys.add(dedupeKey)
        allNews.push(item)
      }
    } else {
      const feedSource = RSS_FEEDS[idx]
      const sourceName = feedSource
        ? normalizeSourceName(feedSource.sourceName || new URL(feedSource.url).hostname)
        : "unknown"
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
