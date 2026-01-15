/**
 * Cache Warmup Utilities
 * Prefetch commonly used data on app initialization
 */

import { apiClient } from './api-client'

/**
 * Warm up cache with commonly accessed endpoints
 */
export async function warmupCache(orgId?: string): Promise<void> {
  const warmupEndpoints = [
    '/organizations',
    // Add more commonly accessed endpoints here
  ]

  // Prefetch in parallel (don't block)
  Promise.all(
    warmupEndpoints.map(endpoint => 
      apiClient.get(endpoint).catch(err => {
        console.debug('[CacheWarmup] Failed to warmup:', endpoint, err)
      })
    )
  ).catch(() => {
    // Silently fail - warmup is non-critical
  })
}

/**
 * Warm up cache for specific asset types
 */
export async function warmupAssetCache(assetTypes: string[], orgId?: string): Promise<void> {
  const endpoints = assetTypes.map(type => `/cs-${type}`)
  
  Promise.all(
    endpoints.map(endpoint =>
      apiClient.get(endpoint, undefined, !orgId).catch(err => {
        console.debug('[CacheWarmup] Failed to warmup asset:', endpoint, err)
      })
    )
  ).catch(() => {
    // Silently fail
  })
}

