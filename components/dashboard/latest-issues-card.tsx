"use client"

import { useMemo } from "react"
import Link from "next/link"
import { TrendingUp, ArrowUpRight } from "lucide-react"
import { useDashboardData } from "@/hooks/use-dashboard-data"
import { useCountUp } from "@/hooks/use-count-up"

const SEVERITY_ORDER = ["critical", "high", "medium", "low", "info"] as const
const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-500",
  high: "bg-orange-500",
  medium: "bg-yellow-500",
  low: "bg-chart-3",
  info: "bg-secondary",
}

export function LatestIssuesCard() {
  const { data, loading } = useDashboardData()
  const counts = data.severityCounts
  const total = data.totalIssues
  const totalDisplay = useCountUp(total, { enabled: !loading })
  const criticalDisplay = useCountUp(counts.critical, { enabled: !loading })
  const highDisplay = useCountUp(counts.high, { enabled: !loading })
  const mediumDisplay = useCountUp(counts.medium, { enabled: !loading })
  const lowDisplay = useCountUp(counts.low, { enabled: !loading })
  const infoDisplay = useCountUp(counts.info, { enabled: !loading })

  const displayByLabel: Record<string, number> = useMemo(
    () => ({
      critical: criticalDisplay,
      high: highDisplay,
      medium: mediumDisplay,
      low: lowDisplay,
      info: infoDisplay,
    }),
    [criticalDisplay, highDisplay, mediumDisplay, lowDisplay, infoDisplay]
  )

  const items = useMemo(() => {
    const max = Math.max(1, ...SEVERITY_ORDER.map((k) => counts[k]))
    return SEVERITY_ORDER.map((key) => ({
      key,
      label: key === "info" ? "Info" : key.charAt(0).toUpperCase() + key.slice(1),
      value: displayByLabel[key],
      width: `${Math.round((counts[key] / max) * 100)}%`,
      color: SEVERITY_COLORS[key] ?? "bg-secondary",
    })).filter((i) => counts[i.key] > 0)
  }, [counts, displayByLabel])

  return (
    <div className="dashboard-card h-full animate-fade-in-up delay-400 flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <Link href="/cubesight/findings" className="flex items-center gap-2 group/title">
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
              <Link key={item.key} href="/cubesight/findings" className="block space-y-1.5 group hover:opacity-90 transition-opacity">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground group-hover:text-foreground transition-colors">{item.label}</span>
                  <span className="font-semibold text-foreground">{item.value.toLocaleString()}</span>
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
          href="/cubesight/findings"
          className="flex items-center gap-1 text-primary font-medium hover:underline"
        >
          <span>{`${totalDisplay.toLocaleString()} scan${totalDisplay === 1 ? "" : "s"}`}</span>
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  )
}
