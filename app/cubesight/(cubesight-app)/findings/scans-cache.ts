import type { Scan } from "./types"
import { itemBelongsToOrgIds } from "@/lib/item-org-match"

const cache = new Map<string, Scan[]>()

/** In-flight full-list fetches keyed by org query string (same as findings orgKey). */
const inflightByOrgKey = new Map<string, Promise<Scan[]>>()

function parseScansResponse(data: unknown): Scan[] {
  if (Array.isArray(data)) return data as Scan[]
  if (data && typeof data === "object" && "data" in (data as object) && Array.isArray((data as { data: unknown }).data))
    return (data as { data: Scan[] }).data
  if (data && typeof data === "object" && "scans" in (data as object) && Array.isArray((data as { scans: unknown }).scans))
    return (data as { scans: Scan[] }).scans
  return []
}

function parseOrgKeyToIdSet(orgKey: string): Set<string> {
  return new Set(
    orgKey
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((id) => id.toLowerCase())
  )
}

/** True if every id in `wanted` appears in `cachedKey` (comma-separated org ids). */
function cachedKeyCoversOrgKey(cachedKey: string, wantedKey: string): boolean {
  if (!wantedKey || !cachedKey) return false
  const wanted = parseOrgKeyToIdSet(wantedKey)
  const cached = parseOrgKeyToIdSet(cachedKey)
  if (wanted.size === 0) return false
  for (const id of wanted) {
    if (!cached.has(id)) return false
  }
  return true
}

/** Fetch all pages of scans with findings for the given org_id list (subscription or subset). */
async function fetchAllScansPages(orgKey: string): Promise<Scan[]> {
  if (!orgKey) return []
  const all: Scan[] = []
  let page = 1
  let total = Infinity
  while (all.length < total) {
    const params = new URLSearchParams({
      has_findings: "true",
      sort_by: "startedAt",
      sort_order: "desc",
      page: String(page),
      limit: "100",
    })
    params.set("org_id", orgKey)
    const res = await fetch(`/api/scans?${params.toString()}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "default",
    })
    const data = await res.json().catch(() => ({}))
    const rawList = parseScansResponse(data)
    total = typeof data?.total === "number" ? data.total : rawList.length
    all.push(...rawList)
    if (rawList.length === 0) break
    page++
  }
  return all
}

/**
 * Fetch full scans list for an org query key; concurrent callers share one promise per key.
 * Pass the same comma-separated org_id string as findings (subscription-wide or selected orgs).
 */
export function getOrFetchScans(orgKey: string): Promise<Scan[]> {
  if (!orgKey) return Promise.resolve([])
  const cached = getCachedScans(orgKey)
  if (cached != null) return Promise.resolve(cached)
  const existing = inflightByOrgKey.get(orgKey)
  if (existing != null) return existing
  const p = fetchAllScansPages(orgKey)
    .then((list) => {
      setCachedScans(orgKey, list)
      return list
    })
    .finally(() => {
      inflightByOrgKey.delete(orgKey)
    })
  inflightByOrgKey.set(orgKey, p)
  return p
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
  inflightByOrgKey.clear()
}

/**
 * Return cached scans for orgKey, or derive from a superset cache entry (e.g. subscription "1,2,3" → subset "1").
 */
export function getCachedScansOrDeriveFromAll(orgKey: string): Scan[] | null {
  if (!orgKey) return null
  const direct = getCachedScans(orgKey)
  if (direct != null) return direct
  const wantedIds = orgKey.includes(",") ? orgKey.split(",").map((s) => s.trim()).filter(Boolean) : [orgKey]
  for (const [cachedKey, list] of cache.entries()) {
    if (cachedKey === orgKey || list.length === 0) continue
    if (cachedKeyCoversOrgKey(cachedKey, orgKey)) {
      const filtered = list.filter((s) => itemBelongsToOrgIds(s as Record<string, unknown>, wantedIds))
      setCachedScans(orgKey, filtered)
      return filtered
    }
  }
  return null
}

export function getCachedScanById(id: string | number): Scan | null {
  const num = Number(id)
  for (const list of cache.values()) {
    const s = list.find((scan) => scan.id === num || String(scan.id) === String(id))
    if (s) return s
  }
  return null
}
