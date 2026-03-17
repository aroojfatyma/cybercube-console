"use client"

import Link from "next/link"
import { Activity, ListTodo, CheckCircle2, ArrowUpRight } from "lucide-react"
import { useDashboardData } from "@/hooks/use-dashboard-data"
import { useCountUp } from "@/hooks/use-count-up"

export function RemediationCard() {
  const { data, loading } = useDashboardData()
  const metrics = data.keyMetrics
  const totalDisplay = useCountUp(metrics.totalIssues, { enabled: !loading })
  const inProgressDisplay = useCountUp(metrics.inProgressCount, { enabled: !loading })
  const completed7dDisplay = useCountUp(metrics.completedLast7Days, { enabled: !loading })
  const maxDayCount = Math.max(1, ...metrics.issueCountByDay.map((d) => d.count))

  return (
    <div className="dashboard-card min-h-[260px] h-[280px] sm:h-[290px] md:h-[300px] lg:h-[300px] xl:h-[320px] animate-fade-in-up delay-100 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3 min-w-0">
          <h3 className="text-sm font-semibold text-foreground sm:text-base break-words line-clamp-2 min-w-0">
            Remediation performance
          </h3>
          <Link
            href="/cubesight/findings"
            className="text-xs text-primary hover:underline shrink-0 flex items-center gap-0.5"
          >
            Issues
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-4 border-b border-border/40 pb-4 mb-4">
          <Link
            href="/cubesight/findings?status=running"
            className="min-w-0 rounded-lg p-1 -m-1 hover:bg-muted/50 transition-colors"
          >
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-0.5">
              <Activity className="w-3.5 h-3.5 shrink-0" />
              <span>In progress</span>
            </div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-foreground">
              {inProgressDisplay.toLocaleString()}
            </div>
          </Link>
          <Link
            href="/cubesight/findings"
            className="pl-4 border-l border-border/40 min-w-0 rounded-lg p-1 -m-1 hover:bg-muted/50 transition-colors"
          >
            <div className="text-muted-foreground text-xs mb-0.5 flex items-center gap-2">
              <ListTodo className="w-3.5 h-3.5 shrink-0" />
              <span>Total issues</span>
            </div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-foreground">
              {totalDisplay.toLocaleString()}
            </div>
          </Link>
          <div className="min-w-0 col-span-2">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-0.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
              <span>Completed (last 7 days)</span>
            </div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-foreground">
              {completed7dDisplay.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      <div className="relative h-[72px] w-full shrink-0">
        <p className="text-[10px] sm:text-xs text-muted-foreground mb-1.5">Issue trend (7 days)</p>
        <div className="flex items-end gap-1 sm:gap-2 h-10">
          {metrics.issueCountByDay.map((day) => (
            <div
              key={day.date}
              className="flex-1 flex flex-col items-center gap-0.5 min-w-0"
              title={`${day.label}: ${day.count}`}
            >
              <div className="w-full bg-muted/50 rounded-t overflow-hidden flex-1 min-h-[4px] flex flex-col justify-end">
                <div
                  className="w-full bg-primary/80 rounded-t transition-all duration-500"
                  style={{ height: `${(day.count / maxDayCount) * 100}%`, minHeight: day.count ? "4px" : "0" }}
                />
              </div>
              <span className="text-[8px] sm:text-[9px] text-muted-foreground truncate w-full text-center">
                {day.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
