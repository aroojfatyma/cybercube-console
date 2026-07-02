"use client"

import Link from "next/link"
import { TrendingUp, ArrowUpRight } from "lucide-react"
import { useDashboardData } from "@/hooks/use-dashboard-data"
import { useCountUp } from "@/hooks/use-count-up"

export function IssueTrendCard() {
  const { data, loading } = useDashboardData()
  const metrics = data.keyMetrics
  const maxDayCount = Math.max(1, ...metrics.issueCountByDay.map((d) => d.count))
  const totalLast7 = metrics.issueCountByDay.reduce((s, d) => s + d.count, 0)
  const totalLast7Display = useCountUp(totalLast7, { enabled: !loading })

  return (
    <div className="dashboard-card min-h-[260px] h-[280px] sm:h-[290px] md:h-[300px] lg:h-[300px] xl:h-[320px] animate-fade-in-left delay-100 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 sm:p-2 bg-primary/10 rounded-lg shrink-0">
            <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground sm:text-base truncate">Issue trend</h3>
            <p className="text-xs text-muted-foreground truncate">Findings by day (last 7 days)</p>
          </div>
        </div>
        <Link
          href="/cubesight/findings"
          className="text-xs text-primary hover:underline shrink-0 flex items-center gap-0.5"
        >
          View
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="h-24 w-full max-w-[280px] bg-muted/30 rounded-lg animate-pulse" />
        </div>
      ) : (
        <>
          <div className="mb-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-semibold tabular-nums text-foreground">
              {totalLast7Display.toLocaleString()}
            </span>
            <span className="text-sm text-muted-foreground">findings in last 7 days</span>
          </div>
          <div className="flex-1 min-h-0 flex flex-col justify-end">
            <div className="flex items-end gap-2 sm:gap-3 h-32">
              {metrics.issueCountByDay.map((day) => (
                <div
                  key={day.date}
                  className="flex-1 flex flex-col items-center gap-2 min-w-0 group"
                  title={`${day.label}: ${day.count} finding${day.count === 1 ? "" : "s"}`}
                >
                  <div className="w-full bg-muted/40 rounded-t overflow-hidden flex-1 min-h-[8px] flex flex-col justify-end">
                    <div
                      className="w-full bg-primary rounded-t transition-all duration-500 group-hover:bg-primary/90"
                      style={{
                        height: `${(day.count / maxDayCount) * 100}%`,
                        minHeight: day.count ? "8px" : "0",
                      }}
                    />
                  </div>
                  <div className="text-center min-w-0">
                    <div className="text-sm font-semibold tabular-nums text-foreground">{day.count}</div>
                    <div className="text-[10px] sm:text-xs text-muted-foreground truncate w-full">
                      {day.label}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
