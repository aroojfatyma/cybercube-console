"use client"

import { useEffect, useState, useMemo } from "react"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { getCachedScansOrDeriveFromAll, getOrFetchScans, setCachedScans } from "@/app/cubesight/(cubesight-app)/findings/scans-cache"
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
    getOrFetchScans()
      .then((list) => {
        if (aborted) return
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
