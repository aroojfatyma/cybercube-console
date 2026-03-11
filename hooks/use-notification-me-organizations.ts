"use client"

import { useCallback, useEffect, useState } from "react"
import { apiClient } from "@/lib/api-client"

export type NotificationMeOrg = { id: number; org_id: string; brandName: string }

export function useNotificationMeOrganizations(): {
  organizations: NotificationMeOrg[]
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
} {
  const [organizations, setOrganizations] = useState<NotificationMeOrg[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await apiClient.getNotificationMeOrganizations()
    if (res.error || !res.data) {
      setError(res.error ?? "Failed to load organizations")
      setOrganizations([])
    } else {
      setOrganizations(Array.isArray(res.data) ? res.data : [])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    refetch()
  }, [refetch])

  return { organizations, loading, error, refetch }
}
