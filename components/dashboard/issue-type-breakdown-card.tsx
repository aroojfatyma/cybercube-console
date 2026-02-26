"use client"

import { useMemo } from "react"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { useDashboardIssueTypeCounts } from "@/hooks/use-dashboard-issue-type-counts"
import { useCountUp } from "@/hooks/use-count-up"

const TYPE_COLORS = [
  "bg-primary",
  "bg-indigo-500",
  "bg-blue-500",
  "bg-cyan-500",
  "bg-amber-500",
  "bg-chart-3",
  "bg-secondary",
]

export function IssueTypeBreakdownCard() {
  const { data, loading } = useDashboardData()
  const typeCounts = data.issueTypeCounts
  const total = data.totalIssues

  const entries = useMemo(
    () =>
      Object.entries(typeCounts)
        .filter(([, count]) => count > 0)
        .sort((a, b) => b[1] - a[1]),
    [typeCounts]
  )

  const maxCount = useMemo(
    () => (entries.length ? Math.max(...entries.map(([, c]) => c)) : 1),
    [entries]
  )

  const totalDisplay = useCountUp(total, { enabled: !loading })

  return (
    <div className="dashboard-card h-full flex flex-col animate-fade-in-up delay-200">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h3 className="text-base font-semibold text-foreground">Issue Type Breakdown</h3>
          <p className="text-xs text-muted-foreground">Total issues grouped by issue type</p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4 flex-1 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-1.5">
              <div className="h-3 bg-muted rounded w-2/3" />
              <div className="h-1.5 w-full rounded-full bg-secondary" />
            </div>
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-6">
          <p className="text-xs text-muted-foreground text-center">
            No findings yet. Run a scan from Global Settings → Organization.
          </p>
        </div>
      ) : (
        <div className="space-y-4 flex-1">
          {entries.map(([typeName, count], index) => (
            <IssueTypeBar
              key={typeName}
              typeName={typeName}
              count={count}
              maxCount={maxCount}
              color={TYPE_COLORS[index % TYPE_COLORS.length]}
              loading={loading}
            />
          ))}
        </div>
      )}

      <div className="mt-4 pt-4 border-t border-border/40 flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Total findings</span>
        <Link
          href="/issues"
          className="flex items-center gap-1 text-primary font-medium hover:underline"
        >
          <span>{totalDisplay.toLocaleString()}</span>
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  )
}

function IssueTypeBar({
  typeName,
  count,
  maxCount,
  color,
  loading,
}: {
  typeName: string
  count: number
  maxCount: number
  color: string
  loading: boolean
}) {
  const displayCount = useCountUp(count, { enabled: !loading })
  const widthPct = maxCount > 0 ? Math.round((count / maxCount) * 100) : 0

  return (
    <Link href="/issues" className="block space-y-1.5 group hover:opacity-90 transition-opacity">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground group-hover:text-foreground transition-colors truncate pr-2">
          {typeName}
        </span>
        <span className="font-semibold text-foreground tabular-nums shrink-0">{displayCount}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ease-out ${color} shadow-sm`}
          style={{ width: `${widthPct}%` }}
        />
      </div>
    </Link>
  )
}
