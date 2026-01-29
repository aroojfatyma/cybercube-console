"use client"

import { useCallback, useState } from "react"

const STORAGE_KEY = "threats-hub-items-per-page"
const DEFAULT = 25
const VALID_SIZES = [10, 25, 50, 100] as const

function getStored(): number {
  if (typeof window === "undefined") return DEFAULT
  try {
    const v = parseInt(localStorage.getItem(STORAGE_KEY) ?? "", 10)
    return VALID_SIZES.includes(v as (typeof VALID_SIZES)[number]) ? v : DEFAULT
  } catch {
    return DEFAULT
  }
}

/**
 * Shared pagination page size for Threats Hub and Submitted Threats.
 * Persists in localStorage so the value is kept across navigation and reloads.
 */
export function useThreatsHubItemsPerPage(): [number, (value: number) => void] {
  const [itemsPerPage, setItemsPerPageState] = useState<number>(getStored)

  const setItemsPerPage = useCallback((value: number) => {
    const n = VALID_SIZES.includes(value as (typeof VALID_SIZES)[number])
      ? value
      : DEFAULT
    setItemsPerPageState(n)
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEY, String(n))
      }
    } catch {
      // ignore storage errors
    }
  }, [])

  return [itemsPerPage, setItemsPerPage]
}
