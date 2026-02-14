export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import Parser from "rss-parser"

const FEED_CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes
const feedCache = new Map<string, { body: { news: NewsItem[]; errors?: unknown[]; stats?: unknown }; expires: number }>()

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
      "Accept": "application/rss+xml, application/xml, text/xml, */*",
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

interface NewsItem {
  id: string
  title: string
  link: string
  pubDate: string
  content: string
  contentSnippet: string
  image?: string
  source: string
  guid?: string
}

// Helper function to process a single RSS feed
async function processFeed(feedUrl: string): Promise<{ items: NewsItem[]; source: string; error?: string }> {
  try {
    const feed = await parser.parseURL(feedUrl)
    const sourceName = feed.title || new URL(feedUrl).hostname
    const items: NewsItem[] = []

    if (feed.items) {
      // Strip HTML tags and attributes from content snippet for cleaner display
      const stripHtml = (html: string) => {
        if (!html) return ""
        
        // First, remove all script and style tags completely
        let cleaned = html
          .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
          .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
          .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, "")
        
        // Remove all HTML tags (including attributes like srcset, data-*, etc.)
        cleaned = cleaned.replace(/<[^>]*>/g, " ")
        
        // Decode HTML entities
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
        
        // Clean up whitespace
        cleaned = cleaned.replace(/\s+/g, " ").trim()
        
        // Remove URLs that might have leaked through
        cleaned = cleaned.replace(/https?:\/\/[^\s]+/g, "")
        
        // Remove common metadata patterns
        cleaned = cleaned.replace(/srcset=["'][^"']*["']/gi, "")
        cleaned = cleaned.replace(/data-[^=]*="[^"]*"/gi, "")
        cleaned = cleaned.replace(/src=["'][^"']*["']/gi, "")
        
        return cleaned.trim()
      }

      for (const item of feed.items) {
        // Generate unique ID if no guid
        const guid = item.guid || item.link || `${sourceName}-${item.title}`
        
        // Create a URL-safe ID from the guid
        const safeId = Buffer.from(guid).toString("base64url")

        // Extract image - check multiple sources
        let image: string | undefined
        if (item.enclosure?.url && item.enclosure.type?.startsWith("image/")) {
          image = item.enclosure.url
        } else if ((item as any)["media:content"]?.$.url) {
          image = (item as any)["media:content"].$.url
        } else if ((item as any)["media:thumbnail"]?.$.url) {
          image = (item as any)["media:thumbnail"].$.url
        } else if (item.content) {
          // Try to extract image from HTML content
          const imgMatch = item.content.match(/<img[^>]+src="([^"]+)"/i)
          if (imgMatch) image = imgMatch[1]
        }

        // Try to get full content from ALL possible RSS fields (prioritized)
        // Prefer content:encoded as it usually has full article HTML
        const rawContent = 
          (item as any)["content:encoded"] || // Usually has full HTML content
          (item as any)["content:encodedSnippet"] || // Alternative encoded snippet
          item.content ||                      // Standard content field
          (item as any)["dc:description"] ||   // Dublin Core description
          item.description ||                // Description field
          item.contentSnippet ||               // Content snippet
          (item as any)["summary"] ||          // Summary field
          (item as any)["itunes:summary"] ||  // iTunes summary
          (item as any)["itunes:subtitle"] || // iTunes subtitle
          ""

        // Clean and process the content
        let fullContent = rawContent
        
        // If content is HTML, try to preserve it but clean it up
        if (fullContent && fullContent.includes("<")) {
          // Basic HTML cleaning - remove scripts, styles, etc.
          fullContent = fullContent
            .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
            .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
            .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, "")
            .replace(/on\w+="[^"]*"/gi, "") // Remove event handlers
            .trim()
        }
        
        // Create snippet - ALWAYS strip HTML to ensure clean text
        // First, try to get a clean snippet from contentSnippet
        let snippet = item.contentSnippet || ""
        if (snippet) {
          // Strip HTML from contentSnippet to ensure it's plain text
          snippet = stripHtml(snippet)
        }
        
        // If no snippet or snippet is too short, create from full content
        if (!snippet || snippet.length < 50) {
          if (fullContent) {
            const plainText = stripHtml(fullContent)
            snippet = plainText.substring(0, 300)
            // Try to end at a sentence boundary
            const lastPeriod = snippet.lastIndexOf(".")
            if (lastPeriod > 100) {
              snippet = snippet.substring(0, lastPeriod + 1)
            }
          }
        }
        
        // Final cleanup - ensure snippet is clean text only
        snippet = stripHtml(snippet).substring(0, 300).trim()

        // Use isoDate for better date normalization (rss-parser provides this)
        const pubDate = (item as any).isoDate || item.pubDate || new Date().toISOString()

        items.push({
          id: safeId,
          title: item.title || "Untitled",
          link: item.link || "",
          pubDate: pubDate,
          content: fullContent,
          contentSnippet: snippet,
          image,
          source: sourceName,
          guid,
        })
      }
    }

    return { items, source: sourceName }
  } catch (error) {
    const sourceName = new URL(feedUrl).hostname
    console.error(`Error fetching feed ${feedUrl}:`, error)
    return { items: [], source: sourceName, error: error instanceof Error ? error.message : "Unknown error" }
  }
}

export async function GET(request: NextRequest) {
  const cacheKey = "feed"
  const now = Date.now()
  const cached = feedCache.get(cacheKey)
  if (cached && cached.expires > now) {
    return NextResponse.json(cached.body)
  }
  for (const [key, entry] of Array.from(feedCache.entries())) {
    if (entry.expires <= now) feedCache.delete(key)
  }

  try {
    const allNews: NewsItem[] = []
    const seenGuids = new Set<string>()
    const feedErrors: Array<{ source: string; error: string }> = []

    // Fetch all RSS feeds in parallel instead of sequentially
    const feedPromises = RSS_FEEDS.map(feedUrl => processFeed(feedUrl))
    const feedResults = await Promise.allSettled(feedPromises)

    // Process results
    for (const result of feedResults) {
      if (result.status === "fulfilled") {
        const { items, source, error } = result.value
        
        if (error) {
          feedErrors.push({ source, error })
        }

        for (const item of items) {
          // Use source+guid for deduplication to avoid cross-source conflicts
          const dedupeKey = `${item.source}:${item.guid || item.id}`
          
          // Skip duplicates
          if (seenGuids.has(dedupeKey)) continue
          seenGuids.add(dedupeKey)

          allNews.push(item)
        }
      } else {
        // Handle rejected promise
        const feedUrl = RSS_FEEDS[feedResults.indexOf(result)]
        const sourceName = new URL(feedUrl).hostname
        feedErrors.push({ 
          source: sourceName, 
          error: result.reason instanceof Error ? result.reason.message : "Failed to fetch feed" 
        })
      }
    }

    // Sort by date (newest first) - handle invalid dates gracefully
    allNews.sort((a, b) => {
      const dateA = new Date(a.pubDate || 0).getTime()
      const dateB = new Date(b.pubDate || 0).getTime()
      return dateB - dateA
    })

    const body = {
      news: allNews,
      errors: feedErrors.length > 0 ? feedErrors : undefined,
      stats: {
        total: allNews.length,
        sources: RSS_FEEDS.length,
        failed: feedErrors.length,
      },
    }
    feedCache.set(cacheKey, { body, expires: now + FEED_CACHE_TTL_MS })
    return NextResponse.json(body)
  } catch (error) {
    console.error("Error fetching news:", error)
    return NextResponse.json({ error: "Failed to fetch news" }, { status: 500 })
  }
}

