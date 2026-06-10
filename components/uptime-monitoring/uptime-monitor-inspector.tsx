"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  formatDateTime,
  formatIntervalLabel,
  formatLatency,
  formatUptimePercentage,
  getDisplayStatus,
  getMonitorDisplayName,
  isSslInfoMessage,
  relTime,
  statusBadgeClass,
  type UptimeAnalytics,
  type UptimeLogEntry,
  type UptimeMonitor,
} from "@/lib/uptime-monitoring"
import { cn } from "@/lib/utils"
import { Loader2, Pause, Play, Trash2 } from "lucide-react"
import { uptimeType } from "./uptime-typography"

type UptimeMonitorInspectorProps = {
  monitor: UptimeMonitor
  analytics: UptimeAnalytics | null
  logs: UptimeLogEntry[]
  analyticsLoading: boolean
  logsLoading: boolean
  activeAction: "pause" | "resume" | "delete" | null
  onTogglePause: () => void
  onDelete: () => void
}

function HeartbeatBar({ buckets }: { buckets: UptimeAnalytics["heartbeat"] }) {
  if (!buckets?.length) {
    return <p className={uptimeType.bodyMuted}>No heartbeat data for this period.</p>
  }
  return (
    <div className="flex h-10 items-end gap-0.5">
      {buckets.map((bucket, idx) => {
        const healthy = bucket.status === "Healthy"
        const critical = bucket.status === "Critical"
        const noData = bucket.status === "No Data"
        return (
          <div
            key={`${bucket.bucket}-${idx}`}
            title={`${bucket.status} · ${bucket.up_checks}/${bucket.total_checks} checks · ${formatLatency(bucket.avg_latency)}`}
            className={cn(
              "min-w-[6px] flex-1 rounded-sm transition-colors",
              healthy && "bg-emerald-500/70",
              critical && "bg-rose-500/70",
              noData && "bg-muted/60",
              !healthy && !critical && !noData && "bg-amber-500/60",
            )}
            style={{ height: `${Math.max(20, Math.min(100, (bucket.up_checks / Math.max(1, bucket.total_checks)) * 100))}%` }}
          />
        )
      })}
    </div>
  )
}

export function UptimeMonitorInspector({
  monitor,
  analytics,
  logs,
  analyticsLoading,
  logsLoading,
  activeAction,
  onTogglePause,
  onDelete,
}: UptimeMonitorInspectorProps) {
  const [tab, setTab] = useState("overview")
  const displayStatus = getDisplayStatus(monitor)
  const summary = analytics?.summary
  const recentLogs = analytics?.recent_logs ?? []
  const incidents = analytics?.incidents ?? []

  return (
    <Card className="border-border/80 shadow-sm">
      <CardHeader className="space-y-4 border-b bg-muted/10 pb-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className={uptimeType.sectionTitle}>{getMonitorDisplayName(monitor)}</CardTitle>
              <Badge variant="outline" className={cn("text-xs capitalize", statusBadgeClass(displayStatus))}>
                {displayStatus}
              </Badge>
            </div>
            <CardDescription className={uptimeType.mono}>{monitor.target}</CardDescription>
            {monitor.lastError ? (
              <p className={cn(uptimeType.meta, isSslInfoMessage(monitor.lastError) ? "text-muted-foreground" : "text-amber-400")}>
                {monitor.lastError}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" className="text-sm" disabled={Boolean(activeAction)} onClick={onTogglePause}>
              {activeAction === "pause" || activeAction === "resume" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : monitor.isPaused ? (
                <Play className="mr-2 h-4 w-4" />
              ) : (
                <Pause className="mr-2 h-4 w-4" />
              )}
              {monitor.isPaused ? "Resume" : "Pause"}
            </Button>
            <Button variant="destructive" size="sm" className="text-sm" disabled={Boolean(activeAction)} onClick={onDelete}>
              {activeAction === "delete" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
              Delete
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Uptime (24h)", value: formatUptimePercentage(summary?.uptime_percentage) },
            { label: "Avg latency", value: formatLatency(summary?.avg_latency) },
            { label: "Total checks", value: (summary?.total_checks ?? 0).toLocaleString("en-GB") },
            { label: "Last check", value: relTime(monitor.lastCheckedAt) },
          ].map((item) => (
            <div key={item.label} className="rounded-lg border border-border/60 bg-card px-3 py-2.5">
              <p className={uptimeType.label}>{item.label}</p>
              <p className={cn("mt-1", uptimeType.metricValue)}>{analyticsLoading ? "…" : item.value}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline" className="text-xs font-normal uppercase">
            {monitor.type}
          </Badge>
          <Badge variant="outline" className="text-xs font-normal">
            Every {formatIntervalLabel(monitor.interval)}
          </Badge>
          {analytics?.node_region ? (
            <Badge variant="outline" className="text-xs font-normal">
              Region {analytics.node_region}
            </Badge>
          ) : null}
          {summary?.incidents_count != null && summary.incidents_count > 0 ? (
            <Badge variant="outline" className="border-rose-500/40 text-xs text-rose-400">
              {summary.incidents_count} incident{summary.incidents_count === 1 ? "" : "s"}
            </Badge>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <Tabs value={tab} onValueChange={setTab}>
          <div className="border-b px-4 py-3">
            <TabsList className="h-9">
              <TabsTrigger value="overview" className="text-sm">
                Overview
              </TabsTrigger>
              <TabsTrigger value="checks" className="text-sm">
                Recent checks ({recentLogs.length || logs.length})
              </TabsTrigger>
              <TabsTrigger value="incidents" className="text-sm">
                Incidents ({incidents.length})
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="overview" className="mt-0 space-y-4 p-4">
            <div>
              <p className={cn("mb-2", uptimeType.label)}>24h heartbeat</p>
              {analyticsLoading ? (
                <div className="flex h-10 items-center justify-center rounded-lg border border-dashed border-border/70 bg-muted/20">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <HeartbeatBar buckets={analytics?.heartbeat} />
              )}
            </div>
          </TabsContent>

          <TabsContent value="checks" className="mt-0 p-4">
            {logsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : (recentLogs.length > 0 ? recentLogs : logs).length === 0 ? (
              <p className={cn("py-8 text-center", uptimeType.bodyMuted)}>No check history yet.</p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-border/70">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/50 text-left">
                      <th className={cn("px-4 py-2.5", uptimeType.tableHead)}>Time</th>
                      <th className={cn("px-4 py-2.5", uptimeType.tableHead)}>Status</th>
                      <th className={cn("px-4 py-2.5", uptimeType.tableHead)}>Code</th>
                      <th className={cn("px-4 py-2.5", uptimeType.tableHead)}>Latency</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(recentLogs.length > 0 ? recentLogs : logs).map((log, idx) => (
                      <tr key={`${log.timestamp}-${idx}`} className="border-b border-border/50 last:border-0">
                        <td className={cn("px-4 py-2.5", uptimeType.tableCell, uptimeType.meta)}>
                          {formatDateTime(log.timestamp)}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge
                            variant="outline"
                            className={cn("text-xs", statusBadgeClass(log.is_up ? "up" : "down"))}
                          >
                            {log.is_up ? "up" : "down"}
                          </Badge>
                        </td>
                        <td className={cn("px-4 py-2.5 tabular-nums", uptimeType.tableCell, uptimeType.meta)}>
                          {log.status_code ?? "—"}
                        </td>
                        <td className={cn("px-4 py-2.5 tabular-nums", uptimeType.tableCell, uptimeType.meta)}>
                          {formatLatency(log.latency_ms)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>

          <TabsContent value="incidents" className="mt-0 p-4">
            {analyticsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : incidents.length === 0 ? (
              <p className={cn("py-8 text-center", uptimeType.bodyMuted)}>No incidents in the last 7 days.</p>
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
      </CardContent>
    </Card>
  )
}
