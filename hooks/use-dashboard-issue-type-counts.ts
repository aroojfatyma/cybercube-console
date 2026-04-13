"use client"

import { useEffect, useState, useMemo } from "react"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { getCachedScansOrDeriveFromAll, getOrFetchScans } from "@/app/cubesight/(cubesight-app)/findings/scans-cache"
import { getFindingsOrgQueryKey } from "@/lib/cubesight-findings-org"
import type { Scan } from "@/app/cubesight/(cubesight-app)/findings/types"
import { scanHasScore } from "@/app/cubesight/(cubesight-app)/findings/utils"

/**
 * Returns live issue (scan/finding) counts grouped by issue type for the dashboard.
 * Fetches from /api/scans, respects org filter. Fully dynamic.
 */
export function useDashboardIssueTypeCounts(): {
  typeCounts: Record<string, number>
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
  const typeCounts = useMemo(() => {
    const out: Record<string, number> = {}
    for (const s of scansWithScore) {
      const type = (s.issues_taxonomy?.issue_type ?? "").trim() || "Other"
      out[type] = (out[type] ?? 0) + 1
    }
    return out
  }, [scansWithScore])
  const total = scansWithScore.length

  return { typeCounts, total, loading }
}
