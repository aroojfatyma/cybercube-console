"use client"

import React, { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  Edit,
  GitCompare,
  MoreHorizontal,
  PanelRightOpen,
  Search,
  Shield,
  Trash2,
  Users,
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

export const EXEC_CARD_CLASS = ASSET_CARD_CLASS
export type ExecutivesSwitchFilterDef = HostSwitchFilterDef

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

export function formatExecRelativeTime(dateString: string | null | undefined): string {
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

export function getExecPosition(row: AssetRow): string {
  return (
    str((row as { position?: string }).position) ||
    str((row as { role?: string }).role) ||
    str((row as { job_title?: string }).job_title)
  )
}

export function getExecCurrentlyWorking(row: AssetRow): string {
  return str((row as { currentlyWorking?: string }).currentlyWorking)
}

export function getExecPlatform(row: AssetRow): string {
  return str((row as { platform?: string }).platform)
}

export function getExecSocialList(row: AssetRow): string[] {
  const relationships = row.detail?.relationships
  if (Array.isArray(relationships)) {
    const social = relationships.find(
      (entry) => str((entry as { label?: string }).label).toLowerCase() === "social media",
    )
    const items = (social as { items?: unknown } | undefined)?.items
    if (Array.isArray(items) && items.length > 0) {
      const seen = new Set<string>()
      const result: string[] = []
      for (const item of items) {
        let label = ""
        if (typeof item === "string") {
          label = item.trim()
        } else if (item && typeof item === "object") {
          label =
            str((item as { platform?: string }).platform) ||
            str((item as { name?: string }).name) ||
            str((item as { url?: string }).url) ||
            str((item as { profile_url?: string }).profile_url)
        }
        if (!label) continue
        const key = label.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        result.push(label)
      }
      if (result.length > 0) return result
    }
  }

  const display = str((row as { socialMediaProfiles?: string }).socialMediaProfiles)
  const match = display.match(/^(\d+)\s+profile/i)
  if (match) {
    const count = Number.parseInt(match[1], 10)
    if (count > 0) return Array.from({ length: count }, (_, index) => `Profile ${index + 1}`)
  }
  return []
}

export function getExecSocialCount(row: AssetRow): number {
  const list = getExecSocialList(row)
  if (list.length > 0) return list.length
  const display = str((row as { socialMediaProfiles?: string }).socialMediaProfiles)
  const match = display.match(/^(\d+)\s+profile/i)
  if (match) return Number.parseInt(match[1], 10) || 0
  return 0
}

export function getExecSocialDisplay(row: AssetRow): string {
  const explicit = str((row as { socialMediaProfiles?: string }).socialMediaProfiles)
  if (explicit) return explicit
  const count = getExecSocialCount(row)
  if (count <= 0) return ""
  return `${count} profile${count === 1 ? "" : "s"}`
}

export function getExecFirstSeen(row: AssetRow): string {
  const explicit = str((row as { firstSeen?: string }).firstSeen)
  if (explicit) return explicit
  const timeline = row.detail?.timeline
  if (!Array.isArray(timeline)) return ""
  const discovered = timeline.find(
    (entry) => str((entry as { label?: string }).label).toLowerCase() === "discovered",
  )
  const value = str((discovered as { value?: string } | undefined)?.value)
  return value === "-" ? "" : value
}

export function getExecLastSeen(row: AssetRow): string {
  const explicit = str(row.lastSeen)
  if (explicit) return explicit
  const timeline = row.detail?.timeline
  if (!Array.isArray(timeline)) return ""
  const lastSeen = timeline.find(
    (entry) => str((entry as { label?: string }).label).toLowerCase() === "last seen",
  )
  const value = str((lastSeen as { value?: string } | undefined)?.value)
  return value === "-" ? "" : value
}

export function extractExecSocialPlatform(profile: string): string {
  const trimmed = profile.trim()
  if (!trimmed) return ""
  const lower = trimmed.toLowerCase()
  const known = ["linkedin", "twitter", "x", "facebook", "instagram", "github", "youtube", "tiktok"]
  for (const platform of known) {
    if (lower.includes(platform)) {
      if (platform === "x" && lower.includes("twitter")) return "Twitter"
      return platform.charAt(0).toUpperCase() + platform.slice(1)
    }
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const hostname = new URL(trimmed).hostname.replace(/^www\./, "")
      const segment = hostname.split(".")[0]
      if (segment) return segment.charAt(0).toUpperCase() + segment.slice(1)
    } catch {
      return ""
    }
  }
  if (!trimmed.includes(" ") && trimmed.length <= 32) return trimmed
  return ""
}

function statusBadgeClass(status: string) {
  const normalized = status.toLowerCase()
  if (normalized === "online" || normalized === "active" || normalized === "managed") {
    return "border-primary/40 bg-primary/10 text-chart-3"
  }
  if (normalized === "offline" || normalized === "inactive" || normalized === "unmanaged") {
    return "border-destructive/40 bg-destructive/10 text-destructive"
  }
  return "border-border/70 bg-muted/30 text-muted-foreground"
}

function currentlyWorkingBadgeClass(value: string) {
  const normalized = value.toLowerCase()
  if (normalized === "yes") return "border-primary/40 bg-primary/10 text-chart-3"
  if (normalized === "no") return "border-destructive/40 bg-destructive/10 text-destructive"
  return "border-border/70 bg-muted/30 text-muted-foreground"
}

function riskBadgeClass(risk: string) {
  if (risk === "High") return "border-destructive/40 bg-destructive/10 text-destructive"
  if (risk === "Medium") return "border-primary/40 bg-primary/10 text-chart-4"
  return "border-primary/40 bg-primary/10 text-primary"
}

export function ExecutivesPostureInsights({ rows }: { rows: AssetRow[] }) {
  const insights = useMemo(() => {
    let currentlyWorking = 0
    let withSocial = 0
    const positionCounts = new Map<string, number>()
    const samplePositions: string[] = []

    for (const row of rows) {
      if (getExecCurrentlyWorking(row).toLowerCase() === "yes") currentlyWorking += 1
      if (getExecSocialCount(row) > 0) withSocial += 1

      const position = getExecPosition(row)
      if (position) {
        positionCounts.set(position, (positionCounts.get(position) || 0) + 1)
      }
    }

    const topPositions = [...positionCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)

    for (const [name] of topPositions) {
      if (samplePositions.length < 4) samplePositions.push(name)
    }

    return {
      currentlyWorking,
      withSocial,
      topPositions,
      samplePositions,
    }
  }, [rows])

  if (rows.length === 0) return null

  return (
    <div className={cn(EXEC_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/60 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/30 bg-primary/10">
            <Users className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Executive posture</h3>
            <p className="text-[11px] text-muted-foreground">
              Employment status, social exposure, and roles across {rows.length} executive
              {rows.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:p-5">
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Executives</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-primary">{rows.length}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Currently working</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-3">{insights.currentlyWorking}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">With social</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-primary">{insights.withSocial}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Unique roles</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-4">{insights.topPositions.length}</p>
        </div>
      </div>
      {insights.topPositions.length > 0 && (
        <div className="border-t border-border/60 px-4 py-4 sm:px-5">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Top positions
          </p>
          <div className="flex flex-wrap gap-1.5">
            {insights.topPositions.map(([name, count]) => (
              <Badge
                key={name}
                variant="outline"
                className="h-6 max-w-[180px] truncate border-primary/35 bg-primary/10 px-2 text-[11px] text-foreground"
                title={name}
              >
                {name}
                <span className="ml-1 tabular-nums text-muted-foreground">{count}</span>
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function ExecutivesFilterBar({
  searchQuery,
  onSearchQueryChange,
  searchPlaceholder = "Search executive name, role, platform...",
  filters,
  contextFilters,
  onContextFilterChange,
  onClearContextFilters,
}: {
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  filters: ExecutivesSwitchFilterDef[]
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
              "h-9 min-w-0 flex-1 border-border/70 bg-background/80 focus-visible:ring-primary/40",
            )}
          />
          <Button
            type="button"
            variant="outline"
            aria-label="Search executives"
            className="h-9 shrink-0 border-border/70 bg-card/80 px-3 hover:bg-card"
          >
            <Search className="h-4 w-4 text-primary" />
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

export function ExecutivesTopBar({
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
              ? `${totalCount} of ${browseCount} executive${browseCount === 1 ? "" : "s"}`
              : `${browseCount} executive${browseCount === 1 ? "" : "s"}`}
          </span>
        </div>
        {focusedName && viewMode === "summary" && (
          <span className="inline-flex max-w-[min(100%,320px)] items-center gap-1.5 rounded-lg border border-primary/50 bg-primary/15 px-2.5 py-1 text-xs font-medium text-foreground">
            <span className={cn("h-2 w-2 shrink-0 rounded-full", CHIP_COLORS[2])} />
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
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "h-8 gap-1 border-border/70 bg-card text-xs text-foreground hover:bg-card/80",
            viewMode === "comparison" && "border-primary/50 bg-primary/10",
          )}
          onClick={() => onViewModeChange?.(viewMode === "comparison" ? "summary" : "comparison")}
          disabled={!canCompare && viewMode !== "comparison"}
        >
          <GitCompare className="h-3.5 w-3.5 text-primary" />
          Compare
        </Button>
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

export function ExecutivesSwitchSidebar({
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
        r.name.toLowerCase().includes(q) ||
        getExecPosition(r).toLowerCase().includes(q) ||
        getExecCurrentlyWorking(r).toLowerCase().includes(q) ||
        getExecPlatform(r).toLowerCase().includes(q) ||
        getExecSocialDisplay(r).toLowerCase().includes(q),
    )
  }, [rows, search])

  const selectedCount = selectedCompareIds?.size ?? 0

  return (
    <div className={cn(EXEC_CARD_CLASS, "flex w-full flex-col overflow-hidden")}>
      <div className="flex shrink-0 items-center justify-between px-4 py-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Executive inventory</h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {filteredRows.length} executive{filteredRows.length === 1 ? "" : "s"}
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
            placeholder="Search executives..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={cn(
              ASSET_INSET_CLASS,
              "h-10 border border-border/60 pr-9 pl-3 text-xs text-foreground placeholder:text-muted-foreground",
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
            <p className="py-8 text-center text-xs text-muted-foreground">No executives match your search.</p>
          ) : (
            filteredRows.map((row, index) => {
              const position = getExecPosition(row)
              const currentlyWorking = getExecCurrentlyWorking(row)
              const socialDisplay = getExecSocialDisplay(row)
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
                  aria-label={`Select ${row.name} for comparison`}
                  className={cn(
                    "flex w-full cursor-pointer items-start gap-2.5 px-2 py-3 text-left transition",
                    isSelected
                      ? "mb-1 rounded-xl border border-primary/50 bg-primary/10"
                      : cn("px-1", !isLast && "border-b border-border/70"),
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-transparent",
                    )}
                  >
                    {isSelected ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{row.name}</span>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                      {position ? <span className="font-medium text-primary">{position}</span> : null}
                      {currentlyWorking ? <span>{currentlyWorking}</span> : null}
                      {socialDisplay ? <span className="truncate">{socialDisplay}</span> : null}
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

      {onCompareSelected && (
        <div className="shrink-0 space-y-2 border-t border-border/70 p-3">
          {selectedCount > 0 && onClearSelection && (
            <button
              type="button"
              onClick={onClearSelection}
              className="w-full text-center text-[11px] font-medium text-muted-foreground transition hover:text-foreground"
            >
              Clear selection
            </button>
          )}
          <button
            type="button"
            disabled={selectedCount < 2}
            onClick={onCompareSelected}
            className={cn(
              "group flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition",
              selectedCount >= 2
                ? "border-primary/40 bg-primary/10 hover:border-primary/60 hover:bg-primary/15"
                : "cursor-not-allowed border-border/60 bg-muted/20 opacity-60",
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/15">
              <GitCompare className="h-3.5 w-3.5 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-foreground">
                {selectedCount >= 2
                  ? `Compare ${selectedCount} selected`
                  : "Select executives to compare"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {selectedCount >= 2 ? "View side-by-side comparison" : "Choose at least 2 executives"}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-primary/60 transition group-hover:text-primary" />
          </button>
        </div>
      )}
    </div>
  )
}

export function ExecutiveSummaryCard({
  row,
  href,
  isFocused,
}: {
  row: AssetRow
  href: string
  isFocused?: boolean
}) {
  const status = str(row.status) || "Unknown"
  const position = getExecPosition(row)
  const currentlyWorking = getExecCurrentlyWorking(row)
  const socialDisplay = getExecSocialDisplay(row)
  const platform = getExecPlatform(row)
  const lastSeen = getExecLastSeen(row)

  return (
    <Link
      href={href}
      className={cn(
        EXEC_CARD_CLASS,
        "group block overflow-hidden transition hover:border-primary/50 hover:shadow-md",
        isFocused && "border-primary/50 ring-1 ring-primary/30",
      )}
    >
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-linear-to-br from-primary/20 to-primary/5">
            <Users className="h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", statusBadgeClass(status))}>
                {status}
              </Badge>
              {position && (
                <Badge
                  variant="outline"
                  className="h-5 max-w-[180px] truncate border-primary/40 bg-primary/10 px-2 text-[10px] font-medium text-primary"
                  title={position}
                >
                  {position}
                </Badge>
              )}
              {currentlyWorking && (
                <Badge
                  variant="outline"
                  className={cn("h-5 px-2 text-[10px] font-medium", currentlyWorkingBadgeClass(currentlyWorking))}
                >
                  {currentlyWorking === "Yes" ? "Working" : currentlyWorking === "No" ? "Not working" : currentlyWorking}
                </Badge>
              )}
              {socialDisplay && (
                <Badge variant="outline" className="h-5 border-border/70 bg-muted/20 px-2 text-[10px]">
                  {socialDisplay}
                </Badge>
              )}
              {row.risk && (
                <Badge variant="outline" className={cn("h-5 gap-1 px-2 text-[10px] font-medium", riskBadgeClass(row.risk))}>
                  <Shield className="h-2.5 w-2.5" />
                  {row.risk}
                </Badge>
              )}
            </div>
            <h2 className="break-words text-lg font-bold tracking-tight text-foreground group-hover:text-primary">
              {row.name}
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {[
                platform || null,
                lastSeen ? `Seen ${formatExecRelativeTime(lastSeen)}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          {position && (
            <span className="inline-flex max-w-full items-center gap-1 rounded-lg border border-border/60 bg-muted/20 px-2 py-1 text-foreground/90">
              <Briefcase className="h-3 w-3 shrink-0" />
              <span className="truncate">{position}</span>
            </span>
          )}
          <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-primary opacity-80 transition group-hover:opacity-100">
            Inspect executive
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  )
}

export function ExecutiveHeroCard({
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
    targetType: "hosts" | "ips" | "portsServices" | "domains" | "certificates" | "webAssets" | "technologies" | "dns" | "executives" | "social",
    filterKey: string,
    value: string,
  ) => void
  router?: ReturnType<typeof useRouter>
  rowOrganizationId?: number
}) {
  const status = str(row.status) || "Unknown"
  const position = getExecPosition(row)
  const currentlyWorking = getExecCurrentlyWorking(row)
  const socialCount = getExecSocialCount(row)
  const platform = getExecPlatform(row)

  const handleCompare = () => {
    if (onViewComparison) {
      onViewComparison()
      return
    }
    router?.push("/cubesight/assets?tab=executives")
  }

  return (
    <div className={cn(EXEC_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-primary/20 bg-linear-to-r from-primary/10 via-primary/5 to-transparent px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-primary/30 bg-primary/15">
              <Users className="h-7 w-7 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", statusBadgeClass(status))}>
                  {status}
                </Badge>
                {position && (
                  <Badge
                    variant="outline"
                    className="h-5 max-w-[200px] truncate border-primary/40 bg-primary/10 px-2 text-[10px] font-medium text-primary"
                    title={position}
                  >
                    {position}
                  </Badge>
                )}
                {currentlyWorking && (
                  <Badge
                    variant="outline"
                    className={cn("h-5 px-2 text-[10px] font-medium", currentlyWorkingBadgeClass(currentlyWorking))}
                  >
                    {currentlyWorking === "Yes" ? "Currently working" : currentlyWorking === "No" ? "Not working" : currentlyWorking}
                  </Badge>
                )}
                {socialCount > 0 && (
                  <Badge variant="outline" className="h-5 border-border/70 bg-muted/20 px-2 text-[10px]">
                    {socialCount} profile{socialCount === 1 ? "" : "s"}
                  </Badge>
                )}
                {platform && (
                  <Badge variant="outline" className="h-5 border-primary/40 bg-primary/10 px-2 text-[10px] font-medium text-primary">
                    {platform}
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
              <h1 className="break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{row.name}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {[position || null, row.organization].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="h-8 border-border/70 bg-card/80 text-[11px]"
              onClick={handleCompare}
            >
              <GitCompare className="mr-1.5 h-3.5 w-3.5 text-primary" />
              Compare
            </Button>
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
                      onClick={() => router.push(`/cubesight/assets/${row.id}/edit?type=executives`)}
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
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Position</p>
            <p className="mt-1 truncate text-sm font-semibold text-primary">{position || "—"}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Currently working</p>
            <p className="mt-1 truncate text-sm font-semibold">{currentlyWorking || "—"}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Social profiles</p>
            <p className="mt-1 truncate text-sm font-semibold">{socialCount > 0 ? String(socialCount) : "—"}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Platform</p>
            <p className="mt-1 truncate text-sm font-semibold">{platform || "—"}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export function ExecutivesEmptyState({ hasFilters }: { hasFilters?: boolean }) {
  return (
    <div className={cn(EXEC_CARD_CLASS, "py-16 text-center")}>
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-2/10">
          <Users className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">
            {hasFilters ? "No executives match this view" : "No executives found"}
          </p>
          <p className="text-xs text-muted-foreground">
            {hasFilters ? "Adjust filters or search to continue." : "No executive assets available yet."}
          </p>
        </div>
      </div>
    </div>
  )
}
