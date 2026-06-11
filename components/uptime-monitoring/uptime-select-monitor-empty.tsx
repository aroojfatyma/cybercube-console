"use client"

import { BarChart3, Lightbulb } from "lucide-react"
import { UPTIME_TRACKERS_LAYOUT_HEIGHT } from "@/lib/uptime-monitoring"
import { cn } from "@/lib/utils"
import { uptimeType } from "./uptime-typography"

export function UptimeSelectMonitorEmpty() {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-xl border border-border/70 bg-card px-6 text-center shadow-sm", UPTIME_TRACKERS_LAYOUT_HEIGHT)}>
      <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-border/60 bg-muted/30 text-muted-foreground">
        <BarChart3 className="h-7 w-7" />
      </div>
      <h2 className={cn("mt-6 text-xl font-semibold tracking-tight text-foreground sm:text-2xl")}>
        Select a Monitor
      </h2>
      <p className={cn("mt-3 max-w-md text-pretty", uptimeType.bodyMuted)}>
        Choose a monitor from the sidebar to view detailed analytics, response times, and incident history.
      </p>
      <div className="mt-8 flex max-w-md items-start gap-3 rounded-lg border border-primary/25 border-l-4 border-l-primary/70 bg-primary/5 px-4 py-3 text-left">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <p className={cn("text-pretty", uptimeType.bodyMuted)}>
          <span className="font-medium text-foreground">Tip:</span> Click &quot;Add Monitor&quot; to start tracking a new target
        </p>
      </div>
    </div>
  )
}
