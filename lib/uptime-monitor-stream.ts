import type { UptimeMonitorUpdatedPayload } from "@/types/uptime-monitor-socket"
import {
  mergeUptimeMonitorSocketUpdate,
  normalizeUptimeMonitor,
  normalizeUptimeMonitorStatus,
  type UptimeAnalytics,
  type UptimeHeartbeatBucket,
  type UptimeMonitor,
  type UptimeRecentLog,
} from "@/lib/uptime-monitoring"

const MAX_STREAM_RECENT_LOGS = 100

export type SseMessage = {
  event: string
  data: string
}

export type UptimeStreamAppliedUpdate = {
  monitor?: UptimeMonitor
  analytics?: UptimeAnalytics
  refreshDetail?: boolean
}

export function getUptimeMonitorStreamUrl(monitorId: number): string {
  return `/api/uptime-monitoring/${monitorId}/stream/`
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

export function parseSseBuffer(buffer: string): { messages: SseMessage[]; rest: string } {
  const messages: SseMessage[] = []
  const parts = buffer.split("\n\n")
  const rest = parts.pop() ?? ""

  for (const block of parts) {
    const trimmed = block.trim()
    if (!trimmed || trimmed.startsWith(":")) continue

    let event = "message"
    let data = ""

    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim() || "message"
      else if (line.startsWith("data:")) data += (data ? "\n" : "") + line.slice(5).trim()
    }

    if (data) messages.push({ event, data })
  }

  return { messages, rest }
}

function normalizeStreamLog(raw: Record<string, unknown>): UptimeRecentLog {
  return {
    id: raw.id != null ? String(raw.id) : undefined,
    timestamp: String(raw.timestamp ?? raw.checked_at ?? raw.time ?? new Date().toISOString()),
    is_up: Boolean(raw.is_up ?? raw.isUp ?? raw.up ?? false),
    high_latency: raw.high_latency === true || raw.highLatency === true,
    latency_ms: Number(raw.latency_ms ?? raw.latencyMs ?? raw.ping ?? 0) || 0,
    status_code:
      raw.status_code != null
        ? Number(raw.status_code)
        : raw.statusCode != null
          ? Number(raw.statusCode)
          : null,
    ssl_status:
      raw.ssl_status != null
        ? String(raw.ssl_status)
        : raw.sslStatus != null
          ? String(raw.sslStatus)
          : null,
    error_msg:
      raw.error_msg != null
        ? String(raw.error_msg)
        : raw.error_message != null
          ? String(raw.error_message)
          : raw.errorMsg != null
            ? String(raw.errorMsg)
            : null,
  }
}

function isRecentLogShape(raw: Record<string, unknown>): boolean {
  return Boolean(raw.timestamp || raw.checked_at || raw.time) &&
    (raw.is_up !== undefined ||
      raw.isUp !== undefined ||
      raw.up !== undefined ||
      raw.latency_ms !== undefined ||
      raw.latencyMs !== undefined)
}

function deriveStatusFromLog(log: UptimeRecentLog): "up" | "down" | "warning" {
  if (!log.is_up) return "down"
  if (log.high_latency) return "warning"
  return "up"
}

function mergeAnalytics(current: UptimeAnalytics | null, incoming: Record<string, unknown>): UptimeAnalytics {
  const next: UptimeAnalytics = { ...(current ?? {}) }

  if (incoming.monitor_details && typeof incoming.monitor_details === "object") {
    next.monitor_details = incoming.monitor_details as UptimeAnalytics["monitor_details"]
  }
  if (incoming.summary && typeof incoming.summary === "object") {
    next.summary = { ...(next.summary ?? {}), ...(incoming.summary as UptimeAnalytics["summary"]) }
  }
  if (Array.isArray(incoming.recent_logs)) {
    next.recent_logs = incoming.recent_logs as UptimeRecentLog[]
  }
  if (Array.isArray(incoming.heartbeat)) {
    next.heartbeat = incoming.heartbeat as UptimeHeartbeatBucket[]
  }

  return next
}

export function applyUptimeStreamMessage(input: {
  monitor: UptimeMonitor | null
  analytics: UptimeAnalytics | null
  eventName: string
  rawData: string
}): UptimeStreamAppliedUpdate | null {
  const trimmed = input.rawData.trim()
  if (!trimmed || trimmed === "ping" || trimmed === "pong" || trimmed === "[]") return null

  let payload: unknown
  try {
    payload = JSON.parse(trimmed)
  } catch {
    return { refreshDetail: true }
  }

  if (payload == null) return null
  if (typeof payload === "string") {
    if (payload === "ping" || payload === "pong") return null
    return { refreshDetail: true }
  }

  const record = asRecord(payload)
  if (!record) return { refreshDetail: true }

  const type = String(record.type ?? record.event ?? input.eventName ?? "")
    .trim()
    .toLowerCase()
  if (type === "ping" || type === "pong" || type === "heartbeat") return null

  let monitor = input.monitor
  let analytics = input.analytics ? { ...input.analytics } : null

  if (record.monitor && typeof record.monitor === "object" && monitor) {
    monitor = mergeUptimeMonitorSocketUpdate(monitor, {
      monitor: record.monitor as UptimeMonitorUpdatedPayload["monitor"],
    })
  }

  if (record.summary || record.recent_logs || record.heartbeat || record.monitor_details) {
    analytics = mergeAnalytics(analytics, record)
    const liveStatus = analytics.monitor_details?.status
    if (liveStatus && monitor && !monitor.isPaused) {
      monitor = normalizeUptimeMonitor({
        ...monitor,
        status: normalizeUptimeMonitorStatus(liveStatus),
      })
    }
    return { monitor: monitor ?? undefined, analytics: analytics ?? undefined }
  }

  const checkSource = asRecord(record.check) ?? asRecord(record.log) ?? (isRecentLogShape(record) ? record : null)
  if (checkSource) {
    const log = normalizeStreamLog(checkSource)
    const status = deriveStatusFromLog(log)

    if (monitor && !monitor.isPaused) {
      monitor = normalizeUptimeMonitor({
        ...monitor,
        status,
        lastCheckedAt: log.timestamp,
        lastError: log.is_up ? null : (log.error_msg ?? monitor.lastError),
      })
    }

    if (analytics) {
      const existing = analytics.recent_logs ?? []
      analytics = {
        ...analytics,
        recent_logs: [
          log,
          ...existing.filter((item) => item.timestamp !== log.timestamp || item.latency_ms !== log.latency_ms),
        ].slice(0, MAX_STREAM_RECENT_LOGS),
        monitor_details: analytics.monitor_details
          ? { ...analytics.monitor_details, status }
          : analytics.monitor_details,
      }
      return { monitor: monitor ?? undefined, analytics }
    }

    return { monitor: monitor ?? undefined, refreshDetail: true }
  }

  if (record.status != null && monitor) {
    monitor = normalizeUptimeMonitor({
      ...monitor,
      ...(record.isPaused !== undefined || record.is_paused !== undefined
        ? { isPaused: Boolean(record.isPaused ?? record.is_paused) }
        : {}),
      ...(!monitor.isPaused ? { status: normalizeUptimeMonitorStatus(String(record.status)) } : {}),
      ...(record.lastCheckedAt !== undefined || record.last_checked_at !== undefined
        ? { lastCheckedAt: String(record.lastCheckedAt ?? record.last_checked_at) }
        : {}),
    })
    return { monitor }
  }

  const heartbeatBucket =
    asRecord(record.heartbeat_bucket) ?? (record.bucket != null && record.timestamp != null ? record : null)
  if (heartbeatBucket && analytics) {
    const bucket: UptimeHeartbeatBucket = {
      bucket: Number(heartbeatBucket.bucket ?? 0),
      status: String(heartbeatBucket.status ?? "unknown"),
      total_checks: Number(heartbeatBucket.total_checks ?? heartbeatBucket.totalChecks ?? 0),
      up_checks: Number(heartbeatBucket.up_checks ?? heartbeatBucket.upChecks ?? 0),
      avg_latency: Number(heartbeatBucket.avg_latency ?? heartbeatBucket.avgLatency ?? 0),
      timestamp: String(heartbeatBucket.timestamp ?? new Date().toISOString()),
    }
    const heartbeat = [...(analytics.heartbeat ?? [])]
    const idx = heartbeat.findIndex((item) => item.bucket === bucket.bucket || item.timestamp === bucket.timestamp)
    if (idx >= 0) heartbeat[idx] = bucket
    else heartbeat.push(bucket)
    heartbeat.sort((a, b) => a.bucket - b.bucket)
    analytics = { ...analytics, heartbeat }
    return { monitor: monitor ?? undefined, analytics }
  }

  return { refreshDetail: true }
}
