"use client"

import { useEffect } from 'react'
import { useAppSelector } from '@/store/hooks'
import { warmupCache, warmupAssetCache } from '@/lib/cache-warmup'

interface CacheWarmupProps {
  children: React.ReactNode
}

/**
 * Component that warms up cache on app initialization
 * Runs in background without blocking UI
 */
export function CacheWarmup({ children }: CacheWarmupProps) {
  const isAuthenticated = useAppSelector(state => state.auth.isAuthenticated)
  const selectedOrgId = useAppSelector(state => state.organizations.selectedOrganizationId)
  const organizations = useAppSelector(state => state.organizations.organizations)

  useEffect(() => {
    if (!isAuthenticated) return

    // Warm up cache after a short delay to not block initial render
    const timeoutId = setTimeout(() => {
      // Warm up common endpoints
      warmupCache(selectedOrgId || undefined)

      // Warm up asset types that are commonly accessed
      const commonAssetTypes = ['domains', 'hosts', 'ips', 'certificates']
      warmupAssetCache(commonAssetTypes, selectedOrgId || undefined)
    }, 1000) // 1 second delay

    return () => clearTimeout(timeoutId)
  }, [isAuthenticated, selectedOrgId])

  // Warm up when organizations are loaded
  useEffect(() => {
    if (organizations.length > 0 && isAuthenticated) {
      // Warm up organization-specific data
      warmupCache(selectedOrgId || undefined)
    }
  }, [organizations.length, isAuthenticated, selectedOrgId])

  return <>{children}</>
}

