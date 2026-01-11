"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Search,
  Loader2,
} from "lucide-react"
import IOCPanel from "@/components/ioc/ioc-panel"
import { ActiveFilters } from "@/components/ui/active-filters"
import { Pagination } from "@/components/ui/pagination-simple"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { fetchWithAuth } from "@/lib/utils"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface IOC {
  uuid: string
  indicator: string
  type: string
  threatType: string
  threatActors: string[]
  malwareFamily: string
  ttps: string[]
  confidence: string
  tags: string[]
  victims: any
  createdAt: number
}

const getConfidenceColor = (confidence: string): string => {
  switch (confidence?.toLowerCase()) {
    case "high":
      return "bg-red-500 text-white"
    case "elevated":
      return "bg-[#6e6ad5] text-white"
    case "moderate":
      return "bg-yellow-500 text-black"
    case "limited":
      return "bg-neutral-400 text-white"
    default:
      return "bg-muted text-muted-foreground"
  }
}

const getThreatTypeColor = (threatType: string): string => {
  const type = threatType?.toLowerCase() || ""
  if (type.includes("malware")) return "bg-red-500 text-white"
  if (type.includes("phishing")) return "bg-yellow-500 text-black"
  if (type.includes("ransomware")) return "bg-purple-500 text-white"
  if (type.includes("apt")) return "bg-orange-500 text-white"
  return "bg-muted text-muted-foreground"
}

const formatDate = (timestamp: number): string => {
  if (!timestamp) return "Unknown"
  const date = new Date(timestamp * 1000) // Convert UNIX timestamp
  // Use UTC date components directly to avoid any timezone conversion
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  const year = date.getUTCFullYear()
  const month = months[date.getUTCMonth()]
  const day = date.getUTCDate()
  return `${month} ${day}, ${year}`
}

const isStale = (timestamp: number): boolean => {
  if (!timestamp) return true
  const date = new Date(timestamp * 1000)
  const daysSinceCreation = (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24)
  return daysSinceCreation > 30 // Consider stale if older than 30 days
}

export default function IOCsPage() {
  const [iocs, setIocs] = useState<IOC[]>([]) // Current page items
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [selectedIOC, setSelectedIOC] = useState<IOC | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filters, setFilters] = useState({
    type: "all",
    threatType: "all",
    confidence: "all",
    keyword: "",
  })
  const [filterOptions, setFilterOptions] = useState({
    types: [] as string[],
    threatTypes: [] as string[],
    confidences: [] as string[],
    tags: [] as string[],
    ttps: [] as string[],
  })
  const fetchingRef = useRef(false) // Single-flight guard

  // Fetch IOCs from database with server-side filtering and pagination
  const fetchIOCs = useCallback(async (pageNum: number = 1) => {
    // Single-flight guard
    if (fetchingRef.current) {
      return
    }
    fetchingRef.current = true

    setLoading(true)
    setError(null)

    try {
      // Build query parameters
      const params = new URLSearchParams({
        page: pageNum.toString(),
        limit: "15",
      })

      // Add filters
      if (filters.type !== "all") {
        params.append("type", filters.type)
      }
      if (filters.threatType !== "all") {
        params.append("threatType", filters.threatType)
      }
      if (filters.confidence !== "all") {
        params.append("confidence", filters.confidence)
      }
      if (filters.keyword) {
        params.append("keyword", filters.keyword)
      }

      // Include filter options on first load
      if (filterOptions.types.length === 0) {
        params.append("includeFilterOptions", "true")
      }

      const response = await fetchWithAuth(`/api/ioc/list?${params.toString()}`)
      
      if (!response.ok) {
        let errorMessage = `Failed to fetch IOCs: ${response.status} ${response.statusText}`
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
      
      if (data.error) {
        setError(data.error)
        setLoading(false)
        fetchingRef.current = false
        return
      }

      // Update filter options if provided
      if (data.filterOptions) {
        setFilterOptions({
          types: data.filterOptions.types || [],
          threatTypes: data.filterOptions.threatTypes || [],
          confidences: data.filterOptions.confidences || [],
          tags: data.filterOptions.tags || [],
          ttps: data.filterOptions.ttps || [],
        })
      }

      setIocs(data.items || [])
      setPage(data.page || 1)
      setTotalPages(data.totalPages || 1)
      setTotal(data.total || 0)
    } catch (err: any) {
      setError(err.message || "Failed to fetch IOCs")
    } finally {
      setLoading(false)
      fetchingRef.current = false
    }
  }, [filters.type, filters.threatType, filters.confidence, filters.keyword, filterOptions.types.length])

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1)
  }, [filters.type, filters.threatType, filters.confidence, filters.keyword])

  // Fetch when page or filters change
  useEffect(() => {
    fetchIOCs(page)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filters])

  // Use filter options from API (complete lists, not just current page)
  const uniqueTypes = filterOptions.types
  const uniqueThreatTypes = filterOptions.threatTypes
  const uniqueConfidences = filterOptions.confidences

  // Build active filters for display
  const activeFilters = []
  if (filters.type !== "all") {
    activeFilters.push({
      key: "type",
      label: "Type",
      value: filters.type,
      onRemove: () => setFilters({ ...filters, type: "all" }),
    })
  }
  if (filters.threatType !== "all") {
    activeFilters.push({
      key: "threatType",
      label: "Threat Type",
      value: filters.threatType,
      onRemove: () => setFilters({ ...filters, threatType: "all" }),
    })
  }
  if (filters.confidence !== "all") {
    activeFilters.push({
      key: "confidence",
      label: "Confidence",
      value: filters.confidence,
      onRemove: () => setFilters({ ...filters, confidence: "all" }),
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

  const handleClearAllFilters = () => {
    setFilters({
      type: "all",
      threatType: "all",
      confidence: "all",
      keyword: "",
    })
  }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Indicators of Compromise"
        description="Curated indicators with context, confidence, and attribution."
      />

      {/* Search */}
      <Card>
        <CardContent className="pt-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search IOCs by indicator, tag, actor, or malware..."
              value={filters.keyword}
              onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Active Filters */}
      {activeFilters.length > 0 && (
        <ActiveFilters filters={activeFilters} onClearAll={handleClearAllFilters} />
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Select value={filters.type} onValueChange={(value) => setFilters({ ...filters, type: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {uniqueTypes.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filters.threatType} onValueChange={(value) => setFilters({ ...filters, threatType: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Threat Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Threat Types</SelectItem>
                {uniqueThreatTypes.map((threatType) => (
                  <SelectItem key={threatType} value={threatType}>
                    {threatType}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filters.confidence} onValueChange={(value) => setFilters({ ...filters, confidence: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Confidence" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Confidence Levels</SelectItem>
                {uniqueConfidences.map((confidence) => (
                  <SelectItem key={confidence} value={confidence}>
                    {confidence}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* IOC Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">IOC Database</CardTitle>
        </CardHeader>
        <CardContent>
          {loading && iocs.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-primary mr-2" />
              <span className="text-muted-foreground">Loading IOCs...</span>
            </div>
          ) : error && iocs.length === 0 ? (
            <div className="bg-destructive/10 border border-destructive rounded-lg p-4">
              <p className="text-destructive text-sm">{error}</p>
            </div>
          ) : iocs.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No IOCs found matching your filters.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Indicator</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Threat Type</TableHead>
                      <TableHead>Threat Actors</TableHead>
                      <TableHead>Malware Family</TableHead>
                      <TableHead>TTPs</TableHead>
                      <TableHead>Confidence</TableHead>
                      <TableHead>Tags</TableHead>
                      <TableHead>Created At</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {iocs.map((ioc) => {
                      const stale = isStale(ioc.createdAt)
                      return (
                        <TableRow
                          key={ioc.uuid}
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => setSelectedIOC(ioc)}
                        >
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm">{ioc.indicator}</span>
                              {stale && (
                                <Badge className="bg-yellow-500/20 text-yellow-600 border border-yellow-500/50 text-xs">
                                  Stale
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{ioc.type || "N/A"}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge className={getThreatTypeColor(ioc.threatType)}>
                              {ioc.threatType || "N/A"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {(ioc.threatActors || []).slice(0, 2).map((actor, idx) => (
                                <Badge key={idx} className="bg-primary text-primary-foreground text-xs">
                                  {actor}
                                </Badge>
                              ))}
                              {(ioc.threatActors || []).length > 2 && (
                                <Badge variant="outline" className="text-xs">
                                  +{(ioc.threatActors || []).length - 2}
                                </Badge>
                              )}
                              {(!ioc.threatActors || ioc.threatActors.length === 0) && (
                                <span className="text-muted-foreground text-xs">N/A</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="text-sm">{ioc.malwareFamily || "N/A"}</span>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {(ioc.ttps || []).slice(0, 2).map((ttp, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs">
                                  {ttp}
                                </Badge>
                              ))}
                              {(ioc.ttps || []).length > 2 && (
                                <Badge variant="outline" className="text-xs">
                                  +{(ioc.ttps || []).length - 2}
                                </Badge>
                              )}
                              {(!ioc.ttps || ioc.ttps.length === 0) && (
                                <span className="text-muted-foreground text-xs">N/A</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge className={getConfidenceColor(ioc.confidence)}>
                              {ioc.confidence || "N/A"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {(ioc.tags || []).slice(0, 2).map((tag, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs">
                                  {tag}
                                </Badge>
                              ))}
                              {(ioc.tags || []).length > 2 && (
                                <Badge variant="outline" className="text-xs">
                                  +{(ioc.tags || []).length - 2}
                                </Badge>
                              )}
                              {(!ioc.tags || ioc.tags.length === 0) && (
                                <span className="text-muted-foreground text-xs">N/A</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="text-muted-foreground text-xs">{formatDate(ioc.createdAt)}</span>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              <div className="mt-4">
                <Pagination
                  currentPage={page}
                  totalPages={totalPages}
                  totalResults={total}
                  itemsPerPage={15}
                  onPageChange={setPage}
                  loading={loading}
                  itemLabel="IOCs"
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* IOC Detail Panel */}
      {selectedIOC && (
        <IOCPanel ioc={selectedIOC} onClose={() => setSelectedIOC(null)} />
      )}
    </div>
  )
}
