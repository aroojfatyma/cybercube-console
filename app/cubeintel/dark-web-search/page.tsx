"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Pagination } from "@/components/ui/pagination-simple"
import { Search, Loader2, ExternalLink, User, Calendar, FileText, X } from "lucide-react"
import { fetchWithAuth } from "@/lib/utils"
import { format } from "date-fns"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"

type DarkWebPost = {
  id?: string
  title?: string
  content?: string
  source?: string
  source_name?: string
  target?: string
  source_ref?: string
  author?: string
  published_at?: string
  ingested_at?: string
  truncated?: boolean
  censored?: boolean
  keywords?: string[]
}

type SearchResponse = {
  items?: DarkWebPost[]
  total?: number
  page?: number
  page_size?: number
}

const truncate = (text: string, max: number) =>
  text.length <= max ? text : text.slice(0, max).trim() + "..."

function formatDate(value: string | undefined | null): string | null {
  if (value == null || String(value).trim() === "") return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return format(date, "MMM d, yyyy")
}

/** Strip BBCode/forum tags and normalize whitespace for display */
function cleanContent(raw: string): string {
  return raw
    .replace(/\[\/?(\w+)(?:=[^\]]*)?\]/gi, " ")
    .replace(/\[Hidden Content!?\]/gi, "\n")
    .replace(/\s+/g, " ")
    .trim()
}

/** Split content into main body and spoiler/keyword block if present */
function splitContentSections(raw: string): { main: string; spoiler: string | null } {
  const cleaned = raw
    .replace(/\[\/?(\w+)(?:=[^\]]*)?\]/gi, "\n")
    .replace(/\[Hidden Content!?\]/gi, "\n")
  const spoilerMatch = cleaned.match(/\b(?:Spoiler|spoiler|SPOILER)\s*:?\s*([\s\S]*)/i)
  if (spoilerMatch && spoilerMatch[1]) {
    const main = cleaned.slice(0, spoilerMatch.index).trim().replace(/\n{3,}/g, "\n\n")
    const spoiler = spoilerMatch[1].trim().replace(/\n{3,}/g, "\n\n")
    return { main: main || "(no main content)", spoiler: spoiler || null }
  }
  return { main: cleaned.replace(/\n{3,}/g, "\n\n").trim(), spoiler: null }
}

/** Detect keyword-stuffing pattern in spoiler and return tokens for chips */
function parseSpoilerPhrases(raw: string): string[] | null {
  const t = raw.trim()
  if (t.length < 60) return null
  const normalized = t
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .replace(/([0-9])([A-Za-z])/g, "$1 $2")
    .replace(/([a-zA-Z])([0-9])/g, "$1 $2")
  const tokens = normalized.split(/\s+/).filter(Boolean)
  const hasSentenceEnd = /[.!?]\s/.test(t)
  const avgLen = tokens.reduce((a, w) => a + w.length, 0) / (tokens.length || 1)
  const looksLikeKeywordList =
    tokens.length >= 15 && (hasSentenceEnd ? avgLen < 18 : tokens.length >= 25)
  if (!looksLikeKeywordList) return null
  return tokens.slice(0, 250)
}

function KeywordChips({ keywords }: { keywords: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {keywords.map((kw, i) => (
        <span
          key={i}
          className="inline-flex rounded bg-muted border border-border px-2 py-0.5 text-xs text-muted-foreground font-mono"
        >
          {kw}
        </span>
      ))}
    </div>
  )
}

const PAGE_SIZE_OPTIONS = [6, 12, 24, 48, 96]

export default function DarkWebSearchPage() {
  const [query, setQuery] = useState("")
  const [hasSearched, setHasSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<SearchResponse | null>(null)
  const [selectedPost, setSelectedPost] = useState<DarkWebPost | null>(null)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(12)
  const [lastQuery, setLastQuery] = useState("")
  const fetchingRef = useRef(false)

  const fetchSearch = useCallback(
    async (pageNum: number, q: string, pageSize: number) => {
      if (fetchingRef.current || !q.trim()) return
      fetchingRef.current = true
      setLoading(true)
      setError(null)
      try {
        const res = await fetchWithAuth("/api/dark-web/search", {
          method: "POST",
          body: JSON.stringify({ query: q.trim(), page: pageNum, page_size: pageSize }),
        })
        const json = await res.json()
        if (!res.ok) {
          const err = json.error
          setError(
            typeof err === "string" ? err : Array.isArray(err) ? err.map((e: any) => e?.msg ?? String(e)).join(". ") : "Search failed."
          )
          setData(null)
          return
        }
        setData(json)
        const total = json.total ?? 0
        setPage(json.page ?? pageNum)
        setTotalPages(Math.max(1, Math.ceil(total / pageSize)))
      } catch (err: any) {
        setError(err?.message || "Search failed.")
        setData(null)
      } finally {
        setLoading(false)
        fetchingRef.current = false
      }
    },
    []
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const q = query.trim()
    if (!q) return
    setLastQuery(q)
    setHasSearched(true)
    setPage(1)
    await fetchSearch(1, q, itemsPerPage)
  }

  useEffect(() => {
    if (!lastQuery || !hasSearched) return
    fetchSearch(page, lastQuery, itemsPerPage)
  }, [page, itemsPerPage])

  const items = data?.items ?? []
  const total = data?.total ?? 0

  const handleItemsPerPageChange = (value: string) => {
    setItemsPerPage(parseInt(value, 10))
    setPage(1)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedPost(null)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const searchForm = (
    <form onSubmit={handleSubmit} className="flex gap-3 group w-full max-w-2xl">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground pointer-events-none transition-colors duration-200 group-focus-within:text-primary/80" />
        <Input
          type="search"
          placeholder="Search by email, domain, or keyword..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-10 h-12 text-base bg-card border-border focus-visible:ring-2 focus-visible:ring-primary/50 transition-shadow duration-200"
          disabled={loading}
        />
      </div>
      <Button
        type="submit"
        disabled={loading}
        className="h-12 px-6 shrink-0 transition-all duration-200 hover:scale-[0.98] active:scale-[0.97] rounded-lg"
      >
        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Search"}
      </Button>
    </form>
  )

  if (!hasSearched) {
    return (
      <div className="p-6 min-h-full flex flex-col relative">
        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden>
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(100%,36rem)] h-72 bg-primary/10 rounded-full blur-3xl" />
        </div>
        <div className="flex-1 flex flex-col items-center justify-center relative">
          <div className="w-full max-w-2xl mx-auto text-center">
            <h1 className="text-3xl font-bold text-foreground tracking-tight mb-3 drop-shadow-sm">
              Dark Web Search
            </h1>
            <div className="w-12 h-0.5 rounded-full bg-primary/80 mx-auto mb-4" />
            <p className="text-muted-foreground mb-8 text-sm/relaxed">
              Search across dark web sources for leaks, breaches, and threat intelligence.
            </p>
            <div className="rounded-xl border border-border bg-card/60 backdrop-blur-sm p-6 shadow-xl shadow-black/10">
              {searchForm}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 min-h-full flex flex-col">
      <CubeIntelPageHeader
        title="Dark Web Search"
        description="Search across dark web sources"
      />
      <div className="mb-6">{searchForm}</div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 text-destructive px-4 py-3 text-sm">
          {typeof error === "string" ? error : String(error)}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      )}

      {!loading && hasSearched && (
        <>
          {total > 0 && (
            <p className="text-muted-foreground text-sm mb-5">
              {total} result{total !== 1 ? "s" : ""} found
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((post, i) => {
              const dateStr = formatDate(post.published_at ?? post.ingested_at ?? undefined)
              return (
                <article
                  key={post.id ?? i}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedPost(post)}
                  onKeyDown={(e) => e.key === "Enter" && setSelectedPost(post)}
                  className="group relative rounded-xl border border-border bg-card overflow-hidden transition-all duration-200 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 cursor-pointer"
                >
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-primary/60 to-primary/20 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                  <div className="p-5 pl-6">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <h3 className="font-semibold text-foreground text-[15px] leading-snug line-clamp-2 flex-1 min-w-0 tracking-tight">
                        {post.title || "Untitled"}
                      </h3>
                      {post.source_name && (
                        <span className="shrink-0 inline-flex items-center rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary border border-primary/25">
                          {post.source_name}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground mb-4">
                      {post.author && (
                        <span className="inline-flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 opacity-70" />
                          {post.author}
                        </span>
                      )}
                      {dateStr != null && (
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 opacity-70" />
                          {dateStr}
                        </span>
                      )}
                    </div>
                    {post.content && (
                      <div className="relative rounded-lg bg-muted/80 border border-border p-3 mb-4">
                        <FileText className="absolute top-2.5 right-2.5 w-3.5 h-3.5 text-muted-foreground/70" />
                        <p className="text-muted-foreground text-sm leading-relaxed line-clamp-3 pr-6">
                          {truncate(post.content, 220)}
                        </p>
                      </div>
                    )}
                    {post.source_ref && (
                      <a
                        href={post.source_ref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-2 rounded-lg bg-primary/15 px-3 py-2 text-xs font-medium text-primary border border-primary/25 hover:bg-primary/25 hover:border-primary/40 transition-colors duration-200"
                      >
                        View source
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
          {!loading && hasSearched && items.length === 0 && !error && (
            <p className="text-muted-foreground py-12 text-center">No results found. Try a different query.</p>
          )}

          {hasSearched && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Show</span>
                <Select
                  value={itemsPerPage.toString()}
                  onValueChange={handleItemsPerPageChange}
                >
                  <SelectTrigger className="w-20 h-8 border-border text-foreground text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAGE_SIZE_OPTIONS.map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-sm text-muted-foreground">results per page</span>
              </div>
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                totalResults={total}
                itemsPerPage={itemsPerPage}
                onPageChange={setPage}
                loading={loading}
                itemLabel="results"
              />
            </div>
          )}
        </>
      )}

      {selectedPost && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
          onClick={() => setSelectedPost(null)}
        >
          <Card
            className="bg-card border-border w-full max-w-4xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex-1">
                {selectedPost.source_name && (
                  <div className="mb-2">
                    <span className="inline-flex items-center rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary border border-primary/25">
                      {selectedPost.source_name}
                    </span>
                  </div>
                )}
                <CardTitle className="text-xl font-bold text-foreground tracking-wider mb-2">
                  {selectedPost.title || "Untitled"}
                </CardTitle>
                {selectedPost.author && (
                  <p className="text-sm text-muted-foreground">By: {selectedPost.author}</p>
                )}
                {formatDate(selectedPost.published_at ?? selectedPost.ingested_at ?? undefined) && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Published: {formatDate(selectedPost.published_at ?? selectedPost.ingested_at ?? undefined)}
                  </p>
                )}
                {selectedPost.source && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Source: <span className="text-foreground/80">{selectedPost.source}</span>
                  </p>
                )}
                {(selectedPost.truncated || selectedPost.censored) && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {selectedPost.truncated && (
                      <span className="text-xs text-amber-500/90">Content truncated</span>
                    )}
                    {selectedPost.censored && (
                      <span className="text-xs text-muted-foreground">Content censored</span>
                    )}
                  </div>
                )}
              </div>
              <Button
                variant="ghost"
                onClick={() => setSelectedPost(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-6">
              {selectedPost.content ? (() => {
                const { main, spoiler } = splitContentSections(selectedPost.content)
                return (
                  <>
                    <section className="rounded-lg border border-border bg-muted/50 overflow-hidden">
                      <div className="border-l-2 border-primary/60 bg-card/80 px-4 py-2">
                        <h3 className="text-sm font-medium text-muted-foreground tracking-wider">CONTENT</h3>
                      </div>
                      <div className="p-4 max-h-[280px] overflow-y-auto">
                        <p className="text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed">
                          {cleanContent(main)}
                        </p>
                      </div>
                    </section>
                    {spoiler && (() => {
                      const phrases = parseSpoilerPhrases(spoiler)
                      return (
                        <section className="rounded-lg border border-border bg-muted/50 overflow-hidden">
                          <div className="border-l-2 border-amber-500/50 bg-card/80 px-4 py-2">
                            <h3 className="text-sm font-medium text-muted-foreground tracking-wider">
                              SPOILER {phrases != null ? "· KEYWORDS" : ""}
                            </h3>
                          </div>
                          <div className="p-4 max-h-[240px] overflow-y-auto">
                            {phrases != null ? (
                              <div className="flex flex-wrap gap-1.5">
                                {phrases.map((p, i) => (
                                  <span
                                    key={i}
                                    className="inline-flex rounded bg-card border border-amber-500/20 px-2 py-0.5 text-xs text-foreground/80"
                                  >
                                    {p}
                                  </span>
                                ))}
                                {phrases.length >= 200 && (
                                  <span className="text-xs text-muted-foreground self-center">+ more</span>
                                )}
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                                {cleanContent(spoiler)}
                              </p>
                            )}
                          </div>
                        </section>
                      )
                    })()}
                  </>
                )
              })() : (
                <section className="rounded-lg border border-border bg-muted/50 p-4">
                  <p className="text-sm text-muted-foreground">No content</p>
                </section>
              )}

              {selectedPost.target && (
                <section className="rounded-lg border border-border bg-muted/50 overflow-hidden">
                  <div className="border-l-2 border-primary/60 bg-card/80 px-4 py-2">
                    <h3 className="text-sm font-medium text-muted-foreground tracking-wider">TARGET</h3>
                  </div>
                  <div className="p-4">
                    <a
                      href={selectedPost.target}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary hover:underline break-all"
                    >
                      {selectedPost.target}
                    </a>
                  </div>
                </section>
              )}

              {selectedPost.keywords && selectedPost.keywords.length > 0 && (
                <section className="rounded-lg border border-border bg-muted/50 overflow-hidden">
                  <div className="border-l-2 border-primary/60 bg-card/80 px-4 py-2">
                    <h3 className="text-sm font-medium text-muted-foreground tracking-wider">KEYWORDS</h3>
                  </div>
                  <div className="p-4">
                    <KeywordChips keywords={selectedPost.keywords} />
                  </div>
                </section>
              )}

              {selectedPost.source_ref && (
                <section className="rounded-lg border border-border bg-muted/50 overflow-hidden">
                  <div className="border-l-2 border-primary/60 bg-card/80 px-4 py-2">
                    <h3 className="text-sm font-medium text-muted-foreground tracking-wider">SOURCE LINK</h3>
                  </div>
                  <div className="p-4 flex flex-wrap items-center gap-2">
                    <a
                      href={selectedPost.source_ref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary hover:underline break-all"
                    >
                      {selectedPost.source_ref}
                    </a>
                    <span className="text-muted-foreground text-xs">(opens in new tab)</span>
                  </div>
                </section>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
