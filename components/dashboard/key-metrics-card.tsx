"use client"

import Link from "next/link"
import { Shield, AlertTriangle, Activity, CheckCircle2, ArrowUpRight } from "lucide-react"
import { useDashboardData } from "@/hooks/use-dashboard-data"
import { useCountUp } from "@/hooks/use-count-up"
export function KeyMetricsCard({
  totalAssets = 0,
  assetsLoading = false,
}: {
  totalAssets?: number
  assetsLoading?: boolean
} = {}) {
  const { data, loading } = useDashboardData()
  const isLoading = assetsLoading || loading
  const metrics = data.keyMetrics
  const totalAssetsDisplay = useCountUp(totalAssets, { enabled: !assetsLoading })
  const assetsWithIssuesDisplay = useCountUp(metrics.assetsWithActiveIssues, { enabled: !loading })
  const criticalDisplay = useCountUp(metrics.assetsWithCriticalIssues, { enabled: !loading })
  const recentDisplay = useCountUp(metrics.completedLast7Days, { enabled: !loading })

  return (
    <div className="dashboard-card min-h-[200px] h-[220px] sm:h-[240px] md:h-[250px] lg:h-[260px] xl:h-[280px] animate-fade-in-up flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-3 min-w-0 shrink-0">
        <h3 className="text-[11px] sm:text-xs md:text-sm lg:text-base font-semibold text-foreground truncate min-w-0">
          Key metrics
        </h3>
        <Link
          href="/cubesight/findings"
          className="text-[9px] sm:text-[10px] md:text-xs text-primary hover:underline shrink-0 flex items-center gap-0.5"
        >
          View all
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>

      {isLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="h-6 w-6 rounded-full border-2 border-primary/50 border-t-primary animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:gap-3 flex-1 min-h-0 content-start">
          <Link
            href="/cubesight/assets"
            className="rounded-xl border border-border/50 bg-secondary/30 p-2.5 sm:p-3 hover:bg-secondary/50 hover:border-primary/20 transition-all min-w-0"
          >
            <div className="flex items-center gap-2 mb-1">
              <Shield className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
              <span className="text-[10px] sm:text-xs text-muted-foreground truncate">Total monitored assets</span>
            </div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-foreground">
              {totalAssetsDisplay.toLocaleString()}
            </div>
          </Link>

          <Link
            href="/cubesight/findings"
            className="rounded-xl border border-border/50 bg-secondary/30 p-2.5 sm:p-3 hover:bg-secondary/50 hover:border-primary/20 transition-all min-w-0"
          >
            <div className="flex items-center gap-2 mb-1">
              <Activity className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-500 shrink-0" />
              <span className="text-[10px] sm:text-xs text-muted-foreground truncate">Assets with issues</span>
            </div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-foreground">
              {assetsWithIssuesDisplay.toLocaleString()}
            </div>
          </Link>

          <Link
            href="/cubesight/findings?severity=Critical"
            className="rounded-xl border border-border/50 bg-secondary/30 p-2.5 sm:p-3 hover:bg-secondary/50 hover:border-destructive/30 transition-all min-w-0"
          >
            <div className="flex items-center gap-2 mb-1">
              <AlertTriangle className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-destructive shrink-0" />
              <span className="text-[10px] sm:text-xs text-muted-foreground truncate">Assets with critical</span>
            </div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-destructive">
              {criticalDisplay.toLocaleString()}
            </div>
          </Link>

          <Link
            href="/cubesight/findings"
            className="rounded-xl border border-border/50 bg-secondary/30 p-2.5 sm:p-3 hover:bg-secondary/50 hover:border-primary/20 transition-all min-w-0"
          >
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-500 shrink-0" />
              <span className="text-[10px] sm:text-xs text-muted-foreground truncate">Completed (7d)</span>
            </div>
            <div className="text-xl sm:text-2xl font-semibold tabular-nums text-foreground">
              {recentDisplay.toLocaleString()}
            </div>
          </Link>
        </div>
      )}
    </div>
  )
}
