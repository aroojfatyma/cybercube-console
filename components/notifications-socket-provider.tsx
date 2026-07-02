"use client"

import { useAuth } from "@/contexts/auth-context"
import { useNotificationInbox } from "@/hooks/use-notification-inbox"
import { useNotificationsSocket } from "@/hooks/use-notifications-socket"

/**
 * Client component that connects to drp-be /notifications WebSocket and shows toasts
 * for each 'notify' event. It also hydrates the inbox into Redux once after auth
 * so the bell badge and popover have fresh data before the user opens them.
 */
export function NotificationsSocketProvider() {
  const { isAuthenticated } = useAuth()
  const { refetch } = useNotificationInbox({
    limit: 50,
    refetchOnMount: !!isAuthenticated,
  })
  useNotificationsSocket(!!isAuthenticated, { refreshInbox: refetch })
  return null
}
