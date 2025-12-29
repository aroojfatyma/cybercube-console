"use client"

import type React from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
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
  ChevronUp,
  Clock,
  Copy,
  Eye,
  ExternalLink,
  FileDown,
  Globe,
  Info,
  Pencil,
  RefreshCw,
  ShieldAlert,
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

const initialIncidents = [
  {
    id: "4227",
    findingId: "FND-9102",
    title: "Brand support portal impersonation",
    summary: "Fraudulent support page requesting account recovery details.",
    url: "https://facebook.com/brand-support-login",
    platform: "Facebook",
    organizationId: "org-cybercube",
    organizationName: "CyberCube",
    severity: "High",
    status: "To Check By Customer",
    type: "Brand Impersonation",
    source: "CyberCube",
    added: "2025-09-21 17:03:18",
    modified: "2025-09-21 17:04:02",
    screenshots: ["/placeholder.jpg", "/placeholder-logo.png", "/placeholder.jpg"],
    comments: [
      {
        id: "c-1",
        author: "Sana K.",
        role: "Analyst",
        message: "Captured the login flow and verified brand assets misuse.",
        time: "2025-09-21 17:10",
      },
      {
        id: "c-2",
        author: "System",
        role: "System",
        message: "Evidence bundle attached to incident record.",
        time: "2025-09-21 17:12",
      },
    ],
    timeline: [
      {
        id: "t-1",
        type: "created",
        label: "Incident created by analyst",
        time: "2025-09-21 17:03",
      },
      {
        id: "t-2",
        type: "status",
        label: "Status changed to To Check By Customer",
        time: "2025-09-21 17:04",
      },
      {
        id: "t-3",
        type: "action",
        label: "Takedown requested",
        time: "2025-09-21 17:20",
      },
    ],
  },
  {
    id: "4230",
    findingId: "FND-9111",
    title: "Executive social media impersonation",
    summary: "Executive profile used to solicit vendors via DMs.",
    url: "https://instagram.com/secure-brand-official",
    platform: "Instagram",
    organizationId: "org-nimbus",
    organizationName: "Nimbus Retail",
    severity: "Critical",
    status: "Approved",
    type: "VVIP Impersonation",
    source: "CyberCube",
    added: "2025-09-21 15:22:11",
    modified: "2025-09-21 16:10:30",
    screenshots: ["/placeholder.jpg", "/placeholder.jpg"],
    comments: [
      {
        id: "c-3",
        author: "R. Alvarez",
        role: "Analyst",
        message: "Profile is active and contacting vendor list. Escalation recommended.",
        time: "2025-09-21 15:30",
      },
      {
        id: "c-4",
        author: "System",
        role: "System",
        message: "Status auto-updated to Approved after legal review.",
        time: "2025-09-21 16:10",
      },
    ],
    timeline: [
      {
        id: "t-4",
        type: "created",
        label: "Incident created by analyst",
        time: "2025-09-21 15:22",
      },
      {
        id: "t-5",
        type: "status",
        label: "Status changed to Approved",
        time: "2025-09-21 16:10",
      },
      {
        id: "t-6",
        type: "success",
        label: "Successful takedown completed",
        time: "2025-09-21 18:40",
      },
    ],
  },
  {
    id: "4238",
    findingId: "FND-9123",
    title: "Helpdesk credential phishing kit",
    summary: "Spoofed login flow targeting internal employees.",
    url: "https://login-brand-helpdesk.io",
    platform: "TikTok",
    organizationId: "org-cybercube",
    organizationName: "CyberCube",
    severity: "Medium",
    status: "Investigating",
    type: "Phishing",
    source: "CyberCube",
    added: "2025-09-20 10:18:05",
    modified: "2025-09-20 12:01:02",
    screenshots: ["/placeholder.jpg", "/placeholder-logo.png"],
    comments: [
      {
        id: "c-5",
        author: "T. Hamid",
        role: "Analyst",
        message: "Phishing kit confirmed. Coordinating with email team.",
        time: "2025-09-20 10:40",
      },
      {
        id: "c-6",
        author: "System",
        role: "System",
        message: "IOCs added to monitoring rules.",
        time: "2025-09-20 11:05",
      },
    ],
    timeline: [
      {
        id: "t-7",
        type: "created",
        label: "Incident created by analyst",
        time: "2025-09-20 10:18",
      },
      {
        id: "t-8",
        type: "status",
        label: "Status changed to Investigating",
        time: "2025-09-20 10:40",
      },
      {
        id: "t-9",
        type: "warning",
        label: "Incident escalated",
        time: "2025-09-20 11:30",
      },
    ],
  },
]

type ViewMode = "cards" | "table"
type ColumnKey = "platform" | "type" | "created" | "severity" | "status"
type DateFilterMode = "all" | "last7" | "last30" | "custom"
type SubmissionStatus = "Pending" | "Approved" | "Rejected"
type BulkAction =
  | "reopen"
  | "bulkTag"
  | "uploadAttachment"
  | "uploadScreenshot"
  | "changeSource"
  | "changeStatus"
  | "changeSeverity"
  | "editIncident"
  | "delete"

type OrganizationOption = {
  id: string
  name: string
}

type SubmittedThreat = {
  id: string
  url: string
  organizationId: string
  organizationName: string
  submittedAt: string
  status: SubmissionStatus
  notes?: string
  reviewerComment?: string
  incidentId?: string
}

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

const submissionStatusStyles: Record<SubmissionStatus, string> = {
  Pending: "border-amber-500/40 bg-amber-500/15 text-amber-200",
  Approved: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
  Rejected: "border-rose-500/40 bg-rose-500/15 text-rose-200",
}

const platformIconPaths: Record<string, string> = {
  Facebook:
    "M18.896 0H1.104C.494 0 0 .494 0 1.104v17.793C0 19.507.494 20 1.104 20h9.59v-7.745H8.093V9.237h2.601V7.01c0-2.583 1.578-3.989 3.882-3.989 1.104 0 2.053.082 2.329.118v2.7h-1.598c-1.253 0-1.495.595-1.495 1.467v1.924h2.989l-.389 3.018h-2.6V20h5.094c.61 0 1.104-.493 1.104-1.103V1.104C20 .494 19.507 0 18.896 0z",
  Instagram:
    "M10 4.87a5.13 5.13 0 1 0 0 10.26 5.13 5.13 0 0 0 0-10.26zm0 8.47a3.34 3.34 0 1 1 0-6.68 3.34 3.34 0 0 1 0 6.68zm6.53-8.66a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0zM20 5.99c-.04-.86-.2-1.62-.81-2.23-.61-.61-1.37-.77-2.23-.81-.88-.05-3.1-.05-3.1-.05s-2.22 0-3.1.05c-.86.04-1.62.2-2.23.81-.61.61-.77 1.37-.81 2.23-.05.88-.05 3.1-.05 3.1s0 2.22.05 3.1c.04.86.2 1.62.81 2.23.61.61 1.37.77 2.23.81.88.05 3.1.05 3.1.05s2.22 0 3.1-.05c.86-.04 1.62-.2 2.23-.81.61-.61.77-1.37.81-2.23.05-.88.05-3.1.05-3.1s0-2.22-.05-3.1zM18.2 14.8c-.17.44-.52.79-.96.96-.67.27-2.26.2-7.24.2s-6.57.07-7.24-.2a2.42 2.42 0 0 1-.96-.96c-.27-.67-.2-2.26-.2-7.24s-.07-6.57.2-7.24c.17-.44.52-.79.96-.96.67-.27 2.26-.2 7.24-.2s6.57-.07 7.24.2c.44.17.79.52.96.96.27.67.2 2.26.2 7.24s.07 6.57-.2 7.24z",
  TikTok:
    "M14.75 0c.37 3.2 2.23 5.11 5.25 5.33v3.2c-1.83.18-3.43-.35-5.22-1.46v6.5c0 6.18-6.73 8.1-9.5 3.68-1.78-2.87-.7-7.9 4.45-8.1v3.36c-.35.06-.72.15-1.05.28-1 .37-1.76 1.3-1.6 2.45.3 2.05 2.82 2.66 4.08 1.22.72-.79.66-1.94.66-2.96V0h2.93z",
}

const columnOptions: Array<{ key: ColumnKey; label: string }> = [
  { key: "platform", label: "Platform" },
  { key: "type", label: "Type" },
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
  const { toast } = useToast()
  const searchParams = useSearchParams()
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations, setSelectedOrganizations } = useThreatHubUI()
  const [incidentRows, setIncidentRows] = useState(initialIncidents)
  const [activeIncidentId, setActiveIncidentId] = useState(initialIncidents[0]?.id ?? "")
  const [selectedIncidentIds, setSelectedIncidentIds] = useState<string[]>([])
  const [globalSearchQuery, setGlobalSearchQuery] = useState("")
  const [debouncedGlobalSearchQuery, setDebouncedGlobalSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [severityFilter, setSeverityFilter] = useState("all")
  const [typeFilter, setTypeFilter] = useState("all")
  const [sourceFilter, setSourceFilter] = useState("all")
  const [platformFilter, setPlatformFilter] = useState("all")
  const [dateFilterMode, setDateFilterMode] = useState<DateFilterMode>("all")
  const [customStartDate, setCustomStartDate] = useState("")
  const [customEndDate, setCustomEndDate] = useState("")
  const [isSidePanelOpen, setIsSidePanelOpen] = useState(false)
  const [activeSidePanelTab, setActiveSidePanelTab] = useState("details")
  const [activeScreenshot, setActiveScreenshot] = useState(initialIncidents[0].screenshots[0])
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>("cards")
  const [visibleColumns, setVisibleColumns] = useState<Record<ColumnKey, boolean>>({
    platform: true,
    type: true,
    created: true,
    severity: true,
    status: true,
  })
  const [submitThreatModalOpen, setSubmitThreatModalOpen] = useState(false)
  const [submittedThreatsViewOpen, setSubmittedThreatsViewOpen] = useState(false)
  const [submitThreatUrl, setSubmitThreatUrl] = useState("")
  const [submitThreatNotes, setSubmitThreatNotes] = useState("")
  const [submitThreatOrgId, setSubmitThreatOrgId] = useState("")
  const [submittedThreats, setSubmittedThreats] = useState<SubmittedThreat[]>([])
  const [preAuthDrawerOpen, setPreAuthDrawerOpen] = useState(false)
  const [preAuthOrgId, setPreAuthOrgId] = useState<string>("")
  const [preAuthRules, setPreAuthRules] = useState<Record<string, boolean>>({})
  const [activeBulkAction, setActiveBulkAction] = useState<BulkAction | null>(null)
  const [bulkTags, setBulkTags] = useState<string[]>([])
  const [availableTags, setAvailableTags] = useState<string[]>(["Brand Abuse", "Phishing", "VVIP", "Urgent"])
  const [newTagInput, setNewTagInput] = useState("")
  const [bulkFiles, setBulkFiles] = useState<File[]>([])
  const [bulkImages, setBulkImages] = useState<File[]>([])
  const [bulkSource, setBulkSource] = useState("")
  const [bulkStatus, setBulkStatus] = useState("")
  const [bulkSeverity, setBulkSeverity] = useState("")
  const [deleteConfirmText, setDeleteConfirmText] = useState("")
  const [reviewAction, setReviewAction] = useState<{
    submissionId: string
    mode: "approve" | "reject"
  } | null>(null)
  const [reviewIncidentId, setReviewIncidentId] = useState("")
  const [reviewComment, setReviewComment] = useState("")
  const [imagePreviewSrc, setImagePreviewSrc] = useState<string | null>(null)
  const [takedownRequestId, setTakedownRequestId] = useState<string | null>(null)
  const commentsEndRef = useRef<HTMLDivElement | null>(null)
  const hasInitializedOrgSelection = useRef(false)
  const canEditPreAuthRules = true
  const preAuthIncidentTypes = useMemo(
    () => Array.from(new Set(incidentTypeOptions)),
    [],
  )

  const selectedIncident = useMemo(
    () => incidentRows.find((incident) => incident.id === activeIncidentId) ?? incidentRows[0],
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

  useEffect(() => {
    if (hasInitializedOrgSelection.current) return
    if (organizationOptions.length === 0) return
    const defaultId = selectedOrganizationId ?? organizationOptions[0]?.id
    if (defaultId) {
      setSelectedOrganizations([defaultId])
    }
    hasInitializedOrgSelection.current = true
  }, [organizationOptions, selectedOrganizationId])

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

  useEffect(() => {
    if (typeof window === "undefined") return
    const mergePromoted = () => {
      const promoted = getPromotedIncidents()
      if (promoted.length === 0) return
      setIncidentRows((prev) => {
        const existing = new Set(prev.map((item) => item.findingId))
        const additions = promoted.filter((item) => !existing.has(item.findingId))
        return additions.length ? [...additions, ...prev] : prev
      })
    }
    mergePromoted()
    const handlePromotion = () => mergePromoted()
    window.addEventListener(PROMOTION_EVENT, handlePromotion)
    window.addEventListener("storage", handlePromotion)
    return () => {
      window.removeEventListener(PROMOTION_EVENT, handlePromotion)
      window.removeEventListener("storage", handlePromotion)
    }
  }, [])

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
        incident.id.toLowerCase() === normalizedIncidentId ||
        incident.findingId.toLowerCase() === normalizedLower,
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

  const platformOptions = useMemo(() => {
    const unique = new Set(incidentRows.map((incident) => incident.platform))
    if (platformFilter !== "all") {
      unique.add(platformFilter)
    }
    return ["all", ...Array.from(unique)]
  }, [incidentRows, platformFilter])

  const filteredIncidents = useMemo(() => {
    const normalizedQuery = debouncedGlobalSearchQuery.trim().toLowerCase()
    const normalizedIncidentId = normalizedQuery.startsWith("inc-")
      ? normalizedQuery.replace("inc-", "")
      : normalizedQuery
    const now = new Date()
    const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
    const endOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999)

    const dateThreshold = (() => {
      if (dateFilterMode === "last7") {
        const date = new Date(now)
        date.setDate(now.getDate() - 7)
        return startOfDay(date)
      }
      if (dateFilterMode === "last30") {
        const date = new Date(now)
        date.setDate(now.getDate() - 30)
        return startOfDay(date)
      }
      return null
    })()

    const customStart = customStartDate ? startOfDay(new Date(customStartDate)) : null
    const customEnd = customEndDate ? endOfDay(new Date(customEndDate)) : null

    const filtered = incidentRows.filter((incident) => {
      const incidentDate = new Date(incident.added)
      const matchesQuery =
        !normalizedQuery ||
        incident.url.toLowerCase().includes(normalizedQuery) ||
        incident.id.toLowerCase().includes(normalizedIncidentId) ||
        incident.findingId.toLowerCase().includes(normalizedQuery) ||
        incident.title.toLowerCase().includes(normalizedQuery)
      const matchesStatus = statusFilter === "all" || incident.status === statusFilter
      const matchesSeverity = severityFilter === "all" || incident.severity === severityFilter
      const matchesType = typeFilter === "all" || incident.type === typeFilter
      const matchesSource = sourceFilter === "all" || incident.source === sourceFilter
      const matchesPlatform = platformFilter === "all" || incident.platform === platformFilter
      const matchesOrganization =
        selectedOrganizations.length === 0 ||
        selectedOrganizations.includes(incident.organizationId) ||
        selectedOrganizationNames.includes(incident.organizationName)
      const matchesDate =
        dateFilterMode === "all"
          ? true
          : dateFilterMode === "custom"
            ? (!customStart || incidentDate >= customStart) && (!customEnd || incidentDate <= customEnd)
            : dateThreshold
              ? incidentDate >= dateThreshold
              : true

      return (
        matchesQuery &&
        matchesStatus &&
        matchesSeverity &&
        matchesType &&
        matchesSource &&
        matchesPlatform &&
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
    platformFilter,
    dateFilterMode,
    customStartDate,
    customEndDate,
    selectedOrganizations,
    selectedOrganizationNames,
  ])

  const filteredIncidentIds = useMemo(
    () => filteredIncidents.map((incident) => incident.id),
    [filteredIncidents],
  )

  const allFilteredSelected =
    filteredIncidentIds.length > 0 &&
    filteredIncidentIds.every((id) => selectedIncidentIds.includes(id))
  const someFilteredSelected = filteredIncidentIds.some((id) => selectedIncidentIds.includes(id))
  const headerCheckboxState = allFilteredSelected ? true : someFilteredSelected ? "indeterminate" : false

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

  useEffect(() => {
    if (!submitThreatModalOpen) return
    if (selectedOrganizations.length === 1) {
      setSubmitThreatOrgId(selectedOrganizations[0])
    } else if (!submitThreatOrgId && organizationOptions.length > 0) {
      setSubmitThreatOrgId(organizationOptions[0].id)
    }
  }, [organizationOptions, selectedOrganizations, submitThreatModalOpen, submitThreatOrgId])

  const hasAppliedQuery = useRef(false)

  useEffect(() => {
    if (hasAppliedQuery.current) return
    if (!searchParams) return

    const orgIdsParam = searchParams.get("orgIds")
    const fromParam = searchParams.get("from")
    const toParam = searchParams.get("to")
    const statusParam = searchParams.get("status")
    const categoryParam = searchParams.get("category")
    const platformParam = searchParams.get("platform")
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
    if (platformParam) {
      setPlatformFilter(platformParam)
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

  const requestTakedown = (incidentId: string) => {
    const incidentLabel = `INC-${incidentId}`
    toast({ title: "Request submitted", description: `Takedown request logged for ${incidentLabel}.` })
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
    if (allFilteredSelected) {
      setSelectedIncidentIds((prev) => prev.filter((id) => !filteredIncidentIds.includes(id)))
      return
    }
    setSelectedIncidentIds((prev) => Array.from(new Set([...prev, ...filteredIncidentIds])))
  }

  const bulkReopenIncidents = (incidentIds: string[]) => {
    void incidentIds
  }

  const bulkApplyTags = (incidentIds: string[], tags: string[]) => {
    void incidentIds
    void tags
  }

  const bulkUploadAttachment = (incidentIds: string[], files: File[]) => {
    void incidentIds
    void files
  }

  const bulkUploadScreenshot = (incidentIds: string[], images: File[]) => {
    void incidentIds
    void images
  }

  const bulkChangeDetectionSource = (incidentIds: string[], source: string) => {
    void incidentIds
    void source
  }

  const bulkChangeStatus = (incidentIds: string[], status: string) => {
    void incidentIds
    void status
  }

  const bulkChangeSeverity = (incidentIds: string[], severity: string) => {
    void incidentIds
    void severity
  }

  const openIncidentEdit = (incidentId: string) => {
    void incidentId
  }

  const bulkDeleteThreats = (incidentIds: string[]) => {
    void incidentIds
  }

  const handleBulkAction = (action: BulkAction) => {
    if (action === "editIncident") {
      if (selectedIncidentIds.length === 1) {
        openIncidentEdit(selectedIncidentIds[0])
        toast({ title: "Action applied successfully" })
      }
      return
    }
    setActiveBulkAction(action)
  }

  const resetBulkInputs = () => {
    setBulkTags([])
    setBulkFiles([])
    setBulkImages([])
    setBulkSource("")
    setBulkStatus("")
    setBulkSeverity("")
    setDeleteConfirmText("")
  }

  const handleConfirmBulkAction = () => {
    if (!activeBulkAction) return
    if (activeBulkAction === "bulkTag" && bulkTags.length === 0) {
      toast({ title: "Tags required", description: "Select at least one tag." })
      return
    }
    if (activeBulkAction === "uploadAttachment" && bulkFiles.length === 0) {
      toast({ title: "Files required", description: "Attach at least one file." })
      return
    }
    if (activeBulkAction === "uploadScreenshot" && bulkImages.length === 0) {
      toast({ title: "Images required", description: "Attach at least one image." })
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
    if (activeBulkAction === "reopen") {
      bulkReopenIncidents(selectedIncidentIds)
    } else if (activeBulkAction === "bulkTag") {
      bulkApplyTags(selectedIncidentIds, bulkTags)
    } else if (activeBulkAction === "uploadAttachment") {
      bulkUploadAttachment(selectedIncidentIds, bulkFiles)
    } else if (activeBulkAction === "uploadScreenshot") {
      bulkUploadScreenshot(selectedIncidentIds, bulkImages)
    } else if (activeBulkAction === "changeSource") {
      bulkChangeDetectionSource(selectedIncidentIds, bulkSource)
    } else if (activeBulkAction === "changeStatus") {
      bulkChangeStatus(selectedIncidentIds, bulkStatus)
    } else if (activeBulkAction === "changeSeverity") {
      bulkChangeSeverity(selectedIncidentIds, bulkSeverity)
    }

    toast({ title: "Action applied successfully" })
    setActiveBulkAction(null)
    resetBulkInputs()
  }

  const handleConfirmDelete = () => {
    if (deleteConfirmText !== "DELETE") {
      toast({ title: "Confirmation required", description: "Type DELETE to confirm." })
      return
    }
    bulkDeleteThreats(selectedIncidentIds)
    toast({ title: "Action applied successfully" })
    setSelectedIncidentIds([])
    setActiveBulkAction(null)
    resetBulkInputs()
  }

  const submitThreat = (payload: {
    url: string
    organizationId: string
    organizationName: string
    notes?: string
  }) => {
    void payload
  }

  const approveSubmittedThreat = (submissionId: string, incidentId: string, comment?: string) => {
    void submissionId
    void incidentId
    void comment
  }

  const rejectSubmittedThreat = (submissionId: string, comment: string) => {
    void submissionId
    void comment
  }

  const handleSubmitThreat = () => {
    const url = submitThreatUrl.trim()
    if (!url) {
      toast({ title: "URL required", description: "Enter a URL before submitting." })
      return
    }
    let parsedUrl: URL
    try {
      parsedUrl = new URL(url)
    } catch {
      toast({ title: "Invalid URL", description: "Provide a valid URL." })
      return
    }

    const orgId =
      selectedOrganizations.length === 1 ? selectedOrganizations[0] : submitThreatOrgId
    if (!orgId) {
      toast({ title: "Organization required", description: "Select an organization for this submission." })
      return
    }
    const orgName = organizationNameById.get(orgId) ?? "Unknown organization"

    const submission: SubmittedThreat = {
      id: `SUB-${Date.now()}`,
      url: parsedUrl.toString(),
      organizationId: orgId,
      organizationName: orgName,
      submittedAt: new Date().toISOString(),
      status: "Pending",
      notes: submitThreatNotes.trim() || undefined,
    }

    submitThreat({
      url: submission.url,
      organizationId: submission.organizationId,
      organizationName: submission.organizationName,
      notes: submission.notes,
    })

    setSubmittedThreats((prev) => [submission, ...prev])
    setSubmitThreatModalOpen(false)
    setSubmitThreatUrl("")
    setSubmitThreatNotes("")
    setSubmitThreatOrgId("")
    toast({ title: "Threat submitted successfully" })
  }

  const handleReviewSubmission = () => {
    if (!reviewAction) return
    if (reviewAction.mode === "reject") {
      if (!reviewComment.trim()) {
        toast({ title: "Comment required", description: "Add a rejection comment before proceeding." })
        return
      }
      rejectSubmittedThreat(reviewAction.submissionId, reviewComment.trim())
      setSubmittedThreats((prev) =>
        prev.map((submission) =>
          submission.id === reviewAction.submissionId
            ? { ...submission, status: "Rejected", reviewerComment: reviewComment.trim() }
            : submission,
        ),
      )
      toast({ title: "Submission rejected" })
    } else {
      const incidentIdInput = reviewIncidentId.trim()
      if (!incidentIdInput) {
        toast({ title: "Incident ID required", description: "Provide an incident ID to approve." })
        return
      }
      const normalizedIncidentId = incidentIdInput.toUpperCase().startsWith("INC-")
        ? incidentIdInput.slice(4)
        : incidentIdInput
      approveSubmittedThreat(reviewAction.submissionId, normalizedIncidentId, reviewComment.trim() || undefined)
      setSubmittedThreats((prev) =>
        prev.map((submission) =>
          submission.id === reviewAction.submissionId
            ? {
                ...submission,
                status: "Approved",
                reviewerComment: reviewComment.trim() || undefined,
                incidentId: normalizedIncidentId,
              }
            : submission,
        ),
      )

      setIncidentRows((prev) => {
        if (prev.some((incident) => incident.id === normalizedIncidentId)) {
          return prev
        }
        const submission = submittedThreats.find((item) => item.id === reviewAction.submissionId)
        if (!submission) return prev
        const newIncident = {
          id: normalizedIncidentId,
          findingId: `FND-${normalizedIncidentId}`,
          title: "Submitted threat review",
          summary: submission.notes ?? "Client submitted threat for review.",
          url: submission.url,
          platform: "Website",
          organizationId: submission.organizationId,
          organizationName: submission.organizationName,
          severity: "Medium",
          status: "Investigating",
          type: "Submitted Threat",
          source: "Client",
          added: new Date().toISOString(),
          modified: new Date().toISOString(),
          screenshots: ["/placeholder.jpg"],
          comments: [],
          timeline: [],
        }
        return [newIncident, ...prev]
      })
      toast({ title: "Submission approved" })
    }

    setReviewAction(null)
    setReviewIncidentId("")
    setReviewComment("")
  }

  const renderPlatformIcon = (platform: string) => {
    const path = platformIconPaths[platform]
    if (!path) {
      return <Globe className="h-4 w-4 text-muted-foreground" />
    }
    return (
      <svg
        viewBox="0 0 20 20"
        className="h-4 w-4 text-muted-foreground"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    )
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
          <Button onClick={() => setSubmitThreatModalOpen(true)}>Submit Threat</Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSubmittedThreatsViewOpen(true)}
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
              Showing {filteredIncidents.length} of {incidentRows.length} incidents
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
              <Select value={platformFilter} onValueChange={setPlatformFilter}>
                <SelectTrigger className="h-9 min-w-[140px]">
                  <SelectValue placeholder="Platform" />
                </SelectTrigger>
                <SelectContent>
                  {platformOptions.map((platform) => (
                    <SelectItem key={`platform-${platform}`} value={platform}>
                      {platform === "all" ? "All Platforms" : platform}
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
            {selectedOrganizations.length > 0 && (
              <Badge variant="outline">
                Orgs: {(selectedOrganizationNames.length > 0 ? selectedOrganizationNames : selectedOrganizations).join(", ")}
              </Badge>
            )}
            {statusFilter !== "all" && <Badge variant="outline">Status: {statusFilter}</Badge>}
            {severityFilter !== "all" && <Badge variant="outline">Severity: {severityFilter}</Badge>}
            {typeFilter !== "all" && <Badge variant="outline">Category: {typeFilter}</Badge>}
            {sourceFilter !== "all" && <Badge variant="outline">Source: {sourceFilter}</Badge>}
            {platformFilter !== "all" && <Badge variant="outline">Platform: {platformFilter}</Badge>}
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
                filteredIncidents.map((incident) => (
                  <Card
                    key={incident.id}
                    className={`cursor-pointer border border-border/80 transition hover:border-primary/60 hover:bg-muted/20 ${
                      selectedIncident.id === incident.id ? "ring-1 ring-primary/40" : ""
                    }`}
                    onClick={() => openIncident(incident.id)}
                  >
                    <CardContent className="p-4">
                      <div className="flex flex-col gap-4 md:flex-row md:items-stretch md:justify-between">
                        <div className="flex-1 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-2">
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
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  className="text-left text-sm font-semibold text-primary hover:underline"
                                  onClick={(event) => {
                                    event.stopPropagation()
                                    openIncident(incident.id)
                                  }}
                                >
                                  {incident.url}
                                </button>
                                <a
                                  href={incident.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(event) => event.stopPropagation()}
                                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  Open URL
                                </a>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                size="sm"
                                onClick={(event) => {
                                  event.stopPropagation()
                                  handleRequestTakedown(incident.id)
                                }}
                              >
                                Request Takedown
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
                              <p className="mt-1 text-xs font-semibold text-foreground">{incident.added}</p>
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
                        {selectedOrganizations.length !== 1 && <TableHead>Organization</TableHead>}
                        {visibleColumns.platform && <TableHead>Platform</TableHead>}
                        {visibleColumns.type && <TableHead>Type</TableHead>}
                        {visibleColumns.severity && <TableHead>Severity</TableHead>}
                        {visibleColumns.status && <TableHead>Status</TableHead>}
                        {visibleColumns.created && <TableHead className="hidden lg:table-cell">Created At</TableHead>}
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredIncidents.map((incident) => (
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
                              className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                            >
                              {incident.url}
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                            <p className="mt-1 text-xs text-muted-foreground">{incident.title}</p>
                          </TableCell>
                          {selectedOrganizations.length !== 1 && (
                            <TableCell className="text-sm text-foreground">
                              {incident.organizationName}
                            </TableCell>
                          )}
                          {visibleColumns.platform && (
                            <TableCell>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border/70 bg-muted/30">
                                    {renderPlatformIcon(incident.platform)}
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="top">{incident.platform}</TooltipContent>
                              </Tooltip>
                            </TableCell>
                          )}
                          {visibleColumns.type && <TableCell>{incident.type}</TableCell>}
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
                            <TableCell className="hidden lg:table-cell">{incident.added}</TableCell>
                          )}
                          <TableCell className="text-right">
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <Button
                                size="sm"
                                onClick={(event) => {
                                  event.stopPropagation()
                                  handleRequestTakedown(incident.id)
                                }}
                              >
                                Request Takedown
                              </Button>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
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
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <div
        className={`fixed right-0 top-0 z-40 h-full w-full max-w-xl border-l border-border bg-background/95 shadow-2xl backdrop-blur transition-transform duration-300 ${
          isSidePanelOpen ? "translate-x-0" : "translate-x-full"
        } ${isSidePanelOpen ? "pointer-events-auto" : "pointer-events-none"}`}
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
                <div className="rounded-xl border border-border bg-muted/20 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Incident #{selectedIncident.id}</p>
                      <a
                        href={selectedIncident.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-primary hover:underline"
                      >
                        {selectedIncident.url}
                      </a>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={severityMap[selectedIncident.severity]}
                        className="animate-pulse shadow-[0_0_16px_rgba(124,91,200,0.45)]"
                      >
                        {selectedIncident.severity}
                      </Badge>
                      <Badge
                        className={`border px-2.5 py-1 text-xs font-semibold ${
                          statusChipStyles[selectedIncident.status] ??
                          "border-border bg-muted/30 text-foreground"
                        }`}
                      >
                        {selectedIncident.status}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { label: "Platform", value: selectedIncident.platform },
                    { label: "Incident type", value: selectedIncident.type },
                    { label: "Detection source", value: selectedIncident.source },
                    { label: "Created", value: selectedIncident.added },
                    { label: "Last modified", value: selectedIncident.modified },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg border border-border/70 bg-card/60 p-3">
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
                      <p className="mt-1 text-sm font-semibold text-foreground">{item.value}</p>
                    </div>
                  ))}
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
                  <div className="overflow-hidden rounded-xl border border-border bg-muted/30">
                    <img
                      src={activeScreenshot}
                      alt="Evidence preview"
                      className="h-52 w-full object-cover"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {selectedIncident.screenshots.map((src, index) => (
                      <button
                        key={`${selectedIncident.id}-shot-${index}`}
                        type="button"
                        onClick={() => setActiveScreenshot(src)}
                        className={`overflow-hidden rounded-lg border transition ${
                          activeScreenshot === src ? "border-primary/70 ring-1 ring-primary/30" : "border-border"
                        }`}
                      >
                        <img src={src} alt={`Evidence ${index + 1}`} className="h-20 w-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() => {
                      handleRequestTakedown(selectedIncident.id)
                    }}
                  >
                    Request Takedown
                  </Button>
                  <Button variant="outline" className="bg-transparent">
                    Approve
                  </Button>
                  <Button variant="outline" className="bg-transparent">
                    Disregard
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
                  {selectedIncident.timeline.map((event, index) => (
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
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (takedownRequestId) {
                  requestTakedown(takedownRequestId)
                }
                setTakedownRequestId(null)
              }}
            >
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={
          Boolean(activeBulkAction) &&
          activeBulkAction !== "delete" &&
          activeBulkAction !== "editIncident"
        }
        onOpenChange={(open) => {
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
                      onCheckedChange={() =>
                        setBulkTags((prev) =>
                          prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
                        )
                      }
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
                  }}
                >
                  Add Tag
                </Button>
              </div>
            </div>
          )}

          {activeBulkAction === "uploadAttachment" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Files</p>
              <Input
                type="file"
                multiple
                onChange={(event) => setBulkFiles(Array.from(event.target.files ?? []))}
              />
            </div>
          )}

          {activeBulkAction === "uploadScreenshot" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Images</p>
              <Input
                type="file"
                accept="image/*"
                multiple
                onChange={(event) => setBulkImages(Array.from(event.target.files ?? []))}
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
                  {sourceOptions
                    .filter((source) => source !== "all")
                    .map((source) => (
                      <SelectItem key={`source-${source}`} value={source}>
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
            <Button
              variant="outline"
              className="bg-transparent"
              onClick={() => {
                setActiveBulkAction(null)
                resetBulkInputs()
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleConfirmBulkAction}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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

      <Dialog open={submitThreatModalOpen} onOpenChange={setSubmitThreatModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Submit Threat</DialogTitle>
            <DialogDescription>Provide a URL for client-driven review.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">URL</p>
              <Input
                value={submitThreatUrl}
                onChange={(event) => setSubmitThreatUrl(event.target.value)}
                placeholder="https://suspicious-domain.com/login"
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
              {selectedOrganizations.length === 1 ? (
                <div className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm font-semibold text-foreground">
                  {organizationNameById.get(selectedOrganizations[0]) ?? "Selected organization"}
                </div>
              ) : (
                <Select value={submitThreatOrgId} onValueChange={setSubmitThreatOrgId}>
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue placeholder="Select organization" />
                  </SelectTrigger>
                  <SelectContent>
                    {organizationOptions.map((org) => (
                      <SelectItem key={`submit-org-${org.id}`} value={org.id}>
                        {org.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notes / Evidence</p>
              <Textarea
                value={submitThreatNotes}
                onChange={(event) => setSubmitThreatNotes(event.target.value)}
                placeholder="Add context, evidence, or supporting notes (optional)."
                rows={4}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="bg-transparent" onClick={() => setSubmitThreatModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmitThreat}>Submit</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={submittedThreatsViewOpen} onOpenChange={setSubmittedThreatsViewOpen}>
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>Submitted Threats</DialogTitle>
            <DialogDescription>Review client-submitted threats and approve or reject.</DialogDescription>
          </DialogHeader>
          {submittedThreats.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/20 p-6 text-center text-sm text-muted-foreground">
              No submitted threats yet.
            </div>
          ) : (
            <div className="rounded-xl border border-border/60">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Submission ID</TableHead>
                    <TableHead>URL</TableHead>
                    <TableHead>Organization</TableHead>
                    <TableHead>Submitted Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {submittedThreats.map((submission) => (
                    <TableRow key={submission.id}>
                      <TableCell className="font-semibold text-foreground">{submission.id}</TableCell>
                      <TableCell className="max-w-[280px] whitespace-normal text-sm text-foreground">
                        {submission.url}
                      </TableCell>
                      <TableCell>{submission.organizationName}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(submission.submittedAt).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                            submissionStatusStyles[submission.status]
                          }`}
                        >
                          {submission.status}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="bg-transparent"
                            disabled={submission.status !== "Pending"}
                            onClick={() => {
                              setReviewAction({ submissionId: submission.id, mode: "reject" })
                              setReviewComment("")
                              setReviewIncidentId("")
                            }}
                          >
                            Reject
                          </Button>
                          <Button
                            size="sm"
                            disabled={submission.status !== "Pending"}
                            onClick={() => {
                              setReviewAction({ submissionId: submission.id, mode: "approve" })
                              setReviewComment("")
                              setReviewIncidentId("")
                            }}
                          >
                            Approve
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(reviewAction)}
        onOpenChange={(open) => {
          if (!open) {
            setReviewAction(null)
            setReviewComment("")
            setReviewIncidentId("")
          }
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {reviewAction?.mode === "approve" ? "Approve Submission" : "Reject Submission"}
            </DialogTitle>
            <DialogDescription>
              {reviewAction?.mode === "approve"
                ? "Provide an incident ID to approve this submission."
                : "Provide a rejection reason before finalizing."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {reviewAction?.mode === "approve" && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Incident ID</p>
                <Input
                  value={reviewIncidentId}
                  onChange={(event) => setReviewIncidentId(event.target.value)}
                  placeholder="INC-12345"
                />
              </div>
            )}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {reviewAction?.mode === "approve" ? "Comment (Optional)" : "Rejection Comment"}
              </p>
              <Textarea
                value={reviewComment}
                onChange={(event) => setReviewComment(event.target.value)}
                placeholder={
                  reviewAction?.mode === "approve"
                    ? "Add any reviewer notes (optional)."
                    : "Explain why this submission was rejected."
                }
                rows={4}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="bg-transparent" onClick={() => setReviewAction(null)}>
              Cancel
            </Button>
            <Button onClick={handleReviewSubmission}>
              {reviewAction?.mode === "approve" ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
      </DialogContent>
      </Dialog>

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
      <a href={url} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline">
        {url}
      </a>
    </div>
  )
}
