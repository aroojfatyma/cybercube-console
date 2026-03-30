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
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { findOrganizationBySelectedId, getOrgIdsToFetch } from "@/lib/cubex-org-ids"
import { cn } from "@/lib/utils"
import { Copy, Download, Eye, EyeOff, FileJson, X, Loader2, ChevronLeft, ChevronRight, Check, ArrowUp, ArrowDown, ArrowUpDown, RefreshCw } from "lucide-react"
import { breachService } from "../services/breach-service"
import { BreachRecord } from "@/types/leaks"
import { store } from "@/store"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"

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

const hasDisplayablePassword = (value: unknown): value is string => {
  return typeof value === "string" && value.trim().length > 0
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
  const canRefreshBreaches = isInternalUser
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
  const [allBreaches, setAllBreaches] = useState<BreachRecord[]>([]) // All loaded breaches for source filtering
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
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
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [sourceFilter, setSourceFilter] = useState<string>("all")
  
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
  
  const fetchingRef = useRef(false)
  const prevSourceFilterRef = useRef<string>("all")
  const POLL_INTERVAL_MS = 3000
  const MAX_POLL_MS = 10 * 60 * 1000
  const MAX_CONSECUTIVE_ERRORS = 3

  // Fetch breaches from API with server-side pagination
  const fetchBreaches = useCallback(async () => {
    if (fetchingRef.current || orgsToFetch.length === 0) {
      return
    }

    fetchingRef.current = true
    setIsLoading(true)
    setError(null)
    
    try {
      let allBreaches: BreachRecord[] = []
      let totalCount = 0

      if (useAllOrgReadMode) {
        const response = await breachService.getBreaches({
          page: currentPage,
          limit: pageSize,
        })
        allBreaches = response.items
        totalCount = response.total
      } else {
        // Fetch current page from each organization separately and merge results
        const allBreachesPromises = orgsToFetch.map(orgId =>
          breachService.getBreaches({
            orgId,
            page: currentPage,
            limit: pageSize,
          }).catch((err) => {
            console.error(`Failed to fetch breaches for org ${orgId}:`, err)
            return { items: [], total: 0, page: currentPage, pageSize }
          })
        )
        
        const allResponses = await Promise.all(allBreachesPromises)
        
        allBreaches = allResponses.flatMap(response => response.items)
        totalCount = allResponses.reduce((sum, response) => sum + response.total, 0)
      }
      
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
      
      // Don't set allBreaches here - let fetchAllPagesForSource handle it
    } catch (err: any) {
      console.error("Failed to fetch breaches:", err)
      setError(err.message || 'Failed to fetch breaches')
      setBreachRecords([])
      setAllBreaches([])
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
  }, [orgsToFetch, currentPage, pageSize, toast, useAllOrgReadMode])

  // Fetch all pages for dropdown (always fetch to populate source list)
  const fetchAllPagesForDropdown = useCallback(async () => {
    if (orgsToFetch.length === 0) {
      return
    }

    // Prevent concurrent fetches
    if (fetchingRef.current) {
      return
    }

    fetchingRef.current = true
    setIsLoadingMore(true)
    const allPages: BreachRecord[] = []
    let totalPages = 1

    try {
      let firstBreaches: BreachRecord[] = []
      let totalCount = 0

      if (useAllOrgReadMode) {
        const firstResponse = await breachService.getBreaches({
          page: 1,
          limit: pageSize,
        })
        firstBreaches = firstResponse.items
        totalCount = firstResponse.total
      } else {
        const firstPromises = orgsToFetch.map(orgId =>
          breachService.getBreaches({
            orgId,
            page: 1,
            limit: pageSize,
          }).catch((err) => {
            console.error(`Failed to fetch breaches for org ${orgId}:`, err)
            return { items: [], total: 0, page: 1, pageSize }
          })
        )

        const firstResponses = await Promise.all(firstPromises)
        firstBreaches = firstResponses.flatMap(response => response.items)
        totalCount = firstResponses.reduce((sum, response) => sum + response.total, 0)
      }
      
      allPages.push(...firstBreaches)
      totalPages = Math.ceil(totalCount / pageSize)

      // Fetch remaining pages in parallel
      if (totalPages > 1) {
        const remainingPages = Array.from({ length: totalPages - 1 }, (_, i) => i + 2)
        const pagePromises = useAllOrgReadMode
          ? remainingPages.map(pageNum =>
              breachService.getBreaches({
                page: pageNum,
                limit: pageSize,
              }).catch((err) => {
                console.error(`Failed to fetch breaches page ${pageNum}:`, err)
                return { items: [], total: 0, page: pageNum, pageSize }
              })
            )
          : remainingPages.flatMap(pageNum =>
              orgsToFetch.map(orgId =>
                breachService.getBreaches({
                  orgId,
                  page: pageNum,
                  limit: pageSize,
                }).catch((err) => {
                  console.error(`Failed to fetch breaches for org ${orgId}, page ${pageNum}:`, err)
                  return { items: [], total: 0, page: pageNum, pageSize }
                })
              )
            )

        const responses = await Promise.all(pagePromises)
        responses.forEach(response => {
          allPages.push(...response.items)
        })
      }

      // Sort all breaches
      const sortedAllBreaches = allPages.sort((a, b) => {
        if (a.date && b.date) {
          return new Date(b.date).getTime() - new Date(a.date).getTime()
        }
        return Number(b.id) - Number(a.id)
      })

      setAllBreaches(sortedAllBreaches)
    } catch (error) {
      console.error("Failed to fetch all pages for dropdown:", error)
      // Don't show toast for dropdown fetch failures, just log
    } finally {
      setIsLoadingMore(false)
      fetchingRef.current = false
    }
  }, [orgsToFetch, pageSize, useAllOrgReadMode])

  // Fetch all pages when source filter is applied
  const fetchAllPagesForSource = useCallback(async () => {
    if (sourceFilter === "all" || orgsToFetch.length === 0) {
      // Don't clear allBreaches here - keep it for dropdown
      return
    }

    // Prevent concurrent fetches
    if (fetchingRef.current) {
      return
    }

    fetchingRef.current = true
    setIsLoadingMore(true)
    const allPages: BreachRecord[] = []
    let totalPages = 1

    try {
      let firstBreaches: BreachRecord[] = []
      let totalCount = 0

      if (useAllOrgReadMode) {
        const firstResponse = await breachService.getBreaches({
          page: 1,
          limit: pageSize,
        })
        firstBreaches = firstResponse.items
        totalCount = firstResponse.total
      } else {
        const firstPromises = orgsToFetch.map(orgId =>
          breachService.getBreaches({
            orgId,
            page: 1,
            limit: pageSize,
          }).catch((err) => {
            console.error(`Failed to fetch breaches for org ${orgId}:`, err)
            return { items: [], total: 0, page: 1, pageSize }
          })
        )

        const firstResponses = await Promise.all(firstPromises)
        firstBreaches = firstResponses.flatMap(response => response.items)
        totalCount = firstResponses.reduce((sum, response) => sum + response.total, 0)
      }
      
      allPages.push(...firstBreaches)
      totalPages = Math.ceil(totalCount / pageSize)

      // Fetch remaining pages in parallel
      if (totalPages > 1) {
        const remainingPages = Array.from({ length: totalPages - 1 }, (_, i) => i + 2)
        const pagePromises = useAllOrgReadMode
          ? remainingPages.map(pageNum =>
              breachService.getBreaches({
                page: pageNum,
                limit: pageSize,
              }).catch((err) => {
                console.error(`Failed to fetch breaches page ${pageNum}:`, err)
                return { items: [], total: 0, page: pageNum, pageSize }
              })
            )
          : remainingPages.flatMap(pageNum =>
              orgsToFetch.map(orgId =>
                breachService.getBreaches({
                  orgId,
                  page: pageNum,
                  limit: pageSize,
                }).catch((err) => {
                  console.error(`Failed to fetch breaches for org ${orgId}, page ${pageNum}:`, err)
                  return { items: [], total: 0, page: pageNum, pageSize }
                })
              )
            )

        const responses = await Promise.all(pagePromises)
        responses.forEach(response => {
          allPages.push(...response.items)
        })
      }

      // Sort all breaches
      const sortedAllBreaches = allPages.sort((a, b) => {
        if (a.date && b.date) {
          return new Date(b.date).getTime() - new Date(a.date).getTime()
        }
        return Number(b.id) - Number(a.id)
      })

      setAllBreaches(sortedAllBreaches)
    } catch (error) {
      console.error("Failed to fetch all pages:", error)
      toast({
        title: "Error",
        description: "Failed to load all records for source filtering",
        variant: "destructive",
      })
    } finally {
      setIsLoadingMore(false)
      fetchingRef.current = false
    }
  }, [orgsToFetch, pageSize, sourceFilter, toast, useAllOrgReadMode])

  // Fetch breaches when dependencies change
  useEffect(() => {
    if (orgsToFetch.length > 0) {
      fetchBreaches()
    }
  }, [orgsToFetch, currentPage, pageSize, fetchBreaches])

  // Fetch all pages for dropdown when orgs change (to populate source list)
  // Only fetch if sourceFilter is "all" - if a specific filter is active, fetchAllPagesForSource will populate the data
  useEffect(() => {
    if (orgsToFetch.length > 0 && sourceFilter === "all") {
      // Small delay to ensure fetchBreaches completes if it's running
      const timeoutId = setTimeout(() => {
        fetchAllPagesForDropdown()
      }, 100)
      return () => clearTimeout(timeoutId)
    }
  }, [orgsToFetch, sourceFilter, fetchAllPagesForDropdown])

  // Refetch dropdown data when switching back to "all" from a specific source filter
  useEffect(() => {
    if (sourceFilter === "all" && orgsToFetch.length > 0 && prevSourceFilterRef.current !== "all") {
      // If we switched back to "all" from a specific filter, refetch dropdown data
      const timeoutId = setTimeout(() => {
        fetchAllPagesForDropdown()
      }, 100)
      prevSourceFilterRef.current = "all"
      return () => clearTimeout(timeoutId)
    }
    prevSourceFilterRef.current = sourceFilter
  }, [sourceFilter, orgsToFetch, fetchAllPagesForDropdown])

  // Clear allBreaches when filters change (except source filter which has its own effect)
  // But only clear if source filter is NOT active, to keep dropdown populated
  useEffect(() => {
    if (sourceFilter !== "all") {
      // If source filter is active and other filters change, clear and let source effect refetch
      setAllBreaches([])
    }
    // Don't clear when sourceFilter is "all" - keep data for dropdown
  }, [statusFilter, searchTerm])

  // Fetch all pages when source filter is applied
  useEffect(() => {
    if (sourceFilter !== "all" && orgsToFetch.length > 0) {
      // Small delay to ensure fetchBreaches completes if it's running
      const timeoutId = setTimeout(() => {
        fetchAllPagesForSource()
      }, 100)
      return () => clearTimeout(timeoutId)
    }
    // Don't clear allBreaches when sourceFilter is "all" - keep it for dropdown
  }, [sourceFilter, fetchAllPagesForSource])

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
  }, [orgsToFetch, pageSize, sourceFilter])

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

  // Extract unique sources from all available breaches
  const uniqueSources = useMemo(() => {
    const sources = new Set<string>()
    // Combine breachRecords and allBreaches to get all available data
    const allAvailableBreaches = [...breachRecords, ...allBreaches]
    // Remove duplicates by breach_id
    const uniqueBreaches = Array.from(
      new Map(allAvailableBreaches.map(breach => [breach.breach_id, breach])).values()
    )
    
    uniqueBreaches.forEach((breach) => {
      if (breach.source && breach.source.trim()) {
        sources.add(breach.source.trim())
      }
    })
    return Array.from(sources).sort()
  }, [breachRecords, allBreaches])

  // Filter and search logic with useMemo for performance
  // Apply client-side filtering on the fetched page (server handles pagination)
  const filteredData = useMemo(() => {
    // Use allBreaches if source filter is active, otherwise use current page breaches
    const sourceBreaches = sourceFilter !== "all" && allBreaches.length > 0 ? allBreaches : breachRecords
    
    if (!sourceBreaches || sourceBreaches.length === 0) {
      return []
    }

    const searchLower = searchTerm.toLowerCase().trim()
    const hasSearch = searchLower.length > 0

    // Apply search, status, and source filters
    const filtered = sourceBreaches.filter((record) => {
      // Search filter - matches email, domain, source, or breach_id
      const matchesSearch = !hasSearch || 
        record.email.toLowerCase().includes(searchLower) ||
        record.domain.toLowerCase().includes(searchLower) ||
        record.source.toLowerCase().includes(searchLower) ||
        record.breach_id.toLowerCase().includes(searchLower)
      
      // Status filter - map UI status to API status
      const matchesStatus = statusFilter === "all" || record.status === statusFilter
      
      // Source filter
      const matchesSource = sourceFilter === "all" || record.source === sourceFilter
      
      return matchesSearch && matchesStatus && matchesSource
    })

    // Sort filtered data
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
  }, [breachRecords, allBreaches, searchTerm, statusFilter, sourceFilter, sortColumn, sortDirection])

  // Calculate filtered total
  const filteredTotal = useMemo(() => {
    if (sourceFilter !== "all" && allBreaches.length > 0) {
      return filteredData.length
    }
    return totalRecords
  }, [filteredData, sourceFilter, allBreaches, totalRecords])

  // Paginate filtered results when source filter is active, otherwise use normal pagination
  const displayData = useMemo(() => {
    if (sourceFilter !== "all" && allBreaches.length > 0) {
      // Paginate the filtered results according to pageSize
      const startIndex = (currentPage - 1) * pageSize
      const endIndex = startIndex + pageSize
      return filteredData.slice(startIndex, endIndex)
    }
    // Normal pagination for current page (already filtered by API)
    return filteredData
  }, [filteredData, sourceFilter, allBreaches, currentPage, pageSize])

  // Calculate pagination for filtered results
  const filteredTotalPages = useMemo(() => {
    if (sourceFilter !== "all" && allBreaches.length > 0) {
      return Math.max(1, Math.ceil(filteredTotal / pageSize))
    }
    return Math.max(1, Math.ceil(totalRecords / pageSize))
  }, [filteredTotal, pageSize, sourceFilter, allBreaches, totalRecords])

  const filteredShowingFrom = useMemo(() => {
    if (sourceFilter !== "all" && allBreaches.length > 0) {
      return filteredTotal === 0 ? 0 : (currentPage - 1) * pageSize + 1
    }
    return totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1
  }, [filteredTotal, currentPage, pageSize, sourceFilter, allBreaches, totalRecords])

  const filteredShowingTo = useMemo(() => {
    if (sourceFilter !== "all" && allBreaches.length > 0) {
      return filteredTotal === 0 ? 0 : Math.min(currentPage * pageSize, filteredTotal)
    }
    return totalRecords === 0 ? 0 : Math.min(currentPage * pageSize, totalRecords)
  }, [filteredTotal, currentPage, pageSize, sourceFilter, allBreaches, totalRecords])

  // Calculate pagination based on total records from server (for non-source-filtered case)
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize))
  const showingFrom = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const showingTo = totalRecords === 0 ? 0 : Math.min(currentPage * pageSize, totalRecords)

  const handlePageInputChange = (value: string) => {
    setPageInput(value)
  }

  const handlePageInputSubmit = () => {
    const pageNum = parseInt(pageInput, 10)
    const maxPages = sourceFilter !== "all" && allBreaches.length > 0 ? filteredTotalPages : totalPages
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
    const maxPages = sourceFilter !== "all" && allBreaches.length > 0 ? filteredTotalPages : totalPages
    if (currentPage < maxPages) {
      setCurrentPage(currentPage + 1)
    }
  }

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedRows(displayData.map((record) => record.breach_id))
    } else {
      setSelectedRows([])
    }
  }

  const handleRowSelect = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedRows([...selectedRows, id])
    } else {
      setSelectedRows(selectedRows.filter((rowId) => rowId !== id))
    }
  }

  const handleStatusChange = async (breachId: string, newStatus: string) => {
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

  // Generate chart data from actual breach records
  const breachTrend = useMemo(() => generateChartData(breachRecords), [breachRecords])

  const togglePasswordVisibility = (breachId: string) => {
    const breach = breachRecords.find((record) => record.breach_id === breachId)
    if (!hasDisplayablePassword(breach?.password)) {
      return
    }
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
        await fetchBreaches()
        if (sourceFilter === "all") {
          await fetchAllPagesForDropdown()
        } else {
          await fetchAllPagesForSource()
        }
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
        await fetchBreaches()
        if (sourceFilter === "all") {
          await fetchAllPagesForDropdown()
        } else {
          await fetchAllPagesForSource()
        }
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
        await fetchBreaches()
        if (sourceFilter === "all") {
          await fetchAllPagesForDropdown()
        } else {
          await fetchAllPagesForSource()
        }
      } else {
        toast({
          title: "Refresh taking longer",
          description: "Sync is still running. Refreshing current records.",
        })
        setRefreshStatusText("Refreshing records...")
        await fetchBreaches()
        if (sourceFilter === "all") {
          await fetchAllPagesForDropdown()
        } else {
          await fetchAllPagesForSource()
        }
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
    fetchAllPagesForDropdown,
    fetchAllPagesForSource,
    fetchBreaches,
    isRefreshing,
    refreshOrgId,
    refreshOrgName,
    sourceFilter,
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
              onClick={() => toast({ title: "Export started", description: "Preparing breach report export." })}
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
                {(isLoading || (isLoadingMore && sourceFilter !== "all")) && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                <p className="text-xs text-muted-foreground">
                  {sourceFilter !== "all" && allBreaches.length > 0
                    ? `${filteredTotal} filtered records`
                    : `${totalRecords} records found`}
                  {isLoadingMore && sourceFilter !== "all" && " (loading more...)"}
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
              <Select 
                value={sourceFilter} 
                onValueChange={setSourceFilter}
              >
                <SelectTrigger className="h-9 w-[180px]">
                  <SelectValue placeholder="All Sources" />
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
            </div>
          </div>
        </CardHeader>
        <CardContent>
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
                        checked={selectedRows.length === filteredData.length && filteredData.length > 0}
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
                      const hasPassword = hasDisplayablePassword(record.password)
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
                                {hasPassword ? (isPasswordVisible ? record.password : "••••••••") : "N/A"}
                              </span>
                              {hasPassword && (
                                <button
                                  type="button"
                                  className="text-muted-foreground hover:text-foreground"
                                  onClick={() => togglePasswordVisibility(record.breach_id)}
                                >
                                  {isPasswordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{record.source}</TableCell>
                          <TableCell>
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

          {((sourceFilter !== "all" && allBreaches.length > 0) ? filteredTotal > 0 : totalRecords > 0) && (
            <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-4">
                <span>
                  {sourceFilter !== "all" && allBreaches.length > 0
                    ? filteredTotal === 0
                      ? "No records to display"
                      : `Showing ${filteredShowingFrom}-${filteredShowingTo} of ${filteredTotal} filtered records`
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
              {((sourceFilter !== "all" && allBreaches.length > 0) ? filteredTotalPages > 1 : totalPages > 1) && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-transparent"
                    disabled={currentPage <= 1 || isLoading || (isLoadingMore && sourceFilter !== "all")}
                    onClick={handlePreviousPage}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm">Page</span>
                  <Input
                    type="number"
                    min={1}
                    max={sourceFilter !== "all" && allBreaches.length > 0 ? filteredTotalPages : totalPages}
                    value={pageInput}
                    onChange={(e) => handlePageInputChange(e.target.value)}
                    onKeyDown={handlePageInputKeyDown}
                    onBlur={handlePageInputSubmit}
                    className="w-16 h-8 text-center text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]"
                  />
                  <span className="text-sm">
                    of {sourceFilter !== "all" && allBreaches.length > 0 ? filteredTotalPages : totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-transparent"
                    disabled={
                      (sourceFilter !== "all" && allBreaches.length > 0 
                        ? currentPage >= filteredTotalPages || filteredTotal === 0
                        : currentPage >= totalPages || totalRecords === 0) 
                      || isLoading 
                      || (isLoadingMore && sourceFilter !== "all")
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
                      value: hasDisplayablePassword(selectedBreach.password)
                        ? (drawerPasswordVisible ? selectedBreach.password : "••••••••")
                        : "N/A",
                      isPassword: hasDisplayablePassword(selectedBreach.password),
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
