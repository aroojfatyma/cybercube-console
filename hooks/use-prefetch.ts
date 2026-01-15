"use client"

import { useCallback } from 'react'
import { useAppDispatch } from '@/store/hooks'
import { apiClient } from '@/lib/api-client'
import { generateCacheKey } from '@/lib/cache-utils'

/**
 * Hook for prefetching data before it's needed
 * Useful for predictive loading and improving perceived performance
 */
export function usePrefetch() {
  const dispatch = useAppDispatch()

  const prefetch = useCallback(async (endpoint: string, options?: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
    body?: any
    skipOrgId?: boolean
  }) => {
    try {
      const method = options?.method || 'GET'
      
      // Only prefetch GET requests (safe, idempotent)
      if (method !== 'GET') {
        return
      }

      // Check if already cached
      const cacheKey = generateCacheKey(endpoint)
      // The API client will handle caching automatically
      
      // Make the request (will be cached by api-client)
      if (method === 'GET') {
        await apiClient.get(endpoint, undefined, options?.skipOrgId)
      }
    } catch (error) {
      // Silently fail prefetch - don't disrupt user experience
      console.debug('[Prefetch] Failed to prefetch:', endpoint, error)
    }
  }, [dispatch])

  const prefetchAssets = useCallback(async (assetType: string, orgIds?: string[]) => {
    const endpoint = `/cs-${assetType}`
    await prefetch(endpoint, { skipOrgId: !orgIds || orgIds.length === 0 })
  }, [prefetch])

  return {
    prefetch,
    prefetchAssets,
  }
}

