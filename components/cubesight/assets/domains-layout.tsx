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
  Monitor,
  MoreHorizontal,
  Plus,
  Search,
  Shield,
  Tag,
  Trash2,
  X,
} from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import { cn } from "@/lib/utils"
import type { useRouter } from "next/navigation"

/** Outer card shell — detail sections, switch panel */
export const DOMAINS_CARD = "rounded-xl border border-[#1e1e2e] bg-[#161621]"

/** Inner metric tiles inside the domain hero card */
export const DOMAINS_FACT_TILE =
  "rounded-xl border border-[#252836] bg-[#0D0D15]/50 p-4"

/** Inset input surface */
export const DOMAINS_INSET = "rounded-lg bg-[#0D0D15]/60"

const CHIP_COLORS = [
  "bg-[#7b61ff]",
  "bg-[#00c853]",
  "bg-[#00bcd4]",
  "bg-[#e91e63]",
  "bg-[#ffb300]",
  "bg-[#06b6d4]",
  "bg-[#8b5cf6]",
  "bg-[#f97316]",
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

function statusBadgeClass(status: string) {
  const normalized = status.toLowerCase()
  if (normalized.includes("active") || normalized.includes("ok") || normalized === "valid") {
    return "border-[#00c853]/40 bg-[#00c853]/10 text-[#00c853]"
  }
  if (normalized.includes("expired") || normalized === "high") {
    return "border-destructive/40 bg-destructive/10 text-destructive"
  }
  if (normalized.includes("monitor") || normalized.includes("medium") || normalized.includes("pending")) {
    return "border-[#ffb300]/40 bg-[#ffb300]/10 text-[#ffb300]"
  }
  return "border-border/70 bg-muted/30 text-muted-foreground"
}

function riskBadgeClass(risk: string) {
  if (risk === "High") return "border-destructive/40 bg-destructive/10 text-destructive"
  if (risk === "Medium") return "border-[#ffb300]/40 bg-[#ffb300]/10 text-[#ffb300]"
  return "border-[#7C3AED]/40 bg-[#7C3AED]/10 text-[#7C3AED]"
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
}: {
  selectedRows: AssetRow[]
  availableRows: AssetRow[]
  onRemove: (id: string) => void
  onAdd: (id: string) => void
  onClearAll: () => void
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
          <ChevronRight className="h-3.5 w-3.5 text-[#8b8fa3]" />
          <span className="text-sm text-white/90">
            {selectedRows.length} domain{selectedRows.length === 1 ? "" : "s"} selected
          </span>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {selectedRows.map((row, index) => (
            <span
              key={row.id}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-white",
                index === 0
                  ? "border border-[#7C3AED]/50 bg-[#7C3AED]/15"
                  : "border border-[#1e1e2e] bg-[#161621]/80",
              )}
            >
              <span className={cn("h-2 w-2 shrink-0 rounded-full", CHIP_COLORS[index % CHIP_COLORS.length])} />
              <span className="max-w-[140px] truncate">{row.name}</span>
              <button
                type="button"
                onClick={() => onRemove(row.id)}
                className="rounded p-0.5 text-[#8b8fa3] transition hover:text-white"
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
                  className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#1e1e2e] px-2.5 py-1 text-xs font-medium text-[#8b8fa3] transition hover:border-[#7C3AED]/40 hover:text-white"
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
            className="text-xs font-medium text-[#8b8fa3] transition hover:text-white"
          >
            Clear all
          </button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1 border-[#1e1e2e] bg-[#161621] text-xs text-white hover:bg-[#161621]/80"
            >
              Overview
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem>Summary view</DropdownMenuItem>
            <DropdownMenuItem>Comparison view</DropdownMenuItem>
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
        <h3 className="text-sm font-semibold text-white">Switch Domain</h3>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#8b8fa3] transition hover:text-white"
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
              "h-10 border border-[#252836] pr-9 pl-3 text-xs text-white placeholder:text-[#8b8fa3]",
            )}
          />
          <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8b8fa3]" />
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
                    ? "mb-1 rounded-xl border border-[#7C3AED] bg-[#7C3AED]/10 px-3"
                    : cn("px-1", !isLast && "border-b border-[#1e1e2e]"),
                )}
              >
                <span
                  className={cn("h-2.5 w-2.5 shrink-0 rounded-full", CHIP_COLORS[index % CHIP_COLORS.length])}
                />
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-white">{row.name}</span>
                  {lastSeen !== "—" && (
                    <span className="mt-0.5 block text-[11px] text-[#8b8fa3]">Last seen {lastSeen}</span>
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
                {isFocused && <Check className="h-4 w-4 shrink-0 text-white" strokeWidth={2.5} />}
              </button>
            )
          })}
        </div>
      </div>

      {rows.length > 1 && (
        <div className="shrink-0 p-4 pt-2">
          <button
            type="button"
            onClick={onCompareAll}
            className="group flex w-full items-center gap-3 rounded-xl border border-[#1e1e2e] bg-[#0D0D15]/50 px-3 py-3 text-left transition hover:border-[#7C3AED]/40"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#7C3AED]/20">
              <GitCompare className="h-4 w-4 text-[#7C3AED]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#7C3AED]">
                Compare All {rows.length} Domain{rows.length === 1 ? "" : "s"}
              </p>
              <p className="text-[11px] text-[#8b8fa3]">View side-by-side comparison</p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#7C3AED]/60 transition group-hover:text-[#7C3AED]" />
          </button>
        </div>
      )}
    </aside>
  )
}

export function DomainHeroCard({
  row,
  canSelect,
  isSelected,
  onToggleSelection,
  canEdit,
  canDelete,
  canRequestRemoval,
  onDeleteClick,
  onRequestRemovalClick,
  router,
  rowOrganizationId,
}: {
  row: AssetRow
  canSelect?: boolean
  isSelected?: boolean
  onToggleSelection?: (assetId: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  router?: ReturnType<typeof useRouter>
  rowOrganizationId?: number
}) {
  const organization = row.organization as string | undefined
  const ipAddress = row.ipAddress as string | undefined
  const dnsProvider = row.dnsProvider as string | undefined
  const tld = row.tld as string | undefined
  const firstSeen = row.firstSeen as string | undefined
  const lastSeen = row.lastSeen as string | undefined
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
    { label: "DNS Provider", value: (dnsProvider || primaryNs)?.trim() || "—", icon: Globe, mono: true },
    { label: "First Seen", value: firstSeen ? formatDate(firstSeen) : "—", icon: Calendar },
    { label: "Last Seen", value: lastSeen ? formatDate(lastSeen) : "—", icon: Calendar },
    { label: "TLD", value: tld ? `.${tld}` : "—", icon: Tag },
  ]

  const subtitleParts = [tld ? `.${tld}` : null, lastSeen ? `Last seen ${formatDate(lastSeen)}` : null].filter(Boolean)

  return (
    <div className={cn(DOMAINS_CARD, "p-5 sm:p-6")}>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#1e1e2e]">
            <Globe className="h-7 w-7 text-white/80" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <Badge variant="outline" className={cn("h-6 px-2.5 text-xs font-medium", statusDisplay ? statusBadgeClass(statusDisplay) : "border-[#252836] bg-[#1e1e2e] text-[#8b8fa3]")}>
                {statusDisplay ?? "Unknown"}
              </Badge>
              {row.risk && (
                <Badge variant="outline" className={cn("h-6 gap-1 px-2.5 text-xs font-medium", riskBadgeClass(row.risk))}>
                  <Shield className="h-3 w-3" />
                  {row.risk} Risk
                </Badge>
              )}
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white">{row.name}</h2>
            {subtitleParts.length > 0 && (
              <p className="mt-0.5 text-sm text-[#8b8fa3]">{subtitleParts.join(" · ")}</p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {canSelect && onToggleSelection && (
            <label className="flex items-center gap-1.5 text-[10px] text-[#8b8fa3] lg:hidden">
              <Checkbox checked={isSelected} onCheckedChange={() => onToggleSelection(row.id)} />
              Select
            </label>
          )}
          <Button
            variant="outline"
            size="sm"
            className="h-9 gap-2 border-[#252836] bg-[#1e1e2e] px-3 text-xs text-white hover:bg-[#252836]"
          >
            <BarChart3 className="h-3.5 w-3.5 text-[#8b8fa3]" />
            View comparison
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          </Button>
          {(canEdit || canDelete || canRequestRemoval) && router && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9 text-[#8b8fa3] hover:text-white">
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

      {/* 3×2 sub-card grid inside the hero card */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {facts.map((fact) => {
          const Icon = fact.icon
          const isEmpty = fact.value === "—"
          return (
            <div key={fact.label} className={DOMAINS_FACT_TILE}>
              <div className="mb-2.5 flex items-center gap-2">
                <Icon className="h-3.5 w-3.5 shrink-0 text-[#8b8fa3]" />
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8b8fa3]">{fact.label}</p>
              </div>
              <p
                className={cn(
                  "font-semibold leading-snug text-white",
                  isEmpty && "text-[#8b8fa3]",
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
