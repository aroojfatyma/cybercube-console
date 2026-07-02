"use client"

import { useMemo } from "react"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { useDashboardData } from "@/hooks/use-dashboard-data"
import { useCountUp } from "@/hooks/use-count-up"

const SEVERITY_ORDER = ["critical", "high", "medium", "low", "info"] as const
const SEVERITY_META: Record<
  (typeof SEVERITY_ORDER)[number],
  {
    label: string
    dotClass: string
    chartColor: string
    href: string
  }
> = {
  critical: {
    label: "Critical",
    dotClass: "bg-red-500",
    chartColor: "#ef4444",
    href: "/cubesight/findings?severity=Critical",
  },
  high: {
    label: "High",
    dotClass: "bg-orange-500",
    chartColor: "#f97316",
    href: "/cubesight/findings?severity=High",
  },
  medium: {
    label: "Medium",
    dotClass: "bg-violet-500",
    chartColor: "#7c5cff",
    href: "/cubesight/findings?severity=Medium",
  },
  low: {
    label: "Low",
    dotClass: "bg-blue-500",
    chartColor: "#3b82f6",
    href: "/cubesight/findings?severity=Low",
  },
  info: {
    label: "Informational",
    dotClass: "bg-slate-500",
    chartColor: "#64748b",
    href: "/cubesight/findings?severity=Informational",
  },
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
    return SEVERITY_ORDER.map((key) => {
      const count = counts[key]
      return {
        key,
        ...SEVERITY_META[key],
        value: displayByLabel[key],
        percent: total > 0 ? Math.round((count / total) * 100) : 0,
        rawValue: count,
      }
    })
  }, [counts, displayByLabel, total])

  const donutGradient = useMemo(() => {
    if (total <= 0) return "var(--muted) 0% 100%"

    let current = 0
    const populatedItems = items.filter((item) => item.rawValue > 0)
    if (populatedItems.length === 0) return "var(--muted) 0% 100%"

    return populatedItems
      .map((item) => {
        const start = current
        const end = current + (item.rawValue / total) * 100
        current = end
        return `${item.chartColor} ${start}% ${end}%`
      })
      .join(", ")
  }, [items, total])

  return (
    <div className="dashboard-card h-full animate-fade-in-up delay-400 flex flex-col">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/cubesight/findings" className="group/title flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-muted/30 text-xs font-medium text-muted-foreground transition-colors group-hover/title:border-primary/30 group-hover/title:text-primary">
              2
            </span>
            <h3 className="truncate text-base font-semibold text-foreground transition-colors group-hover/title:text-primary">
              Issue Severity Breakdown
            </h3>
          </Link>
          <p className="mt-3 text-xs text-muted-foreground">Distribution overview</p>
        </div>
        <Link href="/cubesight/findings" className="rounded-md p-1 text-muted-foreground transition hover:bg-muted/40 hover:text-primary">
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      {loading ? (
        <div className="flex flex-1 items-center gap-5 animate-pulse">
          <div className="h-32 w-32 rounded-full bg-muted/40" />
          <div className="flex-1 space-y-3">
            {SEVERITY_ORDER.map((key) => (
              <div key={key} className="h-3 rounded bg-muted/40" />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid flex-1 items-center gap-5 sm:grid-cols-[140px_1fr]">
          <Link
            href="/cubesight/findings"
            className="relative mx-auto flex h-32 w-32 items-center justify-center rounded-full shadow-[0_0_30px_rgba(124,92,255,0.24)] transition hover:scale-[1.02]"
            style={{ background: `conic-gradient(${donutGradient})` }}
            aria-label="View all findings"
          >
            <span className="absolute inset-5 rounded-full border border-border/70 bg-card shadow-inner" />
            <span className="relative flex flex-col items-center text-center">
              <span className="text-2xl font-semibold tabular-nums text-foreground">{totalDisplay.toLocaleString()}</span>
              <span className="mt-1 text-[10px] text-muted-foreground">Total Issues</span>
            </span>
          </Link>

          <div className="space-y-3">
            {items.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                className="grid grid-cols-[1fr_minmax(2.5rem,auto)_minmax(2.5rem,auto)] items-center gap-3 text-xs transition hover:text-primary"
              >
                <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.dotClass}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="min-w-8 text-right font-semibold tabular-nums text-foreground">
                  {item.value.toLocaleString()}
                </span>
                <span className="min-w-10 text-right tabular-nums text-muted-foreground">{item.percent}%</span>
              </Link>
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
