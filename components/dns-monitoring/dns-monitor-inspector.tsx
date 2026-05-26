"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { ActivityLogView, DnsMonitor, DnsTargetView } from "@/lib/dns-monitoring"
import {
  formatDnsSuccessRate,
  formatIntervalLabel,
  formatNotificationEmailForDisplay,
  formatResolverChip,
  getMonitorDisplayName,
  hasDnsChangeNotifications,
  relTime,
  safeStringArray,
  statusBadgeClass,
} from "@/lib/dns-monitoring"
import { cn } from "@/lib/utils"
import { Loader2, Mail, Pause, Pencil, Play, Trash2 } from "lucide-react"
import { DnsActivityStream } from "./dns-activity-stream"
import { DnsTargetList } from "./dns-target-list"
import { dnsType } from "./dns-typography"

type DnsMonitorInspectorProps = {
  monitor: DnsMonitor
  state: DnsMonitor
  targets: DnsTargetView[]
  eventLogs: ActivityLogView[]
  activeAction: "edit" | "pause" | "resume" | "delete" | null
  onEdit: () => void
  onTogglePause: () => void
  onDelete: () => void
}

export function DnsMonitorInspector({
  monitor,
  state,
  targets,
  eventLogs,
  activeAction,
  onEdit,
  onTogglePause,
  onDelete,
}: DnsMonitorInspectorProps) {
  const [tab, setTab] = useState("records")
  const errorCount = targets.filter((t) => t.status === "error").length
  const notificationEmail = formatNotificationEmailForDisplay(monitor.notificationEmail)
  const emailAlertsEnabled = hasDnsChangeNotifications(monitor)
  const displayStatus = monitor.isPaused ? "paused" : state.healthStatus

  return (
    <Card className="border-border/80 shadow-sm">
      <CardHeader className="space-y-4 border-b bg-muted/10 pb-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className={dnsType.sectionTitle}>{getMonitorDisplayName(monitor)}</CardTitle>
              <Badge variant="outline" className={cn("text-xs capitalize", statusBadgeClass(displayStatus))}>
                {displayStatus}
              </Badge>
            </div>
            <CardDescription className={dnsType.mono}>{monitor.domain}</CardDescription>
            <p className={cn("flex items-center gap-1.5", dnsType.meta)}>
              <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              {emailAlertsEnabled ? (
                <span>
                  Change alerts: <span className="font-medium text-foreground">{notificationEmail}</span>
                </span>
              ) : (
                <span className="text-muted-foreground">Change alerts off — set a notification email in Edit</span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="text-sm" disabled={Boolean(activeAction)} onClick={onEdit}>
              {activeAction === "edit" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Pencil className="mr-2 h-4 w-4" />}
              Edit
            </Button>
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
            { label: "Success rate", value: formatDnsSuccessRate(monitor.successRate) },
            { label: "Total checks", value: (Number(monitor.totalChecks) || 0).toLocaleString("en-GB") },
            { label: "Check interval", value: formatIntervalLabel(monitor.intervalValue, monitor.intervalUnit) },
            { label: "Last check", value: relTime(state.lastCheckAt) },
          ].map((item) => (
            <div key={item.label} className="rounded-lg border border-border/60 bg-card px-3 py-2.5">
              <p className={dnsType.label}>{item.label}</p>
              <p className={cn("mt-1", dnsType.metricValue)}>{item.value}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline" className="text-xs font-normal">
            {monitor.resolutionMode}
          </Badge>
          <Badge variant="outline" className="text-xs font-normal">
            {safeStringArray(monitor.recordTypes).join(", ")}
          </Badge>
          {safeStringArray(monitor.resolvers).map((resolver, idx) => (
            <Badge key={idx} variant="outline" className={cn(dnsType.mono, "font-normal")}>
              {formatResolverChip(resolver)}
            </Badge>
          ))}
          {errorCount > 0 ? (
            <Badge variant="outline" className="border-rose-500/40 text-xs text-rose-400">
              {errorCount} failing
            </Badge>
          ) : null}
          {emailAlertsEnabled ? (
            <Badge variant="outline" className="text-xs font-normal">
              <Mail className="mr-1 inline h-3 w-3" />
              Email on changes
            </Badge>
          ) : (
            <Badge variant="outline" className="text-xs font-normal text-muted-foreground">
              No email alerts
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <Tabs value={tab} onValueChange={setTab}>
          <div className="border-b px-4 py-3">
            <TabsList className="h-9">
              <TabsTrigger value="records" className="text-sm">
                Record targets ({targets.length})
              </TabsTrigger>
              <TabsTrigger value="activity" className="text-sm">
                Activity ({eventLogs.length})
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="records" className="mt-0 p-4">
            <DnsTargetList targets={targets} />
          </TabsContent>
          <TabsContent value="activity" className="mt-0 border-t p-4">
            <DnsActivityStream logs={eventLogs} />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
