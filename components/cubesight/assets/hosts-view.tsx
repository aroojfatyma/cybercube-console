"use client"

import React, { createContext, useCallback, useContext, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  ChartPie,
  CheckCircle2,
  Cpu,
  Globe,
  KeyRound,
  Layers,
  Monitor,
  Network,
  Route,
  ShieldAlert,
  Tag,
  XCircle,
} from "lucide-react"
import { Bar, BarChart, Cell, Label, LabelList, Pie, PieChart, XAxis, YAxis } from "recharts"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"
import { ASSET_CARD_CLASS } from "@/components/cubesight/assets/domains-layout"
import {
  deriveHostHealthScore,
  getHostCnameChain,
  getHostDnsTypeCounts,
  getHostPorts,
  getHostPtr,
  getHostTechnologies,
  HostHeroCard,
  HOST_CARD_CLASS,
  HostsEmptyState,
  HostsFilterBar,
  HostsSwitchSidebar,
  HostsTopBar,
  HostSummaryCard,
  PortChip,
  type HostSwitchFilterDef,
} from "@/components/cubesight/assets/hosts-layout"

type HostViewMode = "summary" | "comparison"

const HOST_COMPARISON_CHIP_COLORS = [
  "bg-chart-1",
  "bg-chart-3",
  "bg-chart-2",
  "bg-chart-5",
  "bg-chart-4",
]

const HOST_COMPARISON_FIELDS: { key: string; label: string; mono?: boolean }[] = [
  { key: "status", label: "Status" },
  { key: "tag", label: "Primary Tag" },
  { key: "risk", label: "Risk" },
  { key: "resolvedIp", label: "Resolved IP", mono: true },
  { key: "domain", label: "Parent Domain" },
  { key: "httpStatus", label: "HTTP Status", mono: true },
  { key: "webHosting", label: "Web Hosting" },
  { key: "asn", label: "ASN" },
  { key: "provider", label: "Provider" },
  { key: "location", label: "Location" },
  { key: "ports", label: "Open Ports" },
  { key: "technologies", label: "Technologies" },
  { key: "health", label: "Health Score" },
  { key: "resolvable", label: "Resolvable" },
  { key: "lastSeen", label: "Last Seen" },
]

function hostComparisonValue(
  row: AssetRow,
  key: string,
  portsByHostname?: Map<string, Set<string>>,
): string {
  switch (key) {
    case "status":
      return str(row.status) || "—"
    case "tag":
      return str((row as { tagName?: string }).tagName) || str((row as { tag?: string }).tag) || "—"
    case "risk":
      return str(row.risk) || "—"
    case "resolvedIp":
      return str((row as { resolvedIp?: string }).resolvedIp) || str((row as { ip?: string }).ip) || "—"
    case "domain":
      return str(row.domain) || "—"
    case "httpStatus":
      return str((row as { httpStatus?: string }).httpStatus) || "—"
    case "webHosting": {
      const scan = (row as { webHostingScan?: { is_web_hosting?: boolean } | null }).webHostingScan
      if (!scan) return "—"
      return scan.is_web_hosting ? "Yes" : "No"
    }
    case "asn": {
      const asn = str((row as { asn?: string }).asn)
      const asnOrg = str((row as { asnOrg?: string }).asnOrg) || str((row as { asnOwner?: string }).asnOwner)
      return asn ? `AS${asn}${asnOrg ? ` · ${asnOrg}` : ""}` : "—"
    }
    case "provider":
      return (
        str((row as { hostingInfo?: string }).hostingInfo) ||
        str((row as { ispName?: string }).ispName) ||
        str((row as { isp?: string }).isp) ||
        "—"
      )
    case "location": {
      const country = str((row as { country?: string }).country)
      const region = str((row as { region?: string }).region)
      return [country, region].filter(Boolean).join(", ") || "—"
    }
    case "ports": {
      const count = getHostPorts(row, portsByHostname).length
      return count > 0 ? String(count) : "—"
    }
    case "technologies": {
      const count = getHostTechnologies(row).length
      return count > 0 ? String(count) : "—"
    }
    case "health":
      return `${deriveHostHealthScore(row, portsByHostname)}%`
    case "resolvable": {
      const value = str((row as { isResolvable?: string }).isResolvable)
      return value || "—"
    }
    case "lastSeen":
      return str(row.lastSeen) || "—"
    default:
      return "—"
  }
}

function HostsComparisonPanel({
  rows,
  portsByHostname,
}: {
  rows: AssetRow[]
  portsByHostname?: Map<string, Set<string>>
}) {
  if (rows.length < 2) {
    return (
      <div className={cn(ASSET_CARD_CLASS, "py-12 text-center")}>
        <p className="text-sm font-medium text-foreground">Need at least two hostnames to compare</p>
        <p className="mt-1 text-xs text-muted-foreground">Select at least two hostnames in the switch panel.</p>
      </div>
    )
  }

  return (
    <div className={cn(ASSET_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/70 px-4 py-3 sm:px-5">
        <h3 className="text-sm font-semibold text-foreground">Hostname Comparison</h3>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Side-by-side view of {rows.length} selected hostname{rows.length === 1 ? "" : "s"}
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
                        HOST_COMPARISON_CHIP_COLORS[index % HOST_COMPARISON_CHIP_COLORS.length],
                      )}
                    />
                    <span className="truncate font-mono">{row.name}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {HOST_COMPARISON_FIELDS.map((field) => {
              const values = rows.map((row) => hostComparisonValue(row, field.key, portsByHostname))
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
                          highlight && "bg-primary/5",
                        )}
                      >
                        {value}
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

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

function displayOrDash(value: unknown): string {
  const text = str(value)
  return text || "—"
}

function SectionCard({
  title,
  subtitle,
  icon: Icon,
  children,
  className,
  headerRight,
  compact,
}: {
  title: string
  subtitle?: string
  icon?: React.ComponentType<{ className?: string }>
  children: React.ReactNode
  className?: string
  headerRight?: React.ReactNode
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
      <div className={cn("flex items-start justify-between gap-2", compact ? "mb-2 sm:mb-3" : "mb-4")}>
        <div className="flex min-w-0 items-start gap-2">
          {Icon && (
            <div
              className={cn(
                "flex shrink-0 items-center justify-center rounded-md bg-chart-3/15",
                compact ? "h-6 w-6 sm:h-7 sm:w-7" : "h-7 w-7",
              )}
            >
              <Icon className={cn("text-chart-3", compact ? "h-3 w-3 sm:h-3.5 sm:w-3.5" : "h-3.5 w-3.5")} />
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
        {headerRight}
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  )
}

function OpenPortsCard({
  row,
  portsByHostname,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  portsByHostname?: Map<string, Set<string>>
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const ports = getHostPorts(row, portsByHostname)

  return (
    <SectionCard
      title="Open Ports"
      subtitle="Exposed services on this hostname"
      icon={Layers}
      compact
      headerRight={
        ports.length > 0 ? (
          <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            {ports.length} open
          </span>
        ) : null
      }
    >
      {ports.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {ports.map((port, index) => (
            <PortChip
              key={port}
              port={port}
              index={index}
              onClick={() => onQuickFilterNavigate("portsServices", "port", port)}
            />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No open ports recorded for this hostname.</p>
      )}
      {ports.length > 0 && (
        <button
          type="button"
          onClick={() => onQuickFilterNavigate("portsServices", "hostname", row.name)}
          className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-primary transition hover:underline"
        >
          View all services for this host
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      )}
    </SectionCard>
  )
}

function DnsRoutingCard({ row }: { row: AssetRow }) {
  const ptr = getHostPtr(row)
  const cnameChain = getHostCnameChain(row)
  const dnsCounts = getHostDnsTypeCounts(row)
  const dnsTotal = dnsCounts.reduce((sum, item) => sum + item.value, 0)

  return (
    <SectionCard
      title="DNS Routing"
      subtitle={dnsTotal > 0 ? `${dnsTotal} record${dnsTotal === 1 ? "" : "s"} from enrichment` : "PTR and CNAME chain"}
      icon={Route}
      compact
    >
      <div className="space-y-4">
        {dnsCounts.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {dnsCounts.map((item) => (
              <span
                key={item.type}
                className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-muted/25 px-2 py-1 text-[11px]"
              >
                <span className="font-semibold text-foreground">{item.type}</span>
                <span className="tabular-nums text-muted-foreground">{item.value}</span>
              </span>
            ))}
          </div>
        )}
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">PTR Record</p>
          {ptr ? (
            <div className="rounded-lg border border-border/60 bg-muted/25 px-3 py-2.5 font-mono text-xs text-primary">
              {ptr}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No PTR record available.</p>
          )}
        </div>
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">CNAME Chain</p>
          {cnameChain ? (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {cnameChain.split(" → ").map((segment, index, segments) => (
                <React.Fragment key={`${segment}-${index}`}>
                  <span
                    className={cn(
                      "rounded-md border px-2 py-1 font-mono",
                      index === 0
                        ? "border-primary/40 bg-primary/10 text-foreground"
                        : "border-border/70 bg-muted/30 text-foreground/90",
                    )}
                  >
                    {segment}
                  </span>
                  {index < segments.length - 1 && (
                    <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground" />
                  )}
                </React.Fragment>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No CNAME records linked to this hostname.</p>
          )}
        </div>
      </div>
    </SectionCard>
  )
}

function TechnologiesCard({ row }: { row: AssetRow }) {
  const technologies = getHostTechnologies(row)

  return (
    <SectionCard
      title="Technology Stack"
      subtitle="Detected software"
      icon={Cpu}
      compact
      headerRight={
        technologies.length > 0 ? (
          <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            {technologies.length} detected
          </span>
        ) : null
      }
    >
      {technologies.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {technologies.map((tech) => (
            <Badge
              key={tech}
              variant="outline"
              className="h-7 border-violet-500/35 bg-violet-500/10 px-2.5 text-[11px] font-medium text-violet-200"
            >
              {tech}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No technologies fingerprinted yet.</p>
      )}
    </SectionCard>
  )
}

function SecurityPostureCard({
  row,
  portsByHostname,
}: {
  row: AssetRow
  portsByHostname?: Map<string, Set<string>>
}) {
  const hasCertificate = Boolean(str((row as { certificateId?: string }).certificateId))
  const httpStatus = str((row as { httpStatus?: string }).httpStatus)
  const httpNum = Number(httpStatus)
  const headersOk = httpStatus && !Number.isNaN(httpNum) && httpNum < 400
  const isResolvable = str((row as { isResolvable?: string }).isResolvable)
  const healthScore = deriveHostHealthScore(row, portsByHostname)

  const checks = [
    { label: hasCertificate ? "Valid TLS certificate" : "No TLS certificate", ok: hasCertificate },
    {
      label: headersOk
        ? `HTTP ${httpStatus} — healthy response`
        : httpStatus
          ? `HTTP ${httpStatus} — check response`
          : "HTTP status unknown",
      ok: headersOk,
    },
    {
      label:
        isResolvable === "Yes"
          ? "DNS resolves"
          : isResolvable === "No"
            ? "DNS does not resolve"
            : "Resolvability unknown",
      ok: isResolvable === "Yes",
    },
    { label: `Exposure health score: ${healthScore}%`, ok: healthScore >= 70 },
  ]

  return (
    <SectionCard title="Security Posture" subtitle="Certificate, HTTP, and exposure signals" icon={ShieldAlert} compact>
      <div className="space-y-2.5">
        {checks.map((check) => (
          <div
            key={check.label}
            className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5"
          >
            {check.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-chart-3" />
            ) : (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            )}
            <span className="text-xs leading-relaxed text-foreground/90">{check.label}</span>
          </div>
        ))}
      </div>
    </SectionCard>
  )
}

function NetworkContextCard({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const resolvedIp = str((row as { resolvedIp?: string }).resolvedIp) || str((row as { ip?: string }).ip)
  const asn = str((row as { asn?: string }).asn)
  const asnOrg = str((row as { asnOrg?: string }).asnOrg) || str((row as { asnOwner?: string }).asnOwner)
  const asnName = str((row as { asnName?: string }).asnName)
  const provider =
    str((row as { hostingInfo?: string }).hostingInfo) ||
    str((row as { ispName?: string }).ispName) ||
    str((row as { isp?: string }).isp)
  const country = str((row as { country?: string }).country)
  const region = str((row as { region?: string }).region)
  const domain = str(row.domain)
  const discoverySource = str((row as { discoverySource?: string }).discoverySource)

  const lines = [
    {
      label: "Resolved IP",
      value: resolvedIp,
      mono: true,
      onClick: resolvedIp ? () => onQuickFilterNavigate("ips", "ip", resolvedIp) : undefined,
    },
    { label: "ASN", value: asn ? `AS${asn}${asnOrg ? ` · ${asnOrg}` : ""}` : "" },
    { label: "ASN Name", value: asnName },
    { label: "Provider / ISP", value: provider },
    { label: "Location", value: [country, region].filter(Boolean).join(", ") },
    {
      label: "Parent Domain",
      value: domain,
      onClick: domain ? () => onQuickFilterNavigate("hosts", "domain", domain) : undefined,
    },
    { label: "Discovery", value: discoverySource },
  ]

  return (
    <SectionCard title="Network Context" subtitle="Infrastructure and discovery metadata" icon={Network} compact>
      <div>
        {lines.map((line) => (
          <div
            key={line.label}
            className="flex items-start justify-between gap-4 border-b border-border/70 py-2.5 last:border-0"
          >
            <span className="shrink-0 text-xs font-medium text-muted-foreground">{line.label}</span>
            {line.onClick && line.value ? (
              <button
                type="button"
                onClick={line.onClick}
                className={cn(
                  "max-w-[65%] text-right text-xs text-primary hover:underline",
                  line.mono && "font-mono",
                )}
              >
                {line.value}
              </button>
            ) : (
              <span
                className={cn(
                  "max-w-[65%] text-right text-xs text-foreground/90",
                  line.mono && "font-mono",
                  !line.value && "text-muted-foreground",
                )}
              >
                {displayOrDash(line.value)}
              </span>
            )}
          </div>
        ))}
      </div>
    </SectionCard>
  )
}

function RelatedNavigationCard({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const domain = str(row.domain)
  const resolvedIp = str((row as { resolvedIp?: string }).resolvedIp) || str((row as { ip?: string }).ip)

  const links = [
    domain ? { label: "Filter by parent domain", value: domain, type: "hosts" as const, key: "domain" } : null,
    resolvedIp ? { label: "View linked IP", value: resolvedIp, type: "ips" as const, key: "ip" } : null,
    { label: "View port services", value: row.name, type: "portsServices" as const, key: "hostname" },
    domain ? { label: "Open domain asset", value: domain, type: "domains" as const, key: "domain" } : null,
  ].filter(Boolean) as { label: string; value: string; type: AssetTypeId; key: string }[]

  return (
    <SectionCard title="Related Assets" subtitle="Jump to linked inventory views" icon={Globe} compact>
      <div className="flex flex-col gap-2">
        {links.map((link) => (
          <button
            key={`${link.type}-${link.key}-${link.value}`}
            type="button"
            onClick={() => onQuickFilterNavigate(link.type, link.key, link.value)}
            className="group flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5 text-left transition hover:border-primary/40 hover:bg-muted/35"
          >
            <span className="text-xs text-foreground/90">{link.label}</span>
            <span className="inline-flex items-center gap-1 font-mono text-xs text-primary">
              {link.value}
              <ArrowRight className="h-3 w-3 opacity-60 transition group-hover:opacity-100" />
            </span>
          </button>
        ))}
      </div>
    </SectionCard>
  )
}

export type HostsViewProps = {
  rows: AssetRow[]
  switchRows?: AssetRow[]
  allRows?: AssetRow[]
  portsByHostname?: Map<string, Set<string>>
  onQuickFilterNavigate?: (targetType: AssetTypeId, filterKey: string, value: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  className?: string
  hasFilters?: boolean
  router?: ReturnType<typeof useRouter>
  switchFilters?: HostSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
}

type HostsViewContextValue = {
  pageRows: AssetRow[]
  switchRows: AssetRow[]
  compareRows: AssetRow[]
  totalCount: number
  inventoryCount: number
  filteredCount: number
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  viewMode: HostViewMode
  setViewMode: (mode: HostViewMode) => void
  selectedCompareIds: Set<string>
  toggleCompareSelection: (id: string) => void
  clearCompareSelection: () => void
  switchFilters?: HostSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  portsByHostname?: Map<string, Set<string>>
  hasFilters?: boolean
}

const HostsViewContext = createContext<HostsViewContextValue | null>(null)

function useHostsViewContext() {
  const ctx = useContext(HostsViewContext)
  if (!ctx) throw new Error("Hosts view components must be used within HostsViewProvider")
  return ctx
}

function useHostsViewModel(props: HostsViewProps): HostsViewContextValue | null {
  const {
    rows,
    switchRows,
    allRows,
    portsByHostname,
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
  const [viewMode, setViewMode] = useState<HostViewMode>("summary")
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
    portsByHostname,
    hasFilters,
  }
}

export function HostsViewProvider({
  children,
  ...props
}: HostsViewProps & { children: React.ReactNode }) {
  const vm = useHostsViewModel(props)

  if (!vm) {
    return <HostsEmptyState hasFilters={props.hasFilters} />
  }

  return <HostsViewContext.Provider value={vm}>{children}</HostsViewContext.Provider>
}

export function HostsMainPanel({
  children,
  className,
}: {
  children?: React.ReactNode
  className?: string
}) {
  const {
    pageRows,
    compareRows,
    totalCount,
    filteredCount,
    portsByHostname,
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
  } = useHostsViewContext()

  const showingFiltered = Boolean(hasFilters) && filteredCount !== totalCount
  const canCompare = compareRows.length >= 2

  return (
    <div className={cn("min-w-0 space-y-4", className)}>
      <HostsTopBar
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
        <HostsComparisonPanel rows={compareRows} portsByHostname={portsByHostname} />
      ) : (
        <>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {pageRows.length} hostname{pageRows.length === 1 ? "" : "s"} on this page
              {showingFiltered ? ` · ${filteredCount} match filters` : ""}
            </p>
            <HostsFilterBar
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
              <p className="text-sm font-medium text-foreground">No hostnames match this view</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Adjust filters, search, or clear them to see more results.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {pageRows.map((row) => (
                <HostSummaryCard
                  key={row.id}
                  row={row}
                  portsByHostname={portsByHostname}
                  href={`/cubesight/assets/hosts/${row.id}`}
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

export function HostsSwitchPanel({ className }: { className?: string }) {
  const {
    switchRows,
    inventoryCount,
    sidebarOpen,
    setSidebarOpen,
    setViewMode,
    portsByHostname,
    selectedCompareIds,
    toggleCompareSelection,
    clearCompareSelection,
  } = useHostsViewContext()

  if (!sidebarOpen || inventoryCount === 0) return null

  return (
    <aside
      className={cn(
        "w-full shrink-0 md:w-[280px] md:min-w-[280px] md:max-w-[280px] md:sticky md:top-4 md:self-start",
        className,
      )}
    >
      <HostsSwitchSidebar
        rows={switchRows}
        onClose={() => setSidebarOpen(false)}
        onCompareSelected={() => setViewMode("comparison")}
        selectedCompareIds={selectedCompareIds}
        onToggleCompare={toggleCompareSelection}
        onClearSelection={clearCompareSelection}
        portsByHostname={portsByHostname}
      />
    </aside>
  )
}

export function HostsViewGrid({
  children,
  className,
}: {
  children?: React.ReactNode
  className?: string
}) {
  const { sidebarOpen, inventoryCount } = useHostsViewContext()
  const showSidebar = sidebarOpen && inventoryCount > 0

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 md:items-start",
        showSidebar ? "md:grid-cols-[minmax(0,1fr)_280px]" : "md:grid-cols-1",
        className,
      )}
    >
      <HostsMainPanel>{children}</HostsMainPanel>
      <HostsSwitchPanel />
    </div>
  )
}

export function HostsView(props: HostsViewProps & { children?: React.ReactNode }) {
  const { children, className, ...providerProps } = props
  const pageKey = providerProps.rows.map((row) => row.id).join(",")

  return (
    <HostsViewProvider key={pageKey} {...providerProps}>
      <HostsViewGrid className={className}>{children}</HostsViewGrid>
    </HostsViewProvider>
  )
}

function HostSummaryCardSkeleton() {
  return (
    <div className={cn(HOST_CARD_CLASS, "overflow-hidden p-4")}>
      <div className="flex flex-wrap items-start gap-3">
        <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-5 w-24 rounded-full" />
          </div>
          <Skeleton className="h-6 w-3/4 max-w-sm" />
          <Skeleton className="h-3 w-2/3 max-w-xs" />
        </div>
        <Skeleton className="h-16 w-16 shrink-0 rounded-full" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-16 rounded-xl" />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-3 w-24" />
      </div>
    </div>
  )
}

export function HostsViewSkeleton({ cardCount = 5 }: { cardCount?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_280px] md:items-start">
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-8 w-24 rounded-md" />
        </div>

        <div className="space-y-2.5">
          <Skeleton className="h-4 w-44" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 min-w-0 flex-1 rounded-lg" />
            <Skeleton className="h-9 w-10 shrink-0 rounded-lg" />
          </div>
          <div className="flex gap-2 overflow-hidden">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-9 w-24 shrink-0 rounded-md" />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {Array.from({ length: cardCount }).map((_, index) => (
            <HostSummaryCardSkeleton key={index} />
          ))}
        </div>

        <div className={cn(ASSET_CARD_CLASS, "flex flex-wrap items-center justify-between gap-3 px-4 py-3")}>
          <Skeleton className="h-4 w-44" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-24 rounded-md" />
            <Skeleton className="h-8 w-20 rounded-md" />
          </div>
        </div>
      </div>

      <aside className="w-full shrink-0 md:w-[280px] md:min-w-[280px] md:max-w-[280px] md:sticky md:top-4 md:self-start">
        <div className={cn(HOST_CARD_CLASS, "flex flex-col overflow-hidden")}>
          <div className="px-4 py-4">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="mt-1.5 h-3 w-24" />
          </div>
          <div className="px-4 pb-3">
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
          <div className="px-3 pb-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className={cn("px-2 py-3", index < 4 && "border-b border-border/70")}
              >
                <Skeleton className="h-4 w-[85%]" />
                <Skeleton className="mt-2 h-3 w-[55%]" />
              </div>
            ))}
          </div>
          <div className="border-t border-border/70 px-4 py-3">
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
        </div>
      </aside>
    </div>
  )
}

export type HostDetailViewProps = {
  row: AssetRow
  portsByHostname?: Map<string, Set<string>>
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  router?: ReturnType<typeof useRouter>
}

type HostDetailTabId = "overview" | "tags" | "dns" | "web" | "security" | "related" | "raw"

const HOST_DETAIL_TABS: { id: HostDetailTabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "tags", label: "Tags" },
  { id: "dns", label: "DNS" },
  { id: "web", label: "Web Activity" },
  { id: "security", label: "Security" },
  { id: "related", label: "Related" },
  { id: "raw", label: "All Data" },
]

type EnrichmentTagDetail = { key: string; name: string; value?: boolean; evidence?: string }

function HostMetricTile({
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
  accentClass: string
  onClick?: () => void
}) {
  const TagName = onClick ? "button" : "div"
  return (
    <TagName
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={cn(
        ASSET_CARD_CLASS,
        "flex h-full min-w-0 flex-col p-3.5 text-left transition sm:p-4",
        onClick && "hover:border-primary/40 hover:bg-muted/20",
      )}
    >
      <div className="mb-2.5 flex items-start justify-between gap-2">
        <span className="min-w-0 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border/60 bg-muted/40",
            accentClass,
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">{value}</p>
      {hint && (
        <p className="mt-1 truncate text-[11px] text-muted-foreground" title={hint}>
          {hint}
        </p>
      )}
    </TagName>
  )
}

function HostChartCenterLabel({
  viewBox,
  primary,
  secondary,
}: {
  viewBox?: { cx?: number; cy?: number }
  primary: string
  secondary: string
}) {
  if (!viewBox || viewBox.cx == null || viewBox.cy == null) return null
  const { cx, cy } = viewBox
  return (
    <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
      <tspan x={cx} y={cy - 4} fill="var(--foreground)" fontSize="20" fontWeight="700">
        {primary}
      </tspan>
      <tspan x={cx} y={cy + 14} fill="var(--muted-foreground)" fontSize="10">
        {secondary}
      </tspan>
    </text>
  )
}

function DiscoverySourcesChart({ row }: { row: AssetRow }) {
  const sources = Array.isArray(row.discoverySources)
    ? (row.discoverySources as string[])
    : str(row.discoverySource)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)

  const counts = useMemo(() => {
    const map = new Map<string, number>()
    sources.forEach((source) => map.set(source, (map.get(source) || 0) + 1))
    const palette = ["var(--chart-1)", "var(--chart-3)", "var(--chart-2)", "var(--chart-5)", "var(--chart-4)"]
    return Array.from(map.entries()).map(([name, value], index) => ({
      name,
      value,
      fill: palette[index % palette.length],
    }))
  }, [sources])

  const total = counts.reduce((sum, item) => sum + item.value, 0)
  const chartConfig = useMemo(() => {
    const config: ChartConfig = {}
    counts.forEach((item) => {
      config[item.name] = { label: item.name, color: item.fill }
    })
    return config
  }, [counts])

  return (
    <SectionCard
      title="Discovery Sources"
      subtitle={total > 0 ? `${total} source signal${total === 1 ? "" : "s"}` : "No discovery sources yet"}
      icon={ChartPie}
      compact
      className="h-full min-h-0"
    >
      {total === 0 ? (
        <p className="flex min-h-36 items-center justify-center text-sm text-muted-foreground">
          Run enrichment to populate discovery sources.
        </p>
      ) : (
        <div className="flex min-h-36 w-full flex-col items-center gap-3 sm:flex-row sm:items-center">
          <ChartContainer
            config={chartConfig}
            className="mx-auto aspect-square h-32 w-32 shrink-0 sm:h-36 sm:w-36"
          >
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent nameKey="name" />} />
              <Pie
                data={counts}
                dataKey="value"
                nameKey="name"
                innerRadius="58%"
                outerRadius="88%"
                paddingAngle={counts.length > 1 ? 2 : 0}
                strokeWidth={0}
              >
                {counts.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
                <Label
                  content={({ viewBox }) => (
                    <HostChartCenterLabel
                      viewBox={viewBox as { cx?: number; cy?: number }}
                      primary={String(total)}
                      secondary="sources"
                    />
                  )}
                />
              </Pie>
            </PieChart>
          </ChartContainer>
          <div className="flex w-full min-w-0 flex-1 flex-col gap-1.5">
            {counts.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/20 px-2.5 py-1.5 text-xs"
              >
                <span className="inline-flex min-w-0 items-center gap-2 text-foreground/90">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.fill }} />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </SectionCard>
  )
}

function HostCompositionChart({
  ports,
  technologies,
  discovery,
  activityTags,
  dnsRecords,
}: {
  ports: number
  technologies: number
  discovery: number
  activityTags: number
  dnsRecords: number
}) {
  const data = useMemo(
    () =>
      [
        { name: "Ports", value: ports, fill: "var(--chart-1)" },
        { name: "Technologies", value: technologies, fill: "var(--chart-3)" },
        { name: "Discovery", value: discovery, fill: "var(--chart-2)" },
        { name: "Activity tags", value: activityTags, fill: "var(--chart-4)" },
        { name: "DNS", value: dnsRecords, fill: "var(--chart-5)" },
      ].filter((item) => item.value > 0),
    [ports, technologies, discovery, activityTags, dnsRecords],
  )

  const total = data.reduce((sum, item) => sum + item.value, 0)
  const chartConfig = useMemo(() => {
    const config: ChartConfig = {}
    data.forEach((item) => {
      config[item.name] = { label: item.name, color: item.fill }
    })
    return config
  }, [data])

  return (
    <SectionCard
      title="Hostname Composition"
      icon={ChartPie}
      subtitle={total > 0 ? `${total} enrichment signals` : "No enrichment signals yet"}
      compact
      className="h-full min-h-0"
    >
      {total === 0 ? (
        <p className="flex min-h-36 items-center justify-center text-sm text-muted-foreground">
          Run enrichment to populate composition.
        </p>
      ) : (
        <div className="flex min-h-36 w-full flex-col items-center gap-3 sm:flex-row sm:items-center">
          <ChartContainer
            config={chartConfig}
            className="mx-auto aspect-square h-32 w-32 shrink-0 sm:h-36 sm:w-36"
          >
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent nameKey="name" />} />
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius="58%"
                outerRadius="88%"
                paddingAngle={data.length > 1 ? 2 : 0}
                strokeWidth={0}
              >
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
                <Label
                  content={({ viewBox }) => (
                    <HostChartCenterLabel
                      viewBox={viewBox as { cx?: number; cy?: number }}
                      primary={String(total)}
                      secondary="signals"
                    />
                  )}
                />
              </Pie>
            </PieChart>
          </ChartContainer>
          <div className="flex w-full min-w-0 flex-1 flex-col gap-1.5">
            {data.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/20 px-2.5 py-1.5 text-xs"
              >
                <span className="inline-flex min-w-0 items-center gap-2 text-foreground/90">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.fill }} />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </SectionCard>
  )
}

function HostDnsDistributionChart({ row }: { row: AssetRow }) {
  const counts = getHostDnsTypeCounts(row)
  const total = counts.reduce((sum, item) => sum + item.value, 0)
  const chartData = useMemo(
    () =>
      counts.map((item, index) => ({
        type: item.type,
        count: item.value,
        fill: ["var(--chart-1)", "var(--chart-3)", "var(--chart-2)", "var(--chart-5)", "var(--chart-4)"][
          index % 5
        ],
      })),
    [counts],
  )
  const chartConfig = useMemo(() => {
    const config: ChartConfig = { count: { label: "Records", color: "var(--chart-3)" } }
    chartData.forEach((item) => {
      config[item.type] = { label: item.type, color: item.fill }
    })
    return config
  }, [chartData])

  return (
    <SectionCard
      title="DNS Distribution"
      subtitle={total > 0 ? `${total} record${total === 1 ? "" : "s"}` : "No DNS records yet"}
      icon={Globe}
      compact
      className="h-full min-h-0"
    >
      {total === 0 ? (
        <p className="flex min-h-36 items-center justify-center text-sm text-muted-foreground">
          Enrichment DNS payloads will appear here.
        </p>
      ) : (
        <ChartContainer config={chartConfig} className="h-40 w-full">
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <XAxis dataKey="type" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
            <YAxis hide />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey="count" radius={[6, 6, 0, 0]}>
              {chartData.map((entry) => (
                <Cell key={entry.type} fill={entry.fill} />
              ))}
              <LabelList dataKey="count" position="top" fill="var(--foreground)" fontSize={11} />
            </Bar>
          </BarChart>
        </ChartContainer>
      )}
    </SectionCard>
  )
}

function HostActivityTagsChart({
  row,
  onOpenTags,
}: {
  row: AssetRow
  onOpenTags: () => void
}) {
  const activityTags = (Array.isArray(row.enrichmentActivityTagDetails)
    ? row.enrichmentActivityTagDetails
    : []) as EnrichmentTagDetail[]
  const trueCount = activityTags.filter((tag) => tag.value === true).length
  const falseCount = activityTags.filter((tag) => tag.value === false).length
  const unknownCount = Math.max(0, activityTags.length - trueCount - falseCount)
  const data = useMemo(
    () =>
      [
        { name: "True", value: trueCount, fill: "var(--chart-3)" },
        { name: "False", value: falseCount, fill: "var(--muted-foreground)" },
        { name: "Unset", value: unknownCount, fill: "var(--chart-4)" },
      ].filter((item) => item.value > 0),
    [trueCount, falseCount, unknownCount],
  )
  const total = activityTags.length
  const chartConfig = useMemo(() => {
    const config: ChartConfig = {}
    data.forEach((item) => {
      config[item.name] = { label: item.name, color: item.fill }
    })
    return config
  }, [data])

  return (
    <SectionCard
      title="Activity Tags"
      subtitle={total > 0 ? `${total} enrichment classifications` : "No activity tags yet"}
      icon={Tag}
      compact
      className="h-full min-h-0"
      headerRight={
        total > 0 ? (
          <button
            type="button"
            onClick={onOpenTags}
            className="text-[10px] font-medium text-primary hover:underline"
          >
            View all
          </button>
        ) : null
      }
    >
      {total === 0 ? (
        <p className="flex min-h-36 items-center justify-center text-sm text-muted-foreground">
          Activity tags appear after enrichment.
        </p>
      ) : (
        <div className="flex min-h-36 w-full flex-col items-center gap-3 sm:flex-row sm:items-center">
          <ChartContainer
            config={chartConfig}
            className="mx-auto aspect-square h-28 w-28 shrink-0 sm:h-32 sm:w-32"
          >
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent nameKey="name" />} />
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius="58%"
                outerRadius="88%"
                paddingAngle={data.length > 1 ? 2 : 0}
                strokeWidth={0}
              >
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
                <Label
                  content={({ viewBox }) => (
                    <HostChartCenterLabel
                      viewBox={viewBox as { cx?: number; cy?: number }}
                      primary={String(trueCount)}
                      secondary="true"
                    />
                  )}
                />
              </Pie>
            </PieChart>
          </ChartContainer>
          <div className="flex w-full min-w-0 flex-1 flex-col gap-1.5">
            {data.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/20 px-2.5 py-1.5 text-xs"
              >
                <span className="inline-flex min-w-0 items-center gap-2 text-foreground/90">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.fill }} />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </SectionCard>
  )
}

function HostTagsCard({ row }: { row: AssetRow }) {
  const tagName = str(row.tagName) || str(row.tag)
  const platformTags = (Array.isArray(row.tagDetails) ? row.tagDetails : []) as {
    key: string
    name: string
  }[]
  const activityTags = (Array.isArray(row.enrichmentActivityTagDetails)
    ? row.enrichmentActivityTagDetails
    : []) as EnrichmentTagDetail[]
  const categoryTags = (Array.isArray(row.enrichmentCategoryTagDetails)
    ? row.enrichmentCategoryTagDetails
    : []) as { key: string; name: string }[]

  return (
    <SectionCard title="Tags & Classification" icon={Tag} subtitle="Activity and category enrichment tags" compact>
      <div className="space-y-4">
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Primary tag</p>
          {tagName ? (
            <Badge variant="outline" className="border-chart-3/40 bg-chart-3/10 text-chart-3">
              {tagName}
            </Badge>
          ) : (
            <p className="text-sm text-muted-foreground">No primary tag</p>
          )}
        </div>
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Platform tags</p>
          {platformTags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {platformTags.map((tag) => (
                <Badge key={tag.key} variant="outline" className="text-xs">
                  {tag.name}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No platform tags</p>
          )}
        </div>
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Activity tags ({activityTags.length})
          </p>
          {activityTags.length > 0 ? (
            <div className="max-h-56 space-y-2 overflow-y-auto">
              {activityTags.map((tag) => (
                <div key={tag.key} className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-foreground">{tag.name}</span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "h-5 text-[10px]",
                        tag.value === false
                          ? "border-border/70 text-muted-foreground"
                          : "border-chart-3/40 bg-chart-3/10 text-chart-3",
                      )}
                    >
                      {tag.value === false ? "false" : tag.value === true ? "true" : "—"}
                    </Badge>
                  </div>
                  {tag.evidence && (
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{tag.evidence}</p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No activity tags yet.</p>
          )}
        </div>
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Category tags ({categoryTags.length})
          </p>
          {categoryTags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {categoryTags.map((tag) => (
                <Badge key={tag.key} variant="outline" className="border-primary/30 bg-primary/10 text-xs text-primary">
                  {tag.name}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No category tags yet.</p>
          )}
        </div>
      </div>
    </SectionCard>
  )
}

function HostWebActivityCard({ row }: { row: AssetRow }) {
  const scan = (row.webHostingScan as Record<string, unknown> | null | undefined) ?? null
  if (!scan) {
    return (
      <SectionCard title="Web Hosting Activity" icon={Monitor} subtitle="HTTPX / scanner web activity" compact>
        <p className="text-sm text-muted-foreground">No web hosting scan data yet.</p>
      </SectionCard>
    )
  }

  const isWebHosting = scan.is_web_hosting === true
  const results = Array.isArray(scan.results) ? scan.results : []
  const scalarEntries = Object.entries(scan).filter(
    ([key, value]) =>
      key !== "results" &&
      value != null &&
      value !== "" &&
      (typeof value === "string" || typeof value === "number" || typeof value === "boolean"),
  )

  return (
    <SectionCard
      title="Web Hosting Activity"
      icon={Monitor}
      subtitle={isWebHosting ? "Web hosting detected" : "No web hosting signal"}
      compact
      headerRight={
        <Badge
          variant="outline"
          className={cn(
            "h-5 text-[10px]",
            isWebHosting ? "border-chart-3/40 bg-chart-3/10 text-chart-3" : "border-border/70 text-muted-foreground",
          )}
        >
          {isWebHosting ? "Hosting" : "Inactive"}
        </Badge>
      }
    >
      <div className="space-y-3">
        {scalarEntries.length > 0 && (
          <div className="space-y-1.5">
            {scalarEntries.map(([key, value]) => (
              <div key={key} className="flex justify-between gap-3 text-xs">
                <span className="text-muted-foreground">
                  {key.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                </span>
                <span className="max-w-[70%] break-all text-right font-mono text-foreground/90">{String(value)}</span>
              </div>
            ))}
          </div>
        )}
        {results.length > 0 && (
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Results ({results.length})
            </p>
            <div className="max-h-56 space-y-2 overflow-y-auto">
              {results.map((item, index) => (
                <pre
                  key={index}
                  className="overflow-x-auto rounded-lg border border-border/60 bg-muted/20 p-2 font-mono text-[10px] text-foreground/85"
                >
                  {typeof item === "string" ? item : JSON.stringify(item, null, 2)}
                </pre>
              ))}
            </div>
          </div>
        )}
      </div>
    </SectionCard>
  )
}

function HostRawEnrichmentCard({ row }: { row: AssetRow }) {
  const payloads = [
    { label: "Enrichment Activity Tags", value: row.enrichmentActivityTags },
    { label: "Enrichment Category Tags", value: row.enrichmentCategoryTags },
    { label: "Web Hosting Scan", value: row.webHostingScan },
    { label: "Complete DNS Record", value: row.completeDnsRecord },
    { label: "DNS Records", value: row.dnsRecords },
    { label: "Open Ports", value: row.openPorts },
    { label: "Technologies", value: row.technologies },
    { label: "Discovery Sources", value: row.discoverySources },
  ].filter((item) => item.value != null)

  return (
    <SectionCard title="All Enrichment Payloads" icon={KeyRound} subtitle="Full JSON returned by the backend" compact>
      {payloads.length === 0 ? (
        <p className="text-sm text-muted-foreground">No enrichment payloads stored on this hostname yet.</p>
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

function HostOverviewPanel({
  row,
  portsByHostname,
  onQuickFilterNavigate,
  onOpenTab,
}: {
  row: AssetRow
  portsByHostname?: Map<string, Set<string>>
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
  onOpenTab: (tab: HostDetailTabId) => void
}) {
  const portCount = getHostPorts(row, portsByHostname).length
  const techCount = getHostTechnologies(row).length
  const discoveryCount = Array.isArray(row.discoverySources)
    ? (row.discoverySources as string[]).length
    : str(row.discoverySource)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean).length
  const dnsTotal = getHostDnsTypeCounts(row).reduce((sum, item) => sum + item.value, 0)
  const webScan = (row.webHostingScan as { is_web_hosting?: boolean } | null | undefined) ?? null
  const activityCount = Array.isArray(row.enrichmentActivityTagDetails)
    ? row.enrichmentActivityTagDetails.length
    : 0

  return (
    <div className="w-full min-w-0 space-y-3 sm:space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <HostMetricTile
          label="Open Ports"
          value={portCount}
          hint="Exposed services"
          icon={Layers}
          accentClass="text-chart-1"
          onClick={() => onOpenTab("security")}
        />
        <HostMetricTile
          label="Technologies"
          value={techCount}
          hint="Fingerprinted stack"
          icon={Cpu}
          accentClass="text-chart-3"
        />
        <HostMetricTile
          label="DNS Records"
          value={dnsTotal}
          hint="From enrichment"
          icon={Globe}
          accentClass="text-chart-5"
          onClick={() => onOpenTab("dns")}
        />
        <HostMetricTile
          label="Web Hosting"
          value={webScan == null ? "—" : webScan.is_web_hosting ? "Yes" : "No"}
          hint={activityCount > 0 ? `${activityCount} activity tags` : "From enrichment"}
          icon={Monitor}
          accentClass="text-chart-4"
          onClick={() => onOpenTab("web")}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2 lg:items-stretch">
        <DiscoverySourcesChart row={row} />
        <HostCompositionChart
          ports={portCount}
          technologies={techCount}
          discovery={discoveryCount}
          activityTags={activityCount}
          dnsRecords={dnsTotal}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-3 lg:items-stretch">
        <HostDnsDistributionChart row={row} />
        <HostActivityTagsChart row={row} onOpenTags={() => onOpenTab("tags")} />
        <OpenPortsCard row={row} portsByHostname={portsByHostname} onQuickFilterNavigate={onQuickFilterNavigate} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2 lg:items-stretch">
        <TechnologiesCard row={row} />
        <DnsRoutingCard row={row} />
      </div>
    </div>
  )
}

export function HostDetailView({
  row,
  portsByHostname,
  onQuickFilterNavigate,
  canEdit = false,
  canDelete = false,
  canRequestRemoval = false,
  onDeleteClick,
  onRequestRemovalClick,
  router: routerProp,
}: HostDetailViewProps) {
  const router = useRouter()
  const resolvedRouter = routerProp ?? router
  const [rescanning, setRescanning] = useState(false)
  const [activeTab, setActiveTab] = useState<HostDetailTabId>("overview")
  const [tabHostId, setTabHostId] = useState(row.id)
  if (tabHostId !== row.id) {
    setTabHostId(row.id)
    setActiveTab("overview")
  }

  const rowOrganizationId =
    (row as { organizationId?: number }).organizationId ??
    ((row as { orgId?: number }).orgId != null ? Number((row as { orgId?: number }).orgId) : undefined)

  const handleRescan = async () => {
    if (rescanning) return
    setRescanning(true)
    try {
      const orgId =
        (row as { organizationId?: number }).organizationId != null
          ? String((row as { organizationId?: number }).organizationId)
          : (row as { orgId?: string }).orgId
      const response = await apiClient.scanHostname(row.name, orgId || undefined)
      if (response.error) {
        toast.error(response.error || "Failed to start hostname rescan")
        return
      }
      toast.success(`Rescan started for ${row.name}`)
    } catch {
      toast.error("Failed to start hostname rescan")
    } finally {
      setRescanning(false)
    }
  }

  return (
    <div className="space-y-4">
      <HostHeroCard
        row={row}
        portsByHostname={portsByHostname}
        canEdit={canEdit}
        canDelete={canDelete}
        canRequestRemoval={canRequestRemoval}
        onDeleteClick={onDeleteClick}
        onRequestRemovalClick={onRequestRemovalClick}
        onRescan={handleRescan}
        rescanning={rescanning}
        onQuickFilterNavigate={onQuickFilterNavigate}
        router={resolvedRouter}
        rowOrganizationId={rowOrganizationId}
      />

      <div className={cn(ASSET_CARD_CLASS, "p-2 sm:p-2.5")}>
        <div className="flex gap-1 overflow-x-auto pb-0.5">
          {HOST_DETAIL_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition",
                activeTab === tab.id
                  ? "border border-chart-3/50 bg-chart-3/15 text-foreground"
                  : "border border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "overview" && (
        <HostOverviewPanel
          row={row}
          portsByHostname={portsByHostname}
          onQuickFilterNavigate={onQuickFilterNavigate}
          onOpenTab={setActiveTab}
        />
      )}
      {activeTab === "tags" && <HostTagsCard row={row} />}
      {activeTab === "dns" && <DnsRoutingCard row={row} />}
      {activeTab === "web" && <HostWebActivityCard row={row} />}
      {activeTab === "security" && (
        <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2 lg:items-stretch">
          <SecurityPostureCard row={row} portsByHostname={portsByHostname} />
          <NetworkContextCard row={row} onQuickFilterNavigate={onQuickFilterNavigate} />
        </div>
      )}
      {activeTab === "related" && (
        <RelatedNavigationCard row={row} onQuickFilterNavigate={onQuickFilterNavigate} />
      )}
      {activeTab === "raw" && <HostRawEnrichmentCard row={row} />}
    </div>
  )
}
