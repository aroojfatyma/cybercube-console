"use client"

import { useEffect, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  formatCheckResultLabel,
  formatCheckStatusLabel,
  formatDateTime,
  formatGroupedIncidentDuration,
  formatIncidentResult,
  formatIntervalLabel,
  formatLatency,
  formatLatencyPrecise,
  getDisplayStatus,
  getMonitorDisplayName,
  getOperationalStatusLabel,
  incidentBadgeClass,
  isSslInfoMessage,
  statusBadgeClass,
  UPTIME_ANALYTICS_PERIODS,
  UPTIME_RECENT_CHECKS_PREVIEW,
  UPTIME_TABLE_SCROLL_MAX_HEIGHT,
  type UptimeAnalytics,
  type UptimeAnalyticsPeriod,
  type UptimeGroupedIncident,
  type UptimeMonitor,
} from "@/lib/uptime-monitoring"
import { cn } from "@/lib/utils"
import { Loader2, MoreVertical, Pause, Pencil, Play, Trash2 } from "lucide-react"
import { UptimeLatencyChart } from "./uptime-latency-chart"
import { UptimeLiveStatusBar } from "./uptime-live-status-bar"
import { uptimeType } from "./uptime-typography"

type UptimeMonitorDetailPanelProps = {
  monitor: UptimeMonitor
  analytics: UptimeAnalytics | null
  groupedIncidents: UptimeGroupedIncident[]
  analyticsLoading: boolean
  logsLoading: boolean
  period: UptimeAnalyticsPeriod
  onPeriodChange: (period: UptimeAnalyticsPeriod) => void
  activeAction: "edit" | "pause" | "resume" | "delete" | null
  onEdit: () => void
  onTogglePause: () => void
  onDelete: () => void
}

export function UptimeMonitorDetailPanel({
  monitor,
  analytics,
  groupedIncidents,
  analyticsLoading,
  logsLoading,
  period,
  onPeriodChange,
  activeAction,
  onEdit,
  onTogglePause,
  onDelete,
}: UptimeMonitorDetailPanelProps) {
  const [tab, setTab] = useState("checks")
  const [showAllChecks, setShowAllChecks] = useState(false)
  const displayStatus = getDisplayStatus(monitor)
  const summary = analytics?.summary
  const recentLogs = analytics?.recent_logs ?? []
  const checkRows = recentLogs
  const visibleCheckRows = showAllChecks ? checkRows : checkRows.slice(0, UPTIME_RECENT_CHECKS_PREVIEW)
  const hasMoreChecks = checkRows.length > UPTIME_RECENT_CHECKS_PREVIEW

  useEffect(() => {
    setShowAllChecks(false)
  }, [monitor.id])

  const statusColorClass =
    displayStatus === "up"
      ? "text-emerald-400"
      : displayStatus === "down"
        ? "text-rose-400"
        : displayStatus === "warning"
          ? "text-amber-400"
          : displayStatus === "paused"
            ? "text-slate-300"
            : "text-amber-400"

  return (
    <div className={cn("flex min-h-[37.5rem] flex-col rounded-xl border border-border/70 bg-card shadow-sm")}>
      <div className="border-b border-border/60 px-5 py-4">
        <h2 className="break-all text-xl font-semibold text-primary sm:text-2xl">
          {monitor.target}
        </h2>
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className={cn("min-w-0", uptimeType.bodyMuted)}>{getMonitorDisplayName(monitor)}</p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            <Select value={period} onValueChange={(v) => onPeriodChange(v as UptimeAnalyticsPeriod)}>
              <SelectTrigger className="h-9 w-[280px] border-border/80 bg-muted/20 text-sm [&_[data-slot=select-value]]:line-clamp-none">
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

            <Button
              variant="secondary"
              size="sm"
              className="h-9 border-border/80 bg-muted/20"
              disabled={Boolean(activeAction)}
              onClick={onTogglePause}
            >
              {activeAction === "pause" || activeAction === "resume" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : monitor.isPaused ? (
                <Play className="mr-2 h-4 w-4" />
              ) : (
                <Pause className="mr-2 h-4 w-4" />
              )}
              {monitor.isPaused ? "Resume" : "Pause"}
            </Button>

            <Button variant="destructive" size="sm" className="h-9" disabled={Boolean(activeAction)} onClick={onDelete}>
              {activeAction === "delete" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
              Delete
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 border-border/80 bg-muted/20"
                  disabled={Boolean(activeAction)}
                  aria-label={`More actions for ${getMonitorDisplayName(monitor)}`}
                >
                  {activeAction === "edit" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <MoreVertical className="h-4 w-4" />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[9.5rem]">
                <DropdownMenuItem disabled={Boolean(activeAction)} onClick={onEdit}>
                  <Pencil className="h-4 w-4" />
                  Edit
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        {monitor.lastError ? (
          <p className={cn("mb-4 rounded-lg border border-border/60 bg-muted/20 px-3 py-2", uptimeType.meta, isSslInfoMessage(monitor.lastError) ? "text-muted-foreground" : "text-amber-300")}>
            {monitor.lastError}
          </p>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="gap-1 border-border/70 bg-muted/10 py-4">
            <CardHeader className="pb-0">
              <CardTitle className={uptimeType.label}>Current status</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <p className={cn("text-4xl font-bold capitalize", statusColorClass)}>
                {getOperationalStatusLabel(displayStatus)}
              </p>
              <p className={cn("mt-2", uptimeType.meta)}>
                Every {formatIntervalLabel(monitor.interval)} · {monitor.type.toUpperCase()}
              </p>
            </CardContent>
          </Card>

          <Card className="gap-1 border-border/70 bg-muted/10 py-4">
            <CardHeader className="pb-0">
              <CardTitle className={uptimeType.label}>Live status</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {analyticsLoading ? (
                <div className="flex h-16 items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <UptimeLiveStatusBar
                  buckets={analytics?.heartbeat}
                  uptimePercentage={summary?.uptime_percentage}
                  recentLogs={recentLogs}
                  period={period}
                />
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
              Incidents ({groupedIncidents.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="checks" className="mt-3">
            {analyticsLoading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : checkRows.length === 0 ? (
              <p className={cn("py-10 text-center", uptimeType.bodyMuted)}>No checks logged yet.</p>
            ) : (
              <div className={cn("overflow-y-auto rounded-xl border border-border/70", UPTIME_TABLE_SCROLL_MAX_HEIGHT)}>
                <table className="w-full border-collapse">
                  <thead className="sticky top-0 z-10 bg-muted/95 backdrop-blur-sm">
                    <tr className="border-b border-border text-left">
                      <th className={cn("px-4 py-3", uptimeType.tableHead)}>Timestamp</th>
                      <th className={cn("px-4 py-3", uptimeType.tableHead)}>Status</th>
                      <th className={cn("px-4 py-3", uptimeType.tableHead)}>Latency</th>
                      <th className={cn("px-4 py-3", uptimeType.tableHead)}>Result / Error Code</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleCheckRows.map((log, idx) => (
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
                          {formatCheckResultLabel(log)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {hasMoreChecks ? (
              <div className="mt-3 flex justify-center">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground"
                  onClick={() => setShowAllChecks((prev) => !prev)}
                >
                  {showAllChecks
                    ? "Show fewer checks"
                    : `Show all checks (${checkRows.length})`}
                </Button>
              </div>
            ) : null}
          </TabsContent>

          <TabsContent value="incidents" className="mt-3">
            {logsLoading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : groupedIncidents.length === 0 ? (
              <p className={cn("py-10 text-center", uptimeType.bodyMuted)}>No incidents in this period.</p>
            ) : (
              <div className={cn("space-y-3 overflow-y-auto pr-1", UPTIME_TABLE_SCROLL_MAX_HEIGHT)}>
                {groupedIncidents.map((incident) => (
                  <div key={incident.id} className="rounded-lg border border-border/70 bg-muted/15 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="outline" className={cn("text-xs capitalize", incidentBadgeClass(incident.type))}>
                        {incident.type}
                      </Badge>
                      <span className={uptimeType.meta}>{formatGroupedIncidentDuration(incident)}</span>
                    </div>
                    <p className={cn("mt-2", uptimeType.tableCell)}>
                      {formatDateTime(incident.start_time)} → {formatDateTime(incident.end_time)}
                    </p>
                    <p className={cn("mt-1", uptimeType.meta)}>
                      {incident.checks_count} check{incident.checks_count === 1 ? "" : "s"}
                      {incident.type === "warning"
                        ? ` · avg ${formatLatency(incident.avg_latency)} · max ${formatLatency(incident.max_latency)}`
                        : null}
                    </p>
                    <p className={cn("mt-1", uptimeType.meta)}>{formatIncidentResult(incident)}</p>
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
