"use client"

import { Fragment, useEffect, useMemo, useState, useCallback, useRef } from "react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useToast } from "@/components/ui/use-toast"
import { CubeXLeaksTabs } from "@/components/cubex-leaks-tabs"
import { Progress } from "@/components/ui/progress"
import { LeaksExportDialog, type LeakExportScope } from "@/components/leaks-export-dialog"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useCubeXRbac } from "@/hooks/use-cubex-rbac"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { getOrgIdsToFetch } from "@/lib/cubex-org-ids"
import { cn } from "@/lib/utils"
import { Copy, Eye, EyeOff, ShieldAlert, User, Users, X, RefreshCw, Loader2, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Download, ArrowUp, ArrowDown, ArrowUpDown, Calendar } from "lucide-react"
import { SearchableFilterSelect } from "@/components/searchable-filter-select"
import { infostealerService, type InfostealerGroupSortField, type InfostealerSortField } from "./services/infostealer-service"
import { InfostealerGroup, InfostealerLog, InfostealerType } from "@/types/leaks"
import { store } from "@/store"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { buildExportTimestamp, exportLeakRowsToXlsx } from "./utils/export-leaks"


const statusOptions = ["All Status", "New", "Investigating", "False Positive", "Mitigated"]
const categoryMap: Record<string, InfostealerType> = {
  "Employees": "EMPLOYEE",
  "Third Party": "THIRD_PARTY",
  "Customers": "CUSTOMER",
}
const reverseCategoryMap: Record<InfostealerType, string> = {
  "EMPLOYEE": "Employees",
  "THIRD_PARTY": "Third Party",
  "CUSTOMER": "Customers",
}

type LeakDatePreset = "all" | "last24" | "last7" | "last30" | "last90" | "last365" | "custom"
type InfostealerViewMode = "grouped" | "raw"
type InfostealerExportKind = "grouped_summary" | "raw_events"
type InfostealerSortColumn = "ID" | "URL" | "Username" | "Status" | "Date"
type InfostealerGroupSortColumn = "Username" | "Total Hits" | "Risk Level" | "First Seen" | "Last Seen"

type GroupHistoryState = {
  items: InfostealerLog[]
  total: number
  page: number
  pageSize: number
  isLoading: boolean
  error?: string
}

const INFOSTEALER_BACKEND_SORT_FIELDS: Partial<Record<InfostealerSortColumn, InfostealerSortField>> = {
  ID: "id",
  Date: "date",
}

const INFOSTEALER_GROUP_BACKEND_SORT_FIELDS: Record<InfostealerGroupSortColumn, InfostealerGroupSortField> = {
  Username: "identifier",
  "Total Hits": "totalHits",
  "Risk Level": "riskLevel",
  "First Seen": "firstSeen",
  "Last Seen": "lastSeen",
}

const GROUP_HISTORY_PAGE_SIZE = 25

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

export default function LeaksPage() {
  const { toast } = useToast()
  const { theme } = useTheme()
  const { selectedOrganizations } = useThreatHubUI()
  const { organizations } = useOrganizations()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const { canRescanLeaks, canChangeLeakStatus } = useCubeXRbac()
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

  // State for data
  const [logs, setLogs] = useState<InfostealerLog[]>([])
  const [groups, setGroups] = useState<InfostealerGroup[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isGroupsLoading, setIsGroupsLoading] = useState(true)
  const [counts, setCounts] = useState<Record<InfostealerType, number>>({
    EMPLOYEE: 0,
    THIRD_PARTY: 0,
    CUSTOMER: 0,
  })
  const [page, setPage] = useState(1)
  const [totalRecords, setTotalRecords] = useState(0)
  const [totalGroupedRecords, setTotalGroupedRecords] = useState(0)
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
  const [viewMode, setViewMode] = useState<InfostealerViewMode>("grouped")
  const [selectedCategory, setSelectedCategory] = useState<InfostealerType>("EMPLOYEE")
  const [searchTerm, setSearchTerm] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<InfostealerLog["status"] | "all">("all")
  const [domainFilter, setDomainFilter] = useState<string>("all")
  const [datePreset, setDatePreset] = useState<LeakDatePreset>("all")
  const [customStartDate, setCustomStartDate] = useState("")
  const [customEndDate, setCustomEndDate] = useState("")
  const [availableDomains, setAvailableDomains] = useState<string[]>([])
  const [selectedRows, setSelectedRows] = useState<string[]>([])
  const [bulkStatus, setBulkStatus] = useState<InfostealerLog["status"] | "">("")
  const [selectedLog, setSelectedLog] = useState<InfostealerLog | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({})
  const [drawerPasswordVisible, setDrawerPasswordVisible] = useState(false)
  const [updatingStatusIds, setUpdatingStatusIds] = useState<Record<string, boolean>>({})
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [exportScope, setExportScope] = useState<LeakExportScope>("current_view")
  const [exportKind, setExportKind] = useState<InfostealerExportKind>("grouped_summary")
  const [exportCategories, setExportCategories] = useState<InfostealerType[]>(["EMPLOYEE"])
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})
  const [groupHistories, setGroupHistories] = useState<Record<string, GroupHistoryState>>({})
  const [updatingGroupIds, setUpdatingGroupIds] = useState<Record<string, boolean>>({})
  /** 0–100 when known, null = indeterminate. Set to 100 when job reports "finished". */
  const [populateProgress, setPopulateProgress] = useState<number | null>(null)
  /** Counts from status response (total, employees, thirdParty, customers) for progress display. */
  const [populateCounts, setPopulateCounts] = useState<{ total?: number; employees?: number; thirdParty?: number; customers?: number } | null>(null)

  // Sorting state
  const [sortColumn, setSortColumn] = useState<InfostealerSortColumn>("Date")
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc")
  const [groupSortColumn, setGroupSortColumn] = useState<InfostealerGroupSortColumn>("Last Seen")
  const [groupSortDirection, setGroupSortDirection] = useState<"asc" | "desc">("desc")
  const backendSortField = INFOSTEALER_BACKEND_SORT_FIELDS[sortColumn]
  const groupBackendSortField = INFOSTEALER_GROUP_BACKEND_SORT_FIELDS[groupSortColumn]
  
  const fetchingRef = useRef(false)
  const groupFetchingRef = useRef(false)

  // Debounce search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim())
    }, 300)
    return () => clearTimeout(handler)
  }, [searchTerm])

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

  // Fetch logs function
  const fetchLogs = useCallback(async () => {
    if (fetchingRef.current || orgsToFetch.length === 0) {
      return
    }

    if (hasInvalidDateRange) {
      setLogs([])
      setTotalRecords(0)
      setIsLoading(false)
      return
    }

    fetchingRef.current = true
    setIsLoading(true)
    
    try {
      const response = await infostealerService.getLogs({
        type: selectedCategory,
        page,
        limit: pageSize,
        status: statusFilter,
        search: debouncedSearch,
        domain: domainFilter !== "all" ? domainFilter : undefined,
        startDate: effectiveStartDate || undefined,
        endDate: effectiveEndDate || undefined,
        sort: backendSortField,
        order: backendSortField ? sortDirection : undefined,
        orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(','),
      })

      setLogs(response.items)
      setPage(response.page || 1)
      setTotalRecords(response.total ?? 0)
      
    } catch (error) {
      console.error("Failed to fetch logs:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to fetch logs",
        variant: "destructive",
      })
      setLogs([])
      setTotalRecords(0)
    } finally {
      setIsLoading(false)
      fetchingRef.current = false
    }
  }, [backendSortField, debouncedSearch, domainFilter, effectiveEndDate, effectiveStartDate, hasInvalidDateRange, orgsToFetch, page, pageSize, selectedCategory, sortDirection, statusFilter, toast, useAllOrgReadMode])

  const fetchGroups = useCallback(async () => {
    if (groupFetchingRef.current || orgsToFetch.length === 0) {
      return
    }

    if (hasInvalidDateRange) {
      setGroups([])
      setTotalGroupedRecords(0)
      setIsGroupsLoading(false)
      return
    }

    groupFetchingRef.current = true
    setIsGroupsLoading(true)

    try {
      const response = await infostealerService.getGroupedLogs({
        type: selectedCategory,
        page,
        limit: pageSize,
        status: statusFilter,
        search: debouncedSearch,
        domain: domainFilter !== "all" ? domainFilter : undefined,
        startDate: effectiveStartDate || undefined,
        endDate: effectiveEndDate || undefined,
        sort: groupBackendSortField,
        order: groupSortDirection,
        orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(","),
      })

      setGroups(response.items)
      setPage(response.page || 1)
      setTotalGroupedRecords(response.total ?? 0)
    } catch (error) {
      console.error("Failed to fetch grouped logs:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to fetch grouped logs",
        variant: "destructive",
      })
      setGroups([])
      setTotalGroupedRecords(0)
    } finally {
      setIsGroupsLoading(false)
      groupFetchingRef.current = false
    }
  }, [debouncedSearch, domainFilter, effectiveEndDate, effectiveStartDate, groupBackendSortField, groupSortDirection, hasInvalidDateRange, orgsToFetch, page, pageSize, selectedCategory, statusFilter, toast, useAllOrgReadMode])

  // Fetch summary counts function
  const fetchSummary = useCallback(async () => {
    if (orgsToFetch.length === 0) {
      return
    }

    try {
      if (useAllOrgReadMode) {
        const summary = await infostealerService.getSummary()
        setCounts(summary)
      } else {
        // Fetch summaries for all selected organizations separately and aggregate counts
        const summaryPromises = orgsToFetch.map(orgId =>
          infostealerService.getSummary(orgId).catch(() => ({
            EMPLOYEE: 0,
            THIRD_PARTY: 0,
            CUSTOMER: 0,
          }))
        )

        const summaries = await Promise.all(summaryPromises)

        const aggregatedCounts = summaries.reduce((acc, summary) => {
          acc.EMPLOYEE += summary.EMPLOYEE || 0
          acc.THIRD_PARTY += summary.THIRD_PARTY || 0
          acc.CUSTOMER += summary.CUSTOMER || 0
          return acc
        }, { EMPLOYEE: 0, THIRD_PARTY: 0, CUSTOMER: 0 })

        setCounts(aggregatedCounts)
      }
    } catch (error) {
      console.error("Failed to load summary:", error)
      setCounts({
        EMPLOYEE: 0,
        THIRD_PARTY: 0,
        CUSTOMER: 0,
      })
    }
  }, [orgsToFetch, useAllOrgReadMode])

  const fetchFilterDomains = useCallback(async () => {
    if (orgsToFetch.length === 0) {
      setAvailableDomains([])
      return
    }

    try {
      let domains: string[] = []

      if (useAllOrgReadMode) {
        domains = await infostealerService.getFilterDomains(selectedCategory)
      } else {
        const responses = await Promise.all(
          orgsToFetch.map((orgId) => infostealerService.getFilterDomains(selectedCategory, orgId).catch(() => []))
        )
        domains = Array.from(new Set(responses.flat()))
      }

      setAvailableDomains(domains)
    } catch (error) {
      console.error("Failed to load domains filter:", error)
      setAvailableDomains([])
    }
  }, [orgsToFetch, selectedCategory, useAllOrgReadMode])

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

  // Reset page when page size changes
  useEffect(() => {
    setPage(1)
    setPageInput("1")
  }, [pageSize])

  // Fetch logs whenever filters change or org changes
  useEffect(() => {
    if (viewMode === "raw" && orgsToFetch.length > 0) {
      fetchLogs()
    }
  }, [viewMode, orgsToFetch, selectedCategory, page, pageSize, statusFilter, debouncedSearch, domainFilter, effectiveStartDate, effectiveEndDate, fetchLogs])

  useEffect(() => {
    if (viewMode === "grouped" && orgsToFetch.length > 0) {
      fetchGroups()
    }
  }, [viewMode, orgsToFetch, selectedCategory, page, pageSize, statusFilter, debouncedSearch, domainFilter, effectiveStartDate, effectiveEndDate, groupSortColumn, groupSortDirection, fetchGroups])

  // Fetch summary on mount and when org changes
  useEffect(() => {
    if (orgsToFetch.length > 0) {
      fetchSummary()
    }
  }, [orgsToFetch, fetchSummary])

  useEffect(() => {
    fetchFilterDomains()
  }, [fetchFilterDomains])

  // Reset page when filters change
  useEffect(() => {
    setPage(1)
    setPageInput("1")
  }, [searchTerm, selectedCategory, statusFilter, domainFilter, effectiveStartDate, effectiveEndDate, orgsToFetch, viewMode])

  // Sync pageInput with page when page changes externally
  useEffect(() => {
    setPageInput(String(page))
  }, [page])

  const handleCategorySelect = (type: InfostealerType) => {
    setSelectedCategory(type)
    setPage(1)
    setPageInput("1")
    setVisiblePasswords({})
    setExpandedGroups({})
    setGroupHistories({})
  }

  const handlePageInputChange = (value: string) => {
    setPageInput(value)
  }

  const handlePageInputSubmit = () => {
    const pageNum = parseInt(pageInput, 10)
    const recordsForPagination = viewMode === "grouped" ? totalGroupedRecords : totalRecords
    const totalPages = Math.max(1, Math.ceil(recordsForPagination / pageSize))
    if (pageNum >= 1 && pageNum <= totalPages && !isNaN(pageNum)) {
      setPage(pageNum)
    } else {
      setPageInput(String(page))
    }
  }

  const handlePageInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handlePageInputSubmit()
      e.currentTarget.blur()
    }
  }

  const handleStatusChange = async (id: InfostealerLog["id"], newStatus: InfostealerLog["status"]) => {
    if (!canChangeLeakStatus) return
    const previousLogs = [...logs]
    const previousGroups = [...groups]
    const previousGroupHistories = groupHistories
    const previousSelectedLog = selectedLog
    const cacheKey = String(id)

    // Optimistic update
    setLogs(prev => prev.map(log => String(log.id) === String(id) ? { ...log, status: newStatus } : log))
    setGroups((prev) =>
      prev.map((group) =>
        String(group.latestRecord.id) === String(id)
          ? { ...group, latestRecord: { ...group.latestRecord, status: newStatus } }
          : group
      )
    )
    setGroupHistories((prev) => {
      const next: Record<string, GroupHistoryState> = {}
      Object.entries(prev).forEach(([identifier, history]) => {
        next[identifier] = {
          ...history,
          items: history.items.map((log) => (String(log.id) === String(id) ? { ...log, status: newStatus } : log)),
        }
      })
      return next
    })
    if (selectedLog && String(selectedLog.id) === String(id)) {
      setSelectedLog(prev => prev ? { ...prev, status: newStatus } : null)
    }

    setUpdatingStatusIds(prev => ({ ...prev, [cacheKey]: true }))

    try {
      await infostealerService.updateStatus(id, newStatus)
      toast({ title: "Status updated", description: `Status set to ${newStatus}.` })
      
      // Clear summary cache and refetch to update counts
      // The cache key format is "GET:/info-stealer/summary?orgId=..."
      if (orgsToFetch.length > 0) {
        store.dispatch(clearCacheByPattern({ pattern: '/info-stealer/summary' }))
        store.dispatch(clearCacheByPattern({ pattern: "/cubex/info-stealer/groups" }))
        // Refetch summary to get updated counts
        await fetchSummary()
      }
    } catch (error) {
      console.error("Failed to update status:", error)
      // Revert on error
      setLogs(previousLogs)
      setGroups(previousGroups)
      setGroupHistories(previousGroupHistories)
      setSelectedLog(previousSelectedLog)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update status",
        variant: "destructive",
      })
    } finally {
      setUpdatingStatusIds(prev => ({ ...prev, [cacheKey]: false }))
    }
  }

  const fetchGroupHistory = useCallback(async (identifier: string, historyPage = 1) => {
    setGroupHistories((prev) => ({
      ...prev,
      [identifier]: {
        items: prev[identifier]?.items ?? [],
        total: prev[identifier]?.total ?? 0,
        page: historyPage,
        pageSize: GROUP_HISTORY_PAGE_SIZE,
        isLoading: true,
      },
    }))

    try {
      const response = await infostealerService.getGroupRecords(identifier, {
        type: selectedCategory,
        page: historyPage,
        limit: GROUP_HISTORY_PAGE_SIZE,
        status: statusFilter,
        search: debouncedSearch,
        domain: domainFilter !== "all" ? domainFilter : undefined,
        startDate: effectiveStartDate || undefined,
        endDate: effectiveEndDate || undefined,
        sort: "date",
        order: "desc",
        orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(","),
      })

      setGroupHistories((prev) => ({
        ...prev,
        [identifier]: {
          items: response.items,
          total: response.total,
          page: response.page,
          pageSize: response.pageSize,
          isLoading: false,
        },
      }))
    } catch (error) {
      setGroupHistories((prev) => ({
        ...prev,
        [identifier]: {
          items: prev[identifier]?.items ?? [],
          total: prev[identifier]?.total ?? 0,
          page: historyPage,
          pageSize: GROUP_HISTORY_PAGE_SIZE,
          isLoading: false,
          error: error instanceof Error ? error.message : "Failed to load historical records",
        },
      }))
    }
  }, [debouncedSearch, domainFilter, effectiveEndDate, effectiveStartDate, orgsToFetch, selectedCategory, statusFilter, useAllOrgReadMode])

  const toggleGroupExpansion = useCallback((identifier: string) => {
    const willOpen = !expandedGroups[identifier]
    setExpandedGroups((prev) => ({ ...prev, [identifier]: willOpen }))
    if (willOpen && !groupHistories[identifier]) {
      fetchGroupHistory(identifier, 1)
    }
  }, [expandedGroups, fetchGroupHistory, groupHistories])

  const handleGroupStatusChange = useCallback(async (identifier: string, newStatus: InfostealerLog["status"]) => {
    if (!canChangeLeakStatus) return
    const previousGroups = [...groups]
    const previousGroupHistories = groupHistories
    const previousSelectedLog = selectedLog

    setGroups((prev) =>
      prev.map((group) =>
        group.identifier === identifier
          ? { ...group, latestRecord: { ...group.latestRecord, status: newStatus } }
          : group
      )
    )
    setGroupHistories((prev) => {
      if (!prev[identifier]) {
        return prev
      }
      return {
        ...prev,
        [identifier]: {
          ...prev[identifier],
          items: prev[identifier].items.map((log) => ({ ...log, status: newStatus })),
        },
      }
    })
    if (selectedLog && selectedLog.username === identifier) {
      setSelectedLog((prev) => (prev ? { ...prev, status: newStatus } : null))
    }
    setUpdatingGroupIds((prev) => ({ ...prev, [identifier]: true }))

    try {
      await infostealerService.updateGroupStatus(identifier, newStatus, {
        type: selectedCategory,
        orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(","),
      })
      store.dispatch(clearCacheByPattern({ pattern: "/info-stealer" }))
      store.dispatch(clearCacheByPattern({ pattern: "/cubex/info-stealer/groups" }))
      await Promise.all([fetchSummary(), fetchGroups()])
      toast({ title: "Group status updated", description: `Updated all current hits for ${identifier} to ${newStatus}.` })
    } catch (error) {
      setGroups(previousGroups)
      setGroupHistories(previousGroupHistories)
      setSelectedLog(previousSelectedLog)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update grouped status",
        variant: "destructive",
      })
    } finally {
      setUpdatingGroupIds((prev) => ({ ...prev, [identifier]: false }))
    }
  }, [canChangeLeakStatus, fetchGroups, fetchSummary, groupHistories, groups, orgsToFetch, selectedCategory, selectedLog, toast, useAllOrgReadMode])

  const handleBulkStatusChange = useCallback(async () => {
    if (!canChangeLeakStatus || !bulkStatus || selectedRows.length === 0) {
      return
    }

    if (viewMode === "grouped") {
      const identifiersToUpdate = [...selectedRows]
      const previousGroups = [...groups]
      const previousGroupHistories = groupHistories
      const previousSelectedLog = selectedLog

      setGroups((prev) =>
        prev.map((group) =>
          identifiersToUpdate.includes(group.identifier)
            ? { ...group, latestRecord: { ...group.latestRecord, status: bulkStatus } }
            : group
        )
      )
      setGroupHistories((prev) => {
        const next = { ...prev }
        identifiersToUpdate.forEach((identifier) => {
          if (next[identifier]) {
            next[identifier] = {
              ...next[identifier],
              items: next[identifier].items.map((log) => ({ ...log, status: bulkStatus })),
            }
          }
        })
        return next
      })
      setUpdatingGroupIds((prev) => {
        const next = { ...prev }
        identifiersToUpdate.forEach((identifier) => {
          next[identifier] = true
        })
        return next
      })

      try {
        await infostealerService.bulkUpdateGroupStatus({
          identifiers: identifiersToUpdate,
          status: bulkStatus,
          type: selectedCategory,
          orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(","),
        })
        store.dispatch(clearCacheByPattern({ pattern: "/info-stealer" }))
        store.dispatch(clearCacheByPattern({ pattern: "/cubex/info-stealer/groups" }))
        await Promise.all([fetchSummary(), fetchGroups()])
        toast({
          title: "Group statuses updated",
          description: `Updated ${identifiersToUpdate.length} grouped username${identifiersToUpdate.length === 1 ? "" : "s"} to ${bulkStatus}.`,
        })
        setSelectedRows([])
        setBulkStatus("")
      } catch (error) {
        setGroups(previousGroups)
        setGroupHistories(previousGroupHistories)
        setSelectedLog(previousSelectedLog)
        toast({
          title: "Bulk update failed",
          description: error instanceof Error ? error.message : "Failed to update selected grouped statuses",
          variant: "destructive",
        })
      } finally {
        setUpdatingGroupIds((prev) => {
          const next = { ...prev }
          identifiersToUpdate.forEach((identifier) => {
            next[identifier] = false
          })
          return next
        })
      }
      return
    }

    const selectedSet = new Set(selectedRows)
    const previousLogs = [...logs]
    const previousSelectedLog = selectedLog
    const selectedLogs = logs.filter((log) => selectedSet.has(String(log.id)))

    if (selectedLogs.length === 0) {
      return
    }

    const idsToUpdate = selectedLogs.map((log) => String(log.id))
    const previousStatusById = new Map(selectedLogs.map((log) => [String(log.id), log.status]))

    setLogs((prev) =>
      prev.map((log) => (selectedSet.has(String(log.id)) ? { ...log, status: bulkStatus } : log))
    )
    if (selectedLog && selectedSet.has(String(selectedLog.id))) {
      setSelectedLog((prev) => (prev ? { ...prev, status: bulkStatus } : null))
    }
    setUpdatingStatusIds((prev) => {
      const next = { ...prev }
      idsToUpdate.forEach((id) => {
        next[id] = true
      })
      return next
    })

    try {
      const results = await Promise.allSettled(
        selectedLogs.map((log) => infostealerService.updateStatus(log.id, bulkStatus))
      )
      const failedIds = results
        .map((result, index) => (result.status === "rejected" ? idsToUpdate[index] : null))
        .filter((id): id is string => id != null)
      const successfulCount = results.length - failedIds.length

      if (failedIds.length > 0) {
        const failedIdSet = new Set(failedIds)
        setLogs((prev) =>
          prev.map((log) => {
            const logId = String(log.id)
            if (!failedIdSet.has(logId)) {
              return log
            }
            return {
              ...log,
              status: previousStatusById.get(logId) ?? log.status,
            }
          })
        )
        if (selectedLog && failedIdSet.has(String(selectedLog.id))) {
          setSelectedLog((prev) =>
            prev
              ? {
                  ...prev,
                  status: previousStatusById.get(String(prev.id)) ?? prev.status,
                }
              : null
          )
        }
      }

      if (successfulCount > 0 && orgsToFetch.length > 0) {
        store.dispatch(clearCacheByPattern({ pattern: "/info-stealer/summary" }))
        await fetchSummary()
      }

      if (failedIds.length === 0) {
        toast({
          title: "Statuses updated",
          description: `Updated ${selectedLogs.length} infostealer record${selectedLogs.length === 1 ? "" : "s"} to ${bulkStatus}.`,
        })
        setSelectedRows([])
        setBulkStatus("")
        return
      }

      if (successfulCount > 0) {
        setSelectedRows(failedIds)
        toast({
          title: "Bulk update partially completed",
          description: `Updated ${successfulCount} infostealer record${successfulCount === 1 ? "" : "s"}, ${failedIds.length} failed.`,
          variant: "destructive",
        })
      } else {
        setLogs(previousLogs)
        setSelectedLog(previousSelectedLog)
        toast({
          title: "Bulk update failed",
          description: "Failed to update selected statuses",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Failed to bulk update status:", error)
      setLogs(previousLogs)
      setSelectedLog(previousSelectedLog)
      toast({
        title: "Bulk update failed",
        description: error instanceof Error ? error.message : "Failed to update selected statuses",
        variant: "destructive",
      })
    } finally {
      setUpdatingStatusIds((prev) => {
        const next = { ...prev }
        idsToUpdate.forEach((id) => {
          next[id] = false
        })
        return next
      })
    }
  }, [bulkStatus, canChangeLeakStatus, fetchGroups, fetchSummary, groupHistories, groups, logs, orgsToFetch, selectedCategory, selectedLog, selectedRows, toast, useAllOrgReadMode, viewMode])

  const togglePasswordVisibility = (log: InfostealerLog) => {
    if (!log.password) return
    const cacheKey = String(log.id)
    setVisiblePasswords(prev => ({
      ...prev,
      [cacheKey]: !prev[cacheKey],
    }))
  }

  const POLL_INTERVAL_MS = 3000
  const MAX_POLL_MS = 10 * 60 * 1000 // 10 min
  const MAX_CONSECUTIVE_ERRORS = 3

  const handleRefresh = async () => {
    if (orgsToFetch.length === 0 || isRefreshing) {
      return
    }

    setIsRefreshing(true)
    try {
      const orgIdToPopulate = orgsToFetch[0]
      const result = await infostealerService.populateLogs(orgIdToPopulate)
      const orgName = organizations.find(o => o.id === orgIdToPopulate)?.name || orgIdToPopulate
      const jobId = result.jobId

      if (jobId) {
        setPopulateProgress(null)
        setPopulateCounts(null)
        toast({ title: "Refreshing", description: "Populating infostealer logs…" })
        const start = Date.now()
        let pollResult: "done" | "failed" | "timeout" | "error" = "timeout"
        let consecutiveErrors = 0
        while (Date.now() - start < MAX_POLL_MS) {
          const res = await infostealerService.getPopulateStatus(jobId)
          const status = res.data?.status ?? (res.data as any)?.data?.status
          const data = res.data as { total?: number; employees?: number; thirdParty?: number; customers?: number; progress?: number } | undefined
          if (data?.progress != null && data.progress >= 0 && data.progress <= 100) {
            setPopulateProgress(data.progress)
          }
          if (data && (data.total != null || data.employees != null || data.thirdParty != null || data.customers != null)) {
            setPopulateCounts({
              total: data.total,
              employees: data.employees,
              thirdParty: data.thirdParty,
              customers: data.customers,
            })
          }

          if (res.status === 404) {
            setPopulateProgress(100)
            pollResult = "done"
            break
          }
          if (res.error && res.status !== 404) {
            consecutiveErrors += 1
            if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
              pollResult = "error"
              break
            }
            await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS))
            continue
          }
          consecutiveErrors = 0

          if (status === "finished") {
            setPopulateProgress(100)
            pollResult = "done"
            break
          }
          if (status === "failed") {
            pollResult = "failed"
            break
          }
          // Any other terminal status (e.g. "completed", "success") treat as done
          if (status && status !== "running") {
            setPopulateProgress(100)
            pollResult = "done"
            break
          }
          await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS))
        }
        // Clear logs and summary cache so refetch returns fresh data (not pre-populate cache)
        store.dispatch(clearCacheByPattern({ pattern: "/info-stealer" }))
        store.dispatch(clearCacheByPattern({ pattern: "/cubex/info-stealer/groups" }))
        if (pollResult === "done") {
          await Promise.all([viewMode === "grouped" ? fetchGroups() : fetchLogs(), fetchSummary()])
          toast({ title: "Refresh complete", description: `Data updated for ${orgName}.` })
        } else if (pollResult === "failed") {
          toast({
            title: "Refresh failed",
            description: "Population job failed.",
            variant: "destructive",
          })
        } else if (pollResult === "error") {
          toast({
            title: "Refresh status check failed",
            description: "Could not verify job status. Refreshing list anyway.",
            variant: "destructive",
          })
          await Promise.all([viewMode === "grouped" ? fetchGroups() : fetchLogs(), fetchSummary()])
        } else {
          toast({
            title: "Refresh taking longer",
            description: "Data may still be updating. Refreshing list.",
          })
          await Promise.all([viewMode === "grouped" ? fetchGroups() : fetchLogs(), fetchSummary()])
        }
      } else {
        const message =
          result.message?.replace(
            new RegExp(`organization ${result.org_id ?? ""}`, "gi"),
            `organization ${orgName}`
          ) ?? `Population process started for organization ${orgName}. This may take several minutes.`
        toast({ title: "Refresh started", description: message })
        setTimeout(() => {
          if (viewMode === "grouped") {
            fetchGroups()
          } else {
            fetchLogs()
          }
          fetchSummary()
        }, 2000)
      }
    } catch (error) {
      console.error("Failed to populate logs:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to populate logs",
        variant: "destructive",
      })
    } finally {
      setIsRefreshing(false)
      setPopulateProgress(null)
      setPopulateCounts(null)
    }
  }

  const sortLogsForCurrentSettings = useCallback((inputLogs: InfostealerLog[]) => {
    const sorted = [...inputLogs]

    sorted.sort((a, b) => {
      let comparison = 0

      switch (sortColumn) {
        case "ID": {
          const idA = String(a.id || "").toLowerCase()
          const idB = String(b.id || "").toLowerCase()
          comparison = idA.localeCompare(idB)
          break
        }
        case "URL": {
          const urlA = (a.url || "").toLowerCase()
          const urlB = (b.url || "").toLowerCase()
          comparison = urlA.localeCompare(urlB)
          break
        }
        case "Username": {
          const usernameA = (a.username || "").toLowerCase()
          const usernameB = (b.username || "").toLowerCase()
          comparison = usernameA.localeCompare(usernameB)
          break
        }
        case "Status": {
          const statusA = (a.status || "").toLowerCase()
          const statusB = (b.status || "").toLowerCase()
          comparison = statusA.localeCompare(statusB)
          break
        }
        case "Date": {
          let dateA: Date
          let dateB: Date

          try {
            dateA = a.date ? new Date(a.date) : new Date(0)
          } catch {
            dateA = new Date(0)
          }

          try {
            dateB = b.date ? new Date(b.date) : new Date(0)
          } catch {
            dateB = new Date(0)
          }

          comparison = dateA.getTime() - dateB.getTime()
          break
        }
      }

      return sortDirection === "asc" ? comparison : -comparison
    })

    return sorted
  }, [sortColumn, sortDirection])

  const getRowsInCurrentSortOrder = useCallback((inputLogs: InfostealerLog[]) => {
    if (backendSortField) {
      return inputLogs
    }

    return sortLogsForCurrentSettings(inputLogs)
  }, [backendSortField, sortLogsForCurrentSettings])

  const fetchInfostealerPageForExport = useCallback(async (type: InfostealerType, pageToFetch: number, limit: number) => {
    const response = await infostealerService.getLogs({
      type,
      page: pageToFetch,
      limit,
      status: statusFilter,
      search: debouncedSearch,
      domain: domainFilter !== "all" ? domainFilter : undefined,
      startDate: effectiveStartDate || undefined,
      endDate: effectiveEndDate || undefined,
      sort: backendSortField,
      order: backendSortField ? sortDirection : undefined,
      orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(","),
    })
    return response
  }, [backendSortField, debouncedSearch, domainFilter, effectiveEndDate, effectiveStartDate, orgsToFetch, sortDirection, statusFilter, useAllOrgReadMode])

  const buildInfostealerExportRows = useCallback((items: InfostealerLog[]) => {
    return items.map((log) => ({
      "Record ID": String(log.id ?? ""),
      "Leak ID": log.leakId ?? "",
      "Category": reverseCategoryMap[log.type] ?? log.type,
      "URL": log.url ?? "",
      "Domain": getUrlDomain(log.url) === "N/A" ? "" : getUrlDomain(log.url),
      "Username": log.username ?? "",
      "Email": log.email ?? "",
      "Password": log.password ?? "",
      "Status": log.status ?? "",
      "Date": log.date ?? "",
      "Organization ID": log.org_id ?? "",
    }))
  }, [])

  const fetchGroupedPageForExport = useCallback(async (type: InfostealerType, pageToFetch: number, limit: number) => {
    return infostealerService.getGroupedLogs({
      type,
      page: pageToFetch,
      limit,
      status: statusFilter,
      search: debouncedSearch,
      domain: domainFilter !== "all" ? domainFilter : undefined,
      startDate: effectiveStartDate || undefined,
      endDate: effectiveEndDate || undefined,
      sort: groupBackendSortField,
      order: groupSortDirection,
      orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(","),
    })
  }, [debouncedSearch, domainFilter, effectiveEndDate, effectiveStartDate, groupBackendSortField, groupSortDirection, orgsToFetch, statusFilter, useAllOrgReadMode])

  const fetchGroupedExportRows = useCallback(async (type: InfostealerType) => {
    return infostealerService.exportGroupedLogs({
      type,
      status: statusFilter,
      search: debouncedSearch,
      domain: domainFilter !== "all" ? domainFilter : undefined,
      startDate: effectiveStartDate || undefined,
      endDate: effectiveEndDate || undefined,
      sort: groupBackendSortField,
      order: groupSortDirection,
      orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(","),
    })
  }, [debouncedSearch, domainFilter, effectiveEndDate, effectiveStartDate, groupBackendSortField, groupSortDirection, orgsToFetch, statusFilter, useAllOrgReadMode])

  const buildGroupedExportRows = useCallback((items: InfostealerGroup[]) => {
    return items.map((group) => {
      const latest = group.latestRecord
      return {
        "Identifier": group.identifier,
        "Category": reverseCategoryMap[latest.type] ?? latest.type,
        "Total Hits": group.totalHits,
        "Risk Level": group.riskLevel,
        "First Seen": group.firstSeen,
        "Last Seen": group.lastSeen,
        "Latest Record ID": String(latest.id ?? ""),
        "Latest Leak ID": latest.leakId ?? "",
        "Latest URL": latest.url ?? "",
        "Latest Domain": getUrlDomain(latest.url) === "N/A" ? "" : getUrlDomain(latest.url),
        "Latest Username": latest.username ?? "",
        "Latest Email": latest.email ?? "",
        "Latest Password": latest.password ?? "",
        "Latest Status": latest.status ?? "",
        "Organization ID": latest.org_id ?? "",
      }
    })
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
      if (exportKind === "grouped_summary") {
        let groupsToExport: InfostealerGroup[] = []

        for (const exportCategory of exportCategories) {
          let categoryGroups: InfostealerGroup[] = []

          if (exportScope === "current_view") {
            if (exportCategory === selectedCategory && viewMode === "grouped") {
              categoryGroups = groups
            } else {
              const response = await fetchGroupedPageForExport(exportCategory, page, pageSize)
              categoryGroups = response.items
            }
          } else {
            categoryGroups = await fetchGroupedExportRows(exportCategory)
          }

          groupsToExport.push(...categoryGroups)
        }

        if (groupsToExport.length === 0) {
          toast({
            title: "No data to export",
            description: "There are no grouped records matching the selected export scope.",
          })
          return
        }

        const groupedHeaders = [
          "Identifier",
          "Category",
          "Total Hits",
          "Risk Level",
          "First Seen",
          "Last Seen",
          "Latest Record ID",
          "Latest Leak ID",
          "Latest URL",
          "Latest Domain",
          "Latest Username",
          "Latest Email",
          "Latest Password",
          "Latest Status",
          "Organization ID",
        ]
        const categorySlug =
          exportCategories.length === categories.length
            ? "selected-categories"
            : exportCategories
                .map((category) => (reverseCategoryMap[category] ?? category).toLowerCase().replace(/\s+/g, "-"))
                .join("-")
        const scopeSlug = exportScope === "current_view" ? "current-view" : "full-filtered-dataset"

        await exportLeakRowsToXlsx({
          rows: buildGroupedExportRows(groupsToExport),
          headers: groupedHeaders,
          sheetName: "Grouped Infostealer",
          filename: `infostealer-grouped-${categorySlug}-${scopeSlug}-${buildExportTimestamp()}.xlsx`,
        })

        toast({
          title: "Export ready",
          description: `Exported ${groupsToExport.length} grouped infostealer username${groupsToExport.length === 1 ? "" : "s"}.`,
        })
        setIsExportDialogOpen(false)
        return
      }

      let rowsToExport: InfostealerLog[] = []

      for (const exportCategory of exportCategories) {
        let categoryRows: InfostealerLog[] = []

        if (exportScope === "current_view") {
          if (exportCategory === selectedCategory) {
            categoryRows = getRowsInCurrentSortOrder(logs)
          } else {
            const response = await fetchInfostealerPageForExport(exportCategory, page, pageSize)
            categoryRows = getRowsInCurrentSortOrder(response.items)
          }
        } else {
          const exportPageSize = 100
          const firstPage = await fetchInfostealerPageForExport(exportCategory, 1, exportPageSize)
          categoryRows = [...firstPage.items]
          const totalPagesForExport = Math.max(1, Math.ceil((firstPage.total ?? firstPage.items.length) / exportPageSize))

          for (let pageNumber = 2; pageNumber <= totalPagesForExport; pageNumber += 1) {
            const response = await fetchInfostealerPageForExport(exportCategory, pageNumber, exportPageSize)
            categoryRows.push(...response.items)
          }

          categoryRows = getRowsInCurrentSortOrder(categoryRows)
        }

        rowsToExport.push(...categoryRows)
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
        "Leak ID",
        "Category",
        "URL",
        "Domain",
        "Username",
        "Email",
        "Password",
        "Status",
        "Date",
        "Organization ID",
      ]

      const categorySlug =
        exportCategories.length === categories.length
          ? "selected-categories"
          : exportCategories
              .map((category) => (reverseCategoryMap[category] ?? category).toLowerCase().replace(/\s+/g, "-"))
              .join("-")
      const scopeSlug = exportScope === "current_view" ? "current-view" : "full-filtered-dataset"

      await exportLeakRowsToXlsx({
        rows: buildInfostealerExportRows(rowsToExport),
        headers,
        sheetName: "Infostealer",
        filename: `infostealer-${categorySlug}-${scopeSlug}-${buildExportTimestamp()}.xlsx`,
      })

      toast({
        title: "Export ready",
        description: `Exported ${rowsToExport.length} infostealer record${rowsToExport.length === 1 ? "" : "s"}.`,
      })
      setIsExportDialogOpen(false)
    } catch (error) {
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "Could not export infostealer records.",
        variant: "destructive",
      })
    } finally {
      setIsExporting(false)
    }
  }, [
    buildInfostealerExportRows,
    buildGroupedExportRows,
    exportCategories,
    exportKind,
    exportScope,
    fetchGroupedExportRows,
    fetchGroupedPageForExport,
    fetchInfostealerPageForExport,
    getRowsInCurrentSortOrder,
    groups,
    hasInvalidDateRange,
    logs,
    orgsToFetch.length,
    page,
    pageSize,
    selectedCategory,
    toast,
    viewMode,
  ])

  const getEmailDomain = (value?: string) => value?.split("@")[1] ?? "N/A"
  const getUrlDomain = (value?: string) => {
    if (!value) return "N/A"
    try {
      const domain = new URL(value).hostname
      return domain.startsWith("www.") ? domain.slice(4) : domain
    } catch {
      return "N/A"
    }
  }

  const activeTotalRecords = viewMode === "grouped" ? totalGroupedRecords : totalRecords
  const activeIsLoading = viewMode === "grouped" ? isGroupsLoading : isLoading
  const totalPages = Math.max(1, Math.ceil(activeTotalRecords / pageSize))
  const showingFrom = activeTotalRecords === 0 ? 0 : (page - 1) * pageSize + 1
  const showingTo = activeTotalRecords === 0 ? 0 : Math.min(page * pageSize, activeTotalRecords)
  const selectedLogKey = selectedLog ? String(selectedLog.id) : null
  const hasActiveFilters =
    searchTerm.trim().length > 0 ||
    statusFilter !== "all" ||
    domainFilter !== "all" ||
    Boolean(effectiveStartDate) ||
    Boolean(effectiveEndDate)

  const clearAllFilters = () => {
    setSearchTerm("")
    setStatusFilter("all")
    setDomainFilter("all")
    setDatePreset("all")
    setCustomStartDate("")
    setCustomEndDate("")
  }

  // Update selected log when logs change
  useEffect(() => {
    if (viewMode === "grouped") {
      return
    }
    if (logs.length > 0) {
      if (!selectedLog || !logs.some(log => String(log.id) === String(selectedLog.id))) {
        setSelectedLog(logs[0])
      }
    } else {
      setSelectedLog(null)
    }
  }, [logs, selectedLog, viewMode])

  // Get theme-aware colors for each card category
  const getCardColors = (categoryId: InfostealerType, isActive: boolean) => {
    const isLight = theme === "cyber-light"
    // Single prominent color for the metric number across all cards (key result at a glance)
    const metric = "text-white"

    if (categoryId === "EMPLOYEE") {
      // Employees: purplish-blue gradient, horizontal, more prominent
      return {
        bg: isLight
          ? "bg-gradient-to-r from-[#B8A8D0] to-[#E8E4F0]"
          : "bg-gradient-to-r from-[#1A1A2E] to-[#35355A]",
        icon: "text-[#C084FC]", // Magenta icon for all themes
        border: isActive 
          ? (isLight ? "border-[#C084FC]/40" : "border-[#C084FC]/60")
          : (isLight ? "border-[#D4C5E8]/50" : "border-[#3A3A5A]/70"),
        metric,
        text: isLight ? "text-[#1E1B4B]" : "text-white",
        textMuted: isLight ? "text-[#6B21A8]/70" : "text-white/70"
      }
    } else if (categoryId === "THIRD_PARTY") {
      // Third Party: brown/taupe gradient, horizontal, more prominent
      return {
        bg: isLight
          ? "bg-gradient-to-r from-[#D4B8A0] to-[#F5E6D9]"
          : "bg-gradient-to-r from-[#3D2820] to-[#6B4A3A]",
        icon: "text-[#C084FC]", // Magenta icon for all themes
        border: isActive
          ? (isLight ? "border-[#C084FC]/40" : "border-[#C084FC]/60")
          : (isLight ? "border-[#E8D4C0]/50" : "border-[#6B4A3A]/70"),
        metric,
        text: isLight ? "text-[#78350F]" : "text-white",
        textMuted: isLight ? "text-[#78350F]/70" : "text-white/70"
      }
    } else {
      // Customers: forest green gradient, horizontal, more prominent
      return {
        bg: isLight
          ? "bg-gradient-to-r from-[#9BC4B0] to-[#E0F0E8]"
          : "bg-gradient-to-r from-[#1E3328] to-[#3A5A4A]",
        icon: isLight ? "text-[#4A9B6E]" : "text-[#87D0A2]", // Light greenish-blue icon
        border: isActive
          ? (isLight ? "border-[#4A9B6E]/60" : "border-[#8A9AFF]/60") // Light blue/purple border when active
          : (isLight ? "border-[#C8E6D4]/50" : "border-[#3A5A4A]/70"),
        metric,
        text: isLight ? "text-[#065F46]" : "text-white",
        textMuted: isLight ? "text-[#065F46]/70" : "text-white/70"
      }
    }
  }

  const categories = [
    {
      id: "EMPLOYEE" as InfostealerType,
      name: "Employees",
      icon: User,
      description: "Employee credentials leaked in infostealer logs.",
    },
    {
      id: "THIRD_PARTY" as InfostealerType,
      name: "Third Party",
      icon: Users,
      description: "Vendor or partner systems exposed using corporate email.",
    },
    {
      id: "CUSTOMER" as InfostealerType,
      name: "Customers",
      icon: ShieldAlert,
      description: "Customer accounts exposed on your platform.",
    },
  ]

  const openDetails = (log: InfostealerLog) => {
    setSelectedLog(log)
    setIsDrawerOpen(true)
  }

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast({ title: "Copied", description: value })
    } catch {
      toast({ title: "Copy failed", description: "Unable to copy value." })
    }
  }

  const handleSort = (column: InfostealerSortColumn) => {
    if (sortColumn === column) {
      // Toggle direction if clicking the same column
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      // Set new column with default descending direction
      setSortColumn(column)
      setSortDirection("desc")
    }
    setPage(1)
    setPageInput("1")
  }

  const handleGroupSort = (column: InfostealerGroupSortColumn) => {
    if (groupSortColumn === column) {
      setGroupSortDirection(groupSortDirection === "asc" ? "desc" : "asc")
    } else {
      setGroupSortColumn(column)
      setGroupSortDirection("desc")
    }
    setPage(1)
    setPageInput("1")
    setExpandedGroups({})
    setGroupHistories({})
  }

  const handleViewModeChange = (mode: InfostealerViewMode) => {
    setViewMode(mode)
    setPage(1)
    setPageInput("1")
    setSelectedRows([])
    setBulkStatus("")
    setExpandedGroups({})
    setGroupHistories({})
    setVisiblePasswords({})
  }

  // Prefer backend-provided domain filter options, with currently loaded rows as a fallback.
  const uniqueDomains = useMemo(() => {
    const domains = new Set<string>(availableDomains)

    logs.forEach((log) => {
      const domain = getUrlDomain(log.url)
      if (domain && domain !== "N/A") {
        domains.add(domain)
      }
    })
    groups.forEach((group) => {
      const domain = getUrlDomain(group.latestRecord.url)
      if (domain && domain !== "N/A") {
        domains.add(domain)
      }
    })
    return Array.from(domains).sort()
  }, [availableDomains, groups, logs])

  const displayLogs = useMemo(() => {
    return getRowsInCurrentSortOrder(logs)
  }, [getRowsInCurrentSortOrder, logs])
  const visibleLogIds = useMemo(
    () => (viewMode === "grouped" ? groups.map((group) => group.identifier) : displayLogs.map((log) => String(log.id))),
    [displayLogs, groups, viewMode]
  )
  const allVisibleSelected = visibleLogIds.length > 0 && visibleLogIds.every((id) => selectedRows.includes(id))

  const handleSelectAllVisible = (checked: boolean) => {
    if (checked) {
      setSelectedRows((prev) => Array.from(new Set([...prev, ...visibleLogIds])))
      return
    }

    const visibleIds = new Set(visibleLogIds)
    setSelectedRows((prev) => prev.filter((id) => !visibleIds.has(id)))
  }

  const handleRowSelect = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedRows((prev) => (prev.includes(id) ? prev : [...prev, id]))
      return
    }

    setSelectedRows((prev) => prev.filter((rowId) => rowId !== id))
  }

  useEffect(() => {
    setSelectedRows([])
    setBulkStatus("")
  }, [selectedCategory, page, pageSize, debouncedSearch, statusFilter, domainFilter, effectiveStartDate, effectiveEndDate, orgsToFetch, viewMode])

  useEffect(() => {
    setExpandedGroups({})
    setGroupHistories({})
  }, [selectedCategory, debouncedSearch, statusFilter, domainFilter, effectiveStartDate, effectiveEndDate, orgsToFetch])

  useEffect(() => {
    if (viewMode === "grouped" && exportKind === "raw_events" && exportScope === "current_view") {
      setExportScope("full_dataset")
    }
  }, [exportKind, exportScope, viewMode])

  const renderSortIcon = (isActive: boolean, direction: "asc" | "desc") => {
    if (!isActive) {
      return <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
    }
    return direction === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
  }

  const formatLeakDisplayDate = (value?: string) => {
    if (!value) return "N/A"
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) {
      return value
    }
    return date.toISOString().slice(0, 10)
  }

  const getRiskBadgeClass = (riskLevel: InfostealerGroup["riskLevel"]) => {
    switch (riskLevel) {
      case "High":
        return "border-red-500/40 bg-red-500/10 text-red-500"
      case "Medium":
        return "border-amber-500/40 bg-amber-500/10 text-amber-500"
      default:
        return "border-emerald-500/40 bg-emerald-500/10 text-emerald-500"
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-balance">Infostealer</h1>
            <p className="text-sm text-muted-foreground">
              Investigate credential exposure found in infostealer logs.
            </p>
          </div>
          <div className="flex gap-2">
            {canRescanLeaks && (
              <Button
                variant="outline"
                onClick={handleRefresh}
                disabled={orgsToFetch.length === 0 || isRefreshing}
                className="bg-transparent"
              >
                {isRefreshing ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4 mr-2" />
                )}
                {isRefreshing ? "Populating…" : "Refresh"}
              </Button>
            )}
            <Button
              variant="outline"
              className="bg-transparent"
              onClick={() => {
                setExportCategories([selectedCategory])
                setExportKind(viewMode === "grouped" ? "grouped_summary" : "raw_events")
                setIsExportDialogOpen(true)
              }}
            >
              <Download className="w-4 h-4 mr-2" />
              Export
            </Button>
          </div>
        </div>
        {canRescanLeaks && isRefreshing && (
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">
              {populateProgress != null
                ? `Populating… ${populateProgress}%`
                : populateCounts && (populateCounts.total != null || populateCounts.employees != null || populateCounts.thirdParty != null || populateCounts.customers != null)
                  ? (() => {
                      const t = populateCounts.total
                      const e = populateCounts.employees ?? 0
                      const tp = populateCounts.thirdParty ?? 0
                      const c = populateCounts.customers ?? 0
                      if (t != null) return `Populating… ${t} record${t !== 1 ? "s" : ""} (Employees: ${e}, Third party: ${tp}, Customers: ${c})`
                      return `Populating… Employees: ${e}, Third party: ${tp}, Customers: ${c}`
                    })()
                  : "Populating infostealer logs…"}
            </p>
            {populateProgress != null ? (
              <Progress value={populateProgress} className="h-1.5" />
            ) : (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full w-2/5 bg-primary"
                  style={{ animation: "scan-running-bar 1.5s ease-in-out infinite" }}
                />
              </div>
            )}
          </div>
        )}
        <CubeXLeaksTabs />
      </div>
      <LeaksExportDialog
        open={isExportDialogOpen}
        onOpenChange={setIsExportDialogOpen}
        title="Export Infostealer"
        description="Choose the category and export scope for the infostealer data."
        exportScope={exportScope}
        onExportScopeChange={setExportScope}
        isExporting={isExporting}
        onConfirm={handleExport}
        exportKind={exportKind}
        onExportKindChange={(value) => {
          const nextExportKind = value as InfostealerExportKind
          setExportKind(nextExportKind)
          if (viewMode === "grouped" && nextExportKind === "raw_events") {
            setExportScope("full_dataset")
          }
        }}
        exportKindOptions={
          viewMode === "grouped"
            ? [
                { value: "grouped_summary", label: "Grouped summary" },
                { value: "raw_events", label: "Raw filtered records" },
              ]
            : undefined
        }
        exportScopeOptions={
          viewMode === "grouped" && exportKind === "raw_events"
            ? [{ value: "full_dataset", label: "Full filtered dataset" }]
            : undefined
        }
        categoryOptions={categories.map((category) => ({
          value: category.id,
          label: category.name,
        }))}
        selectedCategoryValues={exportCategories}
        onSelectedCategoryValuesChange={(values) => setExportCategories(values as InfostealerType[])}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        {categories.map((category) => {
          const Icon = category.icon
          const count = counts[category.id] ?? 0
          const isActive = selectedCategory === category.id
          const colors = getCardColors(category.id, isActive)
          return (
            <button
              key={category.id}
              type="button"
              onClick={() => handleCategorySelect(category.id)}
              className={cn(
                "relative rounded-xl p-5 text-left transition-all",
                colors.bg,
                isActive ? "border-2 shadow-sm" : "border",
                colors.border
              )}
            >
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border",
                    theme === "cyber-light" ? "border-black/10 bg-white/20" : "border-white/10 bg-white/5"
                  )}>
                    <Icon className={cn("h-5 w-5", colors.icon)} />
                  </div>
                  <div className="min-w-0">
                    <p className={cn("text-sm font-semibold", colors.text)}>{category.name}</p>
                    <p className={cn("text-xs", colors.textMuted)}>{category.description}</p>
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className={cn("text-4xl font-bold tabular-nums tracking-tight", colors.metric)}>
                    {count}
                  </span>
                  <span className={cn("text-sm font-medium", colors.textMuted)}>
                    {count === 1 ? "record" : "records"}
                  </span>
                </div>
              </div>
            </button>
          )
        })}
      </div>

      <Card className="border border-border/70 bg-card/70">
        <CardHeader className="space-y-2">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <CardTitle>{reverseCategoryMap[selectedCategory]} Logs</CardTitle>
              <div className="flex items-center gap-2 mt-1">
                {activeIsLoading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                <p className="text-sm text-muted-foreground">
                  {hasActiveFilters
                    ? `${activeTotalRecords} filtered ${viewMode === "grouped" ? "usernames" : "records"}`
                    : `${activeTotalRecords} ${viewMode === "grouped" ? "usernames" : "records"} found`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-md border border-border/70 bg-muted/20 p-1">
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === "grouped" ? "secondary" : "ghost"}
                  className="h-7 px-3 text-xs"
                  onClick={() => handleViewModeChange("grouped")}
                >
                  Grouped View
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === "raw" ? "secondary" : "ghost"}
                  className="h-7 px-3 text-xs"
                  onClick={() => handleViewModeChange("raw")}
                >
                  Raw Events
                </Button>
              </div>
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by ID, URL, username..."
                className="h-9 w-full md:w-[240px]"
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
                    onChange={(e) => setCustomStartDate(e.target.value)}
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
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    aria-label="Leak date end"
                    className="h-9 w-full md:w-[170px]"
                  />
                </div>
              </>
            )}
              <Select 
                value={statusFilter} 
                onValueChange={(val) => setStatusFilter(val as InfostealerLog["status"] | "all")}
              >
                <SelectTrigger className="h-9 w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((status) => (
                    <SelectItem key={status} value={status === "All Status" ? "all" : status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <SearchableFilterSelect
                value={domainFilter} 
                onChange={setDomainFilter}
                options={uniqueDomains}
                allLabel="All Domains"
                searchPlaceholder="Search domains..."
                emptyMessage="No domain found."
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
                  Status: {statusFilter}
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
              {domainFilter !== "all" && (
                <Badge variant="secondary" className="gap-1 pr-1">
                  Domain: {domainFilter}
                  <button
                    type="button"
                    className="rounded-sm p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                    onClick={() => setDomainFilter("all")}
                    aria-label="Clear domain filter"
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
                {selectedRows.length} {viewMode === "grouped" ? "group" : "row"}{selectedRows.length === 1 ? "" : "s"} selected
              </span>
              <Select
                value={bulkStatus || undefined}
                onValueChange={(value) => setBulkStatus(value as InfostealerLog["status"])}
              >
                <SelectTrigger className="h-9 w-[180px]">
                  <SelectValue placeholder="Set status..." />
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
          {viewMode === "grouped" ? (
            <div className="overflow-hidden rounded-lg border border-border/70">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-card">
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={allVisibleSelected}
                        onCheckedChange={(checked) => handleSelectAllVisible(Boolean(checked))}
                        aria-label="Select all visible grouped infostealer records"
                      />
                    </TableHead>
                    <TableHead className="w-10" />
                    {(["Username", "Total Hits", "Risk Level", "First Seen", "Last Seen"] as InfostealerGroupSortColumn[]).map((column) => (
                      <TableHead
                        key={column}
                        className="cursor-pointer select-none hover:bg-muted/50"
                        onClick={() => handleGroupSort(column)}
                      >
                        <div className="flex items-center gap-1">
                          {column}
                          {renderSortIcon(groupSortColumn === column, groupSortDirection)}
                        </div>
                      </TableHead>
                    ))}
                    <TableHead>Latest URL</TableHead>
                    <TableHead>Latest Password</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Historical Records</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isGroupsLoading ? (
                    <TableRow>
                      <TableCell colSpan={11} className="h-24 text-center text-muted-foreground">
                        <div className="flex items-center justify-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Loading grouped data...
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : groups.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={11} className="h-24 text-center text-muted-foreground">
                        No grouped records found matching your filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    groups.map((group) => {
                      const latest = group.latestRecord
                      const groupKey = group.identifier
                      const isExpanded = Boolean(expandedGroups[groupKey])
                      const history = groupHistories[groupKey]
                      const latestPasswordKey = `group:${groupKey}`
                      const hasLatestPassword = Boolean(latest.password)
                      const isLatestPasswordVisible = visiblePasswords[latestPasswordKey]
                      const historyTotalPages = Math.max(1, Math.ceil((history?.total ?? 0) / GROUP_HISTORY_PAGE_SIZE))
                      return (
                        <Fragment key={groupKey}>
                          <TableRow className="hover:bg-muted/30">
                            <TableCell>
                              <Checkbox
                                checked={selectedRows.includes(groupKey)}
                                onCheckedChange={(checked) => handleRowSelect(groupKey, Boolean(checked))}
                                aria-label={`Select ${groupKey}`}
                              />
                            </TableCell>
                            <TableCell>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                onClick={() => toggleGroupExpansion(groupKey)}
                                aria-label={isExpanded ? `Collapse ${groupKey}` : `Expand ${groupKey}`}
                              >
                                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                              </Button>
                            </TableCell>
                            <TableCell className="min-w-[220px]">
                              <button
                                type="button"
                                onClick={() => handleCopy(group.identifier)}
                                className="inline-flex max-w-[260px] items-center gap-2 truncate font-medium text-foreground hover:text-primary"
                              >
                                <span className="truncate">{group.identifier}</span>
                                <Copy className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                              </button>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="font-mono">
                                {group.totalHits} {group.totalHits === 1 ? "hit" : "hits"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className={cn("border", getRiskBadgeClass(group.riskLevel))}>
                                {group.riskLevel}
                              </Badge>
                            </TableCell>
                            <TableCell>{formatLeakDisplayDate(group.firstSeen)}</TableCell>
                            <TableCell>{formatLeakDisplayDate(group.lastSeen)}</TableCell>
                            <TableCell className="max-w-[220px]">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="block truncate text-sm text-foreground">{latest.url || "N/A"}</span>
                                </TooltipTrigger>
                                <TooltipContent side="top">{latest.url || "N/A"}</TooltipContent>
                              </Tooltip>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {hasLatestPassword ? (
                                  <span className="font-mono text-xs">
                                    {isLatestPasswordVisible ? latest.password : "••••••••"}
                                  </span>
                                ) : (
                                  <span className="text-sm text-muted-foreground">N/A</span>
                                )}
                                <button
                                  type="button"
                                  disabled={!hasLatestPassword}
                                  onClick={() =>
                                    setVisiblePasswords((prev) => ({
                                      ...prev,
                                      [latestPasswordKey]: !prev[latestPasswordKey],
                                    }))
                                  }
                                  className={cn(
                                    "text-muted-foreground hover:text-foreground",
                                    !hasLatestPassword && "cursor-not-allowed opacity-50"
                                  )}
                                >
                                  {isLatestPasswordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                              </div>
                            </TableCell>
                            <TableCell>
                              {canChangeLeakStatus ? (
                                <Select
                                  value={latest.status}
                                  onValueChange={(val) => handleGroupStatusChange(groupKey, val as InfostealerLog["status"])}
                                  disabled={updatingGroupIds[groupKey]}
                                >
                                  <SelectTrigger className="h-8 w-[140px]">
                                    <SelectValue>
                                      {updatingGroupIds[groupKey] ? <Loader2 className="h-3 w-3 animate-spin" /> : latest.status}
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
                              ) : (
                                <span className="text-sm">{latest.status}</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                className="bg-transparent"
                                onClick={() => toggleGroupExpansion(groupKey)}
                              >
                                {isExpanded ? "Hide" : "Show"} history
                              </Button>
                            </TableCell>
                          </TableRow>
                          {isExpanded && (
                            <TableRow key={`${groupKey}-history`}>
                              <TableCell colSpan={11} className="bg-muted/10 p-0">
                                <div className="m-3 rounded-lg border border-border/70 bg-background">
                                  <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
                                    <div>
                                      <p className="text-sm font-semibold text-foreground">Historical Records</p>
                                      <p className="text-xs text-muted-foreground">
                                        {history?.total ?? group.totalHits} filtered hit{(history?.total ?? group.totalHits) === 1 ? "" : "s"} for {group.identifier}
                                      </p>
                                    </div>
                                    {history?.isLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                                  </div>
                                  {history?.error ? (
                                    <div className="p-4 text-sm text-destructive">{history.error}</div>
                                  ) : (
                                    <Table>
                                      <TableHeader>
                                        <TableRow>
                                          <TableHead>ID</TableHead>
                                          <TableHead>URL</TableHead>
                                          <TableHead>Username</TableHead>
                                          <TableHead>Password</TableHead>
                                          <TableHead>Status</TableHead>
                                          <TableHead>Date</TableHead>
                                          <TableHead className="text-right">Actions</TableHead>
                                        </TableRow>
                                      </TableHeader>
                                      <TableBody>
                                        {history?.isLoading && !history.items.length ? (
                                          <TableRow>
                                            <TableCell colSpan={7} className="h-20 text-center text-muted-foreground">
                                              Loading historical records...
                                            </TableCell>
                                          </TableRow>
                                        ) : !history || history.items.length === 0 ? (
                                          <TableRow>
                                            <TableCell colSpan={7} className="h-20 text-center text-muted-foreground">
                                              No historical records found.
                                            </TableCell>
                                          </TableRow>
                                        ) : (
                                          history.items.map((log) => {
                                            const logKey = String(log.id)
                                            const hasPassword = Boolean(log.password)
                                            const isPasswordVisible = visiblePasswords[logKey]
                                            return (
                                              <TableRow key={logKey} className="hover:bg-muted/30">
                                                <TableCell>
                                                  <button
                                                    type="button"
                                                    onClick={() => handleCopy(String(log.id))}
                                                    className="inline-flex items-center gap-2 font-mono text-xs text-foreground hover:text-primary"
                                                  >
                                                    {log.id}
                                                    <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                                                  </button>
                                                </TableCell>
                                                <TableCell className="max-w-[220px]">
                                                  <Tooltip>
                                                    <TooltipTrigger asChild>
                                                      <span className="block truncate text-sm text-foreground">{log.url}</span>
                                                    </TooltipTrigger>
                                                    <TooltipContent side="top">{log.url}</TooltipContent>
                                                  </Tooltip>
                                                </TableCell>
                                                <TableCell className="max-w-[220px]">
                                                  <Tooltip>
                                                    <TooltipTrigger asChild>
                                                      <span className="block truncate text-sm text-foreground">{log.username}</span>
                                                    </TooltipTrigger>
                                                    <TooltipContent side="top">{log.username}</TooltipContent>
                                                  </Tooltip>
                                                </TableCell>
                                                <TableCell>
                                                  <div className="flex items-center gap-2">
                                                    {hasPassword ? (
                                                      <span className="font-mono text-xs">
                                                        {isPasswordVisible ? log.password : "••••••••"}
                                                      </span>
                                                    ) : (
                                                      <span className="text-sm text-muted-foreground">N/A</span>
                                                    )}
                                                    <button
                                                      type="button"
                                                      disabled={!hasPassword}
                                                      onClick={() => togglePasswordVisibility(log)}
                                                      className={cn(
                                                        "text-muted-foreground hover:text-foreground",
                                                        !hasPassword && "cursor-not-allowed opacity-50"
                                                      )}
                                                    >
                                                      {isPasswordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                                    </button>
                                                  </div>
                                                </TableCell>
                                                <TableCell>
                                                  {canChangeLeakStatus ? (
                                                    <Select
                                                      value={log.status}
                                                      onValueChange={(val) => handleStatusChange(log.id, val as InfostealerLog["status"])}
                                                      disabled={updatingStatusIds[logKey]}
                                                    >
                                                      <SelectTrigger className="h-8 w-[140px]">
                                                        <SelectValue>
                                                          {updatingStatusIds[logKey] ? <Loader2 className="h-3 w-3 animate-spin" /> : log.status}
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
                                                  ) : (
                                                    <span className="text-sm">{log.status}</span>
                                                  )}
                                                </TableCell>
                                                <TableCell>{formatLeakDisplayDate(log.date)}</TableCell>
                                                <TableCell className="text-right">
                                                  <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="bg-transparent"
                                                    onClick={() => openDetails(log)}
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
                                  )}
                                  {history && history.total > GROUP_HISTORY_PAGE_SIZE && (
                                    <div className="flex items-center justify-end gap-2 border-t border-border/70 px-4 py-3 text-xs text-muted-foreground">
                                      <span>
                                        Page {history.page} of {historyTotalPages}
                                      </span>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-8 bg-transparent"
                                        disabled={history.page <= 1 || history.isLoading}
                                        onClick={() => fetchGroupHistory(groupKey, Math.max(1, history.page - 1))}
                                      >
                                        <ChevronLeft className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-8 bg-transparent"
                                        disabled={history.page >= historyTotalPages || history.isLoading}
                                        onClick={() => fetchGroupHistory(groupKey, history.page + 1)}
                                      >
                                        <ChevronRight className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </Fragment>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          ) : (
          <div className="overflow-hidden rounded-lg border border-border/70">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allVisibleSelected}
                      onCheckedChange={(checked) => handleSelectAllVisible(Boolean(checked))}
                      aria-label="Select all visible infostealer records"
                    />
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("ID")}
                  >
                    <div className="flex items-center gap-1">
                      ID
                      {sortColumn === "ID" ? (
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
                    onClick={() => handleSort("URL")}
                  >
                    <div className="flex items-center gap-1">
                      URL
                      {sortColumn === "URL" ? (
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
                    onClick={() => handleSort("Username")}
                  >
                    <div className="flex items-center gap-1">
                      Username
                      {sortColumn === "Username" ? (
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
                  <TableHead>Password</TableHead>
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
                  <TableHead 
                    className="cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Date")}
                  >
                    <div className="flex items-center gap-1">
                      Date
                      {sortColumn === "Date" ? (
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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Loading data...
                      </div>
                    </TableCell>
                  </TableRow>
                ) : logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                      No records found matching your filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  displayLogs.map((log) => {
                    const logKey = String(log.id)
                    const hasPassword = Boolean(log.password)
                    const isPasswordVisible = visiblePasswords[logKey]
                    return (
                      <TableRow key={logKey} className="hover:bg-muted/30">
                        <TableCell>
                          <Checkbox
                            checked={selectedRows.includes(logKey)}
                            onCheckedChange={(checked) => handleRowSelect(logKey, Boolean(checked))}
                            aria-label={`Select ${logKey}`}
                          />
                        </TableCell>
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => handleCopy(String(log.id))}
                            className="inline-flex items-center gap-2 font-mono text-xs text-foreground hover:text-primary"
                          >
                            {log.id}
                            <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                          </button>
                        </TableCell>
                        <TableCell className="max-w-[200px]">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="block truncate text-sm text-foreground">{log.url}</span>
                            </TooltipTrigger>
                            <TooltipContent side="top">{log.url}</TooltipContent>
                          </Tooltip>
                        </TableCell>
                        <TableCell className="max-w-[220px]">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="block truncate text-sm text-foreground">{log.username}</span>
                            </TooltipTrigger>
                            <TooltipContent side="top">{log.username}</TooltipContent>
                          </Tooltip>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {hasPassword ? (
                              <span className="font-mono text-xs">
                                {isPasswordVisible ? log.password : "••••••••"}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-sm">N/A</span>
                            )}
                            <button
                              type="button"
                              disabled={!hasPassword}
                              onClick={() => togglePasswordVisibility(log)}
                              className={cn(
                                "text-muted-foreground hover:text-foreground",
                                !hasPassword && "opacity-50 cursor-not-allowed"
                              )}
                            >
                              {isPasswordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </TableCell>
                        <TableCell>
                          {canChangeLeakStatus ? (
                            <Select
                              value={log.status}
                              onValueChange={(val) => handleStatusChange(log.id, val as InfostealerLog["status"])}
                              disabled={updatingStatusIds[logKey]}
                            >
                              <SelectTrigger className="h-8 w-[140px]">
                                <SelectValue>
                                  {updatingStatusIds[logKey] ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    log.status
                                  )}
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
                          ) : (
                            <span className="text-sm">{log.status}</span>
                          )}
                        </TableCell>
                        <TableCell>{log.date}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            className="bg-transparent"
                            onClick={() => openDetails(log)}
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
          {activeTotalRecords > 0 && (
            <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-4">
                <span>
                  {hasActiveFilters
                    ? `Showing ${showingFrom}-${showingTo} of ${activeTotalRecords} filtered ${viewMode === "grouped" ? "usernames" : "records"}`
                    : activeTotalRecords === 0
                    ? "No records to display"
                    : `Showing ${showingFrom}-${showingTo} of ${activeTotalRecords} ${viewMode === "grouped" ? "usernames" : "records"}`}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Rows per page:</span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(value) => {
                      setPageSize(Number(value))
                      setPage(1)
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
                    disabled={page <= 1 || activeIsLoading}
                    onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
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
                      (page >= totalPages || activeTotalRecords === 0)
                      || activeIsLoading
                    }
                    onClick={() => setPage((prev) => prev + 1)}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {selectedLog && (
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
                <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Infostealer Record</p>
                <p className="mt-2 text-lg font-semibold text-foreground">{selectedLog.id}</p>
                <p className="text-xs text-muted-foreground">{selectedLog.date}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsDrawerOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {selectedLog.leakId && (
                <div className="rounded-xl border border-border/70 bg-muted/10 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Leak ID</p>
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => handleCopy(selectedLog.leakId!)}
                    >
                      Copy
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-2 font-mono text-sm text-foreground">{selectedLog.leakId}</p>
                </div>
              )}

              <div className="space-y-3">
                <p className="text-sm font-semibold text-foreground">Exposed Credentials</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { label: "URL", value: selectedLog.url },
                    { label: "Username", value: selectedLog.username },
                    { label: "Email", value: selectedLog.email || "N/A" },
                    {
                      label: "Password",
                      value: selectedLog.password
                        ? (drawerPasswordVisible ? selectedLog.password : "••••••••")
                        : "N/A",
                      isPassword: Boolean(selectedLog.password),
                    },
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
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-semibold text-foreground">Domain Information</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Email Domain</p>
                    <p className="mt-2 text-sm font-semibold text-foreground">
                      {selectedLog.email_domain || getEmailDomain(selectedLog.email)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">URL Domain</p>
                    <p className="mt-2 text-sm font-semibold text-foreground">
                      {selectedLog.url_domain || getUrlDomain(selectedLog.url)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-semibold text-foreground">Status</p>
                {canChangeLeakStatus ? (
                  <Select
                    value={selectedLog.status}
                    onValueChange={(val) => handleStatusChange(selectedLog.id, val as InfostealerLog["status"])}
                    disabled={selectedLogKey ? updatingStatusIds[selectedLogKey] : false}
                  >
                    <SelectTrigger className="h-9 w-full">
                      <SelectValue>
                        {selectedLogKey && updatingStatusIds[selectedLogKey] ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          selectedLog.status
                        )}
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
                ) : (
                  <p className="text-sm text-foreground">{selectedLog.status}</p>
                )}
              </div>
            </div>
          </div>
        </div>
        </>
      )}
    </div>
  )
}
