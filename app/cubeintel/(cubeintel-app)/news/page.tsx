"use client"

import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import Image from "next/image"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Calendar, Globe, Loader2, RefreshCw, Search, X } from "lucide-react"
import ArticlePanel from "@/components/news/article-panel"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { NEWS_PLACEHOLDER_IMAGE_ROUTE } from "@/lib/news-placeholder-image"
import { CubeIntelEditorialGuard } from "@/components/cubeintel/cubeintel-permission-guard"
import { useCubeIntelRbac } from "@/hooks/use-cubeintel-rbac"
import { fetchWithAuth } from "@/lib/utils"
import {
  NewsAiTagBadges,
  formatTechnologyTags,
  formatTtpTags,
  getCompactNewsTagBadges,
  type NewsAiTags,
} from "@/components/news/news-ai-tags"
import { format } from "date-fns"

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
  aiTags?: NewsAiTags
  aiTaggingStatus?: string
}

const PLACEHOLDER_IMAGE = NEWS_PLACEHOLDER_IMAGE_ROUTE

const NEWS_FEED_STORAGE_KEY = "cubeintel-news-feed"
const NEWS_FEED_STORAGE_TTL_MS = 5 * 60 * 1000 // 5 minutes

type NewsSyncResponse = {
  rss?: {
    total?: number
    sources?: number
    failed?: number
  }
  persistence?: {
    attempted?: number
    inserted?: number
    updated?: number
    upserted?: number
    skipped?: number
    insertedArticleIds?: string[]
  } | null
  tagging?: {
    requested?: number
    processed?: number
    tagged?: number
    failed?: number
    articles?: Array<{
      id: string
      status: "pending" | "tagged" | "failed"
    }>
  } | null
  error?: string
}

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem("cybercube_token") || localStorage.getItem("cyber_cube_auth_token")

  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

function getRemainingInsertedArticleIds(data: NewsSyncResponse): string[] {
  const insertedArticleIds = data.persistence?.insertedArticleIds || []
  const processedArticleIds = new Set(
    (data.tagging?.articles || [])
      .filter((article) => article.status === "tagged" || article.status === "failed")
      .map((article) => article.id),
  )

  return insertedArticleIds.filter((id) => !processedArticleIds.has(id))
}

function formatNewsSyncMessage(data: NewsSyncResponse, remainingNewArticles = 0): string {
  const fetched = data.rss?.total ?? 0
  const sourceFailures = data.rss?.failed ?? 0
  const inserted = data.persistence?.inserted ?? 0
  const updated = data.persistence?.updated ?? 0
  const processed = data.tagging?.processed ?? 0
  const tagged = data.tagging?.tagged ?? 0
  const failed = data.tagging?.failed ?? 0

  const parts = [
    `Fetched ${fetched} RSS articles`,
    `${inserted} new`,
    `${updated} updated`,
    processed > 0
      ? `tagged ${tagged}/${processed}${failed > 0 ? `, ${failed} failed` : ""}`
      : inserted > 0
        ? "no new articles needed tagging"
        : "no new articles to tag",
  ]

  if (remainingNewArticles > 0) {
    parts.push(`${remainingNewArticles} new left to tag`)
  }

  if (sourceFailures > 0) {
    parts.push(`${sourceFailures} source${sourceFailures === 1 ? "" : "s"} failed`)
  }

  return parts.join(" • ")
}

function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b),
  )
}

function tagValues(items: NewsItem[], getValues: (item: NewsItem) => string[] | undefined): string[] {
  return uniqueSorted(items.flatMap((item) => getValues(item) || []))
}

function includesTag(values: string[] | undefined, selected: string): boolean {
  return selected === "all" || Boolean(values?.includes(selected))
}

function getCategoryAccentClass(item: NewsItem): string {
  const category = item.aiTags?.categories?.[0]?.toLowerCase() || ""

  if (category.includes("vulnerability") || category.includes("exploit")) {
    return "border-l-4 border-l-amber-500"
  }
  if (category.includes("data breach") || category.includes("credential")) {
    return "border-l-4 border-l-red-500"
  }
  if (category.includes("malware") || category.includes("ransomware")) {
    return "border-l-4 border-l-orange-500"
  }
  if (category.includes("phishing") || category.includes("fraud")) {
    return "border-l-4 border-l-blue-500"
  }
  if (category.includes("apt") || category.includes("nation-state")) {
    return "border-l-4 border-l-purple-500"
  }

  return "border-l-4 border-l-primary/60"
}

export default function NewsIntelligencePage() {
  const { canSyncNews } = useCubeIntelRbac()
  const [newsItems, setNewsItems] = useState<NewsItem[]>([])
  const [selectedArticle, setSelectedArticle] = useState<NewsItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [feedError, setFeedError] = useState<string | null>(null)
  const [syncingNews, setSyncingNews] = useState(false)
  const [taggingNewArticles, setTaggingNewArticles] = useState(false)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)
  const [pendingInsertedArticleIds, setPendingInsertedArticleIds] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const itemsPerPage = 10

  // Filters
  const [searchQuery, setSearchQuery] = useState("")
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("")
  const [selectedThreatActor, setSelectedThreatActor] = useState<string>("all")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [selectedTechnology, setSelectedTechnology] = useState<string>("all")
  const [selectedCountry, setSelectedCountry] = useState<string>("all")
  const [selectedSector, setSelectedSector] = useState<string>("all")
  const [selectedSource, setSelectedSource] = useState<string>("all")
  const [selectedTTPs, setSelectedTTPs] = useState<string>("all")
  const [selectedMalware, setSelectedMalware] = useState<string>("all")
  const [selectedTool, setSelectedTool] = useState<string>("all")
  const [selectedCve, setSelectedCve] = useState<string>("all")
  const [selectedOrganization, setSelectedOrganization] = useState<string>("all")

  const fetchingRef = useRef(false)

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery)
      setPage(1) // Reset to first page when search changes
    }, 300)

    return () => clearTimeout(timer)
  }, [searchQuery])

  const fetchNews = useCallback(async (backgroundRefresh = false) => {
    if (fetchingRef.current) return
    fetchingRef.current = true

    if (!backgroundRefresh) setLoading(true)
    try {
      const response = await fetchWithAuth("/api/news/feed")
      if (!response.ok) {
        throw new Error(`Failed to fetch news: ${response.status}`)
      }
      const data = await response.json()
      if (data.news) {
        const news = data.news as NewsItem[]
        setNewsItems(news)
        setFeedError(null)
        try {
          sessionStorage.setItem(
            NEWS_FEED_STORAGE_KEY,
            JSON.stringify({ data: { news }, ts: Date.now() })
          )
        } catch {
          // ignore storage quota / private mode
        }
        if (data.errors && data.errors.length > 0) {
          console.warn("[News Feed] Some RSS feeds failed to load:", data.errors)
        }
      }
    } catch (error) {
      console.error("Error fetching news:", error)
      if (!backgroundRefresh) {
        setFeedError(error instanceof Error ? error.message : "Failed to fetch news")
      }
    } finally {
      setLoading(false)
      fetchingRef.current = false
    }
  }, [])

  const syncNews = useCallback(async () => {
    if (syncingNews) return

    setSyncingNews(true)
    setPendingInsertedArticleIds([])
    setSyncMessage("Sync started: fetching RSS, saving new articles, then tagging new articles...")

    try {
      const response = await fetch("/api/internal/cubeintel/news/ingest", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          tagAfterIngest: true,
          tagInsertedOnly: true,
          tagLimit: 10,
          maxAgeDays: 7,
        }),
      })

      const data = (await response.json().catch(() => ({}))) as NewsSyncResponse
      if (!response.ok) {
        throw new Error(data.error || `News sync failed with status ${response.status}`)
      }

      setSyncMessage("Sync completed. Refreshing visible tagged articles...")
      await fetchNews(true)
      const remainingInsertedArticleIds = getRemainingInsertedArticleIds(data)
      setPendingInsertedArticleIds(remainingInsertedArticleIds)
      setSyncMessage(formatNewsSyncMessage(data, remainingInsertedArticleIds.length))
    } catch (error) {
      const message = error instanceof Error ? error.message : "News sync failed"
      console.error("Error syncing news:", error)
      setSyncMessage(message)
    } finally {
      setSyncingNews(false)
    }
  }, [fetchNews, syncingNews])

  const tagNextNewArticleBatch = useCallback(async () => {
    if (taggingNewArticles || pendingInsertedArticleIds.length === 0) return

    setTaggingNewArticles(true)
    setSyncMessage(`Tagging next ${Math.min(10, pendingInsertedArticleIds.length)} new articles...`)

    try {
      const idsToTag = pendingInsertedArticleIds.slice(0, 10)
      const response = await fetch("/api/internal/cubeintel/news/tag-pending", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          ids: idsToTag,
          limit: idsToTag.length,
        }),
      })

      const data = (await response.json().catch(() => ({}))) as NonNullable<NewsSyncResponse["tagging"]> & {
        error?: string
      }
      if (!response.ok) {
        throw new Error(data.error || `News tagging failed with status ${response.status}`)
      }

      const processedIds = new Set(
        (data.articles || [])
          .filter((article) => article.status === "tagged" || article.status === "failed")
          .map((article) => article.id),
      )
      const remainingIds = pendingInsertedArticleIds.filter((id) => !processedIds.has(id))

      await fetchNews(true)
      setPendingInsertedArticleIds(remainingIds)
      setSyncMessage(
        `Tagged ${data.tagged ?? 0}/${data.processed ?? 0} new articles${
          data.failed ? `, ${data.failed} failed` : ""
        }${remainingIds.length > 0 ? ` • ${remainingIds.length} new left to tag` : ""}`,
      )
    } catch (error) {
      const message = error instanceof Error ? error.message : "News tagging failed"
      console.error("Error tagging new articles:", error)
      setSyncMessage(message)
    } finally {
      setTaggingNewArticles(false)
    }
  }, [fetchNews, pendingInsertedArticleIds, taggingNewArticles])

  useEffect(() => {
    let fromCache = false
    try {
      const raw = sessionStorage.getItem(NEWS_FEED_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { data: { news: NewsItem[] }; ts: number }
        if (parsed?.data?.news && Array.isArray(parsed.data.news) && Date.now() - (parsed.ts || 0) < NEWS_FEED_STORAGE_TTL_MS) {
          window.setTimeout(() => {
            setNewsItems(parsed.data.news)
            setLoading(false)
          }, 0)
          fromCache = true
        }
      }
    } catch {
      // ignore
    }
    const initialFetch = window.setTimeout(() => fetchNews(fromCache), 0)
    const interval = setInterval(() => fetchNews(true), 10 * 60 * 1000)
    return () => {
      clearTimeout(initialFetch)
      clearInterval(interval)
    }
  }, [fetchNews])

  // Memoize unique values for filters
  const uniqueThreatActors = useMemo(() => 
    tagValues(newsItems, (item) => item.aiTags?.threat_actors),
    [newsItems]
  )
  const uniqueCategories = useMemo(() => 
    tagValues(newsItems, (item) => item.aiTags?.categories),
    [newsItems]
  )
  const uniqueTechnologies = useMemo(() => 
    tagValues(newsItems, (item) => formatTechnologyTags(item.aiTags)),
    [newsItems]
  )
  const uniqueCountries = useMemo(() => 
    tagValues(newsItems, (item) => item.aiTags?.countries),
    [newsItems]
  )
  const uniqueSectors = useMemo(() => 
    tagValues(newsItems, (item) => item.aiTags?.sectors),
    [newsItems]
  )
  const uniqueSources = useMemo(() => 
    uniqueSorted(newsItems.map((item) => item.source).filter(Boolean)),
    [newsItems]
  )
  const uniqueTTPs = useMemo(() => 
    tagValues(newsItems, (item) => formatTtpTags(item.aiTags)),
    [newsItems]
  )
  const uniqueMalware = useMemo(() =>
    tagValues(newsItems, (item) => item.aiTags?.malware),
    [newsItems]
  )
  const uniqueTools = useMemo(() =>
    tagValues(newsItems, (item) => item.aiTags?.tools),
    [newsItems]
  )
  const uniqueCves = useMemo(() =>
    tagValues(newsItems, (item) => item.aiTags?.cves),
    [newsItems]
  )
  const uniqueOrganizations = useMemo(() =>
    tagValues(newsItems, (item) => item.aiTags?.organizations),
    [newsItems]
  )

  // Memoize filtered results
  const filteredNews = useMemo(() => {
    let filtered = [...newsItems]

    // Search filter (use debounced query)
    if (debouncedSearchQuery) {
      const query = debouncedSearchQuery.toLowerCase()
      filtered = filtered.filter(
        (item) =>
          item.title.toLowerCase().includes(query) ||
          item.contentSnippet.toLowerCase().includes(query)
      )
    }

    filtered = filtered.filter((item) => {
      const tags = item.aiTags
      return (
        includesTag(tags?.threat_actors, selectedThreatActor) &&
        includesTag(tags?.categories, selectedCategory) &&
        includesTag(formatTechnologyTags(tags), selectedTechnology) &&
        includesTag(tags?.countries, selectedCountry) &&
        includesTag(tags?.sectors, selectedSector) &&
        includesTag(formatTtpTags(tags), selectedTTPs) &&
        includesTag(tags?.malware, selectedMalware) &&
        includesTag(tags?.tools, selectedTool) &&
        includesTag(tags?.cves, selectedCve) &&
        includesTag(tags?.organizations, selectedOrganization)
      )
    })

    // Filter by source
    if (selectedSource !== "all") {
      filtered = filtered.filter((item) => item.source === selectedSource)
    }

    return filtered
  }, [
    newsItems,
    debouncedSearchQuery,
    selectedThreatActor,
    selectedCategory,
    selectedTechnology,
    selectedCountry,
    selectedSector,
    selectedSource,
    selectedTTPs,
    selectedMalware,
    selectedTool,
    selectedCve,
    selectedOrganization,
  ])

  // Paginated results
  const paginatedNews = useMemo(() => {
    return filteredNews.slice(0, page * itemsPerPage)
  }, [filteredNews, page, itemsPerPage])

  const hasMore = useMemo(() => {
    return filteredNews.length > page * itemsPerPage
  }, [filteredNews.length, page, itemsPerPage])

  const loadMore = () => {
    setPage((prev) => prev + 1)
  }

  const prefetchArticleContent = useCallback((link: string) => {
    try {
      fetchWithAuth(`/api/news/article?url=${encodeURIComponent(link)}`).catch(() => {})
    } catch {
      // ignore
    }
  }, [])

  return (
    <CubeIntelEditorialGuard>
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="News Intelligence"
        description="Curated daily cybersecurity intelligence"
      />

      {/* Search and Refresh */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1 relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Search news..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 w-full"
          />
        </div>
        {canSyncNews ? (
          <Button
            variant="outline"
            size="sm"
            onClick={syncNews}
            disabled={loading || syncingNews}
          >
            {loading || syncingNews ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 mr-2" />
            )}
            Sync News
          </Button>
        ) : null}
      </div>

      {canSyncNews && syncMessage ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-card/60 px-3 py-2 text-xs text-muted-foreground">
          <span className="mr-auto">{syncMessage}</span>
          {pendingInsertedArticleIds.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={tagNextNewArticleBatch}
              disabled={taggingNewArticles || syncingNews}
            >
              {taggingNewArticles ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : null}
              Tag next {Math.min(10, pendingInsertedArticleIds.length)}
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setSyncMessage(null)}
            aria-label="Dismiss sync status"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      ) : null}

      {/* Filter Bar - full column width */}
      <Card className="border-border">
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 w-full">
            <Select value={selectedThreatActor} onValueChange={setSelectedThreatActor}>
              <SelectTrigger className="w-full text-xs">
                <SelectValue placeholder="Threat Actor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Threat Actors</SelectItem>
                {uniqueThreatActors.map((actor) => (
                  <SelectItem key={actor} value={actor}>
                    {actor}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-full text-xs">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {uniqueCategories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedTechnology} onValueChange={setSelectedTechnology}>
              <SelectTrigger className="w-full text-xs">
                <SelectValue placeholder="Technology" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Technologies</SelectItem>
                {uniqueTechnologies.map((tech) => (
                  <SelectItem key={tech} value={tech}>
                    {tech}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedCountry} onValueChange={setSelectedCountry}>
              <SelectTrigger className="w-full text-xs">
                <SelectValue placeholder="Country" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Countries</SelectItem>
                {uniqueCountries.map((country) => (
                  <SelectItem key={country} value={country}>
                    {country}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedSector} onValueChange={setSelectedSector}>
              <SelectTrigger className="w-full text-xs">
                <SelectValue placeholder="Sector" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sectors</SelectItem>
                {uniqueSectors.map((sector) => (
                  <SelectItem key={sector} value={sector}>
                    {sector}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedSource} onValueChange={setSelectedSource}>
              <SelectTrigger className="w-full text-xs">
                <SelectValue placeholder="Source" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sources</SelectItem>
                {uniqueSources.map((source) => (
                  <SelectItem key={source} value={source}>
                    {source}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedTTPs} onValueChange={setSelectedTTPs}>
              <SelectTrigger className="w-full text-xs">
                <SelectValue placeholder="TTPs" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All TTPs</SelectItem>
                {uniqueTTPs.map((ttp) => (
                  <SelectItem key={ttp} value={ttp}>
                    {ttp}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedMalware} onValueChange={setSelectedMalware}>
              <SelectTrigger className="w-full text-xs">
                <SelectValue placeholder="Malware" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Malware</SelectItem>
                {uniqueMalware.map((malware) => (
                  <SelectItem key={malware} value={malware}>
                    {malware}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedTool} onValueChange={setSelectedTool}>
              <SelectTrigger className="w-full text-xs">
                <SelectValue placeholder="Tool" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tools</SelectItem>
                {uniqueTools.map((tool) => (
                  <SelectItem key={tool} value={tool}>
                    {tool}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedCve} onValueChange={setSelectedCve}>
              <SelectTrigger className="w-full text-xs">
                <SelectValue placeholder="CVE" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All CVEs</SelectItem>
                {uniqueCves.map((cve) => (
                  <SelectItem key={cve} value={cve}>
                    {cve}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedOrganization} onValueChange={setSelectedOrganization}>
              <SelectTrigger className="w-full text-xs">
                <SelectValue placeholder="Organization" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Organizations</SelectItem>
                {uniqueOrganizations.map((organization) => (
                  <SelectItem key={organization} value={organization}>
                    {organization}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* News List */}
      {loading && newsItems.length === 0 ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-4">
          {paginatedNews.map((item) => (
            <Card
              key={item.id}
              className={`${getCategoryAccentClass(item)} hover:border-primary/50 transition-colors cursor-pointer bg-card/80`}
              onClick={() => setSelectedArticle(item)}
              onMouseEnter={() => prefetchArticleContent(item.link)}
            >
              <CardContent className="px-2.5 pt-1 pb-0.5 sm:px-3 sm:pt-1.5 sm:pb-1">
                <div className="flex gap-3 sm:gap-4">
                  {/* Image */}
                  <div className="flex-shrink-0 w-32 h-24 sm:w-40 sm:h-28 relative rounded-lg overflow-hidden bg-muted ring-1 ring-border">
                    <Image
                      src={item.image || PLACEHOLDER_IMAGE}
                      alt={item.title}
                      fill
                      className="object-cover"
                      unoptimized
                      onError={(e) => {
                        if (e.currentTarget.src.includes(PLACEHOLDER_IMAGE)) return
                        e.currentTarget.src = PLACEHOLDER_IMAGE
                      }}
                    />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3 mb-1">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Globe className="w-4 h-4 text-primary flex-shrink-0" />
                        <span className="text-xs text-muted-foreground truncate">{item.source}</span>
                        <span className="text-xs text-muted-foreground">•</span>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Calendar className="w-3 h-3" />
                          <span>{format(new Date(item.pubDate), "MMM dd, yyyy HH:mm")}</span>
                        </div>
                      </div>
                    </div>
                    <h3 className="text-base font-semibold mb-1 line-clamp-2">{item.title}</h3>
                    <p className="text-muted-foreground text-sm line-clamp-1 mb-2 max-w-5xl">
                      {/* Ensure contentSnippet is displayed as plain text, stripping any HTML */}
                      {item.contentSnippet
                        ? item.contentSnippet.replace(/<[^>]*>/g, "").replace(/&[^;]+;/g, " ").trim()
                        : "No description available"}
                    </p>
                    <NewsAiTagBadges
                      labels={getCompactNewsTagBadges(item.aiTags)}
                      className="mb-2"
                    />
                    <div className="flex items-center gap-3">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 cursor-pointer rounded-[5px] border-border hover:!border-primary hover:bg-primary/10"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedArticle(item)
                        }}
                      >
                        Read News
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {hasMore && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                onClick={loadMore}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Loading...
                  </>
                ) : (
                  "Load More"
                )}
              </Button>
            </div>
          )}

          {filteredNews.length === 0 && !loading && (
            <div className="text-center py-12 text-muted-foreground">
              {feedError ? feedError : "No news items found matching your filters."}
            </div>
          )}
        </div>
      )}

      {/* Article Panel */}
      {selectedArticle && (
        <ArticlePanel article={selectedArticle} onClose={() => setSelectedArticle(null)} />
      )}
    </div>
    </CubeIntelEditorialGuard>
  )
}
