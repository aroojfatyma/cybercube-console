export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server"
import { requireCubeIntelAccess } from "@/lib/subscription-product-access"
import * as cheerio from "cheerio"
import { JSDOM } from "jsdom"
import { Readability } from "@mozilla/readability"

// Mark this route as dynamic since it uses request.url
export const dynamic = 'force-dynamic'

// In-memory cache for article content (24 hour TTL)
interface CacheEntry {
  content: string
  timestamp: number
}

const articleCache = new Map<string, CacheEntry>()
const CACHE_TTL = 24 * 60 * 60 * 1000 // 24 hours

// Clean up old cache entries periodically
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now()
    Array.from(articleCache.entries()).forEach(([url, entry]) => {
      if (now - entry.timestamp > CACHE_TTL) {
        articleCache.delete(url)
      }
    })
  }, 60 * 60 * 1000) // Run cleanup every hour
}

// Readability-like content extraction
function extractReadableContent($: cheerio.CheerioAPI, url: string): string {
  const urlObj = new URL(url)
  const hostname = urlObj.hostname.toLowerCase()
  
  // Site-specific selectors (most reliable)
  const siteSelectors: Record<string, string[]> = {
    "darkreading.com": [
      "[data-module='ArticleBody']",
      ".article-body",
      ".article-content",
      ".story-body",
      ".article-text",
      "article .article-body",
      "article .content",
      ".dr-article-body",
      "#article-body",
    ],
    "csoonline.com": [".article-body", ".entry-content", ".post-content", ".article-content", "article .content"],
    "thehackernews.com": [".articlebody", ".article-body", ".post-body", "#articlebody", ".article-content"],
    "krebsonsecurity.com": [".entry-content", ".post-content", "article .entry-content", "article"],
    "nakedsecurity.sophos.com": [".entry-content", ".post-content", "article", ".article-content"],
    "securitymagazine.com": [".article-content", ".post-content", "article", ".article-body"],
    "cshub.com": [".article-content", ".post-content", "article", ".entry-content"],
  }

  // Try site-specific selectors first
  for (const [site, selectors] of Object.entries(siteSelectors)) {
    if (hostname.includes(site)) {
      for (const selector of selectors) {
        const element = $(selector).first()
        if (element.length > 0) {
          const text = element.text().trim()
          if (text.length > 500) {
            return element.html() || ""
          }
        }
      }
    }
  }

  // Generic content selectors (ordered by reliability)
  const genericSelectors = [
    "article .article-body",
    "article .post-content",
    "article .entry-content",
    "article .content",
    "article .article-content",
    "article .story-body",
    "article",
    "[role='article']",
    ".article-body",
    ".post-content",
    ".entry-content",
    ".article-content",
    ".story-body",
    "main article",
    "#article-content",
    "#post-content",
    "#main-content",
    ".main-content",
  ]

  for (const selector of genericSelectors) {
    const element = $(selector).first()
    if (element.length > 0) {
      const text = element.text().trim()
      if (text.length > 500) {
        return element.html() || ""
      }
    }
  }

  // Find largest content block (Readability algorithm)
  let maxScore = 0
  let bestElementHtml = ""

  $("div, section, article, main").each((_, el) => {
    const $el = $(el)
    const text = $el.text().trim()
    const html = $el.html() || ""
    
    // Skip if too short
    if (text.length < 300) return
    
    // Skip navigation, headers, footers
    const classes = ($el.attr("class") || "").toLowerCase()
    const id = ($el.attr("id") || "").toLowerCase()
    if (
      classes.includes("nav") ||
      classes.includes("menu") ||
      classes.includes("header") ||
      classes.includes("footer") ||
      classes.includes("sidebar") ||
      classes.includes("ad") ||
      id.includes("nav") ||
      id.includes("menu") ||
      id.includes("header") ||
      id.includes("footer")
    ) {
      return
    }

    // Calculate score: text length minus HTML overhead
    const htmlOverhead = html.length - text.length
    const score = text.length - (htmlOverhead * 0.1)
    
    if (score > maxScore) {
      maxScore = score
      bestElementHtml = html
    }
  })

  if (bestElementHtml) {
    return bestElementHtml
  }

  // Last resort: collect all substantial paragraphs
  const paragraphs = $("p")
    .filter((_, el) => {
      const text = $(el).text().trim()
      return text.length > 100
    })
    .map((_, el) => $(el).html())
    .get()

  if (paragraphs.length >= 3) {
    return paragraphs.join("")
  }

  return ""
}

export async function GET(request: NextRequest) {
  const denied = await requireCubeIntelAccess(request)
  if (denied) return denied

  try {
    const { searchParams } = new URL(request.url)
    const articleUrl = searchParams.get("url")

    if (!articleUrl) {
      return NextResponse.json({ error: "URL parameter is required" }, { status: 400 })
    }

    // Check cache first
    const cached = articleCache.get(articleUrl)
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return NextResponse.json({ content: cached.content, cached: true })
    }

    const FETCH_TIMEOUT_MS = 10_000
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)

    try {
      const response = await fetch(articleUrl, {
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.5",
          "Referer": "https://www.google.com/",
          "Accept-Encoding": "gzip, deflate, br",
        },
        redirect: "follow",
      } as RequestInit)

      if (!response.ok) {
        throw new Error(`Failed to fetch: ${response.status}`)
      }

      const html = await response.text()
      
      // Try Mozilla Readability first (most reliable)
      let articleContent = ""
      try {
        const dom = new JSDOM(html, { url: articleUrl })
        const reader = new Readability(dom.window.document)
        const article = reader.parse()
        
        if (article && article.content) {
          articleContent = article.content
        }
      } catch (readabilityError) {
        // Fallback to Cheerio-based extraction
      }
      
      // Fallback to Cheerio-based extraction if Readability failed
      if (!articleContent || articleContent.trim().length < 300) {
        const $ = cheerio.load(html)
        articleContent = extractReadableContent($, articleUrl)
      }
      
      // Clean up the HTML content
      if (articleContent && articleContent.trim().length > 0) {
        const $content = cheerio.load(articleContent)
        const urlObj = new URL(articleUrl)
        
        // Remove unwanted elements
        $content("script, style, noscript, iframe, embed, object, svg, nav, header, footer, aside, .sidebar, .ad, .advertisement, .social-share, .comments, .comment-section, .newsletter, .subscribe, .related-articles, .author-bio, .tags, .breadcrumb, .navigation, .menu, .share-buttons, .social-media").remove()
        
        // Remove empty elements
        $content("p:empty, div:empty, span:empty, h1:empty, h2:empty, h3:empty, h4:empty, h5:empty, h6:empty").remove()
        
        // Clean up images - keep only valid ones and make URLs absolute
        $content("img").each((_, el) => {
          const $img = $content(el)
          let src = $img.attr("src") || $img.attr("data-src") || ""
          
          // Skip invalid images
          if (!src || src.startsWith("data:") || src.includes("placeholder") || src.includes("logo") || src.includes("avatar")) {
            $img.remove()
            return
          }
          
          // Make URLs absolute
          if (src.startsWith("//")) {
            src = `${urlObj.protocol}${src}`
          } else if (src.startsWith("/")) {
            src = `${urlObj.origin}${src}`
          } else if (!src.startsWith("http")) {
            src = `${urlObj.origin}/${src}`
          }
          
          $img.attr("src", src)
          $img.removeAttr("srcset").removeAttr("sizes").removeAttr("loading").removeAttr("decoding").removeAttr("data-src")
        })

        // Clean up links
        $content("a").each((_, el) => {
          const $link = $content(el)
          const href = $link.attr("href") || ""
          const text = $link.text().trim().toLowerCase()
          
          // Remove navigation and "read more" links
          if (
            href.includes("#") ||
            href.includes("javascript:") ||
            text === "read more" ||
            text === "continue reading" ||
            text === "next" ||
            text === "previous" ||
            text === "share" ||
            text.length < 3
          ) {
            $link.replaceWith($link.text())
          } else {
            // Make external links open in new tab
            if (href.startsWith("http") && !href.includes(urlObj.hostname)) {
              $link.attr("target", "_blank").attr("rel", "noopener noreferrer")
            }
          }
        })

        // Remove any remaining unwanted elements
        $content("script, style, iframe, embed, object, form, button, input, select, textarea").remove()
        
        // Remove elements with only whitespace
        $content("*").each((_, el) => {
          const $el = $content(el)
          if ($el.children().length === 0 && $el.text().trim().length === 0) {
            $el.remove()
          }
        })

        articleContent = $content.html() || ""
      }

      // Validate content length
      const textLength = articleContent ? cheerio.load(articleContent).text().trim().length : 0
      
      if (!articleContent || textLength < 200) {
        if (textLength > 50) {
          return NextResponse.json({ content: articleContent })
        }
        return NextResponse.json({ content: "", error: "Content too short or not found" })
      }
      
      // Cache the content
      articleCache.set(articleUrl, {
        content: articleContent,
        timestamp: Date.now()
      })
      
      return NextResponse.json({ content: articleContent, cached: false })
    } catch (error) {
      console.error("Error fetching article content:", error)
      return NextResponse.json({ content: "" })
    } finally {
      clearTimeout(timeoutId)
    }
  } catch (error) {
    console.error("Error in article route:", error)
    return NextResponse.json({ error: "Failed to fetch article" }, { status: 500 })
  }
}

