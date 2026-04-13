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

/**
 * Connects to drp-be Socket.IO /notifications namespace and shows a toast for each 'notify' event.
 * Handles connect, disconnect, reconnect, and all edge cases. Only runs in the browser when enabled.
 */
export function useNotificationsSocket(enabled: boolean = true) {
  const socketRef = useRef<ReturnType<typeof import("socket.io-client").io> | null>(null)
  const isMountedRef = useRef(true)
  const reconnectingToastShownRef = useRef(false)
  const hasConnectedOnceRef = useRef(false)

  const dispatch = useDispatch()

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
        transports: ["websocket"],
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
      })

      socket.on("connect", () => {
        hasConnectedOnceRef.current = true
        reconnectingToastShownRef.current = false
        if (process.env.NODE_ENV === "development") {
          console.debug("[notifications-socket] connected")
        }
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
      })

      socket.on("connect_error", (err: Error) => {
        if (process.env.NODE_ENV === "development") {
          console.warn("[notifications-socket] connect_error", err.message)
        }
        // No toast here – reconnection will run; user sees toast on reconnect_failed or reconnect
      })

      socketRef.current = socket
    })

    return () => {
      cancelled = true
      if (socketRef.current) {
        socketRef.current.removeAllListeners()
        socketRef.current.disconnect()
        socketRef.current = null
      }
    }
  }, [enabled, showToast])

  return { connected: !!socketRef.current }
}
