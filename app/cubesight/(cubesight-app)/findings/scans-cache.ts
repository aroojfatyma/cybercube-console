import type { Scan } from "./types"
import { itemBelongsToOrgIds } from "@/lib/item-org-match"

const cache = new Map<string, Scan[]>()

/** In-flight request for full scans list; shared so multiple hooks don't each call /api/scans. */
let scansPromise: Promise<Scan[]> | null = null

function parseScansResponse(data: unknown): Scan[] {
  if (Array.isArray(data)) return data as Scan[]
  if (data && typeof data === "object" && "data" in (data as object) && Array.isArray((data as { data: unknown }).data))
    return (data as { data: Scan[] }).data
  if (data && typeof data === "object" && "scans" in (data as object) && Array.isArray((data as { scans: unknown }).scans))
    return (data as { scans: Scan[] }).scans
  return []
}

/**
 * Fetch scans once; concurrent callers share the same promise so /api/scans is only called once.
 * Fills cache when resolved. Call this from hooks instead of raw fetch to avoid duplicate requests.
 */
export function getOrFetchScans(): Promise<Scan[]> {
  const cached = getCachedScans("")
  if (cached != null) return Promise.resolve(cached)
  if (scansPromise != null) return scansPromise
  scansPromise = fetch("/api/scans", { method: "GET", headers: { Accept: "application/json" }, cache: "default" })
    .then((res) => res.json().catch(() => ({})))
    .then((data) => {
      const list = parseScansResponse(data)
      setCachedScans("", list)
      return list
    })
    .finally(() => {
      scansPromise = null
    })
  return scansPromise
}

export function getCachedScans(orgKey: string): Scan[] | null {
  return cache.has(orgKey) ? (cache.get(orgKey) ?? null) : null
}

export function setCachedScans(orgKey: string, scans: Scan[]): void {
  cache.set(orgKey, scans)
}

/** Clear cache for a given org key, or all keys if no argument. Use after delete to force refetch. */
export function clearCachedScans(orgKey?: string): void {
  if (orgKey !== undefined) {
    cache.delete(orgKey)
  } else {
    cache.clear()
  }
  scansPromise = null
}

/**
 * Return cached scans for orgKey, or derive from "all" cache when we have it.
 * Avoids refetch when org changes and we already have all-orgs data.
 * Uses all possible org id fields (orgId, org_id, organization_id, organization?.id, etc.) so
 * a match on any non-null field counts.
 */
export function getCachedScansOrDeriveFromAll(orgKey: string): Scan[] | null {
  const direct = getCachedScans(orgKey)
  if (direct != null) return direct
  if (!orgKey) return null
  const all = getCachedScans("")
  if (all == null || all.length === 0) return null
  const filtered = all.filter((s) => itemBelongsToOrgIds(s as Record<string, unknown>, [orgKey]))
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
