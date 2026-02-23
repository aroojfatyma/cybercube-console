import type { Scan } from "./types"

const cache = new Map<string, Scan[]>()

export function getCachedScans(orgKey: string): Scan[] | null {
  return cache.has(orgKey) ? (cache.get(orgKey) ?? null) : null
}

export function setCachedScans(orgKey: string, scans: Scan[]): void {
  cache.set(orgKey, scans)
}

/**
 * Return cached scans for orgKey, or derive from "all" cache when we have it.
 * Avoids refetch when org changes and we already have all-orgs data.
 */
export function getCachedScansOrDeriveFromAll(orgKey: string): Scan[] | null {
  const direct = getCachedScans(orgKey)
  if (direct != null) return direct
  if (!orgKey) return null
  const all = getCachedScans("")
  if (all == null || all.length === 0) return null
  const num = Number(orgKey)
  if (!Number.isFinite(num)) return null
  const filtered = all.filter((s) => s.orgId === num)
  setCachedScans(orgKey, filtered)
  return filtered
}

export function getCachedScanById(id: string | number): Scan | null {
  const num = Number(id)
  for (const list of cache.values()) {
    const s = list.find((scan) => scan.id === num || String(scan.id) === String(id))
    if (s) return s
  }
  return null
}
