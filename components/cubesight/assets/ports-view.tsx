"use client"

import React, { createContext, useCallback, useContext, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Layers,
  Network,
  Server,
  ShieldAlert,
  Wifi,
  XCircle,
} from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { ASSET_CARD_CLASS } from "@/components/cubesight/assets/domains-layout"
import {
  derivePortRiskScore,
  getPortBanner,
  getPortExposure,
  getPortHost,
  getPortIp,
  getPortNumber,
  getPortProduct,
  getPortProtocol,
  getPortService,
  getPortState,
  PortHeroCard,
  PortsEmptyState,
  PortsFilterBar,
  PortsServiceInsights,
  PortsSwitchSidebar,
  PortsTopBar,
  PortSummaryCard,
  type PortSwitchFilterDef,
} from "@/components/cubesight/assets/ports-layout"

type PortViewMode = "summary" | "comparison"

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

const PORT_COMPARISON_CHIP_COLORS = [
  "bg-[#7c5bc8]",
  "bg-primary",
  "bg-[#8c70d2]",
  "bg-[#362766]",
  "bg-[#a78bfa]",
]

const PORT_COMPARISON_FIELDS: { key: string; label: string; mono?: boolean }[] = [
  { key: "port", label: "Port", mono: true },
  { key: "protocol", label: "Protocol" },
  { key: "service", label: "Service" },
  { key: "state", label: "State" },
  { key: "exposure", label: "Exposure" },
  { key: "risk", label: "Risk" },
  { key: "host", label: "Hostname", mono: true },
  { key: "ip", label: "IP", mono: true },
  { key: "product", label: "Product" },
  { key: "score", label: "Risk Score" },
  { key: "lastSeen", label: "Last Seen" },
]

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

function displayOrDash(value: unknown): string {
  const text = str(value)
  return text || "—"
}

function portComparisonValue(row: AssetRow, key: string): string {
  switch (key) {
    case "port":
      return getPortNumber(row)
    case "protocol":
      return getPortProtocol(row)
    case "service":
      return getPortService(row)
    case "state":
      return getPortState(row)
    case "exposure":
      return getPortExposure(row)
    case "risk":
      return str(row.risk) || "—"
    case "host":
      return getPortHost(row)
    case "ip":
      return getPortIp(row)
    case "product":
      return getPortProduct(row)
    case "score":
      return `${derivePortRiskScore(row)}%`
    case "lastSeen":
      return str(row.lastSeen) || "—"
    default:
      return "—"
  }
}

function PortsComparisonPanel({ rows }: { rows: AssetRow[] }) {
  if (rows.length < 2) {
    return (
      <div className={cn(ASSET_CARD_CLASS, "py-12 text-center")}>
        <p className="text-sm font-medium text-foreground">Need at least two ports to compare</p>
        <p className="mt-1 text-xs text-muted-foreground">Select at least two ports in the switch panel.</p>
      </div>
    )
  }

  return (
    <div className={cn(ASSET_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/70 px-4 py-3 sm:px-5">
        <h3 className="text-sm font-semibold text-foreground">Port comparison</h3>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Side-by-side view of {rows.length} selected port{rows.length === 1 ? "" : "s"}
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
                        PORT_COMPARISON_CHIP_COLORS[index % PORT_COMPARISON_CHIP_COLORS.length],
                      )}
                    />
                    <span className="truncate font-mono">:{getPortNumber(row)}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PORT_COMPARISON_FIELDS.map((field) => {
              const values = rows.map((row) => portComparisonValue(row, field.key))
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
                          highlight && "bg-chart-5/5",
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
        {headerRight}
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
  const Tag = onClick ? "button" : "div"
  return (
    <Tag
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
      <p className="text-xl font-bold tabular-nums text-foreground">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </Tag>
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
              className={cn("max-w-[65%] text-right text-xs text-primary hover:underline", line.mono && "font-mono")}
            >
              {line.value}
            </button>
          ) : (
            <span
              className={cn(
                "max-w-[65%] text-right text-xs text-foreground/90",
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

type PortDetailTabId = "overview" | "service" | "host" | "security" | "related" | "raw"

const PORT_DETAIL_TABS: { id: PortDetailTabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "service", label: "Service" },
  { id: "host", label: "Host" },
  { id: "security", label: "Security" },
  { id: "related", label: "Related" },
  { id: "raw", label: "All Data" },
]

function PortOverviewPanel({
  row,
  onOpenTab,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
  onOpenTab: (tab: PortDetailTabId) => void
}) {
  const score = derivePortRiskScore(row)
  const state = getPortState(row)
  const exposure = getPortExposure(row)

  return (
    <div className="w-full min-w-0 space-y-3 sm:space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <MetricTile
          label="Port"
          value={getPortNumber(row)}
          hint={getPortProtocol(row)}
          icon={KeyRound}
          accentClass="text-primary"
          onClick={() => onOpenTab("service")}
        />
        <MetricTile
          label="State"
          value={state}
          hint={exposure}
          icon={Wifi}
          accentClass="text-chart-4"
          onClick={() => onOpenTab("security")}
        />
        <MetricTile
          label="Hostname"
          value={getPortHost(row) === "—" ? "—" : "1"}
          hint={getPortHost(row)}
          icon={Server}
          accentClass="text-chart-3"
          onClick={() => onOpenTab("host")}
        />
        <MetricTile
          label="Risk Score"
          value={`${score}%`}
          hint={str(row.risk) || "Unrated"}
          icon={ShieldAlert}
          accentClass="text-chart-4"
          onClick={() => onOpenTab("security")}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2 lg:items-stretch">
        <SectionCard title="Service Snapshot" subtitle="Port, protocol, and product" icon={KeyRound} compact>
          <DetailLines
            lines={[
              { label: "Service", value: getPortService(row) },
              { label: "Port", value: getPortNumber(row), mono: true },
              { label: "Protocol", value: getPortProtocol(row) },
              { label: "Product", value: getPortProduct(row) },
            ]}
          />
        </SectionCard>
        <SectionCard title="Asset Binding" subtitle="Where this service was seen" icon={Network} compact>
          <DetailLines
            lines={[
              { label: "Hostname", value: getPortHost(row), mono: true },
              { label: "IP Address", value: getPortIp(row), mono: true },
              { label: "Exposure", value: getPortExposure(row) },
              { label: "State", value: getPortState(row) },
            ]}
          />
        </SectionCard>
      </div>
    </div>
  )
}

function PortServicePanel({ row }: { row: AssetRow }) {
  const banner = getPortBanner(row)

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="Service Details" icon={KeyRound} compact>
        <DetailLines
          lines={[
            { label: "Service Name", value: getPortService(row) },
            { label: "Port", value: getPortNumber(row), mono: true },
            { label: "Protocol", value: getPortProtocol(row) },
            { label: "Product", value: getPortProduct(row) },
            { label: "State", value: getPortState(row) },
          ]}
        />
      </SectionCard>
      <SectionCard title="Banner" subtitle="Service fingerprint" icon={Layers} compact>
        {banner !== "—" ? (
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-border/60 bg-muted/15 p-3 font-mono text-[11px] leading-relaxed text-foreground/85">
            {banner}
          </pre>
        ) : (
          <p className="text-sm text-muted-foreground">No banner captured for this service.</p>
        )}
      </SectionCard>
    </div>
  )
}

function PortHostPanel({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const host = getPortHost(row)
  const ip = getPortIp(row)

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="Hostname" icon={Server} compact>
        <DetailLines
          lines={[
            {
              label: "Hostname",
              value: host,
              mono: true,
              onClick:
                host !== "—" ? () => onQuickFilterNavigate("hosts", "hostname", host) : undefined,
            },
            { label: "Organization", value: str(row.organization) || "—" },
          ]}
        />
      </SectionCard>
      <SectionCard title="IP Address" icon={Network} compact>
        <DetailLines
          lines={[
            {
              label: "IP",
              value: ip,
              mono: true,
              onClick: ip !== "—" ? () => onQuickFilterNavigate("ips", "ip", ip) : undefined,
            },
            {
              label: "IP ID",
              value: str((row as { ipId?: string }).ipId) || "—",
              mono: true,
            },
          ]}
        />
      </SectionCard>
    </div>
  )
}

function PortSecurityPanel({ row }: { row: AssetRow }) {
  const state = getPortState(row)
  const exposure = getPortExposure(row)
  const score = derivePortRiskScore(row)
  const indicators = Array.isArray(row.detail?.riskIndicators) ? row.detail.riskIndicators : []
  const checks = [
    {
      label: state === "Open" ? "Port is open" : state === "Closed" ? "Port is closed" : `State: ${state}`,
      ok: state !== "Open",
    },
    {
      label:
        exposure === "Exposed"
          ? "Service is exposed"
          : exposure === "Restricted"
            ? "Service is restricted"
            : "Exposure unknown",
      ok: exposure === "Restricted",
    },
    {
      label: getPortBanner(row) !== "—" ? "Banner fingerprint present" : "No banner fingerprint",
      ok: getPortBanner(row) !== "—",
    },
    { label: `Risk score: ${score}%`, ok: score >= 70 },
  ]

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="Security Checks" icon={ShieldAlert} compact>
        <div className="space-y-2.5">
          {checks.map((check) => (
            <div
              key={check.label}
              className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5"
            >
              {check.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              )}
              <span className="text-xs leading-relaxed text-foreground/90">{check.label}</span>
            </div>
          ))}
        </div>
      </SectionCard>
      <SectionCard title="Risk Indicators" icon={ShieldAlert} compact>
        {indicators.length > 0 || state === "Open" ? (
          <div className="flex flex-wrap gap-2">
            {(indicators.length > 0 ? indicators : ["Port is open"]).map((item, idx) => {
              const label = typeof item === "string" ? item : String(item)
              return (
                <Badge
                  key={`${label}-${idx}`}
                  variant="outline"
                  className="border-primary/40 bg-primary/10 text-sm font-normal text-chart-4"
                >
                  {label}
                </Badge>
              )
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No risk indicators recorded.</p>
        )}
      </SectionCard>
    </div>
  )
}

function PortRelatedPanel({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const host = getPortHost(row)
  const ip = getPortIp(row)
  const service = getPortService(row)
  const links = [
    ...(host !== "—"
      ? [{ label: "View hostname", value: host, type: "hosts" as const, key: "hostname" }]
      : []),
    ...(ip !== "—" ? [{ label: "View IP address", value: ip, type: "ips" as const, key: "ip" }] : []),
    ...(service !== "—"
      ? [{ label: "Filter by service", value: service, type: "portsServices" as const, key: "service" }]
      : []),
    {
      label: "Filter by port number",
      value: getPortNumber(row),
      type: "portsServices" as const,
      key: "port",
    },
  ]

  return (
    <SectionCard title="Related Assets" subtitle="Jump to linked inventory views" icon={Network} compact>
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

function PortRawPanel({ row }: { row: AssetRow }) {
  const payloads = [
    { label: "Metadata", value: row.detail?.metadata },
    { label: "Relationships", value: row.detail?.relationships },
    { label: "Timeline", value: row.detail?.timeline },
    { label: "Risk Indicators", value: row.detail?.riskIndicators },
    { label: "Banner", value: (row as { banner?: unknown }).banner },
    { label: "Product", value: (row as { productName?: unknown }).productName },
  ].filter((item) => item.value != null && item.value !== "")

  return (
    <SectionCard title="All Enrichment Payloads" subtitle="Full data returned for this port" icon={Layers} compact>
      {payloads.length === 0 ? (
        <p className="text-sm text-muted-foreground">No enrichment payloads stored on this port yet.</p>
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

export type PortDetailViewProps = {
  row: AssetRow
  onQuickFilterNavigate?: (targetType: AssetTypeId, filterKey: string, value: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  router?: ReturnType<typeof useRouter>
}

export function PortDetailView({
  row,
  onQuickFilterNavigate,
  canEdit = false,
  canDelete = false,
  canRequestRemoval = false,
  onDeleteClick,
  onRequestRemovalClick,
  router: routerProp,
}: PortDetailViewProps) {
  const router = useRouter()
  const resolvedRouter = routerProp ?? router
  const [activeTab, setActiveTab] = useState<PortDetailTabId>("overview")
  const [tabPortId, setTabPortId] = useState(row.id)
  if (tabPortId !== row.id) {
    setTabPortId(row.id)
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
      <PortHeroCard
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
          {PORT_DETAIL_TABS.map((tab) => (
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
        <PortOverviewPanel row={row} onQuickFilterNavigate={navigate} onOpenTab={setActiveTab} />
      )}
      {activeTab === "service" && <PortServicePanel row={row} />}
      {activeTab === "host" && <PortHostPanel row={row} onQuickFilterNavigate={navigate} />}
      {activeTab === "security" && <PortSecurityPanel row={row} />}
      {activeTab === "related" && <PortRelatedPanel row={row} onQuickFilterNavigate={navigate} />}
      {activeTab === "raw" && <PortRawPanel row={row} />}
    </div>
  )
}

export type PortsViewProps = {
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
  switchFilters?: PortSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  children?: React.ReactNode
}

type PortsViewContextValue = {
  pageRows: AssetRow[]
  switchRows: AssetRow[]
  compareRows: AssetRow[]
  totalCount: number
  inventoryCount: number
  filteredCount: number
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  viewMode: PortViewMode
  setViewMode: (mode: PortViewMode) => void
  selectedCompareIds: Set<string>
  toggleCompareSelection: (id: string) => void
  clearCompareSelection: () => void
  switchFilters?: PortSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  hasFilters?: boolean
}

const PortsViewContext = createContext<PortsViewContextValue | null>(null)

function usePortsViewContext() {
  const ctx = useContext(PortsViewContext)
  if (!ctx) throw new Error("Ports view components must be used within PortsViewProvider")
  return ctx
}

function usePortsViewModel(props: PortsViewProps): PortsViewContextValue | null {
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
  const [viewMode, setViewMode] = useState<PortViewMode>("summary")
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

export function PortsViewProvider({
  children,
  ...props
}: PortsViewProps & { children: React.ReactNode }) {
  const vm = usePortsViewModel(props)
  if (!vm) {
    return <PortsEmptyState hasFilters={props.hasFilters} />
  }
  return <PortsViewContext.Provider value={vm}>{children}</PortsViewContext.Provider>
}

export function PortsMainPanel({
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
  } = usePortsViewContext()

  const showingFiltered = Boolean(hasFilters) && filteredCount !== totalCount
  const canCompare = compareRows.length >= 2

  return (
    <div className={cn("min-w-0 space-y-4", className)}>
      <PortsTopBar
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
        <PortsComparisonPanel rows={compareRows} />
      ) : (
        <>
          <PortsServiceInsights rows={switchRows} />
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {pageRows.length} port{pageRows.length === 1 ? "" : "s"} on this page
              {showingFiltered ? ` · ${filteredCount} match filters` : ""}
            </p>
            <PortsFilterBar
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
              <p className="text-sm font-medium text-foreground">No ports match this view</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Adjust filters, search, or clear them to see more results.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {pageRows.map((row) => (
                <PortSummaryCard key={row.id} row={row} href={`/cubesight/assets/ports/${row.id}`} />
              ))}
            </div>
          )}
        </>
      )}
      {children}
    </div>
  )
}

export function PortsSwitchPanel({ className }: { className?: string }) {
  const {
    switchRows,
    inventoryCount,
    sidebarOpen,
    setSidebarOpen,
    setViewMode,
    selectedCompareIds,
    toggleCompareSelection,
    clearCompareSelection,
  } = usePortsViewContext()

  if (!sidebarOpen || inventoryCount === 0) return null

  return (
    <aside
      className={cn(
        "w-full shrink-0 md:w-[280px] md:min-w-[280px] md:max-w-[280px] md:sticky md:top-4 md:self-start",
        className,
      )}
    >
      <PortsSwitchSidebar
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

export function PortsViewGrid({
  children,
  className,
}: {
  children?: React.ReactNode
  className?: string
}) {
  const { sidebarOpen, inventoryCount } = usePortsViewContext()
  const showSidebar = sidebarOpen && inventoryCount > 0

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 md:items-start",
        showSidebar ? "md:grid-cols-[minmax(0,1fr)_280px]" : "md:grid-cols-1",
        className,
      )}
    >
      <PortsMainPanel>{children}</PortsMainPanel>
      <PortsSwitchPanel />
    </div>
  )
}

export function PortsView(props: PortsViewProps) {
  const { children, className, ...rest } = props
  return (
    <PortsViewProvider {...rest}>
      <PortsViewGrid className={className}>{children}</PortsViewGrid>
    </PortsViewProvider>
  )
}

export function PortsViewSkeleton({ cardCount = 5 }: { cardCount?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_280px] md:items-start">
      <div className="min-w-0 space-y-4">
        <Skeleton className="h-8 w-48 rounded-lg" />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Skeleton className="h-9 w-full rounded-lg" />
        <div className="flex flex-col gap-3">
          {Array.from({ length: cardCount }).map((_, index) => (
            <div key={index} className={cn(ASSET_CARD_CLASS, "overflow-hidden p-4")}>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Skeleton className="h-24 w-full rounded-2xl sm:h-28 sm:w-[112px]" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Skeleton className="h-5 w-14 rounded-full" />
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </div>
                  <Skeleton className="h-6 w-40 max-w-full" />
                  <Skeleton className="h-8 w-full max-w-sm rounded-lg" />
                </div>
                <Skeleton className="hidden h-10 w-[140px] rounded-full sm:block" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <Skeleton className="h-[420px] w-full rounded-2xl md:w-[280px]" />
    </div>
  )
}
