"use client"

import { useEffect, useMemo } from "react"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import {
  fetchDashboardData,
  selectDashboardData,
  selectDashboardLoading,
  selectDashboardError,
  selectDashboardEntry,
  type DashboardData,
} from "@/store/slices/dashboardSlice"

const CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes – avoid refetch when switching back to same org or "all orgs"

export type { DashboardData } from "@/store/slices/dashboardSlice"
export type { DashboardAssetCounts, KeyMetrics, SeverityCounts } from "@/store/slices/dashboardSlice"

/**
 * Fetches all dashboard data from a single GET /api/dashboard endpoint via Redux.
 * Data is restricted to the user's subscription organizations only.
 * Dispatches fetchDashboardData(orgKey) when orgKey changes; uses cached data when fresh.
 */
export function useDashboardData(): {
  data: DashboardData
  loading: boolean
  error: string | null
} {
  const dispatch = useAppDispatch()
  const { selectedOrganizations } = useCubeSightUI()
  const { organizations } = useOrganizations()

  const orgKey = useMemo(() => {
    if (selectedOrganizations.length !== 1) return ""
    const selectedId = selectedOrganizations[0]
    const org = organizations.find((o) => o.id === selectedId || String(o.numericId) === selectedId)
    const num = org?.numericId ?? (Number.isFinite(Number(selectedId)) ? Number(selectedId) : null)
    return num != null && Number.isFinite(num) ? String(num) : selectedId
  }, [selectedOrganizations, organizations])

  const data = useAppSelector((state) => selectDashboardData(orgKey)(state))
  const loading = useAppSelector((state) => selectDashboardLoading(orgKey)(state))
  const error = useAppSelector(selectDashboardError)
  const entry = useAppSelector((state) => selectDashboardEntry(orgKey)(state))

  // Refetch only when no cache or cache is stale (past TTL). Cached data is always shown by selector so UI is instant when switching orgs.
  useEffect(() => {
    if (loading) return
    const hasFreshCache = entry && Date.now() - entry.ts < CACHE_TTL_MS
    if (hasFreshCache) return
    dispatch(fetchDashboardData(orgKey))
  }, [orgKey, dispatch, entry?.ts, loading])

  return { data, loading, error }
}
