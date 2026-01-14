"use client"

import { useMemo } from 'react'
import { useAppSelector } from '@/store/hooks'
import { shallowEqual } from 'react-redux'

/**
 * Optimized selector hook that uses memoization and shallow equality
 * to prevent unnecessary re-renders
 */
export function useOptimizedSelector<T>(
  selector: (state: any) => T,
  equalityFn: (a: T, b: T) => boolean = shallowEqual
): T {
  return useAppSelector(selector, equalityFn)
}

/**
 * Memoized selector factory for complex selectors
 */
export function createMemoizedSelector<TResult, TArgs extends any[]>(
  selector: (...args: TArgs) => (state: any) => TResult
) {
  const cache = new Map<string, TResult>()
  
  return (...args: TArgs) => {
    const key = JSON.stringify(args)
    
    if (cache.has(key)) {
      return cache.get(key)!
    }
    
    const result = selector(...args)
    cache.set(key, result)
    return result
  }
}

