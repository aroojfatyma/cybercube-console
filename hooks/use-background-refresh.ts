"use client"

import { useEffect, useRef, useCallback } from 'react'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { selectIsCacheStale } from '@/store/slices/apiCacheSlice'
import { generateCacheKey } from '@/lib/cache-utils'

interface UseBackgroundRefreshOptions {
  endpoint: string
  fetchFn: () => Promise<any>
  enabled?: boolean
  refreshInterval?: number // Auto-refresh interval in ms
}

/**
 * Hook for background refresh of stale cache entries
 * Implements stale-while-revalidate pattern
 */
export function useBackgroundRefresh({
  endpoint,
  fetchFn,
  enabled = true,
  refreshInterval,
}: UseBackgroundRefreshOptions) {
  const dispatch = useAppDispatch()
  const cacheKey = generateCacheKey(endpoint)
  const isStale = useAppSelector(selectIsCacheStale(cacheKey))
  const refreshTimeoutRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const isRefreshingRef = useRef(false)

  const refresh = useCallback(async () => {
    if (isRefreshingRef.current) {
      return // Already refreshing
    }

    try {
      isRefreshingRef.current = true
      await fetchFn()
    } catch (error) {
      console.debug('[BackgroundRefresh] Failed to refresh:', endpoint, error)
    } finally {
      isRefreshingRef.current = false
    }
  }, [endpoint, fetchFn])

  // Refresh when cache becomes stale
  useEffect(() => {
    if (!enabled) return

    if (isStale && !isRefreshingRef.current) {
      // Refresh in background (don't block UI)
      refresh()
    }
  }, [isStale, enabled, refresh])

  // Auto-refresh on interval if provided
  useEffect(() => {
    if (!enabled || !refreshInterval) return

    refreshTimeoutRef.current = setInterval(() => {
      if (!isRefreshingRef.current) {
        refresh()
      }
    }, refreshInterval)

    return () => {
      if (refreshTimeoutRef.current) {
        clearInterval(refreshTimeoutRef.current)
      }
    }
  }, [enabled, refreshInterval, refresh])

  return {
    isStale,
    refresh,
  }
}

