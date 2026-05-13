"use client"

import type React from "react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Hourglass,
  Info,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
import { useToast } from "@/components/ui/use-toast"
import { SearchableOrganizationSelect } from "@/components/searchable-organization-select"
import { useOrganizations } from "@/hooks/use-organizations"
import { usePermissions } from "@/hooks/use-permissions"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { matchesSelectedOrganization } from "@/lib/cubex-org-ids"
import { cn, getAuthToken } from "@/lib/utils"

const PAGE_SIZE = 10

const PREDEFINED_EVENTS = [
  { eventType: "REPORTED_TO_PLATFORM", label: "Reported to platform" },
  { eventType: "REPORTED_TO_HOSTING_PROVIDER", label: "Reported to hosting provider" },
  { eventType: "FOLLOWED_UP_WITH_PLATFORM", label: "Followed up with platform" },
  { eventType: "PLATFORM_RESPONDED", label: "Platform responded" },
  { eventType: "LOA_REQUIRED_BY_HOST", label: "LOA required by host" },
  { eventType: "TM_REQUIRED_BY_HOST", label: "TM required by host" },
  { eventType: "ESCALATED_TO_LEGAL", label: "Escalated to legal" },
  { eventType: "CONTENT_REMOVED_BY_PLATFORM", label: "Content removed by platform" },
] as const

type SidePanelTab = "details" | "comments" | "timeline"
type MitigationStatus = "Work in Progress" | "Takedown Completed"

type MitigationIncident = {
  id: string
  findingId: string
  title: string
  summary: string
  url: string
  organizationId: string
  organizationName: string
  platformSource: string
  platformLabel: string
  type: string
  severity: string
  status: MitigationStatus
  owner: string
  lastAction: string
  added: string
  modified: string
  ageDays: number | null
  sla: string
  tags: string[]
  screenshots: string[]
  attachments: string[]
}

type TimelineEntry = {
  id: string
  eventType: string
  title: string
  notes: string
  createdAt: string
  actorType: "System" | "Analyst"
  actorName: string
  attachmentUrl?: string
  attachmentName?: string
  attachmentMimeType?: string
}

type SupportingDoc = {
  id: string
  orgId: string
  documentType: "LOA" | "TRADEMARK_CERTIFICATE" | string
  fileName: string
  fileUrl: string
  mimeType: string
  sizeBytes?: number
  expiresAt?: string
  updatedAt?: string
  uploadedBy?: string
}

type ChartPoint = {
  label: string
  value: number
  secondaryValue?: number
}

type MitigationMetrics = {
  mttrDays: number
  takedownRate: number
  activeWipCount: number
  completedCount: number
  mttrByPlatform: ChartPoint[]
  mttrTrend: ChartPoint[]
  successRateByPlatform: ChartPoint[]
  clientStatusVolume: ChartPoint[]
}

const emptyMetrics: MitigationMetrics = {
  mttrDays: 0,
  takedownRate: 0,
  activeWipCount: 0,
  completedCount: 0,
  mttrByPlatform: [],
  mttrTrend: [],
  successRateByPlatform: [],
  clientStatusVolume: [],
}

function valueFromKeys<T>(source: any, keys: string[], fallback: T): T {
  for (const key of keys) {
    const value = source?.[key]
    if (value !== undefined && value !== null && value !== "") {
      return value as T
    }
  }
  return fallback
}

function valueFromPath(source: any, path: string): unknown {
  return path.split(".").reduce<unknown>((current, key) => {
    if (!current || typeof current !== "object") return undefined
    return (current as Record<string, unknown>)[key]
  }, source)
}

function displayNameFromValue(value: unknown): string | null {
  if (typeof value === "string" || typeof value === "number") {
    const normalized = String(value).trim()
    return normalized || null
  }

  if (!value || typeof value !== "object") return null
  const record = value as Record<string, unknown>
  const firstLast = [
    record.firstname ?? record.firstName ?? record.first_name,
    record.lastname ?? record.lastName ?? record.last_name,
  ]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean)
    .join(" ")

  const candidate =
    firstLast ||
    String(
      record.name ??
        record.displayName ??
        record.display_name ??
        record.username ??
        record.email ??
        record.brandName ??
        record.brand_name ??
        record.organizationName ??
        record.organization_name ??
        "",
    ).trim()

  return candidate || null
}

function stringFromPaths(source: any, paths: string[], fallback = ""): string {
  for (const path of paths) {
    const display = displayNameFromValue(valueFromPath(source, path))
    if (display) return display
  }
  return fallback
}

function getOrganizationIdentity(raw: any, organizationNameById?: Map<string, string>) {
  const organizationId = stringFromPaths(raw, [
    "organizationId",
    "organization_id",
    "org_id",
    "orgId",
    "clientId",
    "organization.id",
    "organization.org_id",
    "organization.organization_id",
    "organization.orgId",
    "client.id",
    "client.org_id",
    "client.organization_id",
  ])
  const organizationName =
    stringFromPaths(raw, [
      "organizationName",
      "organization_name",
      "orgName",
      "org_name",
      "clientName",
      "client_name",
      "brandName",
      "brand_name",
      "organization.name",
      "organization.brandName",
      "organization.brand_name",
      "organization.organizationName",
      "organization.organization_name",
      "client.name",
      "client.brandName",
      "client.brand_name",
      "client.organizationName",
      "client.organization_name",
    ]) ||
    (organizationId ? organizationNameById?.get(organizationId) : undefined) ||
    "Unknown organization"

  return { organizationId, organizationName }
}

function numberFromKeys(source: any, keys: string[], fallback = 0): number {
  const value = valueFromKeys<unknown>(source, keys, fallback)
  const numberValue = typeof value === "string" ? Number(value.replace("%", "")) : Number(value)
  return Number.isFinite(numberValue) ? numberValue : fallback
}

function normalizePercentage(value: number): number {
  if (!Number.isFinite(value)) return 0
  return value > 0 && value <= 1 ? value * 100 : value
}

function normalizeStatus(value: unknown): MitigationStatus {
  const normalized = String(value || "").toLowerCase().trim()
  if (normalized.includes("completed") || normalized.includes("complete") || normalized.includes("resolved")) {
    return "Takedown Completed"
  }
  return "Work in Progress"
}

function toApiStatus(status: MitigationStatus) {
  return status === "Takedown Completed" ? "takedown completed" : "work in progress"
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function formatDate(value: string | null | undefined) {
  if (!value) return "-"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" })
}

function formatBytes(bytes: number | undefined) {
  if (!bytes || !Number.isFinite(bytes)) return "-"
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function getAgeDays(raw: any, added: string): number | null {
  const explicitAge = numberFromKeys(raw, ["ageDays", "age_days", "age"], Number.NaN)
  if (Number.isFinite(explicitAge)) return explicitAge
  if (!added) return null
  const date = new Date(added)
  if (Number.isNaN(date.getTime())) return null
  return Math.max(0, Math.ceil((Date.now() - date.getTime()) / (24 * 60 * 60 * 1000)))
}

function normalizeArrayResponse(payload: any, keys: string[] = []): any[] {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.items)) return payload.items
  if (Array.isArray(payload?.results)) return payload.results
  for (const key of keys) {
    if (Array.isArray(payload?.[key])) return payload[key]
    if (Array.isArray(payload?.data?.[key])) return payload.data[key]
  }
  return []
}

function normalizeIncident(raw: any, organizationNameById?: Map<string, string>): MitigationIncident {
  const id = String(valueFromKeys(raw, ["id", "incidentId", "incident_id", "_id"], ""))
  const added = String(valueFromKeys(raw, ["added", "createdAt", "created_at", "reportedAt", "detectedAt"], ""))
  const modified = String(valueFromKeys(raw, ["modified", "updatedAt", "updated_at", "lastActionAt"], added))
  const platformSource = String(valueFromKeys(raw, ["platformSource", "platform_source", "platform", "provider"], "unknown"))
  const { organizationId, organizationName } = getOrganizationIdentity(raw, organizationNameById)
  const tags = Array.isArray(raw?.tags)
    ? raw.tags.map((tag: unknown) => String(tag)).filter(Boolean)
    : []
  const screenshots = Array.isArray(raw?.screenshots)
    ? raw.screenshots
    : raw?.screenshot
      ? [raw.screenshot]
      : []
  const attachments = Array.isArray(raw?.attachments)
    ? raw.attachments
    : raw?.attachment
      ? [raw.attachment]
      : []

  return {
    id,
    findingId: String(valueFromKeys(raw, ["findingId", "finding_id", "incidentNumber", "caseNumber"], id)),
    title: String(valueFromKeys(raw, ["title", "name", "threatTitle", "type"], "Untitled incident")),
    summary: String(valueFromKeys(raw, ["summary", "description", "details"], "No description available.")),
    url: String(valueFromKeys(raw, ["url", "domain", "adUrl", "sourceUrl", "pasteUrl"], "")),
    organizationId,
    organizationName,
    platformSource,
    platformLabel: String(valueFromKeys(raw, ["platformSourceLabel", "platform_source_label", "platformLabel"], platformSource)),
    type: String(valueFromKeys(raw, ["type", "incidentType", "findingType"], "Unknown")),
    severity: String(valueFromKeys(raw, ["severity", "risk"], "Medium")),
    status: normalizeStatus(valueFromKeys(raw, ["threatStatus", "threat_status", "status", "mitigationStatus", "mitigation_status"], "work in progress")),
    owner: stringFromPaths(
      raw,
      [
        "owner",
        "assignee",
        "assignedTo",
        "assigned_to",
        "assignedUser",
        "assigned_user",
        "analyst",
        "analystName",
        "analyst_name",
        "handler",
        "handledBy",
        "handled_by",
      ],
      "Unassigned",
    ),
    lastAction: stringFromPaths(raw, ["lastAction", "last_action", "latestTimelineEvent", "latestTimelineEvent.title", "latestTimelineEvent.label"], ""),
    added,
    modified,
    ageDays: getAgeDays(raw, added),
    sla: String(valueFromKeys(raw, ["sla", "slaStatus", "sla_status"], "")),
    tags,
    screenshots: screenshots.map(String).filter(Boolean),
    attachments: attachments.map(String).filter(Boolean),
  }
}

function normalizeTimelineEntry(raw: any): TimelineEntry {
  const eventType = String(valueFromKeys(raw, ["eventType", "event_type", "type"], "CUSTOM"))
  const title =
    String(valueFromKeys(raw, ["customTitle", "custom_title", "title", "label", "eventLabel"], "")) ||
    PREDEFINED_EVENTS.find((event) => event.eventType === eventType)?.label ||
    eventType.replaceAll("_", " ").toLowerCase()
  const actorTypeValue = String(valueFromKeys(raw, ["actorType", "actor_type", "source", "tag"], "")).toLowerCase()
  const actorName = String(
    valueFromKeys(raw, ["actorName", "actor_name", "createdByName", "userName", "analystName"], ""),
  )
  const isSystem =
    actorTypeValue.includes("system") ||
    (!actorName && String(valueFromKeys(raw, ["createdBy", "userId", "user_id"], "")).length === 0)

  return {
    id: String(valueFromKeys(raw, ["id", "_id"], `${eventType}-${Math.random()}`)),
    eventType,
    title,
    notes: String(valueFromKeys(raw, ["notes", "note", "description", "message"], "")),
    createdAt: String(valueFromKeys(raw, ["createdAt", "created_at", "timestamp", "time"], "")),
    actorType: isSystem ? "System" : "Analyst",
    actorName: isSystem ? "System" : actorName || "Analyst",
    attachmentUrl: valueFromKeys(raw, ["attachmentUrl", "attachment_url", "fileUrl", "url"], undefined),
    attachmentName: valueFromKeys(raw, ["attachmentName", "attachment_name", "fileName"], undefined),
    attachmentMimeType: valueFromKeys(raw, ["attachmentMimeType", "attachment_mime_type", "mimeType"], undefined),
  }
}

function normalizeChartPoints(
  raw: any,
  keys: string[],
  labelKeys: string[],
  valueKeys: string[],
  secondaryKeys: string[] = [],
): ChartPoint[] {
  return normalizeArrayResponse(raw, keys)
    .map((item: any) => ({
      label: String(valueFromKeys(item, labelKeys, "")),
      value: numberFromKeys(item, valueKeys, 0),
      secondaryValue: numberFromKeys(item, secondaryKeys, 0),
    }))
    .filter((point: ChartPoint) => point.label)
}

function objectSources(...sources: any[]): any[] {
  return sources.filter((source) => source && typeof source === "object" && !Array.isArray(source))
}

function numberFromSources(sources: any[], keys: string[], fallback = 0): number {
  for (const source of sources) {
    const value = numberFromKeys(source, keys, Number.NaN)
    if (Number.isFinite(value)) return value
  }
  return fallback
}

function chartPointsFromSources(
  sources: any[],
  keys: string[],
  labelKeys: string[],
  valueKeys: string[],
  secondaryKeys: string[] = [],
): ChartPoint[] {
  for (const source of sources) {
    const points = normalizeChartPoints(source, keys, labelKeys, valueKeys, secondaryKeys)
    if (points.length > 0) return points
  }
  return []
}

function normalizeMetrics(payload: any): MitigationMetrics {
  const source = payload?.data && !Array.isArray(payload.data) ? payload.data : payload
  const metricSources = objectSources(
    source,
    source?.metrics,
    source?.cards,
    source?.summary,
    source?.dashboard,
    source?.dashboard?.cards,
    source?.data,
    source?.data?.metrics,
    source?.data?.cards,
  )
  const chartSources = objectSources(
    source,
    source?.charts,
    source?.chartData,
    source?.dashboard?.charts,
    source?.dashboard?.chartData,
    source?.metrics?.charts,
    source?.data,
    source?.data?.charts,
    source?.data?.chartData,
    source?.data?.metrics?.charts,
  )

  return {
    mttrDays: numberFromSources(metricSources, ["meanTimeToResolution", "mttr", "mttrDays", "mean_time_to_resolution"], 0),
    takedownRate: normalizePercentage(numberFromSources(metricSources, ["takedownRate", "takedown_rate", "successRate"], 0)),
    activeWipCount: numberFromSources(metricSources, ["activeWipCount", "activeWIP", "wipCount", "active_wip_count"], 0),
    completedCount: numberFromSources(metricSources, ["completedTakedownCount", "completedCount", "completed", "completed_count"], 0),
    mttrByPlatform: chartPointsFromSources(
      chartSources,
      ["mttrByPlatform", "mttr_by_platform", "meanTimeToResolutionByPlatform"],
      ["platform", "platformSource", "label", "name"],
      ["mttr", "mttrDays", "value", "days"],
    ),
    mttrTrend: chartPointsFromSources(
      chartSources,
      ["mttrTrend", "mttr_trend", "meanTimeToResolutionTrend"],
      ["month", "date", "label", "period"],
      ["mttr", "mttrDays", "value", "days"],
    ),
    successRateByPlatform: chartPointsFromSources(
      chartSources,
      ["takedownSuccessRateByPlatform", "successRateByPlatform", "success_rate_by_platform", "takedown_success_rate_by_platform"],
      ["platform", "platformSource", "label", "name"],
      ["rate", "successRate", "value", "percentage"],
    ).map((point) => ({ ...point, value: normalizePercentage(point.value) })),
    clientStatusVolume: chartPointsFromSources(
      chartSources,
      ["clientStatusVolume", "client_status_volume", "wipVsCompletedByClient", "client_status_volume"],
      ["client", "clientName", "organizationName", "label", "name"],
      ["wip", "workInProgress", "activeWip", "active"],
      ["completed", "takedownCompleted", "completedCount"],
    ),
  }
}

function mergeMetricsWithIncidentFallback(metrics: MitigationMetrics, incidents: MitigationIncident[]): MitigationMetrics {
  if (incidents.length === 0) return metrics

  const completedIncidents = incidents.filter((incident) => incident.status === "Takedown Completed")
  const wipIncidents = incidents.filter((incident) => incident.status === "Work in Progress")
  const completedCount = completedIncidents.length
  const totalActioned = incidents.length
  const fallbackMttr =
    completedIncidents.length > 0
      ? completedIncidents.reduce((sum, incident) => sum + (incident.ageDays ?? 0), 0) / completedIncidents.length
      : 0

  const byPlatform = new Map<string, { completed: number; total: number; days: number }>()
  incidents.forEach((incident) => {
    const label = incident.platformLabel || incident.platformSource || "Unknown"
    const current = byPlatform.get(label) || { completed: 0, total: 0, days: 0 }
    current.total += 1
    if (incident.status === "Takedown Completed") {
      current.completed += 1
      current.days += incident.ageDays ?? 0
    }
    byPlatform.set(label, current)
  })

  const byClient = new Map<string, { wip: number; completed: number }>()
  incidents.forEach((incident) => {
    const label = incident.organizationName || "Unknown organization"
    const current = byClient.get(label) || { wip: 0, completed: 0 }
    if (incident.status === "Takedown Completed") {
      current.completed += 1
    } else {
      current.wip += 1
    }
    byClient.set(label, current)
  })

  const byMonth = new Map<string, { totalDays: number; count: number }>()
  completedIncidents.forEach((incident) => {
    const date = new Date(incident.modified || incident.added)
    if (Number.isNaN(date.getTime())) return
    const label = date.toLocaleDateString(undefined, { month: "short" })
    const current = byMonth.get(label) || { totalDays: 0, count: 0 }
    current.totalDays += incident.ageDays ?? 0
    current.count += 1
    byMonth.set(label, current)
  })

  const fallbackMttrByPlatform = Array.from(byPlatform.entries())
    .filter(([, value]) => value.completed > 0)
    .map(([label, value]) => ({ label, value: value.days / value.completed }))

  const fallbackSuccessByPlatform = Array.from(byPlatform.entries()).map(([label, value]) => ({
    label,
    value: value.total > 0 ? (value.completed / value.total) * 100 : 0,
  }))

  const fallbackClientVolume = Array.from(byClient.entries()).map(([label, value]) => ({
    label,
    value: value.wip,
    secondaryValue: value.completed,
  }))

  const fallbackTrend = Array.from(byMonth.entries()).map(([label, value]) => ({
    label,
    value: value.count > 0 ? value.totalDays / value.count : 0,
  }))

  return {
    mttrDays: metrics.mttrDays || fallbackMttr,
    takedownRate: metrics.takedownRate || (totalActioned > 0 ? (completedCount / totalActioned) * 100 : 0),
    activeWipCount: metrics.activeWipCount || wipIncidents.length,
    completedCount: metrics.completedCount || completedCount,
    mttrByPlatform: metrics.mttrByPlatform.length > 0 ? metrics.mttrByPlatform : fallbackMttrByPlatform,
    mttrTrend: metrics.mttrTrend.length > 0 ? metrics.mttrTrend : fallbackTrend,
    successRateByPlatform: metrics.successRateByPlatform.length > 0 ? metrics.successRateByPlatform : fallbackSuccessByPlatform,
    clientStatusVolume: metrics.clientStatusVolume.length > 0 ? metrics.clientStatusVolume : fallbackClientVolume,
  }
}

function StatusBadge({ status }: { status: MitigationStatus }) {
  const completed = status === "Takedown Completed"
  return (
    <Badge
      variant="outline"
      className={cn(
        completed
          ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          : "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300",
      )}
    >
      {status}
    </Badge>
  )
}

function CubeLoader({ label }: { label?: string }) {
  return (
    <div className="flex min-h-32 flex-col items-center justify-center gap-3 text-muted-foreground">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      {label && <span className="text-xs">{label}</span>}
    </div>
  )
}

function MetricCard({
  title,
  value,
  helper,
  icon,
  isLoading = false,
}: {
  title: string
  value: string
  helper: string
  icon: React.ReactNode
  isLoading?: boolean
}) {
  return (
    <Card className="group relative overflow-hidden rounded-2xl border-border bg-card shadow-sm transition hover:border-primary/25">
      <div className="absolute inset-x-0 top-0 h-1 bg-primary" aria-hidden />
      {isLoading ? (
        <CubeLoader />
      ) : (
        <>
          <CardHeader className="flex flex-row items-start justify-between space-y-0 px-4 pt-3 pb-0">
            <div className="space-y-0.5">
              <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</CardTitle>
              <div className="text-3xl font-semibold tracking-tight text-foreground">{value}</div>
            </div>
            <div className="rounded-xl border border-primary/20 bg-primary/10 p-1.5 text-primary shadow-[0_0_24px_rgba(124,58,237,0.14)] transition group-hover:bg-primary/15">{icon}</div>
          </CardHeader>
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">{helper}</p>
          </CardContent>
        </>
      )}
    </Card>
  )
}

function ChartCard({
  title,
  description,
  isLoading,
  children,
}: {
  title: string
  description: string
  isLoading: boolean
  children: React.ReactNode
}) {
  return (
    <Card className="overflow-hidden rounded-2xl border-border bg-card shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-base text-foreground">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? <CubeLoader /> : children}
      </CardContent>
    </Card>
  )
}

function HorizontalBars({ points, suffix = "" }: { points: ChartPoint[]; suffix?: string }) {
  const max = Math.max(1, ...points.map((point) => point.value))
  if (points.length === 0) return <EmptyChart />
  return (
    <div className="space-y-3">
      {points.slice(0, 6).map((point) => (
        <div key={point.label} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="truncate text-muted-foreground">{point.label}</span>
            <span className="font-medium">{point.value.toFixed(point.value % 1 ? 1 : 0)}{suffix}</span>
          </div>
          <div className="h-2 rounded-full bg-muted">
            <div
              className="h-2 rounded-full bg-primary"
              style={{ width: `${Math.min(100, (point.value / max) * 100)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

function TrendChart({ points }: { points: ChartPoint[] }) {
  if (points.length === 0) return <EmptyChart />
  const width = 360
  const height = 184
  const margin = { top: 10, right: 12, bottom: 30, left: 30 }
  const chartWidth = width - margin.left - margin.right
  const chartHeight = height - margin.top - margin.bottom
  const maxTick = Math.max(8, Math.ceil(Math.max(...points.map((point) => point.value)) / 2) * 2)
  const yTicks = [maxTick, maxTick * 0.75, maxTick * 0.5, maxTick * 0.25, 0]
  const coords = points.map((point, index) => {
    const x = margin.left + (points.length === 1 ? chartWidth / 2 : (index / (points.length - 1)) * chartWidth)
    const y = margin.top + chartHeight - (point.value / maxTick) * chartHeight
    return { x, y, point }
  })
  const path = coords
    .map((coord, index) => {
      if (index === 0) return `M ${coord.x.toFixed(1)} ${coord.y.toFixed(1)}`
      const previous = coords[index - 1]
      const dx = coord.x - previous.x
      return `C ${(previous.x + dx * 0.45).toFixed(1)} ${previous.y.toFixed(1)} ${(coord.x - dx * 0.45).toFixed(1)} ${coord.y.toFixed(1)} ${coord.x.toFixed(1)} ${coord.y.toFixed(1)}`
    })
    .join(" ")
  const areaPath = `${path} L ${coords[coords.length - 1].x.toFixed(1)} ${(margin.top + chartHeight).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(margin.top + chartHeight).toFixed(1)} Z`

  return (
    <div className="mt-2 text-primary">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full overflow-visible">
        <defs>
          <linearGradient id="mttrTrendFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.14" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {yTicks.map((tick) => {
          const y = margin.top + chartHeight - (tick / maxTick) * chartHeight
          return (
            <g key={tick}>
              <line x1={margin.left} x2={width - margin.right} y1={y} y2={y} stroke="rgba(148, 163, 184, 0.14)" />
              <text x={8} y={y + 4} className="fill-muted-foreground" opacity="0.75" fontSize="12">
                {Math.round(tick)}
              </text>
            </g>
          )
        })}
        <path d={areaPath} fill="url(#mttrTrendFill)" />
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeOpacity="0.78"
          strokeWidth="2.5"
        />
        {coords.map(({ x, y, point }) => (
          <g key={point.label}>
            <circle cx={x} cy={y} r="3.5" fill="hsl(var(--background))" stroke="currentColor" strokeOpacity="0.85" strokeWidth="2" />
          </g>
        ))}
        {coords.map(({ x, point }) => (
          <text key={`${point.label}-label`} x={x} y={height - 7} textAnchor="middle" className="fill-muted-foreground" opacity="0.75" fontSize="12">
            {point.label}
          </text>
        ))}
      </svg>
    </div>
  )
}

function MttrTrendCard({
  points,
  currentValue,
  isLoading,
}: {
  points: ChartPoint[]
  currentValue: number
  isLoading: boolean
}) {
  const firstValue = points[0]?.value ?? 0
  const lastValue = points[points.length - 1]?.value ?? currentValue
  const delta = firstValue > 0 ? ((lastValue - firstValue) / firstValue) * 100 : null
  const isImproved = delta != null && delta <= 0

  return (
    <Card className="overflow-hidden rounded-2xl border-primary/25 bg-card shadow-sm">
      <CardHeader className="pb-0">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base text-foreground">MTTR Trend (6 Months)</CardTitle>
            <Info className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="font-semibold text-foreground">{currentValue.toFixed(1)} days</span>
            {delta != null && (
              <span className={cn("font-semibold", isImproved ? "text-emerald-400" : "text-rose-400")}>
                {isImproved ? "↓" : "↑"} {Math.abs(delta).toFixed(0)}%
              </span>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? <CubeLoader /> : <TrendChart points={points} />}
      </CardContent>
    </Card>
  )
}

function StackedBars({ points }: { points: ChartPoint[] }) {
  if (points.length === 0) return <EmptyChart />
  const max = Math.max(1, ...points.map((point) => point.value + (point.secondaryValue || 0)))
  return (
    <div className="space-y-3">
      {points.slice(0, 6).map((point) => {
        const completed = point.secondaryValue || 0
        const total = point.value + completed
        return (
          <div key={point.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="truncate text-muted-foreground">{point.label}</span>
              <span className="font-medium">{total}</span>
            </div>
            <div className="flex h-2 overflow-hidden rounded-full bg-muted">
              <div className="bg-primary/35" style={{ width: `${Math.min(100, (point.value / max) * 100)}%` }} />
              <div className="bg-primary" style={{ width: `${Math.min(100, (completed / max) * 100)}%` }} />
            </div>
          </div>
        )
      })}
      <div className="flex gap-4 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary/35" /> WIP</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" /> Completed</span>
      </div>
    </div>
  )
}

function EmptyChart() {
  return (
    <div className="flex h-32 items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 text-sm text-muted-foreground">
      No chart data for this filter.
    </div>
  )
}

export default function MitigationHubPage() {
  const { toast } = useToast()
  const { organizations } = useOrganizations()
  const { selectedOrganizations, hasHydratedSelectedOrganizations } = useThreatHubUI()
  const { isInternal } = usePermissions()
  const [platformFilter, setPlatformFilter] = useState("all")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [queueStatusFilter, setQueueStatusFilter] = useState<"all" | MitigationStatus>("all")
  const [page, setPage] = useState(1)
  const [metrics, setMetrics] = useState<MitigationMetrics>(emptyMetrics)
  const [incidents, setIncidents] = useState<MitigationIncident[]>([])
  const [totalItems, setTotalItems] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<SidePanelTab>("details")
  const [timeline, setTimeline] = useState<TimelineEntry[]>([])
  const [isTimelineLoading, setIsTimelineLoading] = useState(false)
  const [notes, setNotes] = useState<any[]>([])
  const [isNotesLoading, setIsNotesLoading] = useState(false)
  const [newComment, setNewComment] = useState("")
  const [isPostingComment, setIsPostingComment] = useState(false)
  const [draftEvent, setDraftEvent] = useState<{ eventType: string; label: string } | null>(null)
  const [eventNotes, setEventNotes] = useState("")
  const [customTitle, setCustomTitle] = useState("")
  const [customNotes, setCustomNotes] = useState("")
  const [isLoggingEvent, setIsLoggingEvent] = useState(false)
  const [proofNotes, setProofNotes] = useState("")
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [isSubmittingProof, setIsSubmittingProof] = useState(false)
  const [proofPromptIncidentId, setProofPromptIncidentId] = useState<string | null>(null)
  const [isVaultOpen, setIsVaultOpen] = useState(false)
  const [vaultOrgId, setVaultOrgId] = useState("")
  const [supportingDocs, setSupportingDocs] = useState<SupportingDoc[]>([])
  const [isDocsLoading, setIsDocsLoading] = useState(false)
  const [docType, setDocType] = useState<"LOA" | "TRADEMARK_CERTIFICATE">("LOA")
  const [docFile, setDocFile] = useState<File | null>(null)
  const [docExpiresAt, setDocExpiresAt] = useState("")
  const [isSavingDoc, setIsSavingDoc] = useState(false)
  const latestDashboardRequestIdRef = useRef(0)

  const organizationOptions = useMemo(
    () => organizations.map((org) => ({ id: org.id, name: org.name })),
    [organizations],
  )

  const organizationNameById = useMemo(() => {
    const map = new Map<string, string>()
    organizations.forEach((org) => {
      if (org.id) map.set(String(org.id), org.name)
      if (org.numericId !== undefined) map.set(String(org.numericId), org.name)
    })
    return map
  }, [organizations])

  const activeOrganizations = useMemo(() => {
    if (selectedOrganizations.length === 0) return []
    return organizations.filter((org) => matchesSelectedOrganization(org, selectedOrganizations))
  }, [organizations, selectedOrganizations])

  const activeOrganizationIds = useMemo(
    () => activeOrganizations.map((organization) => organization.id).filter(Boolean),
    [activeOrganizations],
  )

  const activeOrganizationScopeKey = useMemo(
    () => activeOrganizationIds.length > 0 ? activeOrganizationIds.slice().sort().join(",") : "all",
    [activeOrganizationIds],
  )

  const activeOrganizationLabel = useMemo(
    () => {
      if (selectedOrganizations.length === 0) return "All organizations"
      const names = activeOrganizations.map((organization) => organization.name).filter(Boolean)
      if (names.length === 0) return "Selected organizations"
      if (names.length === 1) return names[0]
      return `${names.length} organizations selected`
    },
    [activeOrganizations, selectedOrganizations.length],
  )

  useEffect(() => {
    setPage(1)
    setMetrics(emptyMetrics)
    setIncidents([])
    setTotalItems(0)
    setError(null)
    setSelectedIncidentId(null)
  }, [activeOrganizationScopeKey])

  useEffect(() => {
    setPage(1)
  }, [endDate, platformFilter, queueStatusFilter, startDate])

  const selectedIncident = useMemo(
    () => incidents.find((incident) => incident.id === selectedIncidentId) || null,
    [incidents, selectedIncidentId],
  )

  const platformOptions = useMemo(() => {
    const values = new Map<string, string>()
    incidents.forEach((incident) => {
      if (incident.platformSource) values.set(incident.platformSource, incident.platformLabel || incident.platformSource)
    })
    metrics.mttrByPlatform.forEach((point) => values.set(point.label, point.label))
    metrics.successRateByPlatform.forEach((point) => values.set(point.label, point.label))
    return Array.from(values.entries()).map(([value, label]) => ({ value, label }))
  }, [incidents, metrics.mttrByPlatform, metrics.successRateByPlatform])

  const filteredIncidents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return incidents.filter((incident) => {
      const matchesStatus = queueStatusFilter === "all" || incident.status === queueStatusFilter
      const matchesSearch =
        !query ||
        [
          incident.findingId,
          incident.title,
          incident.url,
          incident.organizationName,
          incident.platformLabel,
          incident.owner,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query)
      return matchesStatus && matchesSearch
    })
  }, [incidents, queueStatusFilter, searchQuery])

  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE))

  const buildQuery = useCallback(
    (includePagination: boolean) => {
      const params = new URLSearchParams()
      if (includePagination) {
        params.set("page", String(page))
        params.set("limit", String(PAGE_SIZE))
      }
      if (activeOrganizationIds.length > 0) params.set("org_id", activeOrganizationIds.join(","))
      if (queueStatusFilter !== "all") params.set("threatStatus", toApiStatus(queueStatusFilter))
      if (platformFilter !== "all") params.set("platformSource", platformFilter)
      if (startDate) params.set("createdAtStart", startDate)
      if (endDate) params.set("createdAtEnd", endDate)
      return params.toString()
    },
    [activeOrganizationIds, endDate, page, platformFilter, queueStatusFilter, startDate],
  )

  const fetchDashboard = useCallback(async () => {
    if (!hasHydratedSelectedOrganizations) return
    const requestId = latestDashboardRequestIdRef.current + 1
    latestDashboardRequestIdRef.current = requestId
    setIsLoading(true)
    setError(null)
    try {
      const incidentQuery = buildQuery(true)
      const metricsQuery = buildQuery(false)
      const incidentSeparator = incidentQuery ? "&" : ""
      const metricsSeparator = metricsQuery ? "&" : ""
      const cacheBust = `_=${Date.now()}`
      const [incidentsResponse, metricsResponse] = await Promise.all([
        apiClient.get<any>(`/organizations/mitigation-hub/incidents?${incidentQuery}${incidentSeparator}${cacheBust}`, undefined, true),
        apiClient.get<any>(`/organizations/mitigation-hub/metrics?${metricsQuery}${metricsSeparator}${cacheBust}`, undefined, true),
      ])

      if (requestId !== latestDashboardRequestIdRef.current) return
      if (incidentsResponse.error) throw new Error(incidentsResponse.error)
      if (metricsResponse.error) throw new Error(metricsResponse.error)

      const incidentPayload = incidentsResponse.data
      const rawIncidents = normalizeArrayResponse(incidentPayload, ["incidents"])
      const normalizedIncidents = rawIncidents
        .map((incident) => normalizeIncident(incident, organizationNameById))
        .filter((incident) => incident.id)
      setIncidents(normalizedIncidents)
      setTotalItems(
        numberFromKeys(incidentPayload, ["total", "totalItems", "count"], normalizedIncidents.length),
      )
      setMetrics(mergeMetricsWithIncidentFallback(normalizeMetrics(metricsResponse.data), normalizedIncidents))
    } catch (err) {
      if (requestId !== latestDashboardRequestIdRef.current) return
      const message = err instanceof Error ? err.message : "Failed to load Mitigation Hub."
      setError(message)
      setIncidents([])
      setMetrics(emptyMetrics)
    } finally {
      if (requestId === latestDashboardRequestIdRef.current) {
        setIsLoading(false)
      }
    }
  }, [buildQuery, hasHydratedSelectedOrganizations, organizationNameById])

  useEffect(() => {
    fetchDashboard()
  }, [fetchDashboard])

  const fetchTimeline = useCallback(async (incidentId: string) => {
    setIsTimelineLoading(true)
    try {
      const response = await apiClient.get<any>(
        `/organizations/mitigation-hub/${encodeURIComponent(incidentId)}/timeline`,
        undefined,
        true,
      )
      if (response.error) {
        setTimeline([])
        return
      }
      const list = normalizeArrayResponse(response.data, ["timeline", "entries"])
      setTimeline(list.map(normalizeTimelineEntry))
    } finally {
      setIsTimelineLoading(false)
    }
  }, [])

  const fetchNotes = useCallback(async (incidentId: string) => {
    setIsNotesLoading(true)
    try {
      const response = await apiClient.get<any[]>(
        `/notes/incident/${encodeURIComponent(incidentId)}`,
        undefined,
        true,
      )
      if (response.error) {
        setNotes([])
      } else {
        setNotes(extractArrayData(response))
      }
    } finally {
      setIsNotesLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!selectedIncidentId) {
      setTimeline([])
      setNotes([])
      return
    }
    fetchTimeline(selectedIncidentId)
    fetchNotes(selectedIncidentId)
  }, [fetchNotes, fetchTimeline, selectedIncidentId])

  const openIncident = (incident: MitigationIncident, tab: SidePanelTab = "details") => {
    setSelectedIncidentId(incident.id)
    setActiveTab(tab)
  }

  const updateIncidentStatus = async (incident: MitigationIncident, status: MitigationStatus) => {
    if (!isInternal) return
    const previousStatus = incident.status
    setIncidents((current) =>
      current.map((item) => (item.id === incident.id ? { ...item, status } : item)),
    )
    try {
      const response = await apiClient.patch(
        `/organizations/threat/${encodeURIComponent(incident.id)}`,
        { threatStatus: toApiStatus(status) },
        undefined,
        true,
      )
      if (response.error) throw new Error(response.error)
      toast({ title: "Status updated", description: `Incident moved to ${status}.` })
      if (status === "Takedown Completed") {
        setProofPromptIncidentId(incident.id)
        setActiveTab("timeline")
      }
      await Promise.all([fetchDashboard(), fetchTimeline(incident.id)])
    } catch (err) {
      setIncidents((current) =>
        current.map((item) => (item.id === incident.id ? { ...item, status: previousStatus } : item)),
      )
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Could not update status.",
        variant: "destructive",
      })
    }
  }

  const postComment = async () => {
    if (!selectedIncidentId || !newComment.trim()) return
    setIsPostingComment(true)
    try {
      const response = await apiClient.post(
        "/notes",
        { note: newComment.trim(), incidentId: selectedIncidentId },
        undefined,
        true,
      )
      if (response.error) throw new Error(response.error)
      setNewComment("")
      await fetchNotes(selectedIncidentId)
      toast({ title: "Comment added", description: "The incident comments were updated." })
    } catch (err) {
      toast({
        title: "Comment failed",
        description: err instanceof Error ? err.message : "Could not post comment.",
        variant: "destructive",
      })
    } finally {
      setIsPostingComment(false)
    }
  }

  const logTimelineEvent = async (body: Record<string, unknown>) => {
    if (!selectedIncidentId || !isInternal) return
    setIsLoggingEvent(true)
    try {
      const response = await apiClient.post(
        `/organizations/mitigation-hub/${encodeURIComponent(selectedIncidentId)}/timeline`,
        body,
        undefined,
        true,
      )
      if (response.error) throw new Error(response.error)
      setDraftEvent(null)
      setEventNotes("")
      setCustomTitle("")
      setCustomNotes("")
      await fetchTimeline(selectedIncidentId)
      toast({ title: "Timeline updated", description: "The mitigation event was logged." })
    } catch (err) {
      toast({
        title: "Timeline update failed",
        description: err instanceof Error ? err.message : "Could not log event.",
        variant: "destructive",
      })
    } finally {
      setIsLoggingEvent(false)
    }
  }

  const uploadFile = async (file: File, forceAttachment = false) => {
    const token = getAuthToken()
    if (!token) throw new Error("Not authenticated.")
    const formData = new FormData()
    formData.append("files", file)
    const endpoint = !forceAttachment && file.type.startsWith("image/")
      ? "/api/upload/screenshot"
      : "/api/upload/attachment"
    const uploadResponse = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    })
    const uploadData = await uploadResponse.json().catch(() => ({}))
    if (!uploadResponse.ok || !uploadData?.urls?.length) {
      throw new Error(uploadData?.error || "File upload failed.")
    }
    return String(uploadData.urls[0])
  }

  const captureProof = async () => {
    if (!selectedIncidentId || !isInternal) return
    setIsSubmittingProof(true)
    try {
      const response = await apiClient.post(
        `/organizations/mitigation-hub/${encodeURIComponent(selectedIncidentId)}/proof/capture`,
        proofNotes.trim() ? { notes: proofNotes.trim() } : {},
        undefined,
        true,
      )
      if (response.error) throw new Error(response.error)
      setProofNotes("")
      setProofPromptIncidentId(null)
      await fetchTimeline(selectedIncidentId)
      toast({ title: "Proof captured", description: "Screenshot proof was added to the timeline." })
    } catch (err) {
      toast({
        title: "Proof capture failed",
        description: err instanceof Error ? err.message : "Could not capture proof.",
        variant: "destructive",
      })
    } finally {
      setIsSubmittingProof(false)
    }
  }

  const uploadProof = async () => {
    if (!selectedIncidentId || !proofFile || !isInternal) return
    setIsSubmittingProof(true)
    try {
      const attachmentUrl = await uploadFile(proofFile)
      const response = await apiClient.post(
        `/organizations/mitigation-hub/${encodeURIComponent(selectedIncidentId)}/proof`,
        {
          eventType: "PROOF_UPLOADED",
          notes: proofNotes.trim(),
          attachmentUrl,
          attachmentName: proofFile.name,
          attachmentMimeType: proofFile.type || "application/octet-stream",
        },
        undefined,
        true,
      )
      if (response.error) throw new Error(response.error)
      setProofFile(null)
      setProofNotes("")
      setProofPromptIncidentId(null)
      await fetchTimeline(selectedIncidentId)
      toast({ title: "Proof uploaded", description: "Proof attachment was added to the timeline." })
    } catch (err) {
      toast({
        title: "Proof upload failed",
        description: err instanceof Error ? err.message : "Could not upload proof.",
        variant: "destructive",
      })
    } finally {
      setIsSubmittingProof(false)
    }
  }

  const fetchSupportingDocs = useCallback(async (orgId: string) => {
    if (!orgId) {
      setSupportingDocs([])
      return
    }
    setIsDocsLoading(true)
    try {
      const response = await apiClient.get<any>(
        `/organizations/mitigation-hub/supporting-docs?org_id=${encodeURIComponent(orgId)}`,
        undefined,
        true,
      )
      if (response.error) throw new Error(response.error)
      const docs = normalizeArrayResponse(response.data, ["documents", "supportingDocs"]).map((doc: any) => ({
        id: String(valueFromKeys(doc, ["id", "_id"], "")),
        orgId: String(valueFromKeys(doc, ["org_id", "organizationId", "organization_id"], orgId)),
        documentType: String(valueFromKeys(doc, ["documentType", "document_type", "type"], "LOA")),
        fileName: String(valueFromKeys(doc, ["fileName", "file_name", "name"], "Document")),
        fileUrl: String(valueFromKeys(doc, ["fileUrl", "file_url", "url"], "")),
        mimeType: String(valueFromKeys(doc, ["mimeType", "mime_type"], "")),
        sizeBytes: numberFromKeys(doc, ["sizeBytes", "size_bytes"], 0),
        expiresAt: valueFromKeys(doc, ["expiresAt", "expires_at"], undefined),
        updatedAt: valueFromKeys(doc, ["updatedAt", "updated_at", "createdAt"], undefined),
        uploadedBy: valueFromKeys(doc, ["uploadedBy", "uploaded_by", "createdByName"], undefined),
      }))
      setSupportingDocs(docs)
    } catch (err) {
      toast({
        title: "Could not load documents",
        description: err instanceof Error ? err.message : "Supporting docs are unavailable.",
        variant: "destructive",
      })
      setSupportingDocs([])
    } finally {
      setIsDocsLoading(false)
    }
  }, [toast])

  const openVault = () => {
    const nextOrgId =
      selectedIncident?.organizationId || activeOrganizationIds[0] || organizations[0]?.id || ""
    setVaultOrgId(nextOrgId)
    setIsVaultOpen(true)
    if (nextOrgId) fetchSupportingDocs(nextOrgId)
  }

  const saveSupportingDoc = async () => {
    if (!vaultOrgId || !docFile || !isInternal) return
    setIsSavingDoc(true)
    try {
      const fileUrl = await uploadFile(docFile, true)
      const response = await apiClient.post(
        "/organizations/mitigation-hub/supporting-docs",
        {
          org_id: vaultOrgId,
          documentType: docType,
          fileName: docFile.name,
          fileUrl,
          mimeType: docFile.type || "application/octet-stream",
          sizeBytes: docFile.size,
          expiresAt: docExpiresAt || undefined,
        },
        undefined,
        true,
      )
      if (response.error) throw new Error(response.error)
      setDocFile(null)
      setDocExpiresAt("")
      await fetchSupportingDocs(vaultOrgId)
      toast({ title: "Document saved", description: "Organization supporting document was updated." })
    } catch (err) {
      toast({
        title: "Document save failed",
        description: err instanceof Error ? err.message : "Could not save document.",
        variant: "destructive",
      })
    } finally {
      setIsSavingDoc(false)
    }
  }

  const deleteSupportingDoc = async (doc: SupportingDoc) => {
    if (!vaultOrgId || !isInternal) return
    try {
      const response = await apiClient.delete(
        `/organizations/mitigation-hub/supporting-docs/${encodeURIComponent(doc.id)}?org_id=${encodeURIComponent(vaultOrgId)}`,
        undefined,
        true,
      )
      if (response.error) throw new Error(response.error)
      await fetchSupportingDocs(vaultOrgId)
      toast({ title: "Document deleted", description: `${doc.fileName} was removed.` })
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete document.",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="space-y-6">
      <Card className="relative overflow-hidden border-primary/20 bg-[radial-gradient(circle_at_8%_12%,hsl(var(--primary)/0.24),transparent_28%),radial-gradient(circle_at_86%_18%,hsl(var(--primary)/0.18),transparent_30%),linear-gradient(135deg,hsl(var(--card)),hsl(var(--muted)/0.34))] shadow-[0_18px_60px_rgba(0,0,0,0.28)]">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-primary" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(110deg,transparent_0%,hsl(var(--primary)/0.08)_42%,transparent_70%)]" />
        <div className="pointer-events-none absolute -left-24 -bottom-28 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />
        <CardContent className="relative p-0">
          <div className="grid gap-0 xl:grid-cols-[minmax(0,1fr)_420px]">
            <div className="flex min-h-[220px] flex-col justify-between gap-5 px-5 pt-5 pb-0">
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-3xl font-bold tracking-tight text-foreground">Mitigation Hub</h1>
                      <Badge variant="secondary" className="gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                        Live
                      </Badge>
                      {!isInternal && <Badge variant="outline">Read only</Badge>}
                    </div>
                    <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                      Track takedown work for actioned incidents and keep proof, docs, and timeline updates in one operational view.
                    </p>
                  </div>
                </div>
                <Button onClick={openVault} className="hidden shrink-0 gap-2 md:inline-flex">
                  <Upload className="h-4 w-4" />
                  Upload File
                </Button>
      </div>

              <div className="grid max-w-2xl gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-border bg-muted/20 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
                  <p className="mt-1 truncate text-sm font-medium text-foreground">{activeOrganizationLabel}</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/20 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Timeline</p>
                  <p className="mt-1 text-sm font-medium text-foreground">Synced with Threats Hub</p>
                </div>
              </div>
      </div>

            <div className="border-t border-border bg-muted/10 px-4 pt-4 pb-0 xl:border-l xl:border-t-0">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Filters</p>
                  <p className="text-xs text-muted-foreground">Platform and date range</p>
                </div>
                <Button onClick={openVault} size="sm" className="gap-2 md:hidden">
                  <Upload className="h-4 w-4" />
                  Upload
              </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Platform</p>
                  <Select
                    value={platformFilter}
                    onValueChange={(value) => {
                      setPlatformFilter(value)
                      setPage(1)
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All platforms" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All platforms</SelectItem>
                      {platformOptions.map((platform) => (
                        <SelectItem key={platform.value} value={platform.value}>
                          {platform.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">From</p>
                    <Input type="date" value={startDate} onChange={(event) => { setStartDate(event.target.value); setPage(1) }} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">To</p>
                    <Input type="date" value={endDate} onChange={(event) => { setEndDate(event.target.value); setPage(1) }} />
                  </div>
                </div>
                <Button variant="outline" onClick={fetchDashboard} disabled={isLoading} className="w-full">
                  {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                  Refresh
                </Button>
              </div>
            </div>
          </div>
            </CardContent>
          </Card>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" />
          {error}
      </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="MTTR" value={`${metrics.mttrDays.toFixed(1)} days`} helper="Mean time to resolution" icon={<Clock className="h-5 w-5" />} isLoading={isLoading} />
        <MetricCard title="Takedown Rate" value={`${metrics.takedownRate.toFixed(0)}%`} helper="Completed over actionable incidents" icon={<ShieldCheck className="h-5 w-5" />} isLoading={isLoading} />
        <MetricCard title="Work in Progress" value={String(metrics.activeWipCount)} helper="Currently being handled" icon={<Hourglass className="h-5 w-5" />} isLoading={isLoading} />
        <MetricCard title="Takedown Completed" value={String(metrics.completedCount)} helper="Completed for selected period" icon={<CheckCircle2 className="h-5 w-5" />} isLoading={isLoading} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_390px]">
        <Card className="overflow-hidden rounded-2xl border-border bg-card shadow-sm">
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>Incident Work Queue</CardTitle>
            <CardDescription>Only Work in Progress and Takedown Completed incidents are shown.</CardDescription>
          </div>
          <div className="grid gap-3 rounded-xl border border-border bg-muted/10 p-3 xl:grid-cols-[minmax(220px,1fr)_auto] xl:items-center">
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="h-9 pl-9"
                placeholder="Search incidents..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-3 xl:flex xl:flex-nowrap xl:items-center">
              {[
                { value: "all" as const, label: "All" },
                { value: "Work in Progress" as const, label: "Work in Progress" },
                { value: "Takedown Completed" as const, label: "Takedown Completed" },
              ].map((option) => (
                <Button
                  key={option.value}
                  size="sm"
                  variant="outline"
                  className={cn(
                    "h-8 justify-start whitespace-nowrap text-xs xl:justify-center",
                    queueStatusFilter === option.value && "border-primary/50 bg-primary/15 text-primary",
                  )}
                  onClick={() => setQueueStatusFilter(option.value)}
                >
                  <span
                    className={cn(
                      "mr-2 h-1.5 w-1.5 rounded-full",
                      option.value === "Work in Progress"
                        ? "bg-amber-400"
                        : option.value === "Takedown Completed"
                          ? "bg-emerald-400"
                          : "bg-muted-foreground",
                    )}
                  />
                  {option.label}
          </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                  <TableHead>Incident</TableHead>
                  <TableHead>Organization</TableHead>
                  <TableHead>Platform</TableHead>
                <TableHead>Status</TableHead>
                  <TableHead>Last Action</TableHead>
                  <TableHead>Age</TableHead>
                <TableHead>SLA</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center">
                      <CubeLoader label="Loading mitigation incidents..." />
                    </TableCell>
                  </TableRow>
                ) : filteredIncidents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center text-sm text-muted-foreground">
                      No mitigation incidents match the selected filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredIncidents.map((incident) => (
                    <TableRow
                      key={incident.id}
                      className="cursor-pointer"
                      onClick={() => openIncident(incident)}
                    >
                  <TableCell>
                        <div className="space-y-1">
                          <div className="font-medium">{incident.title}</div>
                          <div className="font-mono text-xs text-muted-foreground">{incident.findingId}</div>
                        </div>
                  </TableCell>
                      <TableCell>{incident.organizationName}</TableCell>
                      <TableCell>{incident.platformLabel}</TableCell>
                  <TableCell>
                        {isInternal ? (
                          <Select
                            value={incident.status}
                            onValueChange={(value) => updateIncidentStatus(incident, value as MitigationStatus)}
                          >
                            <SelectTrigger className="h-8 w-[170px]" onClick={(event) => event.stopPropagation()}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Work in Progress">Work in Progress</SelectItem>
                              <SelectItem value="Takedown Completed">Takedown Completed</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <StatusBadge status={incident.status} />
                        )}
                  </TableCell>
                      <TableCell className="max-w-[220px] truncate">
                        {incident.lastAction || formatDateTime(incident.modified)}
                      </TableCell>
                      <TableCell>{incident.ageDays == null ? "-" : `${incident.ageDays}d`}</TableCell>
                      <TableCell>
                        {incident.sla ? (
                          <Badge variant={incident.sla.toLowerCase().includes("risk") ? "destructive" : "secondary"}>
                            {incident.sla}
                          </Badge>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <div className="mt-4 flex flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span>Showing {filteredIncidents.length} of {totalItems || filteredIncidents.length} incidents</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1 || isLoading} onClick={() => setPage((current) => Math.max(1, current - 1))}>
                Previous
                    </Button>
              <span>Page {page} of {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages || isLoading} onClick={() => setPage((current) => current + 1)}>
                Next
                    </Button>
            </div>
          </div>
        </CardContent>
      </Card>
        <div className="space-y-4">
          <MttrTrendCard points={metrics.mttrTrend} currentValue={metrics.mttrDays} isLoading={isLoading} />
          <ChartCard title="Success Rate by Platform" description="Takedown success by platform." isLoading={isLoading}>
            <HorizontalBars points={metrics.successRateByPlatform} suffix="%" />
          </ChartCard>
          <ChartCard title="MTTR by Platform" description="Average resolution days." isLoading={isLoading}>
            <HorizontalBars points={metrics.mttrByPlatform} suffix="d" />
          </ChartCard>
          <ChartCard title="Organization Volume" description="WIP vs completed by organization." isLoading={isLoading}>
            <StackedBars points={metrics.clientStatusVolume} />
          </ChartCard>
        </div>
      </div>

      {selectedIncident && (
        <div className="fixed inset-0 z-50 flex justify-end bg-background/60 backdrop-blur-sm" onClick={() => setSelectedIncidentId(null)}>
          <div
            className="flex h-full w-full max-w-xl flex-col border-l border-border bg-background shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-start justify-between gap-4 border-b border-border p-5">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{selectedIncident.findingId}</Badge>
                  <StatusBadge status={selectedIncident.status} />
                </div>
                <h2 className="truncate text-xl font-semibold">{selectedIncident.title}</h2>
                <p className="text-sm text-muted-foreground">{selectedIncident.organizationName} - {selectedIncident.platformLabel}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelectedIncidentId(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as SidePanelTab)} className="flex min-h-0 flex-1 flex-col">
              <div className="border-b border-border px-5 pt-4">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="details">Details</TabsTrigger>
                  <TabsTrigger value="comments">Comments</TabsTrigger>
                  <TabsTrigger value="timeline">Timeline</TabsTrigger>
                </TabsList>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-5">
                <TabsContent value="details" className="mt-0 space-y-5">
                  <div className="rounded-xl border border-border bg-muted/20 p-4">
                    <p className="text-sm text-muted-foreground">{selectedIncident.summary}</p>
                  </div>
                  <div className="grid gap-3 text-sm sm:grid-cols-2">
                    <Detail label="URL" value={selectedIncident.url || "-"} isLink />
                    <Detail label="Type" value={selectedIncident.type} />
                    <Detail label="Severity" value={selectedIncident.severity} />
                    <Detail label="Owner" value={selectedIncident.owner} />
                    <Detail label="Created" value={formatDateTime(selectedIncident.added)} />
                    <Detail label="Updated" value={formatDateTime(selectedIncident.modified)} />
                  </div>
                  {selectedIncident.tags.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tags</p>
                      <div className="flex flex-wrap gap-2">
                        {selectedIncident.tags.map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
                      </div>
                    </div>
                  )}
                  {(selectedIncident.screenshots.length > 0 || selectedIncident.attachments.length > 0) && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Evidence</p>
                      {[...selectedIncident.screenshots, ...selectedIncident.attachments].map((url, index) => (
                        <a
                          key={`${url}-${index}`}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between rounded-lg border border-border p-3 text-sm hover:bg-muted/30"
                        >
                          <span className="truncate">{url.split("/").pop() || `Attachment ${index + 1}`}</span>
                          <ExternalLink className="h-4 w-4 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="comments" className="mt-0 space-y-4">
                  {isNotesLoading ? (
                    <div className="py-8 text-center text-sm text-muted-foreground">
                      <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
                      Loading comments...
                    </div>
                  ) : notes.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center">
                      <MessageSquare className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
                      <p className="text-sm font-medium">No comments yet</p>
                      <p className="text-xs text-muted-foreground">Threats Hub comments are shown here as well.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {notes.map((note: any, index) => (
                        <div key={String(note.id ?? index)} className="rounded-xl border border-border bg-muted/10 p-4">
                          <div className="mb-2 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                            <span>{String(valueFromKeys(note, ["author", "createdByName", "userName"], "Analyst"))}</span>
                            <span>{formatDateTime(valueFromKeys(note, ["createdAt", "created_at"], ""))}</span>
                          </div>
                          <p className="whitespace-pre-wrap text-sm">{String(valueFromKeys(note, ["note", "message", "comment"], ""))}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {isInternal ? (
                    <div className="space-y-2 rounded-xl border border-border p-3">
                      <Textarea
                        value={newComment}
                        onChange={(event) => setNewComment(event.target.value)}
                        placeholder="Add an internal update..."
                      />
                      <div className="flex justify-end">
                        <Button size="sm" disabled={isPostingComment || !newComment.trim()} onClick={postComment}>
                          {isPostingComment && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Post comment
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">External access is read only.</p>
                  )}
                </TabsContent>

                <TabsContent value="timeline" className="mt-0 space-y-5">
                  {isTimelineLoading ? (
                    <div className="py-8 text-center text-sm text-muted-foreground">
                      <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
                      Loading timeline...
                    </div>
                  ) : timeline.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center">
                      <Clock className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
                      <p className="text-sm font-medium">No timeline events yet</p>
                      <p className="text-xs text-muted-foreground">Mitigation events will appear here and in Threats Hub.</p>
                    </div>
                  ) : (
                    <div className="relative pl-9">
                      <div className="absolute bottom-6 left-[13px] top-3 w-px bg-primary/35" aria-hidden />
                      <div className="space-y-7">
                        {timeline.map((entry) => {
                          const hasNotes = Boolean(entry.notes?.trim())
                          return (
                            <div key={entry.id} className="relative">
                              <span className="absolute -left-[30px] top-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-primary/40 bg-background shadow-[0_0_0_3px_rgba(124,58,237,0.18)]">
                                <span className="h-2 w-2 rounded-full bg-primary" />
                              </span>
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center gap-3">
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      "rounded-md border-primary/20 bg-primary/15 px-3 py-1 text-primary",
                                      entry.actorType === "System" && "bg-primary/20",
                                    )}
                                  >
                                    {entry.actorType}
                                  </Badge>
                                  <span className="text-sm text-muted-foreground">{formatDateTime(entry.createdAt)}</span>
                                </div>
                                <div className="space-y-1">
                                  <p className="text-sm font-medium text-foreground">{entry.title}</p>
                                  {hasNotes && (
                                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{entry.notes}</p>
                                  )}
                                  <p className="text-xs text-muted-foreground">Logged by {entry.actorName}</p>
                                </div>
                                {entry.attachmentUrl && (
                                  <a
                                    href={entry.attachmentUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-2 rounded-md border border-border bg-muted/10 px-3 py-2 text-xs text-muted-foreground hover:bg-muted/30 hover:text-foreground"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                    {entry.attachmentName || "Open attachment"}
                                  </a>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {isInternal ? (
                    <div className="space-y-4 border-t border-border pt-5">
                      <div className="space-y-3">
                        <div>
                          <h3 className="text-base font-semibold">Quick Log</h3>
                          <p className="text-xs text-muted-foreground">Log the common takedown actions with optional notes before saving.</p>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {PREDEFINED_EVENTS.map((event) => (
                            <Button
                              key={event.eventType}
                              variant="outline"
                              size="sm"
                              className="h-12 justify-start gap-2 rounded-lg border-border bg-background/60 text-sm hover:border-primary/40 hover:bg-primary/5"
                              onClick={() => setDraftEvent(event)}
                            >
                              <RefreshCw className="h-4 w-4 text-primary" />
                              {event.label}
                            </Button>
                          ))}
                        </div>
                        {draftEvent && (
                          <div className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-3">
                            <div className="flex items-center justify-between gap-3">
                              <p className="text-sm font-semibold">{draftEvent.label}</p>
                              <Badge variant="outline">Optional notes</Badge>
                            </div>
                            <Textarea
                              value={eventNotes}
                              onChange={(event) => setEventNotes(event.target.value)}
                              placeholder="Optional notes before saving..."
                            />
                            <div className="flex justify-end gap-2">
                              <Button variant="ghost" size="sm" onClick={() => { setDraftEvent(null); setEventNotes("") }}>Cancel</Button>
                              <Button
                                size="sm"
                                disabled={isLoggingEvent}
                                onClick={() => logTimelineEvent({ eventType: draftEvent.eventType, notes: eventNotes.trim() })}
                              >
                                {isLoggingEvent && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Save event
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="space-y-3 rounded-xl border border-border bg-muted/10 p-4">
                        <div>
                          <h3 className="text-base font-semibold">Custom Event</h3>
                          <p className="text-xs text-muted-foreground">Use this for anything outside the predefined action list.</p>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                          <Input
                            value={customTitle}
                            onChange={(event) => setCustomTitle(event.target.value)}
                            placeholder="Custom event title..."
                          />
                          <Button
                            disabled={isLoggingEvent || !customTitle.trim()}
                            onClick={() => logTimelineEvent({ eventType: "CUSTOM", customTitle: customTitle.trim(), notes: customNotes.trim() })}
                          >
                            {isLoggingEvent && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Add event
                          </Button>
                        </div>
                        <Textarea
                          value={customNotes}
                          onChange={(event) => setCustomNotes(event.target.value)}
                          placeholder="Custom event notes..."
                        />
                      </div>

                      {selectedIncident.status === "Takedown Completed" && (
                        <div
                          className={cn(
                            "space-y-3 rounded-xl border p-4",
                            proofPromptIncidentId === selectedIncident.id ? "border-emerald-500/40 bg-emerald-500/10" : "border-border bg-muted/10",
                          )}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <h3 className="text-base font-semibold">Proof Capture</h3>
                              <p className="text-xs text-muted-foreground">Capture a screenshot or upload proof as a timeline attachment.</p>
                            </div>
                            <Badge variant="outline">Optional</Badge>
                          </div>
                          <Textarea
                            value={proofNotes}
                            onChange={(event) => setProofNotes(event.target.value)}
                            placeholder="Proof notes..."
                          />
                          <Input type="file" onChange={(event) => setProofFile(event.target.files?.[0] || null)} />
                          <div className="grid gap-2 sm:grid-cols-2">
                            <Button variant="outline" disabled={isSubmittingProof} onClick={captureProof}>
                              {isSubmittingProof ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
                              Capture screenshot
                            </Button>
                            <Button disabled={isSubmittingProof || !proofFile} onClick={uploadProof}>
                              <Upload className="mr-2 h-4 w-4" />
                              Upload proof
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-border bg-muted/10 p-4 text-xs text-muted-foreground">
                      Client access is read only. Timeline actions are available to internal analysts.
                    </div>
                  )}
                </TabsContent>
              </div>
            </Tabs>
          </div>
        </div>
      )}

      <Dialog open={isVaultOpen} onOpenChange={setIsVaultOpen}>
        <DialogContent className="w-[calc(100vw-3rem)] max-w-[1120px] overflow-visible sm:max-w-[1120px]">
          <DialogHeader>
            <DialogTitle>Organization Document Vault</DialogTitle>
            <DialogDescription>
              LOA and Trademark Certificate files are stored once at the organization level and reused for takedown submissions.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-5 lg:grid-cols-[380px_minmax(0,1fr)]">
            <div className="space-y-4">
            <div className="space-y-2 rounded-xl border border-border bg-muted/10 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
              <SearchableOrganizationSelect
                value={vaultOrgId}
                onValueChange={(value) => {
                  setVaultOrgId(value)
                  fetchSupportingDocs(value)
                }}
                organizations={organizationOptions}
                valueBy="id"
                disabled={!isInternal && Boolean(vaultOrgId)}
              />
            </div>

            {isInternal && (
              <div className="space-y-4 rounded-xl border border-border bg-muted/10 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Upload supporting document</h3>
                  <p className="text-xs text-muted-foreground">Creates or replaces the selected document type for this organization.</p>
                </div>
                <div className="space-y-3">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Document Type</p>
                    <Select value={docType} onValueChange={(value) => setDocType(value as "LOA" | "TRADEMARK_CERTIFICATE")}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="LOA">LOA</SelectItem>
                        <SelectItem value="TRADEMARK_CERTIFICATE">Trademark Certificate</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">File</p>
                    <Input type="file" onChange={(event) => setDocFile(event.target.files?.[0] || null)} />
                    {docFile && <p className="truncate text-xs text-muted-foreground">{docFile.name}</p>}
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Expires At</p>
                    <Input type="date" value={docExpiresAt} onChange={(event) => setDocExpiresAt(event.target.value)} />
                  </div>
                  <Button className="w-full" disabled={isSavingDoc || !vaultOrgId || !docFile} onClick={saveSupportingDoc}>
                    {isSavingDoc && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Upload document
                  </Button>
                </div>
              </div>
            )}
            </div>

            <div className="min-w-0 rounded-xl border border-border">
              <div className="border-b border-border p-4">
                <h3 className="text-sm font-semibold text-foreground">Stored Documents</h3>
                <p className="text-xs text-muted-foreground">Shared across takedown submissions for this organization.</p>
              </div>
              <div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Uploaded</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isDocsLoading ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center text-sm text-muted-foreground">
                        <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
                        Loading documents...
                      </TableCell>
                    </TableRow>
                  ) : supportingDocs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center text-sm text-muted-foreground">
                        No supporting documents for this organization.
                      </TableCell>
                    </TableRow>
                  ) : supportingDocs.map((doc) => (
                    <TableRow key={doc.id}>
                      <TableCell>
                        <div className="font-medium">{doc.fileName}</div>
                        <div className="text-xs text-muted-foreground">{formatBytes(doc.sizeBytes)}</div>
                      </TableCell>
                      <TableCell>{doc.documentType === "LOA" ? "LOA" : "Trademark Certificate"}</TableCell>
                      <TableCell>{formatDate(doc.updatedAt)}</TableCell>
                      <TableCell>{formatDate(doc.expiresAt)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {doc.fileUrl && (
                            <Button size="sm" variant="outline" asChild>
                              <a href={doc.fileUrl} target="_blank" rel="noreferrer">Open</a>
                            </Button>
                          )}
                          {isInternal && (
                            <Button size="sm" variant="ghost" onClick={() => deleteSupportingDoc(doc)}>
                              Delete
                            </Button>
                          )}
                        </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsVaultOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Detail({ label, value, isLink = false }: { label: string; value: string; isLink?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-muted/10 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      {isLink && value !== "-" ? (
        <a href={value} target="_blank" rel="noreferrer" className="mt-1 block break-all text-sm text-primary hover:underline">
          {value}
        </a>
      ) : (
        <p className="mt-1 break-words text-sm">{value}</p>
      )}
    </div>
  )
}
