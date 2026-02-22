import type { Scan } from "./types"

const cache = new Map<string, Scan[]>()

export function getCachedScans(orgKey: string): Scan[] | null {
  return cache.has(orgKey) ? (cache.get(orgKey) ?? null) : null
}

export function setCachedScans(orgKey: string, scans: Scan[]): void {
  cache.set(orgKey, scans)
}

export function getCachedScanById(id: string | number): Scan | null {
  const num = Number(id)
  for (const list of cache.values()) {
    const s = list.find((scan) => scan.id === num || String(scan.id) === String(id))
    if (s) return s
  }
  return null
}
