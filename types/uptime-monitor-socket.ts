import type { UptimeMonitor, UptimeMonitorStatus } from "@/lib/uptime-monitoring"

/**
 * drp-be Socket.IO payload for uptime:monitor-updated (UptimeMonitoringGateway).
 * Backend may send a partial monitor or flat fields — normalize via helpers in the hook.
 */
export type UptimeMonitorUpdatedPayload = {
  id?: number
  monitorId?: number
  monitor_id?: number | string
  organizationId?: number
  organization_id?: number
  status?: UptimeMonitorStatus
  isPaused?: boolean
  lastCheckedAt?: string | null
  lastError?: string | null
  target?: string
  name?: string | null
  interval?: number
  ccMonitorUuid?: string
  monitor?: Partial<UptimeMonitor> | UptimeMonitor
  [key: string]: unknown
}

export type UptimeJoinOrgPayload = {
  organizationId: number
}
