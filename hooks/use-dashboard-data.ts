"use client"

import { useEffect, useState, useMemo } from "react"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { store } from "@/store"

export type DashboardAssetCounts = {
  domains: number
  hosts: number
  ips: number
  portsServices: number
  totalFour: number
  total: number
}

export type KeyMetrics = {
  totalIssues: number
  assetsWithActiveIssues: number
  assetsWithCriticalIssues: number
  inProgressCount: number
  completedLast7Days: number
  issueCountByDay: { date: string; label: string; count: number }[]
}

export type SeverityCounts = {
  critical: number
  high: number
  medium: number
  low: number
  info: number
}

const defaultAssetCounts: DashboardAssetCounts = {
  domains: 0,
  hosts: 0,
  ips: 0,
  portsServices: 0,
  totalFour: 0,
  total: 0,
}

const defaultKeyMetrics: KeyMetrics = {
  totalIssues: 0,
  assetsWithActiveIssues: 0,
  assetsWithCriticalIssues: 0,
  inProgressCount: 0,
  completedLast7Days: 0,
  issueCountByDay: [],
}

const defaultSeverityCounts: SeverityCounts = {
  critical: 0,
  high: 0,
  medium: 0,
  low: 0,
  info: 0,
}

/** In-flight request per org key so multiple callers share one request. */
const pendingByKey = new Map<string, Promise<DashboardData>>()
const cacheByKey = new Map<string, { data: DashboardData; ts: number }>()
const CACHE_TTL_MS = 60_000

export type DashboardData = {
  assetCounts: DashboardAssetCounts
  keyMetrics: KeyMetrics
  severityCounts: SeverityCounts
  issueTypeCounts: Record<string, number>
  totalIssues: number
}

/**
 * Fetches all dashboard data from a single GET /api/dashboard endpoint.
 * Data is restricted to the user's subscription organizations only.
 * Shares one request per org filter; multiple components can call this hook.
 */
export function useDashboardData(): {
  data: DashboardData
  loading: boolean
  error: string | null
} {
  const { selectedOrganizations } = useCubeSightUI()
  const { organizations } = useOrganizations()
  const orgKey = useMemo(() => {
    if (selectedOrganizations.length !== 1) return ""
    const selectedId = selectedOrganizations[0]
    const org = organizations.find((o) => o.id === selectedId || String(o.numericId) === selectedId)
    const num = org?.numericId ?? (Number.isFinite(Number(selectedId)) ? Number(selectedId) : null)
    return num != null && Number.isFinite(num) ? String(num) : selectedId
  }, [selectedOrganizations, organizations])

  const [data, setData] = useState<DashboardData>(() => ({
    assetCounts: defaultAssetCounts,
    keyMetrics: defaultKeyMetrics,
    severityCounts: defaultSeverityCounts,
    issueTypeCounts: {},
    totalIssues: 0,
  }))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const cached = cacheByKey.get(orgKey)
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      setData(cached.data)
      setLoading(false)
      setError(null)
      return
    }

    let existing = pendingByKey.get(orgKey)
    if (!existing) {
      const url = orgKey ? `/api/dashboard?org_id=${encodeURIComponent(orgKey)}` : "/api/dashboard"
      const token = typeof window !== "undefined" ? store.getState().auth?.token ?? null : null
      const headers: HeadersInit = { Accept: "application/json" }
      if (token) (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`
      existing = fetch(url, { method: "GET", headers, credentials: "include" })
        .then((res) => res.json().catch(() => ({})))
        .then((json) => {
          const assetCounts = json.assetCounts ?? defaultAssetCounts
          const keyMetrics = json.keyMetrics ?? defaultKeyMetrics
          const severityCounts = json.severityCounts ?? defaultSeverityCounts
          const issueTypeCounts = json.issueTypeCounts ?? {}
          const totalIssues = Number(json.totalIssues) ?? 0
          const result: DashboardData = {
            assetCounts,
            keyMetrics,
            severityCounts,
            issueTypeCounts,
            totalIssues,
          }
          cacheByKey.set(orgKey, { data: result, ts: Date.now() })
          return result
        })
        .finally(() => {
          pendingByKey.delete(orgKey)
        })
      pendingByKey.set(orgKey, existing)
    }

    let aborted = false
    setLoading(true)
    setError(null)
    existing
      .then((result) => {
        if (!aborted) {
          setData(result)
          setError(null)
        }
      })
      .catch((err) => {
        if (!aborted) {
          setData({
            assetCounts: defaultAssetCounts,
            keyMetrics: defaultKeyMetrics,
            severityCounts: defaultSeverityCounts,
            issueTypeCounts: {},
            totalIssues: 0,
          })
          setError(err instanceof Error ? err.message : "Failed to load dashboard")
        }
      })
      .finally(() => {
        if (!aborted) setLoading(false)
      })
    return () => {
      aborted = true
    }
  }, [orgKey])

  return { data, loading, error }
}
