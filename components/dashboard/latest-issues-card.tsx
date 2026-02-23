"use client"

import { useEffect, useState, useMemo } from "react"
import Link from "next/link"
import { TrendingUp, ArrowUpRight } from "lucide-react"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { getCachedScansOrDeriveFromAll, setCachedScans } from "@/app/issues/scans-cache"
import type { Scan } from "@/app/issues/types"

const SEVERITY_ORDER = ["critical", "high", "medium", "low", "info"] as const
const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-500",
  high: "bg-orange-500",
  medium: "bg-yellow-500",
  low: "bg-chart-3",
  info: "bg-secondary",
}

type SeverityCounts = { critical: number; high: number; medium: number; low: number; info: number }

function aggregateBySeverity(scans: Scan[]): SeverityCounts {
  const out: SeverityCounts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 }
  for (const s of scans) {
    const sev = (s.issues_taxonomy?.severity ?? "").toLowerCase().trim()
    if (sev in out) (out as Record<string, number>)[sev]++
    else if (sev) out.low++ // unknown severity as low
  }
  return out
}

export function LatestIssuesCard() {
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
    // Always fetch all orgs so one response fills cache "" and every org can derive from it (no refetch on org change)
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
    return () => { aborted = true }
  }, [orgKey])

  const { items, total } = useMemo(() => {
    const counts = aggregateBySeverity(scans)
    const max = Math.max(1, ...SEVERITY_ORDER.map((k) => counts[k]))
    const items = SEVERITY_ORDER.map((label) => ({
      label: label.charAt(0).toUpperCase() + label.slice(1),
      value: String(counts[label]),
      width: `${Math.round((counts[label] / max) * 100)}%`,
      color: SEVERITY_COLORS[label] ?? "bg-secondary",
    })).filter((i) => Number(i.value) > 0)
    const total = scans.length
    return { items, total }
  }, [scans])

  return (
    <div className="dashboard-card h-full animate-fade-in-up delay-400 flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <Link href="/issues" className="flex items-center gap-2 group/title">
          <div className="p-1.5 bg-primary/10 rounded-md">
            <TrendingUp className="w-4 h-4 text-primary" />
          </div>
          <h3 className="text-base font-semibold text-foreground group-hover/title:text-primary transition-colors">Latest Issues</h3>
        </Link>
        <span className="text-xs text-muted-foreground">Findings by severity</span>
      </div>

      {loading ? (
        <div className="space-y-5 flex-1 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-1.5">
              <div className="h-3 bg-muted rounded w-1/3" />
              <div className="h-1.5 w-full rounded-full bg-secondary" />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-5 flex-1">
          {items.length === 0 ? (
            <p className="text-xs text-muted-foreground">No findings yet. Run a scan from Global Settings → Organization.</p>
          ) : (
            items.map((item) => (
              <Link key={item.label} href="/issues" className="block space-y-1.5 group hover:opacity-90 transition-opacity">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground group-hover:text-foreground transition-colors">{item.label}</span>
                  <span className="font-semibold text-foreground">{item.value}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-1000 ease-out ${item.color} shadow-sm`}
                    style={{ width: item.width }}
                  />
                </div>
              </Link>
            ))
          )}
        </div>
      )}

      <div className="mt-4 pt-4 border-t border-border/40 flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Total findings</span>
        <Link
          href="/issues"
          className="flex items-center gap-1 text-primary font-medium hover:underline"
        >
          <span>{loading ? "…" : `${total.toLocaleString()} scan${total === 1 ? "" : "s"}`}</span>
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  )
}
