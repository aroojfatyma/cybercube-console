import { createSlice, PayloadAction } from '@reduxjs/toolkit'

interface ApiCacheState {
  pendingRequests: Record<string, boolean> // Only track if request is pending, not the promise itself
  cache: Record<string, { data: any; timestamp: number }>
}

const CACHE_DURATION = 5 * 60 * 1000 // 5 minutes

const initialState: ApiCacheState = {
  pendingRequests: {}, // Only boolean flags, no Promises
  cache: {},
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
      action: PayloadAction<{ key: string; data: any }>
    ) => {
      state.cache[action.payload.key] = {
        data: action.payload.data,
        timestamp: Date.now(),
      }
    },
    clearCache: (state) => {
      state.cache = {}
      state.pendingRequests = {}
    },
    clearExpiredCache: (state) => {
      const now = Date.now()
      Object.keys(state.cache).forEach(key => {
        if (now - state.cache[key].timestamp > CACHE_DURATION) {
          delete state.cache[key]
        }
      })
      // Clean up old pending requests (they should be cleaned up automatically, but this is a safety net)
      // Since we only store booleans now, we don't need timestamp-based cleanup
    },
  },
})

export const {
  setPendingRequest,
  removePendingRequest,
  setCache,
  clearCache,
  clearExpiredCache,
} = apiCacheSlice.actions

// Selectors
export const selectIsPending = (key: string) => (state: { apiCache: ApiCacheState }) => {
  return state.apiCache.pendingRequests[key] || false
}

export const selectCachedData = (key: string) => (state: { apiCache: ApiCacheState }) => {
  const entry = state.apiCache.cache[key]
  if (entry && Date.now() - entry.timestamp < CACHE_DURATION) {
    return entry.data
  }
  return null
}

export default apiCacheSlice.reducer

