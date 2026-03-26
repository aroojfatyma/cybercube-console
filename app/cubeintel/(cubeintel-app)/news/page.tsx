"use client"

import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import Image from "next/image"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Filter, Calendar, Globe, Loader2, RefreshCw, Search } from "lucide-react"
import ArticlePanel from "@/components/news/article-panel"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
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
  threatActor?: string
  category?: string
  vendor?: string
  technology?: string
  country?: string
  sector?: string
  ttps?: string
}

const PLACEHOLDER_IMAGE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='250'%3E%3Crect fill='%23171717' width='400' height='250'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%236e6ad5' font-family='Arial' font-size='18'%3ENo Image Available%3C/text%3E%3C/svg%3E"

const NEWS_FEED_STORAGE_KEY = "cubeintel-news-feed"
const NEWS_FEED_STORAGE_TTL_MS = 5 * 60 * 1000 // 5 minutes

function addMetadata(item: NewsItem): NewsItem {
  return {
    ...item,
    threatActor: item.title.toLowerCase().includes("apt") ? "APT Group" : "N/A",
    category: item.title.toLowerCase().includes("ransomware")
      ? "Ransomware"
      : item.title.toLowerCase().includes("breach")
        ? "Breach"
        : item.title.toLowerCase().includes("vulnerability")
          ? "Vulnerability"
          : "N/A",
    vendor: "N/A",
    technology: "N/A",
    country: "N/A",
    sector: "N/A",
    ttps: "N/A",
  }
}

export default function NewsIntelligencePage() {
  const [newsItems, setNewsItems] = useState<NewsItem[]>([])
  const [selectedArticle, setSelectedArticle] = useState<NewsItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const itemsPerPage = 10

  // Filters
  const [searchQuery, setSearchQuery] = useState("")
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("")
  const [selectedThreatActor, setSelectedThreatActor] = useState<string>("all")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [selectedVendor, setSelectedVendor] = useState<string>("all")
  const [selectedTechnology, setSelectedTechnology] = useState<string>("all")
  const [selectedCountry, setSelectedCountry] = useState<string>("all")
  const [selectedSector, setSelectedSector] = useState<string>("all")
  const [selectedSource, setSelectedSource] = useState<string>("all")
  const [selectedTTPs, setSelectedTTPs] = useState<string>("all")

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
      const response = await fetch("/api/news/feed")
      if (!response.ok) {
        throw new Error(`Failed to fetch news: ${response.status}`)
      }
      const data = await response.json()
      if (data.news) {
        const newsWithMetadata = data.news.map((item: NewsItem) => addMetadata(item))
        setNewsItems(newsWithMetadata)
        try {
          sessionStorage.setItem(
            NEWS_FEED_STORAGE_KEY,
            JSON.stringify({ data: { news: newsWithMetadata }, ts: Date.now() })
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
    } finally {
      setLoading(false)
      fetchingRef.current = false
    }
  }, [])

  useEffect(() => {
    let fromCache = false
    try {
      const raw = sessionStorage.getItem(NEWS_FEED_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { data: { news: NewsItem[] }; ts: number }
        if (parsed?.data?.news && Array.isArray(parsed.data.news) && Date.now() - (parsed.ts || 0) < NEWS_FEED_STORAGE_TTL_MS) {
          setNewsItems(parsed.data.news.map((item: NewsItem) => addMetadata(item)))
          setLoading(false)
          fromCache = true
        }
      }
    } catch {
      // ignore
    }
    fetchNews(fromCache)
    const interval = setInterval(() => fetchNews(true), 10 * 60 * 1000)
    return () => clearInterval(interval)
  }, [fetchNews])

  // Memoize unique values for filters
  const uniqueThreatActors = useMemo(() => 
    Array.from(new Set(newsItems.map((item) => item.threatActor).filter((v): v is string => Boolean(v) && v !== "N/A"))),
    [newsItems]
  )
  const uniqueCategories = useMemo(() => 
    Array.from(new Set(newsItems.map((item) => item.category).filter((v): v is string => Boolean(v) && v !== "N/A"))),
    [newsItems]
  )
  const uniqueVendors = useMemo(() => 
    Array.from(new Set(newsItems.map((item) => item.vendor).filter((v): v is string => Boolean(v) && v !== "N/A"))),
    [newsItems]
  )
  const uniqueTechnologies = useMemo(() => 
    Array.from(new Set(newsItems.map((item) => item.technology).filter((v): v is string => Boolean(v) && v !== "N/A"))),
    [newsItems]
  )
  const uniqueCountries = useMemo(() => 
    Array.from(new Set(newsItems.map((item) => item.country).filter((v): v is string => Boolean(v) && v !== "N/A"))),
    [newsItems]
  )
  const uniqueSectors = useMemo(() => 
    Array.from(new Set(newsItems.map((item) => item.sector).filter((v): v is string => Boolean(v) && v !== "N/A"))),
    [newsItems]
  )
  const uniqueSources = useMemo(() => 
    Array.from(new Set(newsItems.map((item) => item.source).filter((v): v is string => Boolean(v)))),
    [newsItems]
  )
  const uniqueTTPs = useMemo(() => 
    Array.from(new Set(newsItems.map((item) => item.ttps).filter((v): v is string => Boolean(v) && v !== "N/A"))),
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

    // Filter by threat actor
    if (selectedThreatActor !== "all") {
      filtered = filtered.filter((item) => item.threatActor === selectedThreatActor)
    }

    // Filter by category
    if (selectedCategory !== "all") {
      filtered = filtered.filter((item) => item.category === selectedCategory)
    }

    // Filter by vendor
    if (selectedVendor !== "all") {
      filtered = filtered.filter((item) => item.vendor === selectedVendor)
    }

    // Filter by technology
    if (selectedTechnology !== "all") {
      filtered = filtered.filter((item) => item.technology === selectedTechnology)
    }

    // Filter by country
    if (selectedCountry !== "all") {
      filtered = filtered.filter((item) => item.country === selectedCountry)
    }

    // Filter by sector
    if (selectedSector !== "all") {
      filtered = filtered.filter((item) => item.sector === selectedSector)
    }

    // Filter by source
    if (selectedSource !== "all") {
      filtered = filtered.filter((item) => item.source === selectedSource)
    }

    // Filter by TTPs
    if (selectedTTPs !== "all") {
      filtered = filtered.filter((item) => item.ttps === selectedTTPs)
    }

    return filtered
  }, [
    newsItems,
    debouncedSearchQuery,
    selectedThreatActor,
    selectedCategory,
    selectedVendor,
    selectedTechnology,
    selectedCountry,
    selectedSector,
    selectedSource,
    selectedTTPs,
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
      fetch(`/api/news/article?url=${encodeURIComponent(link)}`).catch(() => {})
    } catch {
      // ignore
    }
  }, [])

  return (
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
        <Button
          variant="outline"
          size="sm"
          onClick={fetchNews}
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4 mr-2" />
          )}
          Refresh
        </Button>
      </div>

      {/* Filter Bar - full column width */}
      <Card className="border-border">
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4 w-full">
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

            <Select value={selectedVendor} onValueChange={setSelectedVendor}>
              <SelectTrigger className="w-full text-xs">
                <SelectValue placeholder="Vendor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Vendors</SelectItem>
                {uniqueVendors.map((vendor) => (
                  <SelectItem key={vendor} value={vendor}>
                    {vendor}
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
              className="hover:border-primary/50 transition-colors cursor-pointer"
              onClick={() => setSelectedArticle(item)}
              onMouseEnter={() => prefetchArticleContent(item.link)}
            >
              <CardContent className="p-4">
                <div className="flex gap-4">
                  {/* Image */}
                  <div className="flex-shrink-0 w-32 h-24 relative rounded-lg overflow-hidden bg-muted">
                    <Image
                      src={item.image || PLACEHOLDER_IMAGE}
                      alt={item.title}
                      fill
                      className="object-cover"
                      unoptimized
                      onError={(e) => {
                        e.currentTarget.style.display = "none"
                      }}
                    />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between mb-2">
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
                    <h3 className="text-base font-semibold mb-2 line-clamp-2">{item.title}</h3>
                    <p className="text-muted-foreground text-sm line-clamp-2 mb-3">
                      {/* Ensure contentSnippet is displayed as plain text, stripping any HTML */}
                      {item.contentSnippet
                        ? item.contentSnippet.replace(/<[^>]*>/g, "").replace(/&[^;]+;/g, " ").trim()
                        : "No description available"}
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation()
                        setSelectedArticle(item)
                      }}
                    >
                      Read News
                    </Button>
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
              No news items found matching your filters.
            </div>
          )}
        </div>
      )}

      {/* Article Panel */}
      {selectedArticle && (
        <ArticlePanel article={selectedArticle} onClose={() => setSelectedArticle(null)} />
      )}
    </div>
  )
}
