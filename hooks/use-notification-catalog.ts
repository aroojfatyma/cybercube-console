"use client"

import { useCallback, useEffect, useState } from "react"
import { apiClient } from "@/lib/api-client"
import {
  eventFromCatalog,
  CUBEX_EVENTS_FALLBACK,
  CUBESIGHT_EVENTS_FALLBACK,
  CUBEINTEL_EVENTS_FALLBACK,
  type NotificationEventOption,
  type NotificationPlatform,
} from "@/types/notification-center"

const FALLBACK: Record<string, NotificationEventOption[]> = {
  CUBEX: CUBEX_EVENTS_FALLBACK,
  CUBESIGHT: CUBESIGHT_EVENTS_FALLBACK,
  CUBEINTEL: CUBEINTEL_EVENTS_FALLBACK,
}

export function useNotificationCatalog(
  platform: NotificationPlatform | null,
  isInternal: boolean
): {
  events: NotificationEventOption[]
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
} {
  const backendPlatform = platform === "CubeX" ? "CUBEX" : platform === "CubeSight" ? "CUBESIGHT" : "CUBEINTEL"
  const [events, setEvents] = useState<NotificationEventOption[]>(() =>
    platform ? FALLBACK[backendPlatform] ?? [] : []
  )
  const [loading, setLoading] = useState(!!platform)
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(async () => {
    if (!platform) {
      setEvents([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    const res = await apiClient.getNotificationCatalog(backendPlatform)
    if (res.error || !res.data) {
      setError(res.error ?? "Failed to load catalog")
      setEvents(FALLBACK[backendPlatform] ?? [])
    } else {
      const list = (res.data as { events: { key: string; label: string; internalOnly?: boolean }[] }).events ?? []
      const opts = list.map(eventFromCatalog)
      setEvents(isInternal ? opts : opts.filter((e) => !e.internalOnly))
    }
    setLoading(false)
  }, [platform, backendPlatform, isInternal])

  useEffect(() => {
    refetch()
  }, [refetch])

  return { events, loading, error, refetch }
}
