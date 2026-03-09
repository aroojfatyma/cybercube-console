import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { getCacheDuration, getStaleDuration } from '@/lib/cache-config'
import type { CacheEntry } from '@/lib/cache-utils'

interface ApiCacheState {
  pendingRequests: Record<string, boolean> // Only track if request is pending, not the promise itself
  cache: Record<string, CacheEntry> // Enhanced cache with stale-while-revalidate support
}

// Default cache duration (will be overridden by endpoint-specific configs)
const DEFAULT_CACHE_DURATION = 5 * 60 * 1000 // 5 minutes

const initialState: ApiCacheState = {
  pendingRequests: {}, // Only boolean flags, no Promises
  cache: {}, // Enhanced cache entries
}

const apiCacheSlice = createSlice({
  name: 'apiCache',
  initialState,
  reducers: {
    setPendingRequest: (
      state,
      action: PayloadAction<{ key: string }>
    ) => {
      state.pendingRequests[action.payload.key] = true
    },
    removePendingRequest: (state, action: PayloadAction<string>) => {
      delete state.pendingRequests[action.payload]
    },
    setCache: (
      state,
      action: PayloadAction<{ key: string; data: any; etag?: string }>
    ) => {
      const now = Date.now()
      state.cache[action.payload.key] = {
        data: action.payload.data,
        timestamp: now,
        staleTimestamp: now,
        etag: action.payload.etag,
      }
    },
    updateCacheTimestamp: (
      state,
      action: PayloadAction<{ key: string }>
    ) => {
      const entry = state.cache[action.payload.key]
      if (entry) {
        entry.staleTimestamp = Date.now()
      }
    },
    setRefreshPromise: (
      state,
      action: PayloadAction<{ key: string }>
    ) => {
      // Just track that a refresh is happening (promise stored outside Redux)
      // This is just for state tracking
    },
    clearRefreshPromise: (
      state,
      action: PayloadAction<{ key: string }>
    ) => {
      // Clear refresh tracking
    },
    clearCache: (state) => {
      state.cache = {}
      state.pendingRequests = {}
    },
    clearExpiredCache: (state) => {
      const now = Date.now()
      Object.keys(state.cache).forEach(key => {
        const entry = state.cache[key]
        // Get cache duration for this key (extract endpoint from key)
        const endpoint = key.split('?')[0].replace(/^GET:/, '')
        const cacheDuration = getCacheDuration(endpoint) ?? DEFAULT_CACHE_DURATION
        const staleDuration = getStaleDuration(endpoint) ?? 0
        
        // Remove if expired beyond stale duration
        if (now - entry.timestamp > cacheDuration + staleDuration) {
          delete state.cache[key]
        }
      })
      // Clean up old pending requests (they should be cleaned up automatically, but this is a safety net)
      // Since we only store booleans now, we don't need timestamp-based cleanup
    },
    clearCacheByPattern: (state, action: PayloadAction<{ pattern: string }>) => {
      const pattern = action.payload.pattern
      Object.keys(state.cache).forEach(key => {
        // Check if key matches pattern (supports exact match or prefix match)
        if (key === pattern || key.includes(pattern)) {
          delete state.cache[key]
        }
      })
    },
  },
})

export const {
  setPendingRequest,
  removePendingRequest,
  setCache,
  updateCacheTimestamp,
  setRefreshPromise,
  clearRefreshPromise,
  clearCache,
  clearExpiredCache,
  clearCacheByPattern,
} = apiCacheSlice.actions

// Selectors
export const selectIsPending = (key: string) => (state: { apiCache: ApiCacheState }) => {
  return state.apiCache.pendingRequests[key] || false
}

export const selectCachedData = (key: string) => (state: { apiCache: ApiCacheState }) => {
  const entry = state.apiCache.cache[key]
  if (!entry) return null
  
  // Extract endpoint from key for cache duration lookup
  const endpoint = key.split('?')[0].replace(/^GET:/, '')
  const cacheDuration = getCacheDuration(endpoint) ?? DEFAULT_CACHE_DURATION
  const staleDuration = getStaleDuration(endpoint) ?? 0
  
  const now = Date.now()
  const age = now - entry.timestamp
  
  // Return data if valid or stale (stale-while-revalidate). When cacheDuration is 0 (NO_CACHE), age < 0 is never true so we return null.
  if (age < cacheDuration + staleDuration) {
    return entry.data
  }
  
  return null
}

export const selectIsCacheStale = (key: string) => (state: { apiCache: ApiCacheState }) => {
  const entry = state.apiCache.cache[key]
  if (!entry) return false
  
  const endpoint = key.split('?')[0].replace(/^GET:/, '')
  const cacheDuration = getCacheDuration(endpoint) ?? DEFAULT_CACHE_DURATION
  const staleDuration = getStaleDuration(endpoint) ?? 0
  
  const age = Date.now() - entry.timestamp
  return age >= cacheDuration && age < cacheDuration + staleDuration
}

export default apiCacheSlice.reducer

