"use client"

import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Search, Loader2, X, LayoutGrid, Table, ZoomIn, Edit, Trash2, Sparkles } from "lucide-react"
import { format } from "date-fns"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { ActiveFilters } from "@/components/ui/active-filters"
import { Pagination } from "@/components/ui/pagination-simple"
import { fetchWithAuth } from "@/lib/utils"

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
  country?: string
  subregion?: string
  imageUuids?: string[]
  tags?: string[]
  source?: string
  claimUrl?: string
  isManual?: boolean
}

const getCategoryColor = (category: string) => {
  switch (category.toLowerCase()) {
    case "ransomware":
      return "bg-red-500"
    case "data breach":
      return "bg-orange-500"
    case "data leak":
      return "bg-amber-500"
    case "malware":
      return "bg-yellow-500"
    case "ddos attack":
      return "bg-purple-500"
    case "phishing":
      return "bg-blue-500"
    case "defacement":
      return "bg-cyan-500"
    case "combo list":
      return "bg-pink-500"
    case "logs":
      return "bg-indigo-500"
    case "alert":
      return "bg-green-500"
    default:
      return "bg-neutral-600"
  }
}

const truncateText = (text: string, maxLength: number = 150) => {
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength).trim() + "..."
}

const formatPublishedDate = (dateString: string) => {
  try {
    const date = new Date(dateString)
    return format(date, "yyyy-MM-dd HH:mm") + " UTC"
  } catch {
    return dateString
  }
}

const formatPublishedDateTable = (dateString: string) => {
  try {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 1) return "Just now"
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays < 7) return `${diffDays}d ago`
    return format(date, "MMM dd, yyyy")
  } catch {
    return dateString
  }
}

export default function AdversaryClaimsPage() {
  const [claims, setClaims] = useState<Claim[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [itemsPerPage, setItemsPerPage] = useState(12)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fetchingRef = useRef(false)
  const [filterOptions, setFilterOptions] = useState({
    categories: [] as string[],
    threatActors: [] as string[],
    victimRegions: [] as string[],
    victimIndustries: [] as string[],
    victimNames: [] as string[],
    victimDomains: [] as string[],
    countries: [] as string[],
  })
  const [selectedClaim, setSelectedClaim] = useState<Claim | null>(null)
  const [selectedClaimImages, setSelectedClaimImages] = useState<string[]>([])
  const [loadingImages, setLoadingImages] = useState(false)
  const [imageLoadError, setImageLoadError] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<"card" | "table">("card")
  const [generatingReport, setGeneratingReport] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [claimToDelete, setClaimToDelete] = useState<Claim | null>(null)
  const [saving, setSaving] = useState(false)
  const [showAIReport, setShowAIReport] = useState(false)
  const [aiReportData, setAiReportData] = useState<{
    claim: Claim
    report: string
    generatedAt: string
  } | null>(null)
  const [reportError, setReportError] = useState<string | null>(null)
  const [filters, setFilters] = useState({
    keyword: "",
    category: "all",
    threatActor: "all",
    victimKey: "all",
    victimValue: "all",
    claimType: "all" as "all" | "manual" | "api",
  })
  const [zoomedImage, setZoomedImage] = useState<string | null>(null)
  const [zoomLevel, setZoomLevel] = useState(1)

  const fetchThreatFeed = useCallback(
    async (pageNum: number = 1) => {
      if (fetchingRef.current) return
      fetchingRef.current = true

      setLoading(true)
      setError(null)

      try {
        const params = new URLSearchParams({
          page: pageNum.toString(),
          limit: itemsPerPage.toString(),
        })

        if (filters.category !== "all") {
          params.append("category", filters.category)
        }
        if (filters.threatActor !== "all") {
          params.append("threatActor", filters.threatActor)
        }
        if (filters.victimKey !== "all" && filters.victimValue !== "all") {
          switch (filters.victimKey) {
            case "Region":
              params.append("victimRegion", filters.victimValue)
              break
            case "Industry":
              params.append("victimIndustry", filters.victimValue)
              break
            case "Organization":
              params.append("victimName", filters.victimValue)
              break
            case "Site":
              params.append("victimDomain", filters.victimValue)
              break
            case "Country":
              params.append("country", filters.victimValue)
              break
          }
        }
        if (filters.keyword) {
          params.append("keyword", filters.keyword)
        }
        if (filters.claimType !== "all") {
          params.append("isManual", filters.claimType === "manual" ? "true" : "false")
        }

        if (filterOptions.categories.length === 0) {
          params.append("includeFilterOptions", "true")
        }

        const response = await fetchWithAuth(`/api/threat/feed?${params.toString()}`)

        if (!response.ok) {
          let errorMessage = `Failed to fetch threat feed: ${response.status} ${response.statusText}`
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
            threatActors: data.filterOptions.threatActors || [],
            victimRegions: data.filterOptions.victimRegions || [],
            victimIndustries: data.filterOptions.victimIndustries || [],
            victimNames: data.filterOptions.victimNames || [],
            victimDomains: data.filterOptions.victimDomains || [],
            countries: data.filterOptions.countries || [],
          })
        }

        setClaims(data.items || [])
        setPage(data.page || 1)
        setTotalPages(data.totalPages || 1)
        setTotal(data.total || 0)
      } catch (err: any) {
        setError(err.message || "Failed to fetch threat feed")
      } finally {
        setLoading(false)
        fetchingRef.current = false
      }
    },
    [filters, filterOptions.categories.length, itemsPerPage]
  )

  useEffect(() => {
    setPage(1)
  }, [filters.category, filters.threatActor, filters.victimKey, filters.victimValue, filters.keyword, filters.claimType])

  useEffect(() => {
    fetchThreatFeed(page)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filters.category, filters.threatActor, filters.victimKey, filters.victimValue, filters.keyword, filters.claimType, itemsPerPage])

  // Load screenshots when user clicks "Load Screenshot" (same API as sample)
  const handleLoadScreenshots = async () => {
    if (!selectedClaim || !selectedClaim.imageUuids || selectedClaim.imageUuids.length === 0) {
      return
    }

    setLoadingImages(true)
    setSelectedClaimImages([])
    setImageLoadError(null)

    try {
      const imagePromises = selectedClaim.imageUuids.map(async (uuid) => {
        try {
          const response = await fetchWithAuth(`/api/threat/image?uuid=${uuid}`)

          if (!response.ok) {
            return null
          }

          const data = await response.json()

          if (data.image) {
            let imageData = data.image
            if (!imageData.startsWith("data:")) {
              imageData = `data:image/png;base64,${imageData}`
            }
            return imageData
          }

          return null
        } catch (err) {
          return null
        }
      })

      const images = await Promise.all(imagePromises)
      const validImages = images.filter((img): img is string => img !== null)

      if (validImages.length === 0 && selectedClaim.imageUuids.length > 0) {
        setImageLoadError("Failed to load screenshots. They may not be available.")
      } else if (validImages.length < selectedClaim.imageUuids.length) {
        setImageLoadError(`Loaded ${validImages.length} of ${selectedClaim.imageUuids.length} screenshots.`)
      }

      setSelectedClaimImages(validImages)
    } catch (err) {
      setImageLoadError("An error occurred while loading screenshots. Please try again.")
    } finally {
      setLoadingImages(false)
    }
  }

  useEffect(() => {
    if (!selectedClaim) {
      setSelectedClaimImages([])
      setLoadingImages(false)
      setImageLoadError(null)
      setZoomedImage(null)
      setZoomLevel(1)
      return
    }
  }, [selectedClaim])

  // Escape key closes zoom modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && zoomedImage) {
        setZoomedImage(null)
        setZoomLevel(1)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [zoomedImage])

  const getVictimKeyPlural = (key: string) => {
    switch (key) {
      case "Region":
        return "Regions"
      case "Industry":
        return "Industries"
      case "Organization":
        return "Organizations"
      case "Site":
        return "Sites"
      case "Country":
        return "Countries"
      case "Subregion":
        return "Subregions"
      default:
        return key
    }
  }

  const uniqueThreatActors = filterOptions.threatActors
  const uniqueVictimValues = useMemo(() => {
    switch (filters.victimKey) {
      case "Region":
        return filterOptions.victimRegions
      case "Industry":
        return filterOptions.victimIndustries
      case "Organization":
        return filterOptions.victimNames
      case "Site":
        return filterOptions.victimDomains
      case "Country":
        return filterOptions.countries
      default:
        return []
    }
  }, [filters.victimKey, filterOptions])

  const activeFilters = []
  if (filters.category !== "all") {
    activeFilters.push({
      key: "category",
      label: "Category",
      value: filters.category,
      onRemove: () => setFilters({ ...filters, category: "all" }),
    })
  }
  if (filters.threatActor !== "all") {
    activeFilters.push({
      key: "threatActor",
      label: "Threat Actor",
      value: filters.threatActor,
      onRemove: () => setFilters({ ...filters, threatActor: "all" }),
    })
  }
  if (filters.victimKey !== "all" && filters.victimValue !== "all") {
    activeFilters.push({
      key: "victim",
      label: filters.victimKey,
      value: filters.victimValue,
      onRemove: () => setFilters({ ...filters, victimKey: "all", victimValue: "all" }),
    })
  }
  if (filters.keyword) {
    activeFilters.push({
      key: "keyword",
      label: "Search",
      value: filters.keyword,
      onRemove: () => setFilters({ ...filters, keyword: "" }),
    })
  }
  if (filters.claimType !== "all") {
    activeFilters.push({
      key: "claimType",
      label: "Claim Type",
      value: filters.claimType === "manual" ? "Manual" : "API Fetched",
      onRemove: () => setFilters({ ...filters, claimType: "all" }),
    })
  }

  const handleClearAllFilters = () => {
    setFilters({
      keyword: "",
      category: "all",
      threatActor: "all",
      victimKey: "all",
      victimValue: "all",
      claimType: "all",
    })
  }

  // Escape HTML entities to prevent XSS
  const escapeHtml = (text: string): string => {
    if (!text) return ""
    const map: { [key: string]: string } = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return text.replace(/[&<>"']/g, (char) => map[char])
  }

  // Parse markdown bold (**text**) to HTML with HTML escaping for security
  const parseMarkdownBold = (text: string): string => {
    if (!text) return ""
    // First escape HTML entities to prevent XSS
    const escaped = escapeHtml(text)
    // Then convert **text** to <strong>text</strong>
    // Handle multiple occurrences
    return escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  }

  // Parse AI report into sections (7 sections as per company requirements)
  const parseAIReport = (report: string) => {
    const sections: {
      executiveSummary?: string
      claimDetails?: string
      victimInformation?: string
      attackTypeAndTechnicalHighlights?: string
      assessment?: string
      visibility?: string
      notesAndLimitations?: string
    } = {}

    // Try to extract sections from structured response
    // Using [\s\S] instead of . with 's' flag for ES2017 compatibility
    
    // 1. Executive Summary
    const execSummaryMatch = report.match(/(?:1\.\s*)?Executive Summary[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:2\.|Claim Details))/i)
    if (execSummaryMatch) {
      sections.executiveSummary = execSummaryMatch[1].trim()
    }

    // 2. Claim Details
    const claimDetailsMatch = report.match(/(?:2\.\s*)?Claim Details[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:3\.|Victim Information))/i)
    if (claimDetailsMatch) {
      sections.claimDetails = claimDetailsMatch[1].trim()
    }

    // 3. Victim Information
    const victimInfoMatch = report.match(/(?:3\.\s*)?Victim Information[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:4\.|Attack Type))/i)
    if (victimInfoMatch) {
      sections.victimInformation = victimInfoMatch[1].trim()
    }

    // 4. Attack Type and Technical Highlights
    const attackTypeMatch = report.match(/(?:4\.\s*)?Attack Type and Technical Highlights[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:5\.|Assessment))/i)
    if (attackTypeMatch) {
      sections.attackTypeAndTechnicalHighlights = attackTypeMatch[1].trim()
    }

    // 5. Assessment
    const assessmentMatch = report.match(/(?:5\.\s*)?Assessment[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:6\.|Visibility))/i)
    if (assessmentMatch) {
      sections.assessment = assessmentMatch[1].trim()
    }

    // 6. Visibility
    const visibilityMatch = report.match(/(?:6\.\s*)?Visibility[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:7\.|Notes and Limitations))/i)
    if (visibilityMatch) {
      sections.visibility = visibilityMatch[1].trim()
    }

    // 7. Notes and Limitations
    const notesMatch = report.match(/(?:7\.\s*)?Notes and Limitations[:\-]?\s*([\s\S]+?)$/i)
    if (notesMatch) {
      sections.notesAndLimitations = notesMatch[1].trim()
    }

    return sections
  }

  const handleAIReport = async (claim: Claim) => {
    setGeneratingReport(true)
    setReportError(null)
    setShowAIReport(true)
    setAiReportData(null)

    try {
      const response = await fetchWithAuth("/api/ai/report", {
        method: "POST",
        body: JSON.stringify({ claimId: claim.id }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to generate AI report")
      }

      const data = await response.json()
      setAiReportData({
        claim: data.claim,
        report: data.report,
        generatedAt: data.generatedAt,
      })
    } catch (err: any) {
      setReportError(err.message || "Failed to generate AI report")
    } finally {
      setGeneratingReport(false)
    }
  }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Adversary Claims"
        description="Threat intelligence feed of actor breach claims."
      />

      {/* Search and Filters - full column width like Rules Lab */}
      <Card className="border-border">
        <CardContent className="p-4 space-y-4">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Search claims by title, content, threat actor, or victim..."
              value={filters.keyword}
              onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
              className="pl-10 w-full"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 w-full">
            <Select
              value={filters.category}
              onValueChange={(value) => setFilters({ ...filters, category: value })}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {filterOptions.categories
                  .filter((cat) => cat && cat.trim() !== "")
                  .map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Select
              value={filters.threatActor}
              onValueChange={(value) => setFilters({ ...filters, threatActor: value })}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Threat Actor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Threat Actors</SelectItem>
                {uniqueThreatActors
                  .filter((actor) => actor && actor.trim() !== "")
                  .map((actor) => (
                    <SelectItem key={actor} value={actor}>
                      {actor}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Select
              value={filters.claimType}
              onValueChange={(value: "all" | "manual" | "api") => setFilters({ ...filters, claimType: value })}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Claim Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="manual">Manual</SelectItem>
                <SelectItem value="api">API Fetched</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={filters.victimKey}
              onValueChange={(value) => setFilters({ ...filters, victimKey: value, victimValue: "all" })}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Victim Filter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">No Victim Filter</SelectItem>
                <SelectItem value="Region">Region</SelectItem>
                <SelectItem value="Industry">Industry</SelectItem>
                <SelectItem value="Organization">Organization</SelectItem>
                <SelectItem value="Site">Site</SelectItem>
                <SelectItem value="Country">Country</SelectItem>
              </SelectContent>
            </Select>
            {filters.victimKey !== "all" && (
              <Select
                value={filters.victimValue}
                onValueChange={(value) => setFilters({ ...filters, victimValue: value })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={`Select ${filters.victimKey}`} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All {getVictimKeyPlural(filters.victimKey)}</SelectItem>
                  {uniqueVictimValues
                    .filter((value: string) => value && value.trim() !== "")
                    .map((value: string) => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            )}
          </div>
          {activeFilters.length > 0 && (
            <ActiveFilters filters={activeFilters} onClearAll={handleClearAllFilters} />
          )}
        </CardContent>
      </Card>

      {/* Error Message */}
      {error && (
        <Card className="bg-destructive/10 border-destructive">
          <CardContent className="p-4">
            <p className="text-destructive text-sm">{error}</p>
          </CardContent>
        </Card>
      )}

      {/* Claims Feed */}
      {loading && claims.length === 0 ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary mr-2" />
          <span className="text-muted-foreground">Loading threat feed...</span>
        </div>
      ) : error && claims.length === 0 ? (
        <div className="bg-destructive/10 border border-destructive rounded-lg p-4">
          <p className="text-destructive text-sm">{error}</p>
        </div>
      ) : claims.length === 0 ? (
        <Card>
          <CardContent className="py-12">
            <p className="text-muted-foreground text-center">No claims found matching your filters.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* View Toggle */}
          <div className="flex justify-end">
            <Button
              onClick={() => setViewMode(viewMode === "card" ? "table" : "card")}
              variant="outline"
              size="sm"
            >
              {viewMode === "card" ? (
                <>
                  <Table className="w-4 h-4 mr-2" />
                  Table View
                </>
              ) : (
                <>
                  <LayoutGrid className="w-4 h-4 mr-2" />
                  Card View
                </>
              )}
            </Button>
          </div>

          {viewMode === "card" ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
              {claims.map((claim) => (
                <Card
                  key={claim.id}
                  className="hover:border-primary/50 transition-colors cursor-pointer"
                  onClick={() => setSelectedClaim(claim)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Badge className={getCategoryColor(claim.category)}>
                          {claim.category.toUpperCase()}
                        </Badge>
                        {claim.source && (
                          <Badge variant="outline" className="text-xs">
                            {claim.source.charAt(0).toUpperCase() + claim.source.slice(1)}
                          </Badge>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        Screenshot: {claim.imageUuids && claim.imageUuids.length > 0 ? (
                          <span className="text-green-500">Available ({claim.imageUuids.length})</span>
                        ) : (
                          <span className="text-muted-foreground">Not Available</span>
                        )}
                      </span>
                    </div>
                    <CardTitle className="text-base font-semibold mb-2 line-clamp-2">
                      {claim.title}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mb-2">By: {claim.threatActor}</p>
                    <p className="text-sm line-clamp-3 mb-3">{truncateText(claim.content, 120)}</p>
                    <div className="space-y-1 text-xs text-muted-foreground border-t border-border pt-3">
                      {(claim.victimRegion || claim.victimIndustry) && (
                        <div>
                          {[claim.victimRegion, claim.victimIndustry].filter(Boolean).join(" | ")}
                        </div>
                      )}
                      {claim.victimName && (
                        <div>
                          Victim: <span className="text-foreground">{claim.victimName}</span>
                        </div>
                      )}
                      <div className="text-muted-foreground">
                        {formatPublishedDateTable(claim.publishedDate)}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">Title</th>
                        <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">Category</th>
                        <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">Threat Actor</th>
                        <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">Victim</th>
                        <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">Published</th>
                        <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground tracking-wider">Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {claims.map((claim) => (
                        <tr
                          key={claim.id}
                          className="border-b border-border hover:bg-muted/50 transition-colors cursor-pointer"
                          onClick={() => setSelectedClaim(claim)}
                        >
                          <td className="py-3 px-4">
                            <div className="text-sm font-medium max-w-xs truncate" title={claim.title}>
                              {claim.title}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <Badge className={getCategoryColor(claim.category)}>
                              {claim.category.toUpperCase()}
                            </Badge>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-sm">{claim.threatActor}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-sm space-y-1">
                              <div className="max-w-xs truncate" title={claim.victimName || "N/A"}>
                                {claim.victimName || <span className="text-muted-foreground">N/A</span>}
                              </div>
                              {claim.victimDomain && (
                                <div className="text-xs text-muted-foreground max-w-xs truncate" title={claim.victimDomain}>
                                  {claim.victimDomain}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-xs text-muted-foreground">
                              {formatPublishedDateTable(claim.publishedDate)}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {claim.source && (
                              <Badge variant="outline" className="text-xs">
                                {claim.source.charAt(0).toUpperCase() + claim.source.slice(1)}
                              </Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Pagination */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Show</span>
              <Select
                value={itemsPerPage.toString()}
                onValueChange={(value) => setItemsPerPage(parseInt(value))}
              >
                <SelectTrigger className="w-20 h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="6">6</SelectItem>
                  <SelectItem value="12">12</SelectItem>
                  <SelectItem value="24">24</SelectItem>
                  <SelectItem value="48">48</SelectItem>
                </SelectContent>
              </Select>
              <span className="text-sm text-muted-foreground">claims per page</span>
            </div>
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalResults={total}
              itemsPerPage={itemsPerPage}
              onPageChange={setPage}
              loading={loading}
              itemLabel="Claims"
            />
          </div>
        </>
      )}

      {/* Claim Detail Modal */}
      {selectedClaim && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
          onClick={() => setSelectedClaim(null)}
        >
          <Card
            className="bg-card border-border w-full max-w-4xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex-1">
                <div className="mb-2">
                  <Badge className={getCategoryColor(selectedClaim.category)}>
                    {selectedClaim.category.toUpperCase()}
                  </Badge>
                </div>
                <CardTitle className="text-xl font-bold mb-2">
                  {selectedClaim.title}
                </CardTitle>
                <p className="text-sm text-muted-foreground">By: {selectedClaim.threatActor}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Published: {formatPublishedDate(selectedClaim.publishedDate)}
                </p>
                {selectedClaim.source && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Source: <span className="text-foreground">{selectedClaim.source.charAt(0).toUpperCase() + selectedClaim.source.slice(1)}</span>
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                onClick={() => setSelectedClaim(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-6">
              {selectedClaim.content && (
                <div>
                  <h3 className="text-sm font-medium mb-2">CLAIM CONTENT</h3>
                  <p className="text-sm whitespace-pre-wrap">{selectedClaim.content}</p>
                </div>
              )}

              <div>
                <h3 className="text-sm font-medium mb-2">VICTIM INFORMATION</h3>
                <div className="space-y-3 text-sm">
                  {selectedClaim.victimRegion && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">REGION</div>
                      <div>{selectedClaim.victimRegion}</div>
                    </div>
                  )}
                  {selectedClaim.victimIndustry && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">INDUSTRY</div>
                      <div>{selectedClaim.victimIndustry}</div>
                    </div>
                  )}
                  {selectedClaim.country && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">COUNTRY</div>
                      <div>{selectedClaim.country}</div>
                    </div>
                  )}
                  {selectedClaim.subregion && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">SUBREGION</div>
                      <div>{selectedClaim.subregion}</div>
                    </div>
                  )}
                  {selectedClaim.victimName && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">VICTIM NAME</div>
                      <div>{selectedClaim.victimName}</div>
                    </div>
                  )}
                  {selectedClaim.victimDomain && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">VICTIM DOMAIN</div>
                      <div>{selectedClaim.victimDomain}</div>
                    </div>
                  )}
                </div>
              </div>

              {selectedClaim.claimUrl && (
                <div>
                  <h3 className="text-sm font-medium mb-2">CLAIM URL</h3>
                  <a
                    href={selectedClaim.claimUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary hover:underline break-all"
                  >
                    {selectedClaim.claimUrl}
                  </a>
                </div>
              )}

              {selectedClaim.tags && selectedClaim.tags.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium mb-2">TAGS</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedClaim.tags.map((tag, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {selectedClaim.imageUuids && selectedClaim.imageUuids.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-medium">SCREENSHOT</h3>
                    {selectedClaimImages.length === 0 && !loadingImages && !imageLoadError && (
                      <Button
                        onClick={handleLoadScreenshots}
                        className="text-xs"
                        size="sm"
                      >
                        Load Screenshot
                    </Button>
                    )}
                  </div>

                  {loadingImages ? (
                    <div className="w-full h-96 flex items-center justify-center bg-muted rounded-lg">
                      <Loader2 className="w-8 h-8 animate-spin text-primary" />
                    </div>
                  ) : imageLoadError ? (
                    <div className="w-full h-48 flex flex-col items-center justify-center bg-muted rounded-lg space-y-2">
                      <p className="text-sm text-destructive">{imageLoadError}</p>
                      {selectedClaimImages.length > 0 && (
                        <p className="text-xs text-muted-foreground">Partial images loaded below</p>
                      )}
                    </div>
                  ) : selectedClaimImages.length > 0 ? (
                    <div className="space-y-4">
                      {selectedClaimImages.map((imageData, index) => (
                        <div
                          key={index}
                          className="w-full h-96 relative rounded-lg overflow-hidden bg-muted cursor-zoom-in"
                          onClick={() => {
                            setZoomedImage(imageData)
                            setZoomLevel(1)
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={imageData}
                            alt={`${selectedClaim.title} - Screenshot ${index + 1}`}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="w-full h-48 flex items-center justify-center bg-muted rounded-lg">
                      <p className="text-sm text-muted-foreground">Click &quot;Load Screenshot&quot; to view images</p>
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2 pt-4 border-t border-border">
                <Button
                  variant="outline"
                  onClick={() => {
                    // Edit functionality - can be implemented when API is ready
                    alert("Edit functionality coming soon")
                  }}
                  disabled={!selectedClaim.isManual || saving}
                >
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Claim
                </Button>
                <Button
                  variant="outline"
                  className="border-destructive text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => {
                    setClaimToDelete(selectedClaim)
                    setShowDeleteConfirm(true)
                  }}
                  disabled={!selectedClaim.isManual || saving}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Claim
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (selectedClaim) {
                      handleAIReport(selectedClaim)
                    }
                  }}
                  disabled={generatingReport}
                >
                  {generatingReport ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      AI Report
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Image Zoom Modal */}
      {zoomedImage && (
        <div
          className="fixed inset-0 bg-black/90 flex items-center justify-center z-[60]"
          onClick={() => {
            setZoomedImage(null)
            setZoomLevel(1)
          }}
        >
          <div
            className="relative w-full h-full flex items-center justify-center p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setZoomLevel(Math.max(0.5, zoomLevel - 0.25))}
                disabled={zoomLevel <= 0.5}
              >
                -
              </Button>
              <span className="text-white text-sm px-2">{Math.round(zoomLevel * 100)}%</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setZoomLevel(Math.min(3, zoomLevel + 0.25))}
                disabled={zoomLevel >= 3}
              >
                +
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setZoomedImage(null)
                  setZoomLevel(1)
                }}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div
              className="relative max-w-full max-h-full overflow-auto"
              style={{ transform: `scale(${zoomLevel})`, transformOrigin: "center" }}
              onWheel={(e) => {
                e.preventDefault()
                const delta = e.deltaY > 0 ? -0.1 : 0.1
                setZoomLevel((prev) => Math.max(0.5, Math.min(3, prev + delta)))
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={zoomedImage}
                alt="Zoomed screenshot"
                className="max-w-none"
                style={{ maxHeight: "90vh" }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && claimToDelete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Delete Claim</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Are you sure you want to delete the claim &quot;{claimToDelete.title}&quot;? This action cannot be undone.
              </p>
              <div className="flex gap-2 pt-4">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setShowDeleteConfirm(false)
                    setClaimToDelete(null)
                  }}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                  onClick={async () => {
                    if (!claimToDelete) return
                    setSaving(true)
                    try {
                      const response = await fetchWithAuth(`/api/threat/claim/${claimToDelete.id}`, {
                        method: "DELETE",
                      })
                      if (response.ok) {
                        setShowDeleteConfirm(false)
                        setClaimToDelete(null)
                        setSelectedClaim(null)
                        // Refresh claims list
                        fetchThreatFeed(page)
                      } else {
                        const errorData = await response.json()
                        alert(errorData.error || "Failed to delete claim")
                      }
                    } catch (err: any) {
                      alert(err.message || "Failed to delete claim")
                    } finally {
                      setSaving(false)
                    }
                  }}
                  disabled={saving}
                >
                  {saving ? "Deleting..." : "Delete"}
                </Button>
              </div>
        </CardContent>
      </Card>
        </div>
      )}

      {/* AI Report Modal */}
      {showAIReport && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[70]"
          onClick={() => {
            setShowAIReport(false)
            setAiReportData(null)
            setReportError(null)
          }}
        >
          <Card
            className="bg-card border-border w-full max-w-5xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-center justify-between border-b border-border">
              <div className="flex-1">
                <div className="flex flex-col items-center mb-4">
                  <h2 className="text-xl font-bold tracking-wider">THREAT INTELLIGENCE REPORT</h2>
                  {aiReportData && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Generated: {formatPublishedDate(aiReportData.generatedAt)}
                    </p>
                  )}
                </div>
              </div>
              <Button
                variant="ghost"
                onClick={() => {
                  setShowAIReport(false)
                  setAiReportData(null)
                  setReportError(null)
                }}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-6 p-6">
              {generatingReport ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
                  <p className="text-muted-foreground">Generating AI Report...</p>
                  <p className="text-xs text-muted-foreground mt-2">This may take a few moments</p>
                </div>
              ) : reportError ? (
                <div className="bg-destructive/10 border border-destructive rounded-lg p-4">
                  <p className="text-destructive text-sm">{reportError}</p>
                  <Button
                    variant="outline"
                    className="mt-4 border-destructive text-destructive hover:bg-destructive/10"
                    onClick={() => {
                      setReportError(null)
                      if (selectedClaim) {
                        handleAIReport(selectedClaim)
                      }
                    }}
                  >
                    Try Again
                  </Button>
                </div>
              ) : aiReportData ? (
                <>
                  {/* Claim Overview Section */}
                  <div>
                    <h3 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                      <span>📋</span> CLAIM OVERVIEW
                    </h3>
                    <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Title:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.title}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Category:</span>
                        <Badge className={getCategoryColor(aiReportData.claim.category)}>
                          {aiReportData.claim.category.toUpperCase()}
                        </Badge>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Threat Actor:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.threatActor}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Published:</span>
                        <p className="text-sm mt-1">{formatPublishedDate(aiReportData.claim.publishedDate)}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Source:</span>
                        <p className="text-sm mt-1">
                          {aiReportData.claim.source ? aiReportData.claim.source.charAt(0).toUpperCase() + aiReportData.claim.source.slice(1) : "N/A"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Victim Information Section */}
                  <div>
                    <h3 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                      <span>🎯</span> VICTIM INFORMATION
                    </h3>
                    <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Victim Name:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.victimName || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Victim Domain:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.victimDomain || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Industry:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.victimIndustry || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Region:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.victimRegion || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Country:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.country || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      {aiReportData.claim.subregion && (
                        <div>
                          <span className="text-xs font-semibold text-muted-foreground tracking-wider">Subregion:</span>
                          <p className="text-sm mt-1">{aiReportData.claim.subregion}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Claim Content Section */}
                  <div>
                    <h3 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                      <span>📄</span> CLAIM CONTENT
                    </h3>
                    <div className="bg-muted/50 rounded-lg p-4">
                      <p className="text-sm whitespace-pre-wrap">{aiReportData.claim.content}</p>
                    </div>
                  </div>

                  {/* Divider */}
                  <div className="border-t border-border my-6"></div>

                  {/* AI-Powered Analysis Section */}
                  <div>
                    <h3 className="text-lg font-bold tracking-wider mb-4 flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-primary" />
                      AI-POWERED ANALYSIS
                    </h3>

                    {(() => {
                      const parsed = parseAIReport(aiReportData.report)
                      
                      return (
                        <div className="space-y-6">
                          {/* 1. Executive Summary */}
                          {parsed.executiveSummary ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>📊</span> EXECUTIVE SUMMARY
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.executiveSummary) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 2. Claim Details */}
                          {parsed.claimDetails ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>📋</span> CLAIM DETAILS
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.claimDetails) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 3. Victim Information */}
                          {parsed.victimInformation ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>🎯</span> VICTIM INFORMATION
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.victimInformation) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 4. Attack Type and Technical Highlights */}
                          {parsed.attackTypeAndTechnicalHighlights ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>⚙️</span> ATTACK TYPE AND TECHNICAL HIGHLIGHTS
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.attackTypeAndTechnicalHighlights) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 5. Assessment */}
                          {parsed.assessment ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>🔍</span> ASSESSMENT
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.assessment) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 6. Visibility */}
                          {parsed.visibility ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>👁️</span> VISIBILITY
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.visibility) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 7. Notes and Limitations */}
                          {parsed.notesAndLimitations ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>📝</span> NOTES AND LIMITATIONS
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.notesAndLimitations) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* Fallback: If parsing fails, show raw report */}
                          {!parsed.executiveSummary && !parsed.claimDetails && !parsed.victimInformation && !parsed.attackTypeAndTechnicalHighlights && !parsed.assessment && !parsed.visibility && !parsed.notesAndLimitations && (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3">AI ANALYSIS</h4>
                              <div className="bg-muted/50 rounded-lg p-4">
                                <p className="text-sm whitespace-pre-wrap leading-relaxed">{aiReportData.report}</p>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })()}
                  </div>
                </>
              ) : null}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
