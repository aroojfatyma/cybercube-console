"use client"

import { useEffect, useMemo, useState, useCallback, useRef } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "@/components/charts/dynamic-charts"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer } from "@/components/ui/chart"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useToast } from "@/components/ui/use-toast"
import { CubeXLeaksTabs } from "@/components/cubex-leaks-tabs"
import { LeaksExportDialog, type LeakExportScope } from "@/components/leaks-export-dialog"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useCubeXRbac } from "@/hooks/use-cubex-rbac"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { findOrganizationBySelectedId, getOrgIdsToFetch } from "@/lib/cubex-org-ids"
import { cn } from "@/lib/utils"
import { Copy, Download, Eye, EyeOff, FileJson, X, Loader2, ChevronLeft, ChevronRight, Check, ArrowUp, ArrowDown, ArrowUpDown, RefreshCw, Calendar } from "lucide-react"
import { SearchableFilterSelect } from "@/components/searchable-filter-select"
import { breachService } from "../services/breach-service"
import { BreachRecord } from "@/types/leaks"
import { store } from "@/store"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { buildExportTimestamp, exportLeakRowsToXlsx } from "../utils/export-leaks"

// Status mapping between UI and API
const statusMap: Record<string, BreachRecord["status"]> = {
  "New": "new",
  "Under Review": "under review",
  "False Positive": "false positive",
  "Resolved": "addressed",
  "addressed": "addressed",
}

const reverseStatusMap: Record<BreachRecord["status"], string> = {
  "new": "New",
  "under review": "Under Review",
  "false positive": "False Positive",
  "addressed": "Resolved",
}

const statusOptions = ["All Status", "New", "Under Review", "False Positive", "Resolved"]

type LeakDatePreset = "all" | "last24" | "last7" | "last30" | "last90" | "last365" | "custom"

const formatLocalDate = (date: Date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

const getTodayDateString = () => formatLocalDate(new Date())

const getPresetDateRange = (preset: LeakDatePreset) => {
  if (preset === "all" || preset === "custom") {
    return { startDate: "", endDate: "" }
  }

  const now = new Date()
  const from = new Date(now)

  switch (preset) {
    case "last24":
      from.setHours(now.getHours() - 24)
      break
    case "last7":
      from.setDate(now.getDate() - 7)
      break
    case "last30":
      from.setDate(now.getDate() - 30)
      break
    case "last90":
      from.setDate(now.getDate() - 90)
      break
    case "last365":
      from.setDate(now.getDate() - 365)
      break
  }

  return {
    startDate: formatLocalDate(from),
    endDate: formatLocalDate(now),
  }
}

const getLeakDatePresetLabel = (preset: LeakDatePreset) => {
  switch (preset) {
    case "last24":
      return "Last 24 hours"
    case "last7":
      return "Last 7 days"
    case "last30":
      return "Last 30 days"
    case "last90":
      return "Last 90 days"
    case "last365":
      return "Last year"
    case "custom":
      return "Custom range"
    default:
      return "All time"
  }
}

const getLeakDateLabel = (startDate: string, endDate: string) => {
  if (startDate && endDate) {
    return `${startDate} - ${endDate}`
  }
  if (startDate) {
    return `From ${startDate}`
  }
  if (endDate) {
    return `Until ${endDate}`
  }
  return ""
}

// Helper function to generate chart data from breach records
const generateChartData = (records: BreachRecord[]) => {
  if (!records || records.length === 0) {
    return []
  }

  // Group breaches by source
  const sourceGroups: Record<string, { new: number; underReview: number; falsePositive: number; resolved: number }> = {}
  
  records.forEach((record) => {
    if (!record.source) return
    
    const sourceKey = record.source.trim() || "Unknown"
    
    if (!sourceGroups[sourceKey]) {
      sourceGroups[sourceKey] = { new: 0, underReview: 0, falsePositive: 0, resolved: 0 }
    }
    
    // Count by status
    switch (record.status) {
      case "new":
        sourceGroups[sourceKey].new++
        break
      case "under review":
        sourceGroups[sourceKey].underReview++
        break
      case "false positive":
        sourceGroups[sourceKey].falsePositive++
        break
      case "addressed":
        sourceGroups[sourceKey].resolved++
        break
    }
  })
  
  // Convert to array and sort by total count (descending), then alphabetically
  const chartData = Object.entries(sourceGroups)
    .map(([source, counts]) => ({
      source,
      ...counts,
      total: counts.new + counts.underReview + counts.falsePositive + counts.resolved,
    }))
    .sort((a, b) => {
      // Sort by total count first (descending), then alphabetically by source name
      if (b.total !== a.total) {
        return b.total - a.total
      }
      return a.source.localeCompare(b.source)
    })
  
  // Limit to top 10 sources by count
  return chartData.slice(0, 10)
}

export default function BreachedCredentialsPage() {
  const { toast } = useToast()
  const { selectedOrganizations } = useThreatHubUI()
  const { organizations } = useOrganizations()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const { canRescanLeaks, canChangeLeakStatus } = useCubeXRbac()
  const canRefreshBreaches = canRescanLeaks
  const useAllOrgReadMode = selectedOrganizations.length === 0 && isInternalUser
  
  // When none selected (header "All organizations"): fetch all orgs. Otherwise use selected.
  const orgsToFetch = useMemo(() => {
    if (selectedOrganizations.length > 0) {
      return getOrgIdsToFetch(organizations, selectedOrganizations)
    }

    if (isInternalUser) {
      return getOrgIdsToFetch(organizations, selectedOrganizations)
    }

    if (isProfileLoading) {
      return []
    }

    return organizations
      .map((organization) => organization.id)
      .filter((organizationId): organizationId is string => Boolean(organizationId))
  }, [isInternalUser, isProfileLoading, organizations, selectedOrganizations])
  const selectedRefreshOrg = useMemo(() => {
    if (selectedOrganizations.length !== 1) {
      return null
    }
    return findOrganizationBySelectedId(organizations, selectedOrganizations[0]) ?? null
  }, [organizations, selectedOrganizations])
  const refreshOrgId = selectedRefreshOrg?.id ?? null
  const refreshOrgName = selectedRefreshOrg?.name ?? refreshOrgId
  const canStartRefresh = canRefreshBreaches && refreshOrgId != null

  // State for data
  const [breachRecords, setBreachRecords] = useState<BreachRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalRecords, setTotalRecords] = useState(0)
  const [pageInput, setPageInput] = useState("1")
  // Initialize pageSize from localStorage, default to 25
  const [pageSize, setPageSize] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('cubex-leaks-page-size')
        if (saved) {
          const parsed = parseInt(saved, 10)
          // Explicitly check for NaN and valid values
          if (!isNaN(parsed) && [10, 25, 50, 100].includes(parsed)) {
            return parsed
          }
        }
      } catch (error) {
        // localStorage may be disabled or unavailable (e.g., private browsing)
        console.warn('Failed to read page size from localStorage:', error)
      }
    }
    return 25
  })
  
  // State for UI
  const [selectedRows, setSelectedRows] = useState<string[]>([])
  const [bulkStatus, setBulkStatus] = useState<BreachRecord["status"] | "">("")
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [sourceFilter, setSourceFilter] = useState<string>("all")
  const [datePreset, setDatePreset] = useState<LeakDatePreset>("all")
  const [customStartDate, setCustomStartDate] = useState("")
  const [customEndDate, setCustomEndDate] = useState("")
  const [availableSources, setAvailableSources] = useState<string[]>([])
  
  // Sorting state
  const [sortColumn, setSortColumn] = useState<"Breach ID" | "Email" | "Source" | "Status">("Breach ID")
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc")
  const [selectedBreach, setSelectedBreach] = useState<BreachRecord | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({})
  const [drawerPasswordVisible, setDrawerPasswordVisible] = useState(false)
  const [jsonCopied, setJsonCopied] = useState(false)
  const [updatingStatusIds, setUpdatingStatusIds] = useState<Record<string, boolean>>({})
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [refreshStatusText, setRefreshStatusText] = useState<string | null>(null)
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [exportScope, setExportScope] = useState<LeakExportScope>("current_view")
  
  const fetchingRef = useRef(false)
  const POLL_INTERVAL_MS = 3000
  const MAX_POLL_MS = 10 * 60 * 1000
  const MAX_CONSECUTIVE_ERRORS = 3
  const { effectiveStartDate, effectiveEndDate } = useMemo(() => {
    if (datePreset === "custom") {
      return {
        effectiveStartDate: customStartDate,
        effectiveEndDate: customEndDate,
      }
    }

    const presetRange = getPresetDateRange(datePreset)
    return {
      effectiveStartDate: presetRange.startDate,
      effectiveEndDate: presetRange.endDate,
    }
  }, [customEndDate, customStartDate, datePreset])
  const hasInvalidDateRange = Boolean(
    datePreset === "custom" && effectiveStartDate && effectiveEndDate && effectiveStartDate > effectiveEndDate
  )

  // Fetch breaches from API with server-side pagination
  const fetchBreaches = useCallback(async () => {
    if (fetchingRef.current || orgsToFetch.length === 0) {
      return
    }

    if (hasInvalidDateRange) {
      setError(null)
      setBreachRecords([])
      setTotalRecords(0)
      setIsLoading(false)
      return
    }

    fetchingRef.current = true
    setIsLoading(true)
    setError(null)
    
    try {
      const response = await breachService.getBreaches({
        orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(","),
        page: currentPage,
        limit: pageSize,
        source: sourceFilter !== "all" ? sourceFilter : undefined,
        startDate: effectiveStartDate || undefined,
        endDate: effectiveEndDate || undefined,
      })
      const allBreaches = response.items
      const totalCount = response.total
      
      // Sort by date (newest first) or by ID (descending)
      const sortedBreaches = allBreaches.sort((a, b) => {
        // Try to sort by date first
        if (a.date && b.date) {
          return new Date(b.date).getTime() - new Date(a.date).getTime()
        }
        // Fallback to ID
        return Number(b.id) - Number(a.id)
      })
      
      setBreachRecords(sortedBreaches)
      setTotalRecords(totalCount)
      setCurrentPage(currentPage)
    } catch (err: any) {
      console.error("Failed to fetch breaches:", err)
      setError(err.message || 'Failed to fetch breaches')
      setBreachRecords([])
      setTotalRecords(0)
      toast({
        title: "Error",
        description: err.message || "Failed to fetch breaches",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
      fetchingRef.current = false
    }
  }, [currentPage, effectiveEndDate, effectiveStartDate, hasInvalidDateRange, orgsToFetch, pageSize, sourceFilter, toast, useAllOrgReadMode])

  const fetchFilterSources = useCallback(async () => {
    if (orgsToFetch.length === 0) {
      setAvailableSources([])
      return
    }

    try {
      let sources: string[] = []

      if (useAllOrgReadMode) {
        sources = await breachService.getFilterSources()
      } else {
        const responses = await Promise.all(
          orgsToFetch.map((orgId) => breachService.getFilterSources(orgId).catch(() => []))
        )
        sources = Array.from(new Set(responses.flat()))
      }

      setAvailableSources(sources)
    } catch (error) {
      console.error("Failed to load sources filter:", error)
      setAvailableSources([])
    }
  }, [orgsToFetch, useAllOrgReadMode])

  // Fetch breaches when dependencies change
  useEffect(() => {
    if (orgsToFetch.length > 0) {
      fetchBreaches()
    }
  }, [orgsToFetch, currentPage, pageSize, sourceFilter, effectiveStartDate, effectiveEndDate, fetchBreaches])

  useEffect(() => {
    fetchFilterSources()
  }, [fetchFilterSources])

  // Save pageSize to localStorage whenever it changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('cubex-leaks-page-size', String(pageSize))
      } catch (error) {
        // localStorage may be disabled, quota exceeded, or unavailable
        console.warn('Failed to save page size to localStorage:', error)
      }
    }
  }, [pageSize])

  // Reset page when organization, page size, or source filter changes
  useEffect(() => {
    if (orgsToFetch.length > 0) {
      setCurrentPage(1)
      setPageInput("1")
    }
  }, [orgsToFetch, pageSize, sourceFilter, effectiveStartDate, effectiveEndDate])

  // Sync pageInput with page when page changes externally
  useEffect(() => {
    setPageInput(String(currentPage))
  }, [currentPage])

  const handleSort = (column: "Breach ID" | "Email" | "Source" | "Status") => {
    if (sortColumn === column) {
      // Toggle direction if clicking the same column
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      // Set new column with default descending direction
      setSortColumn(column)
      setSortDirection("desc")
    }
  }

  // Prefer backend-provided source filter options, with currently loaded rows as a fallback.
  const uniqueSources = useMemo(() => {
    const sources = new Set<string>(availableSources)

    breachRecords.forEach((breach) => {
      if (breach.source && breach.source.trim()) {
        sources.add(breach.source.trim())
      }
    })
    return Array.from(sources).sort()
  }, [availableSources, breachRecords])

  const filterAndSortBreaches = useCallback((sourceBreaches: BreachRecord[]) => {
    if (!sourceBreaches || sourceBreaches.length === 0) {
      return []
    }
    const searchLower = searchTerm.toLowerCase().trim()
    const hasSearch = searchLower.length > 0

    const filtered = sourceBreaches.filter((record) => {
      const matchesSearch = !hasSearch || 
        record.email.toLowerCase().includes(searchLower) ||
        record.domain.toLowerCase().includes(searchLower) ||
        record.source.toLowerCase().includes(searchLower) ||
        record.breach_id.toLowerCase().includes(searchLower)
      
      const matchesStatus = statusFilter === "all" || record.status === statusFilter
      
      return matchesSearch && matchesStatus
    })

    const sorted = [...filtered]
    sorted.sort((a, b) => {
      let comparison = 0
      
      switch (sortColumn) {
        case "Breach ID": {
          const idA = (a.breach_id || "").toLowerCase()
          const idB = (b.breach_id || "").toLowerCase()
          comparison = idA.localeCompare(idB)
          break
        }
        case "Email": {
          const emailA = (a.email || "").toLowerCase()
          const emailB = (b.email || "").toLowerCase()
          comparison = emailA.localeCompare(emailB)
          break
        }
        case "Source": {
          const sourceA = (a.source || "").toLowerCase()
          const sourceB = (b.source || "").toLowerCase()
          comparison = sourceA.localeCompare(sourceB)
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
  }, [searchTerm, sortColumn, sortDirection, statusFilter])

  // Filter and search logic with useMemo for performance
  // Apply client-side filtering on the fetched page (server handles pagination)
  const filteredData = useMemo(() => {
    return filterAndSortBreaches(breachRecords)
  }, [breachRecords, filterAndSortBreaches])

  const displayData = filteredData
  const visibleBreachIds = useMemo(() => displayData.map((record) => record.breach_id), [displayData])
  const allVisibleSelected = visibleBreachIds.length > 0 && visibleBreachIds.every((id) => selectedRows.includes(id))

  // Calculate pagination based on total records from server (for non-source-filtered case)
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize))
  const showingFrom = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const showingTo = totalRecords === 0 ? 0 : Math.min(currentPage * pageSize, totalRecords)
  const hasActiveFilters =
    searchTerm.trim().length > 0 ||
    statusFilter !== "all" ||
    sourceFilter !== "all" ||
    Boolean(effectiveStartDate) ||
    Boolean(effectiveEndDate)

  const clearAllFilters = () => {
    setSearchTerm("")
    setStatusFilter("all")
    setSourceFilter("all")
    setDatePreset("all")
    setCustomStartDate("")
    setCustomEndDate("")
  }

  useEffect(() => {
    setSelectedRows([])
    setBulkStatus("")
  }, [currentPage, pageSize, searchTerm, statusFilter, sourceFilter, effectiveStartDate, effectiveEndDate, orgsToFetch])

  const fetchBreachesPageForExport = useCallback(async (pageToFetch: number, limit: number) => {
    return breachService.getBreaches({
      orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(","),
      page: pageToFetch,
      limit,
      source: sourceFilter !== "all" ? sourceFilter : undefined,
      startDate: effectiveStartDate || undefined,
      endDate: effectiveEndDate || undefined,
    })
  }, [effectiveEndDate, effectiveStartDate, orgsToFetch, sourceFilter, useAllOrgReadMode])

  const buildBreachExportRows = useCallback((records: BreachRecord[]) => {
    return records.map((record) => ({
      "Record ID": record.id,
      "Breach ID": record.breach_id,
      "Email": record.email ?? "",
      "Password": record.password ?? "",
      "Source": record.source ?? "",
      "Domain": record.domain ?? "",
      "Status": reverseStatusMap[record.status] ?? record.status,
      "Date": record.date ?? "",
    }))
  }, [])

  const handleExport = useCallback(async () => {
    if (orgsToFetch.length === 0) {
      toast({
        title: "Export unavailable",
        description: "No organizations are available to export.",
        variant: "destructive",
      })
      return
    }

    if (hasInvalidDateRange) {
      toast({
        title: "Invalid date range",
        description: "Start date cannot be after end date.",
        variant: "destructive",
      })
      return
    }

    setIsExporting(true)
    try {
      let rowsToExport: BreachRecord[] = []

      if (exportScope === "current_view") {
        rowsToExport = [...displayData]
      } else {
        const exportPageSize = 100
        const firstPage = await fetchBreachesPageForExport(1, exportPageSize)
        rowsToExport = [...firstPage.items]
        const totalPagesForExport = Math.max(1, Math.ceil((firstPage.total ?? firstPage.items.length) / exportPageSize))

        for (let pageNumber = 2; pageNumber <= totalPagesForExport; pageNumber += 1) {
          const response = await fetchBreachesPageForExport(pageNumber, exportPageSize)
          rowsToExport.push(...response.items)
        }

        rowsToExport = filterAndSortBreaches(rowsToExport)
      }

      if (rowsToExport.length === 0) {
        toast({
          title: "No data to export",
          description: "There are no records matching the selected export scope.",
        })
        return
      }

      const headers = [
        "Record ID",
        "Breach ID",
        "Email",
        "Password",
        "Source",
        "Domain",
        "Status",
        "Date",
      ]

      const scopeSlug = exportScope === "current_view" ? "current-view" : "full-filtered-dataset"

      await exportLeakRowsToXlsx({
        rows: buildBreachExportRows(rowsToExport),
        headers,
        sheetName: "Breaches",
        filename: `breached-credentials-${scopeSlug}-${buildExportTimestamp()}.xlsx`,
      })

      toast({
        title: "Export ready",
        description: `Exported ${rowsToExport.length} breached credential record${rowsToExport.length === 1 ? "" : "s"}.`,
      })
      setIsExportDialogOpen(false)
    } catch (error) {
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "Could not export breached credential records.",
        variant: "destructive",
      })
    } finally {
      setIsExporting(false)
    }
  }, [
    buildBreachExportRows,
    displayData,
    exportScope,
    fetchBreachesPageForExport,
    filterAndSortBreaches,
    hasInvalidDateRange,
    orgsToFetch.length,
    toast,
  ])

  const handlePageInputChange = (value: string) => {
    setPageInput(value)
  }

  const handlePageInputSubmit = () => {
    const pageNum = parseInt(pageInput, 10)
    const maxPages = totalPages
    if (pageNum >= 1 && pageNum <= maxPages && !isNaN(pageNum)) {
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
    const maxPages = totalPages
    if (currentPage < maxPages) {
      setCurrentPage(currentPage + 1)
    }
  }

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedRows((prev) => Array.from(new Set([...prev, ...visibleBreachIds])))
      return
    }

    const visibleIds = new Set(visibleBreachIds)
    setSelectedRows((prev) => prev.filter((id) => !visibleIds.has(id)))
  }

  const handleRowSelect = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedRows((prev) => (prev.includes(id) ? prev : [...prev, id]))
      return
    }

    setSelectedRows((prev) => prev.filter((rowId) => rowId !== id))
  }

  const handleStatusChange = async (breachId: string, newStatus: string) => {
    if (!canChangeLeakStatus) return
    // Find the record BEFORE updating state to get the database ID and old status
    const record = breachRecords.find((r) => r.breach_id === breachId)
    if (!record) return

    const apiStatus = statusMap[newStatus] || newStatus.toLowerCase() as BreachRecord["status"]
    const oldStatus = record.status // Store old status for potential revert
    const cacheKey = breachId

    // Optimistically update UI
    setBreachRecords((prev) =>
      prev.map((r) => (r.breach_id === breachId ? { ...r, status: apiStatus } : r))
    )
    if (selectedBreach && selectedBreach.breach_id === breachId) {
      setSelectedBreach(prev => prev ? { ...prev, status: apiStatus } : null)
    }

    setUpdatingStatusIds(prev => ({ ...prev, [cacheKey]: true }))

    try {
      const response = await breachService.updateStatus(record.id, apiStatus)
      
      // Update with response data if available
      // Preserve existing date if response doesn't include it or it's invalid
      const existingRecord = breachRecords.find((r) => r.id === record.id)
      const updatedRecord = {
        ...record,
        status: response.status,
      }
      setBreachRecords((prev) =>
        prev.map((r) => (r.id === updatedRecord.id ? updatedRecord : r))
      )
      
      toast({ title: "Status updated", description: `Status set to ${reverseStatusMap[apiStatus] || newStatus}.` })
    } catch (err: any) {
      console.error('Failed to update status:', err)
      // Revert on error
      setBreachRecords((prev) =>
        prev.map((r) => (r.breach_id === breachId ? { ...r, status: oldStatus } : r))
      )
      if (selectedBreach && selectedBreach.breach_id === breachId) {
        setSelectedBreach(prev => prev ? { ...prev, status: oldStatus } : null)
      }
      toast({
        title: "Error",
        description: err.message || "Failed to update status",
        variant: "destructive",
      })
    } finally {
      setUpdatingStatusIds(prev => ({ ...prev, [cacheKey]: false }))
    }
  }

  const handleBulkStatusChange = useCallback(async () => {
    if (!canChangeLeakStatus || !bulkStatus || selectedRows.length === 0) {
      return
    }

    const selectedSet = new Set(selectedRows)
    const selectedRecords = breachRecords.filter((record) => selectedSet.has(record.breach_id))

    if (selectedRecords.length === 0) {
      return
    }

    const previousRecords = [...breachRecords]
    const previousSelectedBreach = selectedBreach
    const previousStatusById = new Map(selectedRecords.map((record) => [record.breach_id, record.status]))

    setBreachRecords((prev) =>
      prev.map((record) => (selectedSet.has(record.breach_id) ? { ...record, status: bulkStatus } : record))
    )
    if (selectedBreach && selectedSet.has(selectedBreach.breach_id)) {
      setSelectedBreach((prev) => (prev ? { ...prev, status: bulkStatus } : null))
    }
    setUpdatingStatusIds((prev) => {
      const next = { ...prev }
      selectedRecords.forEach((record) => {
        next[record.breach_id] = true
      })
      return next
    })

    try {
      const results = await Promise.allSettled(
        selectedRecords.map(async (record) => {
          const response = await breachService.updateStatus(record.id, bulkStatus)
          return {
            breachId: record.breach_id,
            status: response.status ?? bulkStatus,
          }
        })
      )
      const resolvedStatuses = new Map(
        results
          .filter((result): result is PromiseFulfilledResult<{ breachId: string; status: BreachRecord["status"] }> => result.status === "fulfilled")
          .map((result) => [result.value.breachId, result.value.status])
      )
      const failedIds = results
        .map((result, index) => (result.status === "rejected" ? selectedRecords[index]?.breach_id ?? null : null))
        .filter((id): id is string => id != null)
      const successfulCount = results.length - failedIds.length
      const failedIdSet = new Set(failedIds)

      setBreachRecords((prev) =>
        prev.map((record) => {
          const nextStatus = resolvedStatuses.get(record.breach_id)
          if (nextStatus) {
            return { ...record, status: nextStatus }
          }
          if (failedIdSet.has(record.breach_id)) {
            return { ...record, status: previousStatusById.get(record.breach_id) ?? record.status }
          }
          return record
        })
      )
      if (selectedBreach) {
        const nextStatus = resolvedStatuses.get(selectedBreach.breach_id)
        if (nextStatus) {
          setSelectedBreach((prev) => (prev ? { ...prev, status: nextStatus } : null))
        } else if (failedIdSet.has(selectedBreach.breach_id)) {
          setSelectedBreach((prev) =>
            prev
              ? {
                  ...prev,
                  status: previousStatusById.get(prev.breach_id) ?? prev.status,
                }
              : null
          )
        }
      }

      if (successfulCount > 0) {
        store.dispatch(clearCacheByPattern({ pattern: "/breaches" }))
      }

      if (failedIds.length === 0) {
        toast({
          title: "Statuses updated",
          description: `Updated ${selectedRecords.length} breach record${selectedRecords.length === 1 ? "" : "s"} to ${reverseStatusMap[bulkStatus] ?? bulkStatus}.`,
        })
        setSelectedRows([])
        setBulkStatus("")
        return
      }

      if (successfulCount > 0) {
        setSelectedRows(failedIds)
        toast({
          title: "Bulk update partially completed",
          description: `Updated ${successfulCount} breach record${successfulCount === 1 ? "" : "s"}, ${failedIds.length} failed.`,
          variant: "destructive",
        })
      } else {
        setBreachRecords(previousRecords)
        setSelectedBreach(previousSelectedBreach)
        toast({
          title: "Bulk update failed",
          description: "Failed to update selected statuses",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Failed to bulk update breach statuses:", error)
      setBreachRecords(previousRecords)
      setSelectedBreach(previousSelectedBreach)
      toast({
        title: "Bulk update failed",
        description: error instanceof Error ? error.message : "Failed to update selected statuses",
        variant: "destructive",
      })
    } finally {
      setUpdatingStatusIds((prev) => {
        const next = { ...prev }
        selectedRecords.forEach((record) => {
          next[record.breach_id] = false
        })
        return next
      })
    }
  }, [breachRecords, bulkStatus, canChangeLeakStatus, selectedBreach, selectedRows, toast])

  // Generate chart data from actual breach records
  const breachTrend = useMemo(() => generateChartData(breachRecords), [breachRecords])

  const togglePasswordVisibility = (breachId: string) => {
    setShowPasswords((prev) => ({
      ...prev,
      [breachId]: !prev[breachId],
    }))
  }

  const handleCopyJson = () => {
    if (selectedBreach) {
      navigator.clipboard.writeText(JSON.stringify(selectedBreach.details, null, 2))
      setJsonCopied(true)
      setTimeout(() => setJsonCopied(false), 2000)
    }
  }

  const openDetails = (breach: BreachRecord) => {
    setSelectedBreach(breach)
    setIsDrawerOpen(true)
    setJsonCopied(false)
  }

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast({ title: "Copied", description: value })
    } catch {
      toast({ title: "Copy failed", description: "Unable to copy value." })
    }
  }

  // Update selected breach when records change
  useEffect(() => {
    if (breachRecords.length > 0) {
      if (!selectedBreach || !breachRecords.some(record => record.breach_id === selectedBreach.breach_id)) {
        setSelectedBreach(breachRecords[0])
      }
    } else {
      setSelectedBreach(null)
    }
  }, [breachRecords, selectedBreach])

  const renderTooltip = ({ active, payload, label }: { active?: boolean; payload?: any[]; label?: string }) => {
    if (!active || !payload?.length) return null
    const total = payload.reduce((sum, item) => sum + (Number(item.value) || 0), 0)
    return (
      <div className="min-w-[180px] rounded-lg border border-border bg-background px-3 py-2 text-xs shadow-lg">
        <p className="font-semibold text-foreground">{label}</p>
        <p className="text-muted-foreground">Total breaches: {total}</p>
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

  const handleRefresh = useCallback(async () => {
    if (!refreshOrgId || isRefreshing) {
      return
    }

    setIsRefreshing(true)
    setRefreshStatusText("Starting sync...")

    try {
      const result = await breachService.startSync(refreshOrgId)
      const jobId = result.jobId
      const orgLabel = refreshOrgName || refreshOrgId

      if (!jobId) {
        toast({
          title: "Refresh started",
          description:
            result.message ?? `Breach sync started for ${orgLabel}. Records may update shortly.`,
        })
        setRefreshStatusText("Refreshing records...")
        store.dispatch(clearCacheByPattern({ pattern: "/breaches" }))
        await Promise.all([fetchBreaches(), fetchFilterSources()])
        return
      }

      toast({
        title: "Refresh started",
        description: `Syncing breached credentials for ${orgLabel}.`,
      })

      const start = Date.now()
      let pollResult: "done" | "failed" | "timeout" | "error" = "timeout"
      let consecutiveErrors = 0
      let failureMessage: string | null = null

      while (Date.now() - start < MAX_POLL_MS) {
        const res = await breachService.getSyncStatus(jobId)
        const job = res.data?.job
        const status = String(job?.status ?? "").toLowerCase()
        const metadata = job?.metadata

        if (metadata?.savedBreaches != null || metadata?.totalBreaches != null) {
          const saved = metadata.savedBreaches ?? 0
          const total = metadata.totalBreaches ?? 0
          setRefreshStatusText(`Syncing... saved ${saved} of ${total} breach records`)
        } else {
          setRefreshStatusText("Syncing breached credentials...")
        }

        if (res.error) {
          consecutiveErrors += 1
          if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
            failureMessage = res.error
            pollResult = "error"
            break
          }
          await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
          continue
        }

        consecutiveErrors = 0

        if (status === "failed" || status === "error" || status === "cancelled") {
          failureMessage = job?.error ?? "Breach sync failed."
          pollResult = "failed"
          break
        }

        if (status && !["pending", "queued", "running", "processing"].includes(status)) {
          pollResult = "done"
          break
        }

        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
      }

      store.dispatch(clearCacheByPattern({ pattern: "/breaches" }))

      if (pollResult === "done") {
        setRefreshStatusText("Refreshing records...")
        await Promise.all([fetchBreaches(), fetchFilterSources()])
        toast({
          title: "Refresh complete",
          description: `Breached credentials updated for ${orgLabel}.`,
        })
      } else if (pollResult === "failed") {
        toast({
          title: "Refresh failed",
          description: failureMessage ?? "Breach sync failed.",
          variant: "destructive",
        })
      } else if (pollResult === "error") {
        toast({
          title: "Refresh status check failed",
          description: failureMessage ?? "Could not verify sync status. Refreshing records anyway.",
          variant: "destructive",
        })
        setRefreshStatusText("Refreshing records...")
        await Promise.all([fetchBreaches(), fetchFilterSources()])
      } else {
        toast({
          title: "Refresh taking longer",
          description: "Sync is still running. Refreshing current records.",
        })
        setRefreshStatusText("Refreshing records...")
        await Promise.all([fetchBreaches(), fetchFilterSources()])
      }
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to refresh breached credentials",
        variant: "destructive",
      })
    } finally {
      setIsRefreshing(false)
      setRefreshStatusText(null)
    }
  }, [
    fetchBreaches,
    fetchFilterSources,
    isRefreshing,
    refreshOrgId,
    refreshOrgName,
    toast,
  ])

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-balance">Breached Credentials</h1>
            <p className="text-sm text-muted-foreground">Monitor and manage credential breaches.</p>
          </div>
          <div className="flex gap-2">
            {canRefreshBreaches && (
              <Button
                size="sm"
                variant="outline"
                className="bg-transparent"
                type="button"
                disabled={!canStartRefresh || isRefreshing}
                onClick={handleRefresh}
              >
                {isRefreshing ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="mr-2 h-4 w-4" />
                )}
                {isRefreshing ? "Syncing..." : "Refresh"}
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              className="bg-transparent"
              onClick={() => setIsExportDialogOpen(true)}
            >
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
          </div>
        </div>
        {canRefreshBreaches && (
          <p className="text-xs text-muted-foreground">
            {isRefreshing
              ? refreshStatusText ?? "Syncing breached credentials..."
              : !canStartRefresh
              ? "Select exactly one organization to refresh breached credentials."
              : "Refresh syncs the latest breached-credential data for the selected organization."}
          </p>
        )}
        <CubeXLeaksTabs />
      </div>
      <LeaksExportDialog
        open={isExportDialogOpen}
        onOpenChange={setIsExportDialogOpen}
        title="Export Breached Credentials"
        description="Choose whether to export the current view or the full filtered dataset."
        exportScope={exportScope}
        onExportScopeChange={setExportScope}
        isExporting={isExporting}
        onConfirm={handleExport}
      />

      <Card className="border-border/70 bg-card/70">
        <CardHeader className="space-y-2">
          <CardTitle>Credential Breaches by Source</CardTitle>
          <p className="text-xs text-muted-foreground">Status breakdown by breach source.</p>
        </CardHeader>
        <CardContent>
          {breachTrend.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
              No data available
            </div>
          ) : (
            <ChartContainer
              className="h-56 w-full"
              config={{
                new: { label: "New", color: "#f59e0b" },
                underReview: { label: "Under Review", color: "#38bdf8" },
                falsePositive: { label: "False Positive", color: "#94a3b8" },
                resolved: { label: "Resolved", color: "#22c55e" },
              }}
            >
              <BarChart data={breachTrend}>
                <XAxis 
                  dataKey="source" 
                  tickLine={false} 
                  axisLine={false} 
                  angle={0} 
                  textAnchor="middle"
                  tick={{ fontSize: 13, fill: 'currentColor', fontWeight: 500 }}
                  height={60}
                  interval={0}
                />
                <YAxis tickLine={false} axisLine={false} />
                <RechartsTooltip 
                  content={renderTooltip}
                  cursor={{ fill: 'rgba(0, 0, 0, 0.05)' }}
                  offset={10}
                />
                <Legend />
                <Bar dataKey="new" name="New" fill="var(--color-new)" />
                <Bar dataKey="underReview" name="Under Review" fill="var(--color-underReview)" />
                <Bar dataKey="falsePositive" name="False Positive" fill="var(--color-falsePositive)" />
                <Bar dataKey="resolved" name="Resolved" fill="var(--color-resolved)" />
              </BarChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/70">
        <CardHeader className="space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Breach Records</CardTitle>
              <div className="flex items-center gap-2 mt-1">
                {isLoading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                <p className="text-xs text-muted-foreground">
                  {hasActiveFilters
                    ? `${totalRecords} filtered records`
                    : `${totalRecords} records found`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                placeholder="Search by email, domain, source, or breach ID..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className="h-9 w-56"
              />
              <Select value={datePreset} onValueChange={(value) => setDatePreset(value as LeakDatePreset)}>
                <SelectTrigger className="h-9 w-full md:w-[170px]">
                  <Calendar className="mr-2 h-4 w-4" />
                  <SelectValue placeholder="Leak date">
                    {getLeakDatePresetLabel(datePreset)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All time</SelectItem>
                  <SelectItem value="last24">Last 24 hours</SelectItem>
                  <SelectItem value="last7">Last 7 days</SelectItem>
                  <SelectItem value="last30">Last 30 days</SelectItem>
                  <SelectItem value="last90">Last 90 days</SelectItem>
                  <SelectItem value="last365">Last year</SelectItem>
                  <SelectItem value="custom">Custom range</SelectItem>
                </SelectContent>
              </Select>
              {datePreset === "custom" && (
                <>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">From</span>
                    <Input
                      type="date"
                      value={customStartDate}
                      max={customEndDate || getTodayDateString()}
                      onChange={(event) => setCustomStartDate(event.target.value)}
                      aria-label="Leak date start"
                      className="h-9 w-full md:w-[170px]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">To</span>
                    <Input
                      type="date"
                      value={customEndDate}
                      min={customStartDate || undefined}
                      max={getTodayDateString()}
                      onChange={(event) => setCustomEndDate(event.target.value)}
                      aria-label="Leak date end"
                      className="h-9 w-full md:w-[170px]"
                    />
                  </div>
                </>
              )}
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((status) => (
                    <SelectItem key={status} value={status === "All Status" ? "all" : statusMap[status] || status.toLowerCase()}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <SearchableFilterSelect
                value={sourceFilter} 
                onChange={setSourceFilter}
                options={uniqueSources}
                allLabel="All Sources"
                searchPlaceholder="Search sources..."
                emptyMessage="No source found."
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {hasInvalidDateRange && (
            <p className="mb-4 text-xs text-destructive">
              Start date cannot be after end date.
            </p>
          )}
          {hasActiveFilters && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {searchTerm.trim() && (
                <Badge variant="secondary" className="gap-1 pr-1">
                  Search: {searchTerm.trim()}
                  <button
                    type="button"
                    className="rounded-sm p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                    onClick={() => setSearchTerm("")}
                    aria-label="Clear search filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              {statusFilter !== "all" && (
                <Badge variant="secondary" className="gap-1 pr-1">
                  Status: {statusOptions.find((status) => (status === "All Status" ? "all" : statusMap[status] || status.toLowerCase()) === statusFilter) ?? statusFilter}
                  <button
                    type="button"
                    className="rounded-sm p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                    onClick={() => setStatusFilter("all")}
                    aria-label="Clear status filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              {sourceFilter !== "all" && (
                <Badge variant="secondary" className="gap-1 pr-1">
                  Source: {sourceFilter}
                  <button
                    type="button"
                    className="rounded-sm p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                    onClick={() => setSourceFilter("all")}
                    aria-label="Clear source filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              {datePreset !== "all" && (
                <Badge variant="secondary" className="gap-1 pr-1">
                  Leak date: {datePreset === "custom" ? getLeakDateLabel(effectiveStartDate, effectiveEndDate) : getLeakDatePresetLabel(datePreset)}
                  <button
                    type="button"
                    className="rounded-sm p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                    onClick={() => {
                      setDatePreset("all")
                      setCustomStartDate("")
                      setCustomEndDate("")
                    }}
                    aria-label="Clear leak date filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={clearAllFilters}
              >
                Clear filters
              </Button>
            </div>
          )}
          {canChangeLeakStatus && selectedRows.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-border/70 bg-muted/20 p-3">
              <span className="text-sm text-muted-foreground">
                {selectedRows.length} row{selectedRows.length === 1 ? "" : "s"} selected
              </span>
              <Select
                value={bulkStatus || undefined}
                onValueChange={(value) => setBulkStatus(value as BreachRecord["status"])}
              >
                <SelectTrigger className="h-9 w-[180px]">
                  <SelectValue placeholder="Set status..." />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions
                    .filter((status) => status !== "All Status")
                    .map((status) => {
                      const apiStatus = statusMap[status] || status.toLowerCase()
                      return (
                        <SelectItem key={status} value={apiStatus}>
                          {status}
                        </SelectItem>
                      )
                    })}
                </SelectContent>
              </Select>
              <Button
                type="button"
                size="sm"
                onClick={handleBulkStatusChange}
                disabled={!bulkStatus}
              >
                Apply to selected
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSelectedRows([])
                  setBulkStatus("")
                }}
              >
                Clear selection
              </Button>
            </div>
          )}
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <p className="text-muted-foreground">Loading breaches...</p>
              </div>
            </div>
          ) : error ? (
            <div className="flex items-center justify-center py-12">
              <p className="text-destructive">Error: {error}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={allVisibleSelected}
                        onCheckedChange={handleSelectAll}
                        aria-label="Select all breach records"
                      />
                    </TableHead>
                    <TableHead 
                      className="cursor-pointer hover:bg-muted/50 select-none"
                      onClick={() => handleSort("Breach ID")}
                    >
                      <div className="flex items-center gap-1">
                        Breach ID
                        {sortColumn === "Breach ID" ? (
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
                      onClick={() => handleSort("Email")}
                    >
                      <div className="flex items-center gap-1">
                        Email
                        {sortColumn === "Email" ? (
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
                    <TableHead />
                    <TableHead>Password</TableHead>
                    <TableHead 
                      className="cursor-pointer hover:bg-muted/50 select-none"
                      onClick={() => handleSort("Source")}
                    >
                      <div className="flex items-center gap-1">
                        Source
                        {sortColumn === "Source" ? (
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
                    <TableHead>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayData.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                        No breaches found
                      </TableCell>
                    </TableRow>
                  ) : (
                    displayData.map((record) => {
                      const isPasswordVisible = showPasswords[record.breach_id]
                      const isUpdating = updatingStatusIds[record.breach_id]
                      return (
                        <TableRow key={record.breach_id} className="hover:bg-muted/30">
                          <TableCell>
                            <Checkbox
                              checked={selectedRows.includes(record.breach_id)}
                              onCheckedChange={(checked) => handleRowSelect(record.breach_id, checked as boolean)}
                              aria-label={`Select ${record.breach_id}`}
                            />
                          </TableCell>
                          <TableCell className="font-medium text-foreground">{record.breach_id}</TableCell>
                          <TableCell>{record.email}</TableCell>
                          <TableCell>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  className="text-muted-foreground hover:text-foreground"
                                  onClick={() => handleCopy(record.email)}
                                >
                                  <Copy className="h-4 w-4" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent>Copy email</TooltipContent>
                            </Tooltip>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs">
                                {isPasswordVisible ? record.password : "••••••••"}
                              </span>
                              <button
                                type="button"
                                className="text-muted-foreground hover:text-foreground"
                                onClick={() => togglePasswordVisibility(record.breach_id)}
                              >
                                {isPasswordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </button>
                            </div>
                          </TableCell>
                          <TableCell>{record.source}</TableCell>
                          <TableCell>
                            {canChangeLeakStatus ? (
                              <Select
                                value={record.status}
                                onValueChange={(value) => handleStatusChange(record.breach_id, value)}
                                disabled={isUpdating}
                              >
                                <SelectTrigger className="h-8 w-[140px]">
                                  <SelectValue>
                                    {isUpdating ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      reverseStatusMap[record.status] || record.status
                                    )}
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {statusOptions
                                    .filter((status) => status !== "All Status")
                                    .map((status) => {
                                      const apiStatus = statusMap[status] || status.toLowerCase()
                                      return (
                                        <SelectItem key={status} value={apiStatus}>
                                          {status}
                                        </SelectItem>
                                      )
                                    })}
                                </SelectContent>
                              </Select>
                            ) : (
                              <span className="text-sm">
                                {reverseStatusMap[record.status] || record.status}
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Button
                              size="sm"
                              variant="outline"
                              className="bg-transparent"
                              onClick={() => openDetails(record)}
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
          )}

          {totalRecords > 0 && (
            <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-4">
                <span>
                  {hasActiveFilters
                    ? `Showing ${showingFrom}-${showingTo} of ${totalRecords} filtered records`
                    : totalRecords === 0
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
                    disabled={currentPage <= 1 || isLoading}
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
                    disabled={
                      (currentPage >= totalPages || totalRecords === 0)
                      || isLoading
                    }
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

      {selectedBreach && (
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
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-border p-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Breach Record</p>
                <p className="mt-2 text-lg font-semibold text-foreground">{selectedBreach.breach_id}</p>
                <p className="text-xs text-muted-foreground">
                  {selectedBreach.domain} • {selectedBreach.date}
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsDrawerOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <div className="space-y-3">
                <p className="text-sm font-semibold text-foreground">Basic Information</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { label: "Email", value: selectedBreach.email },
                    {
                      label: "Password",
                      value: drawerPasswordVisible ? selectedBreach.password : "••••••••",
                      isPassword: true,
                    },
                    { label: "Source", value: selectedBreach.source },
                    { label: "Domain", value: selectedBreach.domain },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg border border-border/70 bg-muted/10 p-3">
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">{item.value}</span>
                        {item.isPassword && (
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-foreground"
                            onClick={() => setDrawerPasswordVisible((prev) => !prev)}
                          >
                            {drawerPasswordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Date</p>
                    <p className="mt-2 text-sm font-semibold text-foreground">{selectedBreach.date}</p>
                  </div>
                  <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Status</p>
                    {canChangeLeakStatus ? (
                    <Select
                      value={selectedBreach.status}
                      onValueChange={(value) => handleStatusChange(selectedBreach.breach_id, value)}
                      disabled={updatingStatusIds[selectedBreach.breach_id]}
                    >
                      <SelectTrigger className="mt-2 h-9 w-full">
                        <SelectValue>
                          {updatingStatusIds[selectedBreach.breach_id] ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            reverseStatusMap[selectedBreach.status] || selectedBreach.status
                          )}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {statusOptions
                          .filter((status) => status !== "All Status")
                          .map((status) => {
                            const apiStatus = statusMap[status] || status.toLowerCase()
                            return (
                              <SelectItem key={status} value={apiStatus}>
                                {status}
                              </SelectItem>
                            )
                          })}
                      </SelectContent>
                    </Select>
                    ) : (
                      <p className="mt-2 text-sm text-foreground">
                        {reverseStatusMap[selectedBreach.status] || selectedBreach.status}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-foreground">Raw JSON Details</p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-transparent"
                    onClick={handleCopyJson}
                  >
                    {jsonCopied ? (
                      <>
                        <Check className="mr-2 h-4 w-4" />
                        Copied
                      </>
                    ) : (
                      <>
                        <FileJson className="mr-2 h-4 w-4" />
                        Copy JSON
                      </>
                    )}
                  </Button>
                </div>
                <pre className="max-h-[500px] overflow-auto rounded-lg border border-border/70 bg-muted/10 p-3 text-xs text-foreground">
                  {JSON.stringify(selectedBreach.details, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
        </>
      )}
    </div>
  )
}
