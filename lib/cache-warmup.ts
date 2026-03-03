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

/** Asset type to API path (backend uses hostnames not hosts, etc.) */
const ASSET_TYPE_TO_PATH: Record<string, string> = {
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

/**
 * Warm up cache for specific asset types
 */
export async function warmupAssetCache(assetTypes: string[], orgId?: string): Promise<void> {
  const endpoints = assetTypes.map(type => ASSET_TYPE_TO_PATH[type] ?? `/cs-${type}`)
  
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

