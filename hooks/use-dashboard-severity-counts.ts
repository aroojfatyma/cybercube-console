"use client"

import { useEffect, useState, useMemo } from "react"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { getCachedScansOrDeriveFromAll, getOrFetchScans } from "@/app/cubesight/(cubesight-app)/findings/scans-cache"
import { getFindingsOrgQueryKey } from "@/lib/cubesight-findings-org"
import type { Scan } from "@/app/cubesight/(cubesight-app)/findings/types"
import { scanHasScore } from "@/app/cubesight/(cubesight-app)/findings/utils"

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
  const orgKey = useMemo(
    () => getFindingsOrgQueryKey(organizations, selectedOrganizations),
    [organizations, selectedOrganizations]
  )

  const [scans, setScans] = useState<Scan[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!orgKey) {
      setScans([])
      setLoading(false)
      return
    }
    const cached = getCachedScansOrDeriveFromAll(orgKey)
    if (cached != null) {
      setScans(cached)
      setLoading(false)
      return
    }
    let aborted = false
    setLoading(true)
    getOrFetchScans(orgKey)
      .then((list) => {
        if (aborted) return
        setScans(list)
      })
      .finally(() => {
        if (!aborted) setLoading(false)
      })
    return () => {
      aborted = true
    }
  }, [orgKey])

  const scansWithScore = useMemo(() => scans.filter(scanHasScore), [scans])
  const counts = useMemo(() => aggregateBySeverity(scansWithScore), [scansWithScore])
  const total = scansWithScore.length

  return { counts, total, loading }
}
