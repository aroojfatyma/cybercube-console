"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "@/components/charts/dynamic-charts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer } from "@/components/ui/chart"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useToast } from "@/components/ui/use-toast"
import { CubeXLeaksTabs } from "@/components/cubex-leaks-tabs"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { getResolvedNumericOrgId } from "@/lib/cubex-org-ids"
import { cn } from "@/lib/utils"
import { Copy, Download, Eye, EyeOff, FileJson, X, ChevronLeft, ChevronRight, ArrowUp, ArrowDown, ArrowUpDown, Loader2 } from "lucide-react"
import { SearchableFilterSelect } from "@/components/searchable-filter-select"
import { cardLeaksService } from "../services/card-leaks-service"
import type { CardLeakRecord, CardLeakStats, CardLeakStatus } from "@/types/leaks"

const statusOptions: Array<CardLeakStatus | "All Status"> = ["All Status", "New", "Investigating", "Reviewed", "False Positive"]

const maskCardNumber = (cardNumber: string) => {
  const last4 = cardNumber.slice(-4)
  return `**** **** **** ${last4}`
}

const formatCardNumber = (cardNumber: string) => {
  // Remove any existing spaces
  const cleaned = cardNumber.replace(/\s/g, '')
  // Add space every 4 digits
  return cleaned.replace(/(.{4})/g, '$1 ').trim()
}

const formatDateTime = (value?: string) => {
  if (!value) return "--"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

const formatNumber = (value?: number) => {
  return new Intl.NumberFormat("en-US").format(value ?? 0)
}

export default function CardLeaksPage() {
  const { toast } = useToast()
  const { organizations } = useOrganizations()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const { selectedOrganizations } = useThreatHubUI()
  const [records, setRecords] = useState<CardLeakRecord[]>([])
  const [stats, setStats] = useState<CardLeakStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isStatsLoading, setIsStatsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<CardLeakStatus | "All Status">("All Status")
  const [countryFilter, setCountryFilter] = useState("all")
  const [bankFilter, setBankFilter] = useState("all")
  const [cardTypeFilter, setCardTypeFilter] = useState("all")
  const [brandFilter, setBrandFilter] = useState("all")
  const [binFilter, setBinFilter] = useState("all")
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null)
  const [selectedRecordDetails, setSelectedRecordDetails] = useState<CardLeakRecord | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [revealedCards, setRevealedCards] = useState<Record<string, boolean>>({})
  const [drawerCardVisible, setDrawerCardVisible] = useState(false)
  const [updatingStatusIds, setUpdatingStatusIds] = useState<Record<string, boolean>>({})
  const listRequestRef = useRef(0)
  const statsRequestRef = useRef(0)
  const detailsRequestRef = useRef(0)
  
  // Sorting state
  const [sortColumn, setSortColumn] = useState<"Leak ID" | "Expiry Date" | "Card Type" | "Issuing Bank" | "Country" | "Hits" | "Status">("Leak ID")
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc")
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [pageInput, setPageInput] = useState("1")
  const [pageSize, setPageSize] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('cubex-leaks-page-size')
        if (saved) {
          const parsed = parseInt(saved, 10)
          if (!isNaN(parsed) && [10, 25, 50, 100].includes(parsed)) {
            return parsed
          }
        }
      } catch (error) {
        console.warn('Failed to read page size from localStorage:', error)
      }
    }
    return 25
  })

  const useAllOrgReadMode = selectedOrganizations.length === 0 && isInternalUser
  const selectedOrganizationIdsParam = useMemo(() => {
    if (selectedOrganizations.length > 0) {
      return selectedOrganizations.join(",")
    }

    if (isProfileLoading) {
      return undefined
    }

    if (isInternalUser) {
      return null
    }

    return organizations
      .map((organization) => getResolvedNumericOrgId(organization))
      .filter((organizationId): organizationId is number => organizationId != null)
      .join(",")
  }, [isInternalUser, isProfileLoading, organizations, selectedOrganizations])

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim())
    }, 300)
    return () => clearTimeout(handler)
  }, [searchQuery])

  const sortedRecords = useMemo(() => {
    const sorted = [...records]
    sorted.sort((a, b) => {
      let comparison = 0
      
      switch (sortColumn) {
        case "Leak ID": {
          const idA = (a.id || "").toLowerCase()
          const idB = (b.id || "").toLowerCase()
          comparison = idA.localeCompare(idB)
          break
        }
        case "Expiry Date": {
          const expiryA = a.expiryDate || ""
          const expiryB = b.expiryDate || ""
          comparison = expiryA.localeCompare(expiryB)
          break
        }
        case "Card Type": {
          const typeA = (a.cardType || "").toLowerCase()
          const typeB = (b.cardType || "").toLowerCase()
          comparison = typeA.localeCompare(typeB)
          break
        }
        case "Issuing Bank": {
          const bankA = (a.issuingBank || "").toLowerCase()
          const bankB = (b.issuingBank || "").toLowerCase()
          comparison = bankA.localeCompare(bankB)
          break
        }
        case "Country": {
          const countryA = (a.country || "").toLowerCase()
          const countryB = (b.country || "").toLowerCase()
          comparison = countryA.localeCompare(countryB)
          break
        }
        case "Hits": {
          comparison = a.hits - b.hits
          break
        }
        case "Status": {
          const statusA = (a.status || "").toLowerCase()
          const statusB = (b.status || "").toLowerCase()
          comparison = statusA.localeCompare(statusB)
          break
        }
      }
      
      // Apply sort direction
      return sortDirection === "asc" ? comparison : -comparison
    })
    
    return sorted
  }, [records, sortColumn, sortDirection])

  // Pagination calculations
  const [totalRecords, setTotalRecords] = useState(0)
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize))
  const showingFrom = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const showingTo = totalRecords === 0 ? 0 : Math.min(currentPage * pageSize, totalRecords)

  const fetchCardLeaks = useCallback(async () => {
    if (selectedOrganizationIdsParam === undefined) {
      setIsLoading(true)
      return
    }

    if (!useAllOrgReadMode && selectedOrganizationIdsParam === "") {
      setRecords([])
      setTotalRecords(0)
      setError(null)
      setIsLoading(false)
      return
    }

    const requestId = listRequestRef.current + 1
    listRequestRef.current = requestId
    setIsLoading(true)
    setError(null)
    try {
      const response = await cardLeaksService.getCardLeaks({
        page: currentPage,
        limit: pageSize,
        search: debouncedSearch || undefined,
        status: statusFilter === "All Status" ? "all" : statusFilter,
        country: countryFilter !== "all" ? countryFilter : undefined,
        issuingBank: bankFilter !== "all" ? bankFilter : undefined,
        cardType: cardTypeFilter !== "all" ? cardTypeFilter : undefined,
        brand: brandFilter !== "all" ? brandFilter : undefined,
        bin: binFilter !== "all" ? binFilter : undefined,
        orgId: useAllOrgReadMode ? undefined : selectedOrganizationIdsParam,
      })
      if (listRequestRef.current !== requestId) return
      setRecords(response.records)
      setTotalRecords(response.pagination.total)
      setCurrentPage(response.pagination.page)
    } catch (error) {
      if (listRequestRef.current !== requestId) return
      const message = error instanceof Error ? error.message : "Failed to load card leaks"
      setError(message)
      setRecords([])
      setTotalRecords(0)
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      })
    } finally {
      if (listRequestRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [bankFilter, binFilter, brandFilter, cardTypeFilter, countryFilter, currentPage, debouncedSearch, pageSize, selectedOrganizationIdsParam, statusFilter, toast, useAllOrgReadMode])

  const fetchStats = useCallback(async () => {
    if (selectedOrganizationIdsParam === undefined) {
      setIsStatsLoading(true)
      return
    }

    if (!useAllOrgReadMode && selectedOrganizationIdsParam === "") {
      setStats(null)
      setIsStatsLoading(false)
      return
    }

    const requestId = statsRequestRef.current + 1
    statsRequestRef.current = requestId
    setIsStatsLoading(true)
    try {
      const response = await cardLeaksService.getStats({ orgId: useAllOrgReadMode ? undefined : selectedOrganizationIdsParam })
      if (statsRequestRef.current !== requestId) return
      setStats(response)
    } catch (error) {
      if (statsRequestRef.current !== requestId) return
      console.error("Failed to load card leak stats:", error)
      setStats(null)
    } finally {
      if (statsRequestRef.current === requestId) {
        setIsStatsLoading(false)
      }
    }
  }, [selectedOrganizationIdsParam, useAllOrgReadMode])

  useEffect(() => {
    fetchCardLeaks()
  }, [fetchCardLeaks])

  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  // Pagination handlers
  const handlePageInputChange = (value: string) => {
    setPageInput(value)
  }

  const handlePageInputSubmit = () => {
    const pageNum = parseInt(pageInput, 10)
    if (pageNum >= 1 && pageNum <= totalPages && !isNaN(pageNum)) {
      setCurrentPage(pageNum)
    } else {
      setPageInput(String(currentPage))
    }
  }

  const handlePageInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handlePageInputSubmit()
      e.currentTarget.blur()
    }
  }

  const handlePreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1)
    }
  }

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1)
    }
  }

  // Save pageSize to localStorage whenever it changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('cubex-leaks-page-size', String(pageSize))
      } catch (error) {
        console.warn('Failed to save page size to localStorage:', error)
      }
    }
  }, [pageSize])

  // Reset page when page size changes
  useEffect(() => {
    setCurrentPage(1)
    setPageInput("1")
  }, [pageSize])

  useEffect(() => {
    setCurrentPage(1)
    setPageInput("1")
  }, [debouncedSearch, statusFilter, countryFilter, bankFilter, cardTypeFilter, brandFilter, binFilter, selectedOrganizationIdsParam])

  // Sync pageInput with currentPage
  useEffect(() => {
    setPageInput(String(currentPage))
  }, [currentPage])

  useEffect(() => {
    if (!sortedRecords.length) {
      setSelectedRecordId(null)
      setIsDrawerOpen(false)
      return
    }
    if (selectedRecordId && !sortedRecords.some((record) => record.id === selectedRecordId)) {
      setSelectedRecordId(sortedRecords[0].id)
    }
  }, [selectedRecordId, sortedRecords])

  const selectedRecord =
    selectedRecordDetails ?? sortedRecords.find((record) => record.id === selectedRecordId) ?? sortedRecords[0]

  const expiryTrend = useMemo(() => {
    return (stats?.byExpiryYear ?? [])
      .map((bucket) => ({
        year: bucket.year ?? "UNKNOWN",
        cards: bucket.count,
      }))
      .sort((a, b) => a.year.localeCompare(b.year))
  }, [stats])

  const topBins = useMemo(() => {
    return (stats?.byBin ?? [])
      .map((bucket) => ({
        bin: bucket.bin ?? "UNKNOWN",
        count: bucket.count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)
  }, [stats])

  const topBin = topBins[0]
  const topBank = useMemo(() => {
    return [...(stats?.byIssuingBank ?? [])].sort((a, b) => b.count - a.count)[0]
  }, [stats])

  const summaryCards = useMemo(
    () => [
      {
        label: "Total Cards",
        value: formatNumber(stats?.totalCards),
        detail: "Visible card records",
      },
      {
        label: "Total Hits",
        value: formatNumber(stats?.totalHits),
        detail: "Including repeated appearances",
      },
      {
        label: "Unique BINs",
        value: formatNumber(stats?.byBin?.length ?? 0),
        detail: topBin ? `Top BIN ${topBin.bin}` : "No BIN data",
      },
      {
        label: "Top Bank",
        value: topBank?.issuingBank ?? "--",
        detail: topBank ? `${formatNumber(topBank.count)} cards` : "No bank data",
      },
    ],
    [stats, topBank, topBin]
  )

  const countries = useMemo(() => (stats?.byCountry ?? []).map((bucket) => bucket.country).filter((value): value is string => Boolean(value)), [stats])
  const banks = useMemo(() => (stats?.byIssuingBank ?? []).map((bucket) => bucket.issuingBank).filter((value): value is string => Boolean(value)), [stats])
  const cardTypes = useMemo(() => (stats?.byCardType ?? []).map((bucket) => bucket.cardType).filter((value): value is string => Boolean(value)), [stats])
  const brands = useMemo(() => (stats?.byBrand ?? []).map((bucket) => bucket.brand).filter((value): value is string => Boolean(value)), [stats])
  const bins = useMemo(() => (stats?.byBin ?? []).map((bucket) => bucket.bin).filter((value): value is string => Boolean(value)), [stats])

  const openDetails = async (recordId: string) => {
    const requestId = detailsRequestRef.current + 1
    detailsRequestRef.current = requestId
    setSelectedRecordId(recordId)
    setSelectedRecordDetails(null)
    setDrawerCardVisible(false)
    setIsDrawerOpen(true)
    try {
      const details = await cardLeaksService.getCardLeak(recordId)
      if (detailsRequestRef.current === requestId) {
        setSelectedRecordDetails(details)
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to load card leak details",
        variant: "destructive",
      })
    }
  }

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast({ title: "Copied", description: value })
    } catch {
      toast({ title: "Copy failed", description: "Unable to copy value." })
    }
  }

  const handleSort = (column: "Leak ID" | "Expiry Date" | "Card Type" | "Issuing Bank" | "Country" | "Hits" | "Status") => {
    if (sortColumn === column) {
      // Toggle direction if clicking the same column
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      // Set new column with default descending direction
      setSortColumn(column)
      setSortDirection("desc")
    }
  }

  const handleStatusChange = async (recordId: string, status: CardLeakStatus) => {
    const previousRecords = [...records]
    const previousDetails = selectedRecordDetails
    setRecords((prev) => prev.map((record) => (record.id === recordId ? { ...record, status } : record)))
    setSelectedRecordDetails((prev) => (prev?.id === recordId ? { ...prev, status } : prev))
    setUpdatingStatusIds((prev) => ({ ...prev, [recordId]: true }))

    try {
      const updatedRecord = await cardLeaksService.updateStatus(recordId, status)
      setRecords((prev) => prev.map((record) => (record.id === recordId ? { ...record, ...updatedRecord } : record)))
      setSelectedRecordDetails((prev) => (prev?.id === recordId ? { ...prev, ...updatedRecord } : prev))
      fetchStats()
      fetchCardLeaks()
      toast({ title: "Status updated", description: `Status set to ${status}.` })
    } catch (error) {
      setRecords(previousRecords)
      setSelectedRecordDetails(previousDetails)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update status",
        variant: "destructive",
      })
    } finally {
      setUpdatingStatusIds((prev) => ({ ...prev, [recordId]: false }))
    }
  }

  const renderTooltip = ({ active, payload, label }: { active?: boolean; payload?: any[]; label?: string }) => {
    if (!active || !payload?.length) return null
    const total = payload.reduce((sum, item) => sum + (Number(item.value) || 0), 0)
    return (
      <div className="min-w-[180px] rounded-lg border border-border bg-background px-3 py-2 text-xs shadow-lg">
        <p className="font-semibold text-foreground">{label}</p>
        <p className="text-muted-foreground">Total cards: {total}</p>
        <div className="mt-2 space-y-1">
          {payload.map((entry) => (
            <div key={entry.dataKey} className="flex items-center justify-between text-muted-foreground">
              <span>{entry.name}</span>
              <span className="font-medium text-foreground">{entry.value}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-balance">Card Leaks</h1>
            <p className="text-sm text-muted-foreground">Monitor exposed payment card data.</p>
          </div>
          <span className="cursor-not-allowed" title="Export is not available yet">
            <Button
              size="sm"
              variant="outline"
              className="bg-transparent"
              disabled
            >
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
          </span>
        </div>
        <CubeXLeaksTabs />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => (
          <Card key={card.label} className="border-border/70 bg-card/70">
            <CardContent className="p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">{card.label}</p>
              <p className="mt-2 truncate text-2xl font-semibold text-foreground" title={card.value}>
                {isStatsLoading ? "--" : card.value}
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground" title={card.detail}>
                {isStatsLoading ? "Loading stats..." : card.detail}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="border-border/70 bg-card/70">
          <CardHeader className="space-y-2">
            <CardTitle>Cards by Expiry Year</CardTitle>
            <p className="text-xs text-muted-foreground">Distribution of leaked cards by expiry year.</p>
          </CardHeader>
          <CardContent>
            {isStatsLoading ? (
              <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading stats...
              </div>
            ) : expiryTrend.length === 0 ? (
              <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                No data available
              </div>
            ) : (
              <ChartContainer
                className="h-56 w-full"
                config={{
                  cards: { label: "Cards", color: "#38bdf8" },
                }}
              >
                <LineChart data={expiryTrend}>
                  <CartesianGrid strokeDasharray="4 4" />
                  <XAxis dataKey="year" tickLine={false} axisLine={false} />
                  <YAxis tickLine={false} axisLine={false} />
                  <RechartsTooltip content={renderTooltip} />
                  <Legend />
                  <Line dataKey="cards" name="Cards" stroke="var(--color-cards)" strokeWidth={2} dot={false} />
                </LineChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card/70">
          <CardHeader className="space-y-2">
            <CardTitle>Top BINs</CardTitle>
            <p className="text-xs text-muted-foreground">Most common BIN numbers in the selected card leaks.</p>
          </CardHeader>
          <CardContent>
            {isStatsLoading ? (
              <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading stats...
              </div>
            ) : topBins.length === 0 ? (
              <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                No BIN data available
              </div>
            ) : (
              <ChartContainer
                className="h-56 w-full"
                config={{
                  count: { label: "Cards", color: "#8b5cf6" },
                }}
              >
                <BarChart data={topBins}>
                  <CartesianGrid strokeDasharray="4 4" />
                  <XAxis dataKey="bin" tickLine={false} axisLine={false} />
                  <YAxis tickLine={false} axisLine={false} />
                  <RechartsTooltip content={renderTooltip} />
                  <Legend />
                  <Bar dataKey="count" name="Cards" fill="var(--color-count)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/70 bg-card/70">
        <CardHeader className="space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Card Records</CardTitle>
              <div className="mt-1 flex items-center gap-2">
                {isLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                <p className="text-xs text-muted-foreground">{totalRecords} records found</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                placeholder="Search by card, BIN, bank..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="h-9 w-56"
              />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <SearchableFilterSelect
                value={countryFilter}
                onChange={setCountryFilter}
                options={countries}
                allLabel="All Countries"
                searchPlaceholder="Search countries..."
                emptyMessage="No country found."
              />
              <SearchableFilterSelect
                value={bankFilter}
                onChange={setBankFilter}
                options={banks}
                allLabel="All Banks"
                searchPlaceholder="Search banks..."
                emptyMessage="No bank found."
              />
              <SearchableFilterSelect
                value={cardTypeFilter}
                onChange={setCardTypeFilter}
                options={cardTypes}
                allLabel="All Types"
                searchPlaceholder="Search types..."
                emptyMessage="No card type found."
                className="w-[150px]"
              />
              <SearchableFilterSelect
                value={brandFilter}
                onChange={setBrandFilter}
                options={brands}
                allLabel="All Brands"
                searchPlaceholder="Search brands..."
                emptyMessage="No brand found."
                className="w-[150px]"
              />
              <SearchableFilterSelect
                value={binFilter}
                onChange={setBinFilter}
                options={bins}
                allLabel="All BINs"
                searchPlaceholder="Search BINs..."
                emptyMessage="No BIN found."
                className="w-[140px]"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox disabled aria-label="Select all card records" />
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Leak ID")}
                  >
                    <div className="flex items-center gap-1">
                      Leak ID
                      {sortColumn === "Leak ID" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead>Card Number</TableHead>
                  <TableHead />
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Expiry Date")}
                  >
                    <div className="flex items-center gap-1">
                      Expiry Date
                      {sortColumn === "Expiry Date" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Card Type")}
                  >
                    <div className="flex items-center gap-1">
                      Card Type
                      {sortColumn === "Card Type" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Issuing Bank")}
                  >
                    <div className="flex items-center gap-1">
                      Issuing Bank
                      {sortColumn === "Issuing Bank" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Country")}
                  >
                    <div className="flex items-center gap-1">
                      Country
                      {sortColumn === "Country" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Hits")}
                  >
                    <div className="flex items-center gap-1">
                      Hits
                      {sortColumn === "Hits" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Status")}
                  >
                    <div className="flex items-center gap-1">
                      Status
                      {sortColumn === "Status" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead className="text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center text-muted-foreground py-8">
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading card leaks...
                      </div>
                    </TableCell>
                  </TableRow>
                ) : error ? (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center text-destructive py-8">
                      {error}
                    </TableCell>
                  </TableRow>
                ) : sortedRecords.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center text-muted-foreground py-8">
                      No records found
                    </TableCell>
                  </TableRow>
                ) : (
                  sortedRecords.map((record) => {
                  const isCardVisible = revealedCards[record.id]
                  const isUpdating = updatingStatusIds[record.id]
                  return (
                    <TableRow key={record.id} className="hover:bg-muted/30">
                      <TableCell>
                        <Checkbox aria-label={`Select ${record.id}`} />
                      </TableCell>
                      <TableCell className="font-medium text-foreground">{record.id}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs">
                            {isCardVisible ? formatCardNumber(record.cardNumber) : maskCardNumber(record.cardNumber)}
                          </span>
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-foreground"
                            onClick={() =>
                              setRevealedCards((prev) => ({ ...prev, [record.id]: !prev[record.id] }))
                            }
                          >
                            {isCardVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              className="text-muted-foreground hover:text-foreground"
                              onClick={() => handleCopy(record.cardNumber)}
                            >
                              <Copy className="h-4 w-4" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent>Copy card number</TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell>{record.expiryDate}</TableCell>
                      <TableCell>{record.cardType}</TableCell>
                      <TableCell>{record.issuingBank}</TableCell>
                      <TableCell>{record.country ?? "--"}</TableCell>
                      <TableCell>{record.hits}</TableCell>
                      <TableCell>
                        <Select
                          value={record.status}
                          onValueChange={(value) => handleStatusChange(record.id, value as CardLeakStatus)}
                          disabled={isUpdating}
                        >
                          <SelectTrigger className="h-8 w-36">
                            <SelectValue>
                              {isUpdating ? <Loader2 className="h-3 w-3 animate-spin" /> : record.status}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {statusOptions
                              .filter((status) => status !== "All Status")
                              .map((status) => (
                                <SelectItem key={status} value={status}>
                                  {status}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          className="bg-transparent"
                          onClick={() => openDetails(record.id)}
                        >
                          <Eye className="mr-2 h-4 w-4" />
                          Details
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })
                )}
              </TableBody>
            </Table>
          </div>

          {totalRecords > 0 && (
            <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-4">
                <span>
                  {totalRecords === 0
                    ? "No records to display"
                    : `Showing ${showingFrom}-${showingTo} of ${totalRecords} records`}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Rows per page:</span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(value) => {
                      setPageSize(Number(value))
                      setCurrentPage(1)
                      setPageInput("1")
                    }}
                  >
                    <SelectTrigger className="h-8 w-[80px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-transparent"
                    disabled={currentPage <= 1}
                    onClick={handlePreviousPage}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm">Page</span>
                  <Input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={pageInput}
                    onChange={(e) => handlePageInputChange(e.target.value)}
                    onKeyDown={handlePageInputKeyDown}
                    onBlur={handlePageInputSubmit}
                    className="w-16 h-8 text-center text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]"
                  />
                  <span className="text-sm">
                    of {totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-transparent"
                    disabled={currentPage >= totalPages || totalRecords === 0}
                    onClick={handleNextPage}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <>
        {/* Backdrop overlay */}
        {isDrawerOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/20 backdrop-blur-sm"
            onClick={() => setIsDrawerOpen(false)}
            aria-hidden="true"
          />
        )}
        <div
          className={cn(
            "fixed right-0 top-0 z-40 h-full w-full max-w-xl border-l border-border bg-background/95 shadow-2xl backdrop-blur transition-transform duration-300",
            isDrawerOpen ? "translate-x-0" : "translate-x-full",
            isDrawerOpen ? "pointer-events-auto" : "pointer-events-none",
          )}
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            // Prevent closing when clicking inside the drawer
            e.stopPropagation()
          }}
        >
        {selectedRecord && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-border p-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Card Leak</p>
                <p className="mt-2 text-lg font-semibold text-foreground">{selectedRecord.id}</p>
                <p className="text-xs text-muted-foreground">{formatDateTime(selectedRecord.createdAt)}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsDrawerOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {/* Card Shape Visual */}
              <div className="relative rounded-xl border border-border/70 bg-gradient-to-br from-card to-card/80 p-6 shadow-lg">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">ISSUING BANK</p>
                    <p className="text-sm font-semibold text-foreground">{selectedRecord.issuingBank}</p>
                  </div>
                  <Badge variant="secondary" className="ml-2">
                    {selectedRecord.status}
                  </Badge>
                </div>
                
                <div className="mb-6">
                  <p className="text-2xl font-mono font-semibold text-foreground tracking-wider mb-2">
                    {drawerCardVisible ? formatCardNumber(selectedRecord.cardNumber) : maskCardNumber(selectedRecord.cardNumber)}
                  </p>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">HITS</p>
                      <p className="text-sm font-medium text-foreground">{selectedRecord.hits}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="text-muted-foreground hover:text-foreground transition-colors"
                        onClick={() => setDrawerCardVisible((prev) => !prev)}
                      >
                        {drawerCardVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        className="text-muted-foreground hover:text-foreground transition-colors"
                        onClick={() => handleCopy(selectedRecord.cardNumber)}
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center justify-between pt-4 border-t border-border/50">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">CARD TYPE</p>
                    <p className="text-sm font-semibold text-foreground">{selectedRecord.cardType}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">EXPIRY</p>
                    <p className="text-sm font-semibold text-foreground">{selectedRecord.expiryDate}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-semibold text-foreground">Card Details</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      label: "Card Number",
                      value: drawerCardVisible ? formatCardNumber(selectedRecord.cardNumber) : maskCardNumber(selectedRecord.cardNumber),
                      isCard: true,
                    },
                    { label: "Expiry Date", value: selectedRecord.expiryDate },
                    { label: "BIN", value: selectedRecord.bin },
                    { label: "Last 4", value: selectedRecord.last4 },
                    { label: "Brand", value: selectedRecord.brand },
                    { label: "Category", value: selectedRecord.category },
                    { label: "Card Type", value: selectedRecord.cardType },
                    { label: "Issuing Bank", value: selectedRecord.issuingBank },
                    { label: "Country", value: selectedRecord.country ?? "--" },
                    { label: "Hits", value: String(selectedRecord.hits) },
                    { label: "Created", value: formatDateTime(selectedRecord.createdAt) },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg border border-border/70 bg-muted/10 p-3">
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">{item.value}</span>
                        {item.isCard && (
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-foreground"
                            onClick={() => setDrawerCardVisible((prev) => !prev)}
                          >
                            {drawerCardVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Status</p>
                    <Select
                      value={selectedRecord.status}
                      onValueChange={(value) => handleStatusChange(selectedRecord.id, value as CardLeakStatus)}
                      disabled={updatingStatusIds[selectedRecord.id]}
                    >
                      <SelectTrigger className="mt-2 h-8 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {statusOptions
                          .filter((status) => status !== "All Status")
                          .map((status) => (
                            <SelectItem key={status} value={status}>
                              {status}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-foreground">Raw JSON Details</p>
                  <Button size="sm" variant="outline" className="bg-transparent" onClick={() => handleCopy(JSON.stringify(selectedRecord, null, 2))}>
                    <FileJson className="mr-2 h-4 w-4" />
                    Copy JSON
                  </Button>
                </div>
                <pre className="max-h-64 overflow-auto rounded-lg border border-border/70 bg-muted/10 p-3 text-xs text-foreground">
                  {JSON.stringify(selectedRecord, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
      </>
    </div>
  )
}
