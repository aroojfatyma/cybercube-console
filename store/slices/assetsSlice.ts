import { createSlice, PayloadAction } from '@reduxjs/toolkit'

export type AssetType =
  | "domains"
  | "hosts"
  | "ips"
  | "portsServices"
  | "certificates"
  | "webAssets"
  | "technologies"
  | "dns"
  | "bins"
  | "executives"
  | "thirdPartyWebsites"
  | "social"

interface AssetCacheEntry {
  data: any[]
  total: number | null
  timestamp: number
  orgIds?: number[]
}

interface AssetsState {
  cache: Record<string, AssetCacheEntry> // Key: `${assetType}_${orgIdsKey}`
  loading: Record<string, boolean>
  errors: Record<string, string | null>
  lastFetched: Record<string, number>
  pendingRequests: Record<string, boolean> // Track pending requests to prevent duplicates
}

const CACHE_DURATION = 5 * 60 * 1000 // 5 minutes

const initialState: AssetsState = {
  cache: {},
  loading: {},
  errors: {},
  lastFetched: {},
  pendingRequests: {},
}

const getCacheKey = (assetType: AssetType, orgIds?: number[]): string => {
  // Create a copy of the array before sorting to avoid mutating read-only arrays
  const orgIdsKey = orgIds && orgIds.length > 0 
    ? [...orgIds].sort((a, b) => a - b).join(',') 
    : 'all'
  return `${assetType}_${orgIdsKey}`
}

const assetsSlice = createSlice({
  name: 'assets',
  initialState,
  reducers: {
    setAssets: (
      state,
      action: PayloadAction<{ assetType: AssetType; data: any[]; total?: number | null; orgIds?: number[] }>
    ) => {
      const { assetType, data, total = null, orgIds } = action.payload
      const key = getCacheKey(assetType, orgIds)
      state.cache[key] = {
        data,
        total: total ?? null,
        timestamp: Date.now(),
        orgIds,
      }
      state.lastFetched[key] = Date.now()
      state.errors[key] = null
    },
    setLoading: (
      state,
      action: PayloadAction<{ assetType: AssetType; loading: boolean; orgIds?: number[] }>
    ) => {
      const { assetType, loading, orgIds } = action.payload
      const key = getCacheKey(assetType, orgIds)
      state.loading[key] = loading
      // Track pending requests
      if (loading) {
        state.pendingRequests[key] = true
      } else {
        delete state.pendingRequests[key]
      }
    },
    setError: (
      state,
      action: PayloadAction<{ assetType: AssetType; error: string | null; orgIds?: number[] }>
    ) => {
      const { assetType, error, orgIds } = action.payload
      const key = getCacheKey(assetType, orgIds)
      state.errors[key] = error
    },
    invalidateCache: (
      state,
      action: PayloadAction<{ assetType?: AssetType; orgIds?: number[] }>
    ) => {
      const { assetType, orgIds } = action.payload
      if (assetType) {
        const key = getCacheKey(assetType, orgIds)
        delete state.cache[key]
        delete state.lastFetched[key]
        delete state.errors[key]
      } else {
        // Clear all cache
        state.cache = {}
        state.lastFetched = {}
        state.errors = {}
      }
    },
    clearCache: (state) => {
      state.cache = {}
      state.loading = {}
      state.errors = {}
      state.lastFetched = {}
    },
  },
})

export const { setAssets, setLoading, setError, invalidateCache, clearCache } = assetsSlice.actions

// Selectors
export const selectAssets = (assetType: AssetType, orgIds?: number[]) => (state: { assets: AssetsState }) => {
  const key = getCacheKey(assetType, orgIds)
  const entry = state.assets.cache[key]
  
  // Check if cache is still valid
  if (entry && Date.now() - entry.timestamp < CACHE_DURATION) {
    return entry.data
  }
  
  return null
}

export const selectAssetsLoading = (assetType: AssetType, orgIds?: number[]) => (state: { assets: AssetsState }) => {
  const key = getCacheKey(assetType, orgIds)
  return state.assets.loading[key] || false
}

export const selectAssetsError = (assetType: AssetType, orgIds?: number[]) => (state: { assets: AssetsState }) => {
  const key = getCacheKey(assetType, orgIds)
  return state.assets.errors[key] || null
}

export const selectIsCacheValid = (assetType: AssetType, orgIds?: number[]) => (state: { assets: AssetsState }) => {
  const key = getCacheKey(assetType, orgIds)
  const entry = state.assets.cache[key]
  if (!entry) return false
  return Date.now() - entry.timestamp < CACHE_DURATION
}

export const selectAssetsTotal = (assetType: AssetType, orgIds?: number[]) => (state: { assets: AssetsState }) => {
  const key = getCacheKey(assetType, orgIds)
  const entry = state.assets.cache[key]
  if (!entry || Date.now() - entry.timestamp >= CACHE_DURATION) return null
  return entry.total ?? null
}

export const selectIsPending = (assetType: AssetType, orgIds?: number[]) => (state: { assets: AssetsState }) => {
  const key = getCacheKey(assetType, orgIds)
  return state.assets.pendingRequests[key] || false
}

export default assetsSlice.reducer

