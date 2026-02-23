"use client"

import { useEffect, useState, useMemo } from "react"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { getCachedScansOrDeriveFromAll, setCachedScans } from "@/app/issues/scans-cache"
import type { Scan } from "@/app/issues/types"

export type KeyMetrics = {
  /** Total finding/scan count */
  totalIssues: number
  /** Distinct assets that have at least one finding */
  assetsWithActiveIssues: number
  /** Distinct assets that have at least one critical finding */
  assetsWithCriticalIssues: number
  /** Scans currently in progress */
  inProgressCount: number
  /** Scans completed in the last 7 days (proxy for "recently resolved/completed") */
  completedLast7Days: number
  /** Last 7 days: date string (YYYY-MM-DD) -> count for trend chart */
  issueCountByDay: { date: string; label: string; count: number }[]
}

/**
 * Returns key dashboard metrics from scans: total issues, assets with issues,
 * assets with critical issues, in-progress, recently completed, and trend.
 */
export function useDashboardKeyMetrics(): { metrics: KeyMetrics; loading: boolean } {
  const { selectedOrganizations } = useCubeSightUI()
  const { organizations } = useOrganizations()
  const orgKey = useMemo(() => {
    if (selectedOrganizations.length !== 1) return ""
    const selectedId = selectedOrganizations[0]
    const org = organizations.find((o) => o.id === selectedId || String(o.numericId) === selectedId)
    const num = org?.numericId ?? (Number.isFinite(Number(selectedId)) ? Number(selectedId) : null)
    return num != null && Number.isFinite(num) ? String(num) : ""
  }, [selectedOrganizations, organizations])

  const [scans, setScans] = useState<Scan[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const cached = getCachedScansOrDeriveFromAll(orgKey)
    if (cached != null) {
      setScans(cached)
      setLoading(false)
      return
    }
    let aborted = false
    setLoading(true)
    fetch("/api/scans", { method: "GET", headers: { Accept: "application/json" }, cache: "default" })
      .then((res) => res.json().catch(() => ({})))
      .then((data) => {
        if (aborted) return
        const list: Scan[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data?.scans)
              ? data.scans
              : []
        setCachedScans("", list)
        const forOrg = orgKey ? list.filter((s) => s.orgId === Number(orgKey)) : list
        if (orgKey) setCachedScans(orgKey, forOrg)
        setScans(forOrg)
      })
      .finally(() => {
        if (!aborted) setLoading(false)
      })
    return () => {
      aborted = true
    }
  }, [orgKey])

  const metrics = useMemo((): KeyMetrics => {
    const assetSet = new Set<string>()
    const criticalAssetSet = new Set<string>()
    let inProgress = 0
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
    sevenDaysAgo.setHours(0, 0, 0, 0)
    let completedLast7 = 0
    const dayCounts: Record<string, number> = {}

    for (const s of scans) {
      const key = String(s.asset_value ?? s.asset_id ?? s.id)
      if (key) assetSet.add(key)
      const sev = (s.issues_taxonomy?.severity ?? "").toLowerCase().trim()
      const isCritical = sev === "critical"
      if (isCritical && key) criticalAssetSet.add(key)
      if (s.status === "running") inProgress++
      const completedAt = s.completedAt ?? s.updatedAt ?? s.createdAt
      if (completedAt) {
        const d = new Date(completedAt)
        if (d >= sevenDaysAgo) {
          completedLast7++
          const dateKey = d.toISOString().slice(0, 10)
          dayCounts[dateKey] = (dayCounts[dateKey] ?? 0) + 1
        }
      }
    }

    const issueCountByDay: { date: string; label: string; count: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const dateKey = d.toISOString().slice(0, 10)
      const label = i === 0 ? "Today" : i === 1 ? "Yesterday" : d.toLocaleDateString(undefined, { weekday: "short" })
      issueCountByDay.push({ date: dateKey, label, count: dayCounts[dateKey] ?? 0 })
    }

    return {
      totalIssues: scans.length,
      assetsWithActiveIssues: assetSet.size,
      assetsWithCriticalIssues: criticalAssetSet.size,
      inProgressCount: inProgress,
      completedLast7Days: completedLast7,
      issueCountByDay,
    }
  }, [scans])

  return { metrics, loading }
}
