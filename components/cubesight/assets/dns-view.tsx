"use client"

import React, { createContext, useCallback, useContext, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  Clock,
  Globe,
  Layers,
  Link2,
  Network,
  Server,
} from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { ASSET_CARD_CLASS } from "@/components/cubesight/assets/domains-layout"
import {
  DnsEmptyState,
  DnsFilterBar,
  DnsHeroCard,
  DnsPostureInsights,
  DnsSummaryCard,
  DnsSwitchSidebar,
  DnsTopBar,
  formatDnsRelativeTime,
  getDnsFirstSeen,
  getDnsLastSeen,
  getDnsLinkedDomain,
  getDnsPriority,
  getDnsRecordType,
  getDnsTtl,
  getDnsValue,
  looksLikeHostname,
  looksLikeIpv4,
  truncateDnsValue,
  type DnsSwitchFilterDef,
} from "@/components/cubesight/assets/dns-layout"

type DnsViewMode = "summary" | "comparison"

type AssetTypeId =
  | "domains"
  | "hosts"
  | "ips"
  | "portsServices"
  | "certificates"
  | "webAssets"
  | "technologies"
  | "dns"
  | "bins"
  | "executives"
  | "thirdPartyWebsites"
  | "social"

const DNS_COMPARISON_CHIP_COLORS = [
  "bg-[#7c5bc8]",
  "bg-primary",
  "bg-[#8c70d2]",
  "bg-[#362766]",
  "bg-[#a78bfa]",
]

const DNS_COMPARISON_FIELDS: { key: string; label: string; mono?: boolean }[] = [
  { key: "status", label: "Status" },
  { key: "type", label: "Type", mono: true },
  { key: "value", label: "Value", mono: true },
  { key: "ttl", label: "TTL", mono: true },
  { key: "priority", label: "Priority", mono: true },
  { key: "domain", label: "Domain" },
  { key: "risk", label: "Risk" },
]

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

function displayOrDash(value: unknown): string {
  const text = str(value)
  return text || "—"
}

function dnsComparisonValue(row: AssetRow, key: string): string {
  switch (key) {
    case "status":
      return str(row.status) || "—"
    case "type":
      return getDnsRecordType(row) || "—"
    case "value":
      return getDnsValue(row) || "—"
    case "ttl":
      return getDnsTtl(row) || "—"
    case "priority":
      return getDnsPriority(row) || "—"
    case "domain":
      return getDnsLinkedDomain(row) || "—"
    case "risk":
      return str(row.risk) || "—"
    default:
      return "—"
  }
}

function DnsComparisonPanel({ rows }: { rows: AssetRow[] }) {
  if (rows.length < 2) {
    return (
      <div className={cn(ASSET_CARD_CLASS, "py-12 text-center")}>
        <p className="text-sm font-medium text-foreground">Need at least two DNS records to compare</p>
        <p className="mt-1 text-xs text-muted-foreground">Select at least two DNS records in the switch panel.</p>
      </div>
    )
  }

  return (
    <div className={cn(ASSET_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/70 px-4 py-3 sm:px-5">
        <h3 className="text-sm font-semibold text-foreground">DNS comparison</h3>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Side-by-side view of {rows.length} selected DNS record{rows.length === 1 ? "" : "s"}
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-xs">
          <thead>
            <tr className="border-b border-border/70 bg-muted/20">
              <th className="sticky left-0 z-10 min-w-[120px] bg-muted/20 px-4 py-3 text-left font-semibold text-muted-foreground sm:min-w-[140px] sm:px-5">
                Attribute
              </th>
              {rows.map((row, index) => (
                <th key={row.id} className="min-w-[140px] px-3 py-3 text-left font-semibold text-foreground sm:px-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={cn(
                        "h-2 w-2 shrink-0 rounded-full",
                        DNS_COMPARISON_CHIP_COLORS[index % DNS_COMPARISON_CHIP_COLORS.length],
                      )}
                    />
                    <span className="truncate font-mono">{row.name}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DNS_COMPARISON_FIELDS.map((field) => {
              const values = rows.map((row) => dnsComparisonValue(row, field.key))
              const allSame = values.every((value) => value === values[0])
              return (
                <tr key={field.key} className="border-b border-border/60 last:border-0">
                  <td className="sticky left-0 z-10 bg-card/95 px-4 py-2.5 font-medium text-muted-foreground sm:px-5">
                    {field.label}
                  </td>
                  {rows.map((row, index) => {
                    const value = values[index]
                    const highlight = !allSame && value !== "—"
                    return (
                      <td
                        key={row.id}
                        className={cn(
                          "px-3 py-2.5 text-foreground/90 sm:px-4",
                          field.mono && "font-mono",
                          highlight && "bg-chart-1/5",
                        )}
                        title={value !== "—" ? value : undefined}
                      >
                        {field.key === "value" && value !== "—" ? truncateDnsValue(value, 40) : value}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function SectionCard({
  title,
  subtitle,
  icon: Icon,
  children,
  className,
  compact,
}: {
  title: string
  subtitle?: string
  icon?: React.ComponentType<{ className?: string }>
  children: React.ReactNode
  className?: string
  compact?: boolean
}) {
  return (
    <div
      className={cn(
        ASSET_CARD_CLASS,
        "flex min-h-0 flex-col",
        compact ? "p-3 sm:p-4" : "p-4 sm:p-5",
        className,
      )}
    >
      <div className={cn("mb-3 flex items-start gap-2", compact ? "mb-2 sm:mb-3" : "mb-4")}>
        {Icon && (
          <div
            className={cn(
              "flex shrink-0 items-center justify-center rounded-md bg-primary/15",
              compact ? "h-6 w-6 sm:h-7 sm:w-7" : "h-7 w-7",
            )}
          >
            <Icon className={cn("text-primary", compact ? "h-3 w-3 sm:h-3.5 sm:w-3.5" : "h-3.5 w-3.5")} />
          </div>
        )}
        <div className="min-w-0">
          <h3 className={cn("font-semibold text-foreground", compact ? "text-xs sm:text-sm" : "text-sm")}>
            {title}
          </h3>
          {subtitle && (
            <p className={cn("mt-0.5 text-muted-foreground", compact ? "text-[10px] sm:text-[11px]" : "text-[11px]")}>
              {subtitle}
            </p>
          )}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  )
}

function MetricTile({
  label,
  value,
  hint,
  icon: Icon,
  accentClass,
  onClick,
}: {
  label: string
  value: string | number
  hint?: string
  icon: React.ComponentType<{ className?: string }>
  accentClass?: string
  onClick?: () => void
}) {
  const TagEl = onClick ? "button" : "div"
  return (
    <TagEl
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={cn(
        ASSET_CARD_CLASS,
        "p-3 text-left transition",
        onClick && "hover:border-primary/40 hover:bg-muted/20",
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <Icon className={cn("h-3.5 w-3.5", accentClass ?? "text-primary")} />
      </div>
      <p className="truncate text-xl font-bold tabular-nums text-foreground">{value}</p>
      {hint && <p className="mt-1 truncate text-[11px] text-muted-foreground">{hint}</p>}
    </TagEl>
  )
}

function DetailLines({
  lines,
}: {
  lines: { label: string; value: string; mono?: boolean; onClick?: () => void }[]
}) {
  return (
    <div>
      {lines.map((line) => (
        <div
          key={line.label}
          className="flex items-start justify-between gap-4 border-b border-border/70 py-2.5 last:border-0"
        >
          <span className="shrink-0 text-xs font-medium text-muted-foreground">{line.label}</span>
          {line.onClick && line.value && line.value !== "—" ? (
            <button
              type="button"
              onClick={line.onClick}
              className={cn("max-w-[65%] break-all text-right text-xs text-primary hover:underline", line.mono && "font-mono")}
            >
              {line.value}
            </button>
          ) : (
            <span
              className={cn(
                "max-w-[65%] break-all text-right text-xs text-foreground/90",
                line.mono && "font-mono",
                (!line.value || line.value === "—") && "text-muted-foreground",
              )}
            >
              {displayOrDash(line.value)}
            </span>
          )}
        </div>
      ))}
    </div>
  )
}

type DnsDetailTabId = "overview" | "record" | "related" | "raw"

const DNS_DETAIL_TABS: { id: DnsDetailTabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "record", label: "Record" },
  { id: "related", label: "Related" },
  { id: "raw", label: "All Data" },
]

function getDnsValueNavigate(
  row: AssetRow,
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void,
): (() => void) | undefined {
  const value = getDnsValue(row)
  if (!value) return undefined
  if (looksLikeIpv4(value)) {
    return () => onQuickFilterNavigate("ips", "ip", value)
  }
  const type = getDnsRecordType(row).toUpperCase()
  if (type === "CNAME") {
    const hostname = value.replace(/\.$/, "")
    if (looksLikeHostname(hostname)) {
      return () => onQuickFilterNavigate("hosts", "hostname", hostname)
    }
  }
  return undefined
}

function DnsOverviewPanel({
  row,
  onOpenTab,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onOpenTab: (tab: DnsDetailTabId) => void
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const type = getDnsRecordType(row)
  const value = getDnsValue(row)
  const ttl = getDnsTtl(row)
  const priority = getDnsPriority(row)
  const domain = getDnsLinkedDomain(row)
  const valueNavigate = getDnsValueNavigate(row, onQuickFilterNavigate)

  return (
    <div className="w-full min-w-0 space-y-3 sm:space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <MetricTile
          label="Type"
          value={type || "—"}
          hint={priority ? `Priority ${priority}` : "No priority"}
          icon={Globe}
          accentClass="text-primary"
          onClick={() => onOpenTab("record")}
        />
        <MetricTile
          label="TTL"
          value={ttl || "—"}
          hint={getDnsLastSeen(row) ? formatDnsRelativeTime(getDnsLastSeen(row)) : "No last seen"}
          icon={Clock}
          accentClass="text-primary"
          onClick={() => onOpenTab("record")}
        />
        <MetricTile
          label="Domain"
          value={domain || "—"}
          hint={domain ? "Linked domain" : "No linked domain"}
          icon={Link2}
          accentClass="text-chart-3"
          onClick={() => onOpenTab("related")}
        />
        <MetricTile
          label="Value"
          value={value ? truncateDnsValue(value, 18) : "—"}
          hint={value || "No record value"}
          icon={Server}
          accentClass="text-chart-4"
          onClick={() => onOpenTab("record")}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <SectionCard title="Record summary" subtitle="Name, type, and value" icon={Globe} compact>
          <DetailLines
            lines={[
              { label: "Name", value: str(row.name) || "—", mono: true },
              { label: "Type", value: type || "—", mono: true },
              {
                label: "Value",
                value: value || "—",
                mono: true,
                onClick: valueNavigate,
              },
              { label: "TTL", value: ttl || "—", mono: true },
              { label: "Priority", value: priority || "—", mono: true },
              { label: "Status", value: str(row.status) || "—" },
            ]}
          />
        </SectionCard>
        <SectionCard title="Domain & lifecycle" icon={Network} compact>
          <DetailLines
            lines={[
              {
                label: "Linked Domain",
                value: domain || "—",
                mono: true,
                onClick: domain
                  ? () => onQuickFilterNavigate("hosts", "domain", domain)
                  : undefined,
              },
              { label: "First Seen", value: getDnsFirstSeen(row) || "—" },
              {
                label: "Last Seen",
                value: getDnsLastSeen(row)
                  ? formatDnsRelativeTime(getDnsLastSeen(row))
                  : "—",
              },
              { label: "Risk", value: str(row.risk) || "—" },
              { label: "Organization", value: str(row.organization) || "—" },
            ]}
          />
        </SectionCard>
      </div>
    </div>
  )
}

function DnsRecordPanel({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const value = getDnsValue(row)
  const valueNavigate = getDnsValueNavigate(row, onQuickFilterNavigate)

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="DNS record fields" subtitle="From enrich DNS payload" icon={Globe} compact>
        <DetailLines
          lines={[
            { label: "Record name", value: str(row.name) || "—", mono: true },
            { label: "Record type", value: getDnsRecordType(row) || "—", mono: true },
            {
              label: "Value",
              value: value || "—",
              mono: true,
              onClick: valueNavigate,
            },
            { label: "TTL", value: getDnsTtl(row) || "—", mono: true },
            { label: "Priority", value: getDnsPriority(row) || "—", mono: true },
            {
              label: "Asset ID",
              value: str((row as { assetId?: string }).assetId) || "—",
              mono: true,
            },
          ]}
        />
      </SectionCard>
      <SectionCard title="Status & organization" icon={Layers} compact>
        <DetailLines
          lines={[
            { label: "Status", value: str(row.status) || "—" },
            { label: "Risk", value: str(row.risk) || "—" },
            { label: "Organization", value: str(row.organization) || "—" },
            { label: "First Seen", value: getDnsFirstSeen(row) || "—" },
            { label: "Last Seen", value: getDnsLastSeen(row) || "—" },
            {
              label: "Last Seen (relative)",
              value: getDnsLastSeen(row) ? formatDnsRelativeTime(getDnsLastSeen(row)) : "—",
            },
          ]}
        />
      </SectionCard>
    </div>
  )
}

function DnsRelatedPanel({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const domain = getDnsLinkedDomain(row)
  const value = getDnsValue(row)
  const type = getDnsRecordType(row).toUpperCase()
  const hostname =
    type === "CNAME" && value
      ? value.replace(/\.$/, "")
      : ""

  const links = [
    domain
      ? { label: "Filter hosts by domain", value: domain, type: "hosts" as const, key: "domain" }
      : null,
    value && looksLikeIpv4(value)
      ? { label: "Open IP asset", value, type: "ips" as const, key: "ip" }
      : null,
    hostname && looksLikeHostname(hostname)
      ? { label: "Filter hosts by hostname", value: hostname, type: "hosts" as const, key: "hostname" }
      : null,
  ].filter(Boolean) as { label: string; value: string; type: AssetTypeId; key: string }[]

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4">
      <SectionCard title="Related assets" subtitle="Cross-navigate using DNS identity" icon={Network} compact>
        {links.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {links.map((link) => (
              <button
                key={`${link.type}-${link.key}-${link.value}`}
                type="button"
                onClick={() => onQuickFilterNavigate(link.type, link.key, link.value)}
                className="group flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5 text-left text-xs transition hover:border-primary/40"
              >
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{link.label}</p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">{link.value}</p>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-primary opacity-60" />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No related domain, IP, or hostname identity available.</p>
        )}
      </SectionCard>
    </div>
  )
}

function DnsRawPanel({ row }: { row: AssetRow }) {
  const payloads = [
    { label: "Metadata", value: row.detail?.metadata },
    { label: "Relationships", value: row.detail?.relationships },
    { label: "Timeline", value: row.detail?.timeline },
    { label: "Risk Indicators", value: row.detail?.riskIndicators },
    { label: "Record Type", value: (row as { recordType?: unknown }).recordType ?? (row as { type?: unknown }).type },
    { label: "Value", value: (row as { value?: unknown }).value },
    { label: "TTL", value: (row as { ttl?: unknown }).ttl },
    { label: "Priority", value: (row as { priority?: unknown }).priority },
    { label: "Asset ID", value: (row as { assetId?: unknown }).assetId },
    { label: "Domain", value: (row as { domain?: unknown }).domain },
  ].filter((item) => item.value != null && item.value !== "")

  return (
    <SectionCard title="All Enrichment Payloads" subtitle="Full enrich response for this DNS record" icon={Layers} compact>
      {payloads.length === 0 ? (
        <p className="text-sm text-muted-foreground">No enrichment payloads stored on this DNS record yet.</p>
      ) : (
        <div className="space-y-3">
          {payloads.map((payload) => (
            <details key={payload.label} className="rounded-lg border border-border/60 bg-muted/15 open:bg-muted/25">
              <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-foreground">
                {payload.label}
              </summary>
              <pre className="max-h-72 overflow-auto border-t border-border/60 p-3 font-mono text-[10px] leading-relaxed text-foreground/85">
                {JSON.stringify(payload.value, null, 2)}
              </pre>
            </details>
          ))}
        </div>
      )}
    </SectionCard>
  )
}

export type DnsDetailViewProps = {
  row: AssetRow
  onQuickFilterNavigate?: (targetType: AssetTypeId, filterKey: string, value: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  router?: ReturnType<typeof useRouter>
}

export function DnsDetailView({
  row,
  onQuickFilterNavigate,
  canEdit = false,
  canDelete = false,
  canRequestRemoval = false,
  onDeleteClick,
  onRequestRemovalClick,
  router: routerProp,
}: DnsDetailViewProps) {
  const router = useRouter()
  const resolvedRouter = routerProp ?? router
  const [activeTab, setActiveTab] = useState<DnsDetailTabId>("overview")
  const [tabDnsId, setTabDnsId] = useState(row.id)
  if (tabDnsId !== row.id) {
    setTabDnsId(row.id)
    setActiveTab("overview")
  }

  const navigate =
    onQuickFilterNavigate ??
    ((targetType: AssetTypeId, filterKey: string, value: string) => {
      const params = new URLSearchParams()
      params.set("tab", targetType)
      params.append(`f_${filterKey}`, value)
      resolvedRouter.push(`/cubesight/assets?${params.toString()}`)
    })

  const rowOrganizationId =
    (row as { organizationId?: number }).organizationId ??
    ((row as { orgId?: number }).orgId != null ? Number((row as { orgId?: number }).orgId) : undefined)

  return (
    <div className="space-y-4">
      <DnsHeroCard
        row={row}
        canEdit={canEdit}
        canDelete={canDelete}
        canRequestRemoval={canRequestRemoval}
        onDeleteClick={onDeleteClick}
        onRequestRemovalClick={onRequestRemovalClick}
        onQuickFilterNavigate={navigate}
        router={resolvedRouter}
        rowOrganizationId={rowOrganizationId}
      />

      <div className={cn(ASSET_CARD_CLASS, "p-2 sm:p-2.5")}>
        <div className="flex gap-1 overflow-x-auto pb-0.5">
          {DNS_DETAIL_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition",
                activeTab === tab.id
                  ? "border border-primary/50 bg-primary/15 text-foreground"
                  : "border border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "overview" && (
        <DnsOverviewPanel row={row} onOpenTab={setActiveTab} onQuickFilterNavigate={navigate} />
      )}
      {activeTab === "record" && (
        <DnsRecordPanel row={row} onQuickFilterNavigate={navigate} />
      )}
      {activeTab === "related" && (
        <DnsRelatedPanel row={row} onQuickFilterNavigate={navigate} />
      )}
      {activeTab === "raw" && <DnsRawPanel row={row} />}
    </div>
  )
}

export type DnsViewProps = {
  rows: AssetRow[]
  switchRows?: AssetRow[]
  allRows?: AssetRow[]
  onQuickFilterNavigate?: (targetType: AssetTypeId, filterKey: string, value: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  className?: string
  hasFilters?: boolean
  router?: ReturnType<typeof useRouter>
  switchFilters?: DnsSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  children?: React.ReactNode
}

type DnsViewContextValue = {
  pageRows: AssetRow[]
  switchRows: AssetRow[]
  compareRows: AssetRow[]
  totalCount: number
  inventoryCount: number
  filteredCount: number
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  viewMode: DnsViewMode
  setViewMode: (mode: DnsViewMode) => void
  selectedCompareIds: Set<string>
  toggleCompareSelection: (id: string) => void
  clearCompareSelection: () => void
  switchFilters?: DnsSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  hasFilters?: boolean
}

const DnsViewContext = createContext<DnsViewContextValue | null>(null)

function useDnsViewContext() {
  const ctx = useContext(DnsViewContext)
  if (!ctx) throw new Error("DNS view components must be used within DnsViewProvider")
  return ctx
}

function useDnsViewModel(props: DnsViewProps): DnsViewContextValue | null {
  const {
    rows,
    switchRows,
    allRows,
    hasFilters,
    switchFilters,
    contextFilters,
    onContextFilterChange,
    onClearContextFilters,
    searchQuery,
    onSearchQueryChange,
    searchPlaceholder,
  } = props
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [viewMode, setViewMode] = useState<DnsViewMode>("summary")
  const [selectedCompareIds, setSelectedCompareIds] = useState<Set<string>>(new Set())
  const inventoryCount = allRows?.length ?? switchRows?.length ?? rows.length
  const sidebarRows = switchRows ?? allRows ?? rows
  const filteredCount = sidebarRows.length
  const totalCount = inventoryCount

  const toggleCompareSelection = useCallback((id: string) => {
    setSelectedCompareIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const clearCompareSelection = useCallback(() => {
    setSelectedCompareIds(new Set())
    setViewMode("summary")
  }, [])

  const compareRows = useMemo(
    () => sidebarRows.filter((row) => selectedCompareIds.has(row.id)),
    [sidebarRows, selectedCompareIds],
  )

  if (rows.length === 0 && inventoryCount === 0) return null

  return {
    pageRows: rows,
    switchRows: sidebarRows,
    compareRows,
    totalCount,
    inventoryCount,
    filteredCount,
    sidebarOpen,
    setSidebarOpen,
    viewMode,
    setViewMode,
    selectedCompareIds,
    toggleCompareSelection,
    clearCompareSelection,
    switchFilters,
    contextFilters,
    onContextFilterChange,
    onClearContextFilters,
    searchQuery,
    onSearchQueryChange,
    searchPlaceholder,
    hasFilters,
  }
}

export function DnsViewProvider({
  children,
  ...props
}: DnsViewProps & { children: React.ReactNode }) {
  const vm = useDnsViewModel(props)
  if (!vm) {
    return <DnsEmptyState hasFilters={props.hasFilters} />
  }
  return <DnsViewContext.Provider value={vm}>{children}</DnsViewContext.Provider>
}

export function DnsMainPanel({
  children,
  className,
}: {
  children?: React.ReactNode
  className?: string
}) {
  const {
    pageRows,
    compareRows,
    switchRows,
    totalCount,
    filteredCount,
    sidebarOpen,
    setSidebarOpen,
    hasFilters,
    viewMode,
    setViewMode,
    switchFilters,
    contextFilters,
    onContextFilterChange,
    onClearContextFilters,
    searchQuery,
    onSearchQueryChange,
    searchPlaceholder,
  } = useDnsViewContext()

  const showingFiltered = Boolean(hasFilters) && filteredCount !== totalCount
  const canCompare = compareRows.length >= 2

  return (
    <div className={cn("min-w-0 space-y-4", className)}>
      <DnsTopBar
        browseCount={totalCount}
        totalCount={showingFiltered ? filteredCount : undefined}
        sidebarOpen={sidebarOpen}
        onOpenSidebar={() => setSidebarOpen(true)}
        viewMode={viewMode}
        onViewModeChange={(mode) => {
          if (mode === "comparison" && !canCompare) return
          setViewMode(mode)
        }}
        compareEligibleCount={compareRows.length}
      />
      {viewMode === "comparison" ? (
        <DnsComparisonPanel rows={compareRows} />
      ) : (
        <>
          <DnsPostureInsights rows={switchRows} />
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {pageRows.length} DNS record{pageRows.length === 1 ? "" : "s"} on this page
              {showingFiltered ? ` · ${filteredCount} match filters` : ""}
            </p>
            <DnsFilterBar
              searchQuery={searchQuery}
              onSearchQueryChange={onSearchQueryChange}
              searchPlaceholder={searchPlaceholder}
              filters={switchFilters ?? []}
              contextFilters={contextFilters}
              onContextFilterChange={onContextFilterChange}
              onClearContextFilters={onClearContextFilters}
            />
          </div>
          {pageRows.length === 0 ? (
            <div className="rounded-2xl border border-border/70 bg-card/50 py-16 text-center">
              <p className="text-sm font-medium text-foreground">No DNS records match this view</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Adjust filters, search, or clear them to see more results.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {pageRows.map((row) => (
                <DnsSummaryCard
                  key={row.id}
                  row={row}
                  href={`/cubesight/assets/dns/${row.id}`}
                />
              ))}
            </div>
          )}
        </>
      )}
      {children}
    </div>
  )
}

export function DnsSwitchPanel({ className }: { className?: string }) {
  const {
    switchRows,
    inventoryCount,
    sidebarOpen,
    setSidebarOpen,
    setViewMode,
    selectedCompareIds,
    toggleCompareSelection,
    clearCompareSelection,
  } = useDnsViewContext()

  if (!sidebarOpen || inventoryCount === 0) return null

  return (
    <aside
      className={cn(
        "w-full shrink-0 md:w-[280px] md:min-w-[280px] md:max-w-[280px] md:sticky md:top-4 md:self-start",
        className,
      )}
    >
      <DnsSwitchSidebar
        rows={switchRows}
        onClose={() => setSidebarOpen(false)}
        onCompareSelected={() => setViewMode("comparison")}
        selectedCompareIds={selectedCompareIds}
        onToggleCompare={toggleCompareSelection}
        onClearSelection={clearCompareSelection}
      />
    </aside>
  )
}

export function DnsViewGrid({
  children,
  className,
}: {
  children?: React.ReactNode
  className?: string
}) {
  const { sidebarOpen, inventoryCount } = useDnsViewContext()
  const showSidebar = sidebarOpen && inventoryCount > 0

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 md:items-start",
        showSidebar ? "md:grid-cols-[minmax(0,1fr)_280px]" : "md:grid-cols-1",
        className,
      )}
    >
      <DnsMainPanel>{children}</DnsMainPanel>
      <DnsSwitchPanel />
    </div>
  )
}

export function DnsView(props: DnsViewProps) {
  const { children, className, ...rest } = props
  return (
    <DnsViewProvider {...rest}>
      <DnsViewGrid className={className}>{children}</DnsViewGrid>
    </DnsViewProvider>
  )
}

export function DnsViewSkeleton({ cardCount = 5 }: { cardCount?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_280px] md:items-start">
      <div className="min-w-0 space-y-4">
        <Skeleton className="h-8 w-48 rounded-lg" />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Skeleton className="h-9 w-full rounded-lg" />
        <div className="flex flex-col gap-3">
          {Array.from({ length: cardCount }).map((_, index) => (
            <div key={index} className={cn(ASSET_CARD_CLASS, "space-y-3 overflow-hidden p-4")}>
              <div className="flex gap-3">
                <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Skeleton className="h-5 w-14 rounded-full" />
                    <Skeleton className="h-5 w-12 rounded-full" />
                  </div>
                  <Skeleton className="h-6 w-48 max-w-full" />
                  <Skeleton className="h-3 w-40" />
                </div>
              </div>
              <Skeleton className="h-8 w-full rounded-full" />
            </div>
          ))}
        </div>
      </div>
      <Skeleton className="h-[420px] w-full rounded-2xl md:w-[280px]" />
    </div>
  )
}
