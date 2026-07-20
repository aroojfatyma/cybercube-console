"use client"

import React, { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Edit,
  GitCompare,
  MoreHorizontal,
  PanelRightOpen,
  Search,
  Shield,
  Trash2,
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

export const BINS_CARD_CLASS = ASSET_CARD_CLASS
export type BinSwitchFilterDef = HostSwitchFilterDef

const CHIP_COLORS = [
  "bg-destructive",
  "bg-chart-3",
  "bg-chart-2",
  "bg-chart-5",
  "bg-chart-4",
  "bg-primary",
]

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

export function formatBinRelativeTime(dateString: string | null | undefined): string {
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

export function getBinBrand(row: AssetRow): string {
  return str((row as { brand?: string }).brand)
}

export function getBinCardType(row: AssetRow): string {
  return str((row as { cardType?: string }).cardType)
}

export function getBinLevel(row: AssetRow): string {
  return str((row as { level?: string }).level)
}

export function getBinCountry(row: AssetRow): string {
  return str((row as { country?: string }).country)
}

export function getBinIssuer(row: AssetRow): string {
  return (
    str((row as { issuerBank?: string }).issuerBank) ||
    str((row as { issuer?: string }).issuer)
  )
}

export function getBinRegion(row: AssetRow): string {
  return str((row as { region?: string }).region)
}

export function getBinExposure(row: AssetRow): string {
  return str((row as { exposure?: string }).exposure)
}

function getBinNumber(row: AssetRow): string {
  return (
    str((row as { binNumber?: string }).binNumber) ||
    str(row.name)
  )
}

function getBinRiskIndicators(row: AssetRow): string[] {
  const raw = row.detail?.riskIndicators
  if (!Array.isArray(raw)) return []
  return raw
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter(Boolean)
}

function getBinFirstSeen(row: AssetRow): string {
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

function getBinLastSeen(row: AssetRow): string {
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

function statusBadgeClass(status: string) {
  const normalized = status.toLowerCase()
  if (normalized === "online" || normalized === "active") {
    return "border-chart-3/40 bg-chart-3/10 text-chart-3"
  }
  if (normalized === "offline" || normalized === "inactive") {
    return "border-destructive/40 bg-destructive/10 text-destructive"
  }
  return "border-border/70 bg-muted/30 text-muted-foreground"
}

function riskBadgeClass(risk: string) {
  if (risk === "High") return "border-destructive/40 bg-destructive/10 text-destructive"
  if (risk === "Medium") return "border-chart-4/40 bg-chart-4/10 text-chart-4"
  return "border-primary/40 bg-primary/10 text-primary"
}

function exposureBadgeClass(exposure: string) {
  if (exposure === "Open") {
    return "border-destructive/40 bg-destructive/10 text-destructive"
  }
  if (exposure === "Restricted") {
    return "border-border/70 bg-muted/30 text-muted-foreground"
  }
  return "border-border/70 bg-muted/30 text-muted-foreground"
}

export function BinsPostureInsights({ rows }: { rows: AssetRow[] }) {
  const insights = useMemo(() => {
    let exposed = 0
    const brandCounts = new Map<string, number>()
    const countryCounts = new Map<string, number>()
    const cardTypeCounts = new Map<string, number>()

    for (const row of rows) {
      const exposure = getBinExposure(row)
      if (exposure === "Open") exposed += 1

      const brand = getBinBrand(row)
      if (brand) brandCounts.set(brand, (brandCounts.get(brand) || 0) + 1)

      const country = getBinCountry(row)
      if (country) countryCounts.set(country, (countryCounts.get(country) || 0) + 1)

      const cardType = getBinCardType(row)
      if (cardType) cardTypeCounts.set(cardType, (cardTypeCounts.get(cardType) || 0) + 1)
    }

    return {
      exposed,
      topBrands: [...brandCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4),
      topCountries: [...countryCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4),
      topCardTypes: [...cardTypeCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4),
      uniqueCardTypes: cardTypeCounts.size,
    }
  }, [rows])

  if (rows.length === 0) return null

  return (
    <div className={cn(BINS_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/60 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-destructive/30 bg-destructive/10">
            <CreditCard className="h-4 w-4 text-destructive" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Card BIN posture</h3>
            <p className="text-[11px] text-muted-foreground">
              Exposure, brands, and issuers across {rows.length} BIN
              {rows.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:p-5">
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">BINs</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-destructive">{rows.length}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Exposed</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-destructive">{insights.exposed}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Brands</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-2">{insights.topBrands.length}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Card types</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-3">{insights.uniqueCardTypes}</p>
        </div>
      </div>
      {(insights.topBrands.length > 0 ||
        insights.topCountries.length > 0 ||
        insights.topCardTypes.length > 0) && (
        <div className="grid grid-cols-1 gap-3 border-t border-border/60 px-4 py-4 sm:grid-cols-3 sm:px-5">
          {insights.topBrands.length > 0 && (
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Top brands
              </p>
              <div className="flex flex-wrap gap-1.5">
                {insights.topBrands.map(([name, count]) => (
                  <Badge
                    key={name}
                    variant="outline"
                    className="h-6 max-w-[160px] truncate border-destructive/35 bg-destructive/10 px-2 text-[11px] text-foreground"
                  >
                    {name}
                    <span className="ml-1 tabular-nums text-muted-foreground">{count}</span>
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {insights.topCountries.length > 0 && (
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Top countries
              </p>
              <div className="flex flex-wrap gap-1.5">
                {insights.topCountries.map(([name, count]) => (
                  <Badge
                    key={name}
                    variant="outline"
                    className="h-6 max-w-[140px] truncate border-border/70 bg-muted/20 px-2 text-[11px]"
                    title={name}
                  >
                    <span className="truncate">{name}</span>
                    <span className="ml-1 tabular-nums opacity-80">{count}</span>
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {insights.topCardTypes.length > 0 && (
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Card types
              </p>
              <div className="flex flex-wrap gap-1.5">
                {insights.topCardTypes.map(([name, count]) => (
                  <Badge
                    key={name}
                    variant="outline"
                    className="h-6 max-w-[140px] truncate border-chart-3/35 bg-chart-3/10 px-2 text-[11px] text-foreground"
                    title={name}
                  >
                    <span className="truncate">{name}</span>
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

export function BinsFilterBar({
  searchQuery,
  onSearchQueryChange,
  searchPlaceholder = "Search BIN, issuer, region...",
  filters,
  contextFilters,
  onContextFilterChange,
  onClearContextFilters,
}: {
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  filters: BinSwitchFilterDef[]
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
              "h-9 min-w-0 flex-1 border-border/70 bg-background/80 focus-visible:ring-destructive/40",
            )}
          />
          <Button
            type="button"
            variant="outline"
            aria-label="Search card BINs"
            className="h-9 shrink-0 border-border/70 bg-card/80 px-3 hover:bg-card"
          >
            <Search className="h-4 w-4 text-destructive" />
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

export function BinsTopBar({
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
  const canCompare = (compareEligibleCount ?? 0) >= 2

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-0.5">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
        <div className="flex shrink-0 items-center gap-1">
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-sm text-foreground/90">
            {showingFiltered
              ? `${totalCount} of ${browseCount} card BIN${browseCount === 1 ? "" : "s"}`
              : `${browseCount} card BIN${browseCount === 1 ? "" : "s"}`}
          </span>
        </div>
        {focusedName && viewMode === "summary" && (
          <span className="inline-flex max-w-[min(100%,320px)] items-center gap-1.5 rounded-lg border border-destructive/50 bg-destructive/15 px-2.5 py-1 font-mono text-xs font-medium text-foreground">
            <span className={cn("h-2 w-2 shrink-0 rounded-full", CHIP_COLORS[0])} />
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
        {viewMode === "comparison" ? (
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1 border-border/70 bg-card text-xs text-foreground hover:bg-card/80"
            onClick={() => onViewModeChange?.("summary")}
          >
            Overview
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          </Button>
        ) : null}
        <Button
          variant="outline"
          size="sm"
          disabled={!canCompare}
          className="h-8 gap-1.5 border-border/70 bg-card text-xs text-foreground hover:bg-card/80 disabled:opacity-50"
          onClick={() => canCompare && onViewModeChange?.("comparison")}
        >
          <GitCompare className="h-3.5 w-3.5 text-destructive" />
          Compare
          {(compareEligibleCount ?? 0) > 0 ? (
            <span className="tabular-nums text-muted-foreground">({compareEligibleCount})</span>
          ) : null}
        </Button>
      </div>
    </div>
  )
}

export function BinsSwitchSidebar({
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
        getBinNumber(r).toLowerCase().includes(q) ||
        getBinBrand(r).toLowerCase().includes(q) ||
        getBinCardType(r).toLowerCase().includes(q) ||
        getBinLevel(r).toLowerCase().includes(q) ||
        getBinCountry(r).toLowerCase().includes(q) ||
        getBinIssuer(r).toLowerCase().includes(q) ||
        getBinRegion(r).toLowerCase().includes(q) ||
        getBinExposure(r).toLowerCase().includes(q),
    )
  }, [rows, search])

  const selectedCount = selectedCompareIds?.size ?? 0

  return (
    <div className={cn(BINS_CARD_CLASS, "flex w-full flex-col overflow-hidden")}>
      <div className="flex shrink-0 items-center justify-between px-4 py-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">BIN inventory</h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {filteredRows.length} BIN{filteredRows.length === 1 ? "" : "s"}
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
            placeholder="Search card BINs..."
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
            <p className="py-8 text-center text-xs text-muted-foreground">No card BINs match your search.</p>
          ) : (
            filteredRows.map((row, index) => {
              const brand = getBinBrand(row)
              const cardType = getBinCardType(row)
              const exposure = getBinExposure(row)
              const issuer = getBinIssuer(row)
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
                      ? "mb-1 rounded-xl border border-destructive/50 bg-destructive/10"
                      : cn("px-1", !isLast && "border-b border-border/70"),
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                      isSelected
                        ? "border-destructive bg-destructive text-destructive-foreground"
                        : "border-input bg-transparent",
                    )}
                  >
                    {isSelected ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-sm font-semibold text-foreground">
                      {getBinNumber(row) || row.name}
                    </span>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                      {brand ? <span className="truncate">{brand}</span> : null}
                      {cardType ? <span>{cardType}</span> : null}
                      {issuer ? <span className="truncate">{issuer}</span> : null}
                    </div>
                  </div>
                  {exposure ? (
                    <Badge
                      variant="outline"
                      className={cn("mt-0.5 h-5 shrink-0 px-2 text-[10px] font-medium", exposureBadgeClass(exposure))}
                    >
                      {exposure}
                    </Badge>
                  ) : row.risk ? (
                    <Badge
                      variant="outline"
                      className={cn("mt-0.5 h-5 shrink-0 px-2 text-[10px] font-medium", riskBadgeClass(row.risk))}
                    >
                      {row.risk}
                    </Badge>
                  ) : null}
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
                ? "border-destructive/40 bg-destructive/10 hover:border-destructive/60 hover:bg-destructive/15"
                : "cursor-not-allowed border-border/60 bg-muted/20 opacity-60",
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-destructive/30 bg-destructive/15">
              <GitCompare className="h-3.5 w-3.5 text-destructive" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-foreground">
                {selectedCount >= 2
                  ? `Compare ${selectedCount} selected`
                  : "Select card BINs to compare"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {selectedCount >= 2 ? "View side-by-side comparison" : "Choose at least 2 card BINs"}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-destructive/60 transition group-hover:text-destructive" />
          </button>
        </div>
      )}
    </div>
  )
}

export function BinSummaryCard({
  row,
  href,
  isFocused,
}: {
  row: AssetRow
  href: string
  isFocused?: boolean
}) {
  const status = str(row.status) || "Unknown"
  const binNumber = getBinNumber(row)
  const brand = getBinBrand(row)
  const cardType = getBinCardType(row)
  const level = getBinLevel(row)
  const country = getBinCountry(row)
  const issuer = getBinIssuer(row)
  const exposure = getBinExposure(row)
  const lastSeen = getBinLastSeen(row)
  const riskIndicators = getBinRiskIndicators(row)

  return (
    <Link
      href={href}
      className={cn(
        BINS_CARD_CLASS,
        "group block overflow-hidden transition hover:border-destructive/50 hover:shadow-md",
        isFocused && "border-destructive/50 ring-1 ring-destructive/30",
      )}
    >
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-destructive/30 bg-linear-to-br from-destructive/20 to-destructive/5">
            <CreditCard className="h-5 w-5 text-destructive" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", statusBadgeClass(status))}>
                {status}
              </Badge>
              {exposure && (
                <Badge
                  variant="outline"
                  className={cn("h-5 px-2 text-[10px] font-medium", exposureBadgeClass(exposure))}
                >
                  {exposure}
                </Badge>
              )}
              {brand && (
                <Badge
                  variant="outline"
                  className="h-5 border-destructive/40 bg-destructive/10 px-2 text-[10px] font-medium text-destructive"
                >
                  {brand}
                </Badge>
              )}
              {cardType && (
                <Badge variant="outline" className="h-5 border-border/70 bg-muted/20 px-2 text-[10px]">
                  {cardType}
                </Badge>
              )}
              {level && (
                <Badge variant="outline" className="h-5 border-border/70 bg-muted/20 px-2 text-[10px]">
                  {level}
                </Badge>
              )}
              {row.risk && (
                <Badge variant="outline" className={cn("h-5 gap-1 px-2 text-[10px] font-medium", riskBadgeClass(row.risk))}>
                  <Shield className="h-2.5 w-2.5" />
                  {row.risk}
                </Badge>
              )}
            </div>
            <h2 className="break-all font-mono text-lg font-bold tracking-tight text-foreground group-hover:text-destructive">
              {binNumber || row.name}
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {[
                issuer || null,
                country || null,
                lastSeen ? `Seen ${formatBinRelativeTime(lastSeen)}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          {riskIndicators.length > 0 && (
            <span className="inline-flex max-w-full items-center gap-1 rounded-lg border border-destructive/40 bg-destructive/10 px-2 py-1 text-destructive">
              {riskIndicators[0]}
            </span>
          )}
          <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-destructive opacity-80 transition group-hover:opacity-100">
            Inspect card BIN
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  )
}

export function BinHeroCard({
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
    targetType: "hosts" | "ips" | "portsServices" | "domains" | "certificates" | "webAssets" | "technologies" | "dns" | "bins",
    filterKey: string,
    value: string,
  ) => void
  router?: ReturnType<typeof useRouter>
  rowOrganizationId?: number
}) {
  const status = str(row.status) || "Unknown"
  const binNumber = getBinNumber(row)
  const brand = getBinBrand(row)
  const cardType = getBinCardType(row)
  const level = getBinLevel(row)
  const country = getBinCountry(row)
  const issuer = getBinIssuer(row)
  const region = getBinRegion(row)
  const exposure = getBinExposure(row)

  return (
    <div className={cn(BINS_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-destructive/20 bg-linear-to-r from-destructive/10 via-destructive/5 to-transparent px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/15">
              <CreditCard className="h-7 w-7 text-destructive" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", statusBadgeClass(status))}>
                  {status}
                </Badge>
                {exposure && (
                  <Badge
                    variant="outline"
                    className={cn("h-5 px-2 text-[10px] font-medium", exposureBadgeClass(exposure))}
                  >
                    {exposure}
                  </Badge>
                )}
                {brand && (
                  <Badge
                    variant="outline"
                    className="h-5 border-destructive/40 bg-destructive/10 px-2 text-[10px] font-medium text-destructive"
                  >
                    {brand}
                  </Badge>
                )}
                {cardType && (
                  <Badge variant="outline" className="h-5 border-border/70 bg-muted/20 px-2 text-[10px]">
                    {cardType}
                  </Badge>
                )}
                {level && (
                  <Badge variant="outline" className="h-5 border-border/70 bg-muted/20 px-2 text-[10px]">
                    {level}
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
              <h1 className="break-all font-mono text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {binNumber || row.name}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {[issuer || null, country || null, region || null, row.organization].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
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
                      onClick={() => router.push(`/cubesight/assets/${row.id}/edit?type=bins`)}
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
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Brand</p>
            <p className="mt-1 truncate text-sm font-semibold text-destructive">{brand || "—"}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Card type</p>
            <p className="mt-1 truncate text-sm font-semibold">{cardType || "—"}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Country</p>
            <p className="mt-1 truncate text-sm font-semibold">{country || "—"}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Exposure</p>
            <p className={cn("mt-1 truncate text-sm font-semibold", exposure === "Open" && "text-destructive")}>
              {exposure || "—"}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export function BinsEmptyState({ hasFilters }: { hasFilters?: boolean }) {
  return (
    <div className={cn(BINS_CARD_CLASS, "py-16 text-center")}>
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
          <CreditCard className="h-5 w-5 text-destructive" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">
            {hasFilters ? "No card BINs match this view" : "No card BINs found"}
          </p>
          <p className="text-xs text-muted-foreground">
            {hasFilters
              ? "Adjust filters or search to continue."
              : "No card BIN assets available yet."}
          </p>
        </div>
      </div>
    </div>
  )
}

export { getBinFirstSeen, getBinLastSeen, getBinNumber, getBinRiskIndicators }
