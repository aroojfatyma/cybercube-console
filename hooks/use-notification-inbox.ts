"use client"

import { useCallback, useEffect, useState } from "react"
import { useDispatch } from "react-redux"
import { apiClient } from "@/lib/api-client"
import type { NotificationItem } from "@/store/slices/notificationsSlice"
import {
  setNotifications,
  markAllRead,
  markAsRead,
  removeNotification,
} from "@/store/slices/notificationsSlice"
import { PLATFORM_TO_LABEL, EVENT_KEY_TO_LABEL } from "@/types/notification-center"

/** Raw inbox item from API: GET /notifications */
export type InboxItemApi = {
  id: string
  userId?: number
  platform?: string
  eventKey?: string
  orgId?: number | null
  subjectType?: string | null
  subjectId?: string | null
  subjectUrl?: string | null
  title?: string | null
  message?: string | null
  payload?: Record<string, unknown> | null
  isRead?: boolean
  isDeleted?: boolean
  createdAt?: string
}

function mapInboxItemToNotificationItem(item: InboxItemApi): NotificationItem {
  const platformLabel = item.platform ? PLATFORM_TO_LABEL[item.platform] ?? item.platform : undefined
  const eventName =
    (item.eventKey && EVENT_KEY_TO_LABEL[item.eventKey]) ||
    item.title ||
    item.eventKey ||
    "Notification"
  return {
    id: item.id,
    receivedAt: item.createdAt ?? new Date().toISOString(),
    read: item.isRead ?? false,
    platform: platformLabel,
    eventName,
    eventKey: item.eventKey,
    orgId: item.orgId ?? undefined,
    organizationName: "",
    subjectType: item.subjectType ?? undefined,
    subjectIdOrUrl: item.subjectUrl ?? item.subjectId ?? "",
    deepLink: item.subjectUrl ?? undefined,
    payload: item.payload ?? undefined,
  }
}

export function useNotificationInbox(options?: {
  limit?: number
  offset?: number
  /** If false, skip refetch on mount (e.g. use in popover and refetch only when opened). Default true. */
  refetchOnMount?: boolean
}) {
  const dispatch = useDispatch()
  const [items, setItems] = useState<NotificationItem[]>([])
  const [total, setTotal] = useState(0)
  const [unreadCount, setUnreadCount] = useState(0)
  const refetchOnMount = options?.refetchOnMount !== false
  const [loading, setLoading] = useState(refetchOnMount)
  const [error, setError] = useState<string | null>(null)
  const limit = options?.limit ?? 20
  const offset = options?.offset ?? 0

  const refetch = useCallback(async () => {
    setLoading(true)
    setError(null)
    const [listRes, countRes] = await Promise.all([
      apiClient.getNotifications({ limit, offset }),
      apiClient.getNotificationUnreadCount(),
    ])
    const unreadCountFromApi =
      countRes.data && typeof countRes.data === "object" && "count" in countRes.data
        ? (countRes.data as { count: number }).count
        : 0
    setUnreadCount(unreadCountFromApi)

    if (listRes.error) {
      setError(listRes.error)
      setItems([])
      setTotal(0)
    } else if (listRes.data && typeof listRes.data === "object" && "items" in listRes.data) {
      const data = listRes.data as { items: InboxItemApi[]; total: number; limit?: number; offset?: number }
      const mapped = (data.items ?? []).map(mapInboxItemToNotificationItem)
      setItems(mapped)
      setTotal(data.total ?? 0)
      dispatch(setNotifications({ items: mapped, unreadCount: unreadCountFromApi }))
    }
    setLoading(false)
  }, [limit, offset, dispatch])

  useEffect(() => {
    if (refetchOnMount) refetch()
  }, [refetchOnMount, refetch])

  const markAllReadAction = useCallback(async () => {
    const res = await apiClient.markAllNotificationsRead()
    if (!res.error) {
      dispatch(markAllRead())
      setUnreadCount(0)
      await refetch()
    }
  }, [dispatch, refetch])

  const markReadAction = useCallback(
    async (id: string) => {
      const res = await apiClient.markNotificationRead(id)
      if (!res.error) {
        dispatch(markAsRead(id))
        setUnreadCount((c) => Math.max(0, c - 1))
        setItems((prev) =>
          prev.map((i) => (i.id === id ? { ...i, read: true } : i))
        )
      }
    },
    [dispatch]
  )

  const deleteAction = useCallback(
    async (id: string) => {
      const res = await apiClient.deleteNotification(id)
      if (!res.error) {
        dispatch(removeNotification(id))
        const item = items.find((i) => i.id === id)
        if (item && !item.read) setUnreadCount((c) => Math.max(0, c - 1))
        setItems((prev) => prev.filter((i) => i.id !== id))
        setTotal((t) => Math.max(0, t - 1))
      }
    },
    [dispatch, items]
  )

  return {
    items,
    total,
    unreadCount,
    loading,
    error,
    refetch,
    markAllRead: markAllReadAction,
    markRead: markReadAction,
    deleteNotification: deleteAction,
  }
}
