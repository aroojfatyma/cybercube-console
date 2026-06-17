"use client"

import { useEffect, useRef } from "react"
import { getUptimeMonitorStreamUrl, parseSseBuffer } from "@/lib/uptime-monitor-stream"
import { getAuthToken } from "@/lib/utils"
import type { UptimeMonitorStreamMessage } from "@/types/uptime-monitor-stream"

const RECONNECT_BASE_MS = 2_000
const RECONNECT_MAX_MS = 30_000

type UseUptimeMonitorStreamOptions = {
  monitorId: number | null
  enabled?: boolean
  onMessage?: (message: UptimeMonitorStreamMessage) => void
  onConnectedChange?: (connected: boolean) => void
}

/**
 * Per-monitor SSE from drp-be: GET /uptime-monitoring/:id/stream
 * Uses fetch() + JWT (EventSource cannot send Authorization headers).
 */
export function useUptimeMonitorStream({
  monitorId,
  enabled = true,
  onMessage,
  onConnectedChange,
}: UseUptimeMonitorStreamOptions) {
  const onMessageRef = useRef(onMessage)
  const onConnectedChangeRef = useRef(onConnectedChange)

  useEffect(() => {
    onMessageRef.current = onMessage
  }, [onMessage])

  useEffect(() => {
    onConnectedChangeRef.current = onConnectedChange
  }, [onConnectedChange])

  useEffect(() => {
    if (typeof window === "undefined" || !enabled || monitorId == null) return

    let disposed = false
    let activeController: AbortController | null = null
    let reconnectTimer: number | null = null
    let reconnectAttempt = 0
    let pausedByVisibility = document.visibilityState === "hidden"

    const clearReconnect = () => {
      if (reconnectTimer != null) {
        window.clearTimeout(reconnectTimer)
        reconnectTimer = null
      }
    }

    const stopActive = () => {
      activeController?.abort()
      activeController = null
    }

    const setConnected = (connected: boolean) => {
      onConnectedChangeRef.current?.(connected)
    }

    const scheduleReconnect = () => {
      if (disposed || pausedByVisibility) return
      clearReconnect()
      const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** reconnectAttempt)
      reconnectAttempt += 1
      reconnectTimer = window.setTimeout(() => {
        void start()
      }, delay)
    }

    const start = async () => {
      if (disposed || pausedByVisibility || monitorId == null) return

      stopActive()
      const token = getAuthToken()
      if (!token) {
        setConnected(false)
        scheduleReconnect()
        return
      }

      const controller = new AbortController()
      activeController = controller

      try {
        const response = await fetch(getUptimeMonitorStreamUrl(monitorId), {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "text/event-stream",
          },
          signal: controller.signal,
          cache: "no-store",
        })

        if (!response.ok || !response.body) {
          throw new Error(`uptime stream ${response.status}`)
        }

        reconnectAttempt = 0
        setConnected(true)

        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ""

        while (!disposed && !controller.signal.aborted) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const parsed = parseSseBuffer(buffer)
          buffer = parsed.rest

          for (const message of parsed.messages) {
            onMessageRef.current?.({
              eventName: message.event,
              data: message.data,
            })
          }
        }
      } catch (error) {
        if (
          !disposed &&
          !(error instanceof DOMException && error.name === "AbortError") &&
          process.env.NODE_ENV === "development"
        ) {
          console.warn("[uptime-monitor-stream] disconnected", error)
        }
      } finally {
        const wasActive = activeController === controller
        if (wasActive) {
          activeController = null
          setConnected(false)
        }

        if (!disposed && wasActive && !controller.signal.aborted) {
          scheduleReconnect()
        }
      }
    }

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        pausedByVisibility = true
        clearReconnect()
        stopActive()
        setConnected(false)
        return
      }

      pausedByVisibility = false
      reconnectAttempt = 0
      void start()
    }

    if (!pausedByVisibility) {
      void start()
    }

    document.addEventListener("visibilitychange", handleVisibility)

    return () => {
      disposed = true
      clearReconnect()
      stopActive()
      document.removeEventListener("visibilitychange", handleVisibility)
      setConnected(false)
    }
  }, [enabled, monitorId])
}
