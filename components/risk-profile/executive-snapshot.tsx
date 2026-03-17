"use client"

import { AlertTriangle, CheckCircle, ShieldAlert, ArrowRight } from "lucide-react"
import Link from "next/link"
import type { TopRisk } from "@/hooks/use-risk-profile-data"

export interface ExecutiveSnapshotProps {
  /** Total count of issues (scans with score). */
  totalIssues?: number
  /** When > 0, shows red Critical Issues block; when 0, shows green No Critical Issues */
  criticalCount?: number
  /** Highest severity present (e.g. "Critical", "High"). */
  highestSeverity?: string | null
  /** Top risks to display (e.g. top 3 by severity). */
  topRisks?: TopRisk[]
}

const severityColorClass = (s: string): string => {
  const lower = s.toLowerCase()
  if (lower === "critical") return "text-destructive"
  if (lower === "high") return "text-orange-500"
  if (lower === "medium") return "text-yellow-500"
  if (lower === "low") return "text-green-500"
  return "text-cyan-500"
}

export function ExecutiveSnapshot({
  totalIssues = 0,
  criticalCount = 0,
  highestSeverity = null,
  topRisks = [],
}: ExecutiveSnapshotProps) {
  const hasCritical = criticalCount > 0
  return (
    <div className="dashboard-card h-full flex flex-col min-w-0">
      <h3 className="mb-4 text-lg font-semibold text-foreground">Executive Snapshot</h3>
      <div className="flex flex-1 flex-col gap-4 min-h-0">
        <div className="rounded-lg border border-border bg-muted/50 p-4 flex items-center justify-between">
          <div>
            <div className="text-2xl font-semibold tabular-nums text-foreground">{totalIssues}</div>
            <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Issues</div>
          </div>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <ShieldAlert className="h-4 w-4" />
          </div>
        </div>

        {hasCritical ? (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 flex items-center justify-between">
            <div>
              <div className="text-2xl font-semibold tabular-nums text-destructive">{criticalCount}</div>
              <div className="text-xs font-medium uppercase tracking-wider text-destructive/80">Critical Issues</div>
            </div>
            <AlertTriangle className="h-5 w-5 text-destructive animate-pulse" />
          </div>
        ) : (
          <div className="rounded-lg border border-green-500/20 bg-green-500/10 p-4 flex items-center justify-between">
            <div>
              <div className="text-base font-semibold text-green-500">No Critical Issues</div>
              <div className="text-xs font-medium uppercase tracking-wider text-green-500/80">System Secure</div>
            </div>
            <CheckCircle className="h-5 w-5 text-green-500" />
          </div>
        )}

        <div className="rounded-lg border border-border bg-muted/50 p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-1">Highest Severity</div>
          <div className={`text-lg font-semibold ${highestSeverity ? severityColorClass(highestSeverity) : "text-muted-foreground"}`}>
            {highestSeverity ?? "—"}
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Top 3 Risks Detected</h4>
            <Link
              href="/cubesight/findings"
              className="text-xs font-medium text-primary hover:text-primary/90 flex items-center gap-1 transition-colors group/btn"
            >
              View All <ArrowRight className="h-3 w-3 group-hover/btn:translate-x-0.5 transition-transform" />
            </Link>
          </div>
          <div className="space-y-2">
            {topRisks.length > 0 ? (
              topRisks.map((risk, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted border border-border/50 transition-colors group cursor-pointer"
                >
                  <span className="text-sm text-foreground group-hover:text-foreground truncate max-w-[180px]">{risk.label}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-md border font-medium shrink-0 ${risk.bg} ${risk.color}`}>
                    {risk.severity}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground py-2">No issues with findings.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
