"use client"

import { useCallback, useEffect, useMemo } from "react"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { resolveCubeSightDateRange } from "@/lib/cubesight-timeline"
import {
  buildOrganizationScopeKey,
  getResolvedNumericOrgId,
} from "@/lib/cubex-org-ids"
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
 * Fetches dashboard data via Redux from GET /api/dashboard with org and timeline params.
 * Dispatches fetchDashboardData when orgKey changes; uses cached data when fresh.
 */
export function useDashboardData(): {
  data: DashboardData
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
  filters: {
    orgKey: string
    startDate: string
    endDate: string
  }
} {
  const dispatch = useAppDispatch()
  const { selectedOrganizations, dateFilterMode, customStartDate, customEndDate } = useCubeSightUI()
  const { organizations } = useOrganizations()
  const { isInternalUser } = useCurrentUserProfile()

  const { startDate, endDate } = useMemo(
    () => resolveCubeSightDateRange(dateFilterMode, customStartDate, customEndDate),
    [dateFilterMode, customStartDate, customEndDate],
  )

  // orgKey = comma-separated org_id for drp-be.
  // Universal rule: all organizations selected (empty header OR every org explicitly selected)
  // → omit org_id so the API scopes to all accessible orgs.
  const orgKey = useMemo(() => {
    if (selectedOrganizations.length === 0) return ""

    const allNumericIds = organizations
      .map((organization) => getResolvedNumericOrgId(organization))
      .filter((id): id is number => id != null)
    if (
      allNumericIds.length > 0 &&
      selectedOrganizations.length >= allNumericIds.length &&
      allNumericIds.every((id) => selectedOrganizations.includes(id))
    ) {
      return ""
    }

    return buildOrganizationScopeKey(organizations, selectedOrganizations)
  }, [organizations, selectedOrganizations])

  const queryKey = useMemo(() => `${orgKey}|${startDate}|${endDate}`, [orgKey, startDate, endDate])

  const data = useAppSelector((state) => selectDashboardData(queryKey)(state))
  const loading = useAppSelector((state) => selectDashboardLoading(queryKey)(state))
  const error = useAppSelector(selectDashboardError)
  const entry = useAppSelector((state) => selectDashboardEntry(queryKey)(state))

  // Refetch only when no cache or cache is stale (past TTL). Cached data is always shown by selector so UI is instant when switching orgs.
  useEffect(() => {
    if (organizations.length === 0 && !isInternalUser) return
    if (loading) return
    const hasFreshCache = entry && Date.now() - entry.ts < CACHE_TTL_MS
    if (hasFreshCache) return
    dispatch(
      fetchDashboardData({
        cacheKey: queryKey,
        orgKey,
        startDate,
        endDate,
      }),
    )
  }, [dispatch, endDate, entry?.ts, isInternalUser, loading, orgKey, organizations.length, queryKey, startDate])

  const refetch = useCallback(async () => {
    await dispatch(
      fetchDashboardData({
        cacheKey: queryKey,
        orgKey,
        startDate,
        endDate,
      }),
    )
  }, [dispatch, endDate, orgKey, queryKey, startDate])

  return {
    data,
    loading,
    error,
    refetch,
    filters: {
      orgKey,
      startDate,
      endDate,
    },
  }
}
