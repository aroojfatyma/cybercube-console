"use client"

import React, { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Edit,
  GitCompare,
  Globe,
  MapPin,
  Monitor,
  MoreHorizontal,
  Network,
  PanelRightOpen,
  Search,
  Server,
  Shield,
  Tag,
  Trash2,
  X,
} from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import {
  ASSET_CARD_CLASS,
  ASSET_FACT_TILE_CLASS,
  ASSET_INSET_CLASS,
} from "@/components/cubesight/assets/domains-layout"
import type { useRouter } from "next/navigation"

export const HOST_CARD_CLASS = ASSET_CARD_CLASS

export type HostSwitchFilterDef = {
  key: string
  label: string
  options: string[]
}

const HOST_FILTER_BUTTON_CLASS =
  "h-9 shrink-0 px-3 min-w-[88px] justify-between gap-1.5 border-border/70 bg-card/80 text-xs hover:bg-card"

export function HostFilterMultiSelect({
  label,
  options,
  selectedValues,
  onChange,
  buttonClassName,
}: {
  label: string
  options: string[]
  selectedValues: string[]
  onChange: (values: string[]) => void
  buttonClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const filteredOptions = useMemo(() => {
    if (!query.trim()) return options
    const token = query.trim().toLowerCase()
    return options.filter((option) => option.toLowerCase().includes(token))
  }, [options, query])

  const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues])

  const toggleValue = (value: string) => {
    if (selectedSet.has(value)) {
      onChange(selectedValues.filter((item) => item !== value))
      return
    }
    onChange([...selectedValues, value])
  }

  const clearSelection = (event: React.MouseEvent | React.KeyboardEvent) => {
    event.stopPropagation()
    onChange([])
  }

  const summary =
    selectedValues.length === 0
      ? label
      : selectedValues.length === 1
        ? selectedValues[0]
        : `${selectedValues[0]} +${selectedValues.length - 1}`

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(HOST_FILTER_BUTTON_CLASS, buttonClassName)}
        >
          <span className={cn("truncate text-left", selectedValues.length === 0 && "text-muted-foreground")}>
            {summary}
          </span>
          <div className="flex items-center gap-1">
            {selectedValues.length > 0 && (
              <span
                role="button"
                tabIndex={0}
                className="rounded-sm p-0.5 text-muted-foreground transition hover:text-foreground"
                onClick={clearSelection}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    clearSelection(event)
                  }
                }}
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          </div>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[260px] p-0">
        <Command>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder={`Search ${label.toLowerCase()}...`}
          />
          <CommandList>
            <CommandEmpty>No values found.</CommandEmpty>
            <CommandGroup>
              {filteredOptions.map((option) => (
                <CommandItem
                  key={option}
                  value={option}
                  onSelect={() => toggleValue(option)}
                  className="justify-between"
                >
                  <span className="truncate">{option}</span>
                  {selectedSet.has(option) && <Check className="h-4 w-4 text-primary" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export function HostsFilterBar({
  searchQuery,
  onSearchQueryChange,
  searchPlaceholder = "Search ...",
  filters,
  contextFilters,
  onContextFilterChange,
  onClearContextFilters,
}: {
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  filters: HostSwitchFilterDef[]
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
            aria-label="Search hostnames"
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

const CHIP_COLORS = [
  "bg-chart-1",
  "bg-chart-3",
  "bg-chart-2",
  "bg-chart-5",
  "bg-chart-4",
  "bg-primary",
  "bg-chart-4",
]

const PORT_CHIP_COLORS = [
  "border-sky-500/40 bg-sky-500/12 text-sky-200",
  "border-violet-500/40 bg-violet-500/12 text-violet-200",
  "border-fuchsia-500/40 bg-fuchsia-500/12 text-fuchsia-200",
  "border-amber-500/40 bg-amber-500/12 text-amber-200",
  "border-rose-500/40 bg-rose-500/12 text-rose-200",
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

export function formatRelativeTime(dateString: string | null | undefined): string {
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

function countRowEntries(list: unknown): number {
  return arr(list).filter((item) => item != null && item !== "").length
}

export function getHostPorts(row: AssetRow, portsByHostname?: Map<string, Set<string>>): string[] {
  const fromMap = portsByHostname?.get(row.name) ? Array.from(portsByHostname.get(row.name)!) : []
  const fromRow = arr((row as { openPorts?: unknown }).openPorts)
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
  return [...new Set([...fromMap, ...fromRow])].sort((a, b) => {
    const na = Number(a)
    const nb = Number(b)
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb
    return a.localeCompare(b)
  })
}

export function getHostOpenPortCount(row: AssetRow, portsByHostname?: Map<string, Set<string>>): number {
  const fromMap = portsByHostname?.get(row.name)?.size ?? 0
  const fromRow = countRowEntries((row as { openPorts?: unknown }).openPorts)
  return Math.max(fromMap, fromRow, getHostPorts(row, portsByHostname).length)
}

export function getHostTechnologies(row: AssetRow): string[] {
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

export function getHostTechnologyCount(row: AssetRow): number {
  const named = getHostTechnologies(row).length
  const raw = countRowEntries((row as { technologies?: unknown }).technologies)
  return Math.max(named, raw)
}

function getHostDnsRecordEntries(row: AssetRow): { type: string; value: string }[] {
  const fromRow = arr((row as { dnsRecords?: unknown }).dnsRecords)
    .map((record) => {
      if (!record || typeof record !== "object") {
        return typeof record === "string" && record ? { type: "A", value: record } : null
      }
      const type =
        str((record as { type?: string }).type) ||
        str((record as { dnsType?: string }).dnsType) ||
        "A"
      const value =
        str((record as { value?: string }).value) ||
        str((record as { target?: string }).target) ||
        str((record as { address?: string }).address) ||
        str((record as { singleName?: string }).singleName) ||
        str((record as { name?: string }).name) ||
        str((record as { rawText?: string }).rawText)
      return value ? { type: type.toUpperCase(), value: value.replace(/\.$/, "") } : null
    })
    .filter((entry): entry is { type: string; value: string } => Boolean(entry))

  const complete = (row as { completeDnsRecord?: { dnsRecords?: unknown } | null }).completeDnsRecord
  const fromComplete = arr(complete?.dnsRecords)
    .map((record) => {
      if (!record || typeof record !== "object") return null
      const type = str((record as { dnsType?: string }).dnsType) || str((record as { type?: string }).type) || "A"
      const value =
        str((record as { address?: string }).address) ||
        str((record as { target?: string }).target) ||
        str((record as { singleName?: string }).singleName) ||
        str((record as { value?: string }).value) ||
        (Array.isArray((record as { strings?: unknown[] }).strings)
          ? (record as { strings: unknown[] }).strings.map(String).join(" ")
          : "") ||
        str((record as { rawText?: string }).rawText)
      return value ? { type: type.toUpperCase(), value: value.replace(/\.$/, "") } : null
    })
    .filter((entry): entry is { type: string; value: string } => Boolean(entry))

  const merged = [...fromRow, ...fromComplete]
  const seen = new Set<string>()
  return merged.filter((entry) => {
    const key = `${entry.type}:${entry.value}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function getHostDnsTypeCounts(row: AssetRow): { type: string; value: number }[] {
  const map = new Map<string, number>()
  for (const entry of getHostDnsRecordEntries(row)) {
    map.set(entry.type, (map.get(entry.type) || 0) + 1)
  }
  return Array.from(map.entries())
    .map(([type, value]) => ({ type, value }))
    .sort((a, b) => b.value - a.value || a.type.localeCompare(b.type))
}

export function getHostCnameChain(row: AssetRow): string | null {
  const cnames = getHostDnsRecordEntries(row)
    .filter((entry) => entry.type === "CNAME")
    .map((entry) => entry.value)

  if (cnames.length === 0) return null
  const hostname = row.name
  if (cnames.length === 1) return `${hostname} → ${cnames[0]}`
  return cnames.join(" → ")
}

export function getHostPtr(row: AssetRow): string | null {
  const ptr = str((row as { ptrRecord?: string }).ptrRecord) || str((row as { ptr_record?: string }).ptr_record)
  if (ptr) return ptr
  const ptrFromDns = getHostDnsRecordEntries(row).find((entry) => entry.type === "PTR")
  return ptrFromDns?.value || null
}

export function getHostStatusDotClass(status: string): string {
  const normalized = status.toLowerCase()
  if (normalized.includes("active") || normalized.includes("ok") || normalized.includes("live")) {
    return "bg-chart-3"
  }
  if (normalized.includes("expired") || normalized.includes("offline") || normalized.includes("down")) {
    return "bg-muted-foreground/50"
  }
  return "bg-chart-4"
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

export function deriveHostHealthScore(
  row: AssetRow,
  portsByHostname?: Map<string, Set<string>>,
): number {
  const easmRaw = (row as { easmAssetScore?: number | string | null }).easmAssetScore
  if (easmRaw != null && easmRaw !== "") {
    const easm = Number(easmRaw)
    if (!Number.isNaN(easm)) {
      return Math.max(0, Math.min(100, Math.round(easm)))
    }
  }

  let score = 92

  const risk = str(row.risk).toLowerCase()
  if (risk === "high") score -= 38
  else if (risk === "medium") score -= 20

  const httpStatusText = str((row as { httpStatus?: string }).httpStatus)
  const httpStatus = Number(httpStatusText)
  if (httpStatusText && !Number.isNaN(httpStatus)) {
    if (httpStatus >= 500) score -= 22
    else if (httpStatus >= 400) score -= 16
    else if (httpStatus >= 300) score -= 4
    else if (httpStatus >= 200) score += 6
  } else {
    score -= 6
  }

  const isResolvable = str((row as { isResolvable?: string }).isResolvable)
  if (isResolvable === "No") score -= 24
  else if (isResolvable !== "Yes") score -= 8

  const resolvedIp =
    str((row as { resolvedIp?: string }).resolvedIp) || str((row as { ip?: string }).ip)
  if (!resolvedIp) score -= 14

  const portCount = getHostOpenPortCount(row, portsByHostname)
  score -= Math.min(30, portCount * 3)

  const techCount = getHostTechnologyCount(row)
  score -= Math.min(20, Math.max(0, techCount - 1) * 2)

  const dnsCount = countRowEntries((row as { dnsRecords?: unknown }).dnsRecords)
  if (dnsCount === 0) score -= 5
  else score -= Math.min(8, Math.floor(dnsCount / 2))

  if (str((row as { certificateId?: string }).certificateId)) score += 5

  const discoveryCount = countRowEntries((row as { discoverySources?: unknown }).discoverySources)
  score -= Math.min(12, discoveryCount * 2)

  const lastSeen = str(row.lastSeen)
  if (lastSeen) {
    const date = new Date(lastSeen)
    if (!Number.isNaN(date.getTime())) {
      const diffDays = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24))
      score -= Math.min(20, Math.max(0, diffDays - 7) * 0.2)
    }
  } else {
    score -= 12
  }

  const firstSeen = str(row.firstSeen)
  if (firstSeen && lastSeen) {
    const firstDate = new Date(firstSeen)
    const lastDate = new Date(lastSeen)
    if (!Number.isNaN(firstDate.getTime()) && !Number.isNaN(lastDate.getTime())) {
      const tenureDays = Math.floor((lastDate.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24))
      if (tenureDays > 365) score += 4
      else if (tenureDays > 90) score += 2
    }
  }

  const status = str(row.status).toLowerCase()
  if (status.includes("expired") || status.includes("deprecated") || status.includes("offline")) {
    score -= 22
  } else if (status.includes("monitor") || status.includes("pending")) {
    score -= 6
  } else if (status.includes("active") || status.includes("managed")) {
    score += 3
  }

  if (row.name.startsWith("*.")) score -= 5

  return Math.max(0, Math.min(100, Math.round(score)))
}

export function getHealthScoreToneClass(score: number): string {
  const clamped = Math.max(0, Math.min(100, score))
  if (clamped >= 80) return "text-green-500 dark:text-green-400"
  if (clamped >= 60) return "text-yellow-500 dark:text-yellow-400"
  return "text-red-500 dark:text-red-400"
}

function HealthRing({ score, compact }: { score: number; compact?: boolean }) {
  const clamped = Math.max(0, Math.min(100, score))
  const size = compact ? 64 : 88
  const radius = compact ? 26 : 36
  const stroke = compact ? 5 : 7
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (clamped / 100) * circumference
  const tone = getHealthScoreToneClass(clamped)
  const center = size / 2

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg className="h-full w-full -rotate-90" viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="color-mix(in oklch, var(--muted-foreground) 18%, transparent)"
          strokeWidth={stroke}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={tone}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn("font-bold tabular-nums", compact ? "text-base" : "text-xl", tone)}>{clamped}</span>
        {!compact && (
          <span className="text-[9px] font-medium uppercase tracking-wide text-muted-foreground">Health</span>
        )}
      </div>
    </div>
  )
}

export function HostsTopBar({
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
              ? `${totalCount} of ${browseCount} hostname${browseCount === 1 ? "" : "s"}`
              : `${browseCount} hostname${browseCount === 1 ? "" : "s"}`}
          </span>
        </div>
        {focusedName && viewMode === "summary" && (
          <span className="inline-flex max-w-[min(100%,320px)] items-center gap-1.5 rounded-lg border border-primary/50 bg-primary/15 px-2.5 py-1 font-mono text-xs font-medium text-foreground">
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
            Switch hostname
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

export function HostsSwitchSidebar({
  rows,
  onClose,
  onCompareSelected,
  selectedCompareIds,
  onToggleCompare,
  onClearSelection,
  portsByHostname,
}: {
  rows: AssetRow[]
  onClose?: () => void
  onCompareSelected?: () => void
  selectedCompareIds?: Set<string>
  onToggleCompare?: (id: string) => void
  onClearSelection?: () => void
  portsByHostname?: Map<string, Set<string>>
}) {
  const [search, setSearch] = useState("")

  const filteredRows = useMemo(() => {
    if (!search.trim()) return rows
    const q = search.toLowerCase()
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        str(r.domain).toLowerCase().includes(q) ||
        str((r as { resolvedIp?: string }).resolvedIp).toLowerCase().includes(q),
    )
  }, [rows, search])

  const selectedCount = selectedCompareIds?.size ?? 0

  return (
    <div className={cn(HOST_CARD_CLASS, "flex w-full flex-col overflow-hidden")}>
      <div className="flex shrink-0 items-center justify-between px-4 py-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Switch Hostname</h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {filteredRows.length} hostname{filteredRows.length === 1 ? "" : "s"}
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
            placeholder="Search hostnames..."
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
            <p className="py-8 text-center text-xs text-muted-foreground">No hostnames match your search.</p>
          ) : (
            filteredRows.map((row, index) => {
            const lastSeen = formatRelativeTime(str(row.lastSeen))
            const isLast = index === filteredRows.length - 1
            const portCount = getHostOpenPortCount(row, portsByHostname)
            const resolvedIp = str((row as { resolvedIp?: string }).resolvedIp) || str((row as { ip?: string }).ip)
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
                    ? "mb-1 rounded-xl border border-primary bg-primary/10"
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
                  <span className="block truncate font-mono text-sm font-semibold text-foreground">{row.name}</span>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                    {resolvedIp ? <span className="font-mono">{resolvedIp}</span> : null}
                    {portCount > 0 ? <span>{portCount} port{portCount === 1 ? "" : "s"}</span> : null}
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
                {selectedCount >= 2
                  ? `Compare ${selectedCount} Selected`
                  : "Select hostnames to compare"}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {selectedCount >= 2
                  ? "View side-by-side comparison"
                  : "Choose at least 2 hostnames"}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-primary/60 transition group-hover:text-primary" />
          </button>
        </div>
      )}
    </div>
  )
}

export function HostHeroCard({
  row,
  portsByHostname,
  canEdit,
  canDelete,
  canRequestRemoval,
  onDeleteClick,
  onRequestRemovalClick,
  onViewComparison,
  onRescan,
  rescanning,
  onQuickFilterNavigate,
  router,
  rowOrganizationId,
}: {
  row: AssetRow
  portsByHostname?: Map<string, Set<string>>
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  onViewComparison?: () => void
  onRescan?: () => void
  rescanning?: boolean
  onQuickFilterNavigate?: (targetType: "hosts" | "ips" | "portsServices" | "domains", filterKey: string, value: string) => void
  router?: ReturnType<typeof useRouter>
  rowOrganizationId?: number
}) {
  const status = str(row.status) || "Unknown"
  const domain = str(row.domain)
  const resolvedIp = str((row as { resolvedIp?: string }).resolvedIp) || str((row as { ip?: string }).ip)
  const httpStatus = str((row as { httpStatus?: string }).httpStatus)
  const asn = str((row as { asn?: string }).asn)
  const asnOrg = str((row as { asnOrg?: string }).asnOrg) || str((row as { asnOwner?: string }).asnOwner)
  const provider =
    str((row as { hostingInfo?: string }).hostingInfo) ||
    str((row as { ispName?: string }).ispName) ||
    str((row as { isp?: string }).isp) ||
    str((row as { cloudProvider?: string }).cloudProvider)
  const country = str((row as { country?: string }).country)
  const region = str((row as { region?: string }).region)
  const isResolvable = str((row as { isResolvable?: string }).isResolvable)
  const firstSeen = str(row.firstSeen)
  const lastSeen = str(row.lastSeen)
  const tagName = str(row.tagName) || str(row.tag)
  const activityTagsRaw = row.enrichmentActivityTagDetails
  const categoryTagsRaw = row.enrichmentCategoryTagDetails
  const activityTags = (Array.isArray(activityTagsRaw) ? activityTagsRaw : []) as {
    key: string
    name: string
    value?: boolean
    evidence?: string
  }[]
  const categoryTags = (Array.isArray(categoryTagsRaw) ? categoryTagsRaw : []) as {
    key: string
    name: string
  }[]
  const enrichmentChips = [
    ...activityTags.filter((t) => t.value !== false).slice(0, 4),
    ...categoryTags.slice(0, 3),
  ]
  const portCount = getHostOpenPortCount(row, portsByHostname)
  const techCount = getHostTechnologyCount(row)
  const healthScore = deriveHostHealthScore(row, portsByHostname)

  const facts: {
    label: string
    value: string
    icon: React.ComponentType<{ className?: string }>
    mono?: boolean
    onClick?: () => void
  }[] = [
    {
      label: "Resolved IP",
      value: resolvedIp || "—",
      icon: Globe,
      mono: true,
      onClick:
        resolvedIp && onQuickFilterNavigate
          ? () => onQuickFilterNavigate("ips", "ip", resolvedIp)
          : undefined,
    },
    {
      label: "Parent Domain",
      value: domain || "—",
      icon: Network,
      onClick:
        domain && onQuickFilterNavigate ? () => onQuickFilterNavigate("hosts", "domain", domain) : undefined,
    },
    {
      label: "HTTP Status",
      value: httpStatus || "—",
      icon: Monitor,
      mono: true,
    },
    {
      label: "ASN",
      value: asn ? (asnOrg ? `AS${asn} · ${asnOrg}` : `AS${asn}`) : "—",
      icon: Server,
    },
    {
      label: "Provider",
      value: provider || "—",
      icon: MapPin,
    },
    {
      label: "Location",
      value: [country, region].filter(Boolean).join(", ") || "—",
      icon: MapPin,
    },
  ]

  const subtitleParts = [
    tagName || null,
    domain ? domain : null,
    lastSeen ? `Last seen ${formatRelativeTime(lastSeen)}` : null,
    portCount > 0 ? `${portCount} open port${portCount === 1 ? "" : "s"}` : null,
    techCount > 0 ? `${techCount} technolog${techCount === 1 ? "y" : "ies"}` : null,
  ].filter(Boolean)

  return (
    <div className={cn(HOST_CARD_CLASS, "overflow-hidden")}>
      <div className="p-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-chart-3/10">
            <Server className="h-5 w-5 text-chart-3" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", statusBadgeClass(status))}>
                {status}
              </Badge>
              {tagName && (
                <Badge variant="outline" className="h-5 gap-1 border-chart-3/40 bg-chart-3/10 px-2 text-[10px] font-medium text-chart-3">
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
              {isResolvable && (
                <Badge variant="outline" className="h-5 border-border/70 bg-muted/30 px-2 text-[10px] text-muted-foreground">
                  {isResolvable === "Yes" ? "Resolvable" : isResolvable === "No" ? "Not resolvable" : isResolvable}
                </Badge>
              )}
            </div>
            <h2 className="break-all font-mono text-lg font-bold tracking-tight text-foreground">
              {row.name}
            </h2>
            {subtitleParts.length > 0 && (
              <p className="mt-0.5 text-xs text-muted-foreground">{subtitleParts.join(" · ")}</p>
            )}
            {enrichmentChips.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {enrichmentChips.map((chip) => (
                  <Badge
                    key={chip.key}
                    variant="outline"
                    title={typeof (chip as { evidence?: string }).evidence === "string"
                      ? (chip as { evidence?: string }).evidence
                      : chip.name}
                    className="h-5 max-w-[160px] truncate border-chart-3/30 bg-chart-3/10 px-2 text-[10px] font-medium text-chart-3"
                  >
                    {chip.name}
                  </Badge>
                ))}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <HealthRing score={healthScore} compact />
            <div className="flex flex-wrap items-center gap-1.5">
              {onViewComparison && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 border-border/70 bg-muted px-2.5 text-[11px] text-foreground hover:bg-muted/80"
                  onClick={onViewComparison}
                >
                  <BarChart3 className="h-3 w-3 text-muted-foreground" />
                  Compare
                </Button>
              )}
              {onRescan && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 border-border/70 bg-muted px-2.5 text-[11px] text-foreground hover:bg-muted/80"
                  onClick={onRescan}
                  disabled={rescanning}
                >
                  {rescanning ? "Rescanning…" : "Rescan"}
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
                      <DropdownMenuItem onClick={() => router.push(`/cubesight/assets/${row.id}/edit?type=hosts`)}>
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

        <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-3">
          {facts.map((fact) => {
            const Icon = fact.icon
            const isEmpty = fact.value === "—"
            const Tag = fact.onClick ? "button" : "div"
            return (
              <Tag
                key={fact.label}
                {...(fact.onClick ? { type: "button" as const, onClick: fact.onClick } : {})}
                className={cn(
                  ASSET_FACT_TILE_CLASS,
                  "p-3 text-left transition",
                  fact.onClick && "hover:border-primary/40 hover:bg-muted/35",
                )}
              >
                <div className="mb-1.5 flex items-center gap-1.5">
                  <Icon className="h-3 w-3 shrink-0 text-muted-foreground" />
                  <p className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{fact.label}</p>
                </div>
                <p
                  className={cn(
                    "font-semibold leading-snug text-foreground",
                    isEmpty && "text-muted-foreground",
                    !isEmpty && fact.mono && "break-all font-mono text-[11px]",
                    !isEmpty && !fact.mono && "text-xs",
                    !isEmpty && fact.onClick && "text-primary",
                  )}
                >
                  {fact.value}
                </p>
              </Tag>
            )
          })}
        </div>

        {(firstSeen || lastSeen) && (
          <div className="mt-3 flex flex-wrap gap-3 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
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

export function HostsEmptyState({ hasFilters }: { hasFilters?: boolean }) {
  return (
    <div className={cn(HOST_CARD_CLASS, "py-16 text-center")}>
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
          <Server className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">
            {hasFilters ? "No hostnames match this view" : "No hostnames found"}
          </p>
          <p className="text-xs text-muted-foreground">
            {hasFilters ? "Adjust filters or search to continue." : "No hostname assets available yet."}
          </p>
        </div>
      </div>
    </div>
  )
}

export function PortChip({
  port,
  index,
  onClick,
}: {
  port: string
  index: number
  onClick?: () => void
}) {
  const Tag = onClick ? "button" : "span"
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={cn(
        "inline-flex min-w-[44px] flex-col items-center rounded-md border px-2 py-1.5 transition",
        PORT_CHIP_COLORS[index % PORT_CHIP_COLORS.length],
        onClick && "hover:opacity-90",
      )}
    >
      <span className="font-mono text-sm font-bold leading-none">{port}</span>
      <span className="mt-1 text-[9px] uppercase tracking-wide opacity-80">port</span>
    </Tag>
  )
}

type HostFactTile = {
  label: string
  value: string
  icon: React.ComponentType<{ className?: string }>
  mono?: boolean
}

function buildHostFactTiles(row: AssetRow): HostFactTile[] {
  const domain = str(row.domain)
  const resolvedIp = str((row as { resolvedIp?: string }).resolvedIp) || str((row as { ip?: string }).ip)
  const httpStatus = str((row as { httpStatus?: string }).httpStatus)
  const asn = str((row as { asn?: string }).asn)
  const asnOrg = str((row as { asnOrg?: string }).asnOrg) || str((row as { asnOwner?: string }).asnOwner)
  const provider =
    str((row as { hostingInfo?: string }).hostingInfo) ||
    str((row as { ispName?: string }).ispName) ||
    str((row as { isp?: string }).isp) ||
    str((row as { cloudProvider?: string }).cloudProvider)
  const country = str((row as { country?: string }).country)
  const region = str((row as { region?: string }).region)

  return [
    { label: "Resolved IP", value: resolvedIp || "—", icon: Globe, mono: true },
    { label: "Parent Domain", value: domain || "—", icon: Network },
    { label: "HTTP Status", value: httpStatus || "—", icon: Monitor, mono: true },
    { label: "ASN", value: asn ? (asnOrg ? `AS${asn} · ${asnOrg}` : `AS${asn}`) : "—", icon: Server },
    { label: "Provider", value: provider || "—", icon: MapPin },
    { label: "Location", value: [country, region].filter(Boolean).join(", ") || "—", icon: MapPin },
  ]
}

export function HostSummaryCard({
  row,
  portsByHostname,
  href,
  isFocused,
}: {
  row: AssetRow
  portsByHostname?: Map<string, Set<string>>
  href: string
  isFocused?: boolean
}) {
  const status = str(row.status) || "Unknown"
  const domain = str(row.domain)
  const lastSeen = str(row.lastSeen)
  const firstSeen = str(row.firstSeen)
  const isResolvable = str((row as { isResolvable?: string }).isResolvable)
  const tagName = str(row.tagName) || str(row.tag)
  const activityTagsRaw = row.enrichmentActivityTagDetails
  const categoryTagsRaw = row.enrichmentCategoryTagDetails
  const activityTags = (Array.isArray(activityTagsRaw) ? activityTagsRaw : []) as {
    key: string
    name: string
    value?: boolean
  }[]
  const categoryTags = (Array.isArray(categoryTagsRaw) ? categoryTagsRaw : []) as {
    key: string
    name: string
  }[]
  const enrichmentChips = [
    ...activityTags.filter((t) => t.value !== false).slice(0, 3),
    ...categoryTags.slice(0, 2),
  ]
  const portCount = getHostOpenPortCount(row, portsByHostname)
  const techCount = getHostTechnologyCount(row)
  const healthScore = deriveHostHealthScore(row, portsByHostname)
  const facts = buildHostFactTiles(row)

  const subtitleParts = [
    tagName || null,
    domain || null,
    lastSeen ? `Last seen ${formatRelativeTime(lastSeen)}` : null,
    portCount > 0 ? `${portCount} open port${portCount === 1 ? "" : "s"}` : null,
    techCount > 0 ? `${techCount} technolog${techCount === 1 ? "y" : "ies"}` : null,
  ].filter(Boolean)

  return (
    <Link
      href={href}
      className={cn(
        HOST_CARD_CLASS,
        "group block overflow-hidden transition hover:border-primary/40 hover:shadow-md",
        isFocused && "border-primary/50 ring-1 ring-primary/30",
      )}
    >
      <div className="p-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-chart-3/10">
            <Server className="h-5 w-5 text-chart-3" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className={cn("h-5 px-2 text-[10px] font-medium", statusBadgeClass(status))}>
                {status}
              </Badge>
              {tagName && (
                <Badge variant="outline" className="h-5 gap-1 border-chart-3/40 bg-chart-3/10 px-2 text-[10px] font-medium text-chart-3">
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
              {isResolvable && (
                <Badge variant="outline" className="h-5 border-border/70 bg-muted/30 px-2 text-[10px] text-muted-foreground">
                  {isResolvable === "Yes" ? "Resolvable" : isResolvable === "No" ? "Not resolvable" : isResolvable}
                </Badge>
              )}
            </div>
            <h2 className="break-all font-mono text-lg font-bold tracking-tight text-foreground group-hover:text-primary">
              {row.name}
            </h2>
            {subtitleParts.length > 0 && (
              <p className="mt-0.5 text-xs text-muted-foreground">{subtitleParts.join(" · ")}</p>
            )}
            {enrichmentChips.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {enrichmentChips.map((chip) => (
                  <Badge
                    key={chip.key}
                    variant="outline"
                    className="h-5 max-w-[140px] truncate border-chart-3/30 bg-chart-3/10 px-2 text-[10px] font-medium text-chart-3"
                  >
                    {chip.name}
                  </Badge>
                ))}
              </div>
            )}
          </div>
          <HealthRing score={healthScore} compact />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-3">
          {facts.map((fact) => {
            const Icon = fact.icon
            const isEmpty = fact.value === "—"
            return (
              <div key={fact.label} className={cn(ASSET_FACT_TILE_CLASS, "p-3")}>
                <div className="mb-1.5 flex items-center gap-1.5">
                  <Icon className="h-3 w-3 shrink-0 text-muted-foreground" />
                  <p className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{fact.label}</p>
                </div>
                <p
                  className={cn(
                    "font-semibold leading-snug text-foreground",
                    isEmpty && "text-muted-foreground",
                    !isEmpty && fact.mono && "break-all font-mono text-[11px]",
                    !isEmpty && !fact.mono && "text-xs",
                  )}
                >
                  {fact.value}
                </p>
              </div>
            )
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
          <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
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
          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary opacity-80 transition group-hover:opacity-100">
            View details
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  )
}
