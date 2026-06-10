"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  formatCheckStatusLabel,
  formatDateTime,
  formatIntervalLabel,
  formatLatency,
  formatLatencyPrecise,
  formatUptimePercentage,
  getDisplayStatus,
  getMonitorDisplayName,
  getOperationalStatusLabel,
  isSslInfoMessage,
  statusBadgeClass,
  UPTIME_ANALYTICS_PERIODS,
  type UptimeAnalytics,
  type UptimeAnalyticsPeriod,
  type UptimeLogEntry,
  type UptimeMonitor,
} from "@/lib/uptime-monitoring"
import { cn } from "@/lib/utils"
import { Loader2, Pause, Play, Trash2 } from "lucide-react"
import { UptimeLatencyChart } from "./uptime-latency-chart"
import { uptimeType } from "./uptime-typography"

type UptimeMonitorDetailPanelProps = {
  monitor: UptimeMonitor
  analytics: UptimeAnalytics | null
  logs: UptimeLogEntry[]
  analyticsLoading: boolean
  logsLoading: boolean
  period: UptimeAnalyticsPeriod
  onPeriodChange: (period: UptimeAnalyticsPeriod) => void
  activeAction: "pause" | "resume" | "delete" | null
  onTogglePause: () => void
  onDelete: () => void
}

function LiveStatusBar({ buckets, uptimePercentage }: { buckets: UptimeAnalytics["heartbeat"]; uptimePercentage?: number }) {
  if (!buckets?.length) {
    return (
      <div className="space-y-2">
        <div className="flex h-8 gap-0.5">
          {Array.from({ length: 30 }).map((_, idx) => (
            <div key={idx} className="min-w-[4px] flex-1 rounded-sm bg-muted/50" />
          ))}
        </div>
        <p className={uptimeType.meta}>No heartbeat data yet</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex h-8 gap-0.5">
        {buckets.map((bucket, idx) => {
          const healthy = bucket.status === "Healthy"
          const critical = bucket.status === "Critical"
          const noData = bucket.status === "No Data"
          return (
            <div
              key={`${bucket.bucket}-${idx}`}
              title={`${bucket.status} · ${bucket.up_checks}/${bucket.total_checks}`}
              className={cn(
                "min-w-[4px] flex-1 rounded-sm",
                healthy && "bg-emerald-500/80",
                critical && "bg-rose-500/80",
                noData && "bg-muted/50",
                !healthy && !critical && !noData && "bg-amber-500/70",
              )}
            />
          )
        })}
      </div>
      <p className={uptimeType.meta}>
        Aggregated over real-time logs · {formatUptimePercentage(uptimePercentage)} uptime
      </p>
    </div>
  )
}

export function UptimeMonitorDetailPanel({
  monitor,
  analytics,
  logs,
  analyticsLoading,
  logsLoading,
  period,
  onPeriodChange,
  activeAction,
  onTogglePause,
  onDelete,
}: UptimeMonitorDetailPanelProps) {
  const [tab, setTab] = useState("checks")
  const displayStatus = getDisplayStatus(monitor)
  const summary = analytics?.summary
  const recentLogs = analytics?.recent_logs ?? []
  const incidents = analytics?.incidents ?? []
  const checkRows = recentLogs.length > 0 ? recentLogs : logs

  const statusColorClass =
    displayStatus === "up"
      ? "text-emerald-400"
      : displayStatus === "down"
        ? "text-rose-400"
        : displayStatus === "paused"
          ? "text-slate-300"
          : "text-amber-400"

  return (
    <div className="flex h-full min-h-[520px] flex-col rounded-xl border border-border/70 bg-card shadow-sm">
      <div className="border-b border-border/60 px-5 py-4">
        <p className={uptimeType.meta}>Monitor UUID: {monitor.ccMonitorUuid || "—"}</p>
        <h2 className="mt-1 truncate text-xl font-semibold text-primary sm:text-2xl">{monitor.target}</h2>
        <p className={cn("mt-0.5 truncate", uptimeType.bodyMuted)}>{getMonitorDisplayName(monitor)}</p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Select value={period} onValueChange={(v) => onPeriodChange(v as UptimeAnalyticsPeriod)}>
            <SelectTrigger className="h-9 w-[220px] text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {UPTIME_ANALYTICS_PERIODS.map((opt) => (
                <SelectItem key={opt.id} value={opt.id}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button variant="secondary" size="sm" disabled={Boolean(activeAction)} onClick={onTogglePause}>
            {activeAction === "pause" || activeAction === "resume" ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : monitor.isPaused ? (
              <Play className="mr-2 h-4 w-4" />
            ) : (
              <Pause className="mr-2 h-4 w-4" />
            )}
            {monitor.isPaused ? "Resume" : "Pause"}
          </Button>

          <Button variant="destructive" size="sm" disabled={Boolean(activeAction)} onClick={onDelete}>
            {activeAction === "delete" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
            Delete
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        {monitor.lastError ? (
          <p className={cn("mb-4 rounded-lg border border-border/60 bg-muted/20 px-3 py-2", uptimeType.meta, isSslInfoMessage(monitor.lastError) ? "text-muted-foreground" : "text-amber-300")}>
            {monitor.lastError}
          </p>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="border-border/70 bg-muted/10">
            <CardHeader className="pb-2">
              <CardTitle className={uptimeType.label}>Current status</CardTitle>
            </CardHeader>
            <CardContent>
              <p className={cn("text-4xl font-bold capitalize", statusColorClass)}>
                {getOperationalStatusLabel(displayStatus)}
              </p>
              <p className={cn("mt-2", uptimeType.meta)}>
                Every {formatIntervalLabel(monitor.interval)} · {monitor.type.toUpperCase()}
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-muted/10">
            <CardHeader className="pb-2">
              <CardTitle className={uptimeType.label}>Live status</CardTitle>
            </CardHeader>
            <CardContent>
              {analyticsLoading ? (
                <div className="flex h-16 items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <LiveStatusBar buckets={analytics?.heartbeat} uptimePercentage={summary?.uptime_percentage} />
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="mt-4 border-border/70">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className={uptimeType.sectionTitle}>Response time trend</CardTitle>
            <Badge variant="outline" className="text-xs font-normal">
              Aggregated data
            </Badge>
          </CardHeader>
          <CardContent>
            {analyticsLoading ? (
              <div className="flex h-[220px] items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <UptimeLatencyChart logs={checkRows} />
            )}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-border/60 bg-muted/15 px-3 py-2">
                <p className={uptimeType.label}>Total queries logged</p>
                <p className={cn("mt-1", uptimeType.metricValue)}>{summary?.total_checks ?? 0}</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/15 px-3 py-2">
                <p className={uptimeType.label}>Avg latency (period)</p>
                <p className={cn("mt-1", uptimeType.metricValue)}>{formatLatencyPrecise(summary?.avg_latency)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Tabs value={tab} onValueChange={setTab} className="mt-4">
          <TabsList className="h-9">
            <TabsTrigger value="checks" className="text-sm">
              Recent Checks
            </TabsTrigger>
            <TabsTrigger value="incidents" className="text-sm">
              Incidents ({incidents.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="checks" className="mt-3">
            {logsLoading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : checkRows.length === 0 ? (
              <p className={cn("py-10 text-center", uptimeType.bodyMuted)}>No checks logged yet.</p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-border/70">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left">
                      <th className={cn("px-4 py-3", uptimeType.tableHead)}>Timestamp</th>
                      <th className={cn("px-4 py-3", uptimeType.tableHead)}>Status</th>
                      <th className={cn("px-4 py-3", uptimeType.tableHead)}>Latency</th>
                      <th className={cn("px-4 py-3", uptimeType.tableHead)}>Result / Error Code</th>
                    </tr>
                  </thead>
                  <tbody>
                    {checkRows.map((log, idx) => (
                      <tr key={`${log.timestamp}-${idx}`} className="border-b border-border/50 last:border-0">
                        <td className={cn("px-4 py-3", uptimeType.tableCell, uptimeType.meta)}>
                          {formatDateTime(log.timestamp)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className={cn("text-xs", statusBadgeClass(log.is_up ? "up" : "down"))}>
                            {formatCheckStatusLabel(log.is_up)}
                          </Badge>
                        </td>
                        <td className={cn("px-4 py-3 tabular-nums", uptimeType.tableCell)}>
                          {formatLatency(log.latency_ms)}
                        </td>
                        <td className={cn("px-4 py-3", uptimeType.tableCell, uptimeType.meta)}>
                          {log.status_code != null ? `HTTP ${log.status_code}` : log.ssl_status || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>

          <TabsContent value="incidents" className="mt-3">
            {analyticsLoading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : incidents.length === 0 ? (
              <p className={cn("py-10 text-center", uptimeType.bodyMuted)}>No incidents in this period.</p>
            ) : (
              <div className="space-y-3">
                {incidents.map((incident, idx) => (
                  <div key={`${incident.start_time}-${idx}`} className="rounded-lg border border-border/70 bg-muted/15 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="outline" className={cn("text-xs capitalize", statusBadgeClass(incident.type === "down" ? "down" : "up"))}>
                        {incident.type}
                      </Badge>
                      <span className={uptimeType.meta}>{incident.duration_formatted}</span>
                    </div>
                    <p className={cn("mt-2", uptimeType.tableCell)}>
                      {formatDateTime(incident.start_time)}
                      {incident.end_time ? ` → ${formatDateTime(incident.end_time)}` : " → ongoing"}
                    </p>
                    {incident.status_code != null ? (
                      <p className={cn("mt-1", uptimeType.meta)}>HTTP {incident.status_code}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
