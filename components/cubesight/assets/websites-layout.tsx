"use client"

import React, { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Edit,
  ExternalLink,
  GitCompare,
  Globe,
  Lock,
  MoreHorizontal,
  PanelRightOpen,
  Search,
  Shield,
  Tag,
  Trash2,
  Unlock,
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

export const WEBSITE_CARD_CLASS = ASSET_CARD_CLASS
export type WebsiteSwitchFilterDef = HostSwitchFilterDef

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

function labelFromUnknown(value: unknown): string {
  if (typeof value === "string") return value.trim()
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>
    return str(obj.name) || str(obj.technology) || str(obj.framework) || str(obj.cms) || ""
  }
  return ""
}

/** Split comma-joined stack strings into individual technology labels. */
function expandTechLabels(value: unknown): string[] {
  const label = labelFromUnknown(value)
  if (!label) return []
  if (!label.includes(",")) return [label]
  return label
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
}

export function formatWebsiteRelativeTime(dateString: string | null | undefined): string {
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

export function getWebsiteUrl(row: AssetRow): string {
  return str((row as { url?: string }).url) || str(row.name)
}

export function getWebsiteDomain(row: AssetRow): string {
  const explicit = str((row as { domain?: string }).domain)
  if (explicit) return explicit
  const url = getWebsiteUrl(row)
  if (!url) return ""
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).hostname
  } catch {
    const match = url.match(/https?:\/\/([^/]+)/)
    return match?.[1] ?? ""
  }
}

export function getWebsiteIp(row: AssetRow): string {
  return str((row as { ipAddress?: string }).ipAddress)
}

export function getWebsiteHttps(row: AssetRow): string {
  return str((row as { hasHttps?: string }).hasHttps)
}

export function getWebsiteHosting(row: AssetRow): string {
  return (
    str((row as { hostingProvider?: string }).hostingProvider) ||
    str((row as { hosting?: string }).hosting) ||
    "—"
  )
}

export function getWebsiteExposure(row: AssetRow): string {
  return str((row as { exposure?: string }).exposure) || "—"
}

export function getWebsiteTechStack(row: AssetRow): string[] {
  const raw =
    (row as { technologyStack?: unknown }).technologyStack ??
    (row as { techStack?: unknown }).techStack

  if (typeof raw === "string") {
    return expandTechLabels(raw)
  }
  if (!Array.isArray(raw)) return []

  const seen = new Set<string>()
  const result: string[] = []
  for (const entry of raw) {
    for (const label of expandTechLabels(entry)) {
      const key = label.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      result.push(label)
    }
  }
  return result
}

export function getWebsiteCmsFramework(row: AssetRow): string[] {
  const raw = (row as { cmsFramework?: unknown }).cmsFramework
  if (!Array.isArray(raw)) return []
  return raw.map(labelFromUnknown).filter(Boolean)
}

export function getWebsiteSecurityHeaders(
  row: AssetRow,
): { name: string; value: string; present: boolean }[] {
  const raw = (row as { securityHeaders?: unknown }).securityHeaders
  if (raw == null) return []

  if (Array.isArray(raw)) {
    return raw
      .map((entry) => {
        if (typeof entry === "string") {
          return { name: entry, value: "", present: true }
        }
        if (entry && typeof entry === "object") {
          const obj = entry as Record<string, unknown>
          const name = str(obj.name) || str(obj.header) || str(obj.key)
          const value =
            typeof obj.value === "string"
              ? obj.value
              : obj.present != null
                ? String(obj.present)
                : ""
          const present =
            typeof obj.present === "boolean"
              ? obj.present
              : Boolean(name || value)
          return { name, value, present }
        }
        return { name: "", value: "", present: false }
      })
      .filter((entry) => entry.name || entry.value)
  }

  if (typeof raw === "object") {
    return Object.entries(raw as Record<string, unknown>).map(([name, value]) => ({
      name,
      value: typeof value === "string" ? value : value == null ? "" : String(value),
      present: value !== false && value != null && value !== "",
    }))
  }

  return []
}

export function getWebsiteHeaderScore(row: AssetRow): { present: number; total: number } {
  const headers = getWebsiteSecurityHeaders(row)
  if (headers.length === 0) return { present: 0, total: 0 }
  const present = headers.filter((h) => h.present && (h.value !== "false" || h.name)).length
  return { present, total: headers.length }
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

function httpsBadgeClass(https: string) {
  if (https === "Yes") return "border-chart-3/40 bg-chart-3/10 text-chart-3"
  if (https === "No") return "border-destructive/40 bg-destructive/10 text-destructive"
  return "border-border/70 bg-muted/30 text-muted-foreground"
}

function exposureBadgeClass(exposure: string) {
  if (exposure === "Public") return "border-chart-4/40 bg-chart-4/10 text-chart-4"
  if (exposure === "Restricted") return "border-chart-3/40 bg-chart-3/10 text-chart-3"
  return "border-border/70 bg-muted/30 text-muted-foreground"
}

export function WebsitesPostureInsights({ rows }: { rows: AssetRow[] }) {
  const insights = useMemo(() => {
    let httpsYes = 0
    let httpsNo = 0
    let publicExposure = 0
    let online = 0
    const hosting = new Map<string, number>()
    const tech = new Map<string, number>()

    for (const row of rows) {
      const https = getWebsiteHttps(row)
      if (https === "Yes") httpsYes += 1
      else if (https === "No") httpsNo += 1

      if (getWebsiteExposure(row) === "Public") publicExposure += 1

      const status = str(row.status).toLowerCase()
      if (status === "online" || status === "active") online += 1

      const host = getWebsiteHosting(row)
      if (host && host !== "—") hosting.set(host, (hosting.get(host) || 0) + 1)

      for (const item of getWebsiteTechStack(row)) {
        tech.set(item, (tech.get(item) || 0) + 1)
      }
    }

    return {
      httpsYes,
      httpsNo,
      publicExposure,
      online,
      topHosting: [...hosting.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4),
      topTech: [...tech.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
    }
  }, [rows])

  if (rows.length === 0) return null

  return (
    <div className={cn(WEBSITE_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/60 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-chart-2/30 bg-chart-2/10">
            <Globe className="h-4 w-4 text-chart-2" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Web posture</h3>
            <p className="text-[11px] text-muted-foreground">
              HTTPS, exposure, and stack across {rows.length} website
              {rows.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:p-5">
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">HTTPS</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-3">{insights.httpsYes}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">No HTTPS</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-destructive">{insights.httpsNo}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Public</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-4">{insights.publicExposure}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Online</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-2">{insights.online}</p>
        </div>
      </div>
      {(insights.topHosting.length > 0 || insights.topTech.length > 0) && (
        <div className="grid grid-cols-1 gap-3 border-t border-border/60 px-4 py-4 sm:grid-cols-2 sm:px-5">
          {insights.topHosting.length > 0 && (
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Top hosting
              </p>
              <div className="flex flex-wrap gap-1.5">
                {insights.topHosting.map(([name, count]) => (
                  <Badge
                    key={name}
                    variant="outline"
                    className="h-6 max-w-[200px] truncate border-chart-2/35 bg-chart-2/10 px-2 text-[11px] text-foreground"
                  >
                    {name}
                    <span className="ml-1 tabular-nums text-muted-foreground">{count}</span>
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {insights.topTech.length > 0 && (
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Top technologies
              </p>
              <div className="flex flex-wrap gap-1.5">
                {insights.topTech.map(([name, count]) => (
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
        </div>
      )}
    </div>
  )
}

export function WebsitesFilterBar({
  searchQuery,
  onSearchQueryChange,
  searchPlaceholder = "Search website, hosting, exposure...",
  filters,
  contextFilters,
  onContextFilterChange,
  onClearContextFilters,
}: {
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  filters: WebsiteSwitchFilterDef[]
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
              "h-9 min-w-0 flex-1 border-border/70 bg-background/80 focus-visible:ring-chart-2/40",
            )}
          />
          <Button
            type="button"
            variant="outline"
            aria-label="Search websites"
            className="h-9 shrink-0 border-border/70 bg-card/80 px-3 hover:bg-card"
          >
            <Search className="h-4 w-4 text-chart-2" />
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

export function WebsitesTopBar({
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
              ? `${totalCount} of ${browseCount} website${browseCount === 1 ? "" : "s"}`
              : `${browseCount} website${browseCount === 1 ? "" : "s"}`}
          </span>
        </div>
        {focusedName && viewMode === "summary" && (
          <span className="inline-flex max-w-[min(100%,320px)] items-center gap-1.5 rounded-lg border border-chart-2/50 bg-chart-2/15 px-2.5 py-1 font-mono text-xs font-medium text-foreground">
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

export function WebsitesSwitchSidebar({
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
        getWebsiteDomain(r).toLowerCase().includes(q) ||
        getWebsiteHosting(r).toLowerCase().includes(q) ||
        getWebsiteIp(r).toLowerCase().includes(q) ||
        getWebsiteTechStack(r).some((t) => t.toLowerCase().includes(q)),
    )
  }, [rows, search])

  const selectedCount = selectedCompareIds?.size ?? 0

  return (
    <div className={cn(WEBSITE_CARD_CLASS, "flex w-full flex-col overflow-hidden")}>
      <div className="flex shrink-0 items-center justify-between px-4 py-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Website inventory</h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {filteredRows.length} website{filteredRows.length === 1 ? "" : "s"}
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
            placeholder="Search websites..."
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
            <p className="py-8 text-center text-xs text-muted-foreground">No websites match your search.</p>
          ) : (
            filteredRows.map((row, index) => {
              const domain = getWebsiteDomain(row)
              const https = getWebsiteHttps(row)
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
                      ? "mb-1 rounded-xl border border-chart-2/50 bg-chart-2/10"
                      : cn("px-1", !isLast && "border-b border-border/70"),
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                      isSelected
                        ? "border-chart-2 bg-chart-2 text-primary-foreground"
                        : "border-input bg-transparent",
                    )}
                  >
                    {isSelected ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-sm font-semibold text-foreground">
                      {row.name}
                    </span>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                      {domain ? <span className="truncate">{domain}</span> : null}
                      {https ? <span>HTTPS {https}</span> : null}
                      <span>{getWebsiteExposure(row)}</span>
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
                ? "border-chart-2/40 bg-chart-2/10 hover:border-chart-2/60 hover:bg-chart-2/15"
                : "cursor-not-allowed border-border/60 bg-muted/20 opacity-60",
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-chart-2/30 bg-chart-2/15">
              <GitCompare className="h-3.5 w-3.5 text-chart-2" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-foreground">
                {selectedCount >= 2
                  ? `Compare ${selectedCount} selected`
                  : "Select websites to compare"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {selectedCount >= 2 ? "View side-by-side comparison" : "Choose at least 2 websites"}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-chart-2/60 transition group-hover:text-chart-2" />
          </button>
        </div>
      )}
    </div>
  )
}

export function WebsiteSummaryCard({
  row,
  href,
  isFocused,
}: {
  row: AssetRow
  href: string
  isFocused?: boolean
}) {
  const status = str(row.status) || "Unknown"
  const https = getWebsiteHttps(row)
  const exposure = getWebsiteExposure(row)
  const hosting = getWebsiteHosting(row)
  const domain = getWebsiteDomain(row)
  const tech = getWebsiteTechStack(row)
  const headers = getWebsiteHeaderScore(row)
  const tagName = str(row.tagName) || str(row.tag)
  const lastSeen = str(row.lastSeen)

  return (
    <Link
      href={href}
      className={cn(
        WEBSITE_CARD_CLASS,
        "group block overflow-hidden transition hover:border-chart-2/50 hover:shadow-md",
        isFocused && "border-chart-2/50 ring-1 ring-chart-2/30",
      )}
    >
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-chart-2/30 bg-linear-to-br from-chart-2/20 to-chart-2/5">
            {https === "Yes" ? (
              <Lock className="h-5 w-5 text-chart-2" />
            ) : (
              <Globe className="h-5 w-5 text-chart-2" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", statusBadgeClass(status))}>
                {status}
              </Badge>
              {https && (
                <Badge
                  variant="outline"
                  className={cn("h-5 gap-1 px-2 text-[10px] font-medium", httpsBadgeClass(https))}
                >
                  {https === "Yes" ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                  HTTPS {https}
                </Badge>
              )}
              {exposure !== "—" && (
                <Badge
                  variant="outline"
                  className={cn("h-5 px-2 text-[10px] font-medium", exposureBadgeClass(exposure))}
                >
                  {exposure}
                </Badge>
              )}
              {tagName && (
                <Badge
                  variant="outline"
                  className="h-5 gap-1 border-chart-2/40 bg-chart-2/10 px-2 text-[10px] font-medium text-chart-2"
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
            <h2 className="break-all font-mono text-lg font-bold tracking-tight text-foreground group-hover:text-chart-2">
              {row.name}
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {[
                domain || null,
                hosting !== "—" ? hosting : null,
                lastSeen ? `Seen ${formatWebsiteRelativeTime(lastSeen)}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          {getWebsiteIp(row) && (
            <span className="inline-flex max-w-full items-center gap-1 rounded-lg border border-border/60 bg-muted/20 px-2 py-1 font-mono text-foreground/90">
              {getWebsiteIp(row)}
            </span>
          )}
          {tech.length > 0 && (
            <span className="rounded-lg border border-border/60 bg-muted/20 px-2 py-1">
              {tech.length} technolog{tech.length === 1 ? "y" : "ies"}
            </span>
          )}
          {headers.total > 0 && (
            <span className="rounded-lg border border-border/60 bg-muted/20 px-2 py-1">
              {headers.present}/{headers.total} headers
            </span>
          )}
          <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-chart-2 opacity-80 transition group-hover:opacity-100">
            Inspect website
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  )
}

export function WebsiteHeroCard({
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
    targetType: "hosts" | "ips" | "portsServices" | "domains" | "certificates" | "webAssets",
    filterKey: string,
    value: string,
  ) => void
  router?: ReturnType<typeof useRouter>
  rowOrganizationId?: number
}) {
  const status = str(row.status) || "Unknown"
  const https = getWebsiteHttps(row)
  const exposure = getWebsiteExposure(row)
  const hosting = getWebsiteHosting(row)
  const domain = getWebsiteDomain(row)
  const tech = getWebsiteTechStack(row)
  const headers = getWebsiteHeaderScore(row)
  const tagName = str(row.tagName) || str(row.tag)
  const url = getWebsiteUrl(row)

  return (
    <div className={cn(WEBSITE_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-chart-2/20 bg-linear-to-r from-chart-2/10 via-chart-2/5 to-transparent px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-chart-2/30 bg-chart-2/15">
              {https === "Yes" ? (
                <Lock className="h-7 w-7 text-chart-2" />
              ) : (
                <Globe className="h-7 w-7 text-chart-2" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", statusBadgeClass(status))}>
                  {status}
                </Badge>
                {https && (
                  <Badge
                    variant="outline"
                    className={cn("h-5 gap-1 px-2 text-[10px] font-medium", httpsBadgeClass(https))}
                  >
                    {https === "Yes" ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                    HTTPS {https}
                  </Badge>
                )}
                {exposure !== "—" && (
                  <Badge
                    variant="outline"
                    className={cn("h-5 px-2 text-[10px] font-medium", exposureBadgeClass(exposure))}
                  >
                    {exposure}
                  </Badge>
                )}
                {tagName && (
                  <Badge
                    variant="outline"
                    className="h-5 gap-1 border-chart-2/40 bg-chart-2/10 px-2 text-[10px] font-medium text-chart-2"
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
              <h1 className="break-all font-mono text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {row.name}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {[domain || null, hosting !== "—" ? hosting : null, row.organization]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            {url && (
              <Button variant="outline" size="sm" className="h-8 border-border/70 bg-card/80 text-[11px]" asChild>
                <a href={url.startsWith("http") ? url : `https://${url}`} target="_blank" rel="noreferrer">
                  <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                  Open
                </a>
              </Button>
            )}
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
                      onClick={() => router.push(`/cubesight/assets/${row.id}/edit?type=webAssets`)}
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
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Technologies</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{tech.length}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Headers</p>
            <p className="mt-1 text-xl font-bold tabular-nums">
              {headers.total > 0 ? `${headers.present}/${headers.total}` : "—"}
            </p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">IP</p>
            <p className="mt-1 truncate font-mono text-sm font-semibold">{getWebsiteIp(row) || "—"}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Hosting</p>
            <p className="mt-1 truncate text-sm font-semibold">{hosting}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export function WebsitesEmptyState({ hasFilters }: { hasFilters?: boolean }) {
  return (
    <div className={cn(WEBSITE_CARD_CLASS, "py-16 text-center")}>
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-2/10">
          <Globe className="h-5 w-5 text-chart-2" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">
            {hasFilters ? "No websites match this view" : "No websites found"}
          </p>
          <p className="text-xs text-muted-foreground">
            {hasFilters
              ? "Adjust filters or search to continue."
              : "No website assets available yet."}
          </p>
        </div>
      </div>
    </div>
  )
}
