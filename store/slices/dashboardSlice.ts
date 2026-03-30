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
  /** org_id (string) for drp-be assets */
  orgKey: string
  /** numeric org id for jobs-server scans/issues; when set, sent as org_id_numeric */
  orgKeyNumeric?: string
}

/** Dedupe in-flight requests: multiple dispatches for same orgKey share one fetch. */
const inFlightByOrgKey = new Map<string, Promise<DashboardData>>()

export const fetchDashboardData = createAsyncThunk<
  DashboardData,
  FetchDashboardPayload | string,
  { state: RootState }
>(
  'dashboard/fetch',
  async (payload, { getState }) => {
    const orgKey = typeof payload === 'string' ? payload : payload.orgKey
    const orgKeyNumeric = typeof payload === 'string' ? undefined : payload.orgKeyNumeric
    const existing = inFlightByOrgKey.get(orgKey)
    if (existing) return existing

    const promise = (async (): Promise<DashboardData> => {
      const params = new URLSearchParams()
      if (orgKey) params.set('org_id', orgKey)
      if (orgKeyNumeric) params.set('org_id_numeric', orgKeyNumeric)
      const qs = params.toString()
      const suffix = qs ? `?${qs}` : ''
      const token = getState().auth?.token ?? null
      const headers: HeadersInit = { Accept: 'application/json' }
      if (token) (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`
      const fetchOpts: RequestInit = { method: 'GET', headers, credentials: 'include' }
      const [assetsRes, issuesRes] = await Promise.all([
        fetch(`/api/dashboard/assets${suffix}`, fetchOpts),
        fetch(`/api/dashboard/issues${suffix}`, fetchOpts),
      ])
      const assetsJson = await assetsRes.json().catch(() => ({}))
      const issuesJson = await issuesRes.json().catch(() => ({}))
      if (!assetsRes.ok) {
        throw new Error(
          (assetsJson as { error?: string })?.error ?? 'Failed to load dashboard asset counts'
        )
      }
      if (!issuesRes.ok) {
        throw new Error(
          (issuesJson as { error?: string })?.error ?? 'Failed to load dashboard issue metrics'
        )
      }
      return {
        assetCounts:
          (assetsJson as { assetCounts?: DashboardAssetCounts }).assetCounts ?? defaultAssetCounts,
        keyMetrics: (issuesJson as { keyMetrics?: KeyMetrics }).keyMetrics ?? defaultKeyMetrics,
        severityCounts:
          (issuesJson as { severityCounts?: SeverityCounts }).severityCounts ?? defaultSeverityCounts,
        issueTypeCounts:
          (issuesJson as { issueTypeCounts?: Record<string, number> }).issueTypeCounts ?? {},
        totalIssues: Number((issuesJson as { totalIssues?: number }).totalIssues) ?? 0,
      }
    })()
    inFlightByOrgKey.set(orgKey, promise)
    try {
      return await promise
    } finally {
      inFlightByOrgKey.delete(orgKey)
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
        state.loadingOrgKey = typeof action.meta.arg === 'string' ? action.meta.arg : action.meta.arg.orgKey
      })
      .addCase(fetchDashboardData.fulfilled, (state, action) => {
        state.loading = false
        state.loadingOrgKey = null
        state.error = null
        const orgKey = typeof action.meta.arg === 'string' ? action.meta.arg : action.meta.arg.orgKey
        state.dataByOrgKey[orgKey] = { data: action.payload, ts: Date.now() }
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
