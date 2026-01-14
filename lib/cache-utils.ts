/**
 * Cache Utilities
 * Helper functions for cache management and optimization
 */

import { getCacheDuration, getStaleDuration } from './cache-config'

export interface CacheEntry<T = any> {
  data: T
  timestamp: number
  staleTimestamp: number
  etag?: string
}

/**
 * Check if cache entry is still valid
 */
export function isCacheValid<T>(entry: CacheEntry<T> | null | undefined, duration: number): boolean {
  if (!entry) return false
  return Date.now() - entry.timestamp < duration
}

/**
 * Check if cache entry is stale but usable (stale-while-revalidate)
 */
export function isCacheStale<T>(entry: CacheEntry<T> | null | undefined, duration: number, staleDuration: number): boolean {
  if (!entry) return false
  const age = Date.now() - entry.timestamp
  return age >= duration && age < duration + staleDuration
}

/**
 * Create a cache entry
 */
export function createCacheEntry<T>(data: T, etag?: string): CacheEntry<T> {
  const now = Date.now()
  return {
    data,
    timestamp: now,
    staleTimestamp: now,
    etag,
  }
}

/**
 * Update cache entry timestamp (for revalidation)
 */
export function updateCacheEntry<T>(entry: CacheEntry<T>): CacheEntry<T> {
  return {
    ...entry,
    staleTimestamp: Date.now(),
  }
}

/**
 * Generate cache key from endpoint and params
 */
export function generateCacheKey(endpoint: string, params?: Record<string, any>): string {
  const baseKey = endpoint.replace(/^\/api\//, '').replace(/^\//, '')
  
  if (!params || Object.keys(params).length === 0) {
    return baseKey
  }
  
  // Sort params for consistent keys
  const sortedParams = Object.keys(params)
    .sort()
    .map(key => `${key}=${JSON.stringify(params[key])}`)
    .join('&')
  
  return `${baseKey}?${sortedParams}`
}

/**
 * Batch cache operations for performance
 */
export class CacheBatch {
  private operations: Array<() => void> = []
  
  add(operation: () => void): void {
    this.operations.push(operation)
  }
  
  execute(): void {
    // Execute all operations in a single batch
    this.operations.forEach(op => op())
    this.operations = []
  }
}

/**
 * Debounce function calls
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null
  
  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      timeout = null
      func(...args)
    }
    
    if (timeout) {
      clearTimeout(timeout)
    }
    timeout = setTimeout(later, wait)
  }
}

/**
 * Throttle function calls
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean = false
  
  return function executedFunction(...args: Parameters<T>) {
    if (!inThrottle) {
      func(...args)
      inThrottle = true
      setTimeout(() => {
        inThrottle = false
      }, limit)
    }
  }
}

/**
 * Memoize function results
 */
export function memoize<T extends (...args: any[]) => any>(
  fn: T,
  keyGenerator?: (...args: Parameters<T>) => string
): T {
  const cache = new Map<string, ReturnType<T>>()
  
  return ((...args: Parameters<T>) => {
    const key = keyGenerator 
      ? keyGenerator(...args)
      : JSON.stringify(args)
    
    if (cache.has(key)) {
      return cache.get(key)!
    }
    
    const result = fn(...args)
    cache.set(key, result)
    return result
  }) as T
}

