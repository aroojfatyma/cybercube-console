"use client"

import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
  RefreshCw,
  Eye,
} from "lucide-react"
import CVEPanel from "@/components/cves/cve-panel"
import { ActiveFilters } from "@/components/ui/active-filters"
import { Pagination } from "@/components/ui/pagination-simple"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { fetchWithAuth } from "@/lib/utils"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface CVE {
  cve_id: string
  primary_vendor: string | null
  primary_product: string | null
  primary_inferred: boolean
  description: string
  cvss_score: number | null
  cvss_version: string | null
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | "UNKNOWN" | null
  published_at: string
  last_modified_at: string
  cwe_ids: string[]
  references: string[]
  Template?: boolean
  "Template Source"?: string | null
  "Template Name"?: string | null
  "Template File"?: string | null
}

interface CVEListResponse {
  page: number
  page_size: number
  total: number
  items: CVE[]
  error?: string
}

const getSeverityColor = (severity: string | null): string => {
  if (!severity) return "bg-muted text-muted-foreground"
  
  const upperSeverity = severity.toUpperCase()
  switch (upperSeverity) {
    case "LOW":
      return "bg-green-600 text-white"
    case "MEDIUM":
      return "bg-yellow-600 text-white"
    case "HIGH":
      return "bg-orange-600 text-white"
    case "CRITICAL":
      return "bg-red-600 text-white"
    case "UNKNOWN":
      return "bg-muted text-muted-foreground"
    default:
      return "bg-muted text-muted-foreground"
  }
}

const formatDate = (dateString: string): string => {
  if (!dateString) return "N/A"
  try {
    const date = new Date(dateString)
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  } catch {
    return dateString
  }
}

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value)

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedValue(value)
    }, delayMs)

    return () => window.clearTimeout(timeoutId)
  }, [value, delayMs])

  return debouncedValue
}

export default function CVEIntelligencePage() {
  const { isInternalUser } = useCurrentUserProfile()
  const [cves, setCves] = useState<CVE[]>([])
  const [totalResults, setTotalResults] = useState<number>(0)
  const [totalPages, setTotalPages] = useState<number>(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedCVE, setSelectedCVE] = useState<CVE | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 15

  const [filters, setFilters] = useState({
    severity: "all",
    year: "all",
    vendor: "",
    product: "",
    cpe: "",
    keyword: "",
    startDate: "",
    endDate: "",
  })
  const debouncedFilters = useDebouncedValue(filters, 350)

  const requestSequenceRef = useRef(0)

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear()
    return Array.from({ length: currentYear - 1999 + 1 }, (_, index) => String(currentYear - index))
  }, [])

  const updateFilters = (patch: Partial<typeof filters>) => {
    setCurrentPage(1)
    setFilters((current) => ({ ...current, ...patch }))
  }

  // Fetch CVEs
  const fetchCVEs = useCallback(async () => {
    const requestId = requestSequenceRef.current + 1
    requestSequenceRef.current = requestId

    setLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        page_size: itemsPerPage.toString(),
      })

      if (debouncedFilters.severity !== "all") {
        params.append("severity", debouncedFilters.severity)
      }
      if (debouncedFilters.vendor.trim()) {
        params.append("vendor", debouncedFilters.vendor.trim())
      }
      if (debouncedFilters.product.trim()) {
        params.append("product", debouncedFilters.product.trim())
      }
      if (debouncedFilters.cpe.trim()) {
        params.append("cpe", debouncedFilters.cpe.trim())
      }
      if (debouncedFilters.keyword.trim()) {
        params.append("q", debouncedFilters.keyword.trim())
      }
      if (debouncedFilters.startDate) {
        params.append("startDate", debouncedFilters.startDate)
      }
      if (debouncedFilters.endDate) {
        params.append("endDate", debouncedFilters.endDate)
      }
      if (debouncedFilters.year !== "all" && debouncedFilters.year !== "select-date" && !debouncedFilters.startDate && !debouncedFilters.endDate) {
        params.append("year", debouncedFilters.year)
      }

      const response = await fetchWithAuth(`/api/cves/list/?${params.toString()}`)
      
      if (!response.ok) {
        throw new Error(`Failed to fetch CVEs: ${response.status}`)
      }

      const data = (await response.json()) as CVEListResponse
      if (requestId !== requestSequenceRef.current) return
      
      if (data.error) {
        setError(data.error)
        setCves([])
        setTotalResults(0)
        setTotalPages(0)
        setLoading(false)
        return
      }

      setCves(data.items || [])
      setTotalResults(data.total || 0)
      setTotalPages(Math.ceil((data.total || 0) / (data.page_size || itemsPerPage)))
    } catch (err: unknown) {
      if (requestId !== requestSequenceRef.current) return
      setError(err instanceof Error ? err.message : "Failed to fetch CVEs")
      setCves([])
      setTotalResults(0)
      setTotalPages(0)
    } finally {
      if (requestId === requestSequenceRef.current) {
        setLoading(false)
      }
    }
  }, [currentPage, debouncedFilters, itemsPerPage])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void fetchCVEs()
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [fetchCVEs])

  // Build active filters
  const activeFilters = []
  if (filters.severity !== "all") {
    activeFilters.push({
      key: "severity",
      label: "Severity",
      value: filters.severity,
      onRemove: () => updateFilters({ severity: "all" }),
    })
  }
  if (filters.year !== "all" && filters.year !== "select-date") {
    activeFilters.push({
      key: "year",
      label: "Year",
      value: filters.year,
      onRemove: () => updateFilters({ year: "all", startDate: "", endDate: "" }),
    })
  }
  if (filters.startDate || filters.endDate) {
    activeFilters.push({
      key: "dateRange",
      label: "Date Range",
      value: filters.startDate && filters.endDate 
        ? `${formatDate(filters.startDate)} - ${formatDate(filters.endDate)}`
        : filters.startDate 
        ? `From ${formatDate(filters.startDate)}`
        : `Until ${formatDate(filters.endDate)}`,
      onRemove: () => updateFilters({ year: "all", startDate: "", endDate: "" }),
    })
  }
  if (filters.vendor.trim()) {
    activeFilters.push({
      key: "vendor",
      label: "Vendor",
      value: filters.vendor,
      onRemove: () => updateFilters({ vendor: "" }),
    })
  }
  if (filters.product.trim()) {
    activeFilters.push({
      key: "product",
      label: "Product",
      value: filters.product,
      onRemove: () => updateFilters({ product: "" }),
    })
  }
  if (filters.cpe.trim()) {
    activeFilters.push({
      key: "cpe",
      label: "CPE",
      value: filters.cpe,
      onRemove: () => updateFilters({ cpe: "" }),
    })
  }
  if (filters.keyword.trim()) {
    activeFilters.push({
      key: "keyword",
      label: "Search",
      value: filters.keyword,
      onRemove: () => updateFilters({ keyword: "" }),
    })
  }

  const handleClearAllFilters = () => {
    updateFilters({
      severity: "all",
      year: "all",
      vendor: "",
      product: "",
      cpe: "",
      keyword: "",
      startDate: "",
      endDate: "",
    })
  }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="CVE Intelligence"
        description="Prioritized vulnerabilities with exploitability scoring."
      />

      {/* Search and Filters - full column width */}
      <Card className="border-border">
        <CardContent className="p-4 space-y-4">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Search by CVE ID, vendor, product, or description..."
              value={filters.keyword}
              onChange={(e) => updateFilters({ keyword: e.target.value })}
              className="pl-10 w-full"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 w-full">
            <Select
              value={filters.severity}
              onValueChange={(value) => updateFilters({ severity: value })}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Severity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Severities</SelectItem>
                <SelectItem value="CRITICAL">Critical</SelectItem>
                <SelectItem value="HIGH">High</SelectItem>
                <SelectItem value="MEDIUM">Medium</SelectItem>
                <SelectItem value="LOW">Low</SelectItem>
                <SelectItem value="UNKNOWN">Unknown</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={filters.year}
              onValueChange={(value) => {
                if (value === "select-date") {
                  updateFilters({ year: "select-date", startDate: "", endDate: "" })
                } else {
                  updateFilters({ year: value, startDate: "", endDate: "" })
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Year" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Years</SelectItem>
                <SelectItem value="select-date">Select Date</SelectItem>
                {yearOptions.map((year) => (
                  <SelectItem key={year} value={year}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Input
              placeholder="Vendor"
              value={filters.vendor}
              onChange={(e) => updateFilters({ vendor: e.target.value })}
              className="w-full"
            />

            <Input
              placeholder="Product"
              value={filters.product}
              onChange={(e) => updateFilters({ product: e.target.value })}
              className="w-full"
            />

            <Input
              placeholder="CPE"
              value={filters.cpe}
              onChange={(e) => updateFilters({ cpe: e.target.value })}
              className="w-full"
            />
          </div>

          {/* Date Range Filter */}
          {filters.year === "select-date" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-border w-full">
              <div>
                <label className="text-xs text-muted-foreground tracking-wider mb-2 block">Start Date</label>
                <Input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => updateFilters({ startDate: e.target.value })}
                  className="w-full"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground tracking-wider mb-2 block">End Date</label>
                <Input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => updateFilters({ endDate: e.target.value })}
                  className="w-full"
                />
              </div>
            </div>
          )}
          {activeFilters.length > 0 && (
            <ActiveFilters filters={activeFilters} onClearAll={handleClearAllFilters} />
          )}
        </CardContent>
      </Card>

      {/* CVE Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">CVE Database</CardTitle>
          <Button
            onClick={() => {
              if (currentPage === 1) {
                fetchCVEs()
              } else {
                setCurrentPage(1)
              }
            }}
            disabled={loading}
            variant="outline"
            size="sm"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 mr-2" />
            )}
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {loading && cves.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-primary mr-2" />
              <span className="text-muted-foreground">Loading CVEs...</span>
            </div>
          ) : error && cves.length === 0 ? (
            <div className="bg-destructive/10 border border-destructive rounded-lg p-4">
              <p className="text-destructive text-sm">{error}</p>
            </div>
          ) : cves.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No CVEs found matching your filters.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>
                        CVE ID
                      </TableHead>
                      <TableHead>
                        Product
                      </TableHead>
                      <TableHead>
                        Vendor
                      </TableHead>
                      <TableHead>
                        Severity
                      </TableHead>
                      <TableHead>
                        Score
                      </TableHead>
                      <TableHead>
                        CWE
                      </TableHead>
                      <TableHead>
                        References
                      </TableHead>
                      {isInternalUser && (
                        <TableHead>
                          Template
                        </TableHead>
                      )}
                      <TableHead>
                        Published
                      </TableHead>
                      <TableHead>
                        Last Modified
                      </TableHead>
                      <TableHead className="text-center">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cves.map((cve) => (
                      <TableRow
                        key={cve.cve_id}
                        className="hover:bg-muted/50"
                      >
                        <TableCell>
                          <span className="text-sm font-semibold text-primary font-mono">
                            {cve.cve_id}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">
                            {cve.primary_product || "N/A"}
                            {cve.primary_inferred && cve.primary_product && (
                              <span className="ml-1 text-xs text-muted-foreground">(inferred)</span>
                            )}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">
                            {cve.primary_vendor || "N/A"}
                            {cve.primary_inferred && cve.primary_vendor && (
                              <span className="ml-1 text-xs text-muted-foreground">(inferred)</span>
                            )}
                          </span>
                        </TableCell>
                        <TableCell>
                          {cve.severity ? (
                            <Badge className={getSeverityColor(cve.severity)}>
                              {cve.severity}
                            </Badge>
                          ) : (
                            <span className="text-sm text-muted-foreground">N/A</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="text-sm font-mono">
                            {cve.cvss_score !== null && typeof cve.cvss_score === 'number' ? cve.cvss_score.toFixed(1) : "N/A"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {Array.isArray(cve.cwe_ids) && cve.cwe_ids.length > 0 ? cve.cwe_ids.slice(0, 2).join(", ") : "N/A"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {Array.isArray(cve.references) ? cve.references.length : 0}
                          </span>
                        </TableCell>
                        {isInternalUser && (
                          <TableCell>
                            <Badge variant={cve.Template ? "default" : "outline"}>
                              {cve.Template ? "Yes" : "No"}
                            </Badge>
                          </TableCell>
                        )}
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {formatDate(cve.published_at)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {formatDate(cve.last_modified_at)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-center">
                            <Button
                              onClick={() => setSelectedCVE(cve)}
                              variant="ghost"
                              size="sm"
                              className="text-muted-foreground hover:text-foreground"
                              title="View Details"
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              <div className="mt-4">
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalResults={totalResults}
                  itemsPerPage={itemsPerPage}
                  onPageChange={setCurrentPage}
                  loading={loading}
                  itemLabel="CVEs"
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* CVE Detail Panel */}
      {selectedCVE && (
        <CVEPanel cve={selectedCVE} onClose={() => setSelectedCVE(null)} showTemplateDetails={isInternalUser} />
      )}
    </div>
  )
}
