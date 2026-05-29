"use client"

export type DnsMonitor = {
  id: number
  name?: string | null
  domain: string
  organizationId: number | null
  recordTypes: string[]
  resolutionMode: "recursive" | "authoritative" | "both"
  resolvers: string[]
  intervalValue?: number | null
  intervalUnit?: "seconds" | "minutes" | "hours" | null
  timeoutSeconds: number
  isPaused: boolean
  healthStatus: "healthy" | "warning" | "error" | "unknown"
  successRate?: number | null
  lastLatencyMs: number | null
  lastResolverUsed?: string | null
  totalChecks: number
  lastCheckAt: string | null
  nextCheckAt?: string | null
  lastError?: string | null
  notificationEmail?: string | null
  created_at?: string
  updated_at: string
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NOTIFICATION_EMAIL_MAX_LENGTH = 255

/** Matches drp-be CreateDnsMonitorDto domain/host validation. */
export const DNS_MONITOR_DOMAIN_PATTERN = /^[a-zA-Z0-9.-]+$/

export const DNS_INTERVAL_LIMITS = {
  seconds: { min: 5, max: 86400 },
  minutes: { min: 1, max: 1440 },
  hours: { min: 1, max: 24 },
} as const

export function isValidNotificationEmail(value: string): boolean {
  const trimmed = value.trim()
  return trimmed.length > 0 && trimmed.length <= NOTIFICATION_EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(trimmed)
}

/** Trim for form display; backend stores lowercase. */
export function formatNotificationEmailForDisplay(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : ""
}

export function hasDnsChangeNotifications(monitor: Pick<DnsMonitor, "notificationEmail">): boolean {
  return Boolean(formatNotificationEmailForDisplay(monitor.notificationEmail))
}

/** Empty input → null; non-empty must be valid email (caller validates). */
export function normalizeNotificationEmailForApi(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  return trimmed.toLowerCase()
}

export function isValidDnsMonitorDomain(value: string): boolean {
  const trimmed = value.trim()
  return trimmed.length > 0 && trimmed.length <= 255 && DNS_MONITOR_DOMAIN_PATTERN.test(trimmed)
}

export function normalizeDomainForApi(value: string): string {
  return value.trim().toLowerCase()
}

export function parseResolversText(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

export function formatResolversForForm(resolvers: string[] | null | undefined): string {
  return safeStringArray(resolvers).join("\n")
}

/** Pass resolver lines through; drp-be normalizes to udp://host:port or tcp://host:port. */
export function normalizeResolversForApi(text: string): string[] {
  return parseResolversText(text)
}

export function requiresDnsResolvers(resolutionMode: DnsMonitor["resolutionMode"]): boolean {
  return resolutionMode === "recursive" || resolutionMode === "both"
}

export function clampIntervalForApi(
  value: number,
  unit: DnsIntervalUnit,
): { value: number; unit: DnsIntervalUnit } {
  const limits = DNS_INTERVAL_LIMITS[unit]
  const numeric = Math.floor(Number(value)) || limits.min
  return { value: Math.min(limits.max, Math.max(limits.min, numeric)), unit }
}

/** drp-be accepts 500ms–60000ms per query; stored as whole seconds. */
export function clampTimeoutSecondsForApi(value: number): number {
  const seconds = Math.max(1, Math.floor(Number(value)) || 1)
  const timeoutMs = Math.min(60000, Math.max(500, seconds * 1000))
  return Math.ceil(timeoutMs / 1000)
}

export function getIntervalInputBounds(unit: DnsIntervalUnit) {
  return DNS_INTERVAL_LIMITS[unit]
}

export type DnsMonitorFormInput = {
  domain: string
  resolversText: string
  resolutionMode: DnsMonitor["resolutionMode"]
  intervalValue: string
  intervalUnit: DnsIntervalUnit
  timeoutSeconds: string
  selectedRecordTypes: string[]
  notificationEmail: string
}

export function validateDnsMonitorForm(input: DnsMonitorFormInput): string | null {
  if (!isValidDnsMonitorDomain(input.domain)) {
    return "Enter a valid domain (letters, numbers, dots, and hyphens only)."
  }
  if (input.selectedRecordTypes.length === 0) {
    return "Select at least one record type."
  }
  const trimmedNotificationEmail = input.notificationEmail.trim()
  if (trimmedNotificationEmail && !isValidNotificationEmail(trimmedNotificationEmail)) {
    return "Enter a valid notification email (max 255 characters) or leave the field empty."
  }
  if (requiresDnsResolvers(input.resolutionMode) && normalizeResolversForApi(input.resolversText).length === 0) {
    return "At least one resolver is required for recursive or both resolution mode."
  }
  const interval = clampIntervalForApi(Number(input.intervalValue), input.intervalUnit)
  const limits = DNS_INTERVAL_LIMITS[input.intervalUnit]
  if (interval.value < limits.min || interval.value > limits.max) {
    return `Check interval must be between ${limits.min} and ${limits.max} ${input.intervalUnit}.`
  }
  const timeout = clampTimeoutSecondsForApi(Number(input.timeoutSeconds))
  if (timeout < 1) {
    return "Timeout must be at least 1 second."
  }
  return null
}

export function buildDnsMonitorApiPayload(
  organizationId: number,
  input: DnsMonitorFormInput & { monitorName: string },
): {
  organizationId: number
  name: string
  domain: string
  recordTypes: string[]
  resolutionMode: DnsMonitor["resolutionMode"]
  resolvers: string[]
  intervalValue: number
  intervalUnit: DnsMonitor["intervalUnit"]
  timeoutSeconds: number
  notificationEmail: string | null
} {
  const domain = normalizeDomainForApi(input.domain)
  const interval = clampIntervalForApi(Number(input.intervalValue), input.intervalUnit)
  return {
    organizationId,
    name: input.monitorName.trim() || domain,
    domain,
    recordTypes: input.selectedRecordTypes,
    resolutionMode: input.resolutionMode,
    resolvers: normalizeResolversForApi(input.resolversText),
    intervalValue: interval.value,
    intervalUnit: interval.unit,
    timeoutSeconds: clampTimeoutSecondsForApi(Number(input.timeoutSeconds)),
    notificationEmail: normalizeNotificationEmailForApi(input.notificationEmail),
  }
}

export type DnsCheck = {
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

export type DnsChange = {
  id: number
  checkId?: number
  changeType: "ADDED" | "MODIFIED" | "REMOVED"
  recordType: string
  recordKey?: string
  oldRecord: Record<string, unknown> | null
  newRecord: Record<string, unknown> | null
  created_at: string
}

export type DnsAlert = {
  id: number
  level: "info" | "warning" | "critical"
  message: string
  metadata?: Record<string, unknown> | null
  created_at: string
}

export const RECORD_TYPES = ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA", "CAA", "SRV", "PTR"]
export const LIVE_RECORD_LIMIT = 200
export const MAX_RECORD_PAGES = 50

export const relTime = (value?: string | null) => {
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

export type DnsIntervalUnit = "seconds" | "minutes" | "hours"

export function normalizeDnsIntervalUnit(unit: string | null | undefined): DnsIntervalUnit {
  const u = typeof unit === "string" ? unit.trim().toLowerCase() : ""
  if (u === "hours" || u === "hour") return "hours"
  if (u === "minutes" || u === "minute") return "minutes"
  if (u === "seconds" || u === "second") return "seconds"
  return "seconds"
}

export const intervalToMs = (
  value: number | null | undefined,
  unit: DnsIntervalUnit | string | null | undefined,
) => {
  const normalizedValue = Math.max(1, Number(value) || 1)
  const normalizedUnit = normalizeDnsIntervalUnit(unit)
  if (normalizedUnit === "hours") return normalizedValue * 60 * 60 * 1000
  if (normalizedUnit === "minutes") return normalizedValue * 60 * 1000
  return normalizedValue * 1000
}

export const formatIntervalLabel = (
  value: number | null | undefined,
  unit: DnsIntervalUnit | string | null | undefined,
) => {
  const normalizedValue = Math.max(1, Number(value) || 1)
  const normalizedUnit = normalizeDnsIntervalUnit(unit)
  const label = normalizedValue === 1 ? normalizedUnit.replace(/s$/, "") : normalizedUnit
  return `${normalizedValue} ${label}`
}

/** Success rate for display; API may omit until the first completed check. */
export function formatDnsSuccessRate(value: number | null | undefined): string {
  const n = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(n)) return "—"
  return `${n.toFixed(1)}%`
}

export const formatResolverChip = (resolver: string) => {
  const trimmed = resolver.trim()
  if (!trimmed) return "-"
  if (/^[a-z]+:\/\//i.test(trimmed)) return trimmed
  if (trimmed.includes(":")) return `udp://${trimmed}`
  return `udp://${trimmed}:53`
}

export const safeStringArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []

export const mergeById = <T extends { id: number }>(existing: T[], incoming: T[]) => {
  const byId = new Map<number, T>()
  existing.forEach((item) => byId.set(item.id, item))
  incoming.forEach((item) => byId.set(item.id, item))
  return Array.from(byId.values()).sort((a, b) => b.id - a.id)
}

export const formatDateTime = (value?: string | null) => {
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

export const statusBadgeClass = (status?: string) => {
  if (status === "healthy") return "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
  if (status === "warning") return "border-amber-500/40 bg-amber-500/10 text-amber-400"
  if (status === "error") return "border-rose-500/40 bg-rose-500/10 text-rose-400"
  if (status === "paused") return "border-slate-500/40 bg-slate-500/10 text-slate-300"
  return "border-slate-500/40 bg-slate-500/10 text-slate-300"
}

export const formatStatusLabel = (status?: string) => (status || "unknown").toUpperCase()

export const targetCardClass = (status?: string, lastChanged?: string | null) => {
  if (status === "error") return "border-rose-500/40 bg-rose-500/5"
  if (status === "warning" || lastChanged) return "border-amber-500/40 bg-amber-500/5"
  return "border-border bg-muted/40"
}

const shouldShowTargetAlert = (target: Pick<DnsTargetView, "lastChanged" | "status">) =>
  Boolean(target.lastChanged) || target.status === "warning" || target.status === "error"

export type DnsTargetAlert = {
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

export type DnsRecordChangeView = {
  type: "added" | "modified" | "removed"
  recordType: string
  detail: string
  detectedAt?: string | null
}

export type DnsTargetView = {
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

export type ActivityLogView = {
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

export const getMonitorDisplayName = (monitor: Pick<DnsMonitor, "name" | "domain">) => {
  const name = typeof monitor.name === "string" ? monitor.name.trim() : ""
  if (name) return name
  const domain = typeof monitor.domain === "string" ? monitor.domain.trim() : ""
  return domain ? monitorLabel(domain) : "Monitor"
}

export const logPanelClass = (level?: string) => {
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

export const buildDnsRecordChanges = (beforeValues: string[], nowValues: string[], fallbackType: string): DnsRecordChangeView[] => {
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

export const changeCardClass = (type: DnsRecordChangeView["type"]) => {
  if (type === "added") return "border-l-emerald-500 bg-emerald-500/10"
  if (type === "removed") return "border-l-rose-500 bg-rose-500/10"
  return "border-l-amber-500 bg-amber-500/10"
}

export const changePillClass = (type: DnsRecordChangeView["type"]) => {
  if (type === "added") return "bg-emerald-500/15 text-emerald-400"
  if (type === "removed") return "bg-rose-500/15 text-rose-400"
  return "bg-amber-500/15 text-amber-400"
}

export const buildMonitorTargets = (monitor: DnsMonitor, checks: DnsCheck[], changes: DnsChange[]): DnsTargetView[] => {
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

export const logLevelHeaderClass = (level?: string) => {
  if (level === "critical" || level === "error") return "text-rose-400"
  if (level === "warning") return "text-amber-400"
  return "text-muted-foreground"
}

export const buildWarningErrorLogs = (monitor: DnsMonitor, changes: DnsChange[], checks: DnsCheck[]): ActivityLogView[] => {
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
