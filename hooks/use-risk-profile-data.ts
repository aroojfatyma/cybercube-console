"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { apiClient } from "@/lib/api-client"
import { buildCubeSightNumericOrgScope } from "@/lib/cubesight-org-scope"
import { resolveCubeSightDateRange } from "@/lib/cubesight-timeline"
import type { TprmDashboardResponse } from "@/lib/tprm-types"
import type { SeverityCounts } from "@/store/slices/dashboardSlice"

const SEVERITY_ORDER = ["critical", "high", "medium", "low", "info"] as const

export type { SeverityCounts }

/** Highest severity present (Critical > High > Medium > Low > Info). */
function highestSeverityFromCounts(counts: SeverityCounts): string | null {
  for (const k of SEVERITY_ORDER) {
    if (counts[k] > 0) {
      return k === "info" ? "Info" : k.charAt(0).toUpperCase() + k.slice(1)
    }
  }
  return null
}

export type TopRisk = {
  label: string
  severity: string
  color: string
  bg: string
}

const TYPE_STYLES: Record<string, { color: string; bg: string }> = {
  Vulnerability: { color: "text-destructive", bg: "bg-destructive/10 border-destructive/20" },
  Exposure: { color: "text-orange-500", bg: "bg-orange-500/10 border-orange-500/20" },
  Misconfig: { color: "text-yellow-500", bg: "bg-yellow-500/10 border-yellow-500/20" },
  Hygiene: { color: "text-green-500", bg: "bg-green-500/10 border-green-500/20" },
  Cryptographic: { color: "text-yellow-500", bg: "bg-yellow-500/10 border-yellow-500/20" },
}
const DEFAULT_STYLE = { color: "text-muted-foreground", bg: "bg-muted/50 border-border" }

function topRisksFromIssueTypeCounts(
  issueTypeCounts: Record<string, number>,
  limit: number
): TopRisk[] {
  const entries = Object.entries(issueTypeCounts)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
  return entries.map(([label]) => {
    const style = TYPE_STYLES[label] ?? DEFAULT_STYLE
    return {
      label: label || "Other",
      severity: "Medium",
      color: style.color,
      bg: style.bg,
    }
  })
}

export type CategoryItem = {
  label: string
  count: number
  severity: string
  color: string
  width: string
}

function categoryDistributionFromIssueTypeCounts(
  issueTypeCounts: Record<string, number>
): CategoryItem[] {
  const entries = Object.entries(issueTypeCounts).filter(([, c]) => c > 0)
  const maxCount = Math.max(1, ...entries.map(([, c]) => c))
  const typeColors: Record<string, string> = {
    Vulnerability: "bg-destructive",
    Exposure: "bg-orange-500",
    Misconfig: "bg-yellow-500",
    Hygiene: "bg-green-500",
    Cryptographic: "bg-yellow-500",
  }
  return entries
    .map(([label, count]) => ({
      label: label || "Other",
      count,
      severity: "Medium",
      color: typeColors[label] ?? "bg-cyan-500",
      width: `${Math.round((count / maxCount) * 100)}%`,
    }))
    .sort((a, b) => b.count - a.count)
}

export type MatrixRow = {
  category: string
  counts: number[]
}

export type RiskMatrixData = {
  categories: string[]
  issueTypes: { label: string; color: string; bg: string }[]
  rows: MatrixRow[]
}

function riskMatrixFromIssueTypeCounts(
  issueTypeCounts: Record<string, number>
): RiskMatrixData {
  const issueTypes = Object.keys(issueTypeCounts).filter((k) => (issueTypeCounts[k] ?? 0) > 0).sort()
  const typeStyles: Record<string, { color: string; bg: string }> = {
    Vulnerability: { color: "text-destructive", bg: "bg-destructive/10" },
    Exposure: { color: "text-orange-500", bg: "bg-orange-500/10" },
    Misconfig: { color: "text-yellow-500", bg: "bg-yellow-500/10" },
    Hygiene: { color: "text-green-500", bg: "bg-green-500/10" },
    Cryptographic: { color: "text-yellow-500", bg: "bg-yellow-500/10" },
  }
  const defaultStyle = { color: "text-muted-foreground", bg: "bg-muted/50" }
  const issueTypeLabels = issueTypes.map((t) => ({
    label: t,
    ...(typeStyles[t] ?? defaultStyle),
  }))
  const counts = issueTypes.map((t) => issueTypeCounts[t] ?? 0)
  return {
    categories: issueTypes.length ? ["All"] : [],
    issueTypes: issueTypeLabels,
    rows: issueTypes.length ? [{ category: "All", counts }] : [],
  }
}

/** Posture score 0–100 from severity counts (no historical data). */
function postureScoreFromCounts(counts: SeverityCounts, total: number): number {
  if (total === 0) return 100
  const penalty =
    counts.critical * 18 +
    counts.high * 12 +
    counts.medium * 6 +
    counts.low * 2 +
    counts.info * 1
  return Math.max(0, Math.min(100, Math.round(100 - penalty)))
}

const EMPTY_SEVERITY: SeverityCounts = {
  critical: 0,
  high: 0,
  medium: 0,
  low: 0,
  info: 0,
}

function severityCountsFromTprm(d: TprmDashboardResponse | null): SeverityCounts {
  if (!d?.severityBreakdown) return EMPTY_SEVERITY
  const s = d.severityBreakdown
  return {
    critical: Number(s.critical) || 0,
    high: Number(s.high) || 0,
    medium: Number(s.medium) || 0,
    low: Number(s.low) || 0,
    info: Number(s.info) || 0,
  }
}

function totalIssuesFromSeverity(counts: SeverityCounts): number {
  return counts.critical + counts.high + counts.medium + counts.low + counts.info
}

/**
 * Risk profile data from GET /tprm/dashboard — same endpoint and org scope as the TPRM (vendor risk) page.
 * Uses the CubeSight timeline for startDate/endDate when calling the API.
 */
export function useRiskProfileData(): {
  loading: boolean
  totalIssues: number
  criticalCount: number
  highestSeverity: string | null
  severityCounts: SeverityCounts
  topRisks: TopRisk[]
  categoryDistribution: CategoryItem[]
  riskMatrix: RiskMatrixData
  postureScore: number
} {
  const {
    selectedOrganizations,
    dateFilterMode,
    customStartDate,
    customEndDate,
  } = useCubeSightUI()
  const { organizations } = useOrganizations()
  const { startDate, endDate } = useMemo(
    () => resolveCubeSightDateRange(dateFilterMode, customStartDate, customEndDate),
    [dateFilterMode, customStartDate, customEndDate],
  )

  const { numericIds, isAllOrganizations, selectionUnresolved } = useMemo(
    () => buildCubeSightNumericOrgScope(selectedOrganizations, organizations),
    [selectedOrganizations, organizations],
  )
  const scopeIdsForApi =
    isAllOrganizations || selectionUnresolved ? undefined : numericIds

  const [dashboard, setDashboard] = useState<TprmDashboardResponse | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (selectionUnresolved) {
      setDashboard(null)
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const res = await apiClient.getTprmDashboard(scopeIdsForApi, undefined, {
        startDate,
        endDate,
      })
      if (res.error) {
        setDashboard(null)
      } else {
        setDashboard(res.data ?? null)
      }
    } finally {
      setLoading(false)
    }
  }, [selectionUnresolved, scopeIdsForApi, startDate, endDate])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const severityCounts = useMemo(() => severityCountsFromTprm(dashboard), [dashboard])
  const issueTypeCounts = dashboard?.issueTypeCounts ?? {}
  const totalIssues = useMemo(() => totalIssuesFromSeverity(severityCounts), [severityCounts])
  const criticalCount = severityCounts.critical
  const highestSeverity = useMemo(
    () => highestSeverityFromCounts(severityCounts),
    [severityCounts]
  )
  const postureScore = useMemo(() => {
    const raw = dashboard?.overallSecurityScore
    if (raw != null && Number.isFinite(Number(raw))) {
      return Math.max(0, Math.min(100, Math.round(Number(raw))))
    }
    return postureScoreFromCounts(severityCounts, totalIssues)
  }, [dashboard?.overallSecurityScore, severityCounts, totalIssues])
  const topRisks = useMemo(
    () => topRisksFromIssueTypeCounts(issueTypeCounts, 3),
    [issueTypeCounts]
  )
  const categoryDistribution = useMemo(
    () => categoryDistributionFromIssueTypeCounts(issueTypeCounts),
    [issueTypeCounts]
  )
  const riskMatrix = useMemo(
    () => riskMatrixFromIssueTypeCounts(issueTypeCounts),
    [issueTypeCounts]
  )

  return {
    loading,
    totalIssues,
    criticalCount,
    highestSeverity,
    severityCounts,
    topRisks,
    categoryDistribution,
    riskMatrix,
    postureScore,
  }
}
