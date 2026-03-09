"use client"

import { useEffect, useRef, useCallback } from "react"
import { toast } from "sonner"
import { useDispatch } from "react-redux"
import { API_CONFIG } from "@/lib/api-config"
import type { NotifyPayload } from "@/types/notifications-socket"
import { addNotification } from "@/store/slices/notificationsSlice"

/**
 * Connects to drp-be Socket.IO /notifications namespace and shows a toast for each 'notify' event.
 * Use inside a client component; only runs in the browser when enabled is true.
 */
export function useNotificationsSocket(enabled: boolean = true) {
  const socketRef = useRef<ReturnType<typeof import("socket.io-client").io> | null>(null)

  const dispatch = useDispatch()

  const showToast = useCallback(
    (payload: NotifyPayload) => {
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
    if (typeof window === "undefined" || !enabled) return

    const url = API_CONFIG.notificationsSocketURL
    if (!url) return

    let cancelled = false

    import("socket.io-client").then(({ io }) => {
      if (cancelled) return

      const socket = io(url, {
        path: "/socket.io",
        transports: ["websocket", "polling"],
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
      })

      socket.on("connect", () => {
        if (process.env.NODE_ENV === "development") {
          console.debug("[notifications-socket] connected")
        }
      })

      socket.on("notify", (payload: NotifyPayload) => {
        showToast(payload)
      })

      socket.on("connect_error", (err: Error) => {
        if (process.env.NODE_ENV === "development") {
          console.warn("[notifications-socket] connect_error", err.message)
        }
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
