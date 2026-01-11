"use client"

import { useState, useMemo, useEffect, useCallback, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Search, X, Loader2 } from "lucide-react"
import { format } from "date-fns"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { ActiveFilters } from "@/components/ui/active-filters"
import { Pagination } from "@/components/ui/pagination-simple"
import { fetchWithAuth } from "@/lib/utils"

interface ThreatActorChannel {
  network: string
  link: string
}

interface ThreatActorTarget {
  type: string
  values: string[]
}

interface ThreatActorMeta {
  type?: string
  groupLeaders?: unknown
  groupMembers?: unknown
}

interface ThreatActor {
  id: string
  name: string
  description: string
  category?: string | null
  lastActivityReportedAt: string
  firstActivityReportedAt?: string
  targets: ThreatActorTarget[]
  channels?: ThreatActorChannel[]
  alias: string[]
  suspectedAlias: string[]
  meta?: ThreatActorMeta
}

interface Claim {
  id: string
  title: string
  category: string
  threatActor: string
  content: string
  publishedDate: string
  victimRegion?: string
  victimIndustry?: string
  victimName?: string
  victimDomain?: string
}

const REASONABLE_TARGET_TYPES = ["Country", "Region", "Industry"] as const

const getCategoryColor = (category: string | null | undefined) => {
  if (!category) return "bg-neutral-600"
  
  const normalized = category.toLowerCase().trim()
  
  switch (normalized) {
    case "ransomware":
    case "ransomware group":
    case "ransomware operator":
      return "bg-red-500"
    case "apt":
    case "advanced persistent threat":
    case "apt group":
      return "bg-purple-500"
    case "hacktivists":
    case "hacktivist":
    case "hacktivist group":
      return "bg-blue-500"
    case "data breach":
    case "data breach group":
      return "bg-orange-500"
    case "data leak":
    case "data leak group":
      return "bg-amber-500"
    case "cybercriminals":
    case "cybercriminal":
    case "cybercriminal group":
      return "bg-pink-500"
    case "nation-state":
    case "nation state":
    case "nation-state actor":
      return "bg-indigo-500"
    case "state-sponsored":
    case "state sponsored":
    case "state-sponsored actor":
      return "bg-violet-500"
    case "cyber espionage":
    case "espionage":
    case "espionage group":
      return "bg-cyan-500"
    case "malware developer":
    case "malware":
    case "malware group":
      return "bg-rose-500"
    case "botnet operator":
    case "botnet":
    case "botnet group":
      return "bg-emerald-500"
    case "phishing group":
    case "phishing":
    case "phishing operator":
      return "bg-yellow-500"
    case "cryptocurrency theft":
    case "crypto theft":
    case "cryptocurrency":
      return "bg-lime-500"
    case "ddos group":
    case "ddos":
    case "ddos operator":
      return "bg-teal-500"
    case "organized crime":
    case "cybercrime organization":
      return "bg-fuchsia-500"
    case "terrorist group":
    case "terrorist":
      return "bg-red-600"
    case "insider threat":
    case "insider":
      return "bg-slate-500"
    case "supply chain":
    case "supply chain attack":
      return "bg-sky-500"
    case "iot malware":
    case "iot":
      return "bg-green-500"
    default:
      const colors = [
        "bg-red-400",
        "bg-orange-400",
        "bg-amber-400",
        "bg-yellow-400",
        "bg-lime-400",
        "bg-green-400",
        "bg-emerald-400",
        "bg-teal-400",
        "bg-cyan-400",
        "bg-sky-400",
        "bg-blue-400",
        "bg-indigo-400",
        "bg-violet-400",
        "bg-purple-400",
        "bg-fuchsia-400",
        "bg-pink-400",
        "bg-rose-400",
      ]
      let hash = 0
      for (let i = 0; i < normalized.length; i++) {
        hash = ((hash << 5) - hash) + normalized.charCodeAt(i)
        hash = hash & hash
      }
      return colors[Math.abs(hash) % colors.length]
  }
}

const truncateText = (text: string, maxLength: number = 100) => {
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength).trim() + "..."
}

const formatDate = (dateString: string) => {
  try {
    const date = new Date(dateString)
    return format(date, "yyyy-MM-dd HH:mm") + " UTC"
  } catch {
    return dateString
  }
}

const formatRelativeTime = (dateString: string) => {
  try {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 1) return "Just now"
    if (diffMins < 60) return `${diffMins} min ago`
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`
    return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`
  } catch {
    return dateString
  }
}

export default function AdversaryProfilesPage() {
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedActor, setSelectedActor] = useState<ThreatActor | null>(null)
  const [filters, setFilters] = useState({
    category: "all",
    region: "all",
    country: "all",
    industry: "all",
    actorName: "all",
  })

  const [actors, setActors] = useState<ThreatActor[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fetchingRef = useRef(false)

  const [actorClaims, setActorClaims] = useState<Claim[]>([])
  const [loadingClaims, setLoadingClaims] = useState(false)

  const [filterOptions, setFilterOptions] = useState({
    categories: [] as string[],
    regions: [] as string[],
    countries: [] as string[],
    industries: [] as string[],
    actorNames: [] as string[],
  })

  const fetchThreatActors = useCallback(
    async (pageNum: number = 1) => {
      if (fetchingRef.current) return
      fetchingRef.current = true

      setLoading(true)
      setError(null)

      try {
        const params = new URLSearchParams({
          page: pageNum.toString(),
          limit: "10",
        })

        if (filters.category !== "all") {
          params.append("category", filters.category)
        }
        if (filters.region !== "all") {
          params.append("region", filters.region)
        }
        if (filters.country !== "all") {
          params.append("country", filters.country)
        }
        if (filters.industry !== "all") {
          params.append("industry", filters.industry)
        }
        if (filters.actorName !== "all") {
          params.append("actorName", filters.actorName)
        }
        if (searchTerm) {
          params.append("keyword", searchTerm)
        }

        if (filterOptions.categories.length === 0) {
          params.append("includeFilterOptions", "true")
        }

        const response = await fetchWithAuth(`/api/threat/actor?${params.toString()}`)

        if (!response.ok) {
          let errorMessage = `Failed to fetch threat actors: ${response.status} ${response.statusText}`
          try {
            const errorData = await response.json()
            errorMessage = errorData.error || errorMessage
          } catch {
            // If JSON parsing fails, use status text
          }
          setError(errorMessage)
          setLoading(false)
          fetchingRef.current = false
          return
        }

        const data = await response.json()

        if (data.error && !data.items) {
          setError(data.error)
          setLoading(false)
          fetchingRef.current = false
          return
        }

        if (data.filterOptions) {
          setFilterOptions({
            categories: data.filterOptions.categories || [],
            regions: data.filterOptions.regions || [],
            countries: data.filterOptions.countries || [],
            industries: data.filterOptions.industries || [],
            actorNames: data.filterOptions.actorNames || [],
          })
        }

        setActors(data.items || [])
        setPage(data.page || 1)
        setTotalPages(data.totalPages || 1)
        setTotal(data.total || 0)
      } catch (err: any) {
        setError(err.message || "Failed to fetch threat actors")
      } finally {
        setLoading(false)
        fetchingRef.current = false
      }
    },
    [filters, searchTerm, filterOptions.categories.length]
  )

  useEffect(() => {
    setPage(1)
  }, [filters.category, filters.region, filters.country, filters.industry, filters.actorName, searchTerm])

  useEffect(() => {
    fetchThreatActors(page)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filters.category, filters.region, filters.country, filters.industry, filters.actorName, searchTerm])

  const fetchActorClaims = useCallback(async (actorId: string) => {
    setLoadingClaims(true)
    setActorClaims([])
    try {
      const response = await fetchWithAuth(`/api/threat/feed?threatActorUUID=${actorId}`)
      if (response.ok) {
        const data = await response.json()
        setActorClaims(data.items || [])
      } else {
        try {
          const errorData = await response.json()
          console.error("Error fetching actor claims:", errorData.error || `HTTP ${response.status}`)
        } catch {
          console.error("Error fetching actor claims:", `HTTP ${response.status}`)
        }
        setActorClaims([])
      }
    } catch (err: any) {
      console.error("Error fetching actor claims:", err)
      setActorClaims([])
    } finally {
      setLoadingClaims(false)
    }
  }, [])

  useEffect(() => {
    if (selectedActor) {
      fetchActorClaims(selectedActor.id)
    } else {
      setActorClaims([])
    }
  }, [selectedActor, fetchActorClaims])

  const uniqueCategories = filterOptions.categories
  const uniqueRegions = filterOptions.regions
  const uniqueCountries = filterOptions.countries
  const uniqueIndustries = filterOptions.industries
  const uniqueActorNames = filterOptions.actorNames

  const activeFilters = []
  if (filters.category !== "all" && filters.category !== "none") {
    activeFilters.push({
      key: "category",
      label: "Category",
      value: filters.category,
      onRemove: () => setFilters({ ...filters, category: "all" }),
    })
  }
  if (filters.category === "none") {
    activeFilters.push({
      key: "category",
      label: "Category",
      value: "None",
      onRemove: () => setFilters({ ...filters, category: "all" }),
    })
  }
  if (filters.region !== "all") {
    activeFilters.push({
      key: "region",
      label: "Region",
      value: filters.region,
      onRemove: () => setFilters({ ...filters, region: "all" }),
    })
  }
  if (filters.country !== "all") {
    activeFilters.push({
      key: "country",
      label: "Country",
      value: filters.country,
      onRemove: () => setFilters({ ...filters, country: "all" }),
    })
  }
  if (filters.industry !== "all") {
    activeFilters.push({
      key: "industry",
      label: "Industry",
      value: filters.industry,
      onRemove: () => setFilters({ ...filters, industry: "all" }),
    })
  }
  if (filters.actorName !== "all") {
    activeFilters.push({
      key: "actorName",
      label: "Actor Name",
      value: filters.actorName,
      onRemove: () => setFilters({ ...filters, actorName: "all" }),
    })
  }
  if (searchTerm) {
    activeFilters.push({
      key: "search",
      label: "Search",
      value: searchTerm,
      onRemove: () => setSearchTerm(""),
    })
  }

  const handleClearAllFilters = () => {
    setFilters({
      category: "all",
      region: "all",
      country: "all",
      industry: "all",
      actorName: "all",
    })
    setSearchTerm("")
  }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Adversary Profiles"
        description="Threat actor groups and their activity."
      />

      {/* Search and Filters */}
      <div className="space-y-4">
        {/* Search Bar */}
        <Card>
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by actor name or description..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardContent>
        </Card>

        {/* Active Filters */}
        <ActiveFilters filters={activeFilters} onClearAll={handleClearAllFilters} />

        {/* Filter Dropdowns */}
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <Select
                value={filters.category}
                onValueChange={(value) => setFilters({ ...filters, category: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {uniqueCategories
                    .filter((cat) => cat && cat.trim() !== "")
                    .map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>

              <Select
                value={filters.region}
                onValueChange={(value) => setFilters({ ...filters, region: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Region" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Regions</SelectItem>
                  {uniqueRegions
                    .filter((region) => region && region.trim() !== "")
                    .map((region) => (
                      <SelectItem key={region} value={region}>
                        {region}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>

              <Select
                value={filters.country}
                onValueChange={(value) => setFilters({ ...filters, country: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Country" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Countries</SelectItem>
                  {uniqueCountries
                    .filter((country) => country && country.trim() !== "")
                    .map((country) => (
                      <SelectItem key={country} value={country}>
                        {country}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>

              <Select
                value={filters.industry}
                onValueChange={(value) => setFilters({ ...filters, industry: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Industry" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Industries</SelectItem>
                  {uniqueIndustries
                    .filter((industry) => industry && industry.trim() !== "")
                    .map((industry) => (
                      <SelectItem key={industry} value={industry}>
                        {industry}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>

              <Select
                value={filters.actorName}
                onValueChange={(value) => setFilters({ ...filters, actorName: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Actor Name" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actors</SelectItem>
                  {uniqueActorNames
                    .filter((name) => name && name.trim() !== "")
                    .map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Error Message */}
      {error && (
        <Card className="bg-destructive/10 border-destructive">
          <CardContent className="p-4">
            <p className="text-destructive text-sm">{error}</p>
          </CardContent>
        </Card>
      )}

      {/* Actors Table */}
      <Card>
              <CardHeader>
          <CardTitle className="text-sm font-medium tracking-wider">THREAT ACTOR ROSTER</CardTitle>
        </CardHeader>
        <CardContent>
          {loading && actors.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary mr-2" />
              <span className="text-muted-foreground">Loading threat actors...</span>
            </div>
          ) : error && actors.length === 0 ? (
            <div className="bg-destructive/10 border border-destructive rounded-lg p-4">
              <p className="text-destructive text-sm">{error}</p>
            </div>
          ) : actors.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No threat actors found matching your filters.</p>
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="md:hidden space-y-3">
                {actors.map((actor) => {
                  const reasonableTargets = actor.targets
                    ? actor.targets.filter((target) => REASONABLE_TARGET_TYPES.includes(target.type as any))
                    : []
                  const allTargetValues = reasonableTargets.flatMap((target) =>
                    target.values && Array.isArray(target.values) ? target.values : []
                  )
                  
                  const displayTargets =
                    allTargetValues.length <= 3
                      ? allTargetValues.join(", ")
                      : `${allTargetValues.slice(0, 3).join(", ")} + ${allTargetValues.length - 3} more`
                  
                  return (
                    <Card
                      key={actor.id}
                      onClick={() => setSelectedActor(actor)}
                      className="hover:border-primary/50 transition-colors cursor-pointer"
                    >
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setSelectedActor(actor)
                              }}
                              className="text-sm font-semibold text-primary hover:underline text-left break-words"
                            >
                              {actor.name}
                            </button>
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{actor.description}</p>
                          </div>
                          <div className="flex-shrink-0">
                            {actor.category ? (
                              <Badge className={getCategoryColor(actor.category)}>{actor.category}</Badge>
                            ) : (
                              <Badge className="bg-neutral-600">N/A</Badge>
                            )}
                          </div>
                        </div>
                        
                        <div className="space-y-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="text-muted-foreground font-medium">Last Activity:</span>
                            <span className="font-mono">{formatRelativeTime(actor.lastActivityReportedAt)}</span>
                          </div>
                          
                          {allTargetValues.length > 0 && (
                            <div className="flex items-start gap-2">
                              <span className="text-muted-foreground font-medium flex-shrink-0">Targets:</span>
                              <span className="break-words">{displayTargets}</span>
                            </div>
                          )}
                          
                          {actor.channels && actor.channels.length > 0 && (
                            <div className="flex items-start gap-2">
                              <span className="text-muted-foreground font-medium flex-shrink-0">Channels:</span>
                              <div className="flex-1 space-y-1">
                                {actor.channels.slice(0, 2).map((channel, idx) => (
                                  <div key={idx}>
                                    <span className="text-muted-foreground">{channel.network}:</span>{" "}
                                    <span className="font-mono break-all">{channel.link}</span>
                                  </div>
                                ))}
                                {actor.channels.length > 2 && (
                                  <div className="text-muted-foreground">
                                    +{actor.channels.length - 2} more
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">ACTOR</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">CATEGORY</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">LAST ACTIVITY</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">TARGETS</th>
                      <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">ACTIVE CHANNELS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {actors.map((actor) => {
                      const reasonableTargets = actor.targets
                        ? actor.targets.filter((target) => REASONABLE_TARGET_TYPES.includes(target.type as any))
                        : []
                      const allTargetValues = reasonableTargets.flatMap((target) =>
                        target.values && Array.isArray(target.values) ? target.values : []
                      )
                      
                      const displayTargets =
                        allTargetValues.length <= 5
                          ? allTargetValues.join(", ")
                          : `${allTargetValues.slice(0, 5).join(", ")} + ${allTargetValues.length - 5} more`
                      
                      return (
                        <tr
                          key={actor.id}
                          onClick={() => setSelectedActor(actor)}
                          className="border-b border-border hover:bg-muted/50 transition-colors cursor-pointer"
                        >
                          <td className="py-3 px-4">
                            <div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setSelectedActor(actor)
                                }}
                                className="text-sm font-semibold text-primary hover:underline text-left"
                              >
                                {actor.name}
                              </button>
                              <p className="text-xs text-muted-foreground mt-1">{truncateText(actor.description, 80)}</p>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {actor.category ? (
                              <Badge className={getCategoryColor(actor.category)}>{actor.category}</Badge>
                            ) : (
                              <Badge className="bg-neutral-600">N/A</Badge>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-sm font-mono">{formatRelativeTime(actor.lastActivityReportedAt)}</span>
                          </td>
                          <td className="py-3 px-4">
                            {allTargetValues.length > 0 ? (
                              <span className="text-sm">{displayTargets}</span>
                            ) : (
                              <span className="text-sm text-muted-foreground">N/A</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {actor.channels && actor.channels.length > 0 ? (
                              <div className="space-y-1">
                                {actor.channels.slice(0, 2).map((channel, idx) => (
                                  <div key={idx} className="text-xs">
                                    <span className="text-muted-foreground">{channel.network}:</span>{" "}
                                    <span className="font-mono">{channel.link}</span>
                                  </div>
                                ))}
                                {actor.channels.length > 2 && (
                                  <div className="text-xs text-muted-foreground">
                                    +{actor.channels.length - 2} more
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">N/A</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                totalResults={total}
                itemsPerPage={10}
                onPageChange={setPage}
                loading={loading}
                itemLabel="Profiles"
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* Actor Detail Modal */}
      <div
        className={`fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 transition-opacity ${
          selectedActor ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setSelectedActor(null)}
        style={{ display: selectedActor ? "flex" : "none" }}
      >
        {selectedActor && (
          <Card
            className="bg-card border-border w-full max-w-4xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-start md:items-center justify-between gap-4 p-4 md:p-6">
              <div className="flex-1 min-w-0">
                <div className="mb-2">
                  <Badge className={getCategoryColor(selectedActor.category)}>
                    {selectedActor.category ? selectedActor.category.toUpperCase() : "N/A"}
                  </Badge>
                </div>
                <CardTitle className="text-lg md:text-xl font-bold tracking-wider mb-2 break-words">
                  {selectedActor.name}
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-1">
                  Last Activity: {formatDate(selectedActor.lastActivityReportedAt)}
                </p>
              </div>
              <Button
                variant="ghost"
                onClick={() => setSelectedActor(null)}
                className="text-muted-foreground hover:text-foreground flex-shrink-0"
              >
                <X className="w-4 h-4" />
              </Button>
              </CardHeader>
            <CardContent className="space-y-4 md:space-y-6 p-4 md:p-6">
              {/* Actor Profile Section */}
              <div>
                <h3 className="text-sm font-medium tracking-wider mb-2">DESCRIPTION</h3>
                <p className="text-sm whitespace-pre-wrap break-words">{selectedActor.description}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-sm font-medium tracking-wider mb-2">FIRST ACTIVITY</h3>
                  <div className="text-sm">
                    <div className="font-mono">
                      {selectedActor.firstActivityReportedAt
                        ? formatDate(selectedActor.firstActivityReportedAt)
                        : <span className="text-muted-foreground">N/A</span>}
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium tracking-wider mb-2">LAST ACTIVITY</h3>
                  <div className="text-sm">
                    <div className="font-mono">{formatDate(selectedActor.lastActivityReportedAt)}</div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium tracking-wider mb-2">TARGETS</h3>
                  <div className="space-y-3 text-sm">
                    {(() => {
                      const reasonableTargets = selectedActor.targets
                        ? selectedActor.targets.filter((target) => REASONABLE_TARGET_TYPES.includes(target.type as any))
                        : []
                      
                      if (reasonableTargets.length === 0) {
                        return <div className="text-muted-foreground">N/A</div>
                      }
                      
                      const orderedTargets = [...reasonableTargets].sort((a, b) => {
                        const order = { Region: 0, Country: 1, Industry: 2 }
                        const aOrder = order[a.type as keyof typeof order] ?? 999
                        const bOrder = order[b.type as keyof typeof order] ?? 999
                        return aOrder - bOrder
                      })
                      
                      return orderedTargets.map((target, idx) => (
                        <div key={idx}>
                          <div className="text-xs font-semibold text-muted-foreground tracking-wider mb-1">
                            {target.type?.toUpperCase() || "UNKNOWN"}
                          </div>
                          <div className="break-words">
                            {target.values && Array.isArray(target.values) && target.values.length > 0
                              ? target.values.join(", ")
                              : <span className="text-muted-foreground">N/A</span>}
                          </div>
                        </div>
                      ))
                    })()}
                  </div>
                </div>

                {selectedActor.channels && selectedActor.channels.length > 0 && (
                  <div>
                    <h3 className="text-sm font-medium tracking-wider mb-2">ACTIVE CHANNELS</h3>
                    <div className="space-y-3 text-sm">
                      {selectedActor.channels.map((channel, idx) => (
                        <div key={idx}>
                          <div className="text-xs font-semibold text-muted-foreground tracking-wider mb-1">
                            {channel.network.toUpperCase()}
                          </div>
                          <div>
                            <a
                              href={channel.link.startsWith("http") ? channel.link : `http://${channel.link}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary hover:underline break-all"
                            >
                              {channel.link}
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {((selectedActor.alias && selectedActor.alias.length > 0) ||
                  (selectedActor.suspectedAlias && selectedActor.suspectedAlias.length > 0)) && (
                  <div>
                    <h3 className="text-sm font-medium tracking-wider mb-2">ALIASES</h3>
                    <div className="space-y-3 text-sm">
                      {selectedActor.alias && selectedActor.alias.length > 0 && (
                        <div>
                          <div className="text-xs font-semibold text-muted-foreground tracking-wider mb-1">CONFIRMED ALIASES</div>
                          <div>
                            {selectedActor.alias.join(", ")}
                          </div>
                        </div>
                      )}
                      {selectedActor.suspectedAlias && selectedActor.suspectedAlias.length > 0 && (
                        <div>
                          <div className="text-xs font-semibold text-muted-foreground tracking-wider mb-1">SUSPECTED ALIASES</div>
                          <div>
                            {selectedActor.suspectedAlias.join(", ")}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {selectedActor.meta &&
                  (() => {
                    const hasType = selectedActor.meta.type && selectedActor.meta.type.trim() !== ""
                    const hasLeaders = selectedActor.meta.groupLeaders !== null && selectedActor.meta.groupLeaders !== undefined
                    const hasMembers = selectedActor.meta.groupMembers !== null && selectedActor.meta.groupMembers !== undefined
                    
                    if (!hasType && !hasLeaders && !hasMembers) return null

                    const formatGroupValue = (value: unknown): string => {
                      if (typeof value === "string") return value
                      if (Array.isArray(value)) {
                        return value.map((v) => (typeof v === "string" ? v : typeof v === "object" && v && "name" in v ? String(v.name) : String(v))).join(", ")
                      }
                      if (value && typeof value === "object" && "name" in value) {
                        return String(value.name)
                      }
                      return String(value || "N/A")
                    }

                    return (
                      <div>
                        <h3 className="text-sm font-medium tracking-wider mb-2">GROUP INFORMATION</h3>
                        <div className="space-y-3 text-sm">
                          {hasType && (
                            <div>
                              <div className="text-xs font-semibold text-muted-foreground tracking-wider mb-1">GROUP TYPE</div>
                              <div>{selectedActor.meta.type}</div>
                            </div>
                          )}
                          {hasLeaders && (
                            <div>
                              <div className="text-xs font-semibold text-muted-foreground tracking-wider mb-1">GROUP LEADERS</div>
                              <div>{formatGroupValue(selectedActor.meta.groupLeaders)}</div>
                            </div>
                          )}
                          {hasMembers && (
                            <div>
                              <div className="text-xs font-semibold text-muted-foreground tracking-wider mb-1">GROUP MEMBERS</div>
                              <div>{formatGroupValue(selectedActor.meta.groupMembers)}</div>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })()}
              </div>

              {/* Latest Activities Section */}
              <div className="border-t border-border pt-4">
                <h3 className="text-sm font-medium tracking-wider mb-4">LATEST ACTIVITIES</h3>
                {loadingClaims ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-primary mr-2" />
                    <span className="text-muted-foreground">Loading activities...</span>
                  </div>
                ) : actorClaims.length > 0 ? (
                  <div className="space-y-4">
                    {actorClaims.map((claim) => (
                      <Card
                        key={claim.id}
                        className="hover:border-primary/50 transition-colors"
                      >
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <Badge className={getCategoryColor(claim.category)}>
                                {claim.category.toUpperCase()}
                              </Badge>
                            </div>
                            <span className="text-xs text-muted-foreground">
                              Published: {formatDate(claim.publishedDate)}
                            </span>
                          </div>
                          <CardTitle className="text-base font-bold mb-1">{claim.title}</CardTitle>
                          <p className="text-xs text-muted-foreground mb-2">By: {claim.threatActor}</p>
                          <p className="text-sm line-clamp-2 mb-2">{truncateText(claim.content, 120)}</p>
                          <div className="space-y-1 text-xs text-muted-foreground">
                            {(claim.victimRegion || claim.victimIndustry) && (
                              <div>
                                {[claim.victimRegion, claim.victimIndustry].filter(Boolean).join(" | ")}
                              </div>
                            )}
                            <div>
                              Victim Name: <span>{claim.victimName || <span className="text-muted-foreground">N/A</span>}</span>
                            </div>
                            <div>
                              Victim Domain: <span>{claim.victimDomain || <span className="text-muted-foreground">N/A</span>}</span>
                            </div>
                          </div>
              </CardContent>
            </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground text-center py-8">
                    No activities found for this actor.
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
