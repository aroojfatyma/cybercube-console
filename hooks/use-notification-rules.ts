"use client"

import { useCallback, useEffect, useState } from "react"
import { apiClient } from "@/lib/api-client"
import type { CubeIntelNotificationConditions, NotificationRuleApi } from "@/types/notification-center"

export type NotificationRulesResult = {
  rules: NotificationRuleApi[]
  total: number
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
  createRule: (body: {
    platform: string
    orgScopeType?: string
    orgIds?: number[]
    events: string[]
    channels: string[]
    cubeIntelConditions?: CubeIntelNotificationConditions
    isEnabled?: boolean
  }) => Promise<{ error?: string }>
  updateRule: (id: string, body: Record<string, unknown>) => Promise<{ error?: string }>
  deleteRule: (id: string) => Promise<{ error?: string }>
  toggleRule: (id: string, isEnabled: boolean) => Promise<{ error?: string }>
}

export function useNotificationRules(): NotificationRulesResult {
  const [rules, setRules] = useState<NotificationRuleApi[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await apiClient.getNotificationRules(100, 0)
    if (res.error) {
      setError(res.error)
      setRules([])
      setTotal(0)
    } else if (res.data && typeof res.data === "object" && "rules" in res.data) {
      setRules((res.data as { rules: NotificationRuleApi[] }).rules ?? [])
      setTotal((res.data as { total: number }).total ?? 0)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    refetch()
  }, [refetch])

  const createRule = useCallback(
    async (body: {
      platform: string
      orgScopeType?: string
      orgIds?: number[]
      events: string[]
      channels: string[]
      cubeIntelConditions?: CubeIntelNotificationConditions
      isEnabled?: boolean
    }) => {
      const res = await apiClient.createNotificationRule(body)
      if (res.error) return { error: res.error }
      await refetch()
      return {}
    },
    [refetch]
  )

  const updateRule = useCallback(
    async (id: string, body: Record<string, unknown>) => {
      const res = await apiClient.updateNotificationRule(id, body)
      if (res.error) return { error: res.error }
      await refetch()
      return {}
    },
    [refetch]
  )

  const deleteRule = useCallback(
    async (id: string) => {
      const res = await apiClient.deleteNotificationRule(id)
      if (res.error) return { error: res.error }
      await refetch()
      return {}
    },
    [refetch]
  )

  const toggleRule = useCallback(
    async (id: string, isEnabled: boolean) => {
      const res = await apiClient.toggleNotificationRule(id, isEnabled)
      if (res.error) return { error: res.error }
      await refetch()
      return {}
    },
    [refetch]
  )

  return {
    rules,
    total,
    loading,
    error,
    refetch,
    createRule,
    updateRule,
    deleteRule,
    toggleRule,
  }
}
