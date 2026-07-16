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
  MoreHorizontal,
  PanelRightOpen,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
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

export const CERT_CARD_CLASS = ASSET_CARD_CLASS
export type CertSwitchFilterDef = HostSwitchFilterDef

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

function arr(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((entry) => String(entry).trim()).filter(Boolean)
}

export function formatCertRelativeTime(dateString: string | null | undefined): string {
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

export function getCertIssuer(row: AssetRow): string {
  return str((row as { issuer?: string }).issuer) || "—"
}

export function getCertValidationType(row: AssetRow): string {
  return str((row as { validationType?: string }).validationType).toUpperCase()
}

export function getCertFingerprint(row: AssetRow): string {
  return str((row as { fingerprintSha256?: string }).fingerprintSha256)
}

export function getCertSerial(row: AssetRow): string {
  return str((row as { serialNumber?: string }).serialNumber)
}

export function getCertSignature(row: AssetRow): string {
  return str((row as { signatureAlgorithm?: string }).signatureAlgorithm) || "—"
}

export function getCertCipher(row: AssetRow): string {
  return str((row as { cipher?: string }).cipher) || "—"
}

export function getCertTlsVersion(row: AssetRow): string {
  return str((row as { tlsVersion?: string }).tlsVersion) || "—"
}

export function getCertSanDns(row: AssetRow): string[] {
  return arr((row as { sanDns?: unknown }).sanDns)
}

export function getCertAssociatedDomains(row: AssetRow): string[] {
  return arr((row as { associatedDomains?: unknown }).associatedDomains)
}

export function getCertAssociatedHostnames(row: AssetRow): string[] {
  return arr((row as { associatedHostnames?: unknown }).associatedHostnames)
}

export function getCertDiscoverySources(row: AssetRow): string[] {
  return arr((row as { discoverySources?: unknown }).discoverySources)
}

export function getCertDaysUntilExpiry(row: AssetRow): number | null {
  const raw = (row as { daysUntilExpiry?: number | null }).daysUntilExpiry
  return typeof raw === "number" && !Number.isNaN(raw) ? raw : null
}

export function getCertIsSelfSigned(row: AssetRow): boolean | null {
  const value = (row as { isSelfSigned?: boolean | null }).isSelfSigned
  return typeof value === "boolean" ? value : null
}

export function truncateFingerprint(value: string, head = 10, tail = 8): string {
  if (!value) return "—"
  if (value.length <= head + tail + 1) return value
  return `${value.slice(0, head)}…${value.slice(-tail)}`
}

export function getCertExpiryLabel(row: AssetRow): string {
  const days = getCertDaysUntilExpiry(row)
  if (days == null) {
    const validTo = str((row as { validTo?: string }).validTo) || str((row as { expiry?: string }).expiry)
    return validTo || "—"
  }
  if (days < 0) return `Expired ${Math.abs(days)}d ago`
  if (days === 0) return "Expires today"
  if (days === 1) return "Expires in 1 day"
  return `Expires in ${days} days`
}

function statusBadgeClass(status: string) {
  const normalized = status.toLowerCase()
  if (normalized === "valid") return "border-chart-3/40 bg-chart-3/10 text-chart-3"
  if (normalized.includes("expiring")) return "border-chart-4/40 bg-chart-4/10 text-chart-4"
  if (normalized.includes("expired")) return "border-destructive/40 bg-destructive/10 text-destructive"
  return "border-border/70 bg-muted/30 text-muted-foreground"
}

function riskBadgeClass(risk: string) {
  if (risk === "High") return "border-destructive/40 bg-destructive/10 text-destructive"
  if (risk === "Medium") return "border-chart-4/40 bg-chart-4/10 text-chart-4"
  return "border-primary/40 bg-primary/10 text-primary"
}

function validationBadgeClass(type: string) {
  if (type === "EV") return "border-chart-3/40 bg-chart-3/10 text-chart-3"
  if (type === "OV") return "border-chart-1/40 bg-chart-1/10 text-chart-1"
  if (type === "DV") return "border-chart-4/40 bg-chart-4/10 text-chart-4"
  return "border-border/70 bg-muted/30 text-muted-foreground"
}

function CertValidityBar({ row }: { row: AssetRow }) {
  const validFrom = str((row as { validFrom?: string }).validFrom)
  const validTo = str((row as { validTo?: string }).validTo) || str((row as { expiry?: string }).expiry)
  if (!validFrom || !validTo) return null

  const start = new Date(validFrom).getTime()
  const end = new Date(validTo).getTime()
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return null

  const now = Date.now()
  const progress = Math.max(0, Math.min(1, (now - start) / (end - start)))
  const days = getCertDaysUntilExpiry(row)
  const tone =
    days != null && days < 0
      ? "bg-destructive"
      : days != null && days < 30
        ? "bg-chart-4"
        : "bg-chart-3"

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
        <span className="font-mono">{validFrom}</span>
        <span className="font-medium text-foreground/80">{getCertExpiryLabel(row)}</span>
        <span className="font-mono">{validTo}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted/50">
        <div className={cn("h-full rounded-full transition-all", tone)} style={{ width: `${progress * 100}%` }} />
      </div>
    </div>
  )
}

export function CertsTlsInsights({ rows }: { rows: AssetRow[] }) {
  const insights = useMemo(() => {
    let valid = 0
    let expiring = 0
    let expired = 0
    let selfSigned = 0
    const issuers = new Map<string, number>()
    const validations = new Map<string, number>()

    for (const row of rows) {
      const status = str(row.status).toLowerCase()
      if (status === "valid") valid += 1
      else if (status.includes("expiring")) expiring += 1
      else if (status.includes("expired") || (row as { isExpired?: boolean }).isExpired) expired += 1

      if (getCertIsSelfSigned(row) === true) selfSigned += 1

      const issuer = getCertIssuer(row)
      if (issuer !== "—") issuers.set(issuer, (issuers.get(issuer) || 0) + 1)

      const validation = getCertValidationType(row)
      if (validation) validations.set(validation, (validations.get(validation) || 0) + 1)
    }

    return {
      valid,
      expiring,
      expired,
      selfSigned,
      topIssuers: [...issuers.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4),
      topValidations: [...validations.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4),
    }
  }, [rows])

  if (rows.length === 0) return null

  return (
    <div className={cn(CERT_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/60 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-chart-4/30 bg-chart-4/10">
            <ShieldCheck className="h-4 w-4 text-chart-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">TLS posture</h3>
            <p className="text-[11px] text-muted-foreground">
              Validity, validation type, and issuers across {rows.length} certificate
              {rows.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:p-5">
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Valid</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-3">{insights.valid}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Expiring</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-chart-4">{insights.expiring}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Expired</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-destructive">{insights.expired}</p>
        </div>
        <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Self-signed</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-amber-300">{insights.selfSigned}</p>
        </div>
      </div>
      {(insights.topIssuers.length > 0 || insights.topValidations.length > 0) && (
        <div className="grid grid-cols-1 gap-3 border-t border-border/60 px-4 py-4 sm:grid-cols-2 sm:px-5">
          {insights.topValidations.length > 0 && (
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Validation types
              </p>
              <div className="flex flex-wrap gap-1.5">
                {insights.topValidations.map(([type, count]) => (
                  <Badge
                    key={type}
                    variant="outline"
                    className={cn("h-6 px-2 text-[11px]", validationBadgeClass(type))}
                  >
                    {type}
                    <span className="ml-1 tabular-nums opacity-80">{count}</span>
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {insights.topIssuers.length > 0 && (
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Top issuers
              </p>
              <div className="flex flex-wrap gap-1.5">
                {insights.topIssuers.map(([issuer, count]) => (
                  <Badge
                    key={issuer}
                    variant="outline"
                    className="h-6 max-w-[200px] truncate border-chart-4/35 bg-chart-4/10 px-2 text-[11px] text-foreground"
                  >
                    {issuer}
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

export function CertsFilterBar({
  searchQuery,
  onSearchQueryChange,
  searchPlaceholder = "Search certificate, issuer, expiry...",
  filters,
  contextFilters,
  onContextFilterChange,
  onClearContextFilters,
}: {
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  filters: CertSwitchFilterDef[]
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
              "h-9 min-w-0 flex-1 border-border/70 bg-background/80 focus-visible:ring-chart-4/40",
            )}
          />
          <Button
            type="button"
            variant="outline"
            aria-label="Search certificates"
            className="h-9 shrink-0 border-border/70 bg-card/80 px-3 hover:bg-card"
          >
            <Search className="h-4 w-4 text-chart-4" />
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

export function CertsTopBar({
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
              ? `${totalCount} of ${browseCount} certificate${browseCount === 1 ? "" : "s"}`
              : `${browseCount} certificate${browseCount === 1 ? "" : "s"}`}
          </span>
        </div>
        {focusedName && viewMode === "summary" && (
          <span className="inline-flex max-w-[min(100%,320px)] items-center gap-1.5 rounded-lg border border-chart-4/50 bg-chart-4/15 px-2.5 py-1 font-mono text-xs font-medium text-foreground">
            <span className={cn("h-2 w-2 shrink-0 rounded-full", CHIP_COLORS[4])} />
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

export function CertsSwitchSidebar({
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
        getCertIssuer(r).toLowerCase().includes(q) ||
        getCertFingerprint(r).toLowerCase().includes(q) ||
        getCertValidationType(r).toLowerCase().includes(q),
    )
  }, [rows, search])

  const selectedCount = selectedCompareIds?.size ?? 0

  return (
    <div className={cn(CERT_CARD_CLASS, "flex w-full flex-col overflow-hidden")}>
      <div className="flex shrink-0 items-center justify-between px-4 py-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Certificate inventory</h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {filteredRows.length} certificate{filteredRows.length === 1 ? "" : "s"}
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
            placeholder="Search certificates..."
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
            <p className="py-8 text-center text-xs text-muted-foreground">No certificates match your search.</p>
          ) : (
            filteredRows.map((row, index) => {
              const issuer = getCertIssuer(row)
              const validation = getCertValidationType(row)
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
                      ? "mb-1 rounded-xl border border-chart-4/50 bg-chart-4/10"
                      : cn("px-1", !isLast && "border-b border-border/70"),
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                      isSelected
                        ? "border-chart-4 bg-chart-4 text-primary-foreground"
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
                      {issuer !== "—" ? <span className="truncate">{issuer}</span> : null}
                      {validation ? <span>{validation}</span> : null}
                      <span>{getCertExpiryLabel(row)}</span>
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
                ? "border-chart-4/40 bg-chart-4/10 hover:border-chart-4/60 hover:bg-chart-4/15"
                : "cursor-not-allowed border-border/60 bg-muted/20 opacity-60",
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-chart-4/30 bg-chart-4/15">
              <GitCompare className="h-3.5 w-3.5 text-chart-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-foreground">Compare certificates</p>
              <p className="text-[11px] text-muted-foreground">
                {selectedCount >= 2 ? "View side-by-side comparison" : "Choose at least 2 certificates"}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-chart-4/60 transition group-hover:text-chart-4" />
          </button>
        </div>
      )}
    </div>
  )
}

export function CertSummaryCard({
  row,
  href,
  isFocused,
}: {
  row: AssetRow
  href: string
  isFocused?: boolean
}) {
  const status = str(row.status) || "Unknown"
  const issuer = getCertIssuer(row)
  const validation = getCertValidationType(row)
  const fingerprint = getCertFingerprint(row)
  const sanCount = getCertSanDns(row).length
  const selfSigned = getCertIsSelfSigned(row)
  const tagName = str(row.tagName) || str(row.tag)
  const lastSeen = str(row.lastSeen)
  const subjectOrg = str((row as { subjectOrg?: string }).subjectOrg)

  return (
    <Link
      href={href}
      className={cn(
        CERT_CARD_CLASS,
        "group block overflow-hidden transition hover:border-chart-4/50 hover:shadow-md",
        isFocused && "border-chart-4/50 ring-1 ring-chart-4/30",
      )}
    >
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-chart-4/30 bg-linear-to-br from-chart-4/20 to-chart-4/5">
            <ShieldCheck className="h-5 w-5 text-chart-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", statusBadgeClass(status))}>
                {status}
              </Badge>
              {validation && (
                <Badge
                  variant="outline"
                  className={cn("h-5 px-2 text-[10px] font-medium", validationBadgeClass(validation))}
                >
                  {validation}
                </Badge>
              )}
              {selfSigned === true && (
                <Badge
                  variant="outline"
                  className="h-5 border-amber-500/40 bg-amber-500/10 px-2 text-[10px] font-medium text-amber-300"
                >
                  Self-signed
                </Badge>
              )}
              {tagName && (
                <Badge
                  variant="outline"
                  className="h-5 gap-1 border-chart-4/40 bg-chart-4/10 px-2 text-[10px] font-medium text-chart-4"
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
            <h2 className="break-all font-mono text-lg font-bold tracking-tight text-foreground group-hover:text-chart-4">
              {row.name}
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {[issuer !== "—" ? issuer : null, subjectOrg || null, lastSeen ? `Seen ${formatCertRelativeTime(lastSeen)}` : null]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>

        <CertValidityBar row={row} />

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          {fingerprint && (
            <span className="inline-flex max-w-full items-center gap-1 rounded-lg border border-border/60 bg-muted/20 px-2 py-1 font-mono text-foreground/90">
              SHA-256 {truncateFingerprint(fingerprint)}
            </span>
          )}
          {sanCount > 0 && (
            <span className="rounded-lg border border-border/60 bg-muted/20 px-2 py-1">
              {sanCount} SAN{sanCount === 1 ? "" : "s"}
            </span>
          )}
          {getCertSignature(row) !== "—" && (
            <span className="truncate rounded-lg border border-border/60 bg-muted/20 px-2 py-1">
              {getCertSignature(row)}
            </span>
          )}
          <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-chart-4 opacity-80 transition group-hover:opacity-100">
            Inspect certificate
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  )
}

export function CertHeroCard({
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
    targetType: "hosts" | "ips" | "portsServices" | "domains" | "certificates",
    filterKey: string,
    value: string,
  ) => void
  router?: ReturnType<typeof useRouter>
  rowOrganizationId?: number
}) {
  const status = str(row.status) || "Unknown"
  const issuer = getCertIssuer(row)
  const validation = getCertValidationType(row)
  const fingerprint = getCertFingerprint(row)
  const selfSigned = getCertIsSelfSigned(row)
  const tagName = str(row.tagName) || str(row.tag)
  const sanCount = getCertSanDns(row).length
  const sources = getCertDiscoverySources(row)

  return (
    <div className={cn(CERT_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-chart-4/20 bg-linear-to-r from-chart-4/10 via-chart-4/5 to-transparent px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-chart-4/30 bg-chart-4/15">
              {(row as { isExpired?: boolean }).isExpired ? (
                <ShieldAlert className="h-7 w-7 text-destructive" />
              ) : (
                <ShieldCheck className="h-7 w-7 text-chart-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", statusBadgeClass(status))}>
                  {status}
                </Badge>
                {validation && (
                  <Badge
                    variant="outline"
                    className={cn("h-5 px-2 text-[10px] font-medium", validationBadgeClass(validation))}
                  >
                    {validation}
                  </Badge>
                )}
                {selfSigned === true && (
                  <Badge
                    variant="outline"
                    className="h-5 border-amber-500/40 bg-amber-500/10 px-2 text-[10px] font-medium text-amber-300"
                  >
                    Self-signed
                  </Badge>
                )}
                {tagName && (
                  <Badge
                    variant="outline"
                    className="h-5 gap-1 border-chart-4/40 bg-chart-4/10 px-2 text-[10px] font-medium text-chart-4"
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
                {[issuer !== "—" ? issuer : null, row.organization].filter(Boolean).join(" · ")}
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
                      onClick={() => router.push(`/cubesight/assets/${row.id}/edit?type=certificates`)}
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
        <CertValidityBar row={row} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">SANs</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{sanCount}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">TLS</p>
            <p className="mt-1 truncate text-sm font-semibold">{getCertTlsVersion(row)}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Cipher</p>
            <p className="mt-1 truncate text-sm font-semibold">{getCertCipher(row)}</p>
          </div>
          <div className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Sources</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{sources.length}</p>
          </div>
        </div>
        {fingerprint && (
          <div className="rounded-xl border border-border/60 bg-muted/15 px-3 py-2.5">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Fingerprint SHA-256
            </p>
            <p className="break-all font-mono text-[11px] leading-relaxed text-foreground/85">{fingerprint}</p>
          </div>
        )}
      </div>
    </div>
  )
}

export function CertsEmptyState({ hasFilters }: { hasFilters?: boolean }) {
  return (
    <div className={cn(CERT_CARD_CLASS, "py-16 text-center")}>
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-chart-4/10">
          <ShieldCheck className="h-5 w-5 text-chart-4" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">
            {hasFilters ? "No certificates match this view" : "No certificates found"}
          </p>
          <p className="text-xs text-muted-foreground">
            {hasFilters
              ? "Adjust filters or search to continue."
              : "No certificate assets available yet."}
          </p>
        </div>
      </div>
    </div>
  )
}
