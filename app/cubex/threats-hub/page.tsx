"use client"

import type React from "react"
import { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useToast } from "@/components/ui/use-toast"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useThreats, type Incident, type Comment, type TimelineEvent } from "@/hooks/use-threats"
import { SubmitThreatDialog } from "@/app/cubex/threats-hub/components/SubmitThreatDialog"
import { apiClient } from "@/lib/api-client"
import {
  enablePreAuthorizationRules,
  getPreAuthRules,
  incidentTypeOptions,
  PREAUTH_UPDATED_EVENT,
  PROMOTION_EVENT,
  getPromotedIncidents,
  setPreAuthRulesForOrg,
} from "@/lib/pre-authorization"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Eye,
  ExternalLink,
  FileDown,
  Info,
  Loader2,
  Pencil,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Settings,
  Tag,
  Trash2,
  Upload,
  MessageSquare,
  Paperclip,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react"

// Helper functions and types are now imported from useThreats hook

type ViewMode = "cards" | "table"
type ColumnKey = "type" | "tags" | "created" | "severity" | "status"
type DateFilterMode = "all" | "last24" | "last7" | "last30" | "custom"
type BulkAction =
  | "reopen"
  | "bulkTag"
  | "uploadAttachment"
  | "uploadScreenshot"
  | "changeSource"
  | "changeStatus"
  | "changeSeverity"
  | "editIncident"
  | "requestTakedown"
  | "delete"

type OrganizationOption = {
  id: string
  name: string
}

// Types are now imported from useThreats hook

const severityMap: Record<string, "destructive" | "default" | "secondary" | "outline"> = {
  Critical: "destructive",
  High: "default",
  Medium: "secondary",
  Low: "outline",
}

const severityChipStyles: Record<string, string> = {
  Critical: "border-rose-500/40 bg-rose-500/15 text-rose-200",
  High: "border-amber-500/40 bg-amber-500/15 text-amber-200",
  Medium: "border-yellow-500/40 bg-yellow-500/15 text-yellow-100",
  Low: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
  Info: "border-sky-500/40 bg-sky-500/15 text-sky-200",
}

const statusChipStyles: Record<string, string> = {
  Open: "border-sky-500/40 bg-sky-500/15 text-sky-200",
  Investigating: "border-violet-500/40 bg-violet-500/15 text-violet-200",
  "In Progress": "border-amber-500/40 bg-amber-500/15 text-amber-200",
  "Work In Progress": "border-amber-500/40 bg-amber-500/15 text-amber-200",
  "Awaiting Feedback": "border-sky-500/40 bg-sky-500/15 text-sky-200",
  "Takedown Requested": "border-cyan-500/40 bg-cyan-500/15 text-cyan-200",
  Resolved: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
  Closed: "border-slate-500/40 bg-slate-500/15 text-slate-200",
  "To Check By Customer": "border-amber-500/40 bg-amber-500/15 text-amber-200",
  Approved: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
  Monitoring: "border-sky-500/40 bg-sky-500/15 text-sky-200",
}

function formatLocalDateTime(value: string | null | undefined): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  const pad2 = (n: number) => String(n).padStart(2, "0")
  const yyyy = date.getFullYear()
  const mm = pad2(date.getMonth() + 1)
  const dd = pad2(date.getDate())
  const hh = pad2(date.getHours())
  const mi = pad2(date.getMinutes())
  const ss = pad2(date.getSeconds())
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`
}

function threatStatusToApiFormat(status: string): string {
  const normalized = status.trim().toLowerCase()
  const map: Record<string, string> = {
    open: "Open",
    "awaiting feedback": "awaiting feedback",
    "work in progress": "work in progress",
    "takedown completed": "takedown completed",
    closed: "closed",
    approved: "Approved",
    rejected: "Rejected",
    // Common aliases
    "in progress": "work in progress",
    "takedown requested": "work in progress",
  }
  return map[normalized] ?? status
}

function severityToApiFormat(severity: string): string {
  const normalized = severity.trim().toLowerCase()
  const map: Record<string, string> = {
    critical: "CRITICAL",
    high: "HIGH",
    medium: "MEDIUM",
    low: "LOW",
  }
  return map[normalized] ?? severity
}

const DETECTION_SOURCE_OPTIONS = ["CyberCube", "Member submitted"] as const

function parseLocalDateInput(value: string): Date | null {
  // Input from <input type="date" /> is "YYYY-MM-DD"
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) return null
  const year = Number(match[1])
  const monthIndex = Number(match[2]) - 1
  const day = Number(match[3])
  if (!Number.isFinite(year) || !Number.isFinite(monthIndex) || !Number.isFinite(day)) return null
  return new Date(year, monthIndex, day)
}

const columnOptions: Array<{ key: ColumnKey; label: string }> = [
  { key: "type", label: "Type" },
  { key: "tags", label: "Tags" },
  { key: "created", label: "Created At" },
  { key: "severity", label: "Severity" },
  { key: "status", label: "Status" },
]

const timelineStyles: Record<
  string,
  { icon: React.ReactNode; badge: string; ring: string; label: string }
> = {
  created: {
    icon: <CheckCircle2 className="h-4 w-4" />,
    badge: "bg-emerald-500/15 text-emerald-300",
    ring: "bg-emerald-500/20",
    label: "Created",
  },
  status: {
    icon: <Info className="h-4 w-4" />,
    badge: "bg-sky-500/15 text-sky-300",
    ring: "bg-sky-500/20",
    label: "Status",
  },
  action: {
    icon: <ShieldAlert className="h-4 w-4" />,
    badge: "bg-amber-500/15 text-amber-300",
    ring: "bg-amber-500/20",
    label: "Action",
  },
  success: {
    icon: <CheckCircle2 className="h-4 w-4" />,
    badge: "bg-emerald-500/15 text-emerald-300",
    ring: "bg-emerald-500/20",
    label: "Success",
  },
  warning: {
    icon: <AlertTriangle className="h-4 w-4" />,
    badge: "bg-rose-500/15 text-rose-300",
    ring: "bg-rose-500/20",
    label: "Warning",
  },
}

export default function ThreatsHubPage() {
  const router = useRouter()
  const { toast } = useToast()
  const searchParams = useSearchParams()
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations, setSelectedOrganizations } = useThreatHubUI()
  const { incidents: incidentRows, isLoading, error, refetch } = useThreats()
  const [mounted, setMounted] = useState(false)
  
  // Track client-side mount to prevent hydration mismatches for client-only data
  useEffect(() => {
    setMounted(true)
  }, [])
  const [activeIncidentId, setActiveIncidentId] = useState("")
  
  // Update activeIncidentId when incidentRows changes
  useEffect(() => {
    if (incidentRows.length > 0 && (!activeIncidentId || !incidentRows.find(inc => inc.id === activeIncidentId))) {
      setActiveIncidentId(incidentRows[0].id)
    } else if (incidentRows.length === 0) {
      setActiveIncidentId("")
    }
  }, [incidentRows, activeIncidentId])
  const [selectedIncidentIds, setSelectedIncidentIds] = useState<string[]>([])
  const [globalSearchQuery, setGlobalSearchQuery] = useState("")
  const [debouncedGlobalSearchQuery, setDebouncedGlobalSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [severityFilter, setSeverityFilter] = useState("all")
  const [typeFilter, setTypeFilter] = useState("all")
  const [sourceFilter, setSourceFilter] = useState("all")
  const [dateFilterMode, setDateFilterMode] = useState<DateFilterMode>("all")
  const [customStartDate, setCustomStartDate] = useState("")
  const [customEndDate, setCustomEndDate] = useState("")
  const [isSidePanelOpen, setIsSidePanelOpen] = useState(false)
  const [activeSidePanelTab, setActiveSidePanelTab] = useState("details")
  const [activeScreenshot, setActiveScreenshot] = useState("")
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>("cards")
  const [visibleColumns, setVisibleColumns] = useState<Record<ColumnKey, boolean>>({
    type: true,
    tags: true,
    created: true,
    severity: true,
    status: true,
  })
  const [currentPage, setCurrentPage] = useState<number>(1)
  const [pageInput, setPageInput] = useState("1")
  const [itemsPerPage, setItemsPerPage] = useState<number>(25)
  const [preAuthDrawerOpen, setPreAuthDrawerOpen] = useState(false)
  const [preAuthOrgId, setPreAuthOrgId] = useState<string>("")
  const [preAuthRules, setPreAuthRules] = useState<Record<string, boolean>>({})
  const [activeBulkAction, setActiveBulkAction] = useState<BulkAction | null>(null)
  const [isBulkActionSubmitting, setIsBulkActionSubmitting] = useState(false)
  const [bulkActionFormError, setBulkActionFormError] = useState<string | null>(null)
  const [bulkTags, setBulkTags] = useState<string[]>([])
  const [availableTags, setAvailableTags] = useState<string[]>(["Brand Abuse", "Phishing", "VVIP", "Urgent"])
  const [newTagInput, setNewTagInput] = useState("")
  const [bulkAttachmentUrl, setBulkAttachmentUrl] = useState("")
  const [bulkScreenshotUrl, setBulkScreenshotUrl] = useState("")
  const [bulkSource, setBulkSource] = useState("")
  const [bulkStatus, setBulkStatus] = useState("")
  const [bulkSeverity, setBulkSeverity] = useState("")
  const [deleteConfirmText, setDeleteConfirmText] = useState("")
  const [editingIncidentId, setEditingIncidentId] = useState<string | null>(null)
  const [editPreserveSelection, setEditPreserveSelection] = useState(false)
  const [editUrl, setEditUrl] = useState("")
  const [editThreatStatus, setEditThreatStatus] = useState("")
  const [editSeverity, setEditSeverity] = useState("")
  const [editReportedBy, setEditReportedBy] = useState("")
  const [imagePreviewSrc, setImagePreviewSrc] = useState<string | null>(null)
  const [takedownRequestId, setTakedownRequestId] = useState<string | null>(null)
  const [isRequestingTakedown, setIsRequestingTakedown] = useState(false)
  const [isBulkRequestingTakedown, setIsBulkRequestingTakedown] = useState(false)
  const commentsEndRef = useRef<HTMLDivElement | null>(null)
  const canEditPreAuthRules = true
  const preAuthIncidentTypes = useMemo(
    () => Array.from(new Set(incidentTypeOptions)),
    [],
  )

  // Default empty incident to prevent undefined errors
  const defaultIncident: Incident = {
    id: "",
    findingId: "",
    title: "No incident selected",
    summary: "",
    url: "",
    platform: "",
    organizationId: "",
    organizationName: "",
    severity: "Low",
    status: "Open",
    type: "",
    tags: [],
    source: "",
    added: new Date().toISOString(),
    modified: new Date().toISOString(),
    screenshots: ["/placeholder.jpg"],
    comments: [],
    timeline: [],
  }

  const selectedIncident = useMemo(
    () => {
      if (incidentRows.length === 0) {
        return defaultIncident
      }
      return incidentRows.find((incident) => incident.id === activeIncidentId) ?? incidentRows[0] ?? defaultIncident
    },
    [activeIncidentId, incidentRows],
  )

  const organizationOptions = useMemo<OrganizationOption[]>(() => {
    const map = new Map<string, OrganizationOption>()
    organizations.forEach((org) => {
      map.set(org.id, { id: org.id, name: org.name })
    })
    incidentRows.forEach((incident) => {
      if (!map.has(incident.organizationId)) {
        map.set(incident.organizationId, {
          id: incident.organizationId,
          name: incident.organizationName,
        })
      }
    })
    return Array.from(map.values())
  }, [organizations, incidentRows])

  const organizationNameById = useMemo(() => {
    const map = new Map<string, string>()
    organizationOptions.forEach((org) => {
      map.set(org.id, org.name)
    })
    return map
  }, [organizationOptions])

  const selectedOrganizationNames = useMemo(
    () =>
      selectedOrganizations
        .map((id) => organizationNameById.get(id))
        .filter((name): name is string => Boolean(name)),
    [organizationNameById, selectedOrganizations],
  )

  const stats = useMemo(
    () => ({
      critical: incidentRows.filter((incident) => incident.severity === "Critical").length,
      high: incidentRows.filter((incident) => incident.severity === "High").length,
      medium: incidentRows.filter((incident) => incident.severity === "Medium").length,
      low: incidentRows.filter((incident) => incident.severity === "Low").length,
    }),
    [incidentRows],
  )

  // Removed initialization logic - let useThreatHubUI handle persistence from localStorage
  // This matches the approach used in cubesight module

  useEffect(() => {
    if (!enablePreAuthorizationRules) return
    if (!preAuthOrgId && organizationOptions.length > 0) {
      setPreAuthOrgId(selectedOrganizationId ?? organizationOptions[0].id)
    }
  }, [organizationOptions, preAuthOrgId, selectedOrganizationId])

  useEffect(() => {
    if (!enablePreAuthorizationRules || !preAuthOrgId) return
    const loadRules = () => {
      setPreAuthRules(getPreAuthRules(preAuthOrgId))
    }
    loadRules()
    const handleUpdate = () => loadRules()
    window.addEventListener(PREAUTH_UPDATED_EVENT, handleUpdate)
    return () => window.removeEventListener(PREAUTH_UPDATED_EVENT, handleUpdate)
  }, [preAuthOrgId])

  // Update active screenshot when incident changes
  useEffect(() => {
    if (incidentRows.length > 0 && activeIncidentId) {
      const incident = incidentRows.find(inc => inc.id === activeIncidentId)
      if (incident && incident.screenshots && incident.screenshots.length > 0) {
        setActiveScreenshot(incident.screenshots[0])
      }
    }
  }, [activeIncidentId, incidentRows])

  useEffect(() => {
    const normalized = globalSearchQuery.trim()
    if (!normalized) {
      setDebouncedGlobalSearchQuery("")
      return
    }
    const normalizedLower = normalized.toLowerCase()
    const normalizedIncidentId = normalizedLower.startsWith("inc-")
      ? normalizedLower.replace("inc-", "")
      : normalizedLower
    const isExactMatch = incidentRows.some(
      (incident) =>
        incident.id?.toLowerCase() === normalizedIncidentId ||
        (incident.findingId && String(incident.findingId).toLowerCase() === normalizedLower),
    )
    if (isExactMatch) {
      setDebouncedGlobalSearchQuery(normalized)
      return
    }
    const handle = window.setTimeout(() => {
      setDebouncedGlobalSearchQuery(normalized)
    }, 400)
    return () => window.clearTimeout(handle)
  }, [globalSearchQuery, incidentRows])

  const statusOptions = useMemo(() => {
    const unique = new Set(incidentRows.map((incident) => incident.status))
    const dashboardStatuses = [
      "Awaiting Feedback",
      "Work In Progress",
      "Takedown Completed",
      "Closed",
    ]
    dashboardStatuses.forEach((status) => unique.add(status))
    if (statusFilter !== "all") {
      unique.add(statusFilter)
    }
    return ["all", ...Array.from(unique)]
  }, [incidentRows, statusFilter])

  const severityOptions = useMemo(() => {
    const unique = new Set(incidentRows.map((incident) => incident.severity))
    return ["all", ...Array.from(unique)]
  }, [incidentRows])

  const typeOptions = useMemo(() => {
    const unique = new Set(incidentRows.map((incident) => incident.type))
    if (typeFilter !== "all") {
      unique.add(typeFilter)
    }
    return ["all", ...Array.from(unique)]
  }, [incidentRows, typeFilter])

  const sourceOptions = useMemo(() => {
    const unique = new Set(incidentRows.map((incident) => incident.source))
    if (sourceFilter !== "all") {
      unique.add(sourceFilter)
    }
    return ["all", ...Array.from(unique)]
  }, [incidentRows, sourceFilter])

  const filteredIncidents = useMemo(() => {
    const normalizedQuery = debouncedGlobalSearchQuery.trim().toLowerCase()
    const normalizedIncidentId = normalizedQuery.startsWith("inc-")
      ? normalizedQuery.replace("inc-", "")
      : normalizedQuery
    const nowMs = Date.now()
    const rollingThresholdMs = (() => {
      if (dateFilterMode === "last24") return nowMs - 24 * 60 * 60 * 1000
      if (dateFilterMode === "last7") return nowMs - 7 * 24 * 60 * 60 * 1000
      if (dateFilterMode === "last30") return nowMs - 30 * 24 * 60 * 60 * 1000
      return null
    })()

    const customStartLocal = customStartDate ? parseLocalDateInput(customStartDate) : null
    const customEndLocal = customEndDate ? parseLocalDateInput(customEndDate) : null
    const customStartMs = customStartLocal ? customStartLocal.getTime() : null
    const customEndMs = customEndLocal
      ? new Date(
          customEndLocal.getFullYear(),
          customEndLocal.getMonth(),
          customEndLocal.getDate(),
          23,
          59,
          59,
          999,
        ).getTime()
      : null

    const filtered = incidentRows.filter((incident) => {
      const incidentDateMs = Date.parse(incident.added)
      const hasValidIncidentDate = !Number.isNaN(incidentDateMs)
      const matchesQuery =
        !normalizedQuery ||
        (incident.url && incident.url.toLowerCase().includes(normalizedQuery)) ||
        (incident.id && incident.id.toLowerCase().includes(normalizedIncidentId)) ||
        (incident.findingId && String(incident.findingId).toLowerCase().includes(normalizedQuery)) ||
        (incident.title && incident.title.toLowerCase().includes(normalizedQuery))
      const matchesStatus = statusFilter === "all" || incident.status === statusFilter
      const matchesSeverity = severityFilter === "all" || incident.severity === severityFilter
      const matchesType = typeFilter === "all" || incident.type === typeFilter
      const matchesSource = sourceFilter === "all" || incident.source === sourceFilter
      const matchesOrganization =
        selectedOrganizations.length === 0 ||
        selectedOrganizations.includes(incident.organizationId) ||
        selectedOrganizationNames.includes(incident.organizationName)
      const matchesDate =
        dateFilterMode === "all"
          ? true
          : dateFilterMode === "custom"
            ? hasValidIncidentDate &&
              (!customStartMs || incidentDateMs >= customStartMs) &&
              (!customEndMs || incidentDateMs <= customEndMs)
            : rollingThresholdMs !== null
              ? hasValidIncidentDate && incidentDateMs >= rollingThresholdMs
              : true

      return (
        matchesQuery &&
        matchesStatus &&
        matchesSeverity &&
        matchesType &&
        matchesSource &&
        matchesOrganization &&
        matchesDate
      )
    })

    return [...filtered].sort((a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime())
  }, [
    incidentRows,
    debouncedGlobalSearchQuery,
    statusFilter,
    severityFilter,
    typeFilter,
    sourceFilter,
    dateFilterMode,
    customStartDate,
    customEndDate,
    selectedOrganizations,
    selectedOrganizationNames,
  ])

  // Pagination calculations (similar to workspace table)
  const totalIncidents = filteredIncidents.length
  const totalPages = Math.ceil(totalIncidents / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedIncidents = useMemo(
    () => filteredIncidents.slice(startIndex, endIndex),
    [filteredIncidents, startIndex, endIndex],
  )

  // Reset to page 1 and clear selections when filters change or items per page changes
  useEffect(() => {
    setCurrentPage(1)
    setPageInput("1")
    setSelectedIncidentIds([])
  }, [filteredIncidents.length, itemsPerPage])

  const startItem = totalIncidents === 0 ? 0 : startIndex + 1
  const endItem = Math.min(endIndex, totalIncidents)

  // Sync pageInput with currentPage (leaks-style pagination input)
  useEffect(() => {
    setPageInput(String(currentPage))
  }, [currentPage])

  const handlePageInputChange = (value: string) => {
    setPageInput(value)
  }

  const handlePageInputSubmit = () => {
    const maxPages = Math.max(1, totalPages || 1)
    const pageNum = parseInt(pageInput, 10)
    if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= maxPages) {
      setCurrentPage(pageNum)
    } else {
      setPageInput(String(currentPage))
    }
  }

  const handlePageInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handlePageInputSubmit()
    }
  }

  const pageIncidentIds = useMemo(
    () => paginatedIncidents.map((incident) => incident.id),
    [paginatedIncidents],
  )

  const allPageSelected =
    pageIncidentIds.length > 0 &&
    pageIncidentIds.every((id) => selectedIncidentIds.includes(id))
  const somePageSelected = pageIncidentIds.some((id) => selectedIncidentIds.includes(id))
  const headerCheckboxState = allPageSelected ? true : somePageSelected ? "indeterminate" : false

  useEffect(() => {
    if (filteredIncidents.length === 0) {
      return
    }
    if (!filteredIncidents.find((incident) => incident.id === activeIncidentId)) {
      setActiveIncidentId(filteredIncidents[0].id)
    }
  }, [filteredIncidents, activeIncidentId])

  useEffect(() => {
    setActiveScreenshot(selectedIncident.screenshots[0])
    setIsDescriptionExpanded(false)
  }, [selectedIncident])

  useEffect(() => {
    commentsEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [selectedIncident, activeSidePanelTab, isSidePanelOpen])

  const hasAppliedQuery = useRef(false)

  useEffect(() => {
    if (hasAppliedQuery.current) return
    if (!searchParams) return

    const orgIdsParam = searchParams.get("orgIds")
    const fromParam = searchParams.get("from")
    const toParam = searchParams.get("to")
    const statusParam = searchParams.get("status")
    const categoryParam = searchParams.get("category")
    const incidentIdParam = searchParams.get("incidentId")
    const findingIdParam = searchParams.get("findingId")
    const qParam = searchParams.get("q")

    if (orgIdsParam) {
      const parsed = orgIdsParam.split(",").map((id) => id.trim()).filter(Boolean)
      if (parsed.length > 0) {
        setSelectedOrganizations(parsed)
      }
    }

    if (fromParam || toParam) {
      setDateFilterMode("custom")
      if (fromParam) setCustomStartDate(fromParam)
      if (toParam) setCustomEndDate(toParam)
    }

    if (statusParam) {
      setStatusFilter(statusParam)
    }
    if (categoryParam) {
      setTypeFilter(categoryParam)
    }
    if (qParam) {
      setGlobalSearchQuery(qParam)
    } else if (findingIdParam) {
      setGlobalSearchQuery(findingIdParam)
    }

    if (incidentIdParam) {
      const normalized = incidentIdParam.toLowerCase().startsWith("inc-")
        ? incidentIdParam.slice(4)
        : incidentIdParam
      const match = incidentRows.find((incident) => incident.id === normalized)
      if (match) {
        setActiveIncidentId(match.id)
        setIsSidePanelOpen(true)
        setActiveSidePanelTab("details")
      } else {
        setGlobalSearchQuery(incidentIdParam)
      }
    }

    hasAppliedQuery.current = true
  }, [incidentRows, searchParams, setSelectedOrganizations])

  const openIncident = (incidentId: string, defaultTab = "details") => {
    setActiveIncidentId(incidentId)
    setActiveSidePanelTab(defaultTab)
    setIsSidePanelOpen(true)
  }

  const handleCopyIncidentId = async (incidentId: string) => {
    const incidentLabel = `INC-${incidentId}`
    try {
      await navigator.clipboard.writeText(incidentLabel)
      toast({ title: "Incident ID copied", description: incidentLabel })
    } catch (error) {
      toast({ title: "Copy failed", description: "Unable to copy incident ID." })
    }
  }

  const requestTakedown = async (incidentId: string) => {
    if (isRequestingTakedown) return
    setIsRequestingTakedown(true)
    try {
      const response = await apiClient.patch(
        `/organizations/threat/${encodeURIComponent(incidentId)}`,
        { threatStatus: "work in progress" },
        undefined,
        true,
      )

      if (response.error) {
        toast({
          title: "Error",
          description: response.error || "Failed to request takedown",
          variant: "destructive",
        })
        setIsRequestingTakedown(false)
        return
      }

      const incidentLabel = `INC-${incidentId}`
      toast({
        title: "Takedown requested",
        description: `Takedown request submitted for ${incidentLabel}. Status updated to "work in progress".`,
      })

      await refetch()
      // Wait a bit for React to re-render with the updated data before closing dialog
      await new Promise((resolve) => setTimeout(resolve, 300))
      setTakedownRequestId(null)
    } catch (err: any) {
      console.error("Error requesting takedown:", err)
      toast({
        title: "Error",
        description: err?.message || "Failed to request takedown",
        variant: "destructive",
      })
    } finally {
      setIsRequestingTakedown(false)
    }
  }

  const handleRequestTakedown = (incidentId: string) => {
    setTakedownRequestId(incidentId)
  }

  const toggleIncidentSelection = (incidentId: string) => {
    setSelectedIncidentIds((prev) =>
      prev.includes(incidentId) ? prev.filter((id) => id !== incidentId) : [...prev, incidentId],
    )
  }

  const toggleSelectAllFiltered = () => {
    if (allPageSelected) {
      setSelectedIncidentIds((prev) => prev.filter((id) => !pageIncidentIds.includes(id)))
      return
    }
    setSelectedIncidentIds((prev) => Array.from(new Set([...prev, ...pageIncidentIds])))
  }

  const bulkReopenIncidents = async (incidentIds: string[]) => {
    const results = await Promise.allSettled(
      incidentIds.map((incidentId) =>
        apiClient.post(`/organizations/threat/reopen/${encodeURIComponent(incidentId)}`, null, undefined, true),
      ),
    )

    const successCount = results.filter(
      (r) => r.status === "fulfilled" && !r.value.error,
    ).length
    const failCount = incidentIds.length - successCount

    toast({
      title: failCount === 0 ? "Success" : "Partial success",
      description:
        failCount === 0
          ? `Reopened ${successCount} incident(s).`
          : `Reopened ${successCount} incident(s), ${failCount} failed.`,
      variant: failCount === incidentIds.length ? "destructive" : "default",
    })
  }

  const bulkApplyTags = async (incidentIds: string[], tags: string[]) => {
    const response = await apiClient.post(
      "/organizations/incidents/tags",
      { incidentIds, tags },
      undefined,
      true,
    )
    if (response.error) {
      return { ok: false as const, error: response.error }
    }
    toast({
      title: "Success",
      description: `Tags added to ${incidentIds.length} incident(s).`,
    })
    return { ok: true as const }
  }

  const bulkUploadAttachment = async (incidentIds: string[], attachmentUrl: string) => {
    const response = await apiClient.post(
      "/organizations/threat/bulk-update",
      { incidentIds, attachment: attachmentUrl },
      undefined,
      true,
    )
    if (response.error) {
      toast({ title: "Error", description: response.error, variant: "destructive" })
      return
    }
    toast({ title: "Success", description: `Attachment updated for ${incidentIds.length} incident(s).` })
  }

  const bulkUploadScreenshot = async (incidentIds: string[], screenshotUrl: string) => {
    const response = await apiClient.post(
      "/organizations/threat/bulk-update",
      { incidentIds, screenshot: screenshotUrl },
      undefined,
      true,
    )
    if (response.error) {
      toast({ title: "Error", description: response.error, variant: "destructive" })
      return
    }
    toast({ title: "Success", description: `Screenshot updated for ${incidentIds.length} incident(s).` })
  }

  const bulkChangeDetectionSource = async (incidentIds: string[], reportedBy: string) => {
    const response = await apiClient.post(
      "/organizations/threat/bulk-update",
      { incidentIds, reportedBy },
      undefined,
      true,
    )
    if (response.error) {
      toast({ title: "Error", description: response.error, variant: "destructive" })
      return
    }
    toast({ title: "Success", description: `Detection source updated for ${incidentIds.length} incident(s).` })
  }

  const bulkChangeStatus = async (incidentIds: string[], status: string) => {
    const apiStatus = threatStatusToApiFormat(status)
    const response = await apiClient.post(
      "/organizations/threat/bulk-update",
      { incidentIds, threatStatus: apiStatus },
      undefined,
      true,
    )
    if (response.error) {
      toast({ title: "Error", description: response.error, variant: "destructive" })
      return
    }
    toast({ title: "Success", description: `Status updated for ${incidentIds.length} incident(s).` })
  }

  const bulkChangeSeverity = async (incidentIds: string[], severity: string) => {
    const apiSeverity = severityToApiFormat(severity)
    const response = await apiClient.post(
      "/organizations/threat/bulk-update",
      { incidentIds, severity: apiSeverity },
      undefined,
      true,
    )
    if (response.error) {
      toast({ title: "Error", description: response.error, variant: "destructive" })
      return
    }
    toast({ title: "Success", description: `Severity updated for ${incidentIds.length} incident(s).` })
  }

  const bulkRequestTakedown = async (incidentIds: string[]) => {
    if (isBulkRequestingTakedown) return
    setIsBulkRequestingTakedown(true)
    try {
      const results = await Promise.allSettled(
        incidentIds.map((incidentId) =>
          apiClient.patch(
            `/organizations/threat/${encodeURIComponent(incidentId)}`,
            { threatStatus: "work in progress" },
            undefined,
            true,
          ),
        ),
      )

      const successCount = results.filter(
        (r) => r.status === "fulfilled" && !r.value.error,
      ).length
      const failCount = incidentIds.length - successCount

      toast({
        title: failCount === 0 ? "Success" : "Partial success",
        description:
          failCount === 0
            ? `Takedown requested for ${successCount} incident(s). Status updated to "work in progress".`
            : `Takedown requested for ${successCount} incident(s), ${failCount} failed.`,
        variant: failCount === incidentIds.length ? "destructive" : "default",
      })
    } finally {
      setIsBulkRequestingTakedown(false)
    }
  }

  const openIncidentEdit = (
    incidentId: string,
    options?: {
      preserveSelection?: boolean
    },
  ) => {
    const incident = incidentRows.find((item) => item.id === incidentId)
    setEditingIncidentId(incidentId)
    setEditPreserveSelection(Boolean(options?.preserveSelection))
    setEditUrl(incident?.url ?? "")
    setEditThreatStatus(incident?.status ?? "")
    setEditSeverity(incident?.severity ?? "")
    setEditReportedBy(incident?.source ?? "")
    setActiveBulkAction("editIncident")
  }

  const bulkDeleteThreats = async (incidentIds: string[]) => {
    const results = await Promise.allSettled(
      incidentIds.map((incidentId) =>
        apiClient.delete(`/organizations/threat/${encodeURIComponent(incidentId)}`, undefined, true),
      ),
    )
    const successCount = results.filter((r) => r.status === "fulfilled" && !r.value.error).length
    const failCount = incidentIds.length - successCount
    toast({
      title: failCount === 0 ? "Success" : "Partial success",
      description:
        failCount === 0
          ? `Deleted ${successCount} incident(s).`
          : `Deleted ${successCount} incident(s), ${failCount} failed.`,
      variant: failCount === incidentIds.length ? "destructive" : "default",
    })
  }

  const handleBulkAction = (action: BulkAction) => {
    if (action === "editIncident") {
      if (selectedIncidentIds.length === 1) {
        openIncidentEdit(selectedIncidentIds[0])
      }
      return
    }
    setActiveBulkAction(action)
  }

  const resetBulkInputs = () => {
    setBulkTags([])
    setBulkAttachmentUrl("")
    setBulkScreenshotUrl("")
    setBulkSource("")
    setBulkStatus("")
    setBulkSeverity("")
    setDeleteConfirmText("")
    setBulkActionFormError(null)
  }

  const handleConfirmBulkAction = async () => {
    if (!activeBulkAction) return
    if (isBulkActionSubmitting) return
    setBulkActionFormError(null)
    if (activeBulkAction === "bulkTag" && bulkTags.length === 0) {
      setBulkActionFormError("Select at least one tag before confirming.")
      return
    }
    if (activeBulkAction === "uploadAttachment" && !bulkAttachmentUrl.trim()) {
      toast({ title: "Attachment URL required", description: "Provide an attachment URL." })
      return
    }
    if (activeBulkAction === "uploadScreenshot" && !bulkScreenshotUrl.trim()) {
      toast({ title: "Screenshot URL required", description: "Provide a screenshot URL." })
      return
    }
    if (activeBulkAction === "changeSource" && !bulkSource) {
      toast({ title: "Source required", description: "Select a detection source." })
      return
    }
    if (activeBulkAction === "changeStatus" && !bulkStatus) {
      toast({ title: "Status required", description: "Select a status." })
      return
    }
    if (activeBulkAction === "changeSeverity" && !bulkSeverity) {
      toast({ title: "Severity required", description: "Select a severity." })
      return
    }
    setIsBulkActionSubmitting(true)
    try {
      if (activeBulkAction === "reopen") {
        await bulkReopenIncidents(selectedIncidentIds)
      } else if (activeBulkAction === "bulkTag") {
        const result = await bulkApplyTags(selectedIncidentIds, bulkTags)
        if (!result.ok) {
          setBulkActionFormError(result.error || "Failed to add tags. Please try again.")
          toast({ title: "Error", description: result.error, variant: "destructive" })
          return
        }
      } else if (activeBulkAction === "uploadAttachment") {
        await bulkUploadAttachment(selectedIncidentIds, bulkAttachmentUrl.trim())
      } else if (activeBulkAction === "uploadScreenshot") {
        await bulkUploadScreenshot(selectedIncidentIds, bulkScreenshotUrl.trim())
      } else if (activeBulkAction === "changeSource") {
        await bulkChangeDetectionSource(selectedIncidentIds, bulkSource)
      } else if (activeBulkAction === "changeStatus") {
        await bulkChangeStatus(selectedIncidentIds, bulkStatus)
      } else if (activeBulkAction === "changeSeverity") {
        await bulkChangeSeverity(selectedIncidentIds, bulkSeverity)
      }
      // Note: requestTakedown is handled by its AlertDialog, not here

      await refetch()
      setActiveBulkAction(null)
      resetBulkInputs()
      setSelectedIncidentIds([])
    } finally {
      setIsBulkActionSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (deleteConfirmText !== "DELETE") {
      toast({ title: "Confirmation required", description: "Type DELETE to confirm." })
      return
    }
    await bulkDeleteThreats(selectedIncidentIds)
    await refetch()
    setSelectedIncidentIds([])
    setActiveBulkAction(null)
    resetBulkInputs()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold text-balance">Threats Hub</h1>
          <Badge variant="secondary">{incidentRows.length} Incidents</Badge>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/10 p-4">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={globalSearchQuery}
            onChange={(event) => setGlobalSearchQuery(event.target.value)}
            placeholder="Search Incident ID, Finding ID, or URL"
            className="h-9 pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <SubmitThreatDialog organizationOptions={organizationOptions} />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => router.push("/cubex/threats-hub/submitted-threats")}
              >
                <Eye className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">View submitted threats</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Badge variant="destructive">Critical: {stats.critical}</Badge>
        <Badge variant="default">High: {stats.high}</Badge>
        <Badge variant="secondary">Medium: {stats.medium}</Badge>
        <Badge variant="outline">Low: {stats.low}</Badge>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Active Incidents</CardTitle>
            <p className="text-sm text-muted-foreground">
              Showing {paginatedIncidents.length} of {totalIncidents} incidents
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Checkbox checked={headerCheckboxState} onCheckedChange={toggleSelectAllFiltered} />
              <span>Select all</span>
              {selectedIncidentIds.length > 0 && (
                <Badge variant="secondary">{selectedIncidentIds.length} selected</Badge>
              )}
            </div>
            {enablePreAuthorizationRules && (
              <Button
                variant="outline"
                size="sm"
                className="bg-transparent"
                onClick={() => setPreAuthDrawerOpen(true)}
              >
                <Settings className="mr-2 h-4 w-4" />
                Pre-Authorization Rules
              </Button>
            )}
            <Button variant="outline" size="sm" className="bg-transparent">
              <FileDown className="mr-2 h-4 w-4" />
              Export
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" disabled={selectedIncidentIds.length === 0}>
                  Actions{selectedIncidentIds.length > 0 ? ` (${selectedIncidentIds.length})` : ""}
                  <ChevronDown className="ml-2 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => handleBulkAction("reopen")}>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Reopen Incident
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => handleBulkAction("bulkTag")}>
                  <Tag className="mr-2 h-4 w-4" />
                  Bulk Tag
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => handleBulkAction("uploadAttachment")}>
                  <Upload className="mr-2 h-4 w-4" />
                  Upload Attachment
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => handleBulkAction("uploadScreenshot")}>
                  <Upload className="mr-2 h-4 w-4" />
                  Upload Screenshot
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => handleBulkAction("changeSource")}>
                  <ShieldAlert className="mr-2 h-4 w-4" />
                  Change Detection Source
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => handleBulkAction("changeStatus")}>
                  <ShieldAlert className="mr-2 h-4 w-4" />
                  Change Status
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => handleBulkAction("changeSeverity")}>
                  <ShieldAlert className="mr-2 h-4 w-4" />
                  Change Severity
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => handleBulkAction("requestTakedown")}>
                  <FileDown className="mr-2 h-4 w-4" />
                  Request Takedown
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => handleBulkAction("editIncident")}
                  disabled={selectedIncidentIds.length !== 1}
                >
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit Incident
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => handleBulkAction("delete")}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Threat
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 bg-muted/10 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 min-w-[140px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((status) => (
                    <SelectItem key={`status-${status}`} value={status}>
                      {status === "all" ? "All Statuses" : status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={severityFilter} onValueChange={setSeverityFilter}>
                <SelectTrigger className="h-9 min-w-[140px]">
                  <SelectValue placeholder="Severity" />
                </SelectTrigger>
                <SelectContent>
                  {severityOptions.map((severity) => (
                    <SelectItem key={`severity-${severity}`} value={severity}>
                      {severity === "all" ? "All Severities" : severity}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="h-9 min-w-[160px]">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  {typeOptions.map((type) => (
                    <SelectItem key={`type-${type}`} value={type}>
                      {type === "all" ? "All Types" : type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={sourceFilter} onValueChange={setSourceFilter}>
                <SelectTrigger className="h-9 min-w-[140px]">
                  <SelectValue placeholder="Source" />
                </SelectTrigger>
                <SelectContent>
                  {sourceOptions.map((source) => (
                    <SelectItem key={`source-${source}`} value={source}>
                      {source === "all" ? "All Sources" : source}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={dateFilterMode}
                onValueChange={(value) => setDateFilterMode(value as DateFilterMode)}
              >
                <SelectTrigger className="h-9 min-w-[140px]">
                  <SelectValue placeholder="Date" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Dates</SelectItem>
                  <SelectItem value="last24">Last 24 Hours</SelectItem>
                  <SelectItem value="last7">Last 7 Days</SelectItem>
                  <SelectItem value="last30">Last 30 Days</SelectItem>
                  <SelectItem value="custom">Custom Range</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Tabs value={viewMode} onValueChange={(value) => setViewMode(value as ViewMode)} className="w-full md:w-auto">
              <TabsList className="flex">
                <TabsTrigger value="cards">Cards</TabsTrigger>
                <TabsTrigger value="table">Table</TabsTrigger>
              </TabsList>
            </Tabs>
            {viewMode === "table" && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="bg-transparent">
                    <SlidersHorizontal className="mr-2 h-4 w-4" />
                    Columns
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Visible Columns</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {columnOptions.map((option) => (
                    <DropdownMenuCheckboxItem
                      key={option.key}
                      checked={visibleColumns[option.key]}
                      onCheckedChange={(checked) =>
                        setVisibleColumns((prev) => ({ ...prev, [option.key]: Boolean(checked) }))
                      }
                    >
                      {option.label}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
          {dateFilterMode === "custom" && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-border/60 bg-muted/10 p-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <span className="text-[11px] uppercase tracking-wide">From</span>
                <Input
                  type="date"
                  value={customStartDate}
                  onChange={(event) => setCustomStartDate(event.target.value)}
                  className="h-8 w-[160px]"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] uppercase tracking-wide">To</span>
                <Input
                  type="date"
                  value={customEndDate}
                  onChange={(event) => setCustomEndDate(event.target.value)}
                  className="h-8 w-[160px]"
                />
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {mounted && selectedOrganizations.length > 0 && (
              <Badge variant="outline">
                Orgs: {(selectedOrganizationNames.length > 0 ? selectedOrganizationNames : selectedOrganizations).join(", ")}
              </Badge>
            )}
            {statusFilter !== "all" && <Badge variant="outline">Status: {statusFilter}</Badge>}
            {severityFilter !== "all" && <Badge variant="outline">Severity: {severityFilter}</Badge>}
            {typeFilter !== "all" && <Badge variant="outline">Category: {typeFilter}</Badge>}
            {sourceFilter !== "all" && <Badge variant="outline">Source: {sourceFilter}</Badge>}
            {dateFilterMode === "custom" && (customStartDate || customEndDate) && (
              <Badge variant="outline">
                Date: {customStartDate || "Any"} → {customEndDate || "Any"}
              </Badge>
            )}
            {globalSearchQuery && <Badge variant="outline">Search: {globalSearchQuery}</Badge>}
          </div>
          {filteredIncidents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
              No incidents match the current filters. Try clearing or adjusting filters.
            </div>
          ) : (
            <>
              {viewMode === "cards" ? (
                paginatedIncidents.map((incident) => (
                  <Card
                    key={incident.id}
                    className={`cursor-pointer border border-border/80 transition hover:border-primary/60 hover:bg-muted/20 ${
                      selectedIncident.id === incident.id ? "ring-1 ring-primary/40" : ""
                    }`}
                    onClick={() => openIncident(incident.id)}
                  >
                    <CardContent className="p-4">
                      <div className="flex flex-col gap-4 md:flex-row md:items-stretch md:justify-between">
                        <div className="flex-1 min-w-0 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex-1 min-w-0 space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <Checkbox
                                  checked={selectedIncidentIds.includes(incident.id)}
                                  onCheckedChange={() => toggleIncidentSelection(incident.id)}
                                  onClick={(event) => event.stopPropagation()}
                                />
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <button
                                      type="button"
                                      onClick={(event) => {
                                        event.stopPropagation()
                                        handleCopyIncidentId(incident.id)
                                      }}
                                      className="flex items-center gap-2 text-xs font-semibold text-foreground transition hover:text-primary"
                                    >
                                      <span>INC-{incident.id}</span>
                                      <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                                    </button>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">Copy incident ID</TooltipContent>
                                </Tooltip>
                                {selectedOrganizations.length !== 1 && (
                                  <>
                                    <span className="text-xs text-muted-foreground">•</span>
                                    <Badge variant="outline" className="text-[11px]">
                                      {incident.organizationName}
                                    </Badge>
                                  </>
                                )}
                              </div>
                              <div className="flex min-w-0 w-full items-center gap-2">
                                <a
                                  href={incident.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(event) => event.stopPropagation()}
                                  className="flex min-w-0 w-full max-w-[520px] items-center gap-1 text-sm font-semibold text-primary hover:underline"
                                >
                                  <span className="min-w-0 truncate">{incident.url}</span>
                                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                </a>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                size="sm"
                                disabled={incident.status?.toLowerCase() === "work in progress"}
                                onClick={(event) => {
                                  event.stopPropagation()
                                  handleRequestTakedown(incident.id)
                                }}
                              >
                                {incident.status?.toLowerCase() === "work in progress"
                                  ? "Takedown Requested"
                                  : "Request Takedown"}
                              </Button>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={(event) => {
                                      event.stopPropagation()
                                      openIncident(incident.id, "comments")
                                    }}
                                    className="gap-2"
                                  >
                                    <MessageSquare className="h-4 w-4" />
                                    Add Comment
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent side="top">Add comment</TooltipContent>
                              </Tooltip>
                            </div>
                          </div>

                          <div className="grid gap-2 sm:grid-cols-4">
                            <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Created At</p>
                              <p className="mt-1 text-xs font-semibold text-foreground">
                                {formatLocalDateTime(incident.added)}
                              </p>
                            </div>
                            <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Type</p>
                              <p className="mt-1 text-xs font-semibold text-foreground">{incident.type}</p>
                            </div>
                            <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Severity</p>
                              <span
                                className={`mt-1 inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                                  severityChipStyles[incident.severity] ??
                                  "border-border bg-muted/30 text-foreground"
                                }`}
                              >
                                {incident.severity}
                              </span>
                            </div>
                            <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Status</p>
                              <span
                                className={`mt-1 inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                                  statusChipStyles[incident.status] ??
                                  "border-border bg-muted/30 text-foreground"
                                }`}
                              >
                                {incident.status}
                              </span>
                            </div>
                          </div>

                        </div>

                        {incident.screenshots[0] && (
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation()
                              setImagePreviewSrc(incident.screenshots[0])
                            }}
                            className="group relative flex h-28 w-full items-center justify-center overflow-hidden rounded-xl border border-border/60 bg-muted/10 md:h-32 md:w-44"
                          >
                            <img
                              src={incident.screenshots[0]}
                              alt={`Incident ${incident.id} screenshot`}
                              className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-xs font-semibold text-white opacity-0 transition group-hover:bg-black/30 group-hover:opacity-100">
                              Click to preview
                            </span>
                          </button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))
              ) : (
                <div className="rounded-xl border border-border/60">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10">
                          <Checkbox checked={headerCheckboxState} onCheckedChange={toggleSelectAllFiltered} />
                        </TableHead>
                        <TableHead>Incident ID</TableHead>
                        <TableHead>URL</TableHead>
                        {visibleColumns.type && <TableHead>Type</TableHead>}
                        {visibleColumns.tags && <TableHead>Tags</TableHead>}
                        {visibleColumns.severity && <TableHead>Severity</TableHead>}
                        {visibleColumns.status && <TableHead>Status</TableHead>}
                        {visibleColumns.created && <TableHead className="hidden lg:table-cell">Created At</TableHead>}
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedIncidents.map((incident) => (
                        <TableRow
                          key={`table-${incident.id}`}
                          className="cursor-pointer"
                          onClick={() => openIncident(incident.id)}
                        >
                          <TableCell>
                            <Checkbox
                              checked={selectedIncidentIds.includes(incident.id)}
                              onCheckedChange={() => toggleIncidentSelection(incident.id)}
                              onClick={(event) => event.stopPropagation()}
                            />
                          </TableCell>
                          <TableCell>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  className="inline-flex items-center gap-2 text-sm font-semibold text-foreground hover:text-primary"
                                  onClick={(event) => {
                                    event.stopPropagation()
                                    handleCopyIncidentId(incident.id)
                                  }}
                                >
                                  INC-{incident.id}
                                  <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent side="top">Copy incident ID</TooltipContent>
                            </Tooltip>
                          </TableCell>
                          <TableCell className="max-w-[320px] whitespace-normal">
                            <a
                              href={incident.url}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(event) => event.stopPropagation()}
                              className="inline-flex min-w-0 max-w-full items-center gap-1 text-sm font-semibold text-primary hover:underline"
                            >
                              <span className="truncate">{incident.url}</span>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            </a>
                            {(selectedOrganizations.length !== 1 ||
                              (incident.title && incident.title !== incident.type)) && (
                              <div className="mt-1 flex flex-col gap-1">
                                {selectedOrganizations.length !== 1 ? (
                                  <Badge
                                    variant="outline"
                                    className="w-fit bg-purple-500/20 text-purple-400 border-purple-500/50"
                                  >
                                    {incident.organizationName}
                                  </Badge>
                                ) : null}
                                {incident.title && incident.title !== incident.type ? (
                                  <p className="text-xs text-muted-foreground">{incident.title}</p>
                                ) : null}
                              </div>
                            )}
                          </TableCell>
                          {visibleColumns.type && <TableCell>{incident.type}</TableCell>}
                          {visibleColumns.tags && (
                            <TableCell className="max-w-[260px]">
                              {incident.tags?.length ? (
                                <span className="block text-xs text-muted-foreground line-clamp-2">
                                  {incident.tags.join(", ")}
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>
                          )}
                          {visibleColumns.severity && (
                            <TableCell>
                              <span
                                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                                  severityChipStyles[incident.severity] ??
                                  "border-border bg-muted/30 text-foreground"
                                }`}
                              >
                                {incident.severity}
                              </span>
                            </TableCell>
                          )}
                          {visibleColumns.status && (
                            <TableCell>
                              <span
                                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                                  statusChipStyles[incident.status] ??
                                  "border-border bg-muted/30 text-foreground"
                                }`}
                              >
                                {incident.status}
                              </span>
                            </TableCell>
                          )}
                          {visibleColumns.created && (
                            <TableCell className="hidden lg:table-cell">
                              {formatLocalDateTime(incident.added)}
                            </TableCell>
                          )}
                          <TableCell className="text-right">
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <Button
                                size="sm"
                                disabled={incident.status?.toLowerCase() === "work in progress"}
                                onClick={(event) => {
                                  event.stopPropagation()
                                  handleRequestTakedown(incident.id)
                                }}
                              >
                                {incident.status?.toLowerCase() === "work in progress"
                                  ? "Takedown Requested"
                                  : "Request Takedown"}
                              </Button>
                              <div className="inline-flex items-center overflow-hidden rounded-md border border-border/60 bg-muted/10">
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-9 w-9 rounded-none"
                                      onClick={(event) => {
                                        event.stopPropagation()
                                        openIncidentEdit(incident.id, { preserveSelection: true })
                                      }}
                                    >
                                      <Pencil className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">Edit incident</TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-9 w-9 rounded-none border-l border-border/60"
                                      onClick={(event) => {
                                        event.stopPropagation()
                                        openIncident(incident.id, "comments")
                                      }}
                                    >
                                      <MessageSquare className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">Add comment</TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-9 w-9 rounded-none border-l border-border/60"
                                      onClick={(event) => {
                                        event.stopPropagation()
                                        openIncident(incident.id, "details")
                                      }}
                                    >
                                      <Eye className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">View details</TooltipContent>
                                </Tooltip>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {/* Pagination controls */}
              {totalIncidents > 0 && (
                <div className="flex flex-col gap-3 rounded-lg border border-border bg-card/60 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <Select
                      value={itemsPerPage.toString()}
                      onValueChange={(value) => {
                        setItemsPerPage(parseInt(value, 10))
                        setCurrentPage(1)
                        setPageInput("1")
                      }}
                    >
                      <SelectTrigger className="w-20 h-8 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="25">25</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                        <SelectItem value="100">100</SelectItem>
                      </SelectContent>
                    </Select>
                    <span className="text-sm text-muted-foreground">threats per page</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">
                      Showing {startItem}-{endItem} of {totalIncidents.toLocaleString()} threats
                    </span>

                    {totalPages > 1 && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="bg-transparent"
                          disabled={currentPage <= 1}
                          onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </Button>

                        <div className="flex items-center gap-1 sm:gap-2 px-2 sm:px-4">
                          <span className="text-sm text-muted-foreground">Page</span>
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
                          <span className="text-sm text-muted-foreground">of {totalPages}</span>
                        </div>

                        <Button
                          size="sm"
                          variant="outline"
                          className="bg-transparent"
                          disabled={currentPage >= totalPages || totalIncidents === 0}
                          onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                        >
                          <ChevronRight className="w-4 h-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {isSidePanelOpen && selectedIncident && (
        <>
          <div
            className="fixed inset-0 z-30 bg-black/20 backdrop-blur-sm"
            aria-hidden="true"
            onClick={() => setIsSidePanelOpen(false)}
          />
          <div
            className={`fixed right-0 top-0 z-40 h-full w-full max-w-xl border-l border-border bg-background/95 shadow-2xl backdrop-blur transition-transform duration-300 translate-x-0 pointer-events-auto`}
            role="dialog"
            aria-modal="false"
          >
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b border-border p-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Incident Panel</p>
                  <SheetHeaderTitle
                    id={selectedIncident.id}
                    url={selectedIncident.url}
                    severity={selectedIncident.severity}
                    status={selectedIncident.status}
                  />
                </div>
                <Button variant="ghost" size="icon" onClick={() => setIsSidePanelOpen(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                <Tabs value={activeSidePanelTab} onValueChange={setActiveSidePanelTab}>
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="details">
                      <ShieldAlert className="h-4 w-4" />
                      Details
                    </TabsTrigger>
                    <TabsTrigger value="comments">
                      <MessageSquare className="h-4 w-4" />
                      Comments
                    </TabsTrigger>
                    <TabsTrigger value="timeline">
                      <Clock className="h-4 w-4" />
                      Timeline
                    </TabsTrigger>
                  </TabsList>

              <TabsContent value="details" className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { label: "Incident type", value: selectedIncident.type },
                    { label: "Detection source", value: selectedIncident.source },
                    { label: "Created", value: formatLocalDateTime(selectedIncident.added) },
                    { label: "Last modified", value: formatLocalDateTime(selectedIncident.modified) },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg border border-border/70 bg-card/60 p-3">
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
                      <p className="mt-1 text-sm font-semibold text-foreground">{item.value}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-border bg-muted/20 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tags</p>
                  {selectedIncident.tags?.length ? (
                    <p className="mt-2 text-sm text-foreground break-words">
                      {selectedIncident.tags.join(", ")}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">No tags</p>
                  )}
                </div>

                <div className="rounded-xl border border-border bg-muted/20 p-4">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between text-sm font-semibold text-foreground"
                    onClick={() => setIsDescriptionExpanded((prev) => !prev)}
                  >
                    Incident Description
                    {isDescriptionExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  {isDescriptionExpanded && (
                    <p className="mt-3 text-sm text-muted-foreground">{selectedIncident.summary}</p>
                  )}
                </div>

                <div className="space-y-3">
                  <p className="text-sm font-semibold text-foreground">Evidence</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (activeScreenshot) setImagePreviewSrc(activeScreenshot)
                    }}
                    className="group relative flex h-52 w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/30"
                  >
                    <img
                      src={activeScreenshot}
                      alt="Evidence preview"
                      className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-xs font-semibold text-white opacity-0 transition group-hover:bg-black/30 group-hover:opacity-100">
                      Click to preview
                    </span>
                  </button>
                  <div className="grid grid-cols-3 gap-2">
                    {selectedIncident.screenshots.map((src: string, index: number) => (
                      <button
                        key={`${selectedIncident.id}-shot-${index}`}
                        type="button"
                        onClick={() => {
                          setActiveScreenshot(src)
                          setImagePreviewSrc(src)
                        }}
                        className={`group relative overflow-hidden rounded-lg border transition ${
                          activeScreenshot === src ? "border-primary/70 ring-1 ring-primary/30" : "border-border"
                        }`}
                      >
                        <img
                          src={src}
                          alt={`Evidence ${index + 1}`}
                          className="h-20 w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-[11px] font-semibold text-white opacity-0 transition group-hover:bg-black/30 group-hover:opacity-100">
                          Preview
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={selectedIncident.status?.toLowerCase() === "work in progress"}
                    onClick={() => {
                      handleRequestTakedown(selectedIncident.id)
                    }}
                  >
                    {selectedIncident.status?.toLowerCase() === "work in progress"
                      ? "Takedown Requested"
                      : "Request Takedown"}
                  </Button>
                  <Button variant="outline" className="bg-transparent">
                    <Sparkles className="mr-2 h-4 w-4" />
                    AI Report
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="comments" className="mt-4 space-y-4">
                <div className="max-h-[280px] space-y-3 overflow-y-auto pr-2">
                  {selectedIncident.comments.map((comment) => (
                    <div
                      key={comment.id}
                      className={`animate-in fade-in-0 slide-in-from-bottom-1 rounded-xl border px-4 py-3 text-sm shadow-sm transition ${
                        comment.role === "System"
                          ? "border-sky-500/30 bg-sky-500/10"
                          : "border-primary/30 bg-primary/10"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                              comment.role === "System" ? "bg-sky-500/20 text-sky-200" : "bg-primary/30 text-white"
                            }`}
                          >
                            {comment.author[0]}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-foreground">{comment.author}</p>
                            <p className="text-[11px] text-muted-foreground">{comment.role}</p>
                          </div>
                        </div>
                        <span className="text-[11px] text-muted-foreground">{comment.time}</span>
                      </div>
                      <p className="mt-2 text-sm text-foreground/90">{comment.message}</p>
                    </div>
                  ))}
                  <div ref={commentsEndRef} />
                </div>

                <div className="rounded-xl border border-border bg-muted/20 p-3">
                  <Textarea
                    placeholder="Share an update, tag a teammate, or drop evidence..."
                    rows={3}
                    className="border-none bg-transparent p-0 focus-visible:ring-0"
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Button variant="outline" size="sm" className="bg-transparent">
                        <Paperclip className="mr-2 h-4 w-4" />
                        Attach
                      </Button>
                      <span>Supports images, PDFs, or notes.</span>
                    </div>
                    <Button size="sm">
                      <MessageSquare className="mr-2 h-4 w-4" />
                      Post Update
                    </Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="timeline" className="mt-4 space-y-4">
                <div className="space-y-4">
                  {selectedIncident.timeline.map((event, index: number) => (
                    <div key={event.id} className="relative flex gap-4">
                      <div className="flex flex-col items-center">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-full ${timelineStyles[event.type].ring}`}
                        >
                          <div className={`rounded-full p-1.5 ${timelineStyles[event.type].badge}`}>
                            {timelineStyles[event.type].icon}
                          </div>
                        </div>
                        {index < selectedIncident.timeline.length - 1 && (
                          <div className="mt-2 h-full w-px bg-border" />
                        )}
                      </div>
                      <div className="flex-1 rounded-xl border border-border bg-muted/10 p-3 transition hover:bg-muted/20">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] ${timelineStyles[event.type].badge}`}
                          >
                            {timelineStyles[event.type].label}
                          </span>
                          <span>{event.time}</span>
                        </div>
                        <p className="mt-2 text-sm font-semibold text-foreground">{event.label}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </TabsContent>
                </Tabs>
              </div>
            </div>
          </div>
        </>
      )}

      <Dialog
        open={Boolean(imagePreviewSrc)}
        onOpenChange={(open) => {
          if (!open) {
            setImagePreviewSrc(null)
          }
        }}
      >
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Incident Screenshot</DialogTitle>
            <DialogDescription>Preview the captured evidence for this incident.</DialogDescription>
          </DialogHeader>
          <div className="overflow-hidden rounded-xl border border-border bg-muted/20">
            {imagePreviewSrc && (
              <img src={imagePreviewSrc} alt="Incident screenshot preview" className="w-full object-contain" />
            )}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(takedownRequestId)}
        onOpenChange={(open) => {
          if (isRequestingTakedown) return
          if (!open) {
            setTakedownRequestId(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Request Takedown</AlertDialogTitle>
            <AlertDialogDescription>
              Submit a takedown request for this incident?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRequestingTakedown}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async (e) => {
                e.preventDefault()
                if (takedownRequestId) {
                  await requestTakedown(takedownRequestId)
                }
              }}
              disabled={isRequestingTakedown}
            >
              {isRequestingTakedown ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Requesting takedown...
                </>
              ) : (
                "Confirm"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={
          Boolean(activeBulkAction) &&
          activeBulkAction !== "delete" &&
          activeBulkAction !== "editIncident" &&
          activeBulkAction !== "requestTakedown"
        }
        onOpenChange={(open) => {
          if (isBulkActionSubmitting) return
          if (!open) {
            setActiveBulkAction(null)
            resetBulkInputs()
          }
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {activeBulkAction === "reopen" && "Reopen Incidents"}
              {activeBulkAction === "bulkTag" && "Bulk Tag"}
              {activeBulkAction === "uploadAttachment" && "Upload Attachment"}
              {activeBulkAction === "uploadScreenshot" && "Upload Screenshot"}
              {activeBulkAction === "changeSource" && "Change Detection Source"}
              {activeBulkAction === "changeStatus" && "Change Status"}
              {activeBulkAction === "changeSeverity" && "Change Severity"}
            </DialogTitle>
            <DialogDescription>
              Apply this action to {selectedIncidentIds.length} selected incident
              {selectedIncidentIds.length === 1 ? "" : "s"}.
            </DialogDescription>
          </DialogHeader>

          {activeBulkAction === "reopen" && (
            <div className="rounded-xl border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
              Reopen selected incidents?
            </div>
          )}

          {activeBulkAction === "bulkTag" && (
            <div className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-2">
                {availableTags.map((tag) => (
                  <label key={tag} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={bulkTags.includes(tag)}
                      onCheckedChange={() => {
                        setBulkActionFormError(null)
                        setBulkTags((prev) =>
                          prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
                        )
                      }}
                    />
                    {tag}
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={newTagInput}
                  onChange={(event) => setNewTagInput(event.target.value)}
                  placeholder="Add new tag"
                  className="h-9 w-full sm:w-auto"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="bg-transparent"
                  onClick={() => {
                    const nextTag = newTagInput.trim()
                    if (!nextTag) return
                    if (!availableTags.includes(nextTag)) {
                      setAvailableTags((prev) => [...prev, nextTag])
                    }
                    setBulkTags((prev) => (prev.includes(nextTag) ? prev : [...prev, nextTag]))
                    setNewTagInput("")
                    setBulkActionFormError(null)
                  }}
                >
                  Add Tag
                </Button>
              </div>
            </div>
          )}

          {activeBulkAction === "uploadAttachment" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Attachment URL</p>
              <Input
                value={bulkAttachmentUrl}
                onChange={(event) => setBulkAttachmentUrl(event.target.value)}
                placeholder="https://example.com/attachment.pdf"
              />
            </div>
          )}

          {activeBulkAction === "uploadScreenshot" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Screenshot URL</p>
              <Input
                value={bulkScreenshotUrl}
                onChange={(event) => setBulkScreenshotUrl(event.target.value)}
                placeholder="https://example.com/screenshot.png"
              />
            </div>
          )}

          {activeBulkAction === "changeSource" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Source</p>
              <Select value={bulkSource} onValueChange={setBulkSource}>
                <SelectTrigger className="h-9 w-full">
                  <SelectValue placeholder="Select source" />
                </SelectTrigger>
                <SelectContent>
                  {DETECTION_SOURCE_OPTIONS.map((source) => (
                    <SelectItem key={`reportedBy-${source}`} value={source}>
                      {source}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {activeBulkAction === "changeStatus" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</p>
              <Select value={bulkStatus} onValueChange={setBulkStatus}>
                <SelectTrigger className="h-9 w-full">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions
                    .filter((status) => status !== "all")
                    .map((status) => (
                      <SelectItem key={`status-${status}`} value={status}>
                        {status}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {bulkStatus && (
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                    statusChipStyles[bulkStatus] ?? "border-border bg-muted/30 text-foreground"
                  }`}
                >
                  {bulkStatus}
                </span>
              )}
            </div>
          )}

          {activeBulkAction === "changeSeverity" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Severity</p>
              <Select value={bulkSeverity} onValueChange={setBulkSeverity}>
                <SelectTrigger className="h-9 w-full">
                  <SelectValue placeholder="Select severity" />
                </SelectTrigger>
                <SelectContent>
                  {severityOptions
                    .filter((severity) => severity !== "all")
                    .map((severity) => (
                      <SelectItem key={`severity-${severity}`} value={severity}>
                        {severity}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {bulkSeverity && (
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                    severityChipStyles[bulkSeverity] ?? "border-border bg-muted/30 text-foreground"
                  }`}
                >
                  {bulkSeverity}
                </span>
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            {activeBulkAction === "bulkTag" && bulkActionFormError ? (
              <div className="mr-auto rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                {bulkActionFormError}
              </div>
            ) : null}
            <Button
              variant="outline"
              className="bg-transparent"
              onClick={() => {
                setActiveBulkAction(null)
                resetBulkInputs()
              }}
              disabled={isBulkActionSubmitting}
            >
              Cancel
            </Button>
            <Button onClick={handleConfirmBulkAction} disabled={isBulkActionSubmitting}>
              {isBulkActionSubmitting && activeBulkAction === "bulkTag" ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adding tags...
                </>
              ) : (
                "Confirm"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={activeBulkAction === "editIncident"}
        onOpenChange={(open) => {
          if (!open) {
            setActiveBulkAction(null)
            setEditingIncidentId(null)
            setEditPreserveSelection(false)
            resetBulkInputs()
          }
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit Incident</DialogTitle>
            <DialogDescription>Update fields for the selected incident.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">URL / Domain</p>
              <Input value={editUrl} onChange={(e) => setEditUrl(e.target.value)} placeholder="https://example.com" />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</p>
                <Select value={editThreatStatus} onValueChange={setEditThreatStatus}>
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions
                      .filter((status) => status !== "all")
                      .map((status) => (
                        <SelectItem key={`edit-status-${status}`} value={status}>
                          {status}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Severity</p>
                <Select value={editSeverity} onValueChange={setEditSeverity}>
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue placeholder="Select severity" />
                  </SelectTrigger>
                  <SelectContent>
                    {severityOptions
                      .filter((severity) => severity !== "all")
                      .map((severity) => (
                        <SelectItem key={`edit-severity-${severity}`} value={severity}>
                          {severity}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Reported By</p>
              <Select value={editReportedBy} onValueChange={setEditReportedBy}>
                <SelectTrigger className="h-9 w-full">
                  <SelectValue placeholder="Select source" />
                </SelectTrigger>
                <SelectContent>
                  {DETECTION_SOURCE_OPTIONS.map((source) => (
                    <SelectItem key={`edit-reportedBy-${source}`} value={source}>
                      {source}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              className="bg-transparent"
              onClick={() => {
                setActiveBulkAction(null)
                setEditingIncidentId(null)
                setEditPreserveSelection(false)
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={async () => {
                const incidentId = editingIncidentId ?? selectedIncidentIds[0]
                if (!incidentId) return

                const payload: Record<string, any> = {}
                if (editUrl.trim()) payload.url = editUrl.trim()
                if (editThreatStatus.trim()) payload.threatStatus = threatStatusToApiFormat(editThreatStatus.trim())
                if (editSeverity.trim()) payload.severity = severityToApiFormat(editSeverity.trim())
                if (editReportedBy.trim()) payload.reportedBy = editReportedBy.trim()

                if (Object.keys(payload).length === 0) {
                  toast({ title: "Nothing to update", description: "Change at least one field." })
                  return
                }

                const response = await apiClient.patch(
                  `/organizations/threat/${encodeURIComponent(incidentId)}`,
                  payload,
                  undefined,
                  true,
                )
                if (response.error) {
                  toast({ title: "Error", description: response.error, variant: "destructive" })
                  return
                }

                toast({ title: "Success", description: "Incident updated." })
                await refetch()
                if (!editPreserveSelection) {
                  setSelectedIncidentIds([])
                }
                setEditingIncidentId(null)
                setEditPreserveSelection(false)
                setActiveBulkAction(null)
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={activeBulkAction === "requestTakedown"}
        onOpenChange={(open) => {
          if (isBulkRequestingTakedown) return
          if (!open) {
            setActiveBulkAction(null)
            resetBulkInputs()
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Request Takedown</AlertDialogTitle>
            <AlertDialogDescription>
              Submit takedown requests for {selectedIncidentIds.length} selected incident
              {selectedIncidentIds.length === 1 ? "" : "s"}? This will update their status to "work in progress".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isBulkRequestingTakedown}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async (e) => {
                e.preventDefault()
                await bulkRequestTakedown(selectedIncidentIds)
                await refetch()
                // Wait a bit for React to re-render with the updated data
                await new Promise((resolve) => setTimeout(resolve, 300))
                setActiveBulkAction(null)
                resetBulkInputs()
                setSelectedIncidentIds([])
              }}
              disabled={isBulkRequestingTakedown}
            >
              {isBulkRequestingTakedown ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Requesting takedown...
                </>
              ) : (
                "Confirm"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={activeBulkAction === "delete"}
        onOpenChange={(open) => {
          if (!open) {
            setActiveBulkAction(null)
            resetBulkInputs()
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete selected threats?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Type DELETE to confirm
            </p>
            <Input
              value={deleteConfirmText}
              onChange={(event) => setDeleteConfirmText(event.target.value)}
              placeholder="DELETE"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {enablePreAuthorizationRules && (
        <div
          className={`fixed right-0 top-0 z-40 h-full w-full max-w-xl border-l border-border bg-background/95 shadow-2xl backdrop-blur transition-transform duration-300 ${
            preAuthDrawerOpen ? "translate-x-0" : "translate-x-full"
          } ${preAuthDrawerOpen ? "pointer-events-auto" : "pointer-events-none"}`}
          role="dialog"
          aria-modal="false"
        >
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-border p-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Pre-Authorization Rules</p>
                <p className="mt-2 text-sm font-semibold text-foreground">
                  Control how approved findings are promoted into actionable incidents.
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setPreAuthDrawerOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
                <Select
                  value={preAuthOrgId}
                  onValueChange={(value) => setPreAuthOrgId(value)}
                  disabled={organizationOptions.length === 0}
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue placeholder="Select organization" />
                  </SelectTrigger>
                  <SelectContent>
                    {organizationOptions.map((org) => (
                      <SelectItem key={org.id} value={org.id}>
                        {org.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="rounded-lg border border-border/70 bg-muted/10 p-3 text-xs text-muted-foreground">
                If an incident type is pre-authorized, approved findings will automatically start as Work In Progress in
                Threat Hub. Otherwise, incidents will start as Awaiting Feedback until manual confirmation.
              </div>

              <div className="space-y-2">
                {preAuthIncidentTypes.map((type) => {
                  const enabled = preAuthRules[type] ?? false
                  return (
                    <div
                      key={type}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/10 px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-semibold text-foreground">{type}</p>
                        <p className="text-xs text-muted-foreground">
                          Starts as: {enabled ? "Work In Progress" : "Awaiting Feedback"}
                        </p>
                      </div>
                      <Switch
                        checked={enabled}
                        onCheckedChange={(value) => {
                          if (!preAuthOrgId) return
                          if (!canEditPreAuthRules) {
                            toast({ title: "Access required", description: "You do not have permission to edit rules." })
                            return
                          }
                          const nextRules = { ...preAuthRules, [type]: value }
                          setPreAuthRules(nextRules)
                          setPreAuthRulesForOrg(preAuthOrgId, nextRules)
                          toast({ title: "Rules updated", description: `${type} updated for this organization.` })
                        }}
                        disabled={!canEditPreAuthRules}
                      />
                    </div>
                  )
                })}
              </div>
              {!canEditPreAuthRules && (
                <p className="text-xs text-muted-foreground">
                  You have read-only access to pre-authorization rules.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SheetHeaderTitle({
  id,
  url,
  severity,
  status,
}: {
  id: string
  url: string
  severity: string
  status: string
}) {
  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">#{id}</Badge>
        <Badge variant={severityMap[severity] ?? "secondary"}>{severity}</Badge>
        <Badge
          className={`border px-2.5 py-1 text-xs font-semibold ${
            statusChipStyles[status] ?? "border-border bg-muted/30 text-foreground"
          }`}
        >
          {status}
        </Badge>
      </div>
      <a href={url} target="_blank" rel="noreferrer" className="block text-sm text-primary hover:underline break-all">
        {url}
      </a>
    </div>
  )
}
