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

  // orgKey = org_id for drp-be assets (single id or comma-separated when multiple selected). Empty = "All" = backend uses all allowed orgs (client = subscription only).
  const { orgKey, orgKeyNumeric } = useMemo(() => {
    if (selectedOrganizations.length === 0) return { orgKey: "", orgKeyNumeric: undefined as string | undefined }
    const sortedIds = [...selectedOrganizations].sort()
    const orgKey = sortedIds.join(",")
    const orgs = organizations.filter((o) => sortedIds.includes(o.id) || sortedIds.includes(String(o.numericId)))
    const numericIds = orgs.map((o) => o.numericId).filter((n): n is number => n != null && Number.isFinite(n))
    const orgKeyNumeric = numericIds.length === 1 ? String(numericIds[0]) : numericIds.length > 1 ? numericIds.join(",") : undefined
    return { orgKey, orgKeyNumeric }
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
    dispatch(fetchDashboardData(orgKeyNumeric != null ? { orgKey, orgKeyNumeric } : orgKey))
  }, [orgKey, orgKeyNumeric, dispatch, entry?.ts, loading])

  return { data, loading, error }
}
