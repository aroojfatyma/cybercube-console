import type { Scan } from "./types"

let cachedScans: Scan[] = []
let cachedOrgKey: string = ""

export function getCachedScans(orgKey: string): Scan[] | null {
  if (cachedOrgKey === orgKey && cachedScans.length >= 0) return cachedScans
  return null
}

export function setCachedScans(orgKey: string, scans: Scan[]): void {
  cachedOrgKey = orgKey
  cachedScans = scans
}

export function getCachedScanById(id: string | number): Scan | null {
  const num = Number(id)
  return cachedScans.find((s) => s.id === num || String(s.id) === String(id)) ?? null
}
