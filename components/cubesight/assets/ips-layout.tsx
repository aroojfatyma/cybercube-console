"use client"

import React, { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  Activity,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Cloud,
  Edit,
  GitCompare,
  Globe,
  MapPin,
  MoreHorizontal,
  Network,
  PanelRightOpen,
  Radio,
  Search,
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
  PortChip,
  type HostSwitchFilterDef,
} from "@/components/cubesight/assets/hosts-layout"
import type { useRouter } from "next/navigation"

export const IP_CARD_CLASS = ASSET_CARD_CLASS
export type IpSwitchFilterDef = HostSwitchFilterDef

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

function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

const formatDate = (dateString: string | null | undefined): string => {
  if (!dateString) return "—"
  try {
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return dateString
    return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
  } catch {
    return dateString
  }
}

export function formatIpRelativeTime(dateString: string | null | undefined): string {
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

export function getIpHostnames(row: AssetRow): string[] {
  const primary = str((row as { hostname?: string }).hostname)
  const fromList = arr((row as { hostnames?: unknown }).hostnames)
    .map((host) => {
      if (typeof host === "string") return host.trim()
      if (host && typeof host === "object") {
        const record = host as { hostname?: string; hostname_id?: string; name?: string }
        return str(record.hostname) || str(record.hostname_id) || str(record.name)
      }
      return ""
    })
    .filter(Boolean)
  return [...new Set([primary, ...fromList].filter(Boolean))]
}

export function getIpPorts(row: AssetRow): string[] {
  return arr((row as { openPorts?: unknown }).openPorts)
    .map((port) => {
      if (typeof port === "string") return port
      if (port && typeof port === "object") {
        const record = port as { port?: number | string; service_name?: string; service?: string }
        if (record.port != null) return String(record.port)
        if (record.service_name) return record.service_name
        if (record.service) return record.service
      }
      return ""
    })
    .filter(Boolean)
    .sort((a, b) => {
      const na = Number(a)
      const nb = Number(b)
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb
      return a.localeCompare(b)
    })
}

export function getIpTechnologies(row: AssetRow): string[] {
  return arr((row as { technologies?: unknown }).technologies)
    .map((tech) => {
      if (typeof tech === "string") return tech
      if (tech && typeof tech === "object") {
        const record = tech as { name?: string; technology_name?: string; product_name?: string }
        return record.name || record.technology_name || record.product_name || ""
      }
      return ""
    })
    .filter(Boolean)
}

function statusBadgeClass(status: string) {
  const normalized = status.toLowerCase()
  if (normalized.includes("active") || normalized.includes("ok") || normalized.includes("live")) {
    return "border-chart-3/40 bg-chart-3/10 text-chart-3"
  }
  if (normalized.includes("expired") || normalized.includes("offline") || normalized.includes("down")) {
    return "border-destructive/40 bg-destructive/10 text-destructive"
  }
  if (normalized.includes("monitor") || normalized.includes("pending")) {
    return "border-chart-4/40 bg-chart-4/10 text-chart-4"
  }
  return "border-border/70 bg-muted/30 text-muted-foreground"
}

function riskBadgeClass(risk: string) {
  if (risk === "High") return "border-destructive/40 bg-destructive/10 text-destructive"
  if (risk === "Medium") return "border-chart-4/40 bg-chart-4/10 text-chart-4"
  return "border-primary/40 bg-primary/10 text-primary"
}

export function getIpExposure(row: AssetRow): string {
  return str((row as { exposure?: string }).exposure) || "—"
}

export function getIpAsnLabel(row: AssetRow): string {
  const asn = str((row as { asn?: string }).asn)
  const asnOrg =
    str((row as { asnOrg?: string }).asnOrg) ||
    str((row as { asnOwner?: string }).asnOwner) ||
    str((row as { asnName?: string }).asnName)
  if (!asn) return asnOrg || "—"
  return asnOrg ? `AS${asn} · ${asnOrg}` : `AS${asn}`
}

export function getIpProvider(row: AssetRow): string {
  return (
    str((row as { cloudProvider?: string }).cloudProvider) ||
    str((row as { ispName?: string }).ispName) ||
    str((row as { isp?: string }).isp) ||
    str((row as { hostingInfo?: string }).hostingInfo) ||
    "—"
  )
}

export function getIpLocation(row: AssetRow): string {
  const city = str((row as { city?: string }).city)
  const region = str((row as { region?: string }).region)
  const country =
    str((row as { countryName?: string }).countryName) || str((row as { country?: string }).country)
  return [city, region, country].filter(Boolean).join(", ") || "—"
}

export function deriveIpExposureScore(row: AssetRow): number {
  let score = 88

  const risk = str(row.risk).toLowerCase()
  if (risk === "high") score -= 36
  else if (risk === "medium") score -= 18

  const exposure = getIpExposure(row).toLowerCase()
  if (exposure === "public") score -= 16
  else if (exposure !== "private") score -= 6

  const portCount = getIpPorts(row).length
  score -= Math.min(28, portCount * 3)

  const techCount = getIpTechnologies(row).length
  score -= Math.min(16, Math.max(0, techCount - 1) * 2)

  if (!str((row as { ptrRecord?: string }).ptrRecord)) score -= 4
  if (!str((row as { asn?: string }).asn)) score -= 6

  const lastSeen = str(row.lastSeen)
  if (lastSeen) {
    const date = new Date(lastSeen)
    if (!Number.isNaN(date.getTime())) {
      const diffDays = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24))
      score -= Math.min(18, Math.max(0, diffDays - 7) * 0.2)
    }
  } else {
    score -= 10
  }

  const status = str(row.status).toLowerCase()
  if (status.includes("expired") || status.includes("offline")) score -= 20
  else if (status.includes("active")) score += 3

  return Math.max(0, Math.min(100, Math.round(score)))
}

export function getIpScoreToneClass(score: number): string {
  const clamped = Math.max(0, Math.min(100, score))
  if (clamped >= 80) return "text-green-500 dark:text-green-400"
  if (clamped >= 60) return "text-yellow-500 dark:text-yellow-400"
  return "text-red-500 dark:text-red-400"
}

export function getIpScoreBarClass(score: number): string {
  const clamped = Math.max(0, Math.min(100, score))
  if (clamped >= 80) return "bg-chart-3"
  if (clamped >= 60) return "bg-chart-4"
  return "bg-destructive"
}

function IpExposureMeter({ score, label }: { score: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, score))
  const tone = getIpScoreToneClass(clamped)
  const barTone = getIpScoreBarClass(clamped)

  return (
    <div className="min-w-[120px] space-y-1">
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="font-medium uppercase tracking-wide text-muted-foreground">
          {label ?? "Exposure"}
        </span>
        <span className={cn("font-semibold tabular-nums", tone)}>{clamped}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted/50">
        <div className={cn("h-full rounded-full transition-all", barTone)} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  )
}

function IpNetworkTrail({ row }: { row: AssetRow }) {
  const asn = str((row as { asn?: string }).asn)
  const asnOrg =
    str((row as { asnOrg?: string }).asnOrg) ||
    str((row as { asnOwner?: string }).asnOwner) ||
    str((row as { asnName?: string }).asnName)
  const provider = getIpProvider(row)
  const location = getIpLocation(row)

  const nodes = [
    asn ? { label: "ASN", value: asnOrg ? `AS${asn}` : `AS${asn}`, icon: Network } : null,
    provider !== "—" ? { label: "Provider", value: provider, icon: Cloud } : null,
    location !== "—" ? { label: "Geo", value: location, icon: MapPin } : null,
  ].filter(Boolean) as { label: string; value: string; icon: React.ComponentType<{ className?: string }> }[]

  if (nodes.length === 0) {
    return <p className="text-xs text-muted-foreground">No network enrichment available.</p>
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      {nodes.map((node, index) => {
        const Icon = node.icon
        return (
          <React.Fragment key={`${node.label}-${node.value}`}>
            {index > 0 && <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground/60" />}
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-border/60 bg-muted/20 px-2 py-1">
              <Icon className="h-3 w-3 shrink-0 text-chart-2" />
              <span className="truncate font-medium text-foreground/90">{node.value}</span>
            </span>
          </React.Fragment>
        )
      })}
    </div>
  )
}

export function IpsNetworkInsights({ rows }: { rows: AssetRow[] }) {
  const insights = useMemo(() => {
    let publicCount = 0
    let privateCount = 0
    let highRisk = 0
    let totalPorts = 0
    const countries = new Map<string, number>()
    const providers = new Map<string, number>()

    for (const row of rows) {
      const exposure = getIpExposure(row).toLowerCase()
      if (exposure === "public") publicCount += 1
      else if (exposure === "private") privateCount += 1

      if (row.risk === "High") highRisk += 1
      totalPorts += getIpPorts(row).length

      const country =
        str((row as { countryName?: string }).countryName) || str((row as { country?: string }).country)
      if (country) countries.set(country, (countries.get(country) || 0) + 1)

      const provider = getIpProvider(row)
      if (provider !== "—") providers.set(provider, (providers.get(provider) || 0) + 1)
    }

    const topCountries = [...countries.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
    const topProviders = [...providers.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)

    return { publicCount, privateCount, highRisk, totalPorts, topCountries, topProviders }
  }, [rows])

  if (rows.length === 0) return null

  return (
    <div className={cn(IP_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/60 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-chart-2/30 bg-chart-2/10">
            <Activity className="h-4 w-4 text-chart-2" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Network footprint</h3>
            <p className="text-[11px] text-muted-foreground">
              Exposure, geography, and provider spread across {rows.length} IP{rows.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:p-5">
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Public</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-amber-300">{insights.publicCount}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Private</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-3">{insights.privateCount}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">High risk</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-destructive">{insights.highRisk}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Open ports</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-1">{insights.totalPorts}</p>
        </div>
      </div>
      {(insights.topCountries.length > 0 || insights.topProviders.length > 0) && (
        <div className="grid grid-cols-1 gap-3 border-t border-border/60 px-4 py-4 sm:grid-cols-2 sm:px-5">
          {insights.topCountries.length > 0 && (
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Top countries
              </p>
              <div className="flex flex-wrap gap-1.5">
                {insights.topCountries.map(([country, count]) => (
                  <Badge
                    key={country}
                    variant="outline"
                    className="h-6 border-chart-5/35 bg-chart-5/10 px-2 text-[11px] text-foreground"
                  >
                    {country}
                    <span className="ml-1 tabular-nums text-muted-foreground">{count}</span>
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {insights.topProviders.length > 0 && (
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Top providers
              </p>
              <div className="flex flex-wrap gap-1.5">
                {insights.topProviders.map(([provider, count]) => (
                  <Badge
                    key={provider}
                    variant="outline"
                    className="h-6 max-w-[200px] truncate border-chart-2/35 bg-chart-2/10 px-2 text-[11px] text-foreground"
                  >
                    {provider}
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

export function IpsFilterBar({
  searchQuery,
  onSearchQueryChange,
  searchPlaceholder = "Search IP, ASN, country...",
  filters,
  contextFilters,
  onContextFilterChange,
  onClearContextFilters,
}: {
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  filters: IpSwitchFilterDef[]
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
            aria-label="Search addresses"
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

export function IpsTopBar({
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
              ? `${totalCount} of ${browseCount} address${browseCount === 1 ? "" : "es"}`
              : `${browseCount} address${browseCount === 1 ? "" : "es"}`}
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

export function IpsSwitchSidebar({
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
        getIpHostnames(r).some((h) => h.toLowerCase().includes(q)) ||
        getIpAsnLabel(r).toLowerCase().includes(q) ||
        getIpLocation(r).toLowerCase().includes(q),
    )
  }, [rows, search])

  const selectedCount = selectedCompareIds?.size ?? 0

  return (
    <div className={cn(IP_CARD_CLASS, "flex w-full flex-col overflow-hidden")}>
      <div className="flex shrink-0 items-center justify-between px-4 py-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Network inventory</h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {filteredRows.length} address{filteredRows.length === 1 ? "" : "es"}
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
            placeholder="Search addresses..."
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
            <p className="py-8 text-center text-xs text-muted-foreground">No IPs match your search.</p>
          ) : (
            filteredRows.map((row, index) => {
            const lastSeen = formatIpRelativeTime(str(row.lastSeen))
            const isLast = index === filteredRows.length - 1
            const hostnames = getIpHostnames(row)
            const exposure = getIpExposure(row)
            const asn = getIpAsnLabel(row)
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
                  <span className="block truncate font-mono text-sm font-semibold text-foreground">{row.name}</span>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                    {exposure !== "—" ? <span>{exposure}</span> : null}
                    {asn !== "—" ? <span className="truncate">{asn}</span> : null}
                    {hostnames[0] ? <span className="truncate font-mono">{hostnames[0]}</span> : null}
                    {lastSeen !== "—" ? <span>{lastSeen}</span> : null}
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
        <div className="shrink-0 space-y-2 border-t border-border/60 p-4 pt-3">
          {selectedCount > 0 && onClearSelection && (
            <button
              type="button"
              onClick={onClearSelection}
              className="w-full text-center text-xs font-medium text-muted-foreground transition hover:text-foreground"
            >
              Clear selection
            </button>
          )}
          <button
            type="button"
            onClick={onCompareSelected}
            disabled={selectedCount < 2}
            className="group flex w-full items-center gap-3 rounded-xl border border-border/70 bg-muted/30 px-3 py-3 text-left transition hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/20">
              <GitCompare className="h-4 w-4 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-primary">
                {selectedCount >= 2 ? `Compare ${selectedCount} Selected` : "Select IPs to compare"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {selectedCount >= 2 ? "View side-by-side comparison" : "Choose at least 2 IPs"}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-primary/60 transition group-hover:text-primary" />
          </button>
        </div>
      )}
    </div>
  )
}

export function IpSummaryCard({
  row,
  href,
  isFocused,
}: {
  row: AssetRow
  href: string
  isFocused?: boolean
}) {
  const status = str(row.status) || "Unknown"
  const lastSeen = str(row.lastSeen)
  const tagName = str(row.tagName) || str(row.tag)
  const hostnames = getIpHostnames(row)
  const ports = getIpPorts(row)
  const exposureScore = deriveIpExposureScore(row)
  const exposure = getIpExposure(row)

  return (
    <Link
      href={href}
      className={cn(
        IP_CARD_CLASS,
        "group block overflow-hidden transition hover:border-chart-2/50 hover:shadow-md",
        isFocused && "border-chart-2/50 ring-1 ring-chart-2/30",
      )}
    >
      <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-stretch lg:gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-chart-2/30 bg-gradient-to-br from-chart-2/20 to-chart-2/5">
              <Radio className="h-5 w-5 text-chart-2" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", statusBadgeClass(status))}>
                  {status}
                </Badge>
                {exposure !== "—" && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "h-5 px-2 text-[10px] font-medium",
                      exposure.toLowerCase() === "public"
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
              <h2 className="break-all font-mono text-xl font-bold tracking-tight text-foreground group-hover:text-chart-2">
                {row.name}
              </h2>
              {lastSeen && (
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Last seen {formatIpRelativeTime(lastSeen)}
                </p>
              )}
            </div>
          </div>

          <IpNetworkTrail row={row} />

          {hostnames.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Hostnames</span>
              {hostnames.slice(0, 3).map((hostname) => (
                <Badge
                  key={hostname}
                  variant="outline"
                  className="h-6 max-w-[180px] truncate border-border/70 bg-muted/20 font-mono text-[10px]"
                >
                  {hostname}
                </Badge>
              ))}
              {hostnames.length > 3 && (
                <span className="text-[10px] text-muted-foreground">+{hostnames.length - 3} more</span>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col justify-between gap-3 border-border/60 lg:w-[220px] lg:border-l lg:pl-4">
          <div className="space-y-2">
            {ports.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {ports.slice(0, 6).map((port, index) => (
                  <PortChip key={port} port={port} index={index} />
                ))}
                {ports.length > 6 && (
                  <span className="self-center text-[10px] text-muted-foreground">+{ports.length - 6}</span>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-muted-foreground">No open ports</p>
            )}
            <IpExposureMeter score={exposureScore} />
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-chart-2 opacity-80 transition group-hover:opacity-100">
            Inspect network
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  )
}

export function IpHeroCard({
  row,
  canEdit,
  canDelete,
  canRequestRemoval,
  onDeleteClick,
  onRequestRemovalClick,
  onViewComparison,
  onQuickFilterNavigate,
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
  const status = str(row.status) || "Unknown"
  const hostnames = getIpHostnames(row)
  const ports = getIpPorts(row)
  const techCount = getIpTechnologies(row).length
  const exposureScore = deriveIpExposureScore(row)
  const exposure = getIpExposure(row)
  const firstSeen = str(row.firstSeen)
  const lastSeen = str(row.lastSeen)
  const tagName = str(row.tagName) || str(row.tag)
  const ptr = str((row as { ptrRecord?: string }).ptrRecord)

  return (
    <div className={cn(IP_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-chart-2/20 bg-gradient-to-r from-chart-2/10 via-chart-2/5 to-transparent px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", statusBadgeClass(status))}>
                {status}
              </Badge>
              {exposure !== "—" && (
                <Badge
                  variant="outline"
                  className={cn(
                    "h-5 px-2 text-[10px] font-medium",
                    exposure.toLowerCase() === "public"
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
                  className="h-5 gap-1 border-chart-2/40 bg-chart-2/10 px-2 text-[10px] font-medium text-chart-2"
                >
                  <Tag className="h-2.5 w-2.5" />
                  {tagName}
                </Badge>
              )}
              {row.risk && (
                <Badge variant="outline" className={cn("h-5 gap-1 px-2 text-[10px] font-medium", riskBadgeClass(row.risk))}>
                  <Shield className="h-2.5 w-2.5" />
                  {row.risk} Risk
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-chart-2/30 bg-chart-2/15">
                <Activity className="h-6 w-6 text-chart-2" />
              </div>
              <div className="min-w-0">
                <h1 className="break-all font-mono text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {row.name}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">{row.organization}</p>
              </div>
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
                      <DropdownMenuItem onClick={() => router.push(`/cubesight/assets/${row.id}/edit?type=ips`)}>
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
            <IpExposureMeter score={exposureScore} label="Risk posture" />
          </div>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <IpNetworkTrail row={row} />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Open ports</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{ports.length}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Hostnames</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{hostnames.length}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Technologies</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{techCount}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">PTR</p>
            <p className="mt-1 truncate font-mono text-[11px] font-semibold">{ptr || "—"}</p>
          </div>
        </div>

        {hostnames.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Linked hostnames</span>
            {hostnames.map((hostname) => (
              <button
                key={hostname}
                type="button"
                onClick={() => onQuickFilterNavigate?.("hosts", "hostname", hostname)}
                className="rounded-lg border border-border/60 bg-muted/20 px-2 py-1 font-mono text-[11px] text-chart-2 transition hover:border-chart-2/40"
              >
                {hostname}
              </button>
            ))}
          </div>
        )}

        {ports.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-border/60 pt-3">
            {ports.map((port, index) => (
              <PortChip
                key={port}
                port={port}
                index={index}
                onClick={
                  onQuickFilterNavigate ? () => onQuickFilterNavigate("portsServices", "port", port) : undefined
                }
              />
            ))}
          </div>
        )}

        {(firstSeen || lastSeen) && (
          <div className="flex flex-wrap gap-3 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
            {firstSeen ? (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                First seen {formatDate(firstSeen)}
              </span>
            ) : null}
            {lastSeen ? (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Last seen {formatDate(lastSeen)}
              </span>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}

export function IpsEmptyState({ hasFilters }: { hasFilters?: boolean }) {
  return (
    <div className={cn(IP_CARD_CLASS, "py-16 text-center")}>
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-2/10">
          <Activity className="h-5 w-5 text-chart-2" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">
            {hasFilters ? "No addresses match this view" : "No addresses found"}
          </p>
          <p className="text-xs text-muted-foreground">
            {hasFilters ? "Adjust filters or search to continue." : "No network addresses available yet."}
          </p>
        </div>
      </div>
    </div>
  )
}
