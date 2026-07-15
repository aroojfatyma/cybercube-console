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
import { SearchableOrganizationSelect } from "@/components/searchable-organization-select"
import { OrganizationScopeAvatars } from "@/components/organization/organization-scope-avatars"
import { toOrganizationSwitchItem } from "@/components/organization-switch-dialog"
import { StringMultiSelect } from "@/components/ui/string-multi-select"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useThreatsHubItemsPerPage } from "@/hooks/use-threats-hub-items-per-page"
import {
  useThreats,
  resolveThreatCommentCount,
  type Incident,
  type Comment,
  type TimelineEvent,
} from "@/hooks/use-threats"
import { useIncidentTypeMetadata } from "@/hooks/use-incident-type-metadata"
import { SubmitThreatDialog } from "@/app/cubex/(cubex-app)/threats-hub/components/SubmitThreatDialog"
import { ThreatIncidentCard, ThreatHubOrgBadge } from "@/app/cubex/(cubex-app)/threats-hub/components/ThreatIncidentCard"
import { SearchableFilterSelect } from "@/components/searchable-filter-select"
import { exportIncidentsToXlsx } from "@/app/cubex/(cubex-app)/threats-hub/utils/exportIncidents"
import type { OrganizationBrandFields } from "@/lib/organization-brand"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { matchesSelectedOrganization } from "@/lib/cubex-org-ids"
import { ORG_SCOPE_MAX_VISIBLE_LOGOS, resolveOrganizationScopeDisplay } from "@/lib/organization-scope-display"
import { formatCreditErrorMessage, isCreditLimitError, isOrgSubscriptionCreditError } from "@/lib/credit-constants"
import { notifyCreditError, showCreditErrorToast } from "@/lib/credit-error-toast"
import { isInternalStaffUserType } from "@/lib/internal-credit-billing"
import { useActorRbac } from "@/hooks/use-actor-rbac"
import { useCubeXRbac } from "@/hooks/use-cubex-rbac"
import { useOrgScopedCredits } from "@/hooks/use-org-scoped-credits"
import { creditDisplayRemaining } from "@/lib/me-subscription-credits"
import {
  formatPlatformSourceLabel,
  getPlatformSourceTheme,
  normalizePlatformSource,
} from "@/lib/platform-source"
import { fetchWithAuth, getAuthToken, cn } from "@/lib/utils"
import { useAppSelector } from "@/store/hooks"
import {
  enablePreAuthorizationRules,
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
  Activity,
  AlertTriangle,
  Archive,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Eye,
  ExternalLink,
  FileDown,
  FileText,
  Globe,
  Info,
  List,
  Loader2,
  Pencil,
  RefreshCw,
  Rss,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Settings,
  Tag,
  Trash2,
  Upload,
  UserCheck,
  MessageSquare,
  Paperclip,
  Search,
  Link2,
  Layers,
  LayoutGrid,
  ShieldX,
  SlidersHorizontal,
  Table2,
  X,
} from "lucide-react"

// Helper functions and types are now imported from useThreats hook

type ViewMode = "cards" | "table"
type ColumnKey = "platform" | "type" | "tags" | "created" | "severity" | "status"
type DateFilterMode = "last24" | "last7" | "last30" | "last90" | "last365" | "custom"

const DATE_FILTER_LABELS: Record<DateFilterMode, string> = {
  last24: "Last 24 hours",
  last7: "Last 7 days",
  last30: "Last 30 days",
  last90: "Last 90 days",
  last365: "Last year",
  custom: "Custom range",
}

const HUB_FILTER_TRIGGER_CLASS =
  "h-8 w-[8.25rem] min-w-[8.25rem] shrink-0 justify-between gap-1.5 rounded-lg border border-border/60 bg-muted/20 px-2.5 text-xs font-normal shadow-sm sm:h-9 sm:w-[9rem] sm:min-w-[9rem] sm:gap-2 sm:px-3 sm:text-sm [&>svg]:h-3.5 [&>svg]:w-3.5 sm:[&>svg]:h-4 sm:[&>svg]:w-4 [&>svg]:shrink-0"

const HUB_ORG_FILTER_TOOLTIP_CLASS =
  "border border-white/10 bg-[#1e1f23] px-2.5 py-1.5 text-[11px] font-medium text-zinc-100 shadow-lg"
type BulkAction =
  | "reopen"
  | "bulkTag"
  | "uploadAttachment"
  | "uploadScreenshot"
  | "changeSource"
  | "changeStatus"
  | "changeSeverity"
  | "requestTakedown"
  | "takedownMonitor"
  | "delete"

type CaptureScreenshotResponse = {
  tool?: "general" | "social" | string
  screenshotUrl?: string | null
  persisted?: boolean
  targetUrl?: string | null
  platformHint?: "tiktok" | "x" | "instagram" | "facebook" | string | null
  raw?: unknown
}

type IncidentDetailResponse = {
  mttr?: unknown
  commentCount?: unknown
  comment_count?: unknown
  notesCount?: unknown
  notes_count?: unknown
  noteCount?: unknown
  note_count?: unknown
  comments?: unknown
  notes?: unknown
}

type OrganizationOption = {
  id: string
  name: string
}

type TagInventoryItem = {
  id: string | number
  name: string
  description?: string | null
  platform?: string
  status?: string
  color?: string | null
}

type BulkTagRowResult = {
  entityId: string
  entityType: "incident" | "asset"
  status: "updated" | "skipped" | "failed"
  reason?: string
  tagsBefore?: string[]
  tagsAfter?: string[]
}

type BulkTagResponse = {
  updated: number
  skipped: number
  failed: number
  message: string
  results: BulkTagRowResult[]
}

type TakedownMonitorRunResponse = {
  checked?: number
  completed?: number
  unchanged?: number
  failed?: number
  results?: Array<{
    incidentId?: string
    url?: string
    platform?: string | null
    matched?: boolean
    matchedSignal?: string | null
    oldStatus?: string | null
    newStatus?: string | null
    checkedAt?: string
    error?: string | null
  }>
}
type TagBulkOperation = "add" | "remove" | "set"

function normalizeTagList(tags: string[] | undefined | null): string[] {
  return Array.from(
    new Set(
      (tags || [])
        .map((tag) => String(tag || "").trim())
        .filter((tag) => tag.length > 0),
    ),
  )
}

// Types are now imported from useThreats hook

/** Severity chip colors (hex + white text). */
const severityChipStyles: Record<string, string> = {
  Critical: "border-transparent bg-[#DC2626] text-white",
  High: "border-transparent bg-[#EA580C] text-white",
  Medium: "border-transparent bg-[#CA8A04] text-white",
  Low: "border-transparent bg-[#374151] text-white",
  Info: "border-sky-500/40 bg-sky-500/15 text-sky-200",
}

function getSeverityDisplay(severity: string): string {
  const normalized = severity.trim().toLowerCase()
  const map: Record<string, string> = {
    critical: "Critical",
    high: "High",
    medium: "Medium",
    low: "Low",
    info: "Info",
    informational: "Info",
  }
  return map[normalized] ?? severity
}

const statusChipStyles: Record<string, string> = {
  Open: "border-sky-500/40 bg-sky-500/15 text-sky-200",
  Investigating: "border-violet-500/40 bg-violet-500/15 text-violet-200",
  "In Progress": "border-amber-500/40 bg-amber-500/15 text-amber-200",
  "Work In Progress": "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200 cube:text-amber-200",
  "Awaiting Feedback": "border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-200 cube:text-sky-200",
  "Takedown Requested": "border-cyan-500/40 bg-cyan-500/15 text-cyan-200",
  "Takedown Completed": "border-[#0F766E]/50 bg-[#0F766E]/20 text-[#0F766E] dark:border-[#0F766E]/60 dark:bg-[#0F766E]/25 dark:text-teal-200",
  Resolved: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
  Closed: "border-red-500/50 bg-red-500/20 text-red-800 dark:text-red-200 cube:text-red-200",
  "To Check By Customer": "border-amber-500/40 bg-amber-500/15 text-amber-200",
  Approved: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
  Monitoring: "border-sky-500/40 bg-sky-500/15 text-sky-200",
}

const statusIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  "Awaiting Feedback": Clock,
  "Work In Progress": Loader2,
  "Takedown Completed": ShieldCheck,
  Closed: Archive,
}

const statusFilterTagStyles: Record<string, string> = {
  "Awaiting Feedback": "border-[#00A3FF]/70 bg-[#1E3A53] text-[#D7EEFF]",
}

const severityFilterTagStyles: Record<string, string> = {
  Critical: "border-transparent bg-[#DC2626] text-white",
  High: "border-transparent bg-[#EA580C] text-white",
  Medium: "border-transparent bg-[#CA8A04] text-white",
  Low: "border-transparent bg-[#374151] text-white",
}

const FALLBACK_TAG_COLORS = [
  "#f43f5e",
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#06b6d4",
  "#22c55e",
]

function StatusChip({ status, className = "" }: { status: string; className?: string }) {
  const Icon = statusIcons[status]
  const chipClass = statusChipStyles[status] ?? "border-border bg-muted/30 text-foreground"
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${chipClass} ${className}`}
    >
      {Icon && <Icon className="mr-1.5 h-3.5 w-3.5 shrink-0" />}
      {status}
    </span>
  )
}

function SeverityChip({ severity, className = "" }: { severity: string; className?: string }) {
  const label = getSeverityDisplay(severity)
  const chipClass = severityChipStyles[label] ?? "border-border bg-muted/30 text-foreground"
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${chipClass} ${className}`}
    >
      {label}
    </span>
  )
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

function hubIncidentThreatStatusIsWorkInProgress(displayStatus: string | undefined | null): boolean {
  if (displayStatus == null || !String(displayStatus).trim()) return false
  return threatStatusToApiFormat(String(displayStatus)).trim().toLowerCase() === "work in progress"
}

function hubIncidentThreatStatusIsTakedownMonitorEligible(displayStatus: string | undefined | null): boolean {
  if (displayStatus == null || !String(displayStatus).trim()) return false
  const normalized = threatStatusToApiFormat(String(displayStatus)).trim().toLowerCase()
  return normalized === "work in progress" || normalized === "awaiting feedback"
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

/** Format incident type for display: "exposed-token" → "Exposed Token" */
function formatIncidentType(value: string | null | undefined): string {
  if (!value || typeof value !== "string") return "—"
  return value
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ")
}

function PlatformSourceBadge({
  platformSource,
  platformSourceLabel,
  platformSourceIconUrl,
  showLabel = false,
}: {
  platformSource: string | null | undefined
  platformSourceLabel?: string | null
  platformSourceIconUrl?: string | null
  showLabel?: boolean
}) {
  const normalized = normalizePlatformSource(platformSource)
  const theme = getPlatformSourceTheme(normalized)
  const [hasIconLoadError, setHasIconLoadError] = useState(false)
  const displayLabel =
    typeof platformSourceLabel === "string" && platformSourceLabel.trim().length > 0
      ? platformSourceLabel.trim()
      : formatPlatformSourceLabel(platformSource)
  const iconUrl =
    typeof platformSourceIconUrl === "string" && platformSourceIconUrl.trim().length > 0
      ? platformSourceIconUrl.trim()
      : ""
  const showBackendIcon = iconUrl.length > 0 && !hasIconLoadError

  return (
    <span
      title={displayLabel}
      aria-label={`Platform source: ${displayLabel}`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] font-semibold ${theme.className}`}
    >
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] font-bold uppercase">
        {showBackendIcon ? (
          <img
            src={iconUrl}
            alt=""
            className="h-3.5 w-3.5 object-contain"
            loading="lazy"
            onError={() => setHasIconLoadError(true)}
          />
        ) : normalized === "unknown" || normalized === "website" ? (
          <Link2 className="h-3 w-3" />
        ) : (
          theme.shortLabel
        )}
      </span>
      {showLabel && <span>{displayLabel}</span>}
    </span>
  )
}

function getPlatformSourceDisplayLabel(
  platformSource: string | null | undefined,
  platformSourceLabel?: string | null,
): string {
  if (typeof platformSourceLabel === "string" && platformSourceLabel.trim().length > 0) {
    return platformSourceLabel.trim()
  }
  return formatPlatformSourceLabel(platformSource)
}

function formatMttrValue(value: unknown): string {
  if (value == null) return "-"
  const normalized = String(value).trim()
  return normalized.length > 0 ? normalized : "-"
}

function getExternalThreatHref(value: string | null | undefined): string {
  const trimmed = String(value || "").trim()
  if (!trimmed) return "#"
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return trimmed
  if (trimmed.startsWith("//")) return `https:${trimmed}`
  if (trimmed.startsWith("/")) return trimmed
  if (trimmed.includes("@") && !trimmed.includes("/")) return `mailto:${trimmed}`
  return `https://${trimmed}`
}

type PreAuthorizationRule = {
  incidentType: string
  preAuthorized: boolean
}

function sanitizePreAuthorizationRules(rules: PreAuthorizationRule[]): PreAuthorizationRule[] {
  return rules.filter(
    (rule): rule is PreAuthorizationRule =>
      Boolean(rule) &&
      typeof rule.incidentType === "string" &&
      rule.incidentType.trim().length > 0 &&
      typeof rule.preAuthorized === "boolean",
  )
}

function buildPreAuthorizationRulesMap(rules: PreAuthorizationRule[]): Record<string, boolean> {
  return rules.reduce<Record<string, boolean>>((acc, rule) => {
    acc[rule.incidentType] = rule.preAuthorized
    return acc
  }, {})
}

const DETECTION_SOURCE_OPTIONS = ["CyberCube", "Member Submitted"] as const

function detectionSourceToApiReportedBy(value: string): string {
  return value === "Member Submitted" ? "Member submitted" : "CyberCube"
}

/** Fixed severity list so filter and action menus always show all 4 options. */
const SEVERITY_OPTIONS = ["Critical", "High", "Medium", "Low"] as const
const DASHBOARD_STATUSES = ["Awaiting Feedback", "Takedown Completed"] as const
const WORKFLOW_TAB_ACCENT: Record<string, { line: string; lineInactive: string; icon: string; activeBg: string }> = {
  all: {
    line: "bg-primary",
    lineInactive: "bg-primary/30",
    icon: "text-primary",
    activeBg: "bg-primary/10",
  },
  "Awaiting Feedback": {
    line: "bg-[#00A3FF]",
    lineInactive: "bg-[#00A3FF]/30",
    icon: "text-[#00A3FF]",
    activeBg: "bg-muted/95",
  },
  "Takedown Completed": {
    line: "bg-[#0F766E]",
    lineInactive: "bg-[#0F766E]/30",
    icon: "text-[#0F766E] dark:text-teal-400",
    activeBg: "bg-muted/95",
  },
}
const TAKEDOWN_MONITOR_RESOLVED_TAG = "resolved_by_takedown_monitor"
const BULK_CHANGE_STATUS_OPTIONS = [
  "Awaiting Feedback",
  "Takedown Completed",
  "Work In Progress",
  "Closed",
] as const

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

function formatDateForThreatsApi(date: Date): string {
  const pad2 = (value: number) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function getThreatsApiDateRange(
  mode: DateFilterMode,
  customStartDate: string,
  customEndDate: string,
): { createdAtStart?: string; createdAtEnd?: string } {
  const now = new Date()

  if (mode === "custom") {
    const nextRange: { createdAtStart?: string; createdAtEnd?: string } = {}
    if (customStartDate) nextRange.createdAtStart = customStartDate
    if (customEndDate) nextRange.createdAtEnd = customEndDate
    return nextRange
  }

  const from = new Date(now)
  if (mode === "last24") {
    from.setHours(now.getHours() - 24)
  } else if (mode === "last7") {
    from.setDate(now.getDate() - 7)
  } else if (mode === "last30") {
    from.setDate(now.getDate() - 30)
  } else if (mode === "last90") {
    from.setDate(now.getDate() - 90)
  } else {
    from.setDate(now.getDate() - 365)
  }

  return {
    createdAtStart: formatDateForThreatsApi(from),
    createdAtEnd: formatDateForThreatsApi(now),
  }
}

const columnOptions: Array<{ key: ColumnKey; label: string }> = [
  { key: "platform", label: "Platform Source" },
  { key: "type", label: "Type" },
  { key: "tags", label: "Tags" },
  { key: "created", label: "Created At" },
  { key: "severity", label: "Severity" },
  { key: "status", label: "Status" },
]

type TimelineStyle = { icon: React.ReactNode; badge: string; ring: string; label: string }

const timelineStyles: Record<string, TimelineStyle> = {
  created: {
    icon: <CheckCircle2 className="h-4 w-4 text-white" />,
    badge: "bg-emerald-500/20 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
    ring: "bg-emerald-500",
    label: "Created",
  },
  status: {
    icon: <Info className="h-4 w-4 text-white" />,
    badge: "bg-sky-500/20 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
    ring: "bg-sky-500",
    label: "Status",
  },
  takedownMonitor: {
    icon: <ShieldCheck className="h-4 w-4 text-white" />,
    badge: "bg-violet-500/20 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
    ring: "bg-violet-500",
    label: "Status",
  },
  action: {
    icon: <ShieldAlert className="h-4 w-4 text-white" />,
    badge: "bg-amber-500/20 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
    ring: "bg-amber-500",
    label: "Action",
  },
  severity: {
    icon: <AlertTriangle className="h-4 w-4 text-white" />,
    badge: "bg-amber-500/20 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
    ring: "bg-amber-500",
    label: "Severity",
  },
  severityCritical: {
    icon: <AlertTriangle className="h-4 w-4 text-white" />,
    badge: "bg-rose-500/20 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
    ring: "bg-rose-500",
    label: "Severity",
  },
  severityHigh: {
    icon: <AlertTriangle className="h-4 w-4 text-white" />,
    badge: "bg-orange-500/20 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300",
    ring: "bg-orange-500",
    label: "Severity",
  },
  severityMedium: {
    icon: <AlertTriangle className="h-4 w-4 text-white" />,
    badge: "bg-amber-500/20 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
    ring: "bg-amber-500",
    label: "Severity",
  },
  severityLow: {
    icon: <AlertTriangle className="h-4 w-4 text-white" />,
    badge: "bg-gray-500/20 text-gray-800 dark:bg-gray-500/15 dark:text-gray-300",
    ring: "bg-gray-500",
    label: "Severity",
  },
  success: {
    icon: <CheckCircle2 className="h-4 w-4 text-white" />,
    badge: "bg-emerald-500/20 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
    ring: "bg-emerald-500",
    label: "Success",
  },
  warning: {
    icon: <AlertTriangle className="h-4 w-4 text-white" />,
    badge: "bg-rose-500/20 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
    ring: "bg-rose-500",
    label: "Warning",
  },
}

function getTimelineEventType(log: { changeDescription?: string; fieldName?: string }): string {
  const desc = String(log.changeDescription ?? "").toLowerCase()
  const field = String(log.fieldName ?? "").toLowerCase()
  if (desc.includes("created") || desc.includes("incident created") || desc.includes("approved")) return "created"
  if (desc.includes("takedown") || field.includes("takedown")) return "action"
  if (field.includes("severity") || desc.includes("severity")) return "severity"
  if (desc.includes("severity")) return "status"
  if (desc.includes("severity")) return "status"
  if (field.includes("status") || field.includes("threatstatus") || desc.includes("status changed")) return "status"
  return "status"
}

function getTimelineStyleForLog(log: {
  changeDescription?: string
  fieldName?: string
  newValue?: string | number | null
}): TimelineStyle {
  const eventType = getTimelineEventType(log)
  if (eventType === "severity" && log.newValue != null) {
    const val = String(log.newValue).toUpperCase()
    if (val === "CRITICAL") return timelineStyles.severityCritical
    if (val === "HIGH") return timelineStyles.severityHigh
    if (val === "MEDIUM") return timelineStyles.severityMedium
    if (val === "LOW") return timelineStyles.severityLow
    return timelineStyles.severityMedium
  }
  return timelineStyles[eventType] ?? timelineStyles.status
}

function incidentWasResolvedByTakedownMonitor(incident: Incident): boolean {
  const tags = incident.tags || []
  const hasMonitorTag = tags.some((tag) => String(tag).trim().toLowerCase() === TAKEDOWN_MONITOR_RESOLVED_TAG)
  return hasMonitorTag && threatStatusToApiFormat(incident.status).trim().toLowerCase() === "takedown completed"
}

function isTakedownMonitorStatusLog(log: {
  changeDescription?: string
  fieldName?: string
  newValue?: string | number | null
}): boolean {
  const description = String(log.changeDescription ?? "").toLowerCase()
  const fieldName = String(log.fieldName ?? "").toLowerCase()
  const newValue = String(log.newValue ?? "").toLowerCase()
  const isStatusLog =
    fieldName.includes("status") ||
    fieldName.includes("threatstatus") ||
    description.includes("status changed") ||
    description.includes("threat status")

  return isStatusLog && (newValue.includes("takedown completed") || description.includes("takedown completed"))
}

export default function ThreatsHubPage() {
  const router = useRouter()
  const { toast } = useToast()
  const searchParams = useSearchParams()
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations, setSelectedOrganizations } = useThreatHubUI()
  const isAllOrganizationsMode = selectedOrganizations.length === 0
  const [currentPage, setCurrentPage] = useState<number>(1)
  const [pageInput, setPageInput] = useState("1")
  const [itemsPerPage, setItemsPerPage] = useThreatsHubItemsPerPage()
  const [mounted, setMounted] = useState(false)
  
  // Track client-side mount to prevent hydration mismatches for client-only data
  useEffect(() => {
    setMounted(true)
  }, [])

  const [activeIncidentId, setActiveIncidentId] = useState("")
  
  const [selectedIncidentIds, setSelectedIncidentIds] = useState<string[]>([])
  const [globalSearchQuery, setGlobalSearchQuery] = useState("")
  const [debouncedGlobalSearchQuery, setDebouncedGlobalSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [severityFilter, setSeverityFilter] = useState("all")
  const [hoveredSeverity, setHoveredSeverity] = useState<string | null>(null)
  const [typeFilter, setTypeFilter] = useState("all")
  const [sourceFilter, setSourceFilter] = useState("all")
  const [platformFilter, setPlatformFilter] = useState("all")
  const [tagFilter, setTagFilter] = useState("all")
  const [dateFilterMode, setDateFilterMode] = useState<DateFilterMode>("last365")
  const [customStartDate, setCustomStartDate] = useState("")
  const [customEndDate, setCustomEndDate] = useState("")
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false)

  useEffect(() => {
    if (
      tagFilter !== "all" ||
      platformFilter !== "all" ||
      sourceFilter !== "all" ||
      dateFilterMode !== "last365" ||
      customStartDate.trim().length > 0 ||
      customEndDate.trim().length > 0
    ) {
      setMoreFiltersOpen(true)
    }
  }, [tagFilter, platformFilter, sourceFilter, dateFilterMode, customStartDate, customEndDate])

  const allOrgQueryParams = useMemo(() => ({}), [])
  const threatHookOptions = useMemo(
    () =>
      isAllOrganizationsMode
        ? {
            enableUnscopedAllOrganizations: true,
            allOrganizationsQueryParams: allOrgQueryParams,
          }
        : {
            enableUnscopedAllOrganizations: true,
          },
    [allOrgQueryParams, isAllOrganizationsMode],
  )
  const {
    incidents: incidentRows,
    isLoading,
    error,
    refetch,
    applyLocalTagOverrides,
    applyLocalCommentCounts,
  } = useThreats(threatHookOptions)
  const { resolveMetadata: resolveIncidentTypeMetadata } = useIncidentTypeMetadata()
  const [isSidePanelOpen, setIsSidePanelOpen] = useState(false)
  const [activeSidePanelTab, setActiveSidePanelTab] = useState("details")
  const [activeScreenshot, setActiveScreenshot] = useState("")
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false)
  const [isRecommendationsExpanded, setIsRecommendationsExpanded] = useState(false)
  const [isTagsExpanded, setIsTagsExpanded] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>("cards")
  const [visibleColumns, setVisibleColumns] = useState<Record<ColumnKey, boolean>>({
    platform: true,
    type: true,
    tags: true,
    created: true,
    severity: true,
    status: true,
  })
  const [preAuthDrawerOpen, setPreAuthDrawerOpen] = useState(false)
  const [preAuthOrgId, setPreAuthOrgId] = useState<string>("")
  const [preAuthRuleItems, setPreAuthRuleItems] = useState<PreAuthorizationRule[]>([])
  const [isLoadingPreAuthRules, setIsLoadingPreAuthRules] = useState(false)
  const [preAuthRulesError, setPreAuthRulesError] = useState<string | null>(null)
  const [savingPreAuthIncidentType, setSavingPreAuthIncidentType] = useState<string | null>(null)
  const [activeBulkAction, setActiveBulkAction] = useState<BulkAction | null>(null)
  const [isBulkActionSubmitting, setIsBulkActionSubmitting] = useState(false)
  const [bulkActionFormError, setBulkActionFormError] = useState<string | null>(null)
  const [bulkTags, setBulkTags] = useState<string[]>([])
  const [bulkTagsToRemove, setBulkTagsToRemove] = useState<string[]>([])
  const [tagInventory, setTagInventory] = useState<TagInventoryItem[]>([])
  const [isLoadingTagInventory, setIsLoadingTagInventory] = useState(false)
  const [bulkAttachmentUrl, setBulkAttachmentUrl] = useState("")
  const [bulkAttachmentFile, setBulkAttachmentFile] = useState<File | null>(null)
  const [bulkScreenshotUrl, setBulkScreenshotUrl] = useState("")
  const [bulkScreenshotFile, setBulkScreenshotFile] = useState<File | null>(null)
  const [isCapturingScreenshot, setIsCapturingScreenshot] = useState(false)
  const [bulkUploadError, setBulkUploadError] = useState<string | null>(null)
  const [bulkSource, setBulkSource] = useState("")
  const [bulkStatus, setBulkStatus] = useState("")
  const [bulkSeverity, setBulkSeverity] = useState("")
  const [imagePreviewSrc, setImagePreviewSrc] = useState<string | null>(null)
  const [imagePreviewZoom, setImagePreviewZoom] = useState(1)
  const [takedownRequestId, setTakedownRequestId] = useState<string | null>(null)
  const [takedownRequestError, setTakedownRequestError] = useState<string | null>(null)
  const [isRequestingTakedown, setIsRequestingTakedown] = useState(false)
  const [bulkTakedownError, setBulkTakedownError] = useState<string | null>(null)
  const [isBulkRequestingTakedown, setIsBulkRequestingTakedown] = useState(false)
  const [takedownMonitorError, setTakedownMonitorError] = useState<string | null>(null)
  const [isRunningTakedownMonitor, setIsRunningTakedownMonitor] = useState(false)
  const [sidePanelStatusLoading, setSidePanelStatusLoading] = useState<'close' | 'reopen' | null>(null)
  const [removingScreenshot, setRemovingScreenshot] = useState(false)
  const [removingAttachment, setRemovingAttachment] = useState(false)
  const [sidePanelUploadType, setSidePanelUploadType] = useState<"screenshot" | "attachment" | null>(null)
  const [sidePanelUploadFile, setSidePanelUploadFile] = useState<File | null>(null)
  const [sidePanelUploadUrl, setSidePanelUploadUrl] = useState("")
  const [sidePanelUploading, setSidePanelUploading] = useState(false)
  const [sidePanelUploadError, setSidePanelUploadError] = useState<string | null>(null)
  const [isGeneratingIncidentReport, setIsGeneratingIncidentReport] = useState(false)
  const [notes, setNotes] = useState<any[]>([])
  const [isLoadingNotes, setIsLoadingNotes] = useState(false)
  const [newCommentText, setNewCommentText] = useState("")
  const [isSendingNote, setIsSendingNote] = useState(false)
  const [commentFile, setCommentFile] = useState<File | null>(null)
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null)
  const [editNoteText, setEditNoteText] = useState("")
  const [deletingNoteId, setDeletingNoteId] = useState<number | null>(null)
  const [isUpdatingNote, setIsUpdatingNote] = useState(false)
  const [targetCommentId, setTargetCommentId] = useState<string | null>(null)
  const [highlightedCommentId, setHighlightedCommentId] = useState<string | null>(null)
  const [changeLogs, setChangeLogs] = useState<any[]>([])
  const [isLoadingChangeLogs, setIsLoadingChangeLogs] = useState(false)
  const [incidentMttrById, setIncidentMttrById] = useState<Record<string, string>>({})
  const commentsEndRef = useRef<HTMLDivElement | null>(null)
  const currentUser = useAppSelector((state) => state.auth?.user ?? null)
  const [profileUserType, setProfileUserType] = useState<string | null>(null)

  useEffect(() => {
    document.documentElement.classList.add("asset-stable-scroll")
    return () => {
      document.documentElement.classList.remove("asset-stable-scroll")
    }
  }, [])

  // Update activeIncidentId when incidentRows changes
  useEffect(() => {
    if (incidentRows.length > 0 && (!activeIncidentId || !incidentRows.find(inc => inc.id === activeIncidentId))) {
      setActiveIncidentId(incidentRows[0].id)
    } else if (incidentRows.length === 0) {
      setActiveIncidentId("")
    }
  }, [incidentRows, activeIncidentId])

  useEffect(() => {
    let cancelled = false
    apiClient.get<{ userType?: string }>("/auth/profile").then((res) => {
      if (cancelled || res.error) return
      setProfileUserType((res.data as { userType?: string })?.userType ?? null)
    })
    return () => { cancelled = true }
  }, [])
  const isInternalUser = isInternalStaffUserType(profileUserType)
  const {
    canChangeIncidentStatus,
    canChangeIncidentSeverity,
    canDeleteIncident,
    canManageIncidentTags,
    canChangeDetectionSource,
    canUploadIncidentAttachment,
    canUploadIncidentScreenshot,
    canCaptureIncidentScreenshot,
    canRunTakedownMonitor,
    canBulkSearchIncidents,
    canCommentOnIncidents,
    canRequestTakedown,
    canSubmitThreatManually,
    canViewSubmittedThreats,
  } = useCubeXRbac()
  const { hasInternalPermission, hasClientPermission, isClientUser } = useActorRbac()
  const canEditPreAuthRules =
    (isInternalUser && hasInternalPermission("modify_pre_auth")) ||
    (isClientUser && hasClientPermission("adjust_pre_auth_rules"))
  const preAuthRules = useMemo(
    () => buildPreAuthorizationRulesMap(preAuthRuleItems),
    [preAuthRuleItems],
  )
  const preAuthIncidentTypes = useMemo(
    () => preAuthRuleItems.map((rule) => rule.incidentType),
    [preAuthRuleItems],
  )

  // Default empty incident to prevent undefined errors
  const defaultIncident: Incident = {
    id: "",
    findingId: "",
    title: "No incident selected",
    summary: "",
    url: "",
    platformSource: "unknown",
    platformSourceLabel: "Website",
    platformSourceIconUrl: undefined,
    organizationId: "",
    organizationName: "",
    severity: "Low",
    status: "Open",
    type: "",
    tags: [],
    source: "",
    mttr: "-",
    added: new Date().toISOString(),
    modified: new Date().toISOString(),
    screenshots: ["/placeholder.jpg"],
    attachments: [],
    comments: [],
    commentCount: 0,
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
  const selectedIncidentMttr = incidentMttrById[selectedIncident.id] ?? selectedIncident.mttr ?? "-"
  const selectedIncidentTypeMetadata = useMemo(
    () => resolveIncidentTypeMetadata(selectedIncident.type),
    [resolveIncidentTypeMetadata, selectedIncident.type],
  )
  const selectedIncidentRecommendations = selectedIncidentTypeMetadata?.recommendations ?? []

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

  const organizationBrandById = useMemo(() => {
    const map = new Map<string, OrganizationBrandFields>()
    organizations.forEach((org) => {
      map.set(org.id, {
        name: org.name,
        logoUrl: org.logoUrl ?? null,
      })
    })
    incidentRows.forEach((incident) => {
      if (!map.has(incident.organizationId)) {
        map.set(incident.organizationId, {
          name: incident.organizationName,
          logoUrl: null,
        })
      }
    })
    return map
  }, [organizations, incidentRows])

  const selectedOrganizationNames = useMemo(
    () =>
      organizations
        .filter((org) => matchesSelectedOrganization(org, selectedOrganizations))
        .map((org) => org.id)
        .map((id) => organizationNameById.get(id))
        .filter((name): name is string => Boolean(name)),
    [organizationNameById, organizations, selectedOrganizations],
  )

  const filterOrganizationScopeDisplay = useMemo(() => {
    const switchOptionsMap = new Map<number, NonNullable<ReturnType<typeof toOrganizationSwitchItem>>>()

    for (const org of organizations) {
      const switchItem = toOrganizationSwitchItem(org)
      if (switchItem && !switchOptionsMap.has(switchItem.id)) {
        switchOptionsMap.set(switchItem.id, switchItem)
      }
    }

    const switchOptions = Array.from(switchOptionsMap.values())

    return resolveOrganizationScopeDisplay(switchOptions, selectedOrganizations)
  }, [organizations, selectedOrganizations])

  const showAllOrganizationsBuildingIcon =
    isAllOrganizationsMode &&
    isInternalUser &&
    filterOrganizationScopeDisplay.totalCount > ORG_SCOPE_MAX_VISIBLE_LOGOS

  const syncIncidentCommentCount = useCallback(
    (incidentId: string, count: number) => {
      if (!incidentId || !Number.isFinite(count)) return
      applyLocalCommentCounts({ [incidentId]: count })
    },
    [applyLocalCommentCounts],
  )

  const getIncidentCommentCount = useCallback((incident: Incident) => incident.commentCount ?? 0, [])

  const formatCommentActionLabel = useCallback((count: number) => {
    if (count <= 0) return "Add Comment"
    return count === 1 ? "1 comment" : `${count} comments`
  }, [])

  const fetchCubexTagInventory = useCallback(async () => {
    setIsLoadingTagInventory(true)
    try {
      const response = await apiClient.get<TagInventoryItem[]>("/tag-inventory/platform/CUBEX", undefined, true)
      if (response.error) {
        setTagInventory([])
        return
      }
      setTagInventory(extractArrayData(response))
    } catch {
      setTagInventory([])
    } finally {
      setIsLoadingTagInventory(false)
    }
  }, [])

  useEffect(() => {
    void fetchCubexTagInventory()
  }, [fetchCubexTagInventory])

  const tagColorByName = useMemo(() => {
    const map = new Map<string, string>()
    tagInventory.forEach((tag, index) => {
      const normalizedName = (tag.name || "").trim()
      if (!normalizedName) return
      map.set(normalizedName, tag.color || FALLBACK_TAG_COLORS[index % FALLBACK_TAG_COLORS.length])
    })
    return map
  }, [tagInventory])

  const tagDescriptionByName = useMemo(() => {
    const map = new Map<string, string>()
    tagInventory.forEach((tag) => {
      const normalizedName = (tag.name || "").trim().toLowerCase()
      const description = (tag.description || "").trim()
      if (!normalizedName || !description) return
      map.set(normalizedName, description)
    })
    return map
  }, [tagInventory])

  const inventoryTagOptions = useMemo(
    () =>
      Array.from(
        new Set(
          tagInventory
            .map((tag) => (tag.name || "").trim())
            .filter((name) => name.length > 0),
        ),
      ),
    [tagInventory],
  )

  const incidentTagOptions = useMemo(
    () =>
      Array.from(
        new Set(
          incidentRows.flatMap((incident) =>
            (incident.tags || []).map((tag) => (tag || "").trim()).filter((tag) => tag.length > 0),
          ),
        ),
      ),
    [incidentRows],
  )

  const combinedTagOptions = useMemo(() => {
    const inventorySet = new Set(inventoryTagOptions)
    const orgScopedTags = incidentTagOptions.filter((tag) => inventorySet.has(tag))

    // Keep currently selected tag visible even if data changed after selection.
    if (tagFilter !== "all" && !orgScopedTags.includes(tagFilter)) {
      orgScopedTags.push(tagFilter)
    }

    return Array.from(new Set(orgScopedTags)).sort((a, b) => a.localeCompare(b))
  }, [incidentTagOptions, inventoryTagOptions, tagFilter])

  /** Org to show in Pre-Auth: current selection, or first selected when multiple are selected. */
  const effectivePreAuthOrgId = useMemo(() => {
    if (selectedOrganizations.length > 0) {
      return (
        organizations.find((org) => matchesSelectedOrganization(org, [selectedOrganizations[0]]))?.id ??
        organizationOptions[0]?.id ??
        ""
      )
    }
    if (selectedOrganizationId) return selectedOrganizationId
    return organizationOptions[0]?.id ?? ""
  }, [selectedOrganizations, selectedOrganizationId, organizationOptions, organizations])

  const takedownCredits = useOrgScopedCredits({
    isInternalUser,
    enabled: profileUserType != null,
    selectedOrganizations,
    organizations,
    creditType: "takedown",
    platform: "DRP",
  })

  const hubTakedownCreditsRemaining = creditDisplayRemaining(takedownCredits.creditSummary)

  const stats = useMemo(
    () => ({
      critical: incidentRows.filter((incident) => incident.severity === "Critical").length,
      high: incidentRows.filter((incident) => incident.severity === "High").length,
      medium: incidentRows.filter((incident) => incident.severity === "Medium").length,
      low: incidentRows.filter((incident) => incident.severity === "Low").length,
    }),
    [incidentRows],
  )

  const headerSeverityItems = useMemo(
    () =>
      [
        { label: "Critical", value: "Critical" as const, count: stats.critical, color: "#DC2626" },
        { label: "High", value: "High" as const, count: stats.high, color: "#EA580C" },
        { label: "Medium", value: "Medium" as const, count: stats.medium, color: "#CA8A04" },
        { label: "Low", value: "Low" as const, count: stats.low, color: "#94A3B8" },
      ] as const,
    [stats.critical, stats.high, stats.medium, stats.low],
  )

  const highlightedHeaderSeverity =
    hoveredSeverity ?? (severityFilter !== "all" ? severityFilter : null)

  // Removed initialization logic - let useThreatHubUI handle persistence from localStorage
  // This matches the approach used in cubesight module

  useEffect(() => {
    if (!enablePreAuthorizationRules) return
    if (!preAuthOrgId && organizationOptions.length > 0) {
      setPreAuthOrgId(effectivePreAuthOrgId)
    }
  }, [organizationOptions, preAuthOrgId, effectivePreAuthOrgId])

  // When Pre-Auth drawer opens, show the currently selected org (or first of multiple).
  useEffect(() => {
    if (!enablePreAuthorizationRules || !preAuthDrawerOpen || !effectivePreAuthOrgId) return
    setPreAuthOrgId(effectivePreAuthOrgId)
  }, [enablePreAuthorizationRules, preAuthDrawerOpen, effectivePreAuthOrgId])

  const syncPreAuthRulesCache = useCallback((orgId: string, rules: PreAuthorizationRule[]) => {
    setPreAuthRulesForOrg(orgId, buildPreAuthorizationRulesMap(rules))
  }, [])

  const loadPreAuthRules = useCallback(
    async (orgId: string) => {
      setIsLoadingPreAuthRules(true)
      setPreAuthRulesError(null)
      try {
        const response = await apiClient.get<PreAuthorizationRule[]>(
          `/organizations/${encodeURIComponent(orgId)}/threat-hub/pre-authorization-rules`,
          undefined,
          true,
        )

        if (response.error) {
          throw new Error(response.error)
        }

        const nextRules = sanitizePreAuthorizationRules(extractArrayData(response))
        setPreAuthRuleItems(nextRules)
        syncPreAuthRulesCache(orgId, nextRules)
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to load pre-authorization rules."
        setPreAuthRuleItems([])
        setPreAuthRulesError(message)
      } finally {
        setIsLoadingPreAuthRules(false)
      }
    },
    [syncPreAuthRulesCache],
  )

  useEffect(() => {
    if (!enablePreAuthorizationRules || !preAuthDrawerOpen || !preAuthOrgId) return
    loadPreAuthRules(preAuthOrgId)
  }, [enablePreAuthorizationRules, preAuthDrawerOpen, preAuthOrgId, loadPreAuthRules])

  const handlePreAuthRuleChange = useCallback(
    async (incidentType: string, preAuthorized: boolean) => {
      if (!canEditPreAuthRules || !preAuthOrgId) return

      const previousRules = preAuthRuleItems
      const optimisticRules = preAuthRuleItems.map((rule) =>
        rule.incidentType === incidentType ? { ...rule, preAuthorized } : rule,
      )

      setSavingPreAuthIncidentType(incidentType)
      setPreAuthRulesError(null)
      setPreAuthRuleItems(optimisticRules)

      try {
        const response = await apiClient.patch<PreAuthorizationRule[]>(
          `/organizations/${encodeURIComponent(preAuthOrgId)}/threat-hub/pre-authorization-rules`,
          {
            rules: [{ incidentType, preAuthorized }],
          },
          undefined,
          true,
        )

        if (response.error) {
          throw new Error(response.error)
        }

        const nextRules = sanitizePreAuthorizationRules(extractArrayData(response))
        setPreAuthRuleItems(nextRules)
        syncPreAuthRulesCache(preAuthOrgId, nextRules)
        toast({
          title: "Rules updated",
          description: `${formatIncidentType(incidentType)} updated for this organization.`,
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to update pre-authorization rule."
        setPreAuthRuleItems(previousRules)
        setPreAuthRulesError(message)
        toast({ title: "Update failed", description: message, variant: "destructive" })
      } finally {
        setSavingPreAuthIncidentType(null)
      }
    },
    [canEditPreAuthRules, preAuthOrgId, preAuthRuleItems, toast, syncPreAuthRulesCache],
  )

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

  const statusQuickCounts = useMemo(
    () => ({
      "Awaiting Feedback": incidentRows.filter((incident) => incident.status === "Awaiting Feedback").length,
      "Takedown Completed": incidentRows.filter((incident) => incident.status === "Takedown Completed").length,
    }),
    [incidentRows],
  )

  const workflowTabs = useMemo(
    () => [
      {
        label: "All Incidents",
        value: "all",
        count: incidentRows.length,
        icon: List,
      },
      {
        label: "Awaiting Feedback",
        value: "Awaiting Feedback",
        count: statusQuickCounts["Awaiting Feedback"],
        icon: Clock,
      },
      {
        label: "Takedown Completed",
        value: "Takedown Completed",
        count: statusQuickCounts["Takedown Completed"],
        icon: ShieldCheck,
      },
    ],
    [incidentRows.length, statusQuickCounts],
  )

  const incidentListTitle = useMemo(() => {
    return (
      workflowTabs.find((tab) => tab.value === statusFilter)?.label ??
      (statusFilter === "all" ? "All Incidents" : statusFilter)
    )
  }, [statusFilter, workflowTabs])

  const statusOptions = useMemo(() => {
    const unique = new Set(incidentRows.map((incident) => incident.status))
    DASHBOARD_STATUSES.forEach((status) => unique.add(status))
    if (statusFilter !== "all") {
      unique.add(statusFilter)
    }
    return ["all", ...Array.from(unique)]
  }, [incidentRows, statusFilter])

  const severityOptions = useMemo(() => {
    const unique = new Set<string>(incidentRows.map((incident) => incident.severity))
    SEVERITY_OPTIONS.forEach((s) => unique.add(s))
    if (severityFilter !== "all") {
      unique.add(severityFilter)
    }
    return ["all", ...Array.from(unique)]
  }, [incidentRows, severityFilter])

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
    const unique = new Set<string>(incidentRows.map((incident) => normalizePlatformSource(incident.platformSource)))
    if (platformFilter !== "all") {
      unique.add(platformFilter)
    }
    return ["all", ...Array.from(unique)]
  }, [incidentRows, platformFilter])

  const platformLabelBySource = useMemo(() => {
    return incidentRows.reduce<Record<string, string>>((acc, incident) => {
      const normalized = normalizePlatformSource(incident.platformSource)
      if (!acc[normalized]) {
        acc[normalized] = getPlatformSourceDisplayLabel(incident.platformSource, incident.platformSourceLabel)
      }
      return acc
    }, {})
  }, [incidentRows])

  const organizationScopedIncidentCount = useMemo(() => {
    if (selectedOrganizations.length === 0) {
      return incidentRows.length
    }

    const selectedOrgIds = organizations
      .filter((org) => matchesSelectedOrganization(org, selectedOrganizations))
      .map((org) => org.id)

    return incidentRows.filter(
      (incident) =>
        selectedOrgIds.includes(incident.organizationId) ||
        selectedOrganizationNames.includes(incident.organizationName),
    ).length
  }, [incidentRows, organizations, selectedOrganizations, selectedOrganizationNames])

  const filteredIncidents = useMemo(() => {
    const normalizedQuery = debouncedGlobalSearchQuery.trim().toLowerCase()
    const selectedOrgIds = organizations
      .filter((org) => matchesSelectedOrganization(org, selectedOrganizations))
      .map((org) => org.id)
    const normalizedIncidentId = normalizedQuery.startsWith("inc-")
      ? normalizedQuery.replace("inc-", "")
      : normalizedQuery
    const nowMs = Date.now()
    const rollingThresholdMs = (() => {
      if (dateFilterMode === "last24") return nowMs - 24 * 60 * 60 * 1000
      if (dateFilterMode === "last7") return nowMs - 7 * 24 * 60 * 60 * 1000
      if (dateFilterMode === "last30") return nowMs - 30 * 24 * 60 * 60 * 1000
      if (dateFilterMode === "last90") return nowMs - 90 * 24 * 60 * 60 * 1000
      if (dateFilterMode === "last365") return nowMs - 365 * 24 * 60 * 60 * 1000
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
        (
          (incident.url && incident.url.toLowerCase().includes(normalizedQuery)) ||
          (incident.id && incident.id.toLowerCase().includes(normalizedIncidentId)) ||
          (incident.findingId && String(incident.findingId).toLowerCase().includes(normalizedQuery)) ||
          (incident.title && incident.title.toLowerCase().includes(normalizedQuery))
        )
      const matchesStatus = statusFilter === "all" || incident.status === statusFilter
      const matchesSeverity = severityFilter === "all" || incident.severity === severityFilter
      const matchesType = typeFilter === "all" || incident.type === typeFilter
      const matchesSource = sourceFilter === "all" || incident.source === sourceFilter
      const matchesPlatform =
        platformFilter === "all" || normalizePlatformSource(incident.platformSource) === platformFilter
      const matchesTag = tagFilter === "all" || (incident.tags || []).some((tag) => tag === tagFilter)
      const matchesOrganization =
        selectedOrganizations.length === 0 ||
        selectedOrgIds.includes(incident.organizationId) ||
        selectedOrganizationNames.includes(incident.organizationName)
      const matchesDate =
        dateFilterMode === "custom"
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
        matchesPlatform &&
        matchesTag &&
        matchesOrganization &&
        matchesDate
      )
    })

    return [...filtered].sort((a, b) => new Date(b.added).getTime() - new Date(a.added).getTime())
  }, [
    incidentRows,
    debouncedGlobalSearchQuery,
    statusFilter,
    severityFilter,
    typeFilter,
    sourceFilter,
    platformFilter,
    tagFilter,
    dateFilterMode,
    customStartDate,
    customEndDate,
    organizations,
    selectedOrganizations,
    selectedOrganizationNames,
  ])

  // Pagination calculations (selected-org mode stays client-side; all-org mode uses backend page/limit)
  const totalIncidents = filteredIncidents.length
  const totalPages = Math.ceil(totalIncidents / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedIncidents = useMemo(
    () => filteredIncidents.slice(startIndex, endIndex),
    [filteredIncidents, startIndex, endIndex],
  )

  useEffect(() => {
    if (isAllOrganizationsMode) {
      setSelectedIncidentIds([])
      return
    }

    setCurrentPage(1)
    setPageInput("1")
    setSelectedIncidentIds([])
  }, [filteredIncidents.length, itemsPerPage, isAllOrganizationsMode])

  useEffect(() => {
    if (!isAllOrganizationsMode) {
      return
    }

    setSelectedIncidentIds([])
  }, [currentPage, itemsPerPage, isAllOrganizationsMode])

  useEffect(() => {
    if (!isAllOrganizationsMode) {
      return
    }

    setCurrentPage(1)
    setPageInput("1")
    setSelectedIncidentIds([])
  }, [
    isAllOrganizationsMode,
    debouncedGlobalSearchQuery,
    statusFilter,
    severityFilter,
    typeFilter,
    sourceFilter,
    platformFilter,
    tagFilter,
    dateFilterMode,
    customStartDate,
    customEndDate,
  ])

  useEffect(() => {
    setCurrentPage(1)
    setPageInput("1")
    setSelectedIncidentIds([])
  }, [isAllOrganizationsMode])

  const startItem = totalIncidents === 0 ? 0 : startIndex + 1
  const endItem = totalIncidents === 0 ? 0 : Math.min(startIndex + paginatedIncidents.length, totalIncidents)

  useEffect(() => {
    const maxPages = Math.max(1, totalPages || 1)
    if (currentPage > maxPages) {
      setCurrentPage(maxPages)
    }
  }, [currentPage, totalPages])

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

  const hasActiveFilters = useMemo(
    () =>
      statusFilter !== "all" ||
      severityFilter !== "all" ||
      typeFilter !== "all" ||
      sourceFilter !== "all" ||
      platformFilter !== "all" ||
      tagFilter !== "all" ||
      dateFilterMode !== "last365" ||
      customStartDate.trim().length > 0 ||
      customEndDate.trim().length > 0 ||
      globalSearchQuery.trim().length > 0,
    [
      statusFilter,
      severityFilter,
      typeFilter,
      sourceFilter,
      platformFilter,
      tagFilter,
      dateFilterMode,
      customStartDate,
      customEndDate,
      globalSearchQuery,
    ],
  )

  const resetAllFilters = useCallback(() => {
    setStatusFilter("all")
    setSeverityFilter("all")
    setTypeFilter("all")
    setSourceFilter("all")
    setPlatformFilter("all")
    setTagFilter("all")
    setDateFilterMode("last365")
    setCustomStartDate("")
    setCustomEndDate("")
    setGlobalSearchQuery("")
    setCurrentPage(1)
  }, [])

  const allPageSelected =
    pageIncidentIds.length > 0 &&
    pageIncidentIds.every((id) => selectedIncidentIds.includes(id))
  const somePageSelected = pageIncidentIds.some((id) => selectedIncidentIds.includes(id))
  const headerCheckboxState = allPageSelected ? true : somePageSelected ? "indeterminate" : false

  const selectedBulkIncidents = useMemo(
    () =>
      selectedIncidentIds
        .map((id) => incidentRows.find((incident) => incident.id === id))
        .filter((incident): incident is Incident => Boolean(incident)),
    [selectedIncidentIds, incidentRows],
  )

  const selectedAssignedTags = useMemo(() => {
    const tags = new Set<string>()
    selectedBulkIncidents.forEach((incident) => {
      ;(incident.tags || []).forEach((tag) => {
        const normalizedTag = String(tag || "").trim()
        if (normalizedTag) tags.add(normalizedTag)
      })
    })
    return Array.from(tags).sort((a, b) => a.localeCompare(b))
  }, [selectedBulkIncidents])

  const hasAnySelectedClosed = useMemo(
    () =>
      selectedIncidentIds.some((id) => {
        const inc = incidentRows.find((r) => r.id === id)
        return inc?.status?.toLowerCase() === "closed"
      }),
    [selectedIncidentIds, incidentRows],
  )

  const hasAnySelectedTakedownCompleted = useMemo(
    () =>
      selectedIncidentIds.some((id) => {
        const inc = incidentRows.find((r) => r.id === id)
        return inc?.status?.toLowerCase() === "takedown completed"
      }),
    [selectedIncidentIds, incidentRows],
  )

  const selectedTakedownMonitorEligibleIncidentIds = useMemo(
    () =>
      selectedBulkIncidents
        .filter((incident) => hubIncidentThreatStatusIsTakedownMonitorEligible(incident.status))
        .map((incident) => incident.id),
    [selectedBulkIncidents],
  )

  const hasAnySelectedTakedownMonitorIneligible = useMemo(
    () =>
      selectedBulkIncidents.some(
        (incident) => !hubIncidentThreatStatusIsTakedownMonitorEligible(incident.status),
      ),
    [selectedBulkIncidents],
  )

  const takedownMonitorDisabledReason = useMemo(() => {
    if (selectedIncidentIds.length === 0) return "Select at least one incident."
    if (hasAnySelectedTakedownMonitorIneligible) {
      return "Takedown Monitor only supports Work In Progress and Awaiting Feedback incidents."
    }
    if (selectedTakedownMonitorEligibleIncidentIds.length === 0) {
      return "No selected incidents are eligible for Takedown Monitor."
    }
    return null
  }, [
    hasAnySelectedTakedownMonitorIneligible,
    selectedIncidentIds.length,
    selectedTakedownMonitorEligibleIncidentIds.length,
  ])

  const selectedClosedIncidentIds = useMemo(
    () =>
      selectedIncidentIds.filter((id) => {
        const inc = incidentRows.find((r) => r.id === id)
        return inc?.status?.toLowerCase() === "closed"
      }),
    [selectedIncidentIds, incidentRows],
  )

  const captureScreenshotDisabledReason = useMemo(() => {
    if (isCapturingScreenshot) return "Screenshot capture in progress."
    if (selectedIncidentIds.length === 0) return "Select at least one incident."
    return null
  }, [
    isCapturingScreenshot,
    selectedIncidentIds.length,
  ])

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
    setIsRecommendationsExpanded(false)
    setIsTagsExpanded(false)
  }, [selectedIncident])

  useEffect(() => {
    if (activeBulkAction !== "bulkTag") return
    setBulkTagsToRemove((prev) =>
      prev.filter((tag) => selectedAssignedTags.some((assignedTag) => assignedTag.toLowerCase() === tag.toLowerCase())),
    )
  }, [activeBulkAction, selectedAssignedTags])

  // Escape key closes screenshot zoom modal (same as adversary-claims)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && imagePreviewSrc) {
        setImagePreviewSrc(null)
        setImagePreviewZoom(1)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [imagePreviewSrc])

  useEffect(() => {
    commentsEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [selectedIncident, activeSidePanelTab, isSidePanelOpen])

  const hasAppliedQuery = useRef(false)
  const lastHandledNotificationTarget = useRef("")

  useEffect(() => {
    if (hasAppliedQuery.current) return
    if (!searchParams) return

    const orgIdsParam = searchParams.get("orgIds")
    const fromParam = searchParams.get("from")
    const toParam = searchParams.get("to")
    const statusParam = searchParams.get("status")
    const categoryParam = searchParams.get("category")
    const severityParam = searchParams.get("severity")
    const findingIdParam = searchParams.get("findingId")
    const qParam = searchParams.get("q")

    if (orgIdsParam) {
      const parsed = orgIdsParam
        .split(",")
        .map((id) => Number(id.trim()))
        .filter((id) => Number.isFinite(id))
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
    if (severityParam) {
      setSeverityFilter(severityParam)
    }
    if (categoryParam) {
      setTypeFilter(categoryParam)
    }
    if (qParam) {
      setGlobalSearchQuery(qParam)
    } else if (findingIdParam) {
      setGlobalSearchQuery(findingIdParam)
    }

    hasAppliedQuery.current = true
  }, [incidentRows, searchParams, setSelectedOrganizations])

  useEffect(() => {
    if (!searchParams) return

    const incidentIdParam = searchParams.get("incidentId")
    if (!incidentIdParam) return

    const tabParam = searchParams.get("tab")
    const commentIdParam = searchParams.get("commentId") ?? searchParams.get("noteId")
    const orgIdsParam = searchParams.get("orgIds")
    const normalized = incidentIdParam.toLowerCase().startsWith("inc-")
      ? incidentIdParam.slice(4)
      : incidentIdParam
    const targetTab = tabParam === "comments" || Boolean(commentIdParam) ? "comments" : "details"
    const shouldOpenPanel = targetTab === "comments"
    const targetKey = `${normalized}|${targetTab}|${commentIdParam ?? ""}|${orgIdsParam ?? ""}`

    if (lastHandledNotificationTarget.current === targetKey) return

    if (orgIdsParam) {
      const parsedOrgIds = orgIdsParam
        .split(",")
        .map((id) => Number(id.trim()))
        .filter((id) => Number.isFinite(id))
      if (parsedOrgIds.length > 0) {
        setSelectedOrganizations(parsedOrgIds)
      }
    }

    // Notification deep-links should focus the target incident, not the user's previous filters.
    setStatusFilter("all")
    setSeverityFilter("all")
    setTypeFilter("all")
    setSourceFilter("all")
    setPlatformFilter("all")
    setDateFilterMode("last365")
    setCustomStartDate("")
    setCustomEndDate("")
    setCurrentPage(1)
    setGlobalSearchQuery(incidentIdParam)

    const match = incidentRows.find((incident) => incident.id === normalized)
    if (!match) return

    setActiveIncidentId(match.id)
    setIsSidePanelOpen(shouldOpenPanel)
    setActiveSidePanelTab(targetTab)
    setTargetCommentId(commentIdParam)
    lastHandledNotificationTarget.current = targetKey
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
    if (!canRequestTakedown || isRequestingTakedown) return
    setIsRequestingTakedown(true)
    setTakedownRequestError(null)
    try {
      if (isInternalUser) {
        const billingOrg = await takedownCredits.ensureBillingOrg()
        if (billingOrg == null) {
          setIsRequestingTakedown(false)
          return
        }
        const billingSub = await takedownCredits.ensureBillingSubscription()
        if (billingSub == null && takedownCredits.needsSubscriptionPick) {
          setIsRequestingTakedown(false)
          return
        }
      }
      const takedownBalance = await takedownCredits.getRemainingForPrecheck()
      if (takedownBalance !== null && takedownBalance <= 0) {
        const message = isInternalUser
          ? "No takedown credits remaining for this organization’s subscription. Contact your administrator to request more."
          : "No takedown credits remaining for this subscription. Contact your administrator to request more."
        setTakedownRequestError(message)
        toast({
          title: "No takedown credits",
          description: message,
          variant: "destructive",
        })
        setIsRequestingTakedown(false)
        return
      }

      const response = await apiClient.patch(
        `/organizations/threat/${encodeURIComponent(incidentId)}`,
        { threatStatus: "work in progress" },
        takedownCredits.getCreditRequestInit(),
        true,
      )

      if (response.error) {
        const errMsg = response.error || "Failed to request takedown"
        const isCreditLimit = isCreditLimitError(errMsg)
        const message = isCreditLimit
          ? "No takedown credits remaining for this organization’s subscription. Contact your administrator to request more."
          : isOrgSubscriptionCreditError(errMsg)
            ? formatCreditErrorMessage(errMsg, {
                organizationName: takedownCredits.billingOrgDisplayName,
              })
            : errMsg
        setTakedownRequestError(message)
        if (notifyCreditError(errMsg, { organizationName: takedownCredits.billingOrgDisplayName })) {
          /* toast shown (≥3s) */
        } else {
          showCreditErrorToast(errMsg, { title: "Error" })
        }
        setIsRequestingTakedown(false)
        return
      }

      takedownCredits.applyConsumption(1, takedownBalance)
      void takedownCredits.reloadCredits({ silent: true })

      const incidentLabel = `INC-${incidentId}`
      toast({
        title: "Takedown requested",
        description: `Takedown request submitted for ${incidentLabel}. Status updated to "work in progress".`,
      })

      await refetch()
      await refreshOpenIncidentChangeLogs(incidentId, { delayMs: 500 })
      void takedownCredits.reloadCredits()
      // Wait a bit for React to re-render with the updated data before closing dialog
      await new Promise((resolve) => setTimeout(resolve, 300))
      setTakedownRequestId(null)
    } catch (err: any) {
      console.error("Error requesting takedown:", err)
      const msg = err?.message || "Failed to request takedown"
      const isCreditLimit = isCreditLimitError(msg)
      const message = isCreditLimit
        ? "You have no takedown credits remaining. Contact your administrator to request more."
        : isOrgSubscriptionCreditError(msg)
          ? formatCreditErrorMessage(msg, {
              organizationName: takedownCredits.billingOrgDisplayName,
            })
          : msg
      setTakedownRequestError(message)
      if (
        !notifyCreditError(msg, { organizationName: takedownCredits.billingOrgDisplayName })
      ) {
        showCreditErrorToast(message, { title: isCreditLimit ? "No takedown credits" : "Error" })
      }
    } finally {
      setIsRequestingTakedown(false)
    }
  }

  const handleRequestTakedown = (incidentId: string) => {
    setTakedownRequestError(null)
    setTakedownRequestId(incidentId)
  }

  const markAsClosed = async (incidentId: string) => {
    if (!canChangeIncidentStatus || sidePanelStatusLoading) return
    setSidePanelStatusLoading('close')
    try {
      const response = await apiClient.patch(
        `/organizations/threat/${encodeURIComponent(incidentId)}`,
        { threatStatus: "closed" },
        undefined,
        true,
      )
      if (response.error) {
        toast({ title: "Error", description: response.error || "Failed to mark as closed", variant: "destructive" })
        return
      }
      toast({ title: "Closed", description: "Incident marked as closed." })
      await refetch()
      await refreshOpenIncidentChangeLogs(incidentId, { delayMs: 500 })
      await new Promise((resolve) => setTimeout(resolve, 300))
    } catch (err: any) {
      toast({ title: "Error", description: err?.message || "Failed to mark as closed", variant: "destructive" })
    } finally {
      setSidePanelStatusLoading(null)
    }
  }

  const setToAwaitingFeedback = async (incidentId: string) => {
    if (!canChangeIncidentStatus || sidePanelStatusLoading) return
    setSidePanelStatusLoading('reopen')
    try {
      const response = await apiClient.patch(
        `/organizations/threat/${encodeURIComponent(incidentId)}`,
        { threatStatus: "awaiting feedback" },
        undefined,
        true,
      )
      if (response.error) {
        toast({ title: "Error", description: response.error || "Failed to set status", variant: "destructive" })
        return
      }
      toast({ title: "Updated", description: "Status set to Awaiting Feedback." })
      await refetch()
      await refreshOpenIncidentChangeLogs(incidentId, { delayMs: 500 })
      await new Promise((resolve) => setTimeout(resolve, 300))
    } catch (err: any) {
      toast({ title: "Error", description: err?.message || "Failed to set status", variant: "destructive" })
    } finally {
      setSidePanelStatusLoading(null)
    }
  }

  const handleRemoveScreenshot = async (incidentId: string) => {
    if (!canUploadIncidentScreenshot || removingScreenshot) return
    setRemovingScreenshot(true)
    try {
      const response = await apiClient.patch(
        `/organizations/threat/${encodeURIComponent(incidentId)}`,
        { screenshot: null },
        undefined,
        true,
      )
      if (response.error) {
        toast({ title: "Error", description: response.error || "Failed to remove screenshot", variant: "destructive" })
        return
      }
      toast({ title: "Screenshot removed", description: "Evidence screenshot has been removed." })
      await refetch()
      await new Promise((resolve) => setTimeout(resolve, 300))
    } catch (err: any) {
      toast({ title: "Error", description: err?.message || "Failed to remove screenshot", variant: "destructive" })
    } finally {
      setRemovingScreenshot(false)
    }
  }

  const handleRemoveAttachment = async (incidentId: string) => {
    if (!canUploadIncidentAttachment || removingAttachment) return
    setRemovingAttachment(true)
    try {
      const response = await apiClient.patch(
        `/organizations/threat/${encodeURIComponent(incidentId)}`,
        { attachment: null },
        undefined,
        true,
      )
      if (response.error) {
        toast({ title: "Error", description: response.error || "Failed to remove attachment", variant: "destructive" })
        return
      }
      toast({ title: "Attachment removed", description: "Attachment has been removed." })
      await refetch()
      await new Promise((resolve) => setTimeout(resolve, 300))
    } catch (err: any) {
      toast({ title: "Error", description: err?.message || "Failed to remove attachment", variant: "destructive" })
    } finally {
      setRemovingAttachment(false)
    }
  }

  const openSidePanelUpload = (type: "screenshot" | "attachment") => {
    setSidePanelUploadType(type)
    setSidePanelUploadFile(null)
    setSidePanelUploadUrl("")
    setSidePanelUploadError(null)
  }

  const closeSidePanelUpload = () => {
    if (!sidePanelUploading) {
      setSidePanelUploadType(null)
      setSidePanelUploadFile(null)
      setSidePanelUploadUrl("")
      setSidePanelUploadError(null)
    }
  }

  const handleSidePanelUploadConfirm = async () => {
    if (!sidePanelUploadType || !selectedIncident?.id) return
    const incidentId = selectedIncident.id
    const isScreenshot = sidePanelUploadType === "screenshot"
    if (!sidePanelUploadFile && !sidePanelUploadUrl.trim()) {
      setSidePanelUploadError(isScreenshot ? "Select an image file or paste a screenshot URL." : "Select a file or paste an attachment URL.")
      return
    }
    setSidePanelUploading(true)
    setSidePanelUploadError(null)
    try {
      let url = sidePanelUploadUrl.trim()
      if (sidePanelUploadFile) {
        const formData = new FormData()
        formData.append("files", sidePanelUploadFile)
        const token = getAuthToken()
        if (!token) {
          toast({ title: "Error", description: "Not authenticated.", variant: "destructive" })
          setSidePanelUploading(false)
          return
        }
        const endpoint = isScreenshot ? "/api/upload/screenshot" : "/api/upload/attachment"
        const uploadRes = await fetch(endpoint, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        })
        const uploadData = await uploadRes.json().catch(() => ({}))
        if (!uploadRes.ok || !uploadData?.urls?.length) {
          const msg = uploadData?.error || (isScreenshot ? "Failed to upload screenshot." : "Failed to upload attachment.")
          setSidePanelUploadError(msg)
          setSidePanelUploading(false)
          return
        }
        url = uploadData.urls[0]
      }
      const response = await apiClient.patch(
        `/organizations/threat/${encodeURIComponent(incidentId)}`,
        isScreenshot ? { screenshot: url } : { attachment: url },
        undefined,
        true,
      )
      if (response.error) {
        setSidePanelUploadError(response.error || "Failed to update.")
        setSidePanelUploading(false)
        return
      }
      toast({
        title: isScreenshot ? "Screenshot added" : "Attachment added",
        description: isScreenshot ? "Evidence screenshot has been added." : "Attachment has been added.",
      })
      await refetch()
      await new Promise((resolve) => setTimeout(resolve, 300))
      setSidePanelUploadType(null)
      setSidePanelUploadFile(null)
      setSidePanelUploadUrl("")
    } catch (err: any) {
      setSidePanelUploadError(err?.message || "Something went wrong.")
    } finally {
      setSidePanelUploading(false)
    }
  }

  const generateIncidentReport = async () => {
    if (!selectedIncident?.id || isGeneratingIncidentReport) return
    setIsGeneratingIncidentReport(true)
    try {
      const screenshotUrl = selectedIncident.screenshots?.[0]
        ? selectedIncident.screenshots[0].startsWith("http")
          ? selectedIncident.screenshots[0]
          : `${typeof window !== "undefined" ? window.location.origin : ""}${selectedIncident.screenshots[0].startsWith("/") ? "" : "/"}${selectedIncident.screenshots[0]}`
        : undefined
      const res = await fetchWithAuth("/api/cubex/reports/incident-report", {
        method: "POST",
        body: JSON.stringify({
          organizationName: selectedIncident.organizationName || "Organization",
          incidentUrl: selectedIncident.url || "",
          incidentType: selectedIncident.type || "",
          platformSource: selectedIncident.platformSource || "unknown",
          platformSourceLabel: selectedIncident.platformSourceLabel || undefined,
          incidentStatus: selectedIncident.status || "",
          incidentDate: selectedIncident.added || "",
          severity: selectedIncident.severity || "",
          screenshotUrl,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error((err as { error?: string }).error || "Failed to generate report")
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download =
        res.headers.get("Content-Disposition")?.match(/filename="?([^";]+)"?/)?.[1] ?? "cubex-incident-report.pdf"
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      toast({ title: "Report ready", description: "Incident report PDF has been downloaded." })
    } catch (e) {
      const message = e instanceof Error ? e.message : "Failed to generate incident report"
      toast({ title: "Error", description: message, variant: "destructive" })
    } finally {
      setIsGeneratingIncidentReport(false)
    }
  }

  const fetchNotes = useCallback(async (incidentId: string) => {
    if (!incidentId) return
    setIsLoadingNotes(true)
    try {
      const response = await apiClient.get<any[]>(
        `/notes/incident/${encodeURIComponent(incidentId)}`,
        undefined,
        true,
      )
      if (response.error) {
        setNotes([])
        return
      }
      const list = extractArrayData(response)
      const nextNotes = Array.isArray(list) ? list : []
      setNotes(nextNotes)
      // Keep list CommentCount when notes come back empty; only promote a real count.
      if (nextNotes.length > 0) {
        syncIncidentCommentCount(incidentId, nextNotes.length)
      }
    } catch {
      setNotes([])
    } finally {
      setIsLoadingNotes(false)
    }
  }, [syncIncidentCommentCount])

  const fetchChangeLogs = useCallback(async (incidentId: string, options?: { bustCache?: boolean }) => {
    if (!incidentId) return
    setIsLoadingChangeLogs(true)
    try {
      const cacheBust = options?.bustCache ? `?_=${Date.now()}` : ""
      const response = await apiClient.get<any[]>(
        `/incident-change-log/incident/${encodeURIComponent(incidentId)}${cacheBust}`,
        undefined,
        true,
      )
      if (response.error) {
        setChangeLogs([])
      } else {
        const list = extractArrayData(response)
        setChangeLogs(Array.isArray(list) ? list : [])
      }
    } catch {
      setChangeLogs([])
    } finally {
      setIsLoadingChangeLogs(false)
    }
  }, [])

  const refreshIncidentMttr = useCallback(async (incidentId: string, options?: { bustCache?: boolean }) => {
    if (!incidentId) return
    const cacheBust = options?.bustCache ? `?_=${Date.now()}` : ""
    const response = await apiClient.get<IncidentDetailResponse>(
      `/organizations/threat/${encodeURIComponent(incidentId)}${cacheBust}`,
      undefined,
      true,
    )
    if (response.error) return
    const detail = (response.data ?? {}) as IncidentDetailResponse
    setIncidentMttrById((prev) => ({
      ...prev,
      [incidentId]: formatMttrValue(detail.mttr),
    }))

    const detailRecord = detail as Record<string, unknown>
    const hasCommentCountSignal =
      detailRecord.commentCount != null ||
      detailRecord.comment_count != null ||
      detailRecord.notesCount != null ||
      detailRecord.notes_count != null ||
      detailRecord.noteCount != null ||
      detailRecord.note_count != null ||
      Array.isArray(detailRecord.comments) ||
      Array.isArray(detailRecord.notes)

    if (hasCommentCountSignal) {
      syncIncidentCommentCount(incidentId, resolveThreatCommentCount(detailRecord))
    }
  }, [syncIncidentCommentCount])

  const refreshOpenIncidentChangeLogs = useCallback(
    async (incidentIds: string | string[], options?: { delayMs?: number }) => {
      const ids = Array.isArray(incidentIds) ? incidentIds : [incidentIds]
      if (!isSidePanelOpen || !activeIncidentId || !ids.includes(activeIncidentId)) return

      if (options?.delayMs && options.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, options.delayMs))
      }

      await fetchChangeLogs(activeIncidentId, { bustCache: true })
    },
    [activeIncidentId, fetchChangeLogs, isSidePanelOpen],
  )

  useEffect(() => {
    if (isSidePanelOpen && activeIncidentId) {
      fetchNotes(activeIncidentId)
      fetchChangeLogs(activeIncidentId)
    } else {
      setNotes([])
      setChangeLogs([])
      setEditingNoteId(null)
      setEditNoteText("")
      setHighlightedCommentId(null)
    }
  }, [isSidePanelOpen, activeIncidentId, fetchNotes, fetchChangeLogs])

  useEffect(() => {
    if (!isSidePanelOpen || !activeIncidentId) return

    void refreshIncidentMttr(activeIncidentId, { bustCache: true })
  }, [isSidePanelOpen, activeIncidentId, selectedIncident.modified, refreshIncidentMttr])

  useEffect(() => {
    if (!targetCommentId || activeSidePanelTab !== "comments" || notes.length === 0) return

    const normalizedTarget = String(targetCommentId)
    const targetNote = notes.find((note) => String(note.id) === normalizedTarget)
    if (!targetNote) return

    const targetElement = document.getElementById(`comment-note-${normalizedTarget}`)
    if (!targetElement) return

    targetElement.scrollIntoView({ behavior: "smooth", block: "center" })
    setHighlightedCommentId(normalizedTarget)
    setTargetCommentId(null)

    const timer = window.setTimeout(() => {
      setHighlightedCommentId((current) => (current === normalizedTarget ? null : current))
    }, 2200)

    return () => window.clearTimeout(timer)
  }, [targetCommentId, activeSidePanelTab, notes])

  const handlePostComment = async () => {
    if (!canCommentOnIncidents || !newCommentText.trim() || !activeIncidentId) return
    setIsSendingNote(true)
    try {
      const response = await apiClient.post(
        "/notes",
        { note: newCommentText.trim(), incidentId: activeIncidentId },
        undefined,
        true,
      )
      if (response.error) {
        toast({ title: "Error", description: response.error || "Failed to post update", variant: "destructive" })
        return
      }
      toast({ title: "Update posted", description: "Your update has been posted." })
      setNewCommentText("")
      setCommentFile(null)
      if (response.data) {
        setNotes((prev) => {
          const next = [response.data, ...prev]
          syncIncidentCommentCount(activeIncidentId, next.length)
          return next
        })
      } else {
        await fetchNotes(activeIncidentId)
      }
    } catch (err: any) {
      toast({ title: "Error", description: err?.message || "Failed to post update", variant: "destructive" })
    } finally {
      setIsSendingNote(false)
    }
  }

  const handleStartEditNote = (note: any) => {
    setEditingNoteId(note.id)
    setEditNoteText(note.note ?? "")
  }

  const handleCancelEditNote = () => {
    setEditingNoteId(null)
    setEditNoteText("")
  }

  const handleUpdateNote = async (noteId: number) => {
    if (!canCommentOnIncidents) return
    if (!editNoteText.trim()) {
      toast({ title: "Error", description: "Note cannot be empty", variant: "destructive" })
      return
    }
    const note = notes.find((n) => n.id === noteId)
    if (!note) return
    setIsUpdatingNote(true)
    try {
      const response = await apiClient.patch(
        `/notes/${noteId}`,
        { note: editNoteText.trim(), incidentId: note.incidentId },
        undefined,
        true,
      )
      if (response.error) {
        toast({ title: "Error", description: response.error || "Failed to update note", variant: "destructive" })
        return
      }
      toast({ title: "Success", description: "Note updated." })
      setEditingNoteId(null)
      setEditNoteText("")
      const updated = response.data
      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteId
            ? { ...n, note: editNoteText.trim(), ...(updated && typeof updated === "object" ? updated : {}) }
            : n,
        ),
      )
    } catch (err: any) {
      toast({ title: "Error", description: err?.message || "Failed to update note", variant: "destructive" })
    } finally {
      setIsUpdatingNote(false)
    }
  }

  const handleDeleteNote = async (noteId: number) => {
    if (!canCommentOnIncidents) return
    if (!confirm("Are you sure you want to delete this note? This action cannot be undone.")) return
    setDeletingNoteId(noteId)
    try {
      const response = await apiClient.delete(`/notes/${noteId}`, undefined, true)
      if (response.error) {
        toast({ title: "Error", description: response.error || "Failed to delete note", variant: "destructive" })
        return
      }
      toast({ title: "Success", description: "Note deleted." })
      setNotes((prev) => {
        const deletedNote = prev.find((n) => n.id === noteId)
        const next = prev.filter((n) => n.id !== noteId)
        const incidentId = String(deletedNote?.incidentId ?? activeIncidentId ?? "")
        if (incidentId) {
          syncIncidentCommentCount(incidentId, next.length)
        }
        return next
      })
    } catch (err: any) {
      toast({ title: "Error", description: err?.message || "Failed to delete note", variant: "destructive" })
    } finally {
      setDeletingNoteId(null)
    }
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
        apiClient.patch(
          `/organizations/threat/${encodeURIComponent(incidentId)}`,
          { threatStatus: "awaiting feedback" },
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
          ? `Reopened ${successCount} incident(s).`
          : `Reopened ${successCount} incident(s), ${failCount} failed.`,
      variant: failCount === incidentIds.length ? "destructive" : "default",
    })
  }

  const runIncidentBulkTagOperation = async (
    incidentIds: string[],
    operation: TagBulkOperation,
    tags: string[],
  ) => {
    const normalizedIds = Array.from(
      new Set(incidentIds.map((id) => String(id).trim()).filter((id) => id.length > 0)),
    )

    if (normalizedIds.length === 0) {
      return { ok: false as const, error: "No incident IDs provided." as string }
    }
    if (tags.length === 0) {
      return {
        ok: true as const,
        updated: 0,
        skipped: 0,
        failedRows: [] as BulkTagRowResult[],
      }
    }

    const response = await apiClient.post<BulkTagResponse>(
      "/tags/bulk",
      {
        entityType: "incident",
        entityIds: normalizedIds,
        operation,
        tags,
      },
      undefined,
      true,
    )

    if (response.error) {
      return {
        ok: false as const,
        error: response.error || "Failed to update tags.",
      }
    }

    const payload = (response.data || {}) as Partial<BulkTagResponse>
    const perRowResults = Array.isArray(payload.results) ? payload.results : []
    const normalizedBulkTags = Array.from(new Set(tags.map((tag) => String(tag || "").trim()).filter(Boolean)))

    const fallbackTargets = perRowResults
      .filter((row) => {
        if (row.status !== "skipped" && row.status !== "failed") return false
        const reason = String(row.reason || "").toLowerCase()
        return reason.includes("does not support tags")
      })
      .map((row) => String(row.entityId || "").trim())
      .filter((id) => id.length > 0)

    if (fallbackTargets.length > 0) {
      const fallbackResults = await Promise.allSettled(
        fallbackTargets.map(async (incidentId) => {
          const selectedIncident = incidentRows.find((incident) => incident.id === incidentId)
          let existingTags = (selectedIncident?.tags || [])
            .map((tag) => String(tag || "").trim())
            .filter(Boolean)

          if (!selectedIncident) {
            const incidentResponse = await apiClient.get<{ tags?: string[] }>(
              `/organizations/threat/${encodeURIComponent(incidentId)}`,
              undefined,
              true,
            )
            existingTags = (incidentResponse.data?.tags || [])
              .map((tag) => String(tag || "").trim())
              .filter(Boolean)
          }

          let nextTags: string[] = []
          if (operation === "remove") {
            const removeLookup = new Set(normalizedBulkTags.map((tag) => tag.toLowerCase()))
            nextTags = existingTags.filter((tag) => !removeLookup.has(tag.toLowerCase()))
          } else if (operation === "add") {
            nextTags = Array.from(new Set([...existingTags, ...normalizedBulkTags]))
          } else {
            nextTags = normalizedBulkTags
          }

          const existingLookup = new Set(existingTags.map((tag) => tag.toLowerCase()))
          const nextLookup = new Set(nextTags.map((tag) => tag.toLowerCase()))
          const isChanged =
            existingLookup.size !== nextLookup.size || Array.from(existingLookup).some((tag) => !nextLookup.has(tag))

          if (!isChanged) {
            return {
              incidentId,
              status: "skipped" as const,
              reason: "No changes applied",
            }
          }

          const patchResponse = await apiClient.patch(
            `/organizations/threat/${encodeURIComponent(incidentId)}`,
            { tags: nextTags },
            undefined,
            true,
          )
          if (patchResponse.error) {
            return {
              incidentId,
              status: "failed" as const,
              reason: patchResponse.error || "Failed to update tags via fallback patch.",
            }
          }

          return {
            incidentId,
            status: "updated" as const,
            reason: "Updated via PATCH fallback",
          }
        }),
      )

      fallbackResults.forEach((result, index) => {
        const incidentId = fallbackTargets[index]
        const rowIndex = perRowResults.findIndex((row) => String(row.entityId || "").trim() === incidentId)
        if (rowIndex < 0) return

        if (result.status === "fulfilled") {
          perRowResults[rowIndex] = {
            ...perRowResults[rowIndex],
            status: result.value.status,
            reason: result.value.reason,
          }
        } else {
          perRowResults[rowIndex] = {
            ...perRowResults[rowIndex],
            status: "failed",
            reason: result.reason instanceof Error ? result.reason.message : "Fallback patch failed.",
          }
        }
      })
    }

    const updated =
      perRowResults.length > 0
        ? perRowResults.filter((row) => row.status === "updated").length
        : typeof payload.updated === "number"
          ? payload.updated
          : 0
    const skipped =
      perRowResults.length > 0
        ? perRowResults.filter((row) => row.status === "skipped").length
        : typeof payload.skipped === "number"
          ? payload.skipped
          : 0
    const failedRows = perRowResults.filter((row) => row.status === "failed")
    return {
      ok: true as const,
      updated,
      skipped,
      failedRows,
    }
  }

  const bulkApplyTags = async (incidentIds: string[], tagsToAdd: string[], tagsToRemove: string[]) => {
    if (!canManageIncidentTags) {
      return { ok: false as const, error: "You do not have permission to manage incident tags." }
    }
    const normalizedIds = Array.from(
      new Set(incidentIds.map((id) => String(id).trim()).filter((id) => id.length > 0)),
    )
    if (normalizedIds.length === 0) {
      return { ok: false as const, error: "No incident IDs provided." }
    }

    const addList = Array.from(new Set(tagsToAdd.map((tag) => tag.trim()).filter((tag) => tag.length > 0)))
    const removeList = Array.from(new Set(tagsToRemove.map((tag) => tag.trim()).filter((tag) => tag.length > 0)))

    let totalUpdated = 0
    let totalSkipped = 0
    const allFailedRows: BulkTagRowResult[] = []

    if (removeList.length > 0) {
      const removeResult = await runIncidentBulkTagOperation(normalizedIds, "remove", removeList)
      if (!removeResult.ok) {
        return { ok: false as const, error: removeResult.error || "Failed to remove tags." }
      }
      totalUpdated += removeResult.updated
      totalSkipped += removeResult.skipped
      allFailedRows.push(...removeResult.failedRows)
    }

    if (addList.length > 0) {
      const addResult = await runIncidentBulkTagOperation(normalizedIds, "add", addList)
      if (!addResult.ok) {
        return { ok: false as const, error: addResult.error || "Failed to add tags." }
      }
      totalUpdated += addResult.updated
      totalSkipped += addResult.skipped
      allFailedRows.push(...addResult.failedRows)
    }

    toast({
      title: allFailedRows.length > 0 ? "Partial success" : totalUpdated > 0 ? "Success" : "No changes",
      description:
        allFailedRows.length > 0
          ? `Tags processed: ${totalUpdated} updated, ${totalSkipped} skipped, ${allFailedRows.length} failed.`
          : totalUpdated > 0
            ? "Tags updated successfully."
            : "No tag changes were needed.",
      variant: allFailedRows.length > 0 ? "destructive" : "default",
    })

    if (totalSkipped > 0) {
      toast({
        title: "Info",
        description: `${totalSkipped} incident(s) skipped (no change).`,
      })
    }

    const failedRows = allFailedRows
      .filter((row) => row.status === "failed")
      .map((row) => ({
        ...row,
        entityId: String(row.entityId || "").trim(),
      }))
      .filter((row) => row.entityId.length > 0)

    const failedIncidentIds = new Set(failedRows.map((row) => row.entityId))
    const nextTagsByIncident = Object.fromEntries(
      normalizedIds.flatMap((incidentId) => {
        if (failedIncidentIds.has(incidentId)) {
          return []
        }

        const selectedIncident = incidentRows.find((incident) => incident.id === incidentId)
        if (!selectedIncident) {
          return []
        }

        let nextTags = normalizeTagList(selectedIncident.tags)
        if (removeList.length > 0) {
          const removeLookup = new Set(removeList.map((tag) => tag.toLowerCase()))
          nextTags = nextTags.filter((tag) => !removeLookup.has(tag.toLowerCase()))
        }
        if (addList.length > 0) {
          const existingLookup = new Set(nextTags.map((tag) => tag.toLowerCase()))
          const additions = addList.filter((tag) => !existingLookup.has(tag.toLowerCase()))
          nextTags = [...nextTags, ...additions]
        }

        return [[incidentId, nextTags]]
      }),
    )

    applyLocalTagOverrides(nextTagsByIncident)

    const failedDetails = failedRows
      .slice(0, 5)
      .map((item) => `${item.entityId}: ${item.reason || "Unknown failure"}`)

    return {
      ok: true as const,
      error:
        failedDetails.length > 0
          ? failedRows.length > 5
            ? `${failedDetails.join(" | ")} | ...and ${failedRows.length - 5} more failed.`
            : failedDetails.join(" | ")
          : undefined,
    }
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
    if (!canChangeDetectionSource) return
    const response = await apiClient.post(
      "/organizations/threat/bulk-update",
      { incidentIds, reportedBy: detectionSourceToApiReportedBy(reportedBy) },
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
    if (!canChangeIncidentStatus) return
    const apiStatusRaw = threatStatusToApiFormat(status)
    const apiStatusNorm = apiStatusRaw.trim().toLowerCase()

    if (apiStatusNorm === "closed" && !canChangeIncidentStatus) return

    let takedownBalance: number | null = null
    let pendingTakedownConsumes = 0
    if (apiStatusNorm === "work in progress") {
      pendingTakedownConsumes = incidentIds.filter((id) => {
        const row = incidentRows.find((r) => r.id === id)
        if (!row?.status) return true
        return !hubIncidentThreatStatusIsWorkInProgress(row.status)
      }).length

      if (pendingTakedownConsumes > 0) {
        if (isInternalUser) {
          const billingOrg = await takedownCredits.ensureBillingOrg()
          if (billingOrg == null) return
          const billingSub = await takedownCredits.ensureBillingSubscription()
          if (billingSub == null && takedownCredits.needsSubscriptionPick) return
        }
        takedownBalance = await takedownCredits.getRemainingForPrecheck()
        if (takedownBalance !== null && takedownBalance < pendingTakedownConsumes) {
          toast({
            title: "No takedown credits",
            description:
              "You do not have enough takedown credits for all selected incidents. Contact your administrator to request more.",
            variant: "destructive",
          })
          return
        }
      }
    }

    const response = await apiClient.post<{
      updated?: number
      failed?: number
      errors?: Array<{ incidentId: string; error: string }>
    }>(
      "/organizations/threat/bulk-update",
      { incidentIds, threatStatus: apiStatusRaw },
      takedownCredits.getCreditRequestInit(),
      true,
    )

    const errMsg = response.error || (typeof response.message === "string" ? response.message : "")
    if (errMsg) {
      if (isCreditLimitError(errMsg) || isOrgSubscriptionCreditError(errMsg)) {
        void takedownCredits.reloadCredits()
      }
      if (
        !notifyCreditError(errMsg, { organizationName: takedownCredits.billingOrgDisplayName })
      ) {
        showCreditErrorToast(errMsg, { title: "Error" })
      }
      return
    }

    const payload = response.data ?? {}
    const failed = typeof payload.failed === "number" ? payload.failed : 0
    const updated =
      typeof payload.updated === "number" ? payload.updated : Math.max(0, incidentIds.length - failed)

    if (apiStatusNorm === "work in progress" && pendingTakedownConsumes > 0) {
      if (failed === 0) {
        takedownCredits.applyConsumption(pendingTakedownConsumes, takedownBalance)
      }
      void takedownCredits.reloadCredits({ silent: true })
    }

    toast({
      title: failed === 0 ? "Success" : "Partial success",
      description:
        failed === 0
          ? `Status updated for ${incidentIds.length} incident(s).`
          : `Status updated for ${updated} incident(s), ${failed} failed.`,
      variant: failed === incidentIds.length ? "destructive" : "default",
    })
    await Promise.all(incidentIds.map((incidentId) => refreshIncidentMttr(incidentId, { bustCache: true })))
    await refreshOpenIncidentChangeLogs(incidentIds, { delayMs: 500 })
  }

  const bulkChangeSeverity = async (incidentIds: string[], severity: string) => {
    if (!canChangeIncidentSeverity) return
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

  const bulkRequestTakedown = async (
    incidentIds: string[],
  ): Promise<{ success: boolean; errorMessage?: string }> => {
    if (!canRequestTakedown || isBulkRequestingTakedown) {
      return { success: false }
    }
    setIsBulkRequestingTakedown(true)
    setBulkTakedownError(null)
    try {
      if (isInternalUser) {
        const billingOrg = await takedownCredits.ensureBillingOrg()
        if (billingOrg == null) {
          setIsBulkRequestingTakedown(false)
          return { success: false }
        }
        const billingSub = await takedownCredits.ensureBillingSubscription()
        if (billingSub == null && takedownCredits.needsSubscriptionPick) {
          setIsBulkRequestingTakedown(false)
          return { success: false }
        }
      }
      const takedownBalance = await takedownCredits.getRemainingForPrecheck()
      if (takedownBalance !== null && takedownBalance <= 0) {
        const message = isInternalUser
          ? "No takedown credits remaining for this organization’s subscription. Contact your administrator to request more."
          : "You have no takedown credits remaining. Contact your administrator to request more."
        setBulkTakedownError(message)
        toast({
          title: "No takedown credits",
          description: message,
          variant: "destructive",
        })
        setIsBulkRequestingTakedown(false)
        return { success: false, errorMessage: message }
      }

      const results = await Promise.allSettled(
        incidentIds.map((incidentId) =>
          apiClient.patch(
            `/organizations/threat/${encodeURIComponent(incidentId)}`,
            { threatStatus: "work in progress" },
            takedownCredits.getCreditRequestInit(),
            true,
          ),
        ),
      )

      const successCount = results.filter(
        (r) => r.status === "fulfilled" && !r.value.error,
      ).length
      const failCount = incidentIds.length - successCount
      if (successCount > 0) {
        takedownCredits.applyConsumption(successCount, takedownBalance)
        void takedownCredits.reloadCredits({ silent: true })
      }
      const firstCreditError = results.find(
        (r) =>
          r.status === "fulfilled" &&
          r.value?.error &&
          (isCreditLimitError(r.value.error) || isOrgSubscriptionCreditError(r.value.error)),
      )
      const creditErrMsg =
        firstCreditError?.status === "fulfilled" ? firstCreditError.value.error : undefined
      const anyCreditLimitFailure = creditErrMsg != null && isCreditLimitError(creditErrMsg)

      const description =
        failCount === 0
          ? `Takedown requested for ${successCount} incident(s). Status updated to "work in progress".`
          : anyCreditLimitFailure
            ? `Takedown requested for ${successCount} incident(s), ${failCount} failed. You have no takedown credits remaining—contact your administrator to request more.`
            : creditErrMsg
              ? `Takedown requested for ${successCount} incident(s), ${failCount} failed. ${creditErrMsg}`
              : `Takedown requested for ${successCount} incident(s), ${failCount} failed.`

      if (failCount > 0 && creditErrMsg) {
        notifyCreditError(creditErrMsg, { organizationName: takedownCredits.billingOrgDisplayName })
      }

      toast({
        title: failCount === 0 ? "Success" : failCount === incidentIds.length && anyCreditLimitFailure ? "No takedown credits" : "Partial success",
        description,
        variant: failCount === incidentIds.length ? "destructive" : "default",
      })

      if (failCount === 0) {
        return { success: true }
      }
      setBulkTakedownError(description)
      return { success: false, errorMessage: description }
    } finally {
      setIsBulkRequestingTakedown(false)
    }
  }

  const runTakedownMonitorForIncidents = async (
    incidentIds: string[],
  ): Promise<{ success: boolean; completedCount: number; errorMessage?: string }> => {
    if (!canRunTakedownMonitor || isRunningTakedownMonitor) return { success: false, completedCount: 0 }
    setIsRunningTakedownMonitor(true)
    setTakedownMonitorError(null)

    try {
      const response = await apiClient.post<TakedownMonitorRunResponse>(
        "/threat-hub/takedown-monitor/run",
        {
          incidentIds,
          dryRun: false,
        },
        undefined,
        true,
      )

      if (response.error) {
        const message = response.error || "Failed to run Takedown Monitor."
        setTakedownMonitorError(message)
        toast({ title: "Takedown Monitor failed", description: message, variant: "destructive" })
        return { success: false, completedCount: 0, errorMessage: message }
      }

      const payload = response.data ?? {}
      const checked = typeof payload.checked === "number" ? payload.checked : incidentIds.length
      const completed = typeof payload.completed === "number" ? payload.completed : 0
      const unchanged = typeof payload.unchanged === "number" ? payload.unchanged : Math.max(0, checked - completed)
      const failed = typeof payload.failed === "number" ? payload.failed : 0

      toast({
        title: failed > 0 ? "Takedown Monitor completed with failures" : "Takedown Monitor completed",
        description: `Checked ${checked}, completed ${completed}, unchanged ${unchanged}, failed ${failed}.`,
        variant: failed > 0 ? "destructive" : "default",
      })

      return { success: true, completedCount: completed }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to run Takedown Monitor."
      setTakedownMonitorError(message)
      toast({ title: "Takedown Monitor failed", description: message, variant: "destructive" })
      return { success: false, completedCount: 0, errorMessage: message }
    } finally {
      setIsRunningTakedownMonitor(false)
    }
  }

  const bulkDeleteThreats = async (incidentIds: string[]) => {
    if (!canDeleteIncident) return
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

  const captureIncidentScreenshot = async (incidentId: string) => {
    try {
      const response = await apiClient.post<CaptureScreenshotResponse>(
        `/organizations/threat/${encodeURIComponent(incidentId)}/capture-screenshot`,
        undefined,
        undefined,
        true,
      )

      if (response.error) {
        const statusCode = response.status
        const apiMessage = response.message || response.error
        const description =
          statusCode === 401
            ? "Your session has expired. Please sign in again."
            : statusCode === 403
              ? apiMessage || "Only incidents with Approved status in Threat Hub can be processed."
              : statusCode === 404
                ? apiMessage || "Incident not found."
                : statusCode === 400
                  ? apiMessage || "Screenshot capture prerequisites are missing for this incident."
                  : statusCode === 502 || statusCode === 503
                    ? "Screenshot service unavailable. Please try again later or contact ops."
                    : apiMessage || "Failed to capture screenshot."
        return { ok: false as const, errorMessage: description }
      }
      return { ok: true as const }
    } catch (err: any) {
      return {
        ok: false as const,
        errorMessage: err?.message || "Unable to capture screenshot.",
      }
    }
  }

  const handleCaptureScreenshotAction = async () => {
    if (!canCaptureIncidentScreenshot) return
    if (selectedIncidentIds.length === 0) {
      toast({
        title: "Select incidents",
        description: "Select at least one incident, then run Capture Screenshot.",
        variant: "destructive",
      })
      return
    }
    if (isCapturingScreenshot) return

    setIsCapturingScreenshot(true)
    try {
      let successCount = 0

      for (const incidentId of selectedIncidentIds) {
        const result = await captureIncidentScreenshot(incidentId)
        if (result.ok) {
          successCount += 1
        }
      }

      if (successCount > 0) {
        await refetch()
      }
    } finally {
      setIsCapturingScreenshot(false)
    }
  }

  const handleBulkAction = (action: BulkAction) => {
    setActiveBulkAction(action)
    if (action === "uploadScreenshot" || action === "uploadAttachment") setBulkUploadError(null)
    if (action === "requestTakedown") setBulkTakedownError(null)
    if (action === "takedownMonitor") setTakedownMonitorError(null)
    if (action === "bulkTag") {
      setBulkTagsToRemove([])
      void fetchCubexTagInventory()
    }
  }

  const resetBulkInputs = () => {
    setBulkTags([])
    setBulkTagsToRemove([])
    setBulkAttachmentUrl("")
    setBulkAttachmentFile(null)
    setBulkScreenshotUrl("")
    setBulkScreenshotFile(null)
    setBulkUploadError(null)
    setBulkTakedownError(null)
    setTakedownMonitorError(null)
    setBulkSource("")
    setBulkStatus("")
    setBulkSeverity("")
    setBulkActionFormError(null)
  }

  const handleConfirmBulkAction = async () => {
    if (!activeBulkAction) return
    if (isBulkActionSubmitting) return
    setBulkActionFormError(null)
    if (activeBulkAction === "bulkTag" && bulkTags.length === 0 && bulkTagsToRemove.length === 0) {
      setBulkActionFormError("Select tags to add or remove before confirming.")
      return
    }
    if (activeBulkAction === "uploadAttachment" && !bulkAttachmentFile && !bulkAttachmentUrl.trim()) {
      toast({ title: "Attachment required", description: "Select a file or paste an attachment URL." })
      return
    }
    if (activeBulkAction === "uploadScreenshot" && !bulkScreenshotFile && !bulkScreenshotUrl.trim()) {
      toast({ title: "Screenshot required", description: "Select an image file or paste a screenshot URL." })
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
        if (selectedClosedIncidentIds.length === 0) {
          toast({ title: "No closed incidents", description: "Only closed incidents can be reopened.", variant: "destructive" })
          return
        }
        await bulkReopenIncidents(selectedClosedIncidentIds)
      } else if (activeBulkAction === "bulkTag") {
        const removeLookup = new Set(bulkTagsToRemove.map((tag) => tag.toLowerCase()))
        const tagsToAdd = bulkTags.filter((tag) => !removeLookup.has(tag.toLowerCase()))
        const result = await bulkApplyTags(selectedIncidentIds, tagsToAdd, bulkTagsToRemove)
        if (!result.ok) {
          setBulkActionFormError(result.error || "Failed to update tags. Please try again.")
          toast({ title: "Error", description: result.error, variant: "destructive" })
          return
        }
        if (result.error) {
          toast({
            title: "Row-level failures",
            description: result.error,
            variant: "destructive",
          })
        }
      } else if (activeBulkAction === "uploadAttachment") {
        let attachmentUrl = bulkAttachmentUrl.trim()
        if (bulkAttachmentFile) {
          const formData = new FormData()
          formData.append("files", bulkAttachmentFile)
          const token = getAuthToken()
          if (!token) {
            toast({ title: "Error", description: "Not authenticated.", variant: "destructive" })
            return
          }
          const uploadRes = await fetch("/api/upload/attachment", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: formData,
          })
          const uploadData = await uploadRes.json().catch(() => ({}))
          if (!uploadRes.ok || !uploadData?.urls?.length) {
            const msg = uploadData?.error || "Failed to upload attachment."
            setBulkUploadError(msg)
            toast({ title: "Upload failed", description: msg, variant: "destructive" })
            return
          }
          attachmentUrl = uploadData.urls[0]
        }
        if (!attachmentUrl) {
          toast({ title: "Attachment required", description: "Select a file or paste a URL.", variant: "destructive" })
          return
        }
        await bulkUploadAttachment(selectedIncidentIds, attachmentUrl)
      } else if (activeBulkAction === "uploadScreenshot") {
        let screenshotUrl = bulkScreenshotUrl.trim()
        if (bulkScreenshotFile) {
          const formData = new FormData()
          formData.append("files", bulkScreenshotFile)
          const token = getAuthToken()
          if (!token) {
            toast({ title: "Error", description: "Not authenticated.", variant: "destructive" })
            return
          }
          const uploadRes = await fetch("/api/upload/screenshot", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: formData,
          })
          const uploadData = await uploadRes.json().catch(() => ({}))
          if (!uploadRes.ok || !uploadData?.urls?.length) {
            const msg = uploadData?.error || "Failed to upload screenshot."
            setBulkUploadError(msg)
            toast({ title: "Upload failed", description: msg, variant: "destructive" })
            return
          }
          screenshotUrl = uploadData.urls[0]
        }
        if (!screenshotUrl) {
          toast({ title: "Screenshot required", description: "Select an image file or paste a URL.", variant: "destructive" })
          return
        }
        await bulkUploadScreenshot(selectedIncidentIds, screenshotUrl)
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
    if (isBulkActionSubmitting) return
    setIsBulkActionSubmitting(true)
    try {
      await bulkDeleteThreats(selectedIncidentIds)
      await refetch()
      setSelectedIncidentIds([])
      setActiveBulkAction(null)
      resetBulkInputs()
    } finally {
      setIsBulkActionSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-2xl border border-border/70 bg-gradient-to-br from-primary/[0.08] via-card to-violet-500/[0.07] px-4 py-5 shadow-sm sm:px-5">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-violet-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-4 pt-2 sm:pt-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="text-balance text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  Threats Hub
                </h1>
                <p className="text-sm font-medium text-muted-foreground">
                  {organizationScopedIncidentCount.toLocaleString()} Incidents
                </p>
              </div>
              <div className="max-w-md space-y-3">
                <div className="flex h-1.5 gap-1">
                  {headerSeverityItems.map((segment) => {
                    const isEmphasized = highlightedHeaderSeverity === segment.value
                    const isDimmed = highlightedHeaderSeverity != null && !isEmphasized
                    return (
                      <div
                        key={`severity-segment-${segment.value}`}
                        className={cn(
                          "h-full min-w-[3px] flex-1 rounded-full transition-all duration-200",
                          isEmphasized && "scale-y-[1.4] shadow-sm",
                        )}
                        style={{
                          flexGrow: Math.max(segment.count, 1),
                          backgroundColor: segment.color,
                          opacity: isDimmed ? 0.28 : segment.count > 0 ? 1 : 0.25,
                        }}
                        aria-hidden
                      />
                    )
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground sm:gap-x-6 sm:text-sm">
                  {headerSeverityItems.map((item) => {
                    const isActive = severityFilter === item.value
                    const isHighlighted = highlightedHeaderSeverity === item.value
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setSeverityFilter(isActive ? "all" : item.value)}
                        onMouseEnter={() => setHoveredSeverity(item.value)}
                        onMouseLeave={() => setHoveredSeverity(null)}
                        onFocus={() => setHoveredSeverity(item.value)}
                        onBlur={() => setHoveredSeverity(null)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 transition",
                          isActive || isHighlighted ? "text-foreground" : "hover:text-foreground",
                        )}
                        aria-label={`${item.label}: ${item.count}`}
                      >
                        <span
                          className={cn(
                            "h-2 w-2 shrink-0 rounded-full transition-transform duration-200",
                            isHighlighted && "scale-125",
                          )}
                          style={{ backgroundColor: item.color }}
                          aria-hidden
                        />
                        <span className="font-medium tabular-nums">
                          {item.label} {item.count}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-[16rem]">
              <div
                className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-border/70 bg-background/50 px-3 shadow-sm ring-1 ring-border/40 backdrop-blur-sm"
                aria-live="polite"
              >
                <ShieldX className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                {takedownCredits.creditLoading ? (
                  <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">Takedown credits…</p>
                ) : takedownCredits.needsHeaderOrgPick && takedownCredits.billingOrgNumericId == null ? (
                  <p className="min-w-0 flex-1 line-clamp-2 text-xs leading-snug text-muted-foreground">
                    Select one organization for takedown credits
                  </p>
                ) : takedownCredits.needsSubscriptionPick ? (
                  <p className="min-w-0 flex-1 line-clamp-2 text-sm leading-snug text-muted-foreground">
                    Select a subscription for takedown credits
                  </p>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="whitespace-nowrap text-sm font-medium leading-none text-foreground">Takedown credits</p>
                    </div>
                    <div className="h-7 w-px shrink-0 bg-border/60" aria-hidden />
                    <span
                      className={`shrink-0 pr-0.5 text-xl font-semibold tabular-nums sm:text-2xl ${
                        hubTakedownCreditsRemaining <= 0 && !takedownCredits.creditSummary?.unlimited
                          ? "text-destructive"
                          : "text-violet-400"
                      }`}
                    >
                      {hubTakedownCreditsRemaining}
                    </span>
                  </>
                )}
              </div>
              {enablePreAuthorizationRules && canEditPreAuthRules ? (
                <Button
                  variant="outline"
                  className="h-11 w-full justify-between border-border/70 bg-background/80 px-3 shadow-sm backdrop-blur-sm"
                  onClick={() => {
                    setPreAuthOrgId(effectivePreAuthOrgId)
                    setPreAuthDrawerOpen(true)
                  }}
                >
                  <span className="inline-flex items-center text-sm">
                    <Settings className="mr-2 h-4 w-4" />
                    Pre-Authorization
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </Button>
              ) : null}
            </div>
          </div>
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative min-w-0 w-full flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-primary/80" />
              <Input
                value={globalSearchQuery}
                onChange={(event) => setGlobalSearchQuery(event.target.value)}
                placeholder="Search Incident ID, Finding ID, or URL"
                className="h-10 w-full border-border/70 bg-background/80 pl-11 shadow-sm backdrop-blur-sm focus-visible:ring-1 focus-visible:ring-primary/40"
              />
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {canBulkSearchIncidents && (
                <Button
                  variant="outline"
                  className="h-10 bg-background/80 shadow-sm backdrop-blur-sm"
                  onClick={() => router.push("/cubex/threats-hub/bulk-search")}
                >
                  <Search className="mr-2 h-4 w-4" />
                  Bulk Search
                </Button>
              )}
              {canSubmitThreatManually ? (
                <SubmitThreatDialog organizationOptions={organizationOptions} />
              ) : null}
              {canViewSubmittedThreats ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 bg-background/80 shadow-sm backdrop-blur-sm"
                      onClick={() => router.push("/cubex/threats-hub/submitted-threats")}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">View submitted threats</TooltipContent>
                </Tooltip>
              ) : null}
            </div>
          </div>
        </div>
      </section>

        <div
          className="relative z-10 -mb-px flex w-fit items-stretch overflow-hidden rounded-t-lg border border-b-0 border-border/50 bg-card/80 shadow-sm"
          role="tablist"
          aria-label="Incident workflow views"
        >
          {workflowTabs.map((tab, index) => {
            const isActive = statusFilter === tab.value
            const TabIcon = tab.icon
            const tabAccent = WORKFLOW_TAB_ACCENT[tab.value] ?? WORKFLOW_TAB_ACCENT.all

            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setStatusFilter(tab.value)
                  setCurrentPage(1)
                }}
                className={cn(
                  "relative inline-flex h-11 shrink-0 items-center justify-center gap-2 px-4 text-xs font-medium transition sm:px-5",
                  index > 0 && "border-l border-border/40",
                  isActive
                    ? cn("text-foreground", tabAccent.activeBg)
                    : "text-muted-foreground hover:bg-muted/30 hover:text-foreground",
                )}
              >
                <TabIcon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isActive ? tabAccent.icon : "text-muted-foreground",
                  )}
                />
                <span className="whitespace-nowrap">{tab.label}</span>
                {tab.value === "Awaiting Feedback" && tab.count > 0 ? (
                  <span
                    className={cn(
                      "inline-flex",
                      !isActive && "animate-pulse-scale",
                    )}
                  >
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-[#00A3FF] bg-[#1E3A53] px-1.5 text-[10px] font-semibold leading-none text-[#D7EEFF] tabular-nums">
                      {tab.count > 99 ? "99+" : tab.count.toLocaleString()}
                    </span>
                  </span>
                ) : null}
                <span
                  className={cn(
                    "absolute inset-x-0 bottom-0 h-[3px]",
                    isActive ? tabAccent.line : tabAccent.lineInactive,
                  )}
                  aria-hidden
                />
              </button>
            )
          })}
        </div>

        <Card className="!mt-0 gap-0 overflow-hidden rounded-tl-none py-0 shadow-sm">
          <CardHeader className="flex flex-col gap-3 border-b border-border/50 !pb-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>{incidentListTitle}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {totalIncidents === 0
                  ? "Showing 0 of 0 incidents"
                  : `Showing ${startItem}-${endItem} of ${totalIncidents} incidents`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex h-8 items-center gap-2 text-xs text-muted-foreground">
                <Checkbox checked={headerCheckboxState} onCheckedChange={toggleSelectAllFiltered} />
                <span className="whitespace-nowrap">Select all</span>
                {selectedIncidentIds.length > 0 && (
                  <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                    {selectedIncidentIds.length} selected
                  </Badge>
                )}
              </div>
              <div className="mx-0.5 hidden h-4 w-px shrink-0 bg-border/70 sm:block" aria-hidden />
              <Button
                variant="outline"
                size="sm"
                className="h-8 bg-transparent"
                disabled={selectedIncidentIds.length === 0}
                onClick={async () => {
                  const toExport = incidentRows.filter((inc) => selectedIncidentIds.includes(inc.id))
                  if (toExport.length === 0) return
                  await exportIncidentsToXlsx(
                    toExport.map((inc) => ({
                      id: inc.id,
                      title: inc.title,
                      summary: inc.summary,
                      url: inc.url,
                      platformSource: inc.platformSource,
                      platformSourceLabel: inc.platformSourceLabel,
                      type: inc.type,
                      severity: inc.severity,
                      status: inc.status,
                      source: inc.source,
                      organizationName: inc.organizationName,
                      tags: inc.tags ?? [],
                      added: inc.added,
                      modified: inc.modified,
                      screenshots: inc.screenshots ?? [],
                      attachments: inc.attachments ?? [],
                    })),
                  )
                }}
              >
                <FileDown className="mr-2 h-3.5 w-3.5" />
                Export
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" className="h-8" disabled={selectedIncidentIds.length === 0}>
                    Actions{selectedIncidentIds.length > 0 ? ` (${selectedIncidentIds.length})` : ""}
                    <ChevronDown className="ml-2 h-3.5 w-3.5" />
                  </Button>
                </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canChangeIncidentStatus ? (
                  <>
                    <DropdownMenuItem
                      onSelect={() => handleBulkAction("reopen")}
                      disabled={selectedClosedIncidentIds.length === 0}
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Reopen Incidents
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => handleBulkAction("changeStatus")}>
                      <ShieldAlert className="mr-2 h-4 w-4" />
                      Change Status
                    </DropdownMenuItem>
                  </>
                ) : null}
                {canChangeIncidentSeverity ? (
                  <DropdownMenuItem onSelect={() => handleBulkAction("changeSeverity")}>
                    <ShieldAlert className="mr-2 h-4 w-4" />
                    Change Severity
                  </DropdownMenuItem>
                ) : null}
                {canChangeIncidentStatus || canChangeIncidentSeverity ? (
                  canManageIncidentTags ||
                  canUploadIncidentAttachment ||
                  canUploadIncidentScreenshot ||
                  canCaptureIncidentScreenshot ||
                  canRunTakedownMonitor ||
                  canChangeDetectionSource ? (
                    <DropdownMenuSeparator />
                  ) : null
                ) : null}
                {canManageIncidentTags ? (
                  <DropdownMenuItem onSelect={() => handleBulkAction("bulkTag")}>
                    <Tag className="mr-2 h-4 w-4" />
                    Bulk Tag
                  </DropdownMenuItem>
                ) : null}
                {canUploadIncidentAttachment ? (
                  <DropdownMenuItem onSelect={() => handleBulkAction("uploadAttachment")}>
                    <Upload className="mr-2 h-4 w-4" />
                    Upload Attachment
                  </DropdownMenuItem>
                ) : null}
                {canUploadIncidentScreenshot ? (
                  <DropdownMenuItem onSelect={() => handleBulkAction("uploadScreenshot")}>
                    <Upload className="mr-2 h-4 w-4" />
                    Upload Screenshot
                  </DropdownMenuItem>
                ) : null}
                {canCaptureIncidentScreenshot ? (
                  <DropdownMenuItem
                    onSelect={() => {
                      void handleCaptureScreenshotAction()
                    }}
                    disabled={captureScreenshotDisabledReason !== null}
                    title={captureScreenshotDisabledReason ?? undefined}
                  >
                    {isCapturingScreenshot ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Camera className="mr-2 h-4 w-4" />
                    )}
                    Capture Screenshot
                  </DropdownMenuItem>
                ) : null}
                {canRunTakedownMonitor ? (
                  <>
                    {(canManageIncidentTags ||
                      canUploadIncidentAttachment ||
                      canUploadIncidentScreenshot ||
                      canCaptureIncidentScreenshot) && <DropdownMenuSeparator />}
                    <DropdownMenuItem
                      onSelect={() => handleBulkAction("takedownMonitor")}
                      disabled={takedownMonitorDisabledReason !== null}
                      title={takedownMonitorDisabledReason ?? undefined}
                    >
                      <ShieldCheck className="mr-2 h-4 w-4" />
                      Takedown Monitor
                    </DropdownMenuItem>
                  </>
                ) : null}
                {canChangeDetectionSource ? (
                  <DropdownMenuItem onSelect={() => handleBulkAction("changeSource")}>
                    <ShieldAlert className="mr-2 h-4 w-4" />
                    Change Detection Source
                  </DropdownMenuItem>
                ) : null}
                {(canManageIncidentTags ||
                  canUploadIncidentAttachment ||
                  canUploadIncidentScreenshot ||
                  canCaptureIncidentScreenshot ||
                  canRunTakedownMonitor ||
                  canChangeDetectionSource) &&
                (canRequestTakedown || canDeleteIncident) ? (
                  <DropdownMenuSeparator />
                ) : null}
                {canRequestTakedown ? (
                  <DropdownMenuItem
                    onSelect={() => handleBulkAction("requestTakedown")}
                    disabled={hasAnySelectedClosed || hasAnySelectedTakedownCompleted}
                  >
                    <FileDown className="mr-2 h-4 w-4" />
                    Request Takedown
                  </DropdownMenuItem>
                ) : null}
                {canDeleteIncident && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={() => handleBulkAction("delete")}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete Threat
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
              <div className="mx-0.5 hidden h-4 w-px shrink-0 bg-border/70 sm:block" aria-hidden />
              <div className="flex items-center gap-1">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant={viewMode === "cards" ? "secondary" : "outline"}
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      onClick={() => setViewMode("cards")}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Cards</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant={viewMode === "table" ? "secondary" : "outline"}
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      onClick={() => setViewMode("table")}
                    >
                      <Table2 className="h-3.5 w-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Table</TooltipContent>
                </Tooltip>
              </div>
          </div>
        </CardHeader>
        <div className="border-b border-border/50 px-3 py-2 sm:px-4 sm:py-2.5">
          <div className="flex items-start gap-2 sm:gap-3">
            {mounted && (isAllOrganizationsMode || filterOrganizationScopeDisplay.totalCount > 0) ? (
              <div className="flex h-8 shrink-0 items-center gap-2 sm:h-9">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-[11px]">
                  Organizations
                </span>
                {showAllOrganizationsBuildingIcon ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span
                        className="inline-flex h-8 w-8 shrink-0 cursor-default items-center justify-center rounded-full border border-border/60 bg-muted text-muted-foreground ring-2 ring-card sm:h-9 sm:w-9"
                        tabIndex={0}
                        aria-label="All organizations"
                      >
                        <Building2 className="h-4 w-4" />
                      </span>
                    </TooltipTrigger>
                    <TooltipContent
                      side="top"
                      sideOffset={8}
                      showArrow={false}
                      className={HUB_ORG_FILTER_TOOLTIP_CLASS}
                    >
                      All organizations
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  <OrganizationScopeAvatars
                    organizations={filterOrganizationScopeDisplay.visibleOrganizations}
                    overflowCount={filterOrganizationScopeDisplay.overflowCount}
                    allOrganizations={filterOrganizationScopeDisplay.scopedOrganizations}
                    size="sm"
                    showTooltips
                    tooltipClassName={HUB_ORG_FILTER_TOOLTIP_CLASS}
                  />
                )}
                <div className="hidden h-4 w-px shrink-0 bg-border/60 sm:block" aria-hidden />
              </div>
            ) : null}
            <div className="min-w-0 flex-1">
              <div className="flex h-8 items-center gap-2 sm:h-9 sm:gap-3">
                <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-[11px]">
                  Filters
                </span>
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-2">
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className={HUB_FILTER_TRIGGER_CLASS}>
                      <CircleDot className="text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">
                        {statusFilter === "all" ? "Statuses" : statusFilter}
                      </span>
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
                    <SelectTrigger className={HUB_FILTER_TRIGGER_CLASS}>
                      <AlertTriangle className="text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">
                        {severityFilter === "all" ? "Severities" : severityFilter}
                      </span>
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
                    <SelectTrigger className={HUB_FILTER_TRIGGER_CLASS}>
                      <Layers className="text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">
                        {typeFilter === "all" ? "Types" : formatIncidentType(typeFilter)}
                      </span>
                    </SelectTrigger>
                    <SelectContent>
                      {typeOptions.map((type) => (
                        <SelectItem key={`type-${type}`} value={type}>
                          {type === "all" ? "All Types" : formatIncidentType(type)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <button
                    type="button"
                    onClick={() => setMoreFiltersOpen((open) => !open)}
                    className="inline-flex shrink-0 items-center gap-1 text-[10px] font-medium text-muted-foreground transition hover:text-foreground sm:text-xs"
                  >
                    {moreFiltersOpen ? "Less Advanced" : "More Advanced"}
                    {moreFiltersOpen ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                  </button>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 shrink-0 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground sm:h-9 sm:px-3 sm:text-sm"
                  onClick={resetAllFilters}
                  disabled={!hasActiveFilters}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Reset
                </Button>
              </div>
              {moreFiltersOpen ? (
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-2 sm:pl-[3.75rem]">
                  <SearchableFilterSelect
                    value={tagFilter}
                    onChange={setTagFilter}
                    options={combinedTagOptions}
                    allLabel="All Tags"
                    label="Tags"
                    icon={<Tag className="text-muted-foreground" />}
                    searchPlaceholder="Search tags..."
                    emptyMessage="No tags found."
                    className={HUB_FILTER_TRIGGER_CLASS}
                  />
                  <Select value={platformFilter} onValueChange={setPlatformFilter}>
                    <SelectTrigger className={HUB_FILTER_TRIGGER_CLASS}>
                      <Globe className="text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">
                        {platformFilter === "all"
                          ? "Platform"
                          : (platformLabelBySource[platformFilter] ?? formatPlatformSourceLabel(platformFilter))}
                      </span>
                    </SelectTrigger>
                    <SelectContent>
                      {platformOptions.map((platform) => (
                        <SelectItem key={`platform-${platform}`} value={platform}>
                          {platform === "all"
                            ? "All Platforms"
                            : (platformLabelBySource[platform] ?? formatPlatformSourceLabel(platform))}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={sourceFilter} onValueChange={setSourceFilter}>
                    <SelectTrigger className={HUB_FILTER_TRIGGER_CLASS}>
                      <Rss className="text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">{sourceFilter === "all" ? "Source" : sourceFilter}</span>
                    </SelectTrigger>
                    <SelectContent>
                      {sourceOptions.map((source) => (
                        <SelectItem key={`source-${source}`} value={source}>
                          {source === "all" ? "All Sources" : source}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={dateFilterMode} onValueChange={(value) => setDateFilterMode(value as DateFilterMode)}>
                    <SelectTrigger className={HUB_FILTER_TRIGGER_CLASS}>
                      <Calendar className="text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">{DATE_FILTER_LABELS[dateFilterMode]}</span>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="last24">Last 24 hours</SelectItem>
                      <SelectItem value="last7">Last 7 days</SelectItem>
                      <SelectItem value="last30">Last 30 days</SelectItem>
                      <SelectItem value="last90">Last 90 days</SelectItem>
                      <SelectItem value="last365">Last year</SelectItem>
                      <SelectItem value="custom">Custom range</SelectItem>
                    </SelectContent>
                  </Select>
                  {viewMode === "table" ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" className={cn(HUB_FILTER_TRIGGER_CLASS, "bg-transparent")}>
                          <SlidersHorizontal className="text-muted-foreground" />
                          <span className="min-w-0 flex-1 truncate">Columns</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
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
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
          {dateFilterMode === "custom" ? (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-wide sm:text-[11px]">From</span>
                <Input
                  type="date"
                  value={customStartDate}
                  onChange={(event) => setCustomStartDate(event.target.value)}
                  className="h-8 w-[130px] sm:w-[160px]"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-wide sm:text-[11px]">To</span>
                <Input
                  type="date"
                  value={customEndDate}
                  onChange={(event) => setCustomEndDate(event.target.value)}
                  className="h-8 w-[130px] sm:w-[160px]"
                />
              </div>
            </div>
          ) : null}
        </div>
        <CardContent className="space-y-4 py-4">
          {filteredIncidents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
              {isLoading && incidentRows.length === 0 ? (
                <div className="flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Loading threats...</span>
                </div>
              ) : (
                "No incidents match the current filters. Try clearing or adjusting filters."
              )}
            </div>
          ) : (
            <>
              {viewMode === "cards" ? (
                <div className="space-y-4">
                  {paginatedIncidents.map((incident) => (
                    <ThreatIncidentCard
                      key={incident.id}
                      incident={incident}
                      isActive={isSidePanelOpen && selectedIncident.id === incident.id}
                      isChecked={selectedIncidentIds.includes(incident.id)}
                      showOrgBadge={selectedOrganizations.length !== 1}
                      organization={
                        organizationBrandById.get(incident.organizationId) ?? {
                          name: incident.organizationName,
                          logoUrl: null,
                        }
                      }
                      tagColorByName={tagColorByName}
                      fallbackTagColors={FALLBACK_TAG_COLORS}
                      canRequestTakedown={canRequestTakedown}
                      canCommentOnIncidents={canCommentOnIncidents}
                      onOpen={() => openIncident(incident.id)}
                      onToggleCheck={() => toggleIncidentSelection(incident.id)}
                      onCopyId={() => handleCopyIncidentId(incident.id)}
                      onTagClick={setTagFilter}
                      onRequestTakedown={() => handleRequestTakedown(incident.id)}
                      onAddComment={() => openIncident(incident.id, "comments")}
                      commentCount={getIncidentCommentCount(incident)}
                      onPreviewImage={setImagePreviewSrc}
                    />
                  ))}
                </div>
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
                        {visibleColumns.platform && <TableHead>Platform</TableHead>}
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
                            <div className="flex items-center gap-2">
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
                              {selectedOrganizations.length !== 1 ? (
                                <ThreatHubOrgBadge
                                  organization={
                                    organizationBrandById.get(incident.organizationId) ?? {
                                      name: incident.organizationName,
                                      logoUrl: null,
                                    }
                                  }
                                />
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell className="max-w-[320px] whitespace-normal">
                            <a
                              href={getExternalThreatHref(incident.url)}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(event) => event.stopPropagation()}
                              className="inline-flex min-w-0 max-w-full items-center gap-1 text-sm font-semibold text-primary hover:underline"
                            >
                              <span className="truncate">{incident.url}</span>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            </a>
                            {incident.title && incident.title !== incident.type ? (
                              <p className="mt-1 text-xs text-muted-foreground">{incident.title}</p>
                            ) : null}
                          </TableCell>
                          {visibleColumns.platform && (
                            <TableCell>
                              <PlatformSourceBadge
                                platformSource={incident.platformSource}
                                platformSourceLabel={incident.platformSourceLabel}
                                platformSourceIconUrl={incident.platformSourceIconUrl}
                                showLabel
                              />
                            </TableCell>
                          )}
                          {visibleColumns.type && <TableCell>{formatIncidentType(incident.type)}</TableCell>}
                          {visibleColumns.tags && (
                            <TableCell className="max-w-[260px]">
                              {incident.tags?.length ? (
                                <div className="flex flex-wrap items-center gap-1">
                                  {incident.tags.slice(0, 4).map((tag) => (
                                    <button
                                      key={`${incident.id}-table-tag-${tag}`}
                                      type="button"
                                      onClick={(event) => {
                                        event.stopPropagation()
                                        setTagFilter(tag)
                                      }}
                                      className="inline-flex h-5 cursor-pointer items-center gap-1 rounded-full border border-border/60 bg-muted/20 px-2 text-[10px] font-medium transition hover:border-primary/50 hover:bg-muted/40"
                                      title={`Filter by tag: ${tag}`}
                                    >
                                      <span
                                        className="inline-block h-2 w-2 rounded-full"
                                        style={{ backgroundColor: tagColorByName.get(tag) || FALLBACK_TAG_COLORS[0] }}
                                      />
                                      <span className="truncate max-w-[120px]">{tag}</span>
                                    </button>
                                  ))}
                                  {incident.tags.length > 4 && (
                                    <span className="text-[10px] text-muted-foreground">+{incident.tags.length - 4}</span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>
                          )}
                          {visibleColumns.severity && (
                            <TableCell>
                              <SeverityChip severity={incident.severity} />
                            </TableCell>
                          )}
                          {visibleColumns.status && (
                            <TableCell>
                              <StatusChip status={incident.status} />
                            </TableCell>
                          )}
                          {visibleColumns.created && (
                            <TableCell className="hidden lg:table-cell">
                              {formatLocalDateTime(incident.added)}
                            </TableCell>
                          )}
                          <TableCell className="text-right">
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              {canRequestTakedown ? (
                              <Button
                                size="sm"
                                disabled={
                                  incident.status?.toLowerCase() === "work in progress" ||
                                  incident.status?.toLowerCase() === "closed" ||
                                  incident.status?.toLowerCase() === "takedown completed"
                                }
                                onClick={(event) => {
                                  event.stopPropagation()
                                  handleRequestTakedown(incident.id)
                                }}
                              >
                                {incident.status?.toLowerCase() === "takedown completed"
                                  ? "Takedown Completed"
                                  : incident.status?.toLowerCase() === "work in progress"
                                    ? "Takedown Requested"
                                    : "Request Takedown"}
                              </Button>
                              ) : null}
                              <div className="inline-flex items-center overflow-hidden rounded-md border border-border/60 bg-muted/10">
                                {canCommentOnIncidents && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="relative h-9 w-9 rounded-none"
                                        onClick={(event) => {
                                          event.stopPropagation()
                                          openIncident(incident.id, "comments")
                                        }}
                                      >
                                        <MessageSquare className="h-4 w-4" />
                                        {getIncidentCommentCount(incident) > 0 ? (
                                          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
                                            {getIncidentCommentCount(incident)}
                                          </span>
                                        ) : null}
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent side="top">
                                      {formatCommentActionLabel(getIncidentCommentCount(incident))}
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className={`h-9 w-9 rounded-none${canCommentOnIncidents ? " border-l border-border/60" : ""}`}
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
                <Tabs value={activeSidePanelTab} onValueChange={setActiveSidePanelTab} className="cubex-section-tabs">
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
                    { label: "Incident type", value: formatIncidentType(selectedIncident.type) },
                    {
                      label: "Platform source",
                      value: getPlatformSourceDisplayLabel(
                        selectedIncident.platformSource,
                        selectedIncident.platformSourceLabel,
                      ),
                    },
                    { label: "Detection source", value: selectedIncident.source },
                    { label: "MTTR", value: selectedIncidentMttr },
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
                  <button
                    type="button"
                    className="flex w-full items-center justify-between text-sm font-semibold text-foreground"
                    onClick={() => setIsDescriptionExpanded((prev) => !prev)}
                  >
                    Incident Description
                    {isDescriptionExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  {isDescriptionExpanded && (
                    selectedIncidentTypeMetadata ? (
                      <div className="mt-3 space-y-3 text-sm">
                        <p className="font-medium text-foreground">{selectedIncidentTypeMetadata.title}</p>
                        <p className="text-muted-foreground">{selectedIncidentTypeMetadata.description}</p>
                        <div>
                          <p className="font-medium text-foreground">CubeMatrix Insight</p>
                          <p className="mt-1 text-muted-foreground">{selectedIncidentTypeMetadata.cubeMatrixInsight}</p>
                        </div>
                        <p className="text-muted-foreground">
                          <span className="font-medium text-foreground">Scam Stage: </span>
                          {selectedIncidentTypeMetadata.scamStage}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-muted-foreground">
                        {selectedIncident.summary || "No description available."}
                      </p>
                    )
                  )}
                </div>

                {selectedIncidentRecommendations.length > 0 && (
                  <div className="rounded-xl border border-border bg-muted/20 p-4">
                    <button
                      type="button"
                      className="flex w-full items-center justify-between text-sm font-semibold text-foreground"
                      onClick={() => setIsRecommendationsExpanded((prev) => !prev)}
                    >
                      Recommendations
                      {isRecommendationsExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                    {isRecommendationsExpanded && (
                      <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                        {selectedIncidentRecommendations.map((recommendation, index) => (
                          <li key={`${selectedIncident.id}-recommendation-${index}`} className="flex gap-2">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" aria-hidden />
                            <span>{recommendation}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <div className="rounded-xl border border-border bg-muted/20 p-4">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between text-sm font-semibold text-foreground"
                    onClick={() => setIsTagsExpanded((prev) => !prev)}
                  >
                    Tags
                    {isTagsExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  {isTagsExpanded &&
                    (selectedIncident.tags?.length ? (
                      <div className="mt-3 space-y-3 text-sm">
                        {selectedIncident.tags.map((tag) => {
                          const normalizedTag = (tag || "").trim()
                          if (!normalizedTag) return null
                          const description = tagDescriptionByName.get(normalizedTag.toLowerCase())
                          return (
                            <div key={`${selectedIncident.id}-side-tag-${normalizedTag}`} className="space-y-1">
                              <p className="font-semibold text-foreground">{normalizedTag}</p>
                              <p className="text-muted-foreground">{description || "No description available."}</p>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-muted-foreground">No tags</p>
                    ))}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">Evidence</p>
                    {selectedIncident.screenshots?.some((s) => s && s !== "/placeholder.jpg") &&
                      canUploadIncidentScreenshot && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 shrink-0 p-0 text-red-500 hover:bg-red-500/10 hover:text-red-600"
                            onClick={() => handleRemoveScreenshot(selectedIncident.id)}
                            disabled={removingScreenshot}
                          >
                            {removingScreenshot ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Remove screenshot</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                  {selectedIncident.screenshots?.some((s) => s && s !== "/placeholder.jpg") ? (
                    <>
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
                      {selectedIncident.screenshots.length > 1 && (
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
                      )}
                    </>
                  ) : (
                    <div className="flex h-52 w-full items-center justify-center rounded-xl border border-dashed border-border bg-muted/20">
                      {canUploadIncidentScreenshot ? (
                        <Button
                          type="button"
                          variant="outline"
                          className="gap-2"
                          onClick={() => openSidePanelUpload("screenshot")}
                        >
                          <Upload className="h-4 w-4" />
                          Upload screenshot
                        </Button>
                      ) : (
                        <p className="text-sm text-muted-foreground">No evidence</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-semibold text-foreground">Attachments</p>
                  {selectedIncident.attachments?.length > 0 ? (
                    <div className="space-y-2">
                      {selectedIncident.attachments.map((attachmentUrl: string, index: number) => {
                        const fileName = attachmentUrl.split("/").pop() || `Attachment ${index + 1}`
                        const handleDownload = async () => {
                          try {
                            const token = getAuthToken()
                            if (!token) {
                              window.open(attachmentUrl, "_blank")
                              return
                            }
                            const res = await fetch(
                              `/api/attachment-proxy?url=${encodeURIComponent(attachmentUrl)}`,
                              { headers: { Authorization: `Bearer ${token}` } }
                            )
                            if (!res.ok) throw new Error("Fetch failed")
                            const blob = await res.blob()
                            const url = window.URL.createObjectURL(blob)
                            const a = document.createElement("a")
                            a.href = url
                            a.download = fileName
                            document.body.appendChild(a)
                            a.click()
                            window.URL.revokeObjectURL(url)
                            document.body.removeChild(a)
                          } catch {
                            toast({
                              title: "Download failed",
                              description: "Opening in new tab instead.",
                              variant: "destructive",
                            })
                            window.open(attachmentUrl, "_blank")
                          }
                        }
                        return (
                          <div
                            key={`${selectedIncident.id}-att-${index}`}
                            className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-3 transition hover:bg-muted/50"
                          >
                            <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-foreground" title={fileName}>
                                {fileName}
                              </p>
                              <p className="text-xs text-muted-foreground">Attachment {index + 1}</p>
                            </div>
                            <Button size="sm" variant="default" onClick={handleDownload} className="shrink-0">
                              <Download className="mr-1.5 h-4 w-4" />
                              Download
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="shrink-0"
                              onClick={() => window.open(attachmentUrl, "_blank")}
                            >
                              Open
                            </Button>
                            {canUploadIncidentAttachment && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-8 w-8 shrink-0 p-0 text-red-500 hover:bg-red-500/10 hover:text-red-600"
                                    onClick={() => handleRemoveAttachment(selectedIncident.id)}
                                    disabled={removingAttachment}
                                  >
                                    {removingAttachment ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <Trash2 className="h-4 w-4" />
                                    )}
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Remove attachment</TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="flex min-h-[120px] w-full items-center justify-center rounded-xl border border-dashed border-border bg-muted/20">
                      {canUploadIncidentScreenshot ? (
                        <Button
                          type="button"
                          variant="outline"
                          className="gap-2"
                          onClick={() => openSidePanelUpload("attachment")}
                        >
                          <Upload className="h-4 w-4" />
                          Upload attachment
                        </Button>
                      ) : (
                        <p className="text-sm text-muted-foreground">No attachments</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {canRequestTakedown ? (
                  <Button
                    disabled={
                      selectedIncident.status?.toLowerCase() === "work in progress" ||
                      selectedIncident.status?.toLowerCase() === "closed" ||
                      selectedIncident.status?.toLowerCase() === "takedown completed"
                    }
                    onClick={() => {
                      handleRequestTakedown(selectedIncident.id)
                    }}
                  >
                    {selectedIncident.status?.toLowerCase() === "takedown completed"
                      ? "Takedown Completed"
                      : selectedIncident.status?.toLowerCase() === "work in progress"
                        ? "Takedown Requested"
                        : "Request Takedown"}
                  </Button>
                  ) : null}
                  {selectedIncident.status?.toLowerCase() === "closed" ? (
                    canChangeIncidentStatus && (
                      <Button
                        variant="outline"
                        className="border-emerald-500/60 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 hover:text-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-500/20 dark:hover:text-emerald-200"
                        disabled={!!sidePanelStatusLoading}
                        onClick={() => setToAwaitingFeedback(selectedIncident.id)}
                      >
                        {sidePanelStatusLoading === "reopen" ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Reopen...
                          </>
                        ) : (
                          <>
                            <RefreshCw className="mr-2 h-4 w-4" />
                            Reopen
                          </>
                        )}
                      </Button>
                    )
                  ) : canChangeIncidentStatus ? (
                    <Button
                      variant="outline"
                      className="border-red-500/60 bg-red-500/10 text-red-700 hover:bg-red-500/20 hover:text-red-800 dark:text-red-300 dark:hover:bg-red-500/20 dark:hover:text-red-200"
                      disabled={!!sidePanelStatusLoading}
                      onClick={() => markAsClosed(selectedIncident.id)}
                    >
                      {sidePanelStatusLoading === "close" ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Closing...
                        </>
                      ) : (
                        "Mark As Closed"
                      )}
                    </Button>
                  ) : null}
                  <Button
                    variant="outline"
                    className="bg-transparent"
                    disabled={isGeneratingIncidentReport}
                    onClick={generateIncidentReport}
                  >
                    {isGeneratingIncidentReport ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        AI Report
                      </>
                    )}
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="comments" className="mt-4 space-y-3">
                <div className="max-h-[520px] space-y-4 overflow-y-auto pr-2">
                  {isLoadingNotes ? (
                    <div className="flex items-center justify-center py-6">
                      <Loader2 className="mr-2 h-5 w-5 animate-spin text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Loading comments...</span>
                    </div>
                  ) : notes.length > 0 ? (
                    notes.map((note) => {
                      const fromUser = note.from
                      const fromUserEmail = note.fromUserEmail ?? fromUser?.email ?? ""
                      const fromName =
                        fromUser && (fromUser.firstname || fromUser.lastname)
                          ? `${fromUser.firstname ?? ""} ${fromUser.lastname ?? ""}`.trim()
                          : fromUserEmail
                            ? fromUserEmail.split("@")[0] || fromUserEmail
                            : "—"
                      const isSystem = !fromUser && (note.isSystem || fromName === "—" || String(note.fromUserEmail ?? "").toLowerCase().includes("system"))
                      const displayName = isSystem ? "System" : fromName
                      const isCurrentUser = !!currentUser?.email && fromUserEmail === currentUser.email
                      const apiRole =
                        note.role ??
                        (fromUser as { role?: string; userType?: string } | undefined)?.role ??
                        (fromUser as { role?: string; userType?: string } | undefined)?.userType
                      const emailDomainRole =
                        !apiRole && fromUserEmail
                          ? (fromUserEmail.toLowerCase().endsWith("@cc.com.sa") ? "internal" : "client")
                          : null
                      const rawRole: string =
                        isSystem
                          ? "system"
                          : isCurrentUser && profileUserType
                            ? String(profileUserType)
                            : (apiRole ?? emailDomainRole ?? "user") as string
                      const roleLabelMap: Record<string, string> = {
                        system: "System",
                        internal: "Internal",
                        client: "Client",
                        member: "Member",
                      }
                      const roleOrSubtitle =
                        roleLabelMap[rawRole?.toLowerCase?.() ?? ""] ?? (rawRole ? String(rawRole).charAt(0).toUpperCase() + String(rawRole).slice(1).toLowerCase() : "User")
                      const noteDate = note.createdAt
                        ? (() => {
                            const d = new Date(note.createdAt)
                            const y = d.getFullYear()
                            const m = String(d.getMonth() + 1).padStart(2, "0")
                            const day = String(d.getDate()).padStart(2, "0")
                            const h = String(d.getHours()).padStart(2, "0")
                            const min = String(d.getMinutes()).padStart(2, "0")
                            return `${y}-${m}-${day} ${h}:${min}`
                          })()
                        : ""
                      const bubbleBg = isSystem
                        ? "bg-teal-500/20 border-teal-500/40 dark:bg-teal-500/25 dark:border-teal-500/50"
                        : "bg-primary/20 border-primary/40 dark:bg-primary/30 dark:border-primary/50"
                      const avatarBg = isSystem
                        ? "bg-teal-500 text-white"
                        : "bg-primary text-primary-foreground"
                      return (
                        <div
                          id={`comment-note-${note.id}`}
                          key={note.id}
                          className={`animate-in fade-in-0 slide-in-from-bottom-1 rounded-xl border px-4 py-3 text-sm shadow-sm transition ${bubbleBg} ${highlightedCommentId === String(note.id) ? "ring-2 ring-primary/60" : ""}`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${avatarBg}`}>
                                {displayName[0]?.toUpperCase() ?? "?"}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                  <div>
                                    <p className="text-sm font-semibold text-foreground">{displayName}</p>
                                    <p className="text-[11px] text-muted-foreground">{roleOrSubtitle}</p>
                                  </div>
                                  <span className="text-[11px] text-muted-foreground shrink-0">{noteDate}</span>
                                </div>
                                {editingNoteId === note.id ? (
                                  <div className="mt-3 space-y-2">
                                    <Textarea
                                      value={editNoteText}
                                      onChange={(e) => setEditNoteText(e.target.value)}
                                      rows={3}
                                      className="resize-none text-sm bg-background/50 dark:bg-background/30"
                                    />
                                    <div className="flex items-center gap-2">
                                      <Button
                                        size="sm"
                                        onClick={() => handleUpdateNote(note.id)}
                                        disabled={isUpdatingNote || !editNoteText.trim()}
                                      >
                                        {isUpdatingNote ? (
                                          <>
                                            <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                                            Saving...
                                          </>
                                        ) : (
                                          "Save"
                                        )}
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={handleCancelEditNote}
                                        disabled={isUpdatingNote}
                                      >
                                        Cancel
                                      </Button>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="mt-2 text-sm text-foreground">{note.note}</p>
                                )}
                              </div>
                            </div>
                            {canCommentOnIncidents && isCurrentUser && editingNoteId !== note.id && (
                              <div className="flex shrink-0 items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 w-7 p-0"
                                  onClick={() => handleStartEditNote(note)}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                                  onClick={() => handleDeleteNote(note.id)}
                                  disabled={deletingNoteId === note.id}
                                >
                                  {deletingNoteId === note.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-3.5 w-3.5" />
                                  )}
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })
                  ) : (
                    <div className="rounded-xl border border-dashed border-border bg-muted/20 py-6 text-center text-sm text-muted-foreground">
                      {canCommentOnIncidents
                        ? "No comments yet. Post an update below."
                        : "No comments yet."}
                    </div>
                  )}
                  <div ref={commentsEndRef} />
                </div>

                {canCommentOnIncidents && (
                  <div className="rounded-xl border border-border bg-muted/20 p-3">
                    <Textarea
                      placeholder="Share an update, tag a teammate, or drop evidence..."
                      rows={3}
                      className="border-none bg-transparent p-0 focus-visible:ring-0 placeholder:text-muted-foreground/50"
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                    />
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <input
                          type="file"
                          id="threat-hub-comment-file"
                          className="hidden"
                          accept="image/*,.pdf,.doc,.docx"
                          onChange={(e) => setCommentFile(e.target.files?.[0] ?? null)}
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          className="bg-transparent"
                          onClick={() => document.getElementById("threat-hub-comment-file")?.click()}
                        >
                          <Paperclip className="mr-2 h-4 w-4" />
                          Attach
                        </Button>
                        {commentFile && (
                          <span className="truncate max-w-[180px]" title={commentFile.name}>
                            {commentFile.name}
                          </span>
                        )}
                        <span className="hidden sm:inline">Supports images, PDFs, or notes.</span>
                      </div>
                      <Button
                        size="sm"
                        disabled={isSendingNote || !newCommentText.trim()}
                        onClick={handlePostComment}
                      >
                        {isSendingNote ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Posting...
                          </>
                        ) : (
                          <>
                            <MessageSquare className="mr-2 h-4 w-4" />
                            Post Update
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="timeline" className="mt-4 flex min-h-0 flex-col">
                <div className="flex min-h-0 flex-1 flex-col space-y-4">
                  {isLoadingChangeLogs ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="mr-2 h-5 w-5 animate-spin text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Loading change logs...</span>
                    </div>
                  ) : changeLogs.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-muted/20 py-8 text-center">
                      <Clock className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
                      <h3 className="text-sm font-semibold text-foreground mb-1">No change logs available</h3>
                      <p className="text-xs text-muted-foreground">
                        There are no change logs recorded for this incident yet.
                      </p>
                    </div>
                  ) : (() => {
                    const orderedLogs = [...changeLogs].reverse()
                    const ICON_H = 36
                    const LINE_GAP_PX = 12 // Uniform gap from icon to line (above and below)
                    const END_CAP_PX = 16
                    const lineBase = "absolute left-1/2 w-px -translate-x-1/2 bg-muted-foreground/60"
                    return (
                      <div className="flex min-h-0 flex-1 flex-col">
                        <div style={{ height: END_CAP_PX, minHeight: END_CAP_PX }} aria-hidden />
                        <div className="space-y-0 flex-shrink-0">
                        {orderedLogs.map((log, index) => {
                          const isTakedownMonitorLog =
                            incidentWasResolvedByTakedownMonitor(selectedIncident) && isTakedownMonitorStatusLog(log)
                          const style = isTakedownMonitorLog ? timelineStyles.takedownMonitor : getTimelineStyleForLog(log)
                          const changedBy = log.changedBy
                          const changedByEmail = changedBy?.email ?? ""
                          const changedByName = changedBy
                            ? `${changedBy.firstname ?? ""} ${changedBy.lastname ?? ""}`.trim() ||
                              changedBy.username ||
                              changedBy.email ||
                              "—"
                            : "—"
                          const changedByDisplay =
                            isTakedownMonitorLog
                              ? "Takedown Monitor"
                              : changedByEmail && changedByEmail.toLowerCase().endsWith("@cc.com.sa")
                              ? "CyberCube"
                              : (changedByEmail || changedByName)
                          const changeDate = log.createdAt
                            ? (() => {
                                const d = new Date(log.createdAt)
                                const y = d.getFullYear()
                                const m = String(d.getMonth() + 1).padStart(2, "0")
                                const day = String(d.getDate()).padStart(2, "0")
                                const h = String(d.getHours()).padStart(2, "0")
                                const min = String(d.getMinutes()).padStart(2, "0")
                                return `${y}-${m}-${day} ${h}:${min}`
                              })()
                            : ""
                          const description =
                            log.changeDescription ??
                            (log.fieldName && log.oldValue != null && log.newValue != null
                              ? `${log.fieldName} changed from ${log.oldValue} to ${log.newValue}`
                              : log.fieldName
                                ? `${log.fieldName} changed`
                                : "Update")
                          const isLastItem = index === orderedLogs.length - 1
                          const isConnectorBeforeLast = index === orderedLogs.length - 2
                          const rowLineTop = ICON_H + LINE_GAP_PX
                          const timelineCardClass = isTakedownMonitorLog
                            ? "border-violet-500/40 bg-violet-500/10 hover:bg-violet-500/15"
                            : "border-border bg-muted/10 hover:bg-muted/20"
                          return (
                            <div key={log.id ?? index}>
                              <div className={`relative flex gap-3 ${isLastItem ? "items-start" : "items-stretch"}`}>
                                <div className={`relative shrink-0 ${isLastItem ? "h-9 w-9" : "w-9 min-h-9"}`}>
                                  {!isLastItem && (
                                    <div
                                      className={lineBase}
                                      style={{
                                        top: `${rowLineTop}px`,
                                        bottom: `${LINE_GAP_PX}px`,
                                      }}
                                      aria-hidden
                                    />
                                  )}
                                  <div
                                    className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full ${style.ring}`}
                                  >
                                    {style.icon}
                                  </div>
                                </div>
                                <div className={`min-w-0 flex-1 rounded-xl border p-4 space-y-2 transition ${timelineCardClass} ${!isLastItem ? "mb-4" : ""}`}>
                                  <div className="flex items-center justify-between gap-3">
                                    <span
                                      className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-semibold ${style.badge}`}
                                    >
                                      {style.label}
                                    </span>
                                    <span className="text-xs text-muted-foreground shrink-0">{changeDate}</span>
                                  </div>
                                  <p className="text-sm font-medium text-foreground">{description}</p>
                                  <p className="text-xs text-muted-foreground">
                                    By {changedByDisplay}
                                  </p>
                                </div>
                              </div>
                              {/* Spacer between rows (0 height so gap from line to next icon = LINE_GAP_PX only). No line in connector before last row so line ends cleanly. */}
                              {index < orderedLogs.length - 1 && (
                                <div className="flex h-0 shrink-0">
                                  <div className="relative h-full w-9 shrink-0 flex justify-center">
                                    {!isConnectorBeforeLast && (
                                      <div
                                        className={lineBase}
                                        style={{ top: `${LINE_GAP_PX}px`, bottom: `${LINE_GAP_PX}px` }}
                                        aria-hidden
                                      />
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })}
                        </div>
                        <div className="min-h-0 flex-1" aria-hidden />
                        <div style={{ height: END_CAP_PX, minHeight: END_CAP_PX }} aria-hidden />
                      </div>
                    )
                  })()}
                </div>
              </TabsContent>
                </Tabs>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Image Zoom Modal - same as cubeintel adversary-claims */}
      {imagePreviewSrc && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-8">
          <div
            className="absolute inset-0 bg-black/90"
            onClick={() => {
              setImagePreviewSrc(null)
              setImagePreviewZoom(1)
            }}
            aria-hidden
          />
          <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setImagePreviewZoom((z) => Math.max(0.5, z - 0.25))}
              disabled={imagePreviewZoom <= 0.5}
            >
              -
            </Button>
            <span className="text-white text-sm px-2">{Math.round(imagePreviewZoom * 100)}%</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setImagePreviewZoom((z) => Math.min(3, z + 0.25))}
              disabled={imagePreviewZoom >= 3}
            >
              +
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setImagePreviewSrc(null)
                setImagePreviewZoom(1)
              }}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
          <div className="relative w-full h-full flex items-center justify-center pointer-events-none">
            <div className="relative inline-block max-h-full pointer-events-auto">
              <div
                className="relative max-w-full max-h-full overflow-auto"
              style={{ transform: `scale(${imagePreviewZoom})`, transformOrigin: "center" }}
              onWheel={(e) => {
                e.preventDefault()
                const delta = e.deltaY > 0 ? -0.1 : 0.1
                setImagePreviewZoom((prev) => Math.max(0.5, Math.min(3, prev + delta)))
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imagePreviewSrc}
                alt="Incident screenshot preview"
                className="max-w-none"
                style={{ maxHeight: "90vh" }}
              />
            </div>
          </div>
          </div>
        </div>
      )}

      <AlertDialog
        open={Boolean(takedownRequestId)}
        onOpenChange={(open) => {
          if (isRequestingTakedown) return
          if (!open) {
            setTakedownRequestId(null)
            setTakedownRequestError(null)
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
          {takedownRequestError && (
            <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {takedownRequestError}
            </div>
          )}
          <AlertDialogFooter>
            {takedownRequestError ? (
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault()
                  setTakedownRequestId(null)
                  setTakedownRequestError(null)
                }}
              >
                Close
              </AlertDialogAction>
            ) : (
              <>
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
              </>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={
          Boolean(activeBulkAction) &&
          activeBulkAction !== "delete" &&
          activeBulkAction !== "requestTakedown" &&
          activeBulkAction !== "takedownMonitor"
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

          {(activeBulkAction === "uploadScreenshot" || activeBulkAction === "uploadAttachment") && bulkUploadError && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {bulkUploadError}
            </div>
          )}

          {activeBulkAction === "reopen" && (
            <p className="text-sm text-muted-foreground">Reopen selected incidents?</p>
          )}

          {activeBulkAction === "bulkTag" && (
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Assigned tags</p>
                {selectedAssignedTags.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {selectedAssignedTags.map((tag) => {
                      const markedForRemoval = bulkTagsToRemove.some((value) => value.toLowerCase() === tag.toLowerCase())
                      return (
                        <button
                          key={`bulk-selected-tag-${tag}`}
                          type="button"
                          onClick={() => {
                            setBulkActionFormError(null)
                            setBulkTagsToRemove((prev) =>
                              prev.some((value) => value.toLowerCase() === tag.toLowerCase())
                                ? prev.filter((value) => value.toLowerCase() !== tag.toLowerCase())
                                : [...prev, tag],
                            )
                          }}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition ${
                            markedForRemoval
                              ? "border-rose-500/60 bg-rose-500/15 text-rose-200"
                              : "border-border/70 bg-muted/30 text-foreground hover:bg-muted/50"
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${markedForRemoval ? "opacity-60" : ""}`}
                            style={{ backgroundColor: tagColorByName.get(tag) || FALLBACK_TAG_COLORS[0] }}
                          />
                          <span className={markedForRemoval ? "line-through opacity-90" : ""}>{tag}</span>
                          <X className="h-3 w-3" />
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No tags currently assigned.</p>
                )}
                {bulkTagsToRemove.length > 0 ? (
                  <p className="text-xs text-rose-200">
                    {bulkTagsToRemove.length} tag{bulkTagsToRemove.length === 1 ? "" : "s"} will be removed on confirm.
                  </p>
                ) : null}
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tags</p>
                <StringMultiSelect
                  selectedValues={bulkTags}
                  onChange={(values) => {
                    setBulkActionFormError(null)
                    setBulkTags(values)
                  }}
                  options={inventoryTagOptions}
                  getColor={(value) => tagColorByName.get(value) || FALLBACK_TAG_COLORS[0]}
                  placeholder="Select one or more tags"
                  searchPlaceholder="Search CubeX tags..."
                  emptyMessage="No active CubeX tags found."
                  loading={isLoadingTagInventory}
                  loadingMessage="Loading CubeX tags..."
                />
              </div>
              {!isLoadingTagInventory && inventoryTagOptions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No active CubeX tags in Tag Inventory. Create tags from Settings then try again.
                </p>
              ) : null}
            </div>
          )}

          {activeBulkAction === "uploadAttachment" && (
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Upload file</p>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    id="bulk-attachment-file"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      setBulkAttachmentFile(file ?? null)
                      if (file) setBulkAttachmentUrl("")
                      setBulkUploadError(null)
                    }}
                  />
                  <label htmlFor="bulk-attachment-file">
                    <Button type="button" variant="outline" className="cursor-pointer" asChild>
                      <span>
                        <Upload className="mr-2 h-4 w-4" />
                        Choose file
                      </span>
                    </Button>
                  </label>
                  <span className="text-sm text-muted-foreground">
                    {bulkAttachmentFile ? bulkAttachmentFile.name : "No file selected"}
                  </span>
                  {bulkAttachmentFile && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => { setBulkAttachmentFile(null); setBulkUploadError(null) }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Or paste URL</p>
                <Input
                  value={bulkAttachmentUrl}
                  onChange={(event) => {
                    setBulkAttachmentUrl(event.target.value)
                    if (event.target.value.trim()) setBulkAttachmentFile(null)
                    setBulkUploadError(null)
                  }}
                  placeholder="https://example.com/attachment.pdf"
                  disabled={!!bulkAttachmentFile}
                />
              </div>
            </div>
          )}

          {activeBulkAction === "uploadScreenshot" && (
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Upload image</p>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    id="bulk-screenshot-file"
                    className="hidden"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      setBulkScreenshotFile(file ?? null)
                      if (file) setBulkScreenshotUrl("")
                      setBulkUploadError(null)
                    }}
                  />
                  <label htmlFor="bulk-screenshot-file">
                    <Button type="button" variant="outline" className="cursor-pointer" asChild>
                      <span>
                        <Upload className="mr-2 h-4 w-4" />
                        Choose image
                      </span>
                    </Button>
                  </label>
                  <span className="text-sm text-muted-foreground">
                    {bulkScreenshotFile ? bulkScreenshotFile.name : "No file selected"}
                  </span>
                  {bulkScreenshotFile && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => { setBulkScreenshotFile(null); setBulkUploadError(null) }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Or paste URL</p>
                <Input
                  value={bulkScreenshotUrl}
                  onChange={(event) => {
                    setBulkScreenshotUrl(event.target.value)
                    if (event.target.value.trim()) setBulkScreenshotFile(null)
                    setBulkUploadError(null)
                  }}
                  placeholder="https://example.com/screenshot.png"
                  disabled={!!bulkScreenshotFile}
                />
              </div>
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
                  {BULK_CHANGE_STATUS_OPTIONS
                    .map((status) => (
                      <SelectItem key={`status-${status}`} value={status}>
                        {status}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {bulkStatus && <StatusChip status={bulkStatus} />}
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
                <SeverityChip severity={bulkSeverity} />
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
              ) : isBulkActionSubmitting && activeBulkAction === "reopen" ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Reopening...
                </>
              ) : isBulkActionSubmitting && activeBulkAction === "uploadAttachment" ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : isBulkActionSubmitting && activeBulkAction === "uploadScreenshot" ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                "Confirm"
              )}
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
              {selectedIncidentIds.length === 1 ? "" : "s"}? This will update their status to{" "}
              <span className="font-medium">work in progress</span>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {bulkTakedownError && (
            <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {bulkTakedownError}
            </div>
          )}
          <AlertDialogFooter>
            {bulkTakedownError ? (
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault()
                  setActiveBulkAction(null)
                  resetBulkInputs()
                }}
              >
                Close
              </AlertDialogAction>
            ) : (
              <>
                <AlertDialogCancel disabled={isBulkRequestingTakedown}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={async (e) => {
                    e.preventDefault()
                    const result = await bulkRequestTakedown(selectedIncidentIds)
                    if (result.success) {
                      await refetch()
                      await refreshOpenIncidentChangeLogs(selectedIncidentIds, { delayMs: 500 })
                      void takedownCredits.reloadCredits()
                      await new Promise((resolve) => setTimeout(resolve, 300))
                      setActiveBulkAction(null)
                      resetBulkInputs()
                      setSelectedIncidentIds([])
                    }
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
              </>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={activeBulkAction === "takedownMonitor"}
        onOpenChange={(open) => {
          if (isRunningTakedownMonitor) return
          if (!open) {
            setActiveBulkAction(null)
            resetBulkInputs()
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Takedown Monitor</AlertDialogTitle>
            <AlertDialogDescription>
              Run Takedown Monitor for {selectedTakedownMonitorEligibleIncidentIds.length} selected eligible incident
              {selectedTakedownMonitorEligibleIncidentIds.length === 1 ? "" : "s"}? Matched incidents will be updated to
              <span className="font-medium"> takedown completed</span>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {takedownMonitorError && (
            <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {takedownMonitorError}
            </div>
          )}
          <AlertDialogFooter>
            {takedownMonitorError ? (
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault()
                  setActiveBulkAction(null)
                  resetBulkInputs()
                }}
              >
                Close
              </AlertDialogAction>
            ) : (
              <>
                <AlertDialogCancel disabled={isRunningTakedownMonitor}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={async (e) => {
                    e.preventDefault()

                    if (takedownMonitorDisabledReason) {
                      setTakedownMonitorError(takedownMonitorDisabledReason)
                      return
                    }

                    const result = await runTakedownMonitorForIncidents(selectedTakedownMonitorEligibleIncidentIds)
                    if (result.success) {
                      await refetch()
                      await refreshOpenIncidentChangeLogs(selectedTakedownMonitorEligibleIncidentIds, { delayMs: 500 })
                      await new Promise((resolve) => setTimeout(resolve, 300))
                      setActiveBulkAction(null)
                      resetBulkInputs()
                      setSelectedIncidentIds([])
                    }
                  }}
                  disabled={isRunningTakedownMonitor || takedownMonitorDisabledReason !== null}
                >
                  {isRunningTakedownMonitor ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Running monitor...
                    </>
                  ) : (
                    "Run Monitor"
                  )}
                </AlertDialogAction>
              </>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!sidePanelUploadType} onOpenChange={(open) => !open && closeSidePanelUpload()}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>
              {sidePanelUploadType === "screenshot" ? "Upload screenshot" : "Upload attachment"}
            </DialogTitle>
            <DialogDescription>
              {sidePanelUploadType === "screenshot"
                ? "Choose an image file or paste a screenshot URL to add as evidence."
                : "Choose a file or paste a URL to add as an attachment."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {sidePanelUploadType === "screenshot" ? "Upload image" : "Upload file"}
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  id="side-panel-upload-file"
                  className="hidden"
                  accept={sidePanelUploadType === "screenshot" ? "image/*" : undefined}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    setSidePanelUploadFile(file ?? null)
                    if (file) setSidePanelUploadUrl("")
                    setSidePanelUploadError(null)
                  }}
                />
                <label htmlFor="side-panel-upload-file">
                  <Button type="button" variant="outline" className="cursor-pointer" asChild>
                    <span>
                      <Upload className="mr-2 h-4 w-4" />
                      {sidePanelUploadType === "screenshot" ? "Choose image" : "Choose file"}
                    </span>
                  </Button>
                </label>
                <span className="text-sm text-muted-foreground">
                  {sidePanelUploadFile ? sidePanelUploadFile.name : "No file selected"}
                </span>
                {sidePanelUploadFile && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() => {
                      setSidePanelUploadFile(null)
                      setSidePanelUploadError(null)
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Or paste URL</p>
              <Input
                value={sidePanelUploadUrl}
                onChange={(e) => {
                  setSidePanelUploadUrl(e.target.value)
                  if (e.target.value.trim()) setSidePanelUploadFile(null)
                  setSidePanelUploadError(null)
                }}
                placeholder={
                  sidePanelUploadType === "screenshot"
                    ? "https://example.com/screenshot.png"
                    : "https://example.com/attachment.pdf"
                }
                disabled={!!sidePanelUploadFile}
              />
            </div>
            {sidePanelUploadError && (
              <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                {sidePanelUploadError}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeSidePanelUpload} disabled={sidePanelUploading}>
              Cancel
            </Button>
            <Button onClick={handleSidePanelUploadConfirm} disabled={sidePanelUploading}>
              {sidePanelUploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                "Upload"
              )}
            </Button>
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
              Do you want to delete {selectedIncidentIds.length} selected threat
              {selectedIncidentIds.length === 1 ? "" : "s"}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isBulkActionSubmitting}>Cancel</AlertDialogCancel>
            <Button
              type="button"
              onClick={handleConfirmDelete}
              disabled={isBulkActionSubmitting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isBulkActionSubmitting && activeBulkAction === "delete" ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </Button>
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
                <SearchableOrganizationSelect
                  value={preAuthOrgId}
                  onValueChange={(value) => setPreAuthOrgId(value)}
                  organizations={organizationOptions}
                  placeholder="Select organization"
                  valueBy="id"
                  triggerClassName="h-9 w-full"
                />
              </div>

              <div className="rounded-lg border border-border/70 bg-muted/10 p-3 text-xs text-muted-foreground">
                If an incident type is pre-authorized, approved findings will automatically start as Work In Progress in
                Threat Hub. Otherwise, incidents will start as Awaiting Feedback until manual confirmation.
              </div>

              <div className="space-y-2">
                {isLoadingPreAuthRules && (
                  <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-4 text-sm text-muted-foreground">
                    Loading pre-authorization rules...
                  </div>
                )}
                {!isLoadingPreAuthRules && preAuthRulesError && (
                  <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-4 text-sm text-destructive">
                    {preAuthRulesError}
                  </div>
                )}
                {!isLoadingPreAuthRules && !preAuthRulesError && preAuthIncidentTypes.length === 0 && (
                  <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-4 text-sm text-muted-foreground">
                    No pre-authorization rule types were returned for this organization.
                  </div>
                )}
                {!isLoadingPreAuthRules && !preAuthRulesError && preAuthIncidentTypes.map((type) => {
                  const enabled = preAuthRules[type] ?? false
                  const isSaving = savingPreAuthIncidentType === type
                  return (
                    <div
                      key={type}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/10 px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-semibold text-foreground">{formatIncidentType(type)}</p>
                        <p className="text-xs text-muted-foreground">
                          Starts as: {enabled ? "Work In Progress" : "Awaiting Feedback"}
                        </p>
                      </div>
                      <Switch
                        checked={enabled}
                        onCheckedChange={(value) => {
                          void handlePreAuthRuleChange(type, value)
                        }}
                        disabled={!canEditPreAuthRules || isSaving || isLoadingPreAuthRules}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}
      {takedownCredits.creditBillingOrgDialog}
      {takedownCredits.creditBillingSubscriptionDialog}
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
        <SeverityChip severity={severity} />
        <StatusChip status={status} />
      </div>
      <a
        href={getExternalThreatHref(url)}
        target="_blank"
        rel="noreferrer"
        className="block text-sm text-primary hover:underline break-all"
      >
        {url}
      </a>
    </div>
  )
}
