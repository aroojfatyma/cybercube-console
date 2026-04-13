"use client"

import { useAuth } from "@/contexts/auth-context"
import { useNotificationsSocket } from "@/hooks/use-notifications-socket"

/**
 * Client component that connects to drp-be /notifications WebSocket and shows toasts
 * for each 'notify' event. Only connects when the user is authenticated.
 */
export function NotificationsSocketProvider() {
  const { isAuthenticated } = useAuth()
  useNotificationsSocket(!!isAuthenticated)
  return null
}
