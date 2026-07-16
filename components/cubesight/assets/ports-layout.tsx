"use client"

import React, { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Edit,
  GitCompare,
  KeyRound,
  MoreHorizontal,
  Network,
  PanelRightOpen,
  Search,
  Server,
  Shield,
  Tag,
  Trash2,
  Wifi,
  X,
} from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import {
  ASSET_CARD_CLASS,
  ASSET_FACT_TILE_CLASS,
  ASSET_INSET_CLASS,
} from "@/components/cubesight/assets/domains-layout"
import {
  HostFilterMultiSelect,
  type HostSwitchFilterDef,
} from "@/components/cubesight/assets/hosts-layout"
import type { useRouter } from "next/navigation"

export const PORT_CARD_CLASS = ASSET_CARD_CLASS
export type PortSwitchFilterDef = HostSwitchFilterDef

const CHIP_COLORS = [
  "bg-chart-1",
  "bg-chart-3",
  "bg-chart-2",
  "bg-chart-5",
  "bg-chart-4",
  "bg-primary",
]

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

export function formatPortRelativeTime(dateString: string | null | undefined): string {
  if (!dateString) return "—"
  try {
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return dateString
    const diffMs = Date.now() - date.getTime()
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
    if (diffDays < 1) return "today"
    if (diffDays === 1) return "1 day ago"
    if (diffDays < 30) return `${diffDays} days ago`
    const diffMonths = Math.floor(diffDays / 30)
    if (diffMonths === 1) return "1 month ago"
    if (diffMonths < 12) return `${diffMonths} months ago`
    const diffYears = Math.floor(diffMonths / 12)
    return diffYears === 1 ? "1 year ago" : `${diffYears} years ago`
  } catch {
    return dateString
  }
}

export function getPortNumber(row: AssetRow): string {
  return str((row as { port?: string }).port) || str(row.name) || "—"
}

export function getPortService(row: AssetRow): string {
  return (
    str((row as { serviceName?: string }).serviceName) ||
    str((row as { name?: string }).name) ||
    "—"
  )
}

export function getPortProtocol(row: AssetRow): string {
  return str((row as { protocol?: string }).protocol).toUpperCase() || "TCP"
}

export function getPortState(row: AssetRow): string {
  const state = str((row as { state?: string }).state).toLowerCase()
  if (!state) return "—"
  return state.charAt(0).toUpperCase() + state.slice(1)
}

export function getPortHost(row: AssetRow): string {
  return str((row as { host?: string }).host) || str((row as { asset?: string }).asset) || "—"
}

export function getPortIp(row: AssetRow): string {
  return (
    str((row as { assetIp?: string }).assetIp) ||
    str((row as { ipAddress?: string }).ipAddress) ||
    "—"
  )
}

export function getPortExposure(row: AssetRow): string {
  return str((row as { exposure?: string }).exposure) || "—"
}

export function getPortProduct(row: AssetRow): string {
  return str((row as { productName?: string }).productName) || "—"
}

export function getPortBanner(row: AssetRow): string {
  return str((row as { banner?: string }).banner) || "—"
}

export function derivePortRiskScore(row: AssetRow): number {
  let score = 78

  const risk = str(row.risk).toLowerCase()
  if (risk === "high") score -= 32
  else if (risk === "medium") score -= 16

  const state = getPortState(row).toLowerCase()
  if (state === "open") score -= 18
  else if (state === "closed") score += 8

  const exposure = getPortExposure(row).toLowerCase()
  if (exposure === "exposed") score -= 14
  else if (exposure === "restricted") score += 6

  const portNum = Number(getPortNumber(row))
  if (!Number.isNaN(portNum)) {
    if ([21, 23, 135, 139, 445, 1433, 3306, 3389, 5432, 5900].includes(portNum)) score -= 20
    else if ([22, 25, 110, 143].includes(portNum)) score -= 10
    else if ([80, 443, 8080, 8443].includes(portNum)) score -= 4
  }

  if (getPortBanner(row) !== "—") score -= 4

  const lastSeen = str(row.lastSeen)
  if (lastSeen) {
    const date = new Date(lastSeen)
    if (!Number.isNaN(date.getTime())) {
      const diffDays = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24))
      score -= Math.min(14, Math.max(0, diffDays - 7) * 0.15)
    }
  } else {
    score -= 8
  }

  return Math.max(0, Math.min(100, Math.round(score)))
}

function statusBadgeClass(status: string) {
  const normalized = status.toLowerCase()
  if (normalized.includes("active") || normalized.includes("ok") || normalized.includes("open")) {
    return "border-chart-3/40 bg-chart-3/10 text-chart-3"
  }
  if (normalized.includes("closed") || normalized.includes("offline") || normalized.includes("down")) {
    return "border-muted-foreground/40 bg-muted/30 text-muted-foreground"
  }
  if (normalized.includes("filtered") || normalized.includes("pending")) {
    return "border-chart-4/40 bg-chart-4/10 text-chart-4"
  }
  return "border-border/70 bg-muted/30 text-muted-foreground"
}

function riskBadgeClass(risk: string) {
  if (risk === "High") return "border-destructive/40 bg-destructive/10 text-destructive"
  if (risk === "Medium") return "border-chart-4/40 bg-chart-4/10 text-chart-4"
  return "border-primary/40 bg-primary/10 text-primary"
}

function stateBadgeClass(state: string) {
  const normalized = state.toLowerCase()
  if (normalized === "open") return "border-amber-500/40 bg-amber-500/10 text-amber-300"
  if (normalized === "closed") return "border-muted-foreground/40 bg-muted/30 text-muted-foreground"
  if (normalized === "filtered") return "border-chart-4/40 bg-chart-4/10 text-chart-4"
  return "border-border/70 bg-muted/30 text-muted-foreground"
}

function PortRiskMeter({ score, label }: { score: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, score))
  const tone =
    clamped >= 80
      ? "text-green-500 dark:text-green-400"
      : clamped >= 60
        ? "text-yellow-500 dark:text-yellow-400"
        : "text-red-500 dark:text-red-400"
  const barTone = clamped >= 80 ? "bg-chart-3" : clamped >= 60 ? "bg-chart-4" : "bg-destructive"

  return (
    <div className="min-w-[120px] space-y-1">
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="font-medium uppercase tracking-wide text-muted-foreground">
          {label ?? "Risk posture"}
        </span>
        <span className={cn("font-semibold tabular-nums", tone)}>{clamped}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted/50">
        <div className={cn("h-full rounded-full transition-all", barTone)} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  )
}

export function PortsServiceInsights({ rows }: { rows: AssetRow[] }) {
  const insights = useMemo(() => {
    let openCount = 0
    let closedCount = 0
    let tcpCount = 0
    let udpCount = 0
    let exposedCount = 0
    const services = new Map<string, number>()
    const ports = new Map<string, number>()

    for (const row of rows) {
      const state = getPortState(row).toLowerCase()
      if (state === "open") openCount += 1
      else if (state === "closed") closedCount += 1

      const protocol = getPortProtocol(row)
      if (protocol === "UDP") udpCount += 1
      else tcpCount += 1

      if (getPortExposure(row).toLowerCase() === "exposed") exposedCount += 1

      const service = getPortService(row)
      if (service !== "—") services.set(service, (services.get(service) || 0) + 1)

      const port = getPortNumber(row)
      if (port !== "—") ports.set(port, (ports.get(port) || 0) + 1)
    }

    const topServices = [...services.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
    const topPorts = [...ports.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)

    return { openCount, closedCount, tcpCount, udpCount, exposedCount, topServices, topPorts }
  }, [rows])

  if (rows.length === 0) return null

  return (
    <div className={cn(PORT_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/60 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-chart-5/30 bg-chart-5/10">
            <KeyRound className="h-4 w-4 text-chart-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Service surface</h3>
            <p className="text-[11px] text-muted-foreground">
              Open ports, protocols, and services across {rows.length} entr
              {rows.length === 1 ? "y" : "ies"}
            </p>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:p-5">
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Open</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-amber-300">{insights.openCount}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Exposed</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-destructive">{insights.exposedCount}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">TCP</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-5">{insights.tcpCount}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">UDP</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-1">{insights.udpCount}</p>
        </div>
      </div>
      {(insights.topServices.length > 0 || insights.topPorts.length > 0) && (
        <div className="grid grid-cols-1 gap-3 border-t border-border/60 px-4 py-4 sm:grid-cols-2 sm:px-5">
          {insights.topServices.length > 0 && (
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Top services
              </p>
              <div className="flex flex-wrap gap-1.5">
                {insights.topServices.map(([service, count]) => (
                  <Badge
                    key={service}
                    variant="outline"
                    className="h-6 max-w-[180px] truncate border-chart-5/35 bg-chart-5/10 px-2 text-[11px] text-foreground"
                  >
                    {service}
                    <span className="ml-1 tabular-nums text-muted-foreground">{count}</span>
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {insights.topPorts.length > 0 && (
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Hot ports
              </p>
              <div className="flex flex-wrap gap-1.5">
                {insights.topPorts.map(([port, count]) => (
                  <Badge
                    key={port}
                    variant="outline"
                    className="h-6 border-border/70 bg-muted/20 px-2 font-mono text-[11px] text-foreground"
                  >
                    :{port}
                    <span className="ml-1 tabular-nums text-muted-foreground">{count}</span>
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function PortsFilterBar({
  searchQuery,
  onSearchQueryChange,
  searchPlaceholder = "Search service, port, protocol...",
  filters,
  contextFilters,
  onContextFilterChange,
  onClearContextFilters,
}: {
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  filters: PortSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
}) {
  const hasActiveFilters = useMemo(
    () => Object.values(contextFilters ?? {}).some((values) => values.length > 0),
    [contextFilters],
  )

  if (!onSearchQueryChange && (filters.length === 0 || !onContextFilterChange)) return null

  return (
    <div className="space-y-2.5">
      {onSearchQueryChange && (
        <div className="flex w-full items-center gap-2">
          <Input
            placeholder={searchPlaceholder}
            value={searchQuery ?? ""}
            onChange={(event) => onSearchQueryChange(event.target.value)}
            className={cn(
              ASSET_INSET_CLASS,
              "h-9 min-w-0 flex-1 border-border/70 bg-background/80 focus-visible:ring-chart-5/40",
            )}
          />
          <Button
            type="button"
            variant="outline"
            aria-label="Search open ports"
            className="h-9 shrink-0 border-border/70 bg-card/80 px-3 hover:bg-card"
          >
            <Search className="h-4 w-4 text-chart-5" />
          </Button>
        </div>
      )}

      {filters.length > 0 && onContextFilterChange && (
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [-webkit-overflow-scrolling:touch]">
          {filters.map((filter) => (
            <HostFilterMultiSelect
              key={filter.key}
              label={filter.label}
              options={filter.options}
              selectedValues={contextFilters?.[filter.key] ?? []}
              onChange={(values) => onContextFilterChange(filter.key, values)}
            />
          ))}
          {hasActiveFilters && onClearContextFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 shrink-0 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={onClearContextFilters}
            >
              Clear
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

export function PortsTopBar({
  browseCount,
  totalCount,
  focusedName,
  viewMode = "summary",
  onViewModeChange,
  sidebarOpen = true,
  onOpenSidebar,
  compareEligibleCount,
}: {
  browseCount: number
  totalCount?: number
  focusedName?: string | null
  viewMode?: "summary" | "comparison"
  onViewModeChange?: (mode: "summary" | "comparison") => void
  sidebarOpen?: boolean
  onOpenSidebar?: () => void
  compareEligibleCount?: number
}) {
  const showingFiltered = totalCount != null && totalCount !== browseCount
  const canCompare = (compareEligibleCount ?? browseCount) >= 2

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-0.5">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
        <div className="flex shrink-0 items-center gap-1">
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-sm text-foreground/90">
            {showingFiltered
              ? `${totalCount} of ${browseCount} port${browseCount === 1 ? "" : "s"}`
              : `${browseCount} open port${browseCount === 1 ? "" : "s"}`}
          </span>
        </div>
        {focusedName && viewMode === "summary" && (
          <span className="inline-flex max-w-[min(100%,320px)] items-center gap-1.5 rounded-lg border border-chart-5/50 bg-chart-5/15 px-2.5 py-1 font-mono text-xs font-medium text-foreground">
            <span className={cn("h-2 w-2 shrink-0 rounded-full", CHIP_COLORS[3])} />
            <span className="truncate">{focusedName}</span>
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {!sidebarOpen && browseCount > 0 && onOpenSidebar && (
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/70 bg-card text-xs text-foreground hover:bg-card/80"
            onClick={onOpenSidebar}
          >
            <PanelRightOpen className="h-3.5 w-3.5" />
            Inventory
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1 border-border/70 bg-card text-xs text-foreground hover:bg-card/80"
            >
              {viewMode === "comparison" ? "Comparison" : "Overview"}
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => onViewModeChange?.("summary")}
              className={viewMode === "summary" ? "bg-muted/50" : undefined}
            >
              Overview
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onViewModeChange?.("comparison")}
              disabled={!canCompare}
              className={viewMode === "comparison" ? "bg-muted/50" : undefined}
            >
              Comparison
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

export function PortsSwitchSidebar({
  rows,
  onClose,
  onCompareSelected,
  selectedCompareIds,
  onToggleCompare,
  onClearSelection,
}: {
  rows: AssetRow[]
  onClose?: () => void
  onCompareSelected?: () => void
  selectedCompareIds?: Set<string>
  onToggleCompare?: (id: string) => void
  onClearSelection?: () => void
}) {
  const [search, setSearch] = useState("")

  const filteredRows = useMemo(() => {
    if (!search.trim()) return rows
    const q = search.toLowerCase()
    return rows.filter(
      (r) =>
        getPortNumber(r).toLowerCase().includes(q) ||
        getPortService(r).toLowerCase().includes(q) ||
        getPortHost(r).toLowerCase().includes(q) ||
        getPortIp(r).toLowerCase().includes(q) ||
        getPortProtocol(r).toLowerCase().includes(q),
    )
  }, [rows, search])

  const selectedCount = selectedCompareIds?.size ?? 0

  return (
    <div className={cn(PORT_CARD_CLASS, "flex w-full flex-col overflow-hidden")}>
      <div className="flex shrink-0 items-center justify-between px-4 py-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Port inventory</h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {filteredRows.length} port{filteredRows.length === 1 ? "" : "s"}
            {search.trim() && filteredRows.length !== rows.length ? ` · ${rows.length} total` : ""}
            {selectedCount > 0 ? ` · ${selectedCount} selected` : ""}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-muted-foreground transition hover:text-foreground"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="shrink-0 px-4 pb-3">
        <div className="relative">
          <Input
            placeholder="Search ports..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={cn(
              ASSET_INSET_CLASS,
              "h-10 border border-border/60 pr-9 pl-3 font-mono text-xs text-foreground placeholder:font-sans placeholder:text-muted-foreground",
            )}
          />
          <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>

      <div
        className="overflow-y-auto overscroll-y-contain px-3 pb-1 [-webkit-overflow-scrolling:touch]"
        style={{ maxHeight: "360px" }}
      >
        <div className="flex flex-col">
          {filteredRows.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">No ports match your search.</p>
          ) : (
            filteredRows.map((row, index) => {
              const port = getPortNumber(row)
              const service = getPortService(row)
              const protocol = getPortProtocol(row)
              const state = getPortState(row)
              const host = getPortHost(row)
              const isLast = index === filteredRows.length - 1
              const isSelected = selectedCompareIds?.has(row.id) ?? false

              return (
                <div
                  key={row.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onToggleCompare?.(row.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault()
                      onToggleCompare?.(row.id)
                    }
                  }}
                  aria-pressed={isSelected}
                  aria-label={`Select port ${port} for comparison`}
                  className={cn(
                    "flex w-full cursor-pointer items-start gap-2.5 px-2 py-3 text-left transition",
                    isSelected
                      ? "mb-1 rounded-xl border border-chart-5/50 bg-chart-5/10"
                      : cn("px-1", !isLast && "border-b border-border/70"),
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                      isSelected
                        ? "border-chart-5 bg-chart-5 text-primary-foreground"
                        : "border-input bg-transparent",
                    )}
                  >
                    {isSelected ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-sm font-semibold text-foreground">
                      :{port}
                      <span className="ml-1.5 font-sans text-[11px] font-medium text-muted-foreground">
                        {protocol}
                      </span>
                    </span>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                      {service !== "—" ? <span className="truncate">{service}</span> : null}
                      {host !== "—" ? <span className="truncate font-mono">{host}</span> : null}
                      {state !== "—" ? <span>{state}</span> : null}
                    </div>
                  </div>
                  {row.risk && (
                    <Badge
                      variant="outline"
                      className={cn("mt-0.5 h-5 shrink-0 px-2 text-[10px] font-medium", riskBadgeClass(row.risk))}
                    >
                      {row.risk}
                    </Badge>
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>

      {selectedCount > 0 && (
        <div className="shrink-0 border-t border-border/70 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">{selectedCount} selected</span>
            {onClearSelection && (
              <button
                type="button"
                onClick={onClearSelection}
                className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
              >
                Clear
              </button>
            )}
          </div>
          <button
            type="button"
            disabled={selectedCount < 2}
            onClick={onCompareSelected}
            className={cn(
              "group flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition",
              selectedCount >= 2
                ? "border-chart-5/40 bg-chart-5/10 hover:border-chart-5/60 hover:bg-chart-5/15"
                : "cursor-not-allowed border-border/60 bg-muted/20 opacity-60",
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-chart-5/30 bg-chart-5/15">
              <GitCompare className="h-3.5 w-3.5 text-chart-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-foreground">Compare ports</p>
              <p className="text-[11px] text-muted-foreground">
                {selectedCount >= 2 ? "View side-by-side comparison" : "Choose at least 2 ports"}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-chart-5/60 transition group-hover:text-chart-5" />
          </button>
        </div>
      )}
    </div>
  )
}

export function PortSummaryCard({
  row,
  href,
  isFocused,
}: {
  row: AssetRow
  href: string
  isFocused?: boolean
}) {
  const port = getPortNumber(row)
  const service = getPortService(row)
  const protocol = getPortProtocol(row)
  const state = getPortState(row)
  const host = getPortHost(row)
  const ip = getPortIp(row)
  const exposure = getPortExposure(row)
  const product = getPortProduct(row)
  const lastSeen = str(row.lastSeen)
  const tagName = str(row.tagName) || str(row.tag)
  const riskScore = derivePortRiskScore(row)

  return (
    <Link
      href={href}
      className={cn(
        PORT_CARD_CLASS,
        "group block overflow-hidden transition hover:border-chart-5/50 hover:shadow-md",
        isFocused && "border-chart-5/50 ring-1 ring-chart-5/30",
      )}
    >
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-stretch sm:gap-4">
        <div className="flex shrink-0 flex-col items-center justify-center rounded-2xl border border-chart-5/30 bg-linear-to-br from-chart-5/20 to-chart-5/5 px-5 py-4 sm:min-w-[112px]">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Port
          </span>
          <span className="mt-1 font-mono text-3xl font-bold tabular-nums tracking-tight text-chart-5">
            {port}
          </span>
          <Badge
            variant="outline"
            className="mt-2 h-5 border-chart-5/40 bg-chart-5/10 px-2 font-mono text-[10px] text-chart-5"
          >
            {protocol}
          </Badge>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {state !== "—" && (
              <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", stateBadgeClass(state))}>
                {state}
              </Badge>
            )}
            {exposure !== "—" && (
              <Badge
                variant="outline"
                className={cn(
                  "h-5 px-2 text-[10px] font-medium",
                  exposure.toLowerCase() === "exposed"
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                    : "border-chart-3/40 bg-chart-3/10 text-chart-3",
                )}
              >
                <Wifi className="mr-1 h-2.5 w-2.5" />
                {exposure}
              </Badge>
            )}
            {tagName && (
              <Badge
                variant="outline"
                className="h-5 gap-1 border-chart-5/40 bg-chart-5/10 px-2 text-[10px] font-medium text-chart-5"
              >
                <Tag className="h-2.5 w-2.5" />
                {tagName}
              </Badge>
            )}
            {row.risk && (
              <Badge variant="outline" className={cn("h-5 gap-1 px-2 text-[10px] font-medium", riskBadgeClass(row.risk))}>
                <Shield className="h-2.5 w-2.5" />
                {row.risk}
              </Badge>
            )}
          </div>

          <div>
            <h2 className="truncate text-lg font-bold tracking-tight text-foreground group-hover:text-chart-5">
              {service !== "—" ? service : `Port ${port}`}
            </h2>
            {lastSeen && (
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Last seen {formatPortRelativeTime(lastSeen)}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {host !== "—" && (
              <span className="inline-flex max-w-[200px] items-center gap-1 truncate rounded-lg border border-border/60 bg-muted/20 px-2 py-1">
                <Server className="h-3 w-3 shrink-0 text-chart-5" />
                <span className="truncate font-mono text-foreground/90">{host}</span>
              </span>
            )}
            {ip !== "—" && (
              <span className="inline-flex max-w-[160px] items-center gap-1 truncate rounded-lg border border-border/60 bg-muted/20 px-2 py-1">
                <Network className="h-3 w-3 shrink-0 text-chart-2" />
                <span className="truncate font-mono text-foreground/90">{ip}</span>
              </span>
            )}
            {product !== "—" && (
              <span className="truncate text-[11px] text-muted-foreground">{product}</span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-col justify-between gap-3 border-border/60 sm:w-[160px] sm:border-l sm:pl-4">
          <PortRiskMeter score={riskScore} />
          <span className="inline-flex items-center gap-1 text-xs font-medium text-chart-5 opacity-80 transition group-hover:opacity-100">
            Inspect service
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  )
}

export function PortHeroCard({
  row,
  canEdit,
  canDelete,
  canRequestRemoval,
  onDeleteClick,
  onRequestRemovalClick,
  onViewComparison,
  router,
  rowOrganizationId,
}: {
  row: AssetRow
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  onViewComparison?: () => void
  onQuickFilterNavigate?: (
    targetType: "hosts" | "ips" | "portsServices" | "domains",
    filterKey: string,
    value: string,
  ) => void
  router?: ReturnType<typeof useRouter>
  rowOrganizationId?: number
}) {
  const port = getPortNumber(row)
  const service = getPortService(row)
  const protocol = getPortProtocol(row)
  const state = getPortState(row)
  const host = getPortHost(row)
  const ip = getPortIp(row)
  const exposure = getPortExposure(row)
  const product = getPortProduct(row)
  const banner = getPortBanner(row)
  const riskScore = derivePortRiskScore(row)
  const tagName = str(row.tagName) || str(row.tag)
  const firstSeen = str(row.firstSeen)
  const lastSeen = str(row.lastSeen)
  const status = str(row.status) || "Unknown"

  return (
    <div className={cn(PORT_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-chart-5/20 bg-linear-to-r from-chart-5/10 via-chart-5/5 to-transparent px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border border-chart-5/30 bg-chart-5/15">
              <span className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
                Port
              </span>
              <span className="font-mono text-2xl font-bold tabular-nums text-chart-5">{port}</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", statusBadgeClass(status))}>
                  {status}
                </Badge>
                {state !== "—" && (
                  <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", stateBadgeClass(state))}>
                    {state}
                  </Badge>
                )}
                <Badge
                  variant="outline"
                  className="h-5 border-chart-5/40 bg-chart-5/10 px-2 font-mono text-[10px] text-chart-5"
                >
                  {protocol}
                </Badge>
                {exposure !== "—" && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "h-5 px-2 text-[10px] font-medium",
                      exposure.toLowerCase() === "exposed"
                        ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                        : "border-chart-3/40 bg-chart-3/10 text-chart-3",
                    )}
                  >
                    <Wifi className="mr-1 h-2.5 w-2.5" />
                    {exposure}
                  </Badge>
                )}
                {tagName && (
                  <Badge
                    variant="outline"
                    className="h-5 gap-1 border-chart-5/40 bg-chart-5/10 px-2 text-[10px] font-medium text-chart-5"
                  >
                    <Tag className="h-2.5 w-2.5" />
                    {tagName}
                  </Badge>
                )}
                {row.risk && (
                  <Badge
                    variant="outline"
                    className={cn("h-5 gap-1 px-2 text-[10px] font-medium", riskBadgeClass(row.risk))}
                  >
                    <Shield className="h-2.5 w-2.5" />
                    {row.risk} Risk
                  </Badge>
                )}
              </div>
              <h1 className="break-all text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {service !== "—" ? service : `Port ${port}`}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">{row.organization}</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {onViewComparison && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 border-border/70 bg-card/80 text-[11px]"
                  onClick={onViewComparison}
                >
                  Compare
                </Button>
              )}
              {(canEdit || canDelete || canRequestRemoval) && router && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {canEdit && (
                      <DropdownMenuItem
                        onClick={() => router.push(`/cubesight/assets/${row.id}/edit?type=portsServices`)}
                      >
                        <Edit className="mr-2 h-4 w-4" />
                        Edit
                      </DropdownMenuItem>
                    )}
                    {canRequestRemoval && onRequestRemovalClick && (
                      <DropdownMenuItem onClick={() => onRequestRemovalClick(row.id, row.name, rowOrganizationId)}>
                        Request removal
                      </DropdownMenuItem>
                    )}
                    {canDelete && onDeleteClick && (
                      <DropdownMenuItem
                        onClick={() => onDeleteClick(row.id, row.name)}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
            <PortRiskMeter score={riskScore} />
          </div>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Hostname</p>
            <p className="mt-1 truncate font-mono text-sm font-semibold">{host}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">IP</p>
            <p className="mt-1 truncate font-mono text-sm font-semibold">{ip}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Product</p>
            <p className="mt-1 truncate text-sm font-semibold">{product}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Seen</p>
            <p className="mt-1 text-sm font-semibold">
              {lastSeen ? formatPortRelativeTime(lastSeen) : firstSeen ? formatPortRelativeTime(firstSeen) : "—"}
            </p>
          </div>
        </div>
        {banner !== "—" && (
          <div className="rounded-xl border border-border/60 bg-muted/15 px-3 py-2.5">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Banner</p>
            <p className="break-all font-mono text-[11px] leading-relaxed text-foreground/85">{banner}</p>
          </div>
        )}
      </div>
    </div>
  )
}

export function PortsEmptyState({ hasFilters }: { hasFilters?: boolean }) {
  return (
    <div className={cn(PORT_CARD_CLASS, "py-16 text-center")}>
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-5/10">
          <KeyRound className="h-5 w-5 text-chart-5" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">
            {hasFilters ? "No ports match this view" : "No open ports found"}
          </p>
          <p className="text-xs text-muted-foreground">
            {hasFilters ? "Adjust filters or search to continue." : "No open port assets available yet."}
          </p>
        </div>
      </div>
    </div>
  )
}
