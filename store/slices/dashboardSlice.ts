import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit'
import type { RootState } from '../index'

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

export type DashboardData = {
  assetCounts: DashboardAssetCounts
  keyMetrics: KeyMetrics
  severityCounts: SeverityCounts
  issueTypeCounts: Record<string, number>
  totalIssues: number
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

const defaultDashboardData: DashboardData = {
  assetCounts: defaultAssetCounts,
  keyMetrics: defaultKeyMetrics,
  severityCounts: defaultSeverityCounts,
  issueTypeCounts: {},
  totalIssues: 0,
}

const CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes – reuse cache when switching orgs

interface DashboardState {
  /** Cached data per org key; empty string = all orgs */
  dataByOrgKey: Record<string, { data: DashboardData; ts: number }>
  loading: boolean
  error: string | null
  /** Org key we are currently loading (if any) */
  loadingOrgKey: string | null
}

const initialState: DashboardState = {
  dataByOrgKey: {},
  loading: false,
  error: null,
  loadingOrgKey: null,
}

export type FetchDashboardPayload = {
  /** Cache key for org + timeline combination */
  cacheKey: string
  /** org_id (string) for drp-be */
  orgKey: string
  /** Required timeline start date (YYYY-MM-DD) */
  startDate: string
  /** Optional timeline end date (YYYY-MM-DD) */
  endDate?: string
}

/** Dedupe in-flight requests: multiple dispatches for same org+timeline share one fetch. */
const inFlightByCacheKey = new Map<string, Promise<DashboardData>>()

export const fetchDashboardData = createAsyncThunk<
  DashboardData,
  FetchDashboardPayload,
  { state: RootState }
>(
  'dashboard/fetch',
  async (payload, { getState }) => {
    const { cacheKey, orgKey, startDate, endDate } = payload
    const existing = inFlightByCacheKey.get(cacheKey)
    if (existing) return existing

    const promise = (async (): Promise<DashboardData> => {
      const params = new URLSearchParams()
      if (orgKey) params.set('org_id', orgKey)
      params.set('startDate', startDate)
      if (endDate) params.set('endDate', endDate)
      const qs = params.toString()
      const suffix = qs ? `?${qs}` : ''
      const stateToken = getState().auth?.token ?? null
      const localStorageToken =
        typeof window !== 'undefined'
          ? window.localStorage.getItem('cybercube_token') || window.localStorage.getItem('cyber_cube_auth_token')
          : null
      const token = stateToken || localStorageToken
      const headers: HeadersInit = { Accept: 'application/json' }
      if (token) (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`
      const fetchOpts: RequestInit = { method: 'GET', headers, credentials: 'include' }
      const dashboardRes = await fetch(`/api/dashboard${suffix}`, fetchOpts)
      const dashboardJson = await dashboardRes.json().catch(() => ({}))
      if (!dashboardRes.ok) {
        throw new Error(
          (dashboardJson as { error?: string })?.error ?? 'Failed to load dashboard data'
        )
      }
      return {
        assetCounts:
          (dashboardJson as { assetCounts?: DashboardAssetCounts }).assetCounts ?? defaultAssetCounts,
        keyMetrics: (dashboardJson as { keyMetrics?: KeyMetrics }).keyMetrics ?? defaultKeyMetrics,
        severityCounts:
          (dashboardJson as { severityCounts?: SeverityCounts }).severityCounts ?? defaultSeverityCounts,
        issueTypeCounts:
          (dashboardJson as { issueTypeCounts?: Record<string, number> }).issueTypeCounts ?? {},
        totalIssues: Number((dashboardJson as { totalIssues?: number }).totalIssues) ?? 0,
      }
    })()
    inFlightByCacheKey.set(cacheKey, promise)
    try {
      return await promise
    } finally {
      inFlightByCacheKey.delete(cacheKey)
    }
  }
)

const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState,
  reducers: {
    clearDashboardCache: (state) => {
      state.dataByOrgKey = {}
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchDashboardData.pending, (state, action) => {
        state.loading = true
        state.error = null
        state.loadingOrgKey = action.meta.arg.cacheKey
      })
      .addCase(fetchDashboardData.fulfilled, (state, action) => {
        state.loading = false
        state.loadingOrgKey = null
        state.error = null
        const cacheKey = action.meta.arg.cacheKey
        state.dataByOrgKey[cacheKey] = { data: action.payload, ts: Date.now() }
      })
      .addCase(fetchDashboardData.rejected, (state, action) => {
        state.loading = false
        state.loadingOrgKey = null
        state.error = action.error.message ?? 'Failed to load dashboard'
      })
  },
})

export const { clearDashboardCache } = dashboardSlice.actions
export default dashboardSlice.reducer

/** Selector: get dashboard data for orgKey. Returns cached data when available (even if stale) so UI shows instantly when switching orgs. */
export function selectDashboardData(orgKey: string): (state: RootState) => DashboardData {
  return (state: RootState) => {
    const entry = state.dashboard?.dataByOrgKey?.[orgKey]
    if (entry) return entry.data
    return defaultDashboardData
  }
}

/** Selector: is dashboard loading for this orgKey? */
export function selectDashboardLoading(orgKey: string): (state: RootState) => boolean {
  return (state: RootState) =>
    state.dashboard?.loading === true && state.dashboard?.loadingOrgKey === orgKey
}

export function selectDashboardError(state: RootState): string | null {
  return state.dashboard?.error ?? null
}

/** Selector: raw cache entry for orgKey (for TTL check in hook). */
export function selectDashboardEntry(orgKey: string): (state: RootState) => { data: DashboardData; ts: number } | null {
  return (state: RootState) => state.dashboard?.dataByOrgKey?.[orgKey] ?? null
}
