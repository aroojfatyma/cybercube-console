"use client"

import { useEffect, useRef, useCallback } from "react"
import { toast } from "sonner"
import { useDispatch } from "react-redux"
import { API_CONFIG } from "@/lib/api-config"
import type { NotifyPayload } from "@/types/notifications-socket"
import { addNotification } from "@/store/slices/notificationsSlice"

/** Socket.IO disconnect reasons (server, client, transport, ping) */
const DISCONNECT_REASON = {
  SERVER: "io server disconnect",
  CLIENT: "io client disconnect",
  PING_TIMEOUT: "ping timeout",
  TRANSPORT_CLOSE: "transport close",
  TRANSPORT_ERROR: "transport error",
} as const

const FALLBACK_REFRESH_INTERVAL_MS = 15000

/**
 * Connects to drp-be Socket.IO /notifications namespace and shows a toast for each 'notify' event.
 * Handles connect, disconnect, reconnect, and all edge cases. Only runs in the browser when enabled.
 */
export function useNotificationsSocket(
  enabled: boolean = true,
  options?: {
    refreshInbox?: () => Promise<void>
    pollIntervalMs?: number
  }
) {
  const socketRef = useRef<ReturnType<typeof import("socket.io-client").io> | null>(null)
  const isMountedRef = useRef(true)
  const reconnectingToastShownRef = useRef(false)
  const hasConnectedOnceRef = useRef(false)
  const refreshInFlightRef = useRef(false)

  const dispatch = useDispatch()
  const refreshInbox = options?.refreshInbox
  const pollIntervalMs = options?.pollIntervalMs ?? FALLBACK_REFRESH_INTERVAL_MS

  const showToast = useCallback(
    (payload: NotifyPayload) => {
      if (!isMountedRef.current) return
      dispatch(addNotification(payload))
      const message = payload.message ?? payload.title ?? "Notification"
      const type = payload.type ?? "info"
      if (type === "error") {
        toast.error(message)
      } else if (type === "success") {
        toast.success(message)
      } else if (type === "warning") {
        toast.warning(message)
      } else {
        toast.info(message)
      }
    },
    [dispatch]
  )

  const safeRefreshInbox = useCallback(async () => {
    if (!refreshInbox || refreshInFlightRef.current) return
    refreshInFlightRef.current = true
    try {
      await refreshInbox()
    } catch {
      // Ignore refresh failures here; the socket connection itself has its own error handling.
    } finally {
      refreshInFlightRef.current = false
    }
  }, [refreshInbox])

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (typeof window === "undefined" || !enabled) return

    const url = API_CONFIG.notificationsSocketURL
    if (!url) return

    let cancelled = false
    reconnectingToastShownRef.current = false
    hasConnectedOnceRef.current = false

    const safeToast = (fn: () => void) => {
      if (isMountedRef.current && !cancelled) fn()
    }

    import("socket.io-client").then(({ io }) => {
      if (cancelled) return

      const socket = io(url, {
        path: "/socket.io",
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        upgrade: true,
      })

      socket.on("connect", () => {
        hasConnectedOnceRef.current = true
        reconnectingToastShownRef.current = false
        if (process.env.NODE_ENV === "development") {
          console.debug("[notifications-socket] connected")
        }
        void safeRefreshInbox()
      })

      socket.on("disconnect", (reason: string) => {
        if (process.env.NODE_ENV === "development") {
          console.debug("[notifications-socket] disconnected", reason)
        }
        if (cancelled) return

        switch (reason) {
          case DISCONNECT_REASON.SERVER:
            safeToast(() => toast.info("Notifications disconnected"))
            break
          case DISCONNECT_REASON.CLIENT:
            // Intentional (e.g. logout, unmount) – no toast
            break
          case DISCONNECT_REASON.PING_TIMEOUT:
          case DISCONNECT_REASON.TRANSPORT_CLOSE:
          case DISCONNECT_REASON.TRANSPORT_ERROR:
          default:
            if (!reconnectingToastShownRef.current) {
              reconnectingToastShownRef.current = true
              safeToast(() => toast.warning("Connection lost. Reconnecting…"))
            }
            break
        }
      })

      socket.on("reconnect", () => {
        reconnectingToastShownRef.current = false
        if (process.env.NODE_ENV === "development") {
          console.debug("[notifications-socket] reconnected")
        }
        void safeRefreshInbox()
        safeToast(() => toast.success("Notifications reconnected"))
      })

      socket.on("reconnect_attempt", (attempt: number) => {
        if (process.env.NODE_ENV === "development") {
          console.debug("[notifications-socket] reconnect_attempt", attempt)
        }
      })

      socket.on("reconnect_error", (err: Error) => {
        if (process.env.NODE_ENV === "development") {
          console.warn("[notifications-socket] reconnect_error", err.message)
        }
      })

      socket.on("reconnect_failed", () => {
        reconnectingToastShownRef.current = false
        if (process.env.NODE_ENV === "development") {
          console.warn("[notifications-socket] reconnect_failed")
        }
        safeToast(() =>
          toast.error(
            hasConnectedOnceRef.current
              ? "Could not reconnect to notifications"
              : "Could not connect to notifications"
          )
        )
      })

      socket.on("notify", (payload: NotifyPayload) => {
        if (cancelled) return
        showToast(payload)
        void safeRefreshInbox()
      })

      socket.on("connect_error", (err: Error) => {
        if (process.env.NODE_ENV === "development") {
          console.warn("[notifications-socket] connect_error", err.message)
        }
        // No toast here – reconnection will run; user sees toast on reconnect_failed or reconnect
      })

      socketRef.current = socket
    })

    const handleVisibilityRefresh = () => {
      if (document.visibilityState === "visible") {
        void safeRefreshInbox()
      }
    }

    const handleWindowFocus = () => {
      void safeRefreshInbox()
    }

    document.addEventListener("visibilitychange", handleVisibilityRefresh)
    window.addEventListener("focus", handleWindowFocus)

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void safeRefreshInbox()
      }
    }, pollIntervalMs)

    return () => {
      cancelled = true
      document.removeEventListener("visibilitychange", handleVisibilityRefresh)
      window.removeEventListener("focus", handleWindowFocus)
      window.clearInterval(intervalId)
      if (socketRef.current) {
        socketRef.current.removeAllListeners()
        socketRef.current.disconnect()
        socketRef.current = null
      }
    }
  }, [enabled, pollIntervalMs, safeRefreshInbox, showToast])

  return { connected: !!socketRef.current }
}
