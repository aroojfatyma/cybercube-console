"use client"

import { useEffect, useMemo, useState, useCallback, useRef } from "react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useToast } from "@/components/ui/use-toast"
import { CubeXLeaksTabs } from "@/components/cubex-leaks-tabs"
import { Progress } from "@/components/ui/progress"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { getOrgIdsToFetch } from "@/lib/cubex-org-ids"
import { cn } from "@/lib/utils"
import { Copy, Eye, EyeOff, ShieldAlert, User, Users, X, RefreshCw, Loader2, ChevronLeft, ChevronRight, Download, ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react"
import { infostealerService } from "./services/infostealer-service"
import { InfostealerLog, InfostealerType } from "@/types/leaks"
import { store } from "@/store"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"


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

export default function LeaksPage() {
  const { toast } = useToast()
  const { theme } = useTheme()
  const { selectedOrganizations } = useThreatHubUI()
  const { organizations } = useOrganizations()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const canRescanLeaks = isInternalUser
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
  const [allLogs, setAllLogs] = useState<InfostealerLog[]>([]) // All loaded logs for domain filtering
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [counts, setCounts] = useState<Record<InfostealerType, number>>({
    EMPLOYEE: 0,
    THIRD_PARTY: 0,
    CUSTOMER: 0,
  })
  const [page, setPage] = useState(1)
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
  const [selectedCategory, setSelectedCategory] = useState<InfostealerType>("EMPLOYEE")
  const [searchTerm, setSearchTerm] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<InfostealerLog["status"] | "all">("all")
  const [domainFilter, setDomainFilter] = useState<string>("all")
  const [selectedLog, setSelectedLog] = useState<InfostealerLog | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({})
  const [drawerPasswordVisible, setDrawerPasswordVisible] = useState(false)
  const [updatingStatusIds, setUpdatingStatusIds] = useState<Record<string, boolean>>({})
  const [isRefreshing, setIsRefreshing] = useState(false)
  /** 0–100 when known, null = indeterminate. Set to 100 when job reports "finished". */
  const [populateProgress, setPopulateProgress] = useState<number | null>(null)
  /** Counts from status response (total, employees, thirdParty, customers) for progress display. */
  const [populateCounts, setPopulateCounts] = useState<{ total?: number; employees?: number; thirdParty?: number; customers?: number } | null>(null)

  // Sorting state
  const [sortColumn, setSortColumn] = useState<"ID" | "URL" | "Username" | "Status" | "Date">("Date")
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc")
  
  const fetchingRef = useRef(false)
  const prevDomainFilterRef = useRef<string>("all")

  // Debounce search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim())
    }, 300)
    return () => clearTimeout(handler)
  }, [searchTerm])

  // Fetch logs function
  const fetchLogs = useCallback(async () => {
    if (fetchingRef.current || orgsToFetch.length === 0) {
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
        orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(','),
      })

      setLogs(response.items)
      setPage(response.page || 1)
      setTotalRecords(response.total ?? 0)
      
      // Don't set allLogs here - let fetchAllPagesForDomain handle it
    } catch (error) {
      console.error("Failed to fetch logs:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to fetch logs",
        variant: "destructive",
      })
      setLogs([])
      setAllLogs([])
      setTotalRecords(0)
    } finally {
      setIsLoading(false)
      fetchingRef.current = false
    }
  }, [orgsToFetch, selectedCategory, page, pageSize, statusFilter, debouncedSearch, toast, useAllOrgReadMode])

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

  // Fetch all pages for dropdown (always fetch to populate domain list)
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
    const allPages: InfostealerLog[] = []
    let totalPages = 1

    try {
      // First fetch to get total count (without domain filter, but with current category/status/search)
      const firstResponse = await infostealerService.getLogs({
        type: selectedCategory,
        page: 1,
        limit: pageSize,
        status: statusFilter,
        search: debouncedSearch,
        orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(','),
      })

      allPages.push(...firstResponse.items)
      totalPages = Math.ceil((firstResponse.total ?? 0) / pageSize)

      // Fetch remaining pages
      if (totalPages > 1) {
        const remainingPages = Array.from({ length: totalPages - 1 }, (_, i) => i + 2)
        const pagePromises = remainingPages.map(pageNum =>
          infostealerService.getLogs({
            type: selectedCategory,
            page: pageNum,
            limit: pageSize,
            status: statusFilter,
            search: debouncedSearch,
            orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(','),
          })
        )

        const responses = await Promise.all(pagePromises)
        responses.forEach(response => {
          allPages.push(...response.items)
        })
      }

      setAllLogs(allPages)
    } catch (error) {
      console.error("Failed to fetch all pages for dropdown:", error)
      // Don't show toast for dropdown fetch failures, just log
    } finally {
      setIsLoadingMore(false)
      fetchingRef.current = false
    }
  }, [orgsToFetch, selectedCategory, pageSize, statusFilter, debouncedSearch, useAllOrgReadMode])

  // Fetch all pages when domain filter is applied
  const fetchAllPagesForDomain = useCallback(async () => {
    if (domainFilter === "all" || orgsToFetch.length === 0) {
      // Don't clear allLogs here - keep it for dropdown
      return
    }

    // Prevent concurrent fetches
    if (fetchingRef.current) {
      return
    }

    fetchingRef.current = true
    setIsLoadingMore(true)
    const allPages: InfostealerLog[] = []
    let totalPages = 1

    try {
      // First fetch to get total count
      const firstResponse = await infostealerService.getLogs({
        type: selectedCategory,
        page: 1,
        limit: pageSize,
        status: statusFilter,
        search: debouncedSearch,
        orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(','),
      })

      allPages.push(...firstResponse.items)
      totalPages = Math.ceil((firstResponse.total ?? 0) / pageSize)

      // Fetch remaining pages
      if (totalPages > 1) {
        const remainingPages = Array.from({ length: totalPages - 1 }, (_, i) => i + 2)
        const pagePromises = remainingPages.map(pageNum =>
          infostealerService.getLogs({
            type: selectedCategory,
            page: pageNum,
            limit: pageSize,
            status: statusFilter,
            search: debouncedSearch,
            orgId: useAllOrgReadMode ? undefined : orgsToFetch.join(','),
          })
        )

        const responses = await Promise.all(pagePromises)
        responses.forEach(response => {
          allPages.push(...response.items)
        })
      }

      setAllLogs(allPages)
    } catch (error) {
      console.error("Failed to fetch all pages:", error)
      toast({
        title: "Error",
        description: "Failed to load all records for domain filtering",
        variant: "destructive",
      })
    } finally {
      setIsLoadingMore(false)
      fetchingRef.current = false
    }
  }, [orgsToFetch, selectedCategory, pageSize, statusFilter, debouncedSearch, domainFilter, toast, useAllOrgReadMode])

  // Fetch logs whenever filters change or org changes
  useEffect(() => {
    if (orgsToFetch.length > 0) {
      fetchLogs()
    }
  }, [orgsToFetch, selectedCategory, page, pageSize, statusFilter, debouncedSearch, fetchLogs])

  // Fetch all pages for dropdown when orgs/category/status/search change (to populate domain list)
  // Only fetch if domainFilter is "all" - if a specific filter is active, fetchAllPagesForDomain will populate the data
  useEffect(() => {
    if (orgsToFetch.length > 0 && domainFilter === "all") {
      // Small delay to ensure fetchLogs completes if it's running
      const timeoutId = setTimeout(() => {
        fetchAllPagesForDropdown()
      }, 100)
      return () => clearTimeout(timeoutId)
    }
  }, [orgsToFetch, selectedCategory, statusFilter, debouncedSearch, domainFilter, fetchAllPagesForDropdown])

  // Refetch dropdown data when switching back to "all" from a specific domain filter
  useEffect(() => {
    if (domainFilter === "all" && orgsToFetch.length > 0 && prevDomainFilterRef.current !== "all") {
      // If we switched back to "all" from a specific filter, refetch dropdown data
      const timeoutId = setTimeout(() => {
        fetchAllPagesForDropdown()
      }, 100)
      prevDomainFilterRef.current = "all"
      return () => clearTimeout(timeoutId)
    }
    prevDomainFilterRef.current = domainFilter
  }, [domainFilter, orgsToFetch, fetchAllPagesForDropdown])

  // Clear allLogs when filters change (except domain filter which has its own effect)
  // But only clear if domain filter is NOT active, to keep dropdown populated
  useEffect(() => {
    if (domainFilter !== "all") {
      // If domain filter is active and other filters change, clear and let domain effect refetch
      setAllLogs([])
    }
    // Don't clear when domainFilter is "all" - keep data for dropdown
  }, [statusFilter, debouncedSearch, selectedCategory])

  // Fetch all pages when domain filter is applied
  useEffect(() => {
    if (domainFilter !== "all" && orgsToFetch.length > 0) {
      // Small delay to ensure fetchLogs completes if it's running
      const timeoutId = setTimeout(() => {
        fetchAllPagesForDomain()
      }, 100)
      return () => clearTimeout(timeoutId)
    }
    // Don't clear allLogs when domainFilter is "all" - keep it for dropdown
  }, [domainFilter, fetchAllPagesForDomain])

  // Fetch summary on mount and when org changes
  useEffect(() => {
    if (orgsToFetch.length > 0) {
      fetchSummary()
    }
  }, [orgsToFetch, fetchSummary])

  // Reset page when filters change
  useEffect(() => {
    setPage(1)
    setPageInput("1")
  }, [searchTerm, selectedCategory, statusFilter, domainFilter, orgsToFetch])

  // Sync pageInput with page when page changes externally
  useEffect(() => {
    setPageInput(String(page))
  }, [page])

  const handleCategorySelect = (type: InfostealerType) => {
    setSelectedCategory(type)
    setPage(1)
    setPageInput("1")
    setVisiblePasswords({})
  }

  const handlePageInputChange = (value: string) => {
    setPageInput(value)
  }

  const handlePageInputSubmit = () => {
    const pageNum = parseInt(pageInput, 10)
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize))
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
    const previousLogs = [...logs]
    const previousSelectedLog = selectedLog
    const cacheKey = String(id)

    // Optimistic update
    setLogs(prev => prev.map(log => String(log.id) === String(id) ? { ...log, status: newStatus } : log))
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
        // Refetch summary to get updated counts
        await fetchSummary()
      }
    } catch (error) {
      console.error("Failed to update status:", error)
      // Revert on error
      setLogs(previousLogs)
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
        if (pollResult === "done") {
          await Promise.all([fetchLogs(), fetchSummary()])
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
          await Promise.all([fetchLogs(), fetchSummary()])
        } else {
          toast({
            title: "Refresh taking longer",
            description: "Data may still be updating. Refreshing list.",
          })
          await Promise.all([fetchLogs(), fetchSummary()])
        }
      } else {
        const message =
          result.message?.replace(
            new RegExp(`organization ${result.org_id ?? ""}`, "gi"),
            `organization ${orgName}`
          ) ?? `Population process started for organization ${orgName}. This may take several minutes.`
        toast({ title: "Refresh started", description: message })
        setTimeout(() => {
          fetchLogs()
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

  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize))
  const showingFrom = totalRecords === 0 ? 0 : (page - 1) * pageSize + 1
  const showingTo = totalRecords === 0 ? 0 : Math.min(page * pageSize, totalRecords)
  const selectedLogKey = selectedLog ? String(selectedLog.id) : null

  // Update selected log when logs change
  useEffect(() => {
    if (logs.length > 0) {
      if (!selectedLog || !logs.some(log => String(log.id) === String(selectedLog.id))) {
        setSelectedLog(logs[0])
      }
    } else {
      setSelectedLog(null)
    }
  }, [logs, selectedLog])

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

  const handleSort = (column: "ID" | "URL" | "Username" | "Status" | "Date") => {
    if (sortColumn === column) {
      // Toggle direction if clicking the same column
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      // Set new column with default descending direction
      setSortColumn(column)
      setSortDirection("desc")
    }
  }

  // Extract unique domains from all available logs
  // Use allLogs if available (when domain filter is active), otherwise use current page logs
  const uniqueDomains = useMemo(() => {
    const domains = new Set<string>()
    // Combine logs and allLogs to get all available data for domain list
    const allAvailableLogs = [...logs, ...allLogs]
    // Remove duplicates by ID
    const uniqueLogs = Array.from(
      new Map(allAvailableLogs.map(log => [String(log.id), log])).values()
    )
    
    uniqueLogs.forEach((log) => {
      const domain = getUrlDomain(log.url)
      if (domain && domain !== "N/A") {
        domains.add(domain)
      }
    })
    return Array.from(domains).sort()
  }, [logs, allLogs])

  // Sort logs based on selected column and direction
  const sortedLogs = useMemo(() => {
    // Use allLogs if domain filter is active, otherwise use current page logs
    const sourceLogs = domainFilter !== "all" && allLogs.length > 0 ? allLogs : logs
    let filtered = [...sourceLogs]
    
    // Apply domain filter
    if (domainFilter !== "all") {
      filtered = filtered.filter((log) => {
        const domain = getUrlDomain(log.url)
        return domain === domainFilter
      })
    }
    
    const sorted = [...filtered]
    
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
          // Sort by date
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
      
      // Apply sort direction
      return sortDirection === "asc" ? comparison : -comparison
    })
    
    return sorted
  }, [logs, allLogs, sortColumn, sortDirection, domainFilter])

  // Calculate filtered total
  const filteredTotal = useMemo(() => {
    if (domainFilter !== "all" && allLogs.length > 0) {
      return sortedLogs.length
    }
    return totalRecords
  }, [sortedLogs, domainFilter, allLogs, totalRecords])

  // Paginate filtered results when domain filter is active, otherwise use normal pagination
  const displayLogs = useMemo(() => {
    if (domainFilter !== "all" && allLogs.length > 0) {
      // Paginate the filtered results according to pageSize
      const startIndex = (page - 1) * pageSize
      const endIndex = startIndex + pageSize
      return sortedLogs.slice(startIndex, endIndex)
    }
    // Normal pagination for current page (already filtered by API)
    return sortedLogs
  }, [sortedLogs, domainFilter, allLogs, page, pageSize])

  // Calculate pagination for filtered results
  const filteredTotalPages = useMemo(() => {
    if (domainFilter !== "all" && allLogs.length > 0) {
      return Math.max(1, Math.ceil(filteredTotal / pageSize))
    }
    return totalPages
  }, [filteredTotal, pageSize, domainFilter, allLogs, totalPages])

  const filteredShowingFrom = useMemo(() => {
    if (domainFilter !== "all" && allLogs.length > 0) {
      return filteredTotal === 0 ? 0 : (page - 1) * pageSize + 1
    }
    return showingFrom
  }, [filteredTotal, page, pageSize, domainFilter, allLogs, showingFrom])

  const filteredShowingTo = useMemo(() => {
    if (domainFilter !== "all" && allLogs.length > 0) {
      return filteredTotal === 0 ? 0 : Math.min(page * pageSize, filteredTotal)
    }
    return showingTo
  }, [filteredTotal, page, pageSize, domainFilter, allLogs, showingTo])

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
            <Button variant="outline" className="bg-transparent">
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
        <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>{reverseCategoryMap[selectedCategory]} Logs</CardTitle>
            <div className="flex items-center gap-2 mt-1">
              {(isLoading || (isLoadingMore && domainFilter !== "all")) && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
              <p className="text-sm text-muted-foreground">
                {domainFilter !== "all" && allLogs.length > 0
                  ? `${filteredTotal} filtered records`
                  : `${totalRecords} records found`}
                {isLoadingMore && domainFilter !== "all" && " (loading more...)"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by ID, URL, username..."
              className="h-9 w-full md:w-[240px]"
            />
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
            <Select 
              value={domainFilter} 
              onValueChange={setDomainFilter}
            >
              <SelectTrigger className="h-9 w-[180px]">
                <SelectValue placeholder="All Domains" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Domains</SelectItem>
                {uniqueDomains.map((domain) => (
                  <SelectItem key={domain} value={domain}>
                    {domain}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-lg border border-border/70">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow>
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
                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Loading data...
                      </div>
                    </TableCell>
                  </TableRow>
                ) : logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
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
                        <TableCell>{log.username}</TableCell>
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
          {((domainFilter !== "all" && allLogs.length > 0) ? filteredTotal > 0 : totalRecords > 0) && (
            <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-4">
                <span>
                  {domainFilter !== "all" && allLogs.length > 0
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
              {((domainFilter !== "all" && allLogs.length > 0) ? filteredTotalPages > 1 : totalPages > 1) && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-transparent"
                    disabled={page <= 1 || isLoading || (isLoadingMore && domainFilter !== "all")}
                    onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm">Page</span>
                  <Input
                    type="number"
                    min={1}
                    max={domainFilter !== "all" && allLogs.length > 0 ? filteredTotalPages : totalPages}
                    value={pageInput}
                    onChange={(e) => handlePageInputChange(e.target.value)}
                    onKeyDown={handlePageInputKeyDown}
                    onBlur={handlePageInputSubmit}
                    className="w-16 h-8 text-center text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]"
                  />
                  <span className="text-sm">
                    of {domainFilter !== "all" && allLogs.length > 0 ? filteredTotalPages : totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-transparent"
                    disabled={
                      (domainFilter !== "all" && allLogs.length > 0 
                        ? page >= filteredTotalPages || filteredTotal === 0
                        : page >= totalPages || totalRecords === 0) 
                      || isLoading 
                      || (isLoadingMore && domainFilter !== "all")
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
              </div>
            </div>
          </div>
        </div>
        </>
      )}
    </div>
  )
}
