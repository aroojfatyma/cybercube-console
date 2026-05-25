"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { apiClient } from "@/lib/api-client"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  AlertTriangle,
  Loader2,
  Search,
  ShieldAlert,
} from "lucide-react"
import { cn } from "@/lib/utils"

type DnsMonitor = {
  id: number
  name?: string | null
  domain: string
  organizationId: number | null
  recordTypes: string[]
  resolutionMode: "recursive" | "authoritative" | "both"
  resolvers: string[]
  intervalValue: number
  intervalUnit: "seconds" | "minutes" | "hours"
  timeoutSeconds: number
  isPaused: boolean
  healthStatus: "healthy" | "warning" | "error" | "unknown"
  successRate: number
  lastLatencyMs: number | null
  lastResolverUsed?: string | null
  totalChecks: number
  lastCheckAt: string | null
  nextCheckAt?: string | null
  lastError?: string | null
  created_at?: string
  updated_at: string
}

type DnsCheck = {
  id: number
  healthStatus: string
  latencyMs: number | null
  resolverUsed: string | null
  responseCode: string | null
  errorMessage: string | null
  records: Array<Record<string, unknown>>
  metadata?: Record<string, unknown> | null
  checkedAt: string
}

type DnsChange = {
  id: number
  checkId?: number
  changeType: "ADDED" | "MODIFIED" | "REMOVED"
  recordType: string
  recordKey?: string
  oldRecord: Record<string, unknown> | null
  newRecord: Record<string, unknown> | null
  created_at: string
}

type DnsAlert = {
  id: number
  level: "info" | "warning" | "critical"
  message: string
  metadata?: Record<string, unknown> | null
  created_at: string
}

const RECORD_TYPES = ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA", "CAA", "SRV", "PTR"]
const LIVE_RECORD_LIMIT = 200
const MAX_RECORD_PAGES = 50

const relTime = (value?: string | null) => {
  if (!value) return "waiting"
  const ts = new Date(value).getTime()
  if (Number.isNaN(ts)) return "n/a"
  const deltaSeconds = Math.round((ts - Date.now()) / 1000)
  const isFuture = deltaSeconds > 0
  const sec = Math.max(1, Math.abs(deltaSeconds))

  const formatUnit = (n: number, unit: "s" | "m" | "h" | "d") => (isFuture ? `in ${n}${unit}` : `${n}${unit} ago`)

  if (sec < 60) return formatUnit(sec, "s")
  const min = Math.round(sec / 60)
  if (min < 60) return formatUnit(min, "m")
  const hr = Math.round(min / 60)
  if (hr < 24) return formatUnit(hr, "h")
  return formatUnit(Math.round(hr / 24), "d")
}

const intervalToMs = (value: number, unit: "seconds" | "minutes" | "hours") => {
  const normalizedValue = Math.max(1, Number(value) || 1)
  if (unit === "hours") return normalizedValue * 60 * 60 * 1000
  if (unit === "minutes") return normalizedValue * 60 * 1000
  return normalizedValue * 1000
}

const formatIntervalLabel = (value: number, unit: "seconds" | "minutes" | "hours") => {
  const normalizedValue = Math.max(1, Number(value) || 1)
  const label = normalizedValue === 1 ? unit.replace(/s$/, "") : unit
  return `${normalizedValue} ${label}`
}

const formatResolverChip = (resolver: string) => {
  const trimmed = resolver.trim()
  if (!trimmed) return "-"
  if (/^[a-z]+:\/\//i.test(trimmed)) return trimmed
  if (trimmed.includes(":")) return `udp://${trimmed}`
  return `udp://${trimmed}:53`
}

const safeStringArray = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [])

const mergeById = <T extends { id: number }>(existing: T[], incoming: T[]) => {
  const byId = new Map<number, T>()
  existing.forEach((item) => byId.set(item.id, item))
  incoming.forEach((item) => byId.set(item.id, item))
  return Array.from(byId.values()).sort((a, b) => b.id - a.id)
}

const formatDateTime = (value?: string | null) => {
  if (!value) return "n/a"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "n/a"
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
}

const asRecord = (value: unknown): Record<string, unknown> | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

const formatDnsRecord = (value: Record<string, unknown> | null) => {
  if (!value) return { primary: "n/a", secondary: "" }

  const display = typeof value.display === "string" ? value.display.trim() : ""
  const identity = typeof value.identity === "string" ? value.identity.trim() : ""
  const recordType = typeof value.recordType === "string" ? value.recordType.trim() : ""
  const source = typeof value.source === "string" ? value.source.trim() : ""
  const raw = asRecord(value.raw)

  const rawValue =
    typeof raw?.value === "string"
      ? raw.value
      : typeof raw?.address === "string"
        ? raw.address
        : typeof raw?.target === "string"
          ? raw.target
          : typeof raw?.exchange === "string"
            ? raw.exchange
            : typeof raw?.ns === "string"
              ? raw.ns
              : ""

  const primary = display || [identity, recordType, rawValue].filter(Boolean).join(" ") || JSON.stringify(value)

  const meta: string[] = []
  if (source) meta.push(source)
  if (typeof raw?.ttl === "number") meta.push(`ttl ${raw.ttl}`)
  if (typeof raw?.priority === "number") meta.push(`priority ${raw.priority}`)
  if (typeof raw?.port === "number") meta.push(`port ${raw.port}`)
  if (typeof raw?.weight === "number") meta.push(`weight ${raw.weight}`)

  return { primary, secondary: meta.join(" · ") }
}

const statusBadgeClass = (status?: string) => {
  if (status === "healthy") return "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
  if (status === "warning") return "border-amber-500/40 bg-amber-500/10 text-amber-400"
  if (status === "error") return "border-rose-500/40 bg-rose-500/10 text-rose-400"
  if (status === "paused") return "border-slate-500/40 bg-slate-500/10 text-slate-300"
  return "border-slate-500/40 bg-slate-500/10 text-slate-300"
}

const formatStatusLabel = (status?: string) => (status || "unknown").toUpperCase()

const targetCardClass = (status?: string, lastChanged?: string | null) => {
  if (status === "error") return "border-rose-500/40 bg-rose-500/5"
  if (status === "warning" || lastChanged) return "border-amber-500/40 bg-amber-500/5"
  return "border-border bg-muted/40"
}

const shouldShowTargetAlert = (target: Pick<DnsTargetView, "lastChanged" | "status">) =>
  Boolean(target.lastChanged) || target.status === "warning" || target.status === "error"

type DnsTargetAlert = {
  header: {
    alertType: string
    domain: string
    recordType: string
    detectionTime: string | null
    sourceResolver: string
  }
  summary: string
  changeDetails: { before: string[]; now: string[] }
  recentChanges: DnsRecordChangeView[]
  status: {
    healthStatus: string
    responseTimeMs: number | null
  }
}

type DnsRecordChangeView = {
  type: "added" | "modified" | "removed"
  recordType: string
  detail: string
  detectedAt?: string | null
}

type DnsTargetView = {
  key: string
  recordType: string
  server: string
  serverAddress: string
  source: string
  status: string
  latencyMs: number | null
  lastChecked: string | null
  lastRcode: string | null
  lastError: string | null
  lastChanged: string | null
  lastChangeFrom: string[]
  lastChangeTo: string[]
  answers: string[]
  firstSeen: string | null
  lastStatusChange: string | null
  lastSuccessAt: string | null
  lastFailureAt: string | null
  alert: DnsTargetAlert | null
}

type ActivityLogView = {
  level: string
  time: string
  message: string
}

const monitorLabel = (domain?: string | null) => {
  const value = typeof domain === "string" ? domain.trim() : ""
  if (!value) return "Monitor"
  const base = value.split(".")[0]?.trim()
  if (!base) return value
  return base.charAt(0).toUpperCase() + base.slice(1)
}

const getMonitorDisplayName = (monitor: Pick<DnsMonitor, "name" | "domain">) => {
  const name = typeof monitor.name === "string" ? monitor.name.trim() : ""
  if (name) return name
  const domain = typeof monitor.domain === "string" ? monitor.domain.trim() : ""
  return domain ? monitorLabel(domain) : "Monitor"
}

const logPanelClass = (level?: string) => {
  if (level === "critical" || level === "error") return "border-rose-500/30 bg-rose-500/10"
  if (level === "warning") return "border-amber-500/30 bg-amber-500/10"
  return "border-border bg-muted/40"
}

const getCheckDiagnostics = (check?: DnsCheck): Record<string, unknown>[] => {
  if (!check?.metadata || typeof check.metadata !== "object") return []
  const meta = check.metadata as Record<string, unknown>
  if (!Array.isArray(meta.diagnostics)) return []
  return meta.diagnostics.filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
}

const resolverAddress = (resolver: string) => resolver.replace(/^[a-z]+:\/\//i, "").trim() || resolver

const formatAnswerLine = (domain: string, record: Record<string, unknown>) => {
  const recordType = typeof record.recordType === "string" ? record.recordType : "DNS"
  const raw = asRecord(record.raw)
  if (recordType === "MX" && raw) {
    const priority = raw.priority
    const exchange = raw.exchange
    if (priority != null && exchange) return `${domain}. ${recordType} ${priority} ${exchange}`
  }
  const value =
    typeof record.display === "string"
      ? record.display
      : typeof raw?.value === "string"
        ? raw.value
        : typeof record.identity === "string"
          ? record.identity
          : formatDnsRecord(record).primary
  return `${domain}. ${recordType} ${value}`
}

const healthLabel = (status: string) => (status === "healthy" ? "Healthy" : "Unhealthy")

const recordDisplayValue = (record: Record<string, unknown> | null) => {
  if (!record) return "n/a"
  const raw = asRecord(record.raw)
  if (typeof record.display === "string" && record.display.trim()) return record.display.trim()
  if (typeof raw?.value === "string" && raw.value.trim()) return raw.value.trim()
  if (typeof record.identity === "string" && record.identity.trim()) return record.identity.trim()
  return formatDnsRecord(record).primary
}

const resolverFromChange = (change: DnsChange) => {
  if (typeof change.recordKey === "string" && change.recordKey.includes("|")) {
    return formatResolverChip(change.recordKey.split("|")[0] || "")
  }
  const source =
    (typeof change.oldRecord?.source === "string" && change.oldRecord.source) ||
    (typeof change.newRecord?.source === "string" && change.newRecord.source) ||
    ""
  return source.includes("://") ? formatResolverChip(source) : null
}

const changeMatchesTarget = (change: DnsChange, recordType: string, server: string) => {
  if (change.recordType !== recordType) return false
  const changeResolver = resolverFromChange(change)
  if (changeResolver) return changeResolver === server
  return true
}

const mapApiChangeToView = (change: DnsChange): DnsRecordChangeView => {
  const type = change.changeType.toLowerCase() as DnsRecordChangeView["type"]
  if (change.changeType === "MODIFIED") {
    const oldValue = recordDisplayValue(change.oldRecord)
    const newValue = recordDisplayValue(change.newRecord)
    return {
      type,
      recordType: change.recordType,
      detail: `Value: ${oldValue} → ${newValue}`,
      detectedAt: change.created_at,
    }
  }
  const record = change.changeType === "REMOVED" ? change.oldRecord : change.newRecord
  return {
    type,
    recordType: change.recordType,
    detail: `Value: ${recordDisplayValue(record)}`,
    detectedAt: change.created_at,
  }
}

const buildChangeSummary = (recordType: string) => {
  const type = recordType.toUpperCase()
  if (type === "MX") return "DNS MX record was updated"
  if (type === "CNAME") return "DNS CNAME record was updated"
  return `DNS ${type} record values have changed`
}

const parseDnsRecordLine = (line: string, fallbackType?: string) => {
  const trimmed = line.trim()
  const parts = trimmed.split(/\s+/)
  if (parts.length >= 3) {
    return {
      owner: parts[0],
      type: (parts[1] || fallbackType || "DNS").toUpperCase(),
      value: parts.slice(2).join(" "),
      raw: trimmed,
    }
  }
  return {
    owner: "",
    type: (fallbackType || "DNS").toUpperCase(),
    value: trimmed,
    raw: trimmed,
  }
}

const modificationKey = (record: ReturnType<typeof parseDnsRecordLine>) => {
  const owner = record.owner.toLowerCase()
  const parts = record.value.trim().split(/\s+/)
  if (record.type === "MX" && parts.length > 1) {
    return `${owner}|MX|${parts.slice(1).join(" ").toLowerCase()}`
  }
  if (record.type === "SRV" && parts.length > 3) {
    return `${owner}|SRV|${parts.slice(3).join(" ").toLowerCase()}`
  }
  return ""
}

const formatModifiedDetail = (
  before: ReturnType<typeof parseDnsRecordLine>,
  after: ReturnType<typeof parseDnsRecordLine>,
) => {
  if (before.type === "MX") {
    const beforeParts = before.value.split(/\s+/)
    const afterParts = after.value.split(/\s+/)
    if (beforeParts.length > 1 && afterParts.length > 1 && beforeParts.slice(1).join(" ") === afterParts.slice(1).join(" ")) {
      return `Priority: ${beforeParts[0]} → ${afterParts[0]}`
    }
  }
  return `Value: ${before.value} → ${after.value}`
}

const buildDnsRecordChanges = (beforeValues: string[], nowValues: string[], fallbackType: string): DnsRecordChangeView[] => {
  const before = beforeValues.map((line) => parseDnsRecordLine(line, fallbackType))
  const now = nowValues.map((line) => parseDnsRecordLine(line, fallbackType))
  const beforeRaw = new Set(before.map((record) => record.raw))
  const nowRaw = new Set(now.map((record) => record.raw))
  const removed = before.filter((record) => !nowRaw.has(record.raw))
  const added = now.filter((record) => !beforeRaw.has(record.raw))
  const usedAdded = new Set<number>()
  const changes: DnsRecordChangeView[] = []

  removed.forEach((oldRecord) => {
    const oldKey = modificationKey(oldRecord)
    const matchIndex = oldKey
      ? added.findIndex((newRecord, index) => !usedAdded.has(index) && modificationKey(newRecord) === oldKey)
      : -1
    if (matchIndex >= 0) {
      usedAdded.add(matchIndex)
      changes.push({
        type: "modified",
        recordType: oldRecord.type,
        detail: formatModifiedDetail(oldRecord, added[matchIndex]),
      })
    } else {
      changes.push({
        type: "removed",
        recordType: oldRecord.type,
        detail: `Value: ${oldRecord.value}`,
      })
    }
  })

  added.forEach((record, index) => {
    if (usedAdded.has(index)) return
    changes.push({
      type: "added",
      recordType: record.type,
      detail: `Value: ${record.value}`,
    })
  })

  return changes
}

const buildTargetAlert = (
  monitor: DnsMonitor,
  target: Omit<DnsTargetView, "alert">,
  snapshotChanges: DnsChange[],
): DnsTargetAlert | null => {
  if (!shouldShowTargetAlert(target)) return null

  const before = target.lastChangeFrom.length > 0 ? [...target.lastChangeFrom] : [...target.answers]
  const now = target.lastChangeTo.length > 0 ? [...target.lastChangeTo] : [...target.answers]
  const recentChanges =
    snapshotChanges.length > 0
      ? snapshotChanges.map(mapApiChangeToView)
      : buildDnsRecordChanges(before, now, target.recordType).map((change) => ({
          ...change,
          detectedAt: target.lastChanged,
        }))

  if (target.status === "error") {
    return {
      header: {
        alertType: "DNS Query Failure",
        domain: monitor.domain,
        recordType: target.recordType,
        detectionTime: target.lastFailureAt || target.lastChecked,
        sourceResolver: target.server,
      },
      summary: `DNS ${target.recordType} record could not be checked`,
      changeDetails: { before, now },
      recentChanges,
      status: {
        healthStatus: healthLabel(target.status),
        responseTimeMs: target.latencyMs,
      },
    }
  }

  if (target.lastChanged) {
    return {
      header: {
        alertType: "DNS Record Change",
        domain: monitor.domain,
        recordType: target.recordType,
        detectionTime: target.lastChanged || target.lastChecked,
        sourceResolver: target.server,
      },
      summary: buildChangeSummary(target.recordType),
      changeDetails: { before, now },
      recentChanges,
      status: {
        healthStatus: healthLabel(target.status),
        responseTimeMs: target.latencyMs,
      },
    }
  }

  return {
    header: {
      alertType: "DNS Record Warning",
      domain: monitor.domain,
      recordType: target.recordType,
      detectionTime: target.lastChecked,
      sourceResolver: target.server,
    },
    summary: `DNS ${target.recordType} record returned a warning response`,
    changeDetails: { before, now },
    recentChanges,
    status: {
      healthStatus: healthLabel(target.status),
      responseTimeMs: target.latencyMs,
    },
  }
}

const changeCardClass = (type: DnsRecordChangeView["type"]) => {
  if (type === "added") return "border-l-emerald-500 bg-emerald-500/10"
  if (type === "removed") return "border-l-rose-500 bg-rose-500/10"
  return "border-l-amber-500 bg-amber-500/10"
}

const changePillClass = (type: DnsRecordChangeView["type"]) => {
  if (type === "added") return "bg-emerald-500/15 text-emerald-400"
  if (type === "removed") return "bg-rose-500/15 text-rose-400"
  return "bg-amber-500/15 text-amber-400"
}

function DnsTargetAlertPanel({ target }: { target: DnsTargetView }) {
  if (!target.alert) return null

  const changes =
    target.alert.recentChanges.length > 0
      ? target.alert.recentChanges
      : buildDnsRecordChanges(target.alert.changeDetails.before, target.alert.changeDetails.now, target.recordType).map(
          (change) => ({
            ...change,
            detectedAt: target.alert?.header.detectionTime || target.lastChanged,
          }),
        )

  return (
    <div className="mt-2.5 grid gap-2 rounded-xl border border-border/80 bg-background/80 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[0.78rem] font-medium uppercase tracking-[0.08em] text-amber-400">
          {target.alert.header.alertType}
        </span>
        <Badge variant="outline" className={statusBadgeClass(target.status)}>
          {target.alert.status.healthStatus}
        </Badge>
      </div>
      <p className="text-sm font-semibold leading-snug">{target.alert.summary}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-muted/30 p-2">
          <p className="text-xs font-semibold text-foreground">Domain</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{target.alert.header.domain}</p>
        </div>
        <div className="rounded-lg border border-border bg-muted/30 p-2">
          <p className="text-xs font-semibold text-foreground">Record Type</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{target.alert.header.recordType}</p>
        </div>
        <div className="rounded-lg border border-border bg-muted/30 p-2">
          <p className="text-xs font-semibold text-foreground">Detection Time</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{formatDateTime(target.alert.header.detectionTime)}</p>
        </div>
        <div className="rounded-lg border border-border bg-muted/30 p-2">
          <p className="text-xs font-semibold text-foreground">Source Resolver</p>
          <p className="mt-0.5 break-all text-xs text-muted-foreground">{target.alert.header.sourceResolver}</p>
        </div>
        <div className="rounded-lg border border-border bg-muted/30 p-2">
          <p className="text-xs font-semibold text-foreground">Health Status</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{target.alert.status.healthStatus}</p>
        </div>
        <div className="rounded-lg border border-border bg-muted/30 p-2">
          <p className="text-xs font-semibold text-foreground">Response Time</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {typeof target.alert.status.responseTimeMs === "number"
              ? `${target.alert.status.responseTimeMs.toLocaleString("en-GB", { maximumFractionDigits: 1 })} ms`
              : "n/a"}
          </p>
        </div>
      </div>
      <div className="grid gap-2">
        <p className="text-[0.72rem] font-medium uppercase tracking-[0.08em] text-muted-foreground">Recent Changes</p>
        {changes.length === 0 ? (
          <div className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
            No DNS record differences are currently available.
          </div>
        ) : (
          <div className="grid gap-2">
            {changes.map((change, index) => (
              <div
                key={`${change.type}-${change.recordType}-${index}`}
                className={cn("grid grid-cols-1 gap-2 rounded-lg border-l-[3px] px-3 py-2 sm:grid-cols-[1fr_auto]", changeCardClass(change.type))}
              >
                <div>
                  <span className={cn("inline-flex rounded px-1.5 py-0.5 text-[0.7rem] font-bold leading-none", changePillClass(change.type))}>
                    {change.type.toUpperCase()}
                  </span>
                  <p className="mt-2 text-sm font-semibold">{change.recordType} record</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{change.detail}</p>
                </div>
                <p className="self-center text-xs text-muted-foreground sm:text-right">
                  {relTime(change.detectedAt || target.alert?.header.detectionTime || target.lastChanged)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

const buildMonitorTargets = (monitor: DnsMonitor, checks: DnsCheck[], changes: DnsChange[]): DnsTargetView[] => {
  const sortedChecks = [...checks].sort((a, b) => b.id - a.id)
  const sortedChecksAsc = [...checks].sort((a, b) => a.id - b.id)
  const latestCheck = sortedChecks[0]
  const domain = typeof monitor.domain === "string" ? monitor.domain.trim() : ""
  const diagnostics = getCheckDiagnostics(latestCheck)
  const defaultResolver = formatResolverChip(latestCheck?.resolverUsed || safeStringArray(monitor.resolvers)[0] || "8.8.8.8")

  const groupMap = new Map<string, { records: Record<string, unknown>[]; diagnostic?: Record<string, unknown> }>()

  for (const recordType of safeStringArray(monitor.recordTypes)) {
    const diagnostic = diagnostics.find((item) => item.recordType === recordType)
    const server =
      typeof diagnostic?.resolverUsed === "string"
        ? formatResolverChip(diagnostic.resolverUsed)
        : defaultResolver
    groupMap.set(`${recordType}|${server}`, { records: [], diagnostic })
  }

  if (latestCheck?.records) {
    for (const item of latestCheck.records) {
      const record = asRecord(item)
      if (!record) continue
      const recordType = typeof record.recordType === "string" ? record.recordType : "DNS"
      const server =
        typeof record.source === "string" && record.source.includes("://")
          ? formatResolverChip(record.source)
          : defaultResolver
      const key = `${recordType}|${server}`
      const existing = groupMap.get(key) || {
        records: [],
        diagnostic: diagnostics.find((item) => item.recordType === recordType),
      }
      existing.records.push(record)
      groupMap.set(key, existing)
    }
  }

  const typeChanges = (recordType: string) =>
    changes.filter((change) => change.recordType === recordType).sort((a, b) => (a.created_at < b.created_at ? 1 : -1))

  const targetTimestamps = (recordType: string) => {
    let lastSuccess: string | null = null
    let lastFailure: string | null = null
    for (const check of sortedChecks) {
      const records = Array.isArray(check.records) ? check.records : []
      const hasType = records.some((row) => asRecord(row)?.recordType === recordType)
      if (!hasType && records.length > 0) continue
      if (check.healthStatus === "healthy" && !lastSuccess) lastSuccess = check.checkedAt
      if ((check.healthStatus === "error" || check.healthStatus === "warning") && !lastFailure) lastFailure = check.checkedAt
      if (lastSuccess && lastFailure) break
    }
    return { lastSuccess, lastFailure }
  }

  return [...groupMap.entries()]
    .map(([key, group]) => {
      const splitAt = key.indexOf("|")
      const recordType = splitAt >= 0 ? key.slice(0, splitAt) : key
      const serverKey = splitAt >= 0 ? key.slice(splitAt + 1) : defaultResolver
      const server = serverKey.includes("://") ? serverKey : formatResolverChip(serverKey)
      const targetChanges = typeChanges(recordType).filter((change) => changeMatchesTarget(change, recordType, server))
      const materialChanges = targetChanges.filter((change) =>
        ["ADDED", "MODIFIED", "REMOVED"].includes(change.changeType),
      )
      const lastMaterialChange = materialChanges[0] ?? null
      const latestCheckChanges = latestCheck?.id
        ? materialChanges.filter((change) => change.checkId === latestCheck.id)
        : []
      const latestCheckIndex = latestCheck ? sortedChecksAsc.findIndex((check) => check.id === latestCheck.id) : -1
      const previousCheck = latestCheckIndex > 0 ? sortedChecksAsc[latestCheckIndex - 1] : undefined
      const latestBefore = getRecordsForTarget(previousCheck, recordType, server, domain, defaultResolver)
      const latestNow = getRecordsForTarget(latestCheck, recordType, server, domain, defaultResolver)
      const answersChangedOnLatestCheck = latestBefore.join("|") !== latestNow.join("|")
      const hasChangeOnLatestCheck = latestCheckChanges.length > 0 || answersChangedOnLatestCheck

      let lastChangeFrom: string[] = []
      let lastChangeTo: string[] = []
      let lastChanged: string | null = null
      if (lastMaterialChange && typeof lastMaterialChange.checkId === "number") {
        const changeCheckIndex = sortedChecksAsc.findIndex((check) => check.id === lastMaterialChange.checkId)
        const changeCheck = changeCheckIndex >= 0 ? sortedChecksAsc[changeCheckIndex] : undefined
        const previousForChange = changeCheckIndex > 0 ? sortedChecksAsc[changeCheckIndex - 1] : undefined
        lastChangeFrom = getRecordsForTarget(previousForChange, recordType, server, domain, defaultResolver)
        lastChangeTo = getRecordsForTarget(changeCheck, recordType, server, domain, defaultResolver)
        lastChanged = lastMaterialChange.created_at ?? changeCheck?.checkedAt ?? null
      }

      const snapshotChanges = lastMaterialChange?.checkId
        ? materialChanges.filter((change) => change.checkId === lastMaterialChange.checkId)
        : latestCheckChanges

      const { lastSuccess, lastFailure } = targetTimestamps(recordType)
      const diagnostic = group.diagnostic
      const diagnosticError = typeof diagnostic?.error === "string" ? diagnostic.error : null
      const answers = group.records.map((record) => formatAnswerLine(domain || monitor.domain, record))
      const status =
        diagnostic?.status === "error" || (answers.length === 0 && Boolean(diagnosticError))
          ? "error"
          : hasChangeOnLatestCheck
            ? "warning"
            : answers.length > 0 && diagnostic?.status !== "error"
              ? "healthy"
              : latestCheck?.healthStatus || "unknown"

      const baseTarget: Omit<DnsTargetView, "alert"> = {
        key,
        recordType,
        server,
        serverAddress: resolverAddress(server),
        source: typeof diagnostic?.mode === "string" ? diagnostic.mode : monitor.resolutionMode,
        status,
        latencyMs: latestCheck?.latencyMs ?? null,
        lastChecked: latestCheck?.checkedAt ?? monitor.lastCheckAt,
        lastRcode:
          typeof diagnostic?.responseCode === "string"
            ? diagnostic.responseCode
            : latestCheck?.responseCode ?? null,
        lastError: diagnosticError || latestCheck?.errorMessage || null,
        lastChanged,
        lastChangeFrom,
        lastChangeTo,
        answers,
        firstSeen: monitor.created_at ?? null,
        lastStatusChange: lastChanged ?? latestCheck?.checkedAt ?? null,
        lastSuccessAt: lastSuccess,
        lastFailureAt: lastFailure,
      }

      return {
        ...baseTarget,
        alert: buildTargetAlert(monitor, baseTarget, snapshotChanges),
      }
    })
    .sort((a, b) => a.recordType.localeCompare(b.recordType))
}

const formatDnsCheckFailedMessage = (recordType: string, domain: string, resolver: string, details: string) => {
  const type = recordType.trim().toUpperCase() || "DNS"
  const detailText = details.trim() || "Unknown DNS query failure"
  return `DNS ${type} check failed for ${domain} via ${resolver}. Details: ${detailText}.`
}

const formatDnsChangeWarningMessage = (
  recordType: string,
  domain: string,
  resolver: string,
  beforeLines: string[],
  nowLines: string[],
) => {
  const beforeText = beforeLines.length > 0 ? beforeLines.join(" | ") : "no previous values"
  const nowText = nowLines.length > 0 ? nowLines.join(" | ") : "no current values"
  return `${buildChangeSummary(recordType)} for ${domain} via ${resolver}. Before: ${beforeText}. Now: ${nowText}.`
}

const getRecordsForTarget = (
  check: DnsCheck | undefined,
  recordType: string,
  resolver: string,
  domain: string,
  defaultResolver: string,
) => {
  if (!check?.records) return []
  return check.records
    .map(asRecord)
    .filter((record): record is Record<string, unknown> => {
      if (!record || record.recordType !== recordType) return false
      const source =
        typeof record.source === "string" && record.source.includes("://")
          ? formatResolverChip(record.source)
          : defaultResolver
      return source === resolver
    })
    .map((record) => formatAnswerLine(domain, record))
}

const collectTargetKeys = (check: DnsCheck | undefined, defaultResolver: string) => {
  const keys = new Set<string>()
  if (!check?.records) return keys
  for (const item of check.records) {
    const record = asRecord(item)
    if (!record || typeof record.recordType !== "string") continue
    const resolver =
      typeof record.source === "string" && record.source.includes("://")
        ? formatResolverChip(record.source)
        : defaultResolver
    keys.add(`${record.recordType}|${resolver}`)
  }
  return keys
}

const logLevelHeaderClass = (level?: string) => {
  if (level === "critical" || level === "error") return "text-rose-400"
  if (level === "warning") return "text-amber-400"
  return "text-muted-foreground"
}

const buildWarningErrorLogs = (monitor: DnsMonitor, changes: DnsChange[], checks: DnsCheck[]): ActivityLogView[] => {
  const items: ActivityLogView[] = []
  const domain = typeof monitor.domain === "string" ? monitor.domain.trim() : ""
  if (!domain) return items

  const sortedChecksAsc = [...checks].sort((a, b) => a.id - b.id)
  const sortedChecksDesc = [...checks].sort((a, b) => b.id - a.id)

  for (const check of sortedChecksDesc) {
    const checkTime = check.checkedAt || monitor.updated_at || new Date().toISOString()
    const defaultResolver = formatResolverChip(check.resolverUsed || safeStringArray(monitor.resolvers)[0] || "8.8.8.8")

    for (const diagnostic of getCheckDiagnostics(check)) {
      const recordType = typeof diagnostic.recordType === "string" ? diagnostic.recordType : "DNS"
      const error = typeof diagnostic.error === "string" ? diagnostic.error.trim() : ""
      if (diagnostic.status !== "error" && !error) continue

      const resolver =
        typeof diagnostic.resolverUsed === "string"
          ? formatResolverChip(diagnostic.resolverUsed)
          : formatResolverChip(check.resolverUsed || safeStringArray(monitor.resolvers)[0] || "8.8.8.8")

      items.push({
        level: "error",
        time: checkTime,
        message: formatDnsCheckFailedMessage(recordType, domain, resolver, error),
      })
    }
  }

  for (let index = 1; index < sortedChecksAsc.length; index += 1) {
    const previousCheck = sortedChecksAsc[index - 1]
    const currentCheck = sortedChecksAsc[index]
    const currentTime = currentCheck.checkedAt || monitor.updated_at || new Date().toISOString()
    const defaultResolver = formatResolverChip(
      currentCheck.resolverUsed || safeStringArray(monitor.resolvers)[0] || "8.8.8.8",
    )
    const checkChanges = changes.filter((change) => change.checkId === currentCheck.id)
    const hasMaterialChange = checkChanges.some((change) =>
      ["ADDED", "MODIFIED", "REMOVED"].includes(change.changeType),
    )

    const targetKeys = new Set<string>()
    collectTargetKeys(previousCheck, defaultResolver).forEach((key) => targetKeys.add(key))
    collectTargetKeys(currentCheck, defaultResolver).forEach((key) => targetKeys.add(key))
    checkChanges.forEach((change) => {
      const resolver = resolverFromChange(change) || defaultResolver
      targetKeys.add(`${change.recordType}|${resolver}`)
    })

    for (const key of targetKeys) {
      const splitAt = key.indexOf("|")
      const recordType = splitAt >= 0 ? key.slice(0, splitAt) : key
      const resolver = splitAt >= 0 ? key.slice(splitAt + 1) : defaultResolver
      const beforeLines = getRecordsForTarget(previousCheck, recordType, resolver, domain, defaultResolver)
      const nowLines = getRecordsForTarget(currentCheck, recordType, resolver, domain, defaultResolver)
      const answersChanged = beforeLines.join("|") !== nowLines.join("|")
      const typeHasChange = checkChanges.some(
        (change) => change.recordType === recordType && changeMatchesTarget(change, recordType, resolver),
      )

      if (!answersChanged && !typeHasChange) continue
      if (!hasMaterialChange && !answersChanged) continue

      items.push({
        level: "warning",
        time: checkChanges.find((c) => changeMatchesTarget(c, recordType, resolver))?.created_at || currentTime,
        message: formatDnsChangeWarningMessage(recordType, domain, resolver, beforeLines, nowLines),
      })
    }
  }

  const seenKeys = new Set<string>()
  return items
    .filter((item) => item.level === "warning" || item.level === "error")
    .filter((item) => {
      const key = `${item.time}|${item.level}|${item.message}`
      if (seenKeys.has(key)) return false
      seenKeys.add(key)
      return true
    })
    .sort((a, b) => (a.time < b.time ? 1 : -1))
    .slice(0, 60)
}

export default function DNSMonitoringPage() {
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useCubeSightUI()
  const [monitorName, setMonitorName] = useState("")
  const [domain, setDomain] = useState("")
  const [resolversText, setResolversText] = useState("")
  const [resolutionMode, setResolutionMode] = useState<"recursive" | "authoritative" | "both">("recursive")
  const [intervalValue, setIntervalValue] = useState("5")
  const [intervalUnit, setIntervalUnit] = useState<"seconds" | "minutes" | "hours">("seconds")
  const [timeoutSeconds, setTimeoutSeconds] = useState("5")
  const [search, setSearch] = useState("")
  const [selectedRecordTypes, setSelectedRecordTypes] = useState<string[]>([])
  const [editingMonitorId, setEditingMonitorId] = useState<number | null>(null)
  const [selectedMonitorId, setSelectedMonitorId] = useState<number | null>(null)
  const [isMonitorDialogOpen, setIsMonitorDialogOpen] = useState(false)
  const [monitors, setMonitors] = useState<DnsMonitor[]>([])
  const [stateMap, setStateMap] = useState<Record<number, DnsMonitor>>({})
  const [checksMap, setChecksMap] = useState<Record<number, DnsCheck[]>>({})
  const [changesMap, setChangesMap] = useState<Record<number, DnsChange[]>>({})
  const [alertsMap, setAlertsMap] = useState<Record<number, DnsAlert[]>>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [isSavingMonitor, setIsSavingMonitor] = useState(false)
  const [activeActionByMonitor, setActiveActionByMonitor] = useState<Record<number, "edit" | "pause" | "resume" | "delete" | null>>({})
  const autoRunTimerMapRef = useRef<Record<number, number>>({})
  const autoRunInFlightRef = useRef<Record<number, boolean>>({})

  const selectedOrgNumericId = useMemo(() => {
    if (selectedOrganizations.length !== 1) return null
    const onlySelectedId = selectedOrganizations[0]
    return Number.isFinite(onlySelectedId) ? onlySelectedId : null
  }, [selectedOrganizations])

  const selectedOrganizationName = useMemo(() => {
    if (selectedOrganizations.length !== 1) return null
    const selectedId = selectedOrganizations[0]
    const matched = organizations.find((org) => {
      if (typeof org.numericId === "number" && org.numericId === selectedId) return true
      const fallbackNumericId = Number(org.id)
      return Number.isFinite(fallbackNumericId) && fallbackNumericId === selectedId
    })
    return matched?.name ?? null
  }, [organizations, selectedOrganizations])

  const hasSingleOrganizationSelection = useMemo(() => {
    return selectedOrganizations.length === 1 && typeof selectedOrgNumericId === "number" && Number.isFinite(selectedOrgNumericId)
  }, [selectedOrgNumericId, selectedOrganizations.length])

  const intervalPreview = useMemo(() => {
    const n = Math.max(1, Number(intervalValue) || 1)
    const label = n === 1 ? intervalUnit.replace(/s$/, "") : intervalUnit
    return `Check every ${n} ${label}`
  }, [intervalUnit, intervalValue])

  const refresh = useCallback(async (forceFresh = false) => {
    if (!hasSingleOrganizationSelection || !selectedOrgNumericId) {
      setLoading(false)
      setError(null)
      setMonitors([])
      setStateMap({})
      setChecksMap({})
      setChangesMap({})
      setAlertsMap({})
      return
    }
    setLoading(true)
    setError(null)
    try {
      const list = forceFresh
        ? await apiClient.get(
            `/dns-monitoring?page=1&limit=25${selectedOrgNumericId != null ? `&organizationId=${selectedOrgNumericId}` : ""}&_ts=${Date.now()}`,
            undefined,
            true,
          )
        : await apiClient.getDnsMonitors({ page: 1, limit: 25, organizationId: selectedOrgNumericId ?? undefined })
      if (list.error || !list.data?.data) {
        setMonitors([])
        setError(list.error || "Failed to load monitors")
        return
      }
      const rows = list.data.data as DnsMonitor[]
      setMonitors(rows)
      const [stateEntries, checksEntries, changesEntries, alertsEntries] = await Promise.all([
        Promise.all(rows.map(async (m) => [m.id, ((await apiClient.getDnsMonitorState(m.id)).data || m) as DnsMonitor] as const)),
        Promise.all(
          rows.map(async (m) => [m.id, ((await apiClient.getDnsMonitorChecks(m.id, { page: 1, limit: LIVE_RECORD_LIMIT })).data?.data || []) as DnsCheck[]] as const),
        ),
        Promise.all(rows.map(async (m) => {
          const allChanges: DnsChange[] = []
          for (let page = 1; page <= MAX_RECORD_PAGES; page += 1) {
            const res = await apiClient.getDnsMonitorChanges(m.id, { page, limit: LIVE_RECORD_LIMIT })
            const data = (res.data?.data || []) as DnsChange[]
            if (data.length === 0) break
            allChanges.push(...data)
            if (data.length < LIVE_RECORD_LIMIT) break
          }
          return [m.id, allChanges] as const
        })),
        Promise.all(rows.map(async (m) => {
          const allAlerts: DnsAlert[] = []
          for (let page = 1; page <= MAX_RECORD_PAGES; page += 1) {
            const res = await apiClient.getDnsMonitorAlerts(m.id, { page, limit: LIVE_RECORD_LIMIT })
            const data = (res.data?.data || []) as DnsAlert[]
            if (data.length === 0) break
            allAlerts.push(...data)
            if (data.length < LIVE_RECORD_LIMIT) break
          }
          return [m.id, allAlerts] as const
        })),
      ])
      setStateMap(Object.fromEntries(stateEntries))
      setChecksMap(Object.fromEntries(checksEntries))
      setChangesMap(Object.fromEntries(changesEntries))
      setAlertsMap(Object.fromEntries(alertsEntries))
    } catch (e) {
      setMonitors([])
      setError(e instanceof Error ? e.message : "Failed to load monitors")
    } finally {
      setLoading(false)
    }
  }, [hasSingleOrganizationSelection, selectedOrgNumericId])

  useEffect(() => {
    // On organization switch, clear stale rows first and then refetch for the new scope.
    setMonitors([])
    setStateMap({})
    setChecksMap({})
    setChangesMap({})
    setAlertsMap({})
    void refresh(true)
  }, [selectedOrganizations, refresh])

  const fetchMonitorLiveData = useCallback(async (monitorId: number, forceFresh = false) => {
    if (!hasSingleOrganizationSelection) return
    const ts = Date.now()

    const fetchAllChanges = async () => {
      const allChanges: DnsChange[] = []
      for (let page = 1; page <= MAX_RECORD_PAGES; page += 1) {
        const res = forceFresh
          ? await apiClient.get(`/dns-monitoring/${monitorId}/changes?page=${page}&limit=${LIVE_RECORD_LIMIT}&_ts=${ts}`, undefined, true)
          : await apiClient.getDnsMonitorChanges(monitorId, { page, limit: LIVE_RECORD_LIMIT })
        const rows = (res.data?.data || []) as DnsChange[]
        if (rows.length === 0) break
        allChanges.push(...rows)
        if (rows.length < LIVE_RECORD_LIMIT) break
      }
      return allChanges
    }

    const fetchAllAlerts = async () => {
      const allAlerts: DnsAlert[] = []
      for (let page = 1; page <= MAX_RECORD_PAGES; page += 1) {
        const res = forceFresh
          ? await apiClient.get(`/dns-monitoring/${monitorId}/alerts?page=${page}&limit=${LIVE_RECORD_LIMIT}&_ts=${ts}`, undefined, true)
          : await apiClient.getDnsMonitorAlerts(monitorId, { page, limit: LIVE_RECORD_LIMIT })
        const rows = (res.data?.data || []) as DnsAlert[]
        if (rows.length === 0) break
        allAlerts.push(...rows)
        if (rows.length < LIVE_RECORD_LIMIT) break
      }
      return allAlerts
    }

    const [monitorRes, stateRes, checksRes, changesRes, alertsRes] = forceFresh
      ? await Promise.all([
          apiClient.get(`/dns-monitoring/${monitorId}?_ts=${ts}`, undefined, true),
          apiClient.get(`/dns-monitoring/${monitorId}/state?_ts=${ts}`, undefined, true),
          apiClient.get(`/dns-monitoring/${monitorId}/checks?page=1&limit=${LIVE_RECORD_LIMIT}&_ts=${ts}`, undefined, true),
          fetchAllChanges(),
          fetchAllAlerts(),
        ])
      : await Promise.all([
          apiClient.getDnsMonitor(monitorId),
          apiClient.getDnsMonitorState(monitorId),
          apiClient.getDnsMonitorChecks(monitorId, { page: 1, limit: LIVE_RECORD_LIMIT }),
          fetchAllChanges(),
          fetchAllAlerts(),
        ])

    if (monitorRes.data) {
      const monitor = monitorRes.data as DnsMonitor
      setMonitors((prev) => {
        const exists = prev.some((item) => item.id === monitorId)
        if (exists) {
          return prev.map((item) => (item.id === monitorId ? monitor : item))
        }
        return [monitor, ...prev]
      })
    }

    if (stateRes.data) {
      setStateMap((prev) => ({ ...prev, [monitorId]: stateRes.data as DnsMonitor }))
    }

    if (checksRes.data?.data) {
      setChecksMap((prev) => ({
        ...prev,
        [monitorId]: mergeById(prev[monitorId] || [], checksRes.data?.data as DnsCheck[]),
      }))
    }

    setChangesMap((prev) => ({
      ...prev,
      [monitorId]: mergeById(prev[monitorId] || [], changesRes as DnsChange[]),
    }))

    setAlertsMap((prev) => ({
      ...prev,
      [monitorId]: mergeById(prev[monitorId] || [], alertsRes as DnsAlert[]),
    }))
  }, [hasSingleOrganizationSelection])

  useEffect(() => {
    Object.values(autoRunTimerMapRef.current).forEach((timerId) => {
      window.clearInterval(timerId)
    })
    autoRunTimerMapRef.current = {}

    if (!hasSingleOrganizationSelection || monitors.length === 0) {
      return
    }

    monitors.forEach((monitor) => {
      if (monitor.isPaused) return

      const everyMs = intervalToMs(monitor.intervalValue, monitor.intervalUnit)
      const timerId = window.setInterval(async () => {
        if (autoRunInFlightRef.current[monitor.id]) return
        autoRunInFlightRef.current[monitor.id] = true
        try {
          await fetchMonitorLiveData(monitor.id, true)
        } finally {
          autoRunInFlightRef.current[monitor.id] = false
        }
      }, everyMs)

      autoRunTimerMapRef.current[monitor.id] = timerId
    })

    return () => {
      Object.values(autoRunTimerMapRef.current).forEach((timerId) => {
        window.clearInterval(timerId)
      })
      autoRunTimerMapRef.current = {}
    }
  }, [fetchMonitorLiveData, hasSingleOrganizationSelection, monitors])

  const scheduleMonitorRealtimeSync = useCallback((monitorId: number) => {
    window.setTimeout(() => {
      void fetchMonitorLiveData(monitorId, true)
    }, 1000)
    window.setTimeout(() => {
      void fetchMonitorLiveData(monitorId, true)
    }, 2500)
  }, [fetchMonitorLiveData])

  const getMonitorIdFromResponse = (payload: unknown): number | null => {
    if (!payload || typeof payload !== "object") return null
    const candidate = payload as Record<string, unknown>
    const directId = Number(candidate.id)
    if (Number.isFinite(directId) && directId > 0) return directId
    const nested = candidate.data
    if (nested && typeof nested === "object") {
      const nestedId = Number((nested as Record<string, unknown>).id)
      if (Number.isFinite(nestedId) && nestedId > 0) return nestedId
    }
    return null
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return monitors
    return monitors.filter((m) => {
      const recordTypes = safeStringArray(m.recordTypes)
      const resolvers = safeStringArray(m.resolvers)
      return [m.name, m.domain, m.healthStatus, m.resolutionMode, recordTypes.join(" "), resolvers.join(" ")].join(" ").toLowerCase().includes(q)
    })
  }, [monitors, search])

  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedMonitorId(null)
      return
    }
    if (!selectedMonitorId || !filtered.some((item) => item.id === selectedMonitorId)) {
      setSelectedMonitorId(filtered[0]?.id ?? null)
    }
  }, [filtered, selectedMonitorId])

  const selectedMonitor = useMemo(() => {
    if (!selectedMonitorId) return null
    return filtered.find((item) => item.id === selectedMonitorId) ?? null
  }, [filtered, selectedMonitorId])

  const selectedMonitorTargets = useMemo(() => {
    if (!selectedMonitor) return []
    return buildMonitorTargets(
      selectedMonitor,
      checksMap[selectedMonitor.id] || [],
      changesMap[selectedMonitor.id] || [],
    )
  }, [changesMap, checksMap, selectedMonitor])

  const selectedMonitorEventLogs = useMemo(() => {
    if (!selectedMonitor) return []
    return buildWarningErrorLogs(
      selectedMonitor,
      changesMap[selectedMonitor.id] || [],
      checksMap[selectedMonitor.id] || [],
    )
  }, [changesMap, checksMap, selectedMonitor])

  const selectedMonitorState = useMemo(() => {
    if (!selectedMonitor) return null
    return stateMap[selectedMonitor.id] || selectedMonitor
  }, [selectedMonitor, stateMap])

  const stats = useMemo(() => {
    const totalChecks = monitors.reduce((a, m) => a + (Number(m.totalChecks) || 0), 0)
    const avgSuccess = monitors.length ? (monitors.reduce((a, m) => a + (m.successRate || 0), 0) / monitors.length).toFixed(1) : "0.0"
    const latRows = monitors.filter((m) => typeof m.lastLatencyMs === "number")
    const avgLatency = latRows.length ? (latRows.reduce((a, m) => a + Number(m.lastLatencyMs || 0), 0) / latRows.length).toFixed(1) : "0.0"
    const latest = [...monitors].sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))[0]
    return [
      { label: "Total checks", value: totalChecks.toLocaleString("en-GB") },
      { label: "Success Rate", value: `${avgSuccess}%` },
      { label: "Average Latency", value: `${avgLatency} ms` },
      { label: "Updated", value: relTime(latest?.updated_at) },
    ]
  }, [monitors])

  const summary = useMemo(() => {
    const running = monitors.filter((m) => !m.isPaused).length
    const paused = monitors.filter((m) => m.isPaused).length
    const errors = monitors.filter((m) => m.healthStatus === "error").length
    return [
      { label: "Monitors", value: String(monitors.length) },
      { label: "Running", value: String(running) },
      { label: "Paused", value: String(paused) },
      { label: "Errors", value: String(errors) },
    ]
  }, [monitors])

  const onCreateOrUpdate = async () => {
    if (!hasSingleOrganizationSelection || !selectedOrgNumericId) {
      return setError("Select exactly one organization to manage DNS monitors")
    }
    if (!selectedOrgNumericId) return setError("Select an organization first")
    if (!domain.trim()) return setError("Domain is required")
    if (selectedRecordTypes.length === 0) return setError("Select at least one record type")
    setIsSavingMonitor(true)
    setError(null)
    const resolvers = resolversText
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean)
      .map((x) => x.replace(/^[a-z]+:\/\//i, "").replace(/:\d+$/, ""))
    const trimmedDomain = domain.trim().toLowerCase()
    const payload = {
      organizationId: selectedOrgNumericId,
      name: monitorName.trim() || trimmedDomain,
      domain: trimmedDomain,
      recordTypes: selectedRecordTypes,
      resolutionMode,
      resolvers,
      intervalValue: Math.max(1, Number(intervalValue) || 1),
      intervalUnit,
      timeoutSeconds: Math.max(1, Number(timeoutSeconds) || 1),
    }
    try {
      const res = editingMonitorId ? await apiClient.updateDnsMonitor(editingMonitorId, payload) : await apiClient.createDnsMonitor(payload)
      if (res.error) return setError(res.error)
      onCancelEdit()
      if (editingMonitorId) {
        await fetchMonitorLiveData(editingMonitorId, true)
        scheduleMonitorRealtimeSync(editingMonitorId)
      } else {
        const createdMonitorId = getMonitorIdFromResponse(res.data)
        if (createdMonitorId) {
          const runRes = await apiClient.runDnsMonitorNow(createdMonitorId)
          if (runRes.error) {
            setError(runRes.error)
          }
          await fetchMonitorLiveData(createdMonitorId, true)
          scheduleMonitorRealtimeSync(createdMonitorId)
          window.setTimeout(() => {
            void refresh(true)
          }, 1800)
        } else {
          await refresh(true)
          // Fallback for APIs that don't return created ID.
          window.setTimeout(() => {
            void refresh(true)
          }, 1200)
        }
      }
    } finally {
      setIsSavingMonitor(false)
    }
  }

  const onEdit = async (id: number) => {
    if (!hasSingleOrganizationSelection) return
    setActiveActionByMonitor((prev) => ({ ...prev, [id]: "edit" }))
    try {
      const response = await apiClient.getDnsMonitor(id)
      if (response.error || !response.data) return setError(response.error || "Failed to load monitor")
      const m = response.data as DnsMonitor
      setEditingMonitorId(id)
      setMonitorName(m.name?.trim() || "")
      setDomain(m.domain || "")
      setResolversText((m.resolvers || []).join("\n"))
      setResolutionMode((m.resolutionMode || "recursive") as "recursive" | "authoritative" | "both")
      setIntervalValue(String(m.intervalValue || 1))
      setIntervalUnit((m.intervalUnit || "seconds") as "seconds" | "minutes" | "hours")
      setTimeoutSeconds(String(m.timeoutSeconds || 5))
      setSelectedRecordTypes(m.recordTypes?.length ? m.recordTypes : [])
      setIsMonitorDialogOpen(true)
    } finally {
      setActiveActionByMonitor((prev) => ({ ...prev, [id]: null }))
    }
  }

  const onTogglePause = async (id: number, isPaused: boolean) => {
    if (!hasSingleOrganizationSelection) return
    const action = isPaused ? "resume" : "pause"
    setActiveActionByMonitor((prev) => ({ ...prev, [id]: action }))
    try {
      const res = isPaused ? await apiClient.resumeDnsMonitor(id) : await apiClient.pauseDnsMonitor(id)
      if (res.error) return setError(res.error)
      await fetchMonitorLiveData(id, true)
    } finally {
      setActiveActionByMonitor((prev) => ({ ...prev, [id]: null }))
    }
  }

  const onDelete = async (id: number) => {
    if (!hasSingleOrganizationSelection) return
    setActiveActionByMonitor((prev) => ({ ...prev, [id]: "delete" }))
    try {
      const res = await apiClient.deleteDnsMonitor(id)
      if (res.error) return setError(res.error)
      setMonitors((prev) => prev.filter((item) => item.id !== id))
      setStateMap((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      setChecksMap((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      setChangesMap((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      setAlertsMap((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      await refresh(true)
      window.setTimeout(() => {
        void refresh(true)
      }, 1200)
    } finally {
      setActiveActionByMonitor((prev) => ({ ...prev, [id]: null }))
    }
  }

  const onCancelEdit = () => {
    setEditingMonitorId(null)
    setMonitorName("")
    setDomain("")
    setResolversText("")
    setResolutionMode("recursive")
    setIntervalValue("5")
    setIntervalUnit("seconds")
    setTimeoutSeconds("5")
    setSelectedRecordTypes([])
    setIsMonitorDialogOpen(false)
  }

  const onOpenCreateMonitorDialog = () => {
    setEditingMonitorId(null)
    setMonitorName("")
    setDomain("")
    setResolversText("")
    setResolutionMode("recursive")
    setIntervalValue("5")
    setIntervalUnit("seconds")
    setTimeoutSeconds("5")
    setSelectedRecordTypes([])
    setIsMonitorDialogOpen(true)
  }

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-(--sidebar-offset,16rem) transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex min-h-0 flex-1 flex-col p-4 sm:p-6">
          <div className="w-full space-y-6">
            <section className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-3xl font-bold">DNS Monitoring</h1>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Create monitors, run checks, and review DNS drift or alert activity.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">
                    {hasSingleOrganizationSelection ? (selectedOrganizationName || `Org #${selectedOrgNumericId}`) : "Select one organization"}
                  </Badge>
                  <Button
                    type="button"
                    className="cursor-pointer"
                    disabled={!hasSingleOrganizationSelection}
                    onClick={onOpenCreateMonitorDialog}
                  >
                    {editingMonitorId ? "Create another monitor" : "Create monitor"}
                  </Button>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {loading
                  ? Array.from({ length: 4 }).map((_, index) => (
                      <Card key={`stats-loader-${index}`}>
                        <CardContent className="space-y-2 pt-5">
                          <Skeleton className="h-3 w-24" />
                          <Skeleton className="h-8 w-28" />
                        </CardContent>
                      </Card>
                    ))
                  : stats.map((item) => (
                      <Card key={item.label}>
                        <CardContent className="pt-4 pb-4">
                          <p className="text-xs uppercase tracking-wide text-muted-foreground">{item.label}</p>
                          <p className="mt-1 text-2xl font-semibold leading-none">{item.value}</p>
                        </CardContent>
                      </Card>
                    ))}
              </div>
            </section>

            {error ? (
              <Card className="border-rose-500/40">
                <CardContent className="flex items-center gap-2 pt-6 text-sm text-rose-400">
                  <AlertTriangle className="h-4 w-4" />
                  {error}
                </CardContent>
              </Card>
            ) : null}

            {!hasSingleOrganizationSelection ? (
              <Card className="border-amber-500/40">
                <CardContent className="flex items-center gap-2 pt-6 text-sm text-amber-300">
                  <ShieldAlert className="h-4 w-4" />
                  Select exactly one organization from the header to manage DNS monitors.
                </CardContent>
              </Card>
            ) : null}

            <section className="space-y-4">
              <Card>
                <CardContent className="grid gap-3 pt-6 lg:grid-cols-[1fr_auto] lg:items-center">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="search"
                      className="pl-9"
                      placeholder="Search domain, resolver, status, record type"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {summary.map((item) => (
                      <Badge key={item.label} variant="outline">
                        {item.label}: {item.value}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {loading ? (
                <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
                  <Card>
                    <CardHeader className="pb-3">
                      <Skeleton className="h-5 w-36" />
                      <Skeleton className="h-3 w-52" />
                    </CardHeader>
                    <CardContent className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
                      {Array.from({ length: 6 }).map((_, index) => (
                        <div key={`registry-loader-${index}`} className="rounded-lg border px-3 py-2">
                          <Skeleton className="h-4 w-40" />
                          <Skeleton className="mt-2 h-3 w-52" />
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card className="gap-4 py-0 shadow-sm">
                    <CardContent className="space-y-4 p-4 pt-6">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-2">
                          <Skeleton className="h-5 w-32" />
                          <Skeleton className="h-3 w-40" />
                        </div>
                        <Skeleton className="h-6 w-20 rounded-full" />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {Array.from({ length: 6 }).map((_, idx) => (
                          <Skeleton key={`chip-loader-${idx}`} className="h-6 w-24 rounded-full" />
                        ))}
                      </div>
                      <div className="flex gap-2">
                        {Array.from({ length: 3 }).map((_, idx) => (
                          <Skeleton key={`btn-loader-${idx}`} className="h-9 w-20 rounded-md" />
                        ))}
                      </div>
                      <div className="space-y-2">
                        {Array.from({ length: 2 }).map((_, targetIdx) => (
                          <div key={`target-loader-${targetIdx}`} className="rounded-lg border bg-muted/40 p-3">
                            <Skeleton className="h-4 w-56" />
                            <Skeleton className="mt-3 h-3 w-full" />
                            <Skeleton className="mt-2 h-3 w-4/5" />
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ) : null}

              {!loading && filtered.length === 0 ? (
                <Card>
                  <CardContent className="pt-6 text-sm text-muted-foreground">No DNS monitors found.</CardContent>
                </Card>
              ) : null}

              {!loading && filtered.length > 0 ? (
                <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">Monitor Registry</CardTitle>
                      <CardDescription>Select a monitor to inspect record targets and activity logs.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {filtered.map((m, idx) => {
                        const state = stateMap[m.id] || m
                        const isSelected = selectedMonitorId === m.id
                        const monitorRecordTypes = safeStringArray(m.recordTypes)
                        const monitorKey = `monitor-${m.id ?? "unknown"}-${m.domain ?? "domain"}-${idx}`
                        return (
                          <button
                            key={monitorKey}
                            type="button"
                            onClick={() => setSelectedMonitorId(m.id)}
                            className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                              isSelected ? "border-primary bg-primary/10" : "border-border hover:bg-muted/40"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium">{getMonitorDisplayName(m)}</p>
                                <p className="truncate text-xs text-muted-foreground">{m.domain}</p>
                              </div>
                              <Badge variant="outline" className={statusBadgeClass(state.healthStatus)}>
                                {state.healthStatus}
                              </Badge>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {monitorRecordTypes.join(", ")} · next {relTime(state.nextCheckAt || null)}
                            </p>
                          </button>
                        )
                      })}
                    </CardContent>
                  </Card>

                  {selectedMonitor && selectedMonitorState ? (
                    <Card className="gap-4 py-0 shadow-sm">
                      <CardContent className="space-y-4 p-4 pt-6">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <CardTitle className="text-lg">{getMonitorDisplayName(selectedMonitor)}</CardTitle>
                            <CardDescription className="mt-1">{selectedMonitor.domain}</CardDescription>
                          </div>
                          <Badge
                            variant="outline"
                            className={statusBadgeClass(selectedMonitorState.healthStatus)}
                          >
                            {selectedMonitorState.healthStatus}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Badge variant="outline" className="font-normal">
                            {safeStringArray(selectedMonitor.recordTypes).join(", ")}
                          </Badge>
                          <Badge variant="outline" className="font-normal">
                            {selectedMonitor.resolutionMode} mode
                          </Badge>
                          <Badge variant="outline" className="font-normal">
                            {safeStringArray(selectedMonitor.resolvers).length} resolvers
                          </Badge>
                          <Badge variant="outline" className="font-normal">
                            Check every {formatIntervalLabel(selectedMonitor.intervalValue, selectedMonitor.intervalUnit)}
                          </Badge>
                          <Badge variant="outline" className="font-normal">
                            {Math.max(1, Number(selectedMonitor.timeoutSeconds) || 1)}s timeout
                          </Badge>
                          <Badge variant="outline" className="font-normal">
                            {(Number(selectedMonitor.totalChecks) || 0).toLocaleString("en-GB")} checks
                          </Badge>
                          <Badge variant="outline" className="font-normal">
                            {selectedMonitor.successRate.toFixed(1)}% success
                          </Badge>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {safeStringArray(selectedMonitor.resolvers).map((resolver, idx) => (
                            <Badge key={`${selectedMonitor.id}-resolver-${idx}`} variant="outline" className="font-normal">
                              {formatResolverChip(resolver)}
                            </Badge>
                          ))}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="cursor-pointer"
                            disabled={Boolean(activeActionByMonitor[selectedMonitor.id])}
                            onClick={() => void onEdit(selectedMonitor.id)}
                          >
                            {activeActionByMonitor[selectedMonitor.id] === "edit" ? (
                              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                            ) : null}
                            Edit
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            className="cursor-pointer"
                            disabled={Boolean(activeActionByMonitor[selectedMonitor.id])}
                            onClick={() => void onTogglePause(selectedMonitor.id, selectedMonitor.isPaused)}
                          >
                            {activeActionByMonitor[selectedMonitor.id] === "pause" || activeActionByMonitor[selectedMonitor.id] === "resume" ? (
                              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                            ) : null}
                            {selectedMonitor.isPaused ? "Resume" : "Pause"}
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            className="cursor-pointer"
                            disabled={Boolean(activeActionByMonitor[selectedMonitor.id])}
                            onClick={() => void onDelete(selectedMonitor.id)}
                          >
                            {activeActionByMonitor[selectedMonitor.id] === "delete" ? (
                              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                            ) : null}
                            Delete
                          </Button>
                        </div>

                        <div className="grid gap-2">
                          {selectedMonitorTargets.length === 0 ? (
                            <div className="rounded-lg border border-dashed px-5 py-6 text-center text-sm text-muted-foreground">
                              No target results yet.
                            </div>
                          ) : (
                            selectedMonitorTargets.map((target) => (
                              <div
                                key={target.key}
                                className={cn("rounded-lg border p-3", targetCardClass(target.status, target.lastChanged))}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <p className="min-w-0 pr-2 text-sm font-semibold leading-snug">
                                    {target.recordType} via {target.server}
                                  </p>
                                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                                    <Badge variant="outline" className={statusBadgeClass(target.status)}>
                                      {formatStatusLabel(target.status)}
                                    </Badge>
                                    <span className="text-[10px] leading-none text-muted-foreground">
                                      {typeof target.latencyMs === "number" ? `${target.latencyMs.toFixed(1)} ms` : "n/a"}
                                    </span>
                                  </div>
                                </div>
                                <div className="mt-1 space-y-1">
                                  <p className="text-xs leading-relaxed text-muted-foreground">
                                    {target.source} · {target.serverAddress} · {relTime(target.lastChecked)} · rcode{" "}
                                    {target.lastRcode || "n/a"}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {target.lastChanged ? `answer changed ${relTime(target.lastChanged)}` : "baseline stable"}
                                  </p>
                                  <p className="break-all text-xs leading-relaxed text-foreground">
                                    {target.answers.length > 0
                                      ? target.answers.slice(0, 6).join(" | ")
                                      : target.lastError || "No answers captured yet"}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    First seen: {formatDateTime(target.firstSeen)} · Last status change:{" "}
                                    {formatDateTime(target.lastStatusChange)}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    Last success: {formatDateTime(target.lastSuccessAt)} · Last failure:{" "}
                                    {formatDateTime(target.lastFailureAt)}
                                  </p>
                                  <DnsTargetAlertPanel target={target} />
                                </div>
                              </div>
                            ))
                          )}
                        </div>

                        <div className="grid gap-2">
                          {selectedMonitorEventLogs.length === 0 ? (
                            <div className="rounded-lg border border-dashed px-5 py-6 text-center text-sm text-muted-foreground">
                              No warnings or errors yet for this monitor.
                            </div>
                          ) : (
                            selectedMonitorEventLogs.map((log, index) => (
                              <div
                                key={`${log.time}|${log.level}|${index}`}
                                className={cn("rounded-lg border p-3", logPanelClass(log.level))}
                              >
                                <p className={cn("text-xs font-medium", logLevelHeaderClass(log.level))}>
                                  {log.level.toUpperCase()} · {relTime(log.time)}
                                </p>
                                <p className="mt-1 text-sm leading-relaxed text-foreground">{log.message}</p>
                              </div>
                            ))
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ) : null}
                </div>
              ) : null}
            </section>

            <Dialog
              open={isMonitorDialogOpen}
              onOpenChange={(open) => {
                if (!open) {
                  onCancelEdit()
                  return
                }
                setIsMonitorDialogOpen(true)
              }}
            >
              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                  <DialogTitle>{editingMonitorId ? "Edit DNS monitor" : "Create DNS monitor"}</DialogTitle>
                  <DialogDescription>
                    {hasSingleOrganizationSelection
                      ? `Organization: ${selectedOrganizationName || `#${selectedOrgNumericId}`}`
                      : "Select one organization from the header to continue."}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">Monitor name</label>
                    <Input
                      value={monitorName}
                      onChange={(e) => setMonitorName(e.target.value)}
                      placeholder="Primary public DNS"
                      disabled={!hasSingleOrganizationSelection}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">Domain or IP</label>
                    <Input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="example.com" disabled={!hasSingleOrganizationSelection} />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground">Resolution mode</label>
                      <Select value={resolutionMode} onValueChange={(value) => setResolutionMode(value as "recursive" | "authoritative" | "both")} disabled={!hasSingleOrganizationSelection}>
                        <SelectTrigger className="w-full cursor-pointer" aria-disabled={!hasSingleOrganizationSelection}>
                          <SelectValue placeholder="Select resolution mode" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="recursive">Recursive</SelectItem>
                          <SelectItem value="authoritative">Authoritative</SelectItem>
                          <SelectItem value="both">Both</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground">Timeout (seconds)</label>
                      <Input type="number" min={1} value={timeoutSeconds} onChange={(e) => setTimeoutSeconds(e.target.value)} disabled={!hasSingleOrganizationSelection} />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">Resolvers (one per line)</label>
                    <Textarea value={resolversText} onChange={(e) => setResolversText(e.target.value)} className="min-h-24" disabled={!hasSingleOrganizationSelection} />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground">Interval value</label>
                      <Input type="number" min={1} value={intervalValue} onChange={(e) => setIntervalValue(e.target.value)} disabled={!hasSingleOrganizationSelection} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground">Interval unit</label>
                      <Select value={intervalUnit} onValueChange={(value) => setIntervalUnit(value as "seconds" | "minutes" | "hours")} disabled={!hasSingleOrganizationSelection}>
                        <SelectTrigger className="w-full cursor-pointer" aria-disabled={!hasSingleOrganizationSelection}>
                          <SelectValue placeholder="Select unit" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="seconds">Seconds</SelectItem>
                          <SelectItem value="minutes">Minutes</SelectItem>
                          <SelectItem value="hours">Hours</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground">{intervalPreview}</p>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-muted-foreground">Record types</label>
                      <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setSelectedRecordTypes(RECORD_TYPES)} disabled={!hasSingleOrganizationSelection}>
                        Select all
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {RECORD_TYPES.map((type) => {
                        const selected = selectedRecordTypes.includes(type)
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setSelectedRecordTypes((prev) => (prev.includes(type) ? prev.filter((x) => x !== type) : [...prev, type]))}
                            disabled={!hasSingleOrganizationSelection}
                            className={`rounded-md border px-3 py-2 text-left text-sm transition-colors ${
                              selected ? "border-primary bg-primary/10 text-foreground" : "border-border bg-background text-muted-foreground hover:bg-muted/40"
                            }`}
                          >
                            {type}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                <DialogFooter className="gap-2">
                  <Button type="button" variant="outline" onClick={onCancelEdit}>
                    Cancel
                  </Button>
                  <Button type="button" disabled={isSavingMonitor || !hasSingleOrganizationSelection} onClick={() => void onCreateOrUpdate()}>
                    {isSavingMonitor ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    {editingMonitorId ? "Save changes" : "Create monitor"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </main>
      </div>
    </div>
  )
}
