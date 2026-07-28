"use client"

import React, { useMemo, useState } from "react"
import {
  BarChart3,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Edit,
  GitCompare,
  Globe,
  Loader2,
  Monitor,
  MoreHorizontal,
  PanelRightOpen,
  Plus,
  Scan,
  Search,
  Shield,
  Tag,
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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { riskBadgeClass, statusBadgeClass } from "@/lib/asset-theme"
import { cn } from "@/lib/utils"
import type { useRouter } from "next/navigation"

/** Shared card shell — matches ASSET_PANEL_CLASS on the assets page */
export const ASSET_CARD_CLASS = "rounded-xl border border-border/70 bg-card/70 shadow-sm"

/** Inner metric tiles inside the domain hero card */
export const ASSET_FACT_TILE_CLASS = "rounded-xl border border-border/60 bg-muted/25 p-4"

/** Inset input / nested surface */
export const ASSET_INSET_CLASS = "rounded-lg border border-border/60 bg-muted/30"

/** @deprecated use ASSET_CARD_CLASS */
export const DOMAINS_CARD = ASSET_CARD_CLASS

/** @deprecated use ASSET_FACT_TILE_CLASS */
export const DOMAINS_FACT_TILE = ASSET_FACT_TILE_CLASS

/** @deprecated use ASSET_INSET_CLASS */
export const DOMAINS_INSET = ASSET_INSET_CLASS

const CHIP_COLORS = [
  "bg-[#7c5bc8]",
  "bg-primary",
  "bg-[#8c70d2]",
  "bg-[#362766]",
  "bg-[#a78bfa]",
  "bg-[#8c70d2]",
  "bg-primary",
  "bg-[#a78bfa]",
]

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

function getDomainStatusDisplay(row: AssetRow): string | null {
  const domainStatus = row.domainStatus as string | undefined
  if (domainStatus) {
    const first = domainStatus.split(",")[0].trim()
    const normalized = first.toLowerCase()
    if (normalized.includes("active") || normalized.includes("ok")) return "Active"
    if (normalized.includes("expired")) return "Expired"
    if (normalized.includes("pending")) return "Pending"
    return first
  }
  const expiryStatus = row.expiryStatus as string | undefined
  if (expiryStatus) return expiryStatus
  return row.status || null
}

export function DomainsTopBar({
  selectedRows,
  availableRows,
  onRemove,
  onAdd,
  onClearAll,
  viewMode = "summary",
  onViewModeChange,
  sidebarOpen = true,
  onOpenSidebar,
}: {
  selectedRows: AssetRow[]
  availableRows: AssetRow[]
  onRemove: (id: string) => void
  onAdd: (id: string) => void
  onClearAll: () => void
  viewMode?: "summary" | "comparison"
  onViewModeChange?: (mode: "summary" | "comparison") => void
  sidebarOpen?: boolean
  onOpenSidebar?: () => void
}) {
  const [addOpen, setAddOpen] = useState(false)
  const [addSearch, setAddSearch] = useState("")

  const selectedIds = new Set(selectedRows.map((r) => r.id))
  const addableRows = availableRows.filter((r) => !selectedIds.has(r.id))
  const filteredAddable = addSearch.trim()
    ? addableRows.filter((r) => r.name.toLowerCase().includes(addSearch.toLowerCase()))
    : addableRows

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-0.5">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
        <div className="flex shrink-0 items-center gap-1">
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-sm text-foreground/90">
            {selectedRows.length} domain{selectedRows.length === 1 ? "" : "s"} selected
          </span>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {selectedRows.map((row, index) => (
            <span
              key={row.id}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-foreground",
                index === 0
                  ? "border border-primary/50 bg-primary/15"
                  : "border border-border/70 bg-card/80",
              )}
            >
              <span className={cn("h-2 w-2 shrink-0 rounded-full", CHIP_COLORS[index % CHIP_COLORS.length])} />
              <span className="max-w-[140px] truncate">{row.name}</span>
              <button
                type="button"
                onClick={() => onRemove(row.id)}
                className="rounded p-0.5 text-muted-foreground transition hover:text-foreground"
                aria-label={`Remove ${row.name}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {addableRows.length > 0 && (
            <Popover open={addOpen} onOpenChange={setAddOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-lg border border-dashed border-border/70 px-2.5 py-1 text-xs font-medium text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
                >
                  <Plus className="h-3 w-3" />
                  Add more
                  <ChevronDown className="h-3 w-3 opacity-60" />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-72 p-0" align="start">
                <div className="border-b border-border/60 p-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search domains..."
                      value={addSearch}
                      onChange={(e) => setAddSearch(e.target.value)}
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                </div>
                <div className="max-h-48 overflow-y-auto p-1">
                  {filteredAddable.length === 0 ? (
                    <p className="px-2 py-3 text-center text-xs text-muted-foreground">No domains available</p>
                  ) : (
                    filteredAddable.slice(0, 50).map((row) => (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => {
                          onAdd(row.id)
                          setAddSearch("")
                          setAddOpen(false)
                        }}
                        className="flex w-full items-center rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted/40"
                      >
                        {row.name}
                      </button>
                    ))
                  )}
                </div>
              </PopoverContent>
            </Popover>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {selectedRows.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs font-medium text-muted-foreground transition hover:text-foreground"
          >
            Clear all
          </button>
        )}
        {!sidebarOpen && selectedRows.length > 0 && onOpenSidebar && (
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/70 bg-card text-xs text-foreground hover:bg-card/80"
            onClick={onOpenSidebar}
          >
            <PanelRightOpen className="h-3.5 w-3.5" />
            Switch domain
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
              Summary view
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onViewModeChange?.("comparison")}
              disabled={selectedRows.length < 2}
              className={viewMode === "comparison" ? "bg-muted/50" : undefined}
            >
              Comparison view
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}

export function DomainsSwitchSidebar({
  rows,
  focusedId,
  onFocus,
  onClose,
  onCompareAll,
}: {
  rows: AssetRow[]
  focusedId: string | null
  onFocus: (id: string) => void
  onClose?: () => void
  onCompareAll?: () => void
}) {
  const [search, setSearch] = useState("")

  const filteredRows = useMemo(() => {
    if (!search.trim()) return rows
    const q = search.toLowerCase()
    return rows.filter((r) => r.name.toLowerCase().includes(q))
  }, [rows, search])

  return (
    <aside className={cn(DOMAINS_CARD, "flex min-h-[480px] w-full flex-col overflow-hidden lg:min-h-[calc(100vh-10rem)]")}>
      <div className="flex shrink-0 items-center justify-between px-4 py-4">
        <h3 className="text-sm font-semibold text-foreground">Switch Domain</h3>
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

      <div className="px-4 pb-3">
        <div className="relative">
          <Input
            placeholder="Search domains..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={cn(
              DOMAINS_INSET,
              "h-10 border border-border/60 pr-9 pl-3 text-xs text-foreground placeholder:text-muted-foreground",
            )}
          />
          <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>

      <div className="min-h-[200px] flex-1 overflow-y-auto px-3">
        <div className="flex flex-col">
          {filteredRows.map((row, index) => {
            const isFocused = focusedId === row.id
            const lastSeen = formatDate(row.lastSeen as string | undefined)
            const isLast = index === filteredRows.length - 1

            return (
              <button
                key={row.id}
                type="button"
                onClick={() => onFocus(row.id)}
                className={cn(
                  "flex w-full items-center gap-2.5 py-3 text-left transition",
                  isFocused
                    ? "mb-1 rounded-xl border border-primary bg-primary/10 px-3"
                    : cn("px-1", !isLast && "border-b border-border/70"),
                )}
              >
                <span
                  className={cn("h-2.5 w-2.5 shrink-0 rounded-full", CHIP_COLORS[index % CHIP_COLORS.length])}
                />
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-foreground">{row.name}</span>
                  {lastSeen !== "—" && (
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">Last seen {lastSeen}</span>
                  )}
                </div>
                {row.risk && (
                  <Badge
                    variant="outline"
                    className={cn("h-5 shrink-0 px-2 text-[10px] font-medium", riskBadgeClass(row.risk))}
                  >
                    {row.risk} Risk
                  </Badge>
                )}
                {isFocused && <Check className="h-4 w-4 shrink-0 text-foreground" strokeWidth={2.5} />}
              </button>
            )
          })}
        </div>
      </div>

      {onCompareAll && (
        <div className="shrink-0 p-4 pt-2">
          <button
            type="button"
            onClick={onCompareAll}
            disabled={rows.length < 2}
            className="group flex w-full items-center gap-3 rounded-xl border border-border/70 bg-muted/30 px-3 py-3 text-left transition hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/20">
              <GitCompare className="h-4 w-4 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-primary">
                {rows.length >= 2
                  ? `Compare All ${rows.length} Domain${rows.length === 1 ? "" : "s"}`
                  : "Select domains to compare"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {rows.length >= 2 ? "View side-by-side comparison" : "Need at least 2 domains"}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-primary/60 transition group-hover:text-primary" />
          </button>
        </div>
      )}
    </aside>
  )
}

export function DomainHeroCard({
  row,
  canEdit,
  canDelete,
  canRequestRemoval,
  onDeleteClick,
  onRequestRemovalClick,
  onViewComparison,
  onEnrichDomain,
  isEnriching,
  enrichingDomainName,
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
  onEnrichDomain?: (domainName: string, rowOrganizationId?: number) => void
  isEnriching?: boolean
  enrichingDomainName?: string | null
  router?: ReturnType<typeof useRouter>
  rowOrganizationId?: number
}) {
  const organization = row.organization as string | undefined
  const ipAddress = row.ipAddress as string | undefined
  const dnsProvider = row.dnsProvider as string | undefined
  const tld = row.tld as string | undefined
  const firstSeen = row.firstSeen as string | undefined
  const lastSeen = row.lastSeen as string | undefined
  const registrar = row.registrar as string | undefined
  const scanStatus = row.scanStatus as string | undefined
  const tagName = (row.tagName as string | undefined) || (row.tag as string | undefined)
  const easmAssetScore =
    typeof row.easmAssetScore === "number"
      ? row.easmAssetScore
      : row.easmAssetScore != null && row.easmAssetScore !== ""
        ? Number(row.easmAssetScore)
        : null
  const enrichmentTagDetails = Array.isArray(row.enrichmentTagDetails)
    ? (row.enrichmentTagDetails as { key: string; name: string; value?: boolean; evidence?: string }[])
    : []
  const statusDisplay = getDomainStatusDisplay(row)

  const nameservers = Array.isArray(row.nameservers) ? row.nameservers.map(String) : []
  const primaryNs = nameservers[0]

  const facts: {
    label: string
    value: string
    icon: React.ComponentType<{ className?: string }>
    mono?: boolean
  }[] = [
    { label: "Organization", value: organization?.trim() || "—", icon: Building2 },
    { label: "IP Address", value: ipAddress?.trim() || "—", icon: Monitor, mono: true },
    { label: "Registrar", value: registrar?.trim() || "—", icon: Building2 },
    { label: "DNS Provider", value: (dnsProvider || primaryNs)?.trim() || "—", icon: Globe, mono: true },
    { label: "First Seen", value: firstSeen ? formatDate(firstSeen) : "—", icon: Calendar },
    { label: "Last Seen", value: lastSeen ? formatDate(lastSeen) : "—", icon: Calendar },
    {
      label: "EASM Score",
      value: easmAssetScore != null && !Number.isNaN(easmAssetScore) ? String(easmAssetScore) : "—",
      icon: Shield,
    },
    { label: "TLD", value: tld ? `.${tld}` : "—", icon: Tag },
  ]

  const subtitleParts = [
    tagName || null,
    tld ? `.${tld}` : null,
    lastSeen ? `Last seen ${formatDate(lastSeen)}` : null,
  ].filter(Boolean)

  return (
    <div className={cn(DOMAINS_CARD, "p-5 sm:p-6")}>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-muted">
            <Globe className="h-7 w-7 text-foreground/80" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <Badge variant="outline" className={cn("h-6 px-2.5 text-xs font-medium", statusDisplay ? statusBadgeClass(statusDisplay) : "border-border/70 bg-muted text-muted-foreground")}>
                {statusDisplay ?? "Unknown"}
              </Badge>
              {tagName && (
                <Badge variant="outline" className="h-6 gap-1 border-primary/40 bg-primary/10 px-2.5 text-xs font-medium text-primary">
                  <Tag className="h-3 w-3" />
                  {tagName}
                </Badge>
              )}
              {scanStatus && (
                <Badge variant="outline" className="h-6 px-2.5 text-xs font-medium border-border/70 bg-muted/40 text-muted-foreground">
                  Scan: {scanStatus}
                </Badge>
              )}
              {row.risk && (
                <Badge variant="outline" className={cn("h-6 gap-1 px-2.5 text-xs font-medium", riskBadgeClass(row.risk))}>
                  <Shield className="h-3 w-3" />
                  {row.risk} Risk
                </Badge>
              )}
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">{row.name}</h2>
            {subtitleParts.length > 0 && (
              <p className="mt-0.5 text-sm text-muted-foreground">{subtitleParts.join(" · ")}</p>
            )}
            {enrichmentTagDetails.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {enrichmentTagDetails.slice(0, 8).map((tag) => (
                  <Badge
                    key={tag.key}
                    variant="outline"
                    title={tag.evidence || tag.name}
                    className={cn(
                      "h-5 max-w-[180px] truncate px-2 text-[10px] font-medium",
                      tag.value === false
                        ? "border-border/70 bg-muted/30 text-muted-foreground"
                        : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
                    )}
                  >
                    {tag.name}
                  </Badge>
                ))}
                {enrichmentTagDetails.length > 8 && (
                  <Badge variant="outline" className="h-5 px-2 text-[10px] text-muted-foreground">
                    +{enrichmentTagDetails.length - 8} more
                  </Badge>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {onViewComparison && (
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-2 border-border/70 bg-muted px-3 text-xs text-foreground hover:bg-muted/80"
              onClick={onViewComparison}
            >
              <BarChart3 className="h-3.5 w-3.5 text-muted-foreground" />
              View comparison
            </Button>
          )}
          {onEnrichDomain && (
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-2 border-border/70 bg-muted px-3 text-xs text-foreground hover:bg-muted/80"
              disabled={Boolean(isEnriching)}
              onClick={() => onEnrichDomain(row.name, rowOrganizationId)}
            >
              {isEnriching && enrichingDomainName === row.name ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
              ) : (
                <Scan className="h-3.5 w-3.5 text-muted-foreground" />
              )}
              {isEnriching && enrichingDomainName === row.name ? "Enriching…" : "Enrich domain"}
            </Button>
          )}
          {(canEdit || canDelete || canRequestRemoval) && router && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-foreground">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canEdit && (
                  <DropdownMenuItem onClick={() => router.push(`/cubesight/assets/${row.id}/edit?type=domains`)}>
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
                  <DropdownMenuItem onClick={() => onDeleteClick(row.id, row.name)} className="text-destructive focus:text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Fact tiles */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {facts.map((fact) => {
          const Icon = fact.icon
          const isEmpty = fact.value === "—"
          return (
            <div key={fact.label} className={DOMAINS_FACT_TILE}>
              <div className="mb-2.5 flex items-center gap-2">
                <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{fact.label}</p>
              </div>
              <p
                className={cn(
                  "font-semibold leading-snug text-foreground",
                  isEmpty && "text-muted-foreground",
                  !isEmpty && fact.mono && "break-all font-mono text-xs",
                  !isEmpty && !fact.mono && "text-sm",
                )}
              >
                {fact.value}
              </p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
