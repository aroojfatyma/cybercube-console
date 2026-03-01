"use client"

import { useMemo } from "react"
import { useDashboardData } from "@/hooks/use-dashboard-data"

const SEVERITY_ORDER = ["critical", "high", "medium", "low", "info"] as const
type SeverityKey = (typeof SEVERITY_ORDER)[number]

export type SeverityCounts = {
  critical: number
  high: number
  medium: number
  low: number
  info: number
}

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

/**
 * Risk profile data derived from the dashboard API response.
 * Uses the same single dashboard fetch as the main dashboard/cubesight for consistency and caching.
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
  const { data, loading } = useDashboardData()

  const severityCounts = data.severityCounts
  const totalIssues = data.totalIssues
  const criticalCount = severityCounts.critical
  const highestSeverity = useMemo(
    () => highestSeverityFromCounts(severityCounts),
    [severityCounts]
  )
  const postureScore = useMemo(
    () => postureScoreFromCounts(severityCounts, totalIssues),
    [severityCounts, totalIssues]
  )
  const topRisks = useMemo(
    () => topRisksFromIssueTypeCounts(data.issueTypeCounts, 3),
    [data.issueTypeCounts]
  )
  const categoryDistribution = useMemo(
    () => categoryDistributionFromIssueTypeCounts(data.issueTypeCounts),
    [data.issueTypeCounts]
  )
  const riskMatrix = useMemo(
    () => riskMatrixFromIssueTypeCounts(data.issueTypeCounts),
    [data.issueTypeCounts]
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
