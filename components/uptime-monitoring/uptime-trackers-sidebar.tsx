"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  formatIntervalLabel,
  getDisplayStatus,
  getMonitorDisplayName,
  getOperationalStatusLabel,
  getSidebarStatusTextClass,
  getStatusDotClass,
  relTime,
  UPTIME_SIDEBAR_LIST_HEIGHT,
  UPTIME_SIDEBAR_PAGE_SIZE,
  UPTIME_TRACKERS_LAYOUT_HEIGHT,
  type UptimeMonitor,
  type UptimeStatusFilter,
} from "@/lib/uptime-monitoring"
import { cn } from "@/lib/utils"
import { ChevronLeft, ChevronRight, ListFilter, Search } from "lucide-react"
import { uptimeType } from "./uptime-typography"

const STATUS_FILTER_OPTIONS: { id: UptimeStatusFilter; label: string }[] = [
  { id: "up", label: "Up" },
  { id: "warning", label: "Warning" },
  { id: "down", label: "Down" },
  { id: "paused", label: "Paused" },
  { id: "pending", label: "Pending" },
]

type UptimeTrackersSidebarProps = {
  monitors: UptimeMonitor[]
  selectedId: number | null
  search: string
  onSearchChange: (value: string) => void
  statusFilter: UptimeStatusFilter
  onStatusFilterChange: (filter: UptimeStatusFilter) => void
  onSelect: (id: number) => void
  incidentCounts?: Record<number, number>
}

export function UptimeTrackersSidebar({
  monitors,
  selectedId,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onSelect,
  incidentCounts = {},
}: UptimeTrackersSidebarProps) {
  const [page, setPage] = useState(1)

  const totalPages = Math.max(1, Math.ceil(monitors.length / UPTIME_SIDEBAR_PAGE_SIZE))

  useEffect(() => {
    setPage(1)
  }, [search, statusFilter, monitors.length])

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const paginatedMonitors = useMemo(() => {
    const start = (page - 1) * UPTIME_SIDEBAR_PAGE_SIZE
    return monitors.slice(start, start + UPTIME_SIDEBAR_PAGE_SIZE)
  }, [monitors, page])

  const showingFrom = monitors.length === 0 ? 0 : (page - 1) * UPTIME_SIDEBAR_PAGE_SIZE + 1
  const showingTo = Math.min(page * UPTIME_SIDEBAR_PAGE_SIZE, monitors.length)
  const filterActive = statusFilter !== "all"

  return (
    <div className={cn("flex w-full flex-col self-start rounded-xl border border-border/70 bg-card shadow-sm", UPTIME_TRACKERS_LAYOUT_HEIGHT)}>
      <div className="border-b border-border/60 px-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className={uptimeType.sectionTitle}>Monitors</h2>
          <span className={uptimeType.meta}>{monitors.length}</span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search monitors..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-9 border-border/80 bg-background pl-9 text-sm"
            />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className={cn("h-9 w-9 shrink-0", filterActive && "border-primary/50 bg-primary/10")}
                aria-label="Filter monitors by status"
              >
                <ListFilter className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuLabel>Status</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem
                checked={statusFilter === "all"}
                onCheckedChange={() => onStatusFilterChange("all")}
              >
                All
              </DropdownMenuCheckboxItem>
              {STATUS_FILTER_OPTIONS.map((opt) => (
                <DropdownMenuCheckboxItem
                  key={opt.id}
                  checked={statusFilter === opt.id}
                  onCheckedChange={() => onStatusFilterChange(opt.id)}
                >
                  {opt.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className={cn(UPTIME_SIDEBAR_LIST_HEIGHT, "shrink-0 overflow-hidden p-2")}>
        {monitors.length === 0 ? (
          <p className={cn("px-2 py-8 text-center", uptimeType.bodyMuted)}>No monitors match your search or filter.</p>
        ) : (
          <div className="space-y-1.5">
            {paginatedMonitors.map((monitor) => {
              const status = getDisplayStatus(monitor)
              const isSelected = selectedId === monitor.id
              const incidentCount = incidentCounts[monitor.id] ?? 0
              return (
                <button
                  key={monitor.id}
                  type="button"
                  onClick={() => onSelect(monitor.id)}
                  className={cn(
                    "flex h-20 w-full items-start gap-3 overflow-hidden rounded-lg border px-3 py-2.5 text-left transition-colors",
                    isSelected
                      ? "border-primary/50 bg-primary/10"
                      : "border-border/50 bg-muted/10 hover:border-border hover:bg-muted/20",
                  )}
                >
                  <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", getStatusDotClass(status))} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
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
                      </div>
                      <div className="shrink-0 text-right">
                        <p className={cn("text-sm font-semibold capitalize", getSidebarStatusTextClass(status))}>
                          {getOperationalStatusLabel(status)}
                        </p>
                        <div className="mt-1 flex flex-col items-end gap-0.5">
                          <span className={uptimeType.meta}>{relTime(monitor.lastCheckedAt)}</span>
                          <span className={uptimeType.meta}>{formatIntervalLabel(monitor.interval)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {monitors.length > 0 ? (
        <div className="border-t border-border/60 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <p className={cn("min-w-0 truncate", uptimeType.meta)}>
              Showing {showingFrom} to {showingTo} of {monitors.length} monitor{monitors.length === 1 ? "" : "s"}
            </p>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="flex h-8 min-w-8 items-center justify-center rounded-full border border-border/70 bg-muted/30 px-2 text-xs font-medium tabular-nums">
                {page}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
