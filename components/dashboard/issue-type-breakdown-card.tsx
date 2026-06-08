"use client"

import { useMemo } from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { useDashboardData } from "@/hooks/use-dashboard-data"
import { useCountUp } from "@/hooks/use-count-up"

const TYPE_COLORS = [
  { dot: "bg-violet-500", chart: "#7c5cff" },
  { dot: "bg-indigo-500", chart: "#8b7cf6" },
  { dot: "bg-violet-400", chart: "#a78bfa" },
  { dot: "bg-violet-300", chart: "#c4b5fd" },
  { dot: "bg-slate-500", chart: "#64748b" },
]

export function IssueTypeBreakdownCard() {
  const { data, loading } = useDashboardData()
  const typeCounts = data.issueTypeCounts
  const total = data.totalIssues
  const totalDisplay = useCountUp(total, { enabled: !loading })

  const entries = useMemo(
    () =>
      Object.entries(typeCounts)
        .filter(([, count]) => count > 0)
        .sort((a, b) => b[1] - a[1]),
    [typeCounts]
  )

  const visibleEntries = useMemo(() => {
    const topEntries = entries.slice(0, 4)
    const otherTotal = entries.slice(4).reduce((sum, [, count]) => sum + count, 0)

    if (otherTotal > 0) {
      const existingOtherIndex = topEntries.findIndex(([typeName]) => typeName === "Other")
      if (existingOtherIndex >= 0) {
        return topEntries.map((entry, index) =>
          index === existingOtherIndex ? (["Other", entry[1] + otherTotal] as [string, number]) : entry,
        )
      }

      return [...topEntries, ["Other", otherTotal] as [string, number]]
    }

    return topEntries
  }, [entries])

  const donutGradient = useMemo(() => {
    if (total <= 0 || visibleEntries.length === 0) return "var(--muted) 0% 100%"

    let current = 0
    return visibleEntries
      .map(([, count], index) => {
        const start = current
        const end = current + (count / total) * 100
        current = end
        return `${TYPE_COLORS[index % TYPE_COLORS.length].chart} ${start}% ${end}%`
      })
      .join(", ")
  }, [total, visibleEntries])

  return (
    <div className="dashboard-card h-full flex flex-col animate-fade-in-up delay-200 py-3">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/cubesight/findings" className="group/title flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-xs font-semibold text-primary shadow-[0_0_18px_rgba(124,92,255,0.18)] transition-colors group-hover/title:border-primary/45">
              B
            </span>
            <h3 className="truncate text-base font-semibold text-foreground transition-colors group-hover/title:text-primary">
              Issue Type Breakdown
            </h3>
          </Link>
          <p className="mt-2 text-xs text-muted-foreground">Distribution overview</p>
        </div>
        <Link href="/cubesight/findings" className="rounded-md p-1 text-muted-foreground transition hover:bg-muted/40 hover:text-primary">
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {loading ? (
        <div className="flex flex-1 items-center gap-5 animate-pulse">
          <div className="h-32 w-32 rounded-full bg-muted/40" />
          <div className="flex-1 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-3 rounded bg-muted/40" />
            ))}
          </div>
        </div>
      ) : visibleEntries.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-6">
          <p className="text-xs text-muted-foreground text-center">
            No findings yet. Run a scan from Global Settings → Organization.
          </p>
        </div>
      ) : (
        <div className="grid flex-1 items-center gap-5 sm:grid-cols-[140px_1fr]">
          <Link
            href="/cubesight/findings"
            className="relative mx-auto flex h-32 w-32 items-center justify-center rounded-full shadow-[0_0_30px_rgba(124,92,255,0.24)] transition hover:scale-[1.02]"
            style={{ background: `conic-gradient(${donutGradient})` }}
            aria-label="View findings by issue type"
          >
            <span className="absolute inset-5 rounded-full border border-border/70 bg-card shadow-inner" />
            <span className="relative flex flex-col items-center text-center">
              <span className="text-2xl font-semibold tabular-nums text-foreground">{totalDisplay.toLocaleString()}</span>
              <span className="mt-1 text-[10px] text-muted-foreground">Total Issues</span>
            </span>
          </Link>

          <div className="space-y-3">
            {visibleEntries.map(([typeName, count], index) => (
              <IssueTypeLegendRow
                key={typeName}
                typeName={typeName}
                count={count}
                total={total}
                color={TYPE_COLORS[index % TYPE_COLORS.length].dot}
                loading={loading}
              />
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-border/40 pt-4 text-xs">
        <span className="text-muted-foreground">Total Issues</span>
        <Link
          href="/cubesight/findings"
          className="grid grid-cols-[minmax(2.5rem,auto)_minmax(2.5rem,auto)] gap-3 font-medium text-foreground hover:text-primary"
        >
          <span>{totalDisplay.toLocaleString()}</span>
          <span>{total > 0 ? "100%" : "0%"}</span>
        </Link>
      </div>
    </div>
  )
}

function IssueTypeLegendRow({
  typeName,
  count,
  total,
  color,
  loading,
}: {
  typeName: string
  count: number
  total: number
  color: string
  loading: boolean
}) {
  const displayCount = useCountUp(count, { enabled: !loading })
  const percent = total > 0 ? Math.round((count / total) * 100) : 0

  return (
    <Link
      href="/cubesight/findings"
      className="grid grid-cols-[1fr_minmax(2.5rem,auto)_minmax(2.5rem,auto)] items-center gap-3 text-xs transition hover:text-primary"
    >
      <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${color}`} />
        <span className="truncate">{typeName}</span>
      </span>
      <span className="min-w-8 text-right font-semibold tabular-nums text-foreground">{displayCount.toLocaleString()}</span>
      <span className="min-w-10 text-right tabular-nums text-muted-foreground">{percent}%</span>
    </Link>
  )
}
