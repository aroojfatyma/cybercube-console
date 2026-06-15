"use client"

import { TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import {
  findHeartbeatStatusCode,
  formatHeartbeatLatency,
  formatHeartbeatTooltipTime,
  formatUptimePercentage,
  getHeartbeatBucketLimit,
  getHeartbeatPeriodSummaryLabel,
  getHeartbeatBarClass,
  normalizeHeartbeatBuckets,
  type UptimeAnalytics,
  type UptimeAnalyticsPeriod,
  type UptimeRecentLog,
} from "@/lib/uptime-monitoring"
import { cn } from "@/lib/utils"
import * as TooltipPrimitive from "@radix-ui/react-tooltip"
import { uptimeType } from "./uptime-typography"

type UptimeLiveStatusBarProps = {
  buckets: UptimeAnalytics["heartbeat"]
  uptimePercentage?: number
  recentLogs?: UptimeRecentLog[]
  period: UptimeAnalyticsPeriod
}

function HeartbeatTooltipRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  )
}

export function UptimeLiveStatusBar({ buckets, uptimePercentage, recentLogs = [], period }: UptimeLiveStatusBarProps) {
  const bucketLimit = getHeartbeatBucketLimit(period)
  const displayBuckets = normalizeHeartbeatBuckets(buckets, period)

  if (!displayBuckets.length) {
    return (
      <div className="space-y-2">
        <div className="flex h-10 items-center gap-0.5">
          {Array.from({ length: bucketLimit }).map((_, idx) => (
            <div key={idx} className="h-9 min-w-[4px] flex-1 rounded-full bg-muted/50" />
          ))}
        </div>
        <p className={uptimeType.meta}>No heartbeat data yet</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <TooltipProvider delayDuration={0}>
        <div className="flex h-10 items-center gap-0.5">
          {displayBuckets.map((bucket, idx) => {
            const statusCode = findHeartbeatStatusCode(bucket, recentLogs)
            const checksLabel =
              bucket.total_checks > 0 ? `${bucket.up_checks} / ${bucket.total_checks}` : "—"

            return (
              <TooltipPrimitive.Root key={`${bucket.bucket}-${idx}`}>
                <TooltipTrigger asChild>
                  <div
                    className={cn(
                      "h-9 min-w-[4px] flex-1 cursor-default rounded-full transition-opacity hover:opacity-90",
                      getHeartbeatBarClass(bucket.status),
                    )}
                  />
                </TooltipTrigger>
                <TooltipContent
                  side="top"
                  sideOffset={8}
                  className="min-w-[220px] border border-border/60 bg-popover px-3 py-2.5 text-popover-foreground shadow-lg"
                >
                  <div className="space-y-1.5">
                    <HeartbeatTooltipRow label="Time" value={formatHeartbeatTooltipTime(bucket.timestamp)} />
                    <HeartbeatTooltipRow label="Status" value={bucket.status || "—"} />
                    <HeartbeatTooltipRow label="Checks Up" value={checksLabel} />
                    <HeartbeatTooltipRow label="Latency" value={formatHeartbeatLatency(bucket.avg_latency)} />
                    <HeartbeatTooltipRow
                      label="HTTP Code"
                      value={statusCode != null ? String(statusCode) : "—"}
                    />
                  </div>
                </TooltipContent>
              </TooltipPrimitive.Root>
            )
          })}
        </div>
      </TooltipProvider>
      <p className={uptimeType.meta}>
        Aggregated over {getHeartbeatPeriodSummaryLabel(period)} · {formatUptimePercentage(uptimePercentage)} uptime
      </p>
    </div>
  )
}
