"use client"

import { useEffect, useState, useMemo } from "react"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { getCachedScansOrDeriveFromAll, setCachedScans } from "@/app/issues/scans-cache"
import type { Scan } from "@/app/issues/types"

export type SeverityCounts = {
  critical: number
  high: number
  medium: number
  low: number
  info: number
}

function aggregateBySeverity(scans: Scan[]): SeverityCounts {
  const out: SeverityCounts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 }
  for (const s of scans) {
    const sev = (s.issues_taxonomy?.severity ?? "").toLowerCase().trim()
    const key = sev === "informational" ? "info" : (sev in out ? (sev as keyof SeverityCounts) : null)
    if (key) out[key]++
    else if (sev) out.low++ // unknown severity → low
  }
  return out
}

/**
 * Returns live issue (scan/finding) counts by severity for the dashboard.
 * Fetches from /api/scans, respects org filter, normalizes "informational" → "info".
 * No hardcoded numbers; fully dynamic.
 */
export function useDashboardSeverityCounts(): {
  counts: SeverityCounts
  total: number
  loading: boolean
} {
  const { selectedOrganizations } = useCubeSightUI()
  const { organizations } = useOrganizations()
  const orgKey = useMemo(() => {
    if (selectedOrganizations.length !== 1) return ""
    const selectedId = selectedOrganizations[0]
    const org = organizations.find((o) => o.id === selectedId || String(o.numericId) === selectedId)
    const num = org?.numericId ?? (Number.isFinite(Number(selectedId)) ? Number(selectedId) : null)
    return num != null && Number.isFinite(num) ? String(num) : ""
  }, [selectedOrganizations, organizations])

  const [scans, setScans] = useState<Scan[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const cached = getCachedScansOrDeriveFromAll(orgKey)
    if (cached != null) {
      setScans(cached)
      setLoading(false)
      return
    }
    let aborted = false
    setLoading(true)
    fetch("/api/scans", { method: "GET", headers: { Accept: "application/json" }, cache: "default" })
      .then((res) => res.json().catch(() => ({})))
      .then((data) => {
        if (aborted) return
        const list: Scan[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data?.scans)
              ? data.scans
              : []
        setCachedScans("", list)
        const forOrg = orgKey ? list.filter((s) => s.orgId === Number(orgKey)) : list
        if (orgKey) setCachedScans(orgKey, forOrg)
        setScans(forOrg)
      })
      .finally(() => {
        if (!aborted) setLoading(false)
      })
    return () => {
      aborted = true
    }
  }, [orgKey])

  const counts = useMemo(() => aggregateBySeverity(scans), [scans])
  const total = scans.length

  return { counts, total, loading }
}
