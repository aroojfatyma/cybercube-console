"use client"

import { useEffect, useRef } from "react"
import { API_CONFIG } from "@/lib/api-config"
import { getAuthToken } from "@/lib/utils"
import type { UptimeJoinOrgPayload, UptimeMonitorUpdatedPayload } from "@/types/uptime-monitor-socket"

const UPTIME_MONITOR_UPDATED_EVENT = "uptime:monitor-updated"
const JOIN_ORG_EVENT = "join_org"
const FALLBACK_POLL_MS = 60_000

type UseUptimeMonitorSocketOptions = {
  enabled?: boolean
  organizationId: number | null
  onMonitorUpdated?: (payload: UptimeMonitorUpdatedPayload) => void
  onFallbackRefresh?: () => void | Promise<void>
  pollIntervalMs?: number
}

/**
 * Connects to drp-be Socket.IO /uptime-monitoring namespace.
 * join_org → listen for uptime:monitor-updated → patch list badges without page refresh.
 */
export function useUptimeMonitorSocket({
  enabled = true,
  organizationId,
  onMonitorUpdated,
  onFallbackRefresh,
  pollIntervalMs = FALLBACK_POLL_MS,
}: UseUptimeMonitorSocketOptions) {
  const socketRef = useRef<ReturnType<typeof import("socket.io-client").io> | null>(null)
  const joinedOrgRef = useRef<number | null>(null)
  const fallbackInFlightRef = useRef(false)

  const onMonitorUpdatedRef = useRef(onMonitorUpdated)
  const onFallbackRefreshRef = useRef(onFallbackRefresh)

  useEffect(() => {
    onMonitorUpdatedRef.current = onMonitorUpdated
  }, [onMonitorUpdated])

  useEffect(() => {
    onFallbackRefreshRef.current = onFallbackRefresh
  }, [onFallbackRefresh])

  useEffect(() => {
    if (typeof window === "undefined" || !enabled || organizationId == null) return

    const url = API_CONFIG.uptimeMonitoringSocketURL
    if (!url) return

    let cancelled = false

    const runFallbackRefresh = async () => {
      if (!onFallbackRefreshRef.current || fallbackInFlightRef.current) return
      fallbackInFlightRef.current = true
      try {
        await onFallbackRefreshRef.current()
      } catch {
        // Polling fallback only — ignore transient errors.
      } finally {
        fallbackInFlightRef.current = false
      }
    }

    void import("socket.io-client").then(({ io }) => {
      if (cancelled) return

      const token = getAuthToken()
      const socket = io(url, {
        path: "/socket.io",
        reconnection: true,
        reconnectionAttempts: 8,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 8000,
        auth: token ? { token } : undefined,
        extraHeaders: token ? { Authorization: `Bearer ${token}` } : undefined,
      })

      const joinOrganization = (orgId: number) => {
        const payload: UptimeJoinOrgPayload = { organizationId: orgId }
        socket.emit(JOIN_ORG_EVENT, payload)
        joinedOrgRef.current = orgId
        if (process.env.NODE_ENV === "development") {
          console.debug("[uptime-monitor-socket] join_org", orgId)
        }
      }

      socket.on("connect", () => {
        if (process.env.NODE_ENV === "development") {
          console.debug("[uptime-monitor-socket] connected")
        }
        joinOrganization(organizationId)
        void runFallbackRefresh()
      })

      socket.on("reconnect", () => {
        if (process.env.NODE_ENV === "development") {
          console.debug("[uptime-monitor-socket] reconnected")
        }
        joinOrganization(organizationId)
        void runFallbackRefresh()
      })

      socket.on(UPTIME_MONITOR_UPDATED_EVENT, (payload: UptimeMonitorUpdatedPayload) => {
        if (cancelled) return
        if (process.env.NODE_ENV === "development") {
          console.debug("[uptime-monitor-socket] monitor-updated", payload)
        }
        onMonitorUpdatedRef.current?.(payload)
      })

      socket.on("connect_error", (err: Error) => {
        if (process.env.NODE_ENV === "development") {
          console.warn("[uptime-monitor-socket] connect_error", err.message)
        }
      })

      socketRef.current = socket
    })

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void runFallbackRefresh()
      }
    }, pollIntervalMs)

    const handleVisibilityRefresh = () => {
      if (document.visibilityState === "visible") {
        void runFallbackRefresh()
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityRefresh)

    return () => {
      cancelled = true
      document.removeEventListener("visibilitychange", handleVisibilityRefresh)
      window.clearInterval(intervalId)
      joinedOrgRef.current = null
      if (socketRef.current) {
        socketRef.current.removeAllListeners()
        socketRef.current.disconnect()
        socketRef.current = null
      }
    }
  }, [enabled, organizationId, pollIntervalMs])
}
