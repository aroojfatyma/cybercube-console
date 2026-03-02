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
    const pathMap: Record<string, string> = {
      domains: '/cs-domains',
      hosts: '/cs-hostnames',
      ips: '/cs-ips',
      portsServices: '/cs-open-ports',
      certificates: '/cs-certificates',
      webAssets: '/cs-websites',
      technologies: '/cs-technologies',
      dns: '/cs-dns-records',
      bins: '/cs-card-bins',
      executives: '/cs-executives',
      thirdPartyWebsites: '/cs-website-urls',
      social: '/cs-social-media-profiles',
    }
    const endpoint = pathMap[assetType] ?? `/cs-${assetType}`
    await prefetch(endpoint, { skipOrgId: !orgIds || orgIds.length === 0 })
  }, [prefetch])

  return {
    prefetch,
    prefetchAssets,
  }
}

