"use client"

import { useEffect, useState, useMemo } from "react"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import {
  getCachedScansOrDeriveFromAll,
  getOrFetchScans,
  setCachedScans,
} from "@/app/issues/scans-cache"
import type { Scan } from "@/app/issues/types"
import { scanHasScore } from "@/app/issues/utils"

const SEVERITY_ORDER = ["critical", "high", "medium", "low", "info"] as const
type SeverityKey = (typeof SEVERITY_ORDER)[number]

export type SeverityCounts = {
  critical: number
  high: number
  medium: number
  low: number
  info: number
}

function normalizeSeverity(sev: string | undefined): SeverityKey | null {
  const s = (sev ?? "").toLowerCase().trim()
  if (s === "informational") return "info"
  if (SEVERITY_ORDER.includes(s as SeverityKey)) return s as SeverityKey
  return s ? "low" : null
}

function aggregateBySeverity(scans: Scan[]): SeverityCounts {
  const out: SeverityCounts = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
  }
  for (const s of scans) {
    const key = normalizeSeverity(s.issues_taxonomy?.severity)
    if (key) out[key]++
  }
  return out
}

function severityRank(sev: SeverityKey): number {
  const i = SEVERITY_ORDER.indexOf(sev)
  return i >= 0 ? i : 99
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

function topRisksFromScans(scans: Scan[], limit: number): TopRisk[] {
  const byKey = new Map<
    string,
    { issue_name: string; severity: SeverityKey; count: number }
  >()
  for (const s of scans) {
    const key = s.issues_taxonomy?.issue_key ?? s.issue_key ?? ""
    const name = s.issues_taxonomy?.issue_name ?? "Unknown"
    const sev = normalizeSeverity(s.issues_taxonomy?.severity) ?? "low"
    if (!key) continue
    const existing = byKey.get(key)
    if (existing) {
      existing.count++
      if (severityRank(sev) < severityRank(existing.severity))
        existing.severity = sev
    } else byKey.set(key, { issue_name: name, severity: sev, count: 1 })
  }
  const sorted = Array.from(byKey.entries())
    .map(([_, v]) => v)
    .sort(
      (a, b) =>
        severityRank(a.severity) - severityRank(b.severity) ||
        b.count - a.count ||
        a.issue_name.localeCompare(b.issue_name)
    )
    .slice(0, limit)

  const severityStyle = (sev: SeverityKey) => {
    switch (sev) {
      case "critical":
        return { color: "text-destructive", bg: "bg-destructive/10 border-destructive/20" }
      case "high":
        return { color: "text-orange-500", bg: "bg-orange-500/10 border-orange-500/20" }
      case "medium":
        return { color: "text-yellow-500", bg: "bg-yellow-500/10 border-yellow-500/20" }
      case "low":
        return { color: "text-green-500", bg: "bg-green-500/10 border-green-500/20" }
      case "info":
        return { color: "text-cyan-500", bg: "bg-cyan-500/10 border-cyan-500/20" }
      default:
        return { color: "text-muted-foreground", bg: "bg-muted/50 border-border" }
    }
  }

  return sorted.map((r) => {
    const style = severityStyle(r.severity)
    const severityLabel =
      r.severity === "info"
        ? "Info"
        : r.severity.charAt(0).toUpperCase() + r.severity.slice(1)
    return {
      label: r.issue_name,
      severity: severityLabel,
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

function categoryDistributionFromScans(scans: Scan[]): CategoryItem[] {
  const byVector = new Map<
    string,
    { count: number; severities: Set<SeverityKey> }
  >()
  for (const s of scans) {
    const v =
      s.issues_taxonomy?.exposure_vector ??
      s.issues_taxonomy?.exposure_domain ??
      "Other"
    const key = String(v).trim() || "Other"
    const sev = normalizeSeverity(s.issues_taxonomy?.severity)
    if (!byVector.has(key))
      byVector.set(key, { count: 0, severities: new Set() })
    const entry = byVector.get(key)!
    entry.count++
    if (sev) entry.severities.add(sev)
  }
  const maxCount = Math.max(
    1,
    ...Array.from(byVector.values()).map((e) => e.count)
  )
  const severityColor = (sev: SeverityKey) => {
    switch (sev) {
      case "critical":
        return "bg-destructive"
      case "high":
        return "bg-orange-500"
      case "medium":
        return "bg-yellow-500"
      case "low":
        return "bg-green-500"
      default:
        return "bg-cyan-500"
    }
  }
  const rows = Array.from(byVector.entries())
    .map(([label, { count, severities }]) => {
      const worst =
        SEVERITY_ORDER.find((s) => severities.has(s)) ?? "info"
      return {
        label,
        count,
        severity: worst,
        color: severityColor(worst),
        width: `${Math.round((count / maxCount) * 100)}%`,
      }
    })
    .sort((a, b) => b.count - a.count)
  return rows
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

function riskMatrixFromScans(scans: Scan[]): RiskMatrixData {
  const exposureVectors = new Set<string>()
  const issueTypesSet = new Set<string>()
  for (const s of scans) {
    const v =
      s.issues_taxonomy?.exposure_vector ??
      s.issues_taxonomy?.exposure_domain ??
      "Other"
    exposureVectors.add(String(v).trim() || "Other")
    const t = s.issues_taxonomy?.issue_type ?? "Other"
    issueTypesSet.add(String(t).trim() || "Other")
  }
  const categories = Array.from(exposureVectors).sort()
  const issueTypes = Array.from(issueTypesSet).sort()

  const typeStyles: Record<string, { color: string; bg: string }> = {
    Vulnerability: { color: "text-destructive", bg: "bg-destructive/10" },
    Exposure: { color: "text-orange-500", bg: "bg-orange-500/10" },
    Misconfig: { color: "text-yellow-500", bg: "bg-yellow-500/10" },
    Hygiene: { color: "text-green-500", bg: "bg-green-500/10" },
    Cryptographic: { color: "text-yellow-500", bg: "bg-yellow-500/10" },
  }
  const defaultStyle = {
    color: "text-muted-foreground",
    bg: "bg-muted/50",
  }

  const matrix = new Map<string, number[]>()
  for (const cat of categories) {
    matrix.set(cat, issueTypes.map(() => 0))
  }
  for (const s of scans) {
    const cat =
      s.issues_taxonomy?.exposure_vector ??
      s.issues_taxonomy?.exposure_domain ??
      "Other"
    const c = String(cat).trim() || "Other"
    const t = s.issues_taxonomy?.issue_type ?? "Other"
    const typeLabel = String(t).trim() || "Other"
    const row = matrix.get(c)
    if (!row) continue
    const colIdx = issueTypes.indexOf(typeLabel)
    if (colIdx >= 0) row[colIdx]++
  }

  const rows: MatrixRow[] = categories.map((cat) => ({
    category: cat,
    counts: matrix.get(cat) ?? issueTypes.map(() => 0),
  }))

  const issueTypeLabels = issueTypes.map((t) => ({
    label: t,
    ...(typeStyles[t] ?? defaultStyle),
  }))

  return { categories, issueTypes: issueTypeLabels, rows }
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
  const { selectedOrganizations } = useCubeSightUI()
  const { organizations } = useOrganizations()
  const orgKey = useMemo(() => {
    if (selectedOrganizations.length !== 1) return ""
    const selectedId = selectedOrganizations[0]
    const org = organizations.find(
      (o) => o.id === selectedId || String(o.numericId) === selectedId
    )
    const num =
      org?.numericId ?? (Number.isFinite(Number(selectedId)) ? Number(selectedId) : null)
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
  const severityCounts = useMemo(
    () => aggregateBySeverity(scansWithScore),
    [scansWithScore]
  )
  const totalIssues = scansWithScore.length
  const criticalCount = severityCounts.critical
  const highestSeverity = useMemo(
    () => highestSeverityFromCounts(severityCounts),
    [severityCounts]
  )
  const topRisks = useMemo(
    () => topRisksFromScans(scansWithScore, 3),
    [scansWithScore]
  )
  const categoryDistribution = useMemo(
    () => categoryDistributionFromScans(scansWithScore),
    [scansWithScore]
  )
  const riskMatrix = useMemo(
    () => riskMatrixFromScans(scansWithScore),
    [scansWithScore]
  )
  const postureScore = useMemo(
    () => postureScoreFromCounts(severityCounts, totalIssues),
    [severityCounts, totalIssues]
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
