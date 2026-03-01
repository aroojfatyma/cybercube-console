"use client"

import { useEffect, useMemo, useRef } from "react"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import {
  clearDashboardCache,
  fetchDashboardData,
  selectDashboardData,
  selectDashboardLoading,
  selectDashboardError,
  selectDashboardEntry,
  type DashboardData,
} from "@/store/slices/dashboardSlice"

const CACHE_TTL_MS = 60_000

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
  const prevOrgKeyRef = useRef<string | undefined>(undefined)

  // Clear dashboard cache when organization changes so risk profile and dashboard refetch for the new org.
  useEffect(() => {
    const prev = prevOrgKeyRef.current
    prevOrgKeyRef.current = orgKey
    if (prev !== undefined && prev !== orgKey) {
      dispatch(clearDashboardCache())
    }
  }, [orgKey, dispatch])

  // Dispatch as soon as we need data for current orgKey; don't block on loading so UI can update
  // immediately when the response arrives (avoids delay from waiting on a stale loading state).
  useEffect(() => {
    const cached = entry && Date.now() - entry.ts < CACHE_TTL_MS
    if (cached) return
    dispatch(fetchDashboardData(orgKey))
  }, [orgKey, dispatch, entry?.ts])

  return { data, loading, error }
}
