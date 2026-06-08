"use client"

import { ComplianceKpiSparklineCard } from "@/components/compliance/kpi-sparkline-card"
import { ComplianceSecurityGauge } from "@/components/compliance/security-gauge"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Activity, AlertTriangle, CheckCircle2, Globe2 } from "lucide-react"
import { securityScoreBand } from "@/lib/tprm-vendor-ui"
import { cn } from "@/lib/utils"
import { dnsType } from "./dns-typography"

export type DnsHealthSegment = {
  key: string
  label: string
  count: number
  color: string
}

type DnsOverviewPanelProps = {
  fleetScore: number | null
  segments: DnsHealthSegment[]
  totalChecks: number
  avgLatencyMs: number | null
  errorCount: number
}

export function DnsOverviewPanel({ fleetScore, segments, totalChecks, avgLatencyMs, errorCount }: DnsOverviewPanelProps) {
  const roundedScore = fleetScore != null ? Math.round(Math.min(100, Math.max(0, fleetScore))) : null
  const band = roundedScore != null ? securityScoreBand(roundedScore) : null
  const segmentSum = segments.reduce((a, s) => a + s.count, 0) || 1

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
        <Card className="relative overflow-hidden border-border/80 shadow-sm transition-shadow hover:shadow-md lg:col-span-5">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_100%_0%,hsl(var(--primary)/0.11),transparent_52%),linear-gradient(145deg,hsl(var(--primary)/0.07),transparent_42%,hsl(var(--chart-2)/0.06))]"
          />
          <CardHeader className="relative flex flex-row items-center gap-3 pb-4 pt-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-sm">
              <CheckCircle2 className="h-5 w-5" aria-hidden />
            </div>
            <CardTitle className={dnsType.sectionTitle}>Fleet success rate</CardTitle>
          </CardHeader>
          <CardContent className="relative flex flex-col gap-6 px-5 pb-6 pt-2 sm:flex-row sm:items-center sm:gap-8 sm:px-6">
            <div className="mx-auto flex h-[140px] w-[140px] shrink-0 items-center justify-center sm:mx-0 sm:h-[156px] sm:w-[156px]">
              {roundedScore != null ? (
                <ComplianceSecurityGauge score={roundedScore} hideCenterValue className="drop-shadow-sm" />
              ) : (
                <div className={cn("flex h-full w-full items-center justify-center rounded-full border-2 border-dashed border-border/80 bg-muted/25", dnsType.meta)}>
                  N/A
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              {roundedScore != null && band ? (
                <>
                  <div className="flex flex-wrap items-end gap-2">
                    <p className={dnsType.scoreHero}>
                      {roundedScore}
                      <span className={cn("ml-1", dnsType.scoreSuffix)}>%</span>
                    </p>
                    <Badge variant="outline" className={cn("shrink-0 text-xs font-medium", band.badgeClass)}>
                      {band.label}
                    </Badge>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted/80">
                    <div
                      className={cn("h-full rounded-full bg-gradient-to-r transition-[width] duration-500", band.meterClass)}
                      style={{ width: `${roundedScore}%` }}
                    />
                  </div>
                </>
              ) : (
                <p className={cn(dnsType.scoreHero, "text-muted-foreground")}>—</p>
              )}
              <p className={dnsType.bodyMuted}>Average success across active monitors in this organization.</p>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7 lg:grid-cols-1 lg:grid-rows-3">
          <ComplianceKpiSparklineCard
            value={totalChecks.toLocaleString("en-GB")}
            label="Total checks run"
            icon={<Activity className="h-5 w-5" />}
            accentClass="bg-primary/10 text-primary"
            strokeColor="#6366f1"
          />
          <ComplianceKpiSparklineCard
            value={avgLatencyMs != null ? `${avgLatencyMs.toFixed(1)} ms` : "—"}
            label="Average last latency"
            icon={<Globe2 className="h-5 w-5" />}
            accentClass="bg-chart-2/10 text-chart-2"
            strokeColor="#22c55e"
          />
          <ComplianceKpiSparklineCard
            value={errorCount}
            label="Monitors in error"
            icon={<AlertTriangle className="h-5 w-5" />}
            accentClass="bg-destructive/10 text-destructive"
            strokeColor="#ef4444"
            valueClass="text-destructive"
          />
        </div>
      </div>

      <Card className="border-border/80 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className={dnsType.sectionTitle}>Monitor health breakdown</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted/80">
            {segments.map((seg) =>
              seg.count > 0 ? (
                <div
                  key={seg.key}
                  className={cn("h-full transition-[width] duration-500", seg.color)}
                  style={{ width: `${(seg.count / segmentSum) * 100}%` }}
                  title={`${seg.label}: ${seg.count}`}
                />
              ) : null,
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {segments.map((seg) => (
              <div key={seg.key} className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className={cn("h-2 w-2 shrink-0 rounded-full", seg.color)} />
                  <span className={dnsType.meta}>{seg.label}</span>
                </div>
                <p className={cn("mt-1", dnsType.segmentCount)}>{seg.count}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
