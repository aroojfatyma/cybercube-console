"use client"

import { useState, useEffect, useCallback, useRef } from "react"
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
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Eye,
} from "lucide-react"
import CVEPanel from "@/components/cves/cve-panel"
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

interface CVE {
  cveId: string
  description: string
  cvssScore: number | null
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | null
  vendor: string | null
  product: string | null
  publishedDate: string
  lastModified: string
  references: string[]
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

export default function CVEIntelligencePage() {
  const [cves, setCves] = useState<CVE[]>([])
  const [totalResults, setTotalResults] = useState<number>(0)
  const [totalPages, setTotalPages] = useState<number>(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedCVE, setSelectedCVE] = useState<CVE | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [sort, setSort] = useState<{ field: string; direction: "asc" | "desc" }>({
    field: "publishedDate",
    direction: "desc",
  })
  const itemsPerPage = 15

  const [filters, setFilters] = useState({
    severity: "all",
    year: "all",
    vendor: "all",
    product: "all",
    keyword: "",
    startDate: "",
    endDate: "",
  })

  const [filterOptions, setFilterOptions] = useState<{
    vendors: string[]
    products: string[]
    years: string[]
  }>({
    vendors: [],
    products: [],
    years: [],
  })

  const fetchingRef = useRef(false)

  // Fetch filter options
  const fetchFilterOptions = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        page: "1",
        limit: "1",
        includeFilterOptions: "true",
      })
      const response = await fetchWithAuth(`/api/cves/list?${params.toString()}`)
      if (response.ok) {
        const data = await response.json()
        if (data.filterOptions) {
          setFilterOptions(data.filterOptions)
        }
      }
    } catch (err) {
      console.error("Failed to fetch filter options:", err)
    }
  }, [])

  // Fetch CVEs
  const fetchCVEs = useCallback(async () => {
    if (fetchingRef.current) return
    fetchingRef.current = true

    setLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
        sortField: sort.field,
        sortDirection: sort.direction,
      })

      if (filters.severity !== "all") {
        params.append("severity", filters.severity)
      }
      if (filters.vendor !== "all") {
        params.append("vendor", filters.vendor)
      }
      if (filters.product !== "all") {
        params.append("product", filters.product)
      }
      if (filters.keyword) {
        params.append("keyword", filters.keyword)
      }
      if (filters.startDate) {
        params.append("startDate", filters.startDate)
      }
      if (filters.endDate) {
        params.append("endDate", filters.endDate)
      }
      if (filters.year !== "all" && filters.year !== "select-date" && !filters.startDate && !filters.endDate) {
        params.append("year", filters.year)
      }

      if (filterOptions.vendors.length === 0) {
        params.append("includeFilterOptions", "true")
      }

      const response = await fetchWithAuth(`/api/cves/list?${params.toString()}`)
      
      if (!response.ok) {
        throw new Error(`Failed to fetch CVEs: ${response.status}`)
      }

      const data = await response.json()
      
      if (data.error) {
        setError(data.error)
        setCves([])
        setTotalResults(0)
        setTotalPages(0)
        setLoading(false)
        fetchingRef.current = false
        return
      }

      if (data.filterOptions) {
        setFilterOptions(data.filterOptions)
      }

      setCves(data.items || [])
      setTotalResults(data.totalResults || 0)
      setTotalPages(data.totalPages || 0)
    } catch (err: any) {
      setError(err.message || "Failed to fetch CVEs")
      setCves([])
      setTotalResults(0)
      setTotalPages(0)
    } finally {
      setLoading(false)
      fetchingRef.current = false
    }
  }, [currentPage, filters, sort, itemsPerPage, filterOptions.vendors.length])

  useEffect(() => {
    fetchFilterOptions()
  }, [fetchFilterOptions])

  useEffect(() => {
    fetchCVEs()
  }, [fetchCVEs])

  useEffect(() => {
    if (currentPage !== 1) {
      setCurrentPage(1)
    }
  }, [filters.severity, filters.year, filters.vendor, filters.product, filters.keyword, filters.startDate, filters.endDate, sort.field, sort.direction])

  const uniqueVendors = filterOptions.vendors
  const uniqueProducts = filterOptions.products
  const uniqueYears = filterOptions.years

  const handleSort = (field: string) => {
    setSort((prev) => ({
      field,
      direction: prev.field === field && prev.direction === "asc" ? "desc" : "asc",
    }))
  }

  const getSortIcon = (field: string) => {
    if (sort.field !== field) {
      return <ArrowUpDown className="w-3 h-3 ml-1 text-muted-foreground" />
    }
    return sort.direction === "asc" ? (
      <ArrowUp className="w-3 h-3 ml-1" />
    ) : (
      <ArrowDown className="w-3 h-3 ml-1" />
    )
  }

  // Build active filters
  const activeFilters = []
  if (filters.severity !== "all") {
    activeFilters.push({
      key: "severity",
      label: "Severity",
      value: filters.severity,
      onRemove: () => setFilters({ ...filters, severity: "all" }),
    })
  }
  if (filters.year !== "all" && filters.year !== "select-date") {
    activeFilters.push({
      key: "year",
      label: "Year",
      value: filters.year,
      onRemove: () => setFilters({ ...filters, year: "all", startDate: "", endDate: "" }),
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
      onRemove: () => setFilters({ ...filters, year: "all", startDate: "", endDate: "" }),
    })
  }
  if (filters.vendor !== "all") {
    activeFilters.push({
      key: "vendor",
      label: "Vendor",
      value: filters.vendor,
      onRemove: () => setFilters({ ...filters, vendor: "all" }),
    })
  }
  if (filters.product !== "all") {
    activeFilters.push({
      key: "product",
      label: "Product",
      value: filters.product,
      onRemove: () => setFilters({ ...filters, product: "all" }),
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
      severity: "all",
      year: "all",
      vendor: "all",
      product: "all",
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
              onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
              className="pl-10 w-full"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
            <Select
              value={filters.severity}
              onValueChange={(value) => setFilters({ ...filters, severity: value })}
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
              </SelectContent>
            </Select>

            <Select
              value={filters.year}
              onValueChange={(value) => {
                if (value === "select-date") {
                  setFilters({ ...filters, year: "select-date", startDate: "", endDate: "" })
                } else {
                  setFilters({ ...filters, year: value, startDate: "", endDate: "" })
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Year" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Years</SelectItem>
                <SelectItem value="select-date">Select Date</SelectItem>
                {uniqueYears.map((year) => (
                  <SelectItem key={year} value={year}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filters.vendor}
              onValueChange={(value) => setFilters({ ...filters, vendor: value })}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Vendor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Vendors</SelectItem>
                {uniqueVendors.slice(0, 50).map((vendor) => (
                  <SelectItem key={vendor} value={vendor}>
                    {vendor}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filters.product}
              onValueChange={(value) => setFilters({ ...filters, product: value })}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Product" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Products</SelectItem>
                {uniqueProducts.slice(0, 50).map((product) => (
                  <SelectItem key={product} value={product}>
                    {product}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Date Range Filter */}
          {filters.year === "select-date" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-border w-full">
              <div>
                <label className="text-xs text-muted-foreground tracking-wider mb-2 block">Start Date</label>
                <Input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                  className="w-full"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground tracking-wider mb-2 block">End Date</label>
                <Input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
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
              setCurrentPage(1)
              fetchCVEs()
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
                      <TableHead 
                        className="cursor-pointer hover:text-foreground"
                        onClick={() => handleSort("cveId")}
                      >
                        <div className="flex items-center">
                          CVE ID
                          {getSortIcon("cveId")}
                        </div>
                      </TableHead>
                      <TableHead 
                        className="cursor-pointer hover:text-foreground"
                        onClick={() => handleSort("product")}
                      >
                        <div className="flex items-center">
                          Product
                          {getSortIcon("product")}
                        </div>
                      </TableHead>
                      <TableHead 
                        className="cursor-pointer hover:text-foreground"
                        onClick={() => handleSort("vendor")}
                      >
                        <div className="flex items-center">
                          Vendor
                          {getSortIcon("vendor")}
                        </div>
                      </TableHead>
                      <TableHead 
                        className="cursor-pointer hover:text-foreground"
                        onClick={() => handleSort("severity")}
                      >
                        <div className="flex items-center">
                          Severity
                          {getSortIcon("severity")}
                        </div>
                      </TableHead>
                      <TableHead 
                        className="cursor-pointer hover:text-foreground"
                        onClick={() => handleSort("cvssScore")}
                      >
                        <div className="flex items-center">
                          Score
                          {getSortIcon("cvssScore")}
                        </div>
                      </TableHead>
                      <TableHead 
                        className="cursor-pointer hover:text-foreground"
                        onClick={() => handleSort("publishedDate")}
                      >
                        <div className="flex items-center">
                          Published
                          {getSortIcon("publishedDate")}
                        </div>
                      </TableHead>
                      <TableHead 
                        className="cursor-pointer hover:text-foreground"
                        onClick={() => handleSort("lastModified")}
                      >
                        <div className="flex items-center">
                          Last Modified
                          {getSortIcon("lastModified")}
                        </div>
                      </TableHead>
                      <TableHead className="text-center">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cves.map((cve) => (
                      <TableRow
                        key={cve.cveId}
                        className="hover:bg-muted/50"
                      >
                        <TableCell>
                          <span className="text-sm font-semibold text-primary font-mono">
                            {cve.cveId}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">
                            {cve.product || "N/A"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">
                            {cve.vendor || "N/A"}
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
                            {cve.cvssScore !== null && typeof cve.cvssScore === 'number' ? cve.cvssScore.toFixed(1) : "N/A"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {formatDate(cve.publishedDate)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {formatDate(cve.lastModified)}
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
        <CVEPanel cve={selectedCVE} onClose={() => setSelectedCVE(null)} />
      )}
    </div>
  )
}
