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
import { getFindingsOrgQueryKey } from "@/lib/cubesight-findings-org"

const CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes – avoid refetch when switching back to same org or "all orgs"

export type { DashboardData } from "@/store/slices/dashboardSlice"
export type { DashboardAssetCounts, KeyMetrics, SeverityCounts } from "@/store/slices/dashboardSlice"

/**
 * Fetches dashboard data via Redux: parallel GET /api/dashboard/assets and /api/dashboard/issues
 * (same org query as before). Data is restricted to the user's subscription organizations.
 * Dispatches fetchDashboardData when orgKey changes; uses cached data when fresh.
 */
export function useDashboardData(): {
  data: DashboardData
  loading: boolean
  error: string | null
} {
  const dispatch = useAppDispatch()
  const { selectedOrganizations } = useCubeSightUI()
  const { organizations } = useOrganizations()

  // orgKey = comma-separated org_id for drp-be (so counts match selected orgs). Empty = all subscription orgs (client sees only their orgs).
  // orgKeyNumeric = comma-separated numeric ids for jobs-server issues. Sorted for stable cache key.
  // selectedOrganizations are numeric ids; match by numericId or by id when selectedId is string (e.g. org_id hash).
  const { orgKey, orgKeyNumeric } = useMemo(() => {
    if (selectedOrganizations.length === 0) return { orgKey: "", orgKeyNumeric: undefined as string | undefined }
    const matchedOrgs = selectedOrganizations
      .map((selectedId) =>
        organizations.find(
          (o) =>
            o.numericId === selectedId ||
            String(o.numericId) === String(selectedId) ||
            o.id === String(selectedId)
        )
      )
      .filter((o): o is NonNullable<typeof o> => o != null)
    const ids = [...new Set(matchedOrgs.map((o) => o.id).filter(Boolean))].sort()
    const numericIds = [...new Set(matchedOrgs.map((o) => o.numericId).filter((n): n is number => n != null && Number.isFinite(n)))].sort((a, b) => a - b)
    const orgKey = ids.join(",")
    const orgKeyNumeric = numericIds.length > 0 ? numericIds.join(",") : undefined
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
    dispatch(
      fetchDashboardData(
        orgKeyNumeric
          ? { orgKey, orgKeyNumeric }
          : orgKey
      )
    )
  }, [orgKey, orgKeyNumeric, dispatch, entry?.ts, loading])

  return { data, loading, error }
}
