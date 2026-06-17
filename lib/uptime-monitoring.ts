"use client"

import type { UptimeMonitorUpdatedPayload } from "@/types/uptime-monitor-socket"

const NOTIFICATION_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NOTIFICATION_EMAIL_MAX_LENGTH = 255

export function formatNotificationEmailForDisplay(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : ""
}

export function normalizeNotificationEmailForApi(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  return trimmed.toLowerCase()
}

function isValidNotificationEmail(value: string): boolean {
  const trimmed = value.trim()
  return trimmed.length > 0 && trimmed.length <= NOTIFICATION_EMAIL_MAX_LENGTH && NOTIFICATION_EMAIL_PATTERN.test(trimmed)
}

export type UptimeMonitorType = "http" | "ping"
export type UptimeMonitorStatus = "up" | "down" | "pending" | "paused" | "warning"

export type UptimeAlertingRules = {
  down?: { threshold_duration_seconds?: number }
  latency_warning?: {
    threshold?: number
    threshold_duration_seconds?: number
  }
  ssl_expiry_warning?: { threshold?: number }
}

export type UptimeWebsiteOption = {
  id: string
  label: string
  url: string
}

export type UptimeMonitor = {
  id: number
  organizationId: number
  name: string | null
  type: UptimeMonitorType
  target: string
  interval: number
  config: Record<string, unknown> | null
  alerting_rules?: UptimeAlertingRules | null
  ccMonitorUuid: string
  status: UptimeMonitorStatus
  isPaused: boolean
  lastCheckedAt: string | null
  lastError: string | null
  linkedAssetType: string | null
  linkedAssetId: string | null
  notificationEmail: string | null
  created_at?: string
  updated_at?: string
}

export type UptimeConfigSchemaDefaults = {
  config: Record<string, unknown>
  alerting_rules: UptimeAlertingRules
}

export type UptimeMonitorFormInput = {
  name: string
  target: string
  linkedWebsiteId: string
  interval: string
  notificationEmail: string
  timeout: string
  retries: string
  retryInterval: string
  maxRedirects: string
  checkCertExpiry: boolean
  ignoreTlsErrors: boolean
  acceptedStatusCodes: string[]
  downThresholdDurationMinutes: string
  latencyWarningThresholdMs: string
  latencyWarningDurationMinutes: string
  sslExpiryWarningDays: string
}

export const UPTIME_ACCEPTED_STATUS_CODE_OPTIONS = ["2XX", "3XX", "4XX", "5XX"] as const

export const UPTIME_CONFIG_DEFAULTS = {
  timeout: 16,
  retries: 3,
  retry_interval: 60,
  max_redirects: 10,
  high_latency_threshold: 1000,
  check_cert_expiry: true,
  ignore_tls_errors: false,
  accepted_status_codes: ["2XX"] as string[],
} as const

export const UPTIME_ALERTING_DEFAULTS = {
  down_threshold_duration_seconds: 300,
  latency_warning_threshold_ms: 1200,
  latency_warning_duration_seconds: 600,
  ssl_expiry_warning_days: 30,
} as const

export function secondsToAlertingMinutes(seconds: number): string {
  const n = Number(seconds)
  if (!Number.isFinite(n) || n <= 0) return "5"
  const minutes = n / 60
  if (minutes >= 1 && Number.isInteger(minutes)) return String(minutes)
  if (minutes >= 1) return String(Math.round(minutes))
  return "1"
}

export function alertingMinutesToSeconds(raw: string, fallbackSeconds: number): number {
  const minutes = Number(raw)
  if (!Number.isFinite(minutes) || minutes < 1) {
    const fallback = Math.floor(Number(fallbackSeconds))
    return Number.isFinite(fallback) && fallback >= 60
      ? fallback
      : UPTIME_ALERTING_DEFAULTS.down_threshold_duration_seconds
  }
  return Math.round(minutes * 60)
}

export type UptimeAnalyticsSummary = {
  total_checks: number
  uptime_percentage: number
  avg_latency: number
  incidents_count: number
}

export type UptimeHeartbeatBucket = {
  bucket: number
  status: string
  total_checks: number
  up_checks: number
  avg_latency: number
  timestamp: string
}

export type UptimeRecentLog = {
  id?: string
  timestamp: string
  is_up: boolean
  high_latency?: boolean
  latency_ms: number
  status_code: number | null
  ssl_status: string | null
  error_msg?: string | null
}

/** Grouped incident window from GET .../logs → incidents[] */
export type UptimeGroupedIncident = {
  id: string
  start_time: string
  end_time: string
  duration_seconds: number
  duration_formatted: string
  type: "down" | "warning"
  checks_count: number
  avg_latency: number
  max_latency: number
  status_code: number
  error_msg: string | null
}

/** @deprecated Legacy analytics incidents shape — prefer UptimeGroupedIncident from /logs */
export type UptimeIncident = {
  start_time: string
  end_time: string | null
  duration_formatted: string
  type: string
  status_code: number | null
}

export type UptimeLogsResponse = {
  monitor_config?: Record<string, unknown>
  events?: UptimeLogEntry[]
  incidents?: UptimeGroupedIncident[]
  incidents_count?: number
}

export type UptimeAnalytics = {
  monitor_details?: {
    id: string
    target: string
    active: boolean
    status: string
    interval: number
  }
  node_region?: string
  summary?: UptimeAnalyticsSummary
  heartbeat?: UptimeHeartbeatBucket[]
  recent_logs?: UptimeRecentLog[]
  incidents?: UptimeIncident[]
}

export type UptimeLogEntry = {
  timestamp: string
  is_up: boolean
  latency_ms?: number
  status_code?: number | null
  ssl_status?: string | null
  error_message?: string | null
}

export type UptimeStatusFilter = "all" | "up" | "down" | "warning" | "paused" | "pending"

export const UPTIME_INTERVAL_MIN = 30
export const UPTIME_INTERVAL_MAX = 86400
export const UPTIME_INTERVAL_DEFAULT = 60

const URL_PATTERN = /^https?:\/\/.+/i

export function getMonitorDisplayName(monitor: Pick<UptimeMonitor, "name" | "target">): string {
  const name = typeof monitor.name === "string" ? monitor.name.trim() : ""
  if (name) return name
  return monitor.target || "Unnamed monitor"
}

export function getDisplayStatus(monitor: Pick<UptimeMonitor, "isPaused" | "status">): UptimeMonitorStatus {
  if (monitor.isPaused) return "paused"
  return normalizeUptimeMonitorStatus(monitor.status)
}

export function normalizeUptimeMonitorStatus(raw: string | null | undefined): UptimeMonitorStatus {
  const normalized = (raw ?? "").trim().toLowerCase()
  if (normalized === "up" || normalized === "healthy" || normalized === "online") return "up"
  if (normalized === "down" || normalized === "critical" || normalized === "offline") return "down"
  if (normalized === "warning" || normalized === "degraded") return "warning"
  if (normalized === "paused") return "paused"
  if (normalized === "pending" || normalized === "unknown" || normalized === "no data") return "pending"
  return "pending"
}

export function normalizeUptimeMonitor(monitor: UptimeMonitor): UptimeMonitor {
  return {
    ...monitor,
    status: monitor.isPaused ? "paused" : normalizeUptimeMonitorStatus(monitor.status),
  }
}

export type UptimeMonitorStats = {
  total: number
  operational: number
  warning: number
  down: number
  paused: number
  pending: number
  running: number
}

export function computeUptimeMonitorStats(monitors: UptimeMonitor[]): UptimeMonitorStats {
  let operational = 0
  let warning = 0
  let down = 0
  let paused = 0
  let pending = 0

  for (const monitor of monitors) {
    const status = getDisplayStatus(monitor)
    if (status === "paused") paused += 1
    else if (status === "up") operational += 1
    else if (status === "warning") warning += 1
    else if (status === "down") down += 1
    else pending += 1
  }

  return {
    total: monitors.length,
    operational,
    warning,
    down,
    paused,
    pending,
    running: monitors.length - paused,
  }
}

export function formatGroupedIncidentDuration(
  incident: Pick<UptimeGroupedIncident, "duration_formatted" | "duration_seconds" | "start_time" | "end_time" | "checks_count">,
): string {
  const seconds = Number(incident.duration_seconds)
  if (Number.isFinite(seconds) && seconds > 0) {
    return formatDurationSecondsLabel(seconds)
  }

  const start = new Date(incident.start_time).getTime()
  const end = new Date(incident.end_time).getTime()
  if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
    return formatDurationSecondsLabel(Math.max(1, Math.round((end - start) / 1000)))
  }

  const formatted = typeof incident.duration_formatted === "string" ? incident.duration_formatted.trim() : ""
  if (formatted && formatted !== "0s" && formatted !== "0") return formatted

  return incident.checks_count <= 1 ? "<1s" : formatted || "<1s"
}

export function statusBadgeClass(status?: string): string {
  if (status === "up") return "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
  if (status === "down") return "border-rose-500/40 bg-rose-500/10 text-rose-400"
  if (status === "warning") return "border-amber-500/40 bg-amber-500/10 text-amber-400"
  if (status === "paused") return "border-slate-500/40 bg-slate-500/10 text-slate-300"
  if (status === "pending") return "border-border bg-transparent text-muted-foreground"
  return "border-slate-500/40 bg-slate-500/10 text-slate-300"
}

export function hasUptimeDirectNotifications(monitor: Pick<UptimeMonitor, "notificationEmail">): boolean {
  return Boolean(formatNotificationEmailForDisplay(monitor.notificationEmail))
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function asPositiveInt(value: unknown, fallback: number): number {
  const n = Math.floor(Number(value))
  return Number.isFinite(n) && n > 0 ? n : fallback
}

function asStringArray(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return fallback
  const items = value.map((item) => String(item).trim().toUpperCase()).filter(Boolean)
  return items.length > 0 ? items : fallback
}

function readAlertingRules(source: Record<string, unknown> | null | undefined): UptimeAlertingRules {
  const nested = asRecord(source?.alerting_rules)
  const rules = nested ?? source
  const down = asRecord(rules?.down)
  const latency = asRecord(rules?.latency_warning)
  const ssl = asRecord(rules?.ssl_expiry_warning)
  return {
    down: down?.threshold_duration_seconds != null
      ? { threshold_duration_seconds: asPositiveInt(down.threshold_duration_seconds, UPTIME_ALERTING_DEFAULTS.down_threshold_duration_seconds) }
      : undefined,
    latency_warning:
      latency?.threshold != null || latency?.threshold_duration_seconds != null
        ? {
            threshold: asPositiveInt(latency.threshold, UPTIME_ALERTING_DEFAULTS.latency_warning_threshold_ms),
            threshold_duration_seconds: asPositiveInt(
              latency.threshold_duration_seconds,
              UPTIME_ALERTING_DEFAULTS.latency_warning_duration_seconds,
            ),
          }
        : undefined,
    ssl_expiry_warning:
      ssl?.threshold != null
        ? { threshold: asPositiveInt(ssl.threshold, UPTIME_ALERTING_DEFAULTS.ssl_expiry_warning_days) }
        : undefined,
  }
}

export function parseUptimeWebsiteOptions(payload: unknown): UptimeWebsiteOption[] {
  if (!Array.isArray(payload)) return []
  const options: UptimeWebsiteOption[] = []
  for (const item of payload) {
    const row = asRecord(item)
    if (!row) continue
    const id = String(row.id ?? "").trim()
    const rawUrl = String(row.url ?? row.website_url ?? row.websiteUrl ?? "").trim()
    if (!id || !rawUrl) continue
    const url = normalizeUptimeTarget(rawUrl)
    if (!isValidUptimeTarget(url)) continue
    const label = String(row.name ?? row.domain_name ?? row.domain ?? url).trim() || url
    options.push({ id, label, url })
  }
  return options
}

export function applyWebsiteSelection(
  form: UptimeMonitorFormInput,
  website: UptimeWebsiteOption,
): UptimeMonitorFormInput {
  return {
    ...form,
    linkedWebsiteId: website.id,
    target: website.url,
    name: form.name.trim() ? form.name : website.label,
  }
}

export function parseUptimeConfigSchema(payload: unknown): UptimeConfigSchemaDefaults {
  const root = asRecord(payload) ?? {}
  const defaults = asRecord(root.defaults) ?? root
  const configSource = asRecord(defaults.config) ?? asRecord(root.config) ?? {}
  const alertingSource = readAlertingRules(configSource)
  const rootAlerting = readAlertingRules(defaults)
  const mergedAlerting: UptimeAlertingRules = {
    down: alertingSource.down ?? rootAlerting.down ?? { threshold_duration_seconds: UPTIME_ALERTING_DEFAULTS.down_threshold_duration_seconds },
    latency_warning:
      alertingSource.latency_warning ??
      rootAlerting.latency_warning ?? {
        threshold: UPTIME_ALERTING_DEFAULTS.latency_warning_threshold_ms,
        threshold_duration_seconds: UPTIME_ALERTING_DEFAULTS.latency_warning_duration_seconds,
      },
    ssl_expiry_warning:
      alertingSource.ssl_expiry_warning ??
      rootAlerting.ssl_expiry_warning ?? {
        threshold: UPTIME_ALERTING_DEFAULTS.ssl_expiry_warning_days,
      },
  }

  return {
    config: {
      timeout: asPositiveInt(configSource.timeout, UPTIME_CONFIG_DEFAULTS.timeout),
      retries: asPositiveInt(configSource.retries, UPTIME_CONFIG_DEFAULTS.retries),
      retry_interval: asPositiveInt(configSource.retry_interval, UPTIME_CONFIG_DEFAULTS.retry_interval),
      max_redirects: asPositiveInt(configSource.max_redirects, UPTIME_CONFIG_DEFAULTS.max_redirects),
      high_latency_threshold: asPositiveInt(
        configSource.high_latency_threshold,
        UPTIME_CONFIG_DEFAULTS.high_latency_threshold,
      ),
      check_cert_expiry:
        typeof configSource.check_cert_expiry === "boolean"
          ? configSource.check_cert_expiry
          : UPTIME_CONFIG_DEFAULTS.check_cert_expiry,
      ignore_tls_errors:
        typeof configSource.ignore_tls_errors === "boolean"
          ? configSource.ignore_tls_errors
          : UPTIME_CONFIG_DEFAULTS.ignore_tls_errors,
      accepted_status_codes: asStringArray(
        configSource.accepted_status_codes,
        [...UPTIME_CONFIG_DEFAULTS.accepted_status_codes],
      ),
    },
    alerting_rules: mergedAlerting,
  }
}

export function createDefaultUptimeFormInput(schema?: UptimeConfigSchemaDefaults | null): UptimeMonitorFormInput {
  const config = schema?.config ?? UPTIME_CONFIG_DEFAULTS
  const alerting = schema?.alerting_rules ?? {
    down: { threshold_duration_seconds: UPTIME_ALERTING_DEFAULTS.down_threshold_duration_seconds },
    latency_warning: {
      threshold: UPTIME_ALERTING_DEFAULTS.latency_warning_threshold_ms,
      threshold_duration_seconds: UPTIME_ALERTING_DEFAULTS.latency_warning_duration_seconds,
    },
    ssl_expiry_warning: { threshold: UPTIME_ALERTING_DEFAULTS.ssl_expiry_warning_days },
  }

  return {
    name: "",
    target: "",
    linkedWebsiteId: "",
    interval: String(UPTIME_INTERVAL_DEFAULT),
    notificationEmail: "",
    timeout: String(config.timeout ?? UPTIME_CONFIG_DEFAULTS.timeout),
    retries: String(config.retries ?? UPTIME_CONFIG_DEFAULTS.retries),
    retryInterval: String(config.retry_interval ?? UPTIME_CONFIG_DEFAULTS.retry_interval),
    maxRedirects: String(config.max_redirects ?? UPTIME_CONFIG_DEFAULTS.max_redirects),
    checkCertExpiry: Boolean(config.check_cert_expiry ?? UPTIME_CONFIG_DEFAULTS.check_cert_expiry),
    ignoreTlsErrors: Boolean(config.ignore_tls_errors ?? UPTIME_CONFIG_DEFAULTS.ignore_tls_errors),
    acceptedStatusCodes: asStringArray(config.accepted_status_codes, [...UPTIME_CONFIG_DEFAULTS.accepted_status_codes]),
    downThresholdDurationMinutes: secondsToAlertingMinutes(
      alerting.down?.threshold_duration_seconds ?? UPTIME_ALERTING_DEFAULTS.down_threshold_duration_seconds,
    ),
    latencyWarningThresholdMs: String(
      alerting.latency_warning?.threshold ?? UPTIME_ALERTING_DEFAULTS.latency_warning_threshold_ms,
    ),
    latencyWarningDurationMinutes: secondsToAlertingMinutes(
      alerting.latency_warning?.threshold_duration_seconds ??
        UPTIME_ALERTING_DEFAULTS.latency_warning_duration_seconds,
    ),
    sslExpiryWarningDays: String(
      alerting.ssl_expiry_warning?.threshold ?? UPTIME_ALERTING_DEFAULTS.ssl_expiry_warning_days,
    ),
  }
}

export function uptimeMonitorToFormInput(monitor: UptimeMonitor): UptimeMonitorFormInput {
  const config = asRecord(monitor.config) ?? {}
  const alerting = readAlertingRules(monitor.alerting_rules ? { alerting_rules: monitor.alerting_rules } : config)

  return {
    name: monitor.name?.trim() ?? "",
    target: monitor.target ?? "",
    linkedWebsiteId:
      monitor.linkedAssetType === "website" && monitor.linkedAssetId ? String(monitor.linkedAssetId) : "",
    interval: String(monitor.interval || UPTIME_INTERVAL_DEFAULT),
    notificationEmail: formatNotificationEmailForDisplay(monitor.notificationEmail),
    timeout: String(config.timeout ?? UPTIME_CONFIG_DEFAULTS.timeout),
    retries: String(config.retries ?? UPTIME_CONFIG_DEFAULTS.retries),
    retryInterval: String(config.retry_interval ?? UPTIME_CONFIG_DEFAULTS.retry_interval),
    maxRedirects: String(config.max_redirects ?? UPTIME_CONFIG_DEFAULTS.max_redirects),
    checkCertExpiry: Boolean(config.check_cert_expiry ?? UPTIME_CONFIG_DEFAULTS.check_cert_expiry),
    ignoreTlsErrors: Boolean(config.ignore_tls_errors ?? UPTIME_CONFIG_DEFAULTS.ignore_tls_errors),
    acceptedStatusCodes: asStringArray(config.accepted_status_codes, [...UPTIME_CONFIG_DEFAULTS.accepted_status_codes]),
    downThresholdDurationMinutes: secondsToAlertingMinutes(
      alerting.down?.threshold_duration_seconds ?? UPTIME_ALERTING_DEFAULTS.down_threshold_duration_seconds,
    ),
    latencyWarningThresholdMs: String(
      alerting.latency_warning?.threshold ??
        config.high_latency_threshold ??
        UPTIME_ALERTING_DEFAULTS.latency_warning_threshold_ms,
    ),
    latencyWarningDurationMinutes: secondsToAlertingMinutes(
      alerting.latency_warning?.threshold_duration_seconds ??
        UPTIME_ALERTING_DEFAULTS.latency_warning_duration_seconds,
    ),
    sslExpiryWarningDays: String(
      alerting.ssl_expiry_warning?.threshold ?? UPTIME_ALERTING_DEFAULTS.ssl_expiry_warning_days,
    ),
  }
}

export function buildUptimeAlertingRulesFromForm(input: UptimeMonitorFormInput): UptimeAlertingRules {
  const latencyThreshold = asPositiveInt(
    input.latencyWarningThresholdMs,
    UPTIME_ALERTING_DEFAULTS.latency_warning_threshold_ms,
  )
  return {
    down: {
      threshold_duration_seconds: alertingMinutesToSeconds(
        input.downThresholdDurationMinutes,
        UPTIME_ALERTING_DEFAULTS.down_threshold_duration_seconds,
      ),
    },
    latency_warning: {
      threshold: latencyThreshold,
      threshold_duration_seconds: alertingMinutesToSeconds(
        input.latencyWarningDurationMinutes,
        UPTIME_ALERTING_DEFAULTS.latency_warning_duration_seconds,
      ),
    },
    ssl_expiry_warning: {
      threshold: asPositiveInt(input.sslExpiryWarningDays, UPTIME_ALERTING_DEFAULTS.ssl_expiry_warning_days),
    },
  }
}

export function buildUptimeConfigFromForm(input: UptimeMonitorFormInput): Record<string, unknown> {
  const latencyThreshold = asPositiveInt(
    input.latencyWarningThresholdMs,
    UPTIME_ALERTING_DEFAULTS.latency_warning_threshold_ms,
  )
  return {
    timeout: asPositiveInt(input.timeout, UPTIME_CONFIG_DEFAULTS.timeout),
    retries: asPositiveInt(input.retries, UPTIME_CONFIG_DEFAULTS.retries),
    retry_interval: asPositiveInt(input.retryInterval, UPTIME_CONFIG_DEFAULTS.retry_interval),
    max_redirects: asPositiveInt(input.maxRedirects, UPTIME_CONFIG_DEFAULTS.max_redirects),
    high_latency_threshold: latencyThreshold,
    check_cert_expiry: input.checkCertExpiry,
    ignore_tls_errors: input.ignoreTlsErrors,
    accepted_status_codes:
      input.acceptedStatusCodes.length > 0
        ? input.acceptedStatusCodes.map((code) => code.toUpperCase())
        : [...UPTIME_CONFIG_DEFAULTS.accepted_status_codes],
    alerting_rules: buildUptimeAlertingRulesFromForm(input),
  }
}

export function formatDurationSecondsLabel(seconds: number): string {
  if (seconds < 60) return `${seconds}s`
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`
  return `${Math.round(seconds / 3600)}h`
}

export function formatAlertingRulesSummary(
  monitor: Pick<UptimeMonitor, "config" | "alerting_rules">,
): string[] {
  const config = asRecord(monitor.config) ?? {}
  const alerting = readAlertingRules(monitor.alerting_rules ? { alerting_rules: monitor.alerting_rules } : config)
  const lines: string[] = []

  if (alerting.down?.threshold_duration_seconds) {
    lines.push(
      `Down alerts after ${formatDurationSecondsLabel(alerting.down.threshold_duration_seconds)} continuous downtime`,
    )
  }
  if (alerting.latency_warning?.threshold && alerting.latency_warning.threshold_duration_seconds) {
    lines.push(
      `Warning when latency ≥ ${alerting.latency_warning.threshold} ms for ${formatDurationSecondsLabel(alerting.latency_warning.threshold_duration_seconds)}`,
    )
  }
  if (alerting.ssl_expiry_warning?.threshold) {
    lines.push(`SSL expiry warning when fewer than ${alerting.ssl_expiry_warning.threshold} days remain`)
  }

  return lines
}

export function incidentBadgeClass(type?: string): string {
  const normalized = (type ?? "").trim().toLowerCase()
  if (normalized === "down") return "border-rose-500/40 bg-rose-500/10 text-rose-400"
  if (normalized === "warning") return "border-amber-500/40 bg-amber-500/10 text-amber-400"
  if (normalized === "up" || normalized === "resolved") return "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
  return "border-slate-500/40 bg-slate-500/10 text-slate-300"
}

export function parseUptimeLogsResponse(payload: unknown): UptimeGroupedIncident[] {
  if (!payload || typeof payload !== "object") return []
  const data = payload as UptimeLogsResponse
  return Array.isArray(data.incidents) ? data.incidents : []
}

export function formatIncidentResult(
  incident: Pick<UptimeGroupedIncident, "status_code" | "error_msg">,
): string {
  const msg = typeof incident.error_msg === "string" ? incident.error_msg.trim() : ""
  if (msg) return msg
  if (incident.status_code > 0) return `HTTP ${incident.status_code}`
  return "—"
}

export function formatCheckResultLabel(
  log: Pick<UptimeRecentLog, "status_code" | "ssl_status" | "error_msg">,
): string {
  const msg = typeof log.error_msg === "string" ? log.error_msg.trim() : ""
  if (msg) return msg
  if (log.status_code != null && log.status_code > 0) return `HTTP ${log.status_code}`
  if (log.ssl_status) return log.ssl_status
  return "—"
}

export const UPTIME_RECENT_CHECKS_PREVIEW = 4
export const UPTIME_TABLE_SCROLL_MAX_HEIGHT = "max-h-[320px]"
export const UPTIME_SIDEBAR_PAGE_SIZE = 5
/** Fixed height for sidebar + matching empty/detail panel column */
export const UPTIME_TRACKERS_LAYOUT_HEIGHT = "h-[37.5rem]"
export const UPTIME_SIDEBAR_LIST_HEIGHT = "h-[27.5rem]"
export const UPTIME_POLL_MIN_MS = 30_000
export const UPTIME_LIST_REFRESH_MS = 60_000

export function uptimeIntervalToMs(seconds: number | null | undefined): number {
  const intervalSec = Math.max(UPTIME_INTERVAL_MIN, Number(seconds) || UPTIME_INTERVAL_DEFAULT)
  return Math.max(UPTIME_POLL_MIN_MS, intervalSec * 1000)
}

export function relTime(value?: string | null): string {
  if (!value) return "—"
  const ts = new Date(value).getTime()
  if (Number.isNaN(ts)) return "n/a"
  const deltaSeconds = Math.round((Date.now() - ts) / 1000)
  const sec = Math.max(1, Math.abs(deltaSeconds))
  if (sec < 60) return `${sec}s ago`
  const min = Math.round(sec / 60)
  if (min < 60) return `${min}m ago`
  const hr = Math.round(min / 60)
  if (hr < 24) return `${hr}h ago`
  return `${Math.round(hr / 24)}d ago`
}

export function formatIntervalLabel(seconds: number | null | undefined): string {
  const n = Math.max(1, Number(seconds) || UPTIME_INTERVAL_DEFAULT)
  if (n < 60) return `${n}s`
  if (n < 3600) return `${Math.round(n / 60)}m`
  if (n < 86400) return `${Math.round(n / 3600)}h`
  return `${Math.round(n / 86400)}d`
}

export function formatHeartbeatTooltipTime(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date
    .toLocaleString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    })
    .replace("AM", "am")
    .replace("PM", "pm")
}

export function formatHeartbeatLatency(value: number | null | undefined): string {
  const n = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(n) || n <= 0) return "—"
  return `${n.toFixed(2)} ms`
}

export function findHeartbeatStatusCode(
  bucket: UptimeHeartbeatBucket,
  logs: Array<{ timestamp: string; status_code?: number | null }>,
): number | null {
  if (!bucket.timestamp || logs.length === 0) return null
  const bucketTs = new Date(bucket.timestamp).getTime()
  if (Number.isNaN(bucketTs)) return null

  let bestCode: number | null = null
  let bestDelta = Infinity
  for (const log of logs) {
    const logTs = new Date(log.timestamp).getTime()
    if (Number.isNaN(logTs)) continue
    const delta = Math.abs(logTs - bucketTs)
    if (delta < bestDelta) {
      bestDelta = delta
      bestCode = log.status_code ?? null
    }
  }

  return bestDelta <= 120_000 ? bestCode : null
}

export function getHeartbeatBarClass(status?: string): string {
  const normalized = (status ?? "").trim().toLowerCase()
  if (normalized === "healthy" || normalized === "up") return "bg-emerald-500/85"
  if (normalized === "critical" || normalized === "down") return "bg-rose-500/85"
  if (normalized === "warning" || normalized === "degraded") return "bg-amber-500/80"
  if (normalized === "no data") return "bg-muted/50"
  return "bg-muted/50"
}

export function formatUptimePercentage(value: number | null | undefined): string {
  const n = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(n)) return "—"
  return `${n.toFixed(1)}%`
}

export function formatLatency(value: number | null | undefined): string {
  const n = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(n)) return "—"
  return `${n.toFixed(0)} ms`
}

export function formatLatencyPrecise(value: number | null | undefined): string {
  const n = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(n)) return "—"
  return `${n.toFixed(2)} ms`
}

export function formatChartTimeLabel(value?: string | null): string {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  })
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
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

export function isValidUptimeTarget(value: string): boolean {
  const trimmed = value.trim()
  return trimmed.length > 0 && trimmed.length <= 2048 && URL_PATTERN.test(trimmed)
}

export function normalizeUptimeTarget(value: string): string {
  const trimmed = value.trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

export function validateUptimeMonitorForm(
  input: UptimeMonitorFormInput,
  options?: { isCreate?: boolean },
): string | null {
  const isCreate = options?.isCreate ?? false
  const name = input.name.trim()
  if (!name) return "Monitor name is required"
  if (name.length > 255) return "Monitor name must be 255 characters or fewer"

  if (isCreate) {
    if (!input.linkedWebsiteId.trim()) return "Select a website from your organization assets"
  }

  const target = input.target.trim()
  if (!target) return isCreate ? "Select a website to monitor" : "Target URL is required"
  if (!isValidUptimeTarget(normalizeUptimeTarget(target))) {
    return "Enter a valid URL (e.g. https://example.com)"
  }

  const interval = Number(input.interval)
  if (!Number.isFinite(interval) || interval < UPTIME_INTERVAL_MIN || interval > UPTIME_INTERVAL_MAX) {
    return `Check interval must be between ${UPTIME_INTERVAL_MIN} and ${UPTIME_INTERVAL_MAX} seconds`
  }

  const email = input.notificationEmail.trim()
  if (email && !isValidNotificationEmail(email)) {
    return "Enter a valid notification email or leave the field empty"
  }

  if (input.acceptedStatusCodes.length === 0) {
    return "Select at least one accepted status code range"
  }

  const numericFields: Array<[string, string, number]> = [
    ["Request timeout", input.timeout, 1],
    ["Retries", input.retries, 0],
    ["Retry interval", input.retryInterval, 1],
    ["Max redirects", input.maxRedirects, 0],
    ["Down alert (minutes)", input.downThresholdDurationMinutes, 1],
    ["Warning latency threshold", input.latencyWarningThresholdMs, 1],
    ["Warning duration (minutes)", input.latencyWarningDurationMinutes, 1],
    ["SSL expiry warning (days)", input.sslExpiryWarningDays, 1],
  ]
  for (const [label, raw, min] of numericFields) {
    const value = Number(raw)
    if (!Number.isFinite(value) || value < min) {
      return `${label} must be a number${min > 0 ? ` of at least ${min}` : ""}`
    }
  }

  return null
}

export function buildUptimeCreatePayload(input: {
  organizationId: number
  form: UptimeMonitorFormInput
  type?: UptimeMonitorType
}): {
  organizationId: number
  type: UptimeMonitorType
  target: string
  name: string
  interval: number
  config: Record<string, unknown>
  notificationEmail: string | null
  linkedAssetType?: string
  linkedAssetId?: string
} {
  const interval = Math.max(
    UPTIME_INTERVAL_MIN,
    Math.min(UPTIME_INTERVAL_MAX, Number(input.form.interval) || UPTIME_INTERVAL_DEFAULT),
  )
  const payload: {
    organizationId: number
    type: UptimeMonitorType
    target: string
    name: string
    interval: number
    config: Record<string, unknown>
    notificationEmail: string | null
    linkedAssetType?: string
    linkedAssetId?: string
  } = {
    organizationId: input.organizationId,
    type: input.type ?? "http",
    target: normalizeUptimeTarget(input.form.target),
    name: input.form.name.trim(),
    interval,
    config: buildUptimeConfigFromForm(input.form),
    notificationEmail: normalizeNotificationEmailForApi(input.form.notificationEmail),
  }
  if (input.form.linkedWebsiteId.trim()) {
    payload.linkedAssetType = "website"
    payload.linkedAssetId = input.form.linkedWebsiteId.trim()
  }
  return payload
}

export function buildUptimeUpdatePayload(form: UptimeMonitorFormInput): {
  name: string
  target: string
  interval: number
  config: Record<string, unknown>
  notificationEmail: string | null
} {
  return {
    name: form.name.trim(),
    target: normalizeUptimeTarget(form.target),
    interval: Math.max(
      UPTIME_INTERVAL_MIN,
      Math.min(UPTIME_INTERVAL_MAX, Number(form.interval) || UPTIME_INTERVAL_DEFAULT),
    ),
    config: buildUptimeConfigFromForm(form),
    notificationEmail: normalizeNotificationEmailForApi(form.notificationEmail),
  }
}

export function getMonitorIdFromResponse(payload: unknown): number | null {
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

export function isSslInfoMessage(message: string | null | undefined): boolean {
  if (!message) return false
  return /ssl/i.test(message)
}

export type UptimeErrorKind =
  | "cc_monitor_unavailable"
  | "partial_create"
  | "duplicate"
  | "credit"
  | "validation"
  | "generic"

export type UptimeUserError = {
  kind: UptimeErrorKind
  title: string
  description: string
  /** True when engineering should investigate drp-be / CC Monitor integration. */
  isBackendIssue: boolean
}

const CC_MONITOR_UNAVAILABLE_PATTERNS = [
  "cc monitor service is unavailable",
  "service is unavailable",
  "bad gateway",
  "gateway timeout",
] as const

const DUPLICATE_TARGET_PATTERNS = [
  "already exists",
  "already monitored",
  "duplicate",
  "conflict",
] as const

export function isDuplicateTargetError(raw: string | undefined, status?: number): boolean {
  if (status === 409) return true
  const text = (raw ?? "").trim().toLowerCase()
  if (!text) return false
  return DUPLICATE_TARGET_PATTERNS.some((pattern) => text.includes(pattern))
}

export function isCcMonitorUnavailableError(raw: string | undefined, status?: number): boolean {
  if (status === 409) return false
  if (status === 502 || status === 503 || status === 504) return true
  const text = (raw ?? "").trim().toLowerCase()
  if (!text) return false
  return CC_MONITOR_UNAVAILABLE_PATTERNS.some((pattern) => text.includes(pattern))
}

export function parseUptimeApiError(raw: string | undefined, status?: number): UptimeUserError {
  const message = (raw ?? "").trim()

  if (isDuplicateTargetError(message, status)) {
    return {
      kind: "duplicate",
      title: "This URL is already monitored",
      description:
        message ||
        "CC Monitor already has a monitor for this target URL. Pick the existing monitor from the list, resume it if needed, or use a different URL.",
      isBackendIssue: false,
    }
  }

  if (isCcMonitorUnavailableError(message, status)) {
    return {
      kind: "cc_monitor_unavailable",
      title: "Uptime service temporarily unavailable",
      description:
        message ||
        "We could not reach the uptime checking service. If a new row appears without checks, delete it and try again once the service is restored.",
      isBackendIssue: true,
    }
  }

  if (/uptime monitor limit/i.test(message)) {
    return {
      kind: "credit",
      title: "No uptime monitor slots remaining",
      description: message,
      isBackendIssue: false,
    }
  }

  return {
    kind: "generic",
    title: "Something went wrong",
    description: message || "Please try again.",
    isBackendIssue: false,
  }
}

/** True only when local DB row exists without a linked CC Monitor UUID. */
export function isPartiallyProvisionedMonitor(monitor: Pick<UptimeMonitor, "ccMonitorUuid">): boolean {
  const uuid = typeof monitor.ccMonitorUuid === "string" ? monitor.ccMonitorUuid.trim() : ""
  return !uuid
}

export function buildPartialCreateNotice(monitorLabel: string): UptimeUserError {
  return {
    kind: "partial_create",
    title: "Monitor saved — not linked yet",
    description: `"${monitorLabel}" was saved locally but is not linked to the uptime service (missing CC Monitor ID). Delete it and try again once the service is restored.`,
    isBackendIssue: true,
  }
}

export function buildPausedMonitorNotice(monitorLabel: string): UptimeUserError {
  return {
    kind: "partial_create",
    title: "Monitor created — resume to start checks",
    description: `"${monitorLabel}" was created successfully. New monitors start paused — click Resume in the inspector to begin checks.`,
    isBackendIssue: false,
  }
}

export function findMonitorByTarget(monitors: UptimeMonitor[], target: string): UptimeMonitor | null {
  const normalizedTarget = normalizeUptimeTarget(target)
  return monitors.find((m) => m.target === normalizedTarget) ?? null
}

export function findOrphanAfterFailedCreate(
  monitors: UptimeMonitor[],
  input: { name: string; target: string },
): UptimeMonitor | null {
  const trimmedName = input.name.trim()
  const normalizedTarget = normalizeUptimeTarget(input.target)

  const byExactMatch = monitors.find(
    (m) =>
      m.target === normalizedTarget &&
      (trimmedName ? m.name?.trim() === trimmedName : true) &&
      isPartiallyProvisionedMonitor(m),
  )
  if (byExactMatch) return byExactMatch

  const byTarget = monitors
    .filter((m) => m.target === normalizedTarget && isPartiallyProvisionedMonitor(m))
    .sort((a, b) => {
      const aTs = new Date(a.created_at ?? a.updated_at ?? 0).getTime()
      const bTs = new Date(b.created_at ?? b.updated_at ?? 0).getTime()
      return bTs - aTs
    })
  return byTarget[0] ?? null
}

export type UptimeAnalyticsPeriod = "realtime" | "30m" | "24h" | "7d" | "30d"

export const UPTIME_ANALYTICS_PERIODS: { id: UptimeAnalyticsPeriod; label: string }[] = [
  { id: "realtime", label: "Real-time (Last 30 checks)" },
  { id: "30m", label: "Last 30 minutes" },
  { id: "24h", label: "Last 24 hours" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
]

/** Expected heartbeat bar count per analytics period (matches CC Monitor). */
export function getHeartbeatBucketLimit(period: UptimeAnalyticsPeriod): number {
  switch (period) {
    case "realtime":
    case "30m":
    case "30d":
      return 30
    case "24h":
      return 24
    case "7d":
      return 7
    default:
      return 30
  }
}

export function getHeartbeatPeriodSummaryLabel(period: UptimeAnalyticsPeriod): string {
  switch (period) {
    case "realtime":
      return "real-time logs"
    case "30m":
      return "the last 30 minutes"
    case "24h":
      return "the last 24 hours"
    case "7d":
      return "the last 7 days"
    case "30d":
      return "the last 30 days"
    default:
      return "selected period"
  }
}

export function normalizeHeartbeatBuckets(
  buckets: UptimeHeartbeatBucket[] | undefined,
  period: UptimeAnalyticsPeriod,
): UptimeHeartbeatBucket[] {
  const limit = getHeartbeatBucketLimit(period)
  if (!buckets?.length) return []
  if (buckets.length <= limit) return buckets
  return buckets.slice(-limit)
}

export function formatCheckStatusLabel(isUp: boolean): string {
  return isUp ? "Online" : "Offline"
}

export function getOperationalStatusLabel(status: UptimeMonitorStatus): string {
  if (status === "up") return "Up"
  if (status === "down") return "Down"
  if (status === "warning") return "Warning"
  if (status === "paused") return "Paused"
  return "Pending"
}

export function getStatusDotClass(status: UptimeMonitorStatus): string {
  if (status === "up") return "bg-emerald-500"
  if (status === "down") return "bg-rose-500"
  if (status === "warning") return "bg-amber-500"
  if (status === "paused") return "bg-slate-400"
  return "bg-amber-500"
}

export function getSidebarStatusTextClass(status: UptimeMonitorStatus): string {
  if (status === "up") return "text-emerald-400"
  if (status === "down") return "text-rose-400"
  if (status === "warning") return "text-amber-400"
  if (status === "paused") return "text-slate-300"
  return "text-amber-400"
}

export type UptimeChartLogEntry = {
  timestamp: string
  latency_ms?: number
}

export function buildLatencyChartData(logs: UptimeChartLogEntry[]): { time: string; latency: number; label: string }[] {
  return [...logs]
    .slice()
    .reverse()
    .map((log) => ({
      time: log.timestamp,
      latency: Number(log.latency_ms) || 0,
      label: formatChartTimeLabel(log.timestamp),
    }))
}

export function buildBackendEscalationNote(input: {
  organizationId: number
  monitorName?: string
  target?: string
  httpStatus?: number
  rawMessage?: string
}): string {
  const lines = [
    "Hi backend team,",
    "",
    "We are seeing a failure when creating an uptime monitor from CubeSight console.",
    "",
    `Organization ID: ${input.organizationId}`,
    input.monitorName ? `Monitor name: ${input.monitorName}` : null,
    input.target ? `Target URL: ${input.target}` : null,
    input.httpStatus ? `HTTP status: ${input.httpStatus}` : null,
    input.rawMessage ? `API message: ${input.rawMessage}` : null,
    "",
    "Expected: POST /uptime-monitoring should either fully succeed (201 + CC Monitor UUID) or roll back the local DB record.",
    "Actual: API returns 502 (CC Monitor unavailable), but GET /uptime-monitoring list sometimes still shows a pending/orphan monitor.",
    "",
    "Please check:",
    "1. CC Monitor (mon.cc.com.sa) availability and API key on staging",
    "2. Organization mapping for this org on CC Monitor",
    "3. Transaction rollback when CC Monitor create fails (avoid orphan uptime_monitors rows)",
    "",
    "Thanks!",
  ]
  return lines.filter((line): line is string => line != null).join("\n")
}

export function resolveUptimeMonitorSocketId(payload: UptimeMonitorUpdatedPayload): number | null {
  const nested = payload.monitor
  const raw =
    payload.id ??
    payload.monitorId ??
    payload.monitor_id ??
    (nested && typeof nested === "object" ? nested.id : undefined)
  const id = Number(raw)
  return Number.isFinite(id) ? id : null
}

export function resolveUptimeMonitorSocketOrgId(payload: UptimeMonitorUpdatedPayload): number | null {
  const nested = payload.monitor
  const raw =
    payload.organizationId ??
    payload.organization_id ??
    (nested && typeof nested === "object" ? nested.organizationId : undefined)
  const id = Number(raw)
  return Number.isFinite(id) ? id : null
}

export function mergeUptimeMonitorSocketUpdate(
  current: UptimeMonitor,
  payload: UptimeMonitorUpdatedPayload,
): UptimeMonitor {
  const nested = payload.monitor
  if (nested && typeof nested === "object") {
    return normalizeUptimeMonitor({
      ...current,
      ...nested,
      id: current.id,
      organizationId: current.organizationId,
    })
  }

  return normalizeUptimeMonitor({
    ...current,
    ...(payload.status != null ? { status: normalizeUptimeMonitorStatus(String(payload.status)) } : {}),
    ...(typeof payload.isPaused === "boolean" ? { isPaused: payload.isPaused } : {}),
    ...(payload.lastCheckedAt !== undefined ? { lastCheckedAt: payload.lastCheckedAt } : {}),
    ...(payload.lastError !== undefined ? { lastError: payload.lastError } : {}),
    ...(payload.name !== undefined ? { name: payload.name } : {}),
    ...(payload.target !== undefined ? { target: payload.target } : {}),
    ...(typeof payload.interval === "number" ? { interval: payload.interval } : {}),
    ...(payload.ccMonitorUuid !== undefined ? { ccMonitorUuid: payload.ccMonitorUuid } : {}),
  })
}
