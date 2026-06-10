"use client"

import { Input } from "@/components/ui/input"
import {
  formatIntervalLabel,
  getDisplayStatus,
  getMonitorDisplayName,
  getStatusDotClass,
  relTime,
  type UptimeMonitor,
} from "@/lib/uptime-monitoring"
import { cn } from "@/lib/utils"
import { Search } from "lucide-react"
import { uptimeType } from "./uptime-typography"

type UptimeTrackersSidebarProps = {
  monitors: UptimeMonitor[]
  selectedId: number | null
  search: string
  onSearchChange: (value: string) => void
  onSelect: (id: number) => void
  incidentCounts?: Record<number, number>
}

export function UptimeTrackersSidebar({
  monitors,
  selectedId,
  search,
  onSearchChange,
  onSelect,
  incidentCounts = {},
}: UptimeTrackersSidebarProps) {
  return (
    <div className="flex h-full min-h-[520px] flex-col rounded-xl border border-border/70 bg-card shadow-sm">
      <div className="border-b border-border/60 px-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className={uptimeType.sectionTitle}>Active Trackers</h2>
          <span className={uptimeType.meta}>{monitors.length}</span>
        </div>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search trackers"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="h-9 border-border/80 bg-background pl-9 text-sm"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {monitors.length === 0 ? (
          <p className={cn("px-2 py-8 text-center", uptimeType.bodyMuted)}>No trackers match your search.</p>
        ) : (
          <div className="space-y-1">
            {monitors.map((monitor) => {
              const status = getDisplayStatus(monitor)
              const isSelected = selectedId === monitor.id
              const incidentCount = incidentCounts[monitor.id] ?? 0
              return (
                <button
                  key={monitor.id}
                  type="button"
                  onClick={() => onSelect(monitor.id)}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-lg border px-3 py-3 text-left transition-colors",
                    isSelected
                      ? "border-primary/40 bg-primary/10"
                      : "border-transparent bg-transparent hover:border-border/60 hover:bg-muted/30",
                  )}
                >
                  <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", getStatusDotClass(status))} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className={cn("truncate font-medium", uptimeType.tableCell)}>
                        {getMonitorDisplayName(monitor)}
                      </p>
                      {incidentCount > 0 ? (
                        <span
                          className="shrink-0 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-amber-400"
                          title={`${incidentCount} incident${incidentCount === 1 ? "" : "s"} in the last 24 hours`}
                        >
                          {incidentCount}
                        </span>
                      ) : null}
                    </div>
                    <p className={cn("truncate", uptimeType.mono)}>{monitor.target}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className={uptimeType.meta}>{relTime(monitor.lastCheckedAt)}</span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {formatIntervalLabel(monitor.interval)}
                      </span>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
