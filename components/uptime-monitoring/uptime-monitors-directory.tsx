"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  formatIntervalLabel,
  getDisplayStatus,
  getMonitorDisplayName,
  relTime,
  statusBadgeClass,
  type UptimeMonitor,
  type UptimeStatusFilter,
} from "@/lib/uptime-monitoring"
import { cn } from "@/lib/utils"
import { Search } from "lucide-react"
import { uptimeType } from "./uptime-typography"

const STATUS_FILTERS: { id: UptimeStatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "up", label: "Up" },
  { id: "down", label: "Down" },
  { id: "paused", label: "Paused" },
  { id: "pending", label: "Pending" },
]

type UptimeMonitorsDirectoryProps = {
  monitors: UptimeMonitor[]
  selectedId: number | null
  search: string
  onSearchChange: (value: string) => void
  statusFilter: UptimeStatusFilter
  onStatusFilterChange: (filter: UptimeStatusFilter) => void
  onSelect: (id: number) => void
}

export function UptimeMonitorsDirectory({
  monitors,
  selectedId,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onSelect,
}: UptimeMonitorsDirectoryProps) {
  return (
    <Card className="border-border/80 shadow-sm">
      <CardHeader className="flex flex-col gap-4 border-b border-border/60 bg-muted/10 pb-4">
        <div className="flex w-full items-center gap-4">
          <CardTitle className={cn(uptimeType.sectionTitle, "shrink-0 whitespace-nowrap")}>Monitor directory</CardTitle>
          <div className="relative ml-auto w-full max-w-xs shrink-0 sm:max-w-sm sm:w-72 md:w-80 lg:w-96">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search monitors"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-10 w-full border-border/80 bg-background pl-9 text-sm shadow-sm"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-5">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {STATUS_FILTERS.map((opt) => (
            <Button
              key={opt.id}
              type="button"
              size="sm"
              variant={statusFilter === opt.id ? "default" : "outline"}
              className={cn("h-8 rounded-full px-3 text-xs font-medium shadow-none", statusFilter === opt.id && "shadow-sm")}
              onClick={() => onStatusFilterChange(opt.id)}
            >
              {opt.label}
            </Button>
          ))}
        </div>

        <div className="overflow-hidden rounded-xl border border-border/70">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left">
                  <th className={cn("px-4 py-3", uptimeType.tableHead)}>Monitor</th>
                  <th className={cn("px-4 py-3", uptimeType.tableHead)}>Status</th>
                  <th className={cn("px-4 py-3", uptimeType.tableHead)}>Type</th>
                  <th className={cn("px-4 py-3", uptimeType.tableHead)}>Interval</th>
                  <th className={cn("px-4 py-3", uptimeType.tableHead)}>Last check</th>
                </tr>
              </thead>
              <tbody>
                {monitors.map((m) => {
                  const isSelected = selectedId === m.id
                  const displayStatus = getDisplayStatus(m)
                  return (
                    <tr
                      key={m.id}
                      onClick={() => onSelect(m.id)}
                      className={cn(
                        "cursor-pointer border-b border-border/50 transition-colors last:border-0 hover:bg-muted/30",
                        isSelected && "bg-primary/[0.06] hover:bg-primary/[0.08]",
                      )}
                    >
                      <td className="px-4 py-3">
                        <p className={cn("font-medium", uptimeType.tableCell)}>{getMonitorDisplayName(m)}</p>
                        <p className={cn(uptimeType.tableCell, uptimeType.mono)}>{m.target}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={cn("text-xs capitalize", statusBadgeClass(displayStatus))}>
                          {displayStatus}
                        </Badge>
                      </td>
                      <td className={cn("px-4 py-3 uppercase", uptimeType.tableCell, uptimeType.meta)}>{m.type}</td>
                      <td className={cn("px-4 py-3 whitespace-nowrap", uptimeType.tableCell, uptimeType.meta)}>
                        {formatIntervalLabel(m.interval)}
                      </td>
                      <td className={cn("px-4 py-3 whitespace-nowrap", uptimeType.tableCell, uptimeType.meta)}>
                        {relTime(m.lastCheckedAt)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
        {monitors.length === 0 ? (
          <p className={cn("py-10 text-center", uptimeType.bodyMuted)}>No monitors match your search or status filter.</p>
        ) : null}
      </CardContent>
    </Card>
  )
}
