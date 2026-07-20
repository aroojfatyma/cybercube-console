"use client"

import React, { createContext, useCallback, useContext, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  Cpu,
  Layers,
  Network,
  Server,
  ShieldAlert,
  Tag,
} from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { ASSET_CARD_CLASS } from "@/components/cubesight/assets/domains-layout"
import {
  TechnologyHeroCard,
  TechnologySummaryCard,
  TechnologiesEmptyState,
  TechnologiesFilterBar,
  TechnologiesPostureInsights,
  TechnologiesSwitchSidebar,
  TechnologiesTopBar,
  formatTechRelativeTime,
  getTechAssetsIp,
  getTechCategory,
  getTechCoverage,
  getTechCpe,
  getTechFirstSeen,
  getTechHostnames,
  getTechIpCandidate,
  getTechLastSeen,
  getTechTags,
  getTechVendor,
  getTechVersion,
  type TechnologySwitchFilterDef,
} from "@/components/cubesight/assets/technologies-layout"

type TechnologyViewMode = "summary" | "comparison"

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

const TECH_COMPARISON_CHIP_COLORS = [
  "bg-[#7c5bc8]",
  "bg-primary",
  "bg-[#8c70d2]",
  "bg-[#362766]",
  "bg-[#a78bfa]",
]

const TECH_COMPARISON_FIELDS: { key: string; label: string; mono?: boolean }[] = [
  { key: "status", label: "Status" },
  { key: "vendor", label: "Vendor" },
  { key: "version", label: "Version", mono: true },
  { key: "category", label: "Category" },
  { key: "cpe", label: "CPE", mono: true },
  { key: "coverage", label: "Coverage" },
  { key: "assets", label: "Assets / IP", mono: true },
  { key: "hosts", label: "Hosts" },
  { key: "risk", label: "Risk" },
]

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

function displayOrDash(value: unknown): string {
  const text = str(value)
  return text || "—"
}

function techComparisonValue(row: AssetRow, key: string): string {
  switch (key) {
    case "status":
      return str(row.status) || "—"
    case "vendor":
      return getTechVendor(row) || "—"
    case "version":
      return getTechVersion(row) || "—"
    case "category":
      return getTechCategory(row) || "—"
    case "cpe":
      return getTechCpe(row) || "—"
    case "coverage":
      return getTechCoverage(row) || "—"
    case "assets":
      return getTechAssetsIp(row) || "—"
    case "hosts": {
      const count = getTechHostnames(row).length
      return count > 0 ? String(count) : "—"
    }
    case "risk":
      return str(row.risk) || "—"
    default:
      return "—"
  }
}

function TechnologiesComparisonPanel({ rows }: { rows: AssetRow[] }) {
  if (rows.length < 2) {
    return (
      <div className={cn(ASSET_CARD_CLASS, "py-12 text-center")}>
        <p className="text-sm font-medium text-foreground">Need at least two technologies to compare</p>
        <p className="mt-1 text-xs text-muted-foreground">Select at least two technologies in the switch panel.</p>
      </div>
    )
  }

  return (
    <div className={cn(ASSET_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/70 px-4 py-3 sm:px-5">
        <h3 className="text-sm font-semibold text-foreground">Technology comparison</h3>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Side-by-side view of {rows.length} selected technolog{rows.length === 1 ? "y" : "ies"}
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
                        TECH_COMPARISON_CHIP_COLORS[index % TECH_COMPARISON_CHIP_COLORS.length],
                      )}
                    />
                    <span className="truncate font-mono">{row.name}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {TECH_COMPARISON_FIELDS.map((field) => {
              const values = rows.map((row) => techComparisonValue(row, field.key))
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
      <p className="text-xl font-bold tabular-nums text-foreground">{value}</p>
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
              className={cn("max-w-[65%] text-right text-xs text-primary hover:underline", line.mono && "font-mono")}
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

type TechnologyDetailTabId = "overview" | "identity" | "assets" | "coverage" | "related" | "raw"

const TECHNOLOGY_DETAIL_TABS: { id: TechnologyDetailTabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "identity", label: "Identity" },
  { id: "assets", label: "Assets" },
  { id: "coverage", label: "Coverage" },
  { id: "related", label: "Related" },
  { id: "raw", label: "All Data" },
]

function TechnologyOverviewPanel({
  row,
  onOpenTab,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onOpenTab: (tab: TechnologyDetailTabId) => void
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const vendor = getTechVendor(row)
  const version = getTechVersion(row)
  const category = getTechCategory(row)
  const hostnames = getTechHostnames(row)
  const assetsIp = getTechAssetsIp(row)
  const ip = getTechIpCandidate(row)
  const cpe = getTechCpe(row)
  const coverage = getTechCoverage(row)

  return (
    <div className="w-full min-w-0 space-y-3 sm:space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <MetricTile
          label="Vendor"
          value={vendor || "—"}
          hint={category || "No category"}
          icon={Cpu}
          accentClass="text-primary"
          onClick={() => onOpenTab("identity")}
        />
        <MetricTile
          label="Version"
          value={version || "—"}
          hint={cpe ? "CPE present" : "No CPE"}
          icon={Layers}
          accentClass="text-primary"
          onClick={() => onOpenTab("identity")}
        />
        <MetricTile
          label="Hosts"
          value={hostnames.length}
          hint={hostnames.slice(0, 2).join(", ") || "No linked hosts"}
          icon={Server}
          accentClass="text-chart-3"
          onClick={() => onOpenTab("assets")}
        />
        <MetricTile
          label="Coverage"
          value={coverage || "—"}
          hint={assetsIp || "No assets / IP"}
          icon={ShieldAlert}
          accentClass="text-chart-4"
          onClick={() => onOpenTab("coverage")}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <SectionCard title="Identity" subtitle="Product, vendor, and CPE" icon={Cpu} compact>
          <DetailLines
            lines={[
              { label: "Technology", value: str(row.name) || "—", mono: true },
              {
                label: "Vendor",
                value: vendor || "—",
                onClick: vendor
                  ? () => onQuickFilterNavigate("technologies", "vendor", vendor)
                  : undefined,
              },
              { label: "Version", value: version || "—", mono: true },
              { label: "Category", value: category || "—" },
              { label: "CPE", value: cpe || "—", mono: true },
              { label: "Status", value: str(row.status) || "—" },
            ]}
          />
        </SectionCard>
        <SectionCard title="Assets & lifecycle" icon={Network} compact>
          <DetailLines
            lines={[
              {
                label: "Assets / IP",
                value: assetsIp || "—",
                mono: true,
                onClick: ip ? () => onQuickFilterNavigate("ips", "ip", ip) : undefined,
              },
              { label: "Hosts", value: hostnames.length > 0 ? String(hostnames.length) : "—" },
              { label: "Coverage", value: coverage || "—" },
              { label: "First Seen", value: getTechFirstSeen(row) || "—" },
              {
                label: "Last Seen",
                value: getTechLastSeen(row)
                  ? formatTechRelativeTime(getTechLastSeen(row))
                  : "—",
              },
              { label: "Organization", value: str(row.organization) || "—" },
            ]}
          />
        </SectionCard>
      </div>
    </div>
  )
}

function TechnologyIdentityPanel({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const vendor = getTechVendor(row)
  const tags = getTechTags(row)

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="Product identity" subtitle="From enrich technology payload" icon={Cpu} compact>
        <DetailLines
          lines={[
            {
              label: "Product name",
              value:
                str((row as { productName?: string }).productName) || str(row.name) || "—",
              mono: true,
            },
            {
              label: "Vendor",
              value: vendor || "—",
              onClick: vendor
                ? () => onQuickFilterNavigate("technologies", "vendor", vendor)
                : undefined,
            },
            { label: "Version", value: getTechVersion(row) || "—", mono: true },
            { label: "Category / stack", value: getTechCategory(row) || "—" },
            { label: "CPE", value: getTechCpe(row) || "—", mono: true },
            {
              label: "Asset ID",
              value: str((row as { assetId?: string }).assetId) || "—",
              mono: true,
            },
            {
              label: "Asset type",
              value: str((row as { assetType?: string }).assetType) || "—",
            },
          ]}
        />
      </SectionCard>
      <SectionCard title="Tags & status" icon={Tag} compact>
        {tags.length > 0 ? (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <Badge
                key={tag}
                variant="outline"
                className="h-7 border-primary/35 bg-primary/10 px-2.5 text-[11px] text-foreground"
              >
                {tag}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="mb-3 text-sm text-muted-foreground">No tags on this technology.</p>
        )}
        <DetailLines
          lines={[
            { label: "Status", value: str(row.status) || "—" },
            { label: "Risk", value: str(row.risk) || "—" },
            { label: "Organization", value: str(row.organization) || "—" },
          ]}
        />
      </SectionCard>
    </div>
  )
}

function TechnologyAssetsPanel({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const hostnames = getTechHostnames(row)
  const assetsIp = getTechAssetsIp(row)
  const ip = getTechIpCandidate(row)

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard
        title="Linked hosts"
        subtitle={hostnames.length > 0 ? `${hostnames.length} hostname${hostnames.length === 1 ? "" : "s"}` : "From enrich response"}
        icon={Server}
        compact
      >
        {hostnames.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {hostnames.map((hostname) => (
              <button
                key={hostname}
                type="button"
                onClick={() => onQuickFilterNavigate("hosts", "hostname", hostname)}
                className="group flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5 text-left transition hover:border-primary/40"
              >
                <span className="truncate font-mono text-xs text-foreground">{hostname}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-primary opacity-60" />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No hostnames linked to this technology.</p>
        )}
      </SectionCard>
      <SectionCard title="Assets / IP" icon={Network} compact>
        <DetailLines
          lines={[
            {
              label: "Assets / IP",
              value: assetsIp || "—",
              mono: true,
              onClick: ip ? () => onQuickFilterNavigate("ips", "ip", ip) : undefined,
            },
            {
              label: "Resolved IP",
              value: ip || "—",
              mono: true,
              onClick: ip ? () => onQuickFilterNavigate("ips", "ip", ip) : undefined,
            },
            {
              label: "Host count",
              value: hostnames.length > 0 ? String(hostnames.length) : "—",
            },
          ]}
        />
      </SectionCard>
    </div>
  )
}

function TechnologyCoveragePanel({ row }: { row: AssetRow }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="Coverage" subtitle="Detection and observation scope" icon={ShieldAlert} compact>
        <DetailLines
          lines={[
            { label: "Coverage", value: getTechCoverage(row) || "—" },
            { label: "Category", value: getTechCategory(row) || "—" },
            { label: "Vendor", value: getTechVendor(row) || "—" },
            { label: "Version", value: getTechVersion(row) || "—", mono: true },
          ]}
        />
      </SectionCard>
      <SectionCard title="Lifecycle" icon={Layers} compact>
        <DetailLines
          lines={[
            { label: "First Seen", value: getTechFirstSeen(row) || "—" },
            { label: "Last Seen", value: getTechLastSeen(row) || "—" },
            {
              label: "Last Seen (relative)",
              value: getTechLastSeen(row) ? formatTechRelativeTime(getTechLastSeen(row)) : "—",
            },
            { label: "Status", value: str(row.status) || "—" },
            { label: "Organization", value: str(row.organization) || "—" },
          ]}
        />
      </SectionCard>
    </div>
  )
}

function TechnologyRelatedPanel({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const vendor = getTechVendor(row)
  const hostnames = getTechHostnames(row)
  const ip = getTechIpCandidate(row)
  const links = [
    vendor
      ? { label: "Filter technologies by vendor", value: vendor, type: "technologies" as const, key: "vendor" }
      : null,
    ip ? { label: "Open IP asset", value: ip, type: "ips" as const, key: "ip" } : null,
    ...hostnames.slice(0, 5).map((hostname) => ({
      label: "Filter hosts by hostname",
      value: hostname,
      type: "hosts" as const,
      key: "hostname",
    })),
  ].filter(Boolean) as { label: string; value: string; type: AssetTypeId; key: string }[]

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4">
      <SectionCard title="Related assets" subtitle="Cross-navigate using enrich identity" icon={Network} compact>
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
          <p className="text-sm text-muted-foreground">No related host, IP, or vendor identity available.</p>
        )}
      </SectionCard>
    </div>
  )
}

function TechnologyRawPanel({ row }: { row: AssetRow }) {
  const payloads = [
    { label: "Metadata", value: row.detail?.metadata },
    { label: "Relationships", value: row.detail?.relationships },
    { label: "Timeline", value: row.detail?.timeline },
    { label: "Risk Indicators", value: row.detail?.riskIndicators },
    { label: "Tags", value: (row as { tags?: unknown }).tags },
    { label: "Hostnames", value: (row as { hostnames?: unknown }).hostnames },
    { label: "CPE", value: (row as { cpe?: unknown }).cpe },
    { label: "Coverage", value: (row as { coverage?: unknown }).coverage },
    { label: "Assets / IP", value: (row as { assetsIp?: unknown }).assetsIp },
  ].filter((item) => item.value != null && item.value !== "")

  return (
    <SectionCard title="All Enrichment Payloads" subtitle="Full enrich response for this technology" icon={Layers} compact>
      {payloads.length === 0 ? (
        <p className="text-sm text-muted-foreground">No enrichment payloads stored on this technology yet.</p>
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

export type TechnologyDetailViewProps = {
  row: AssetRow
  onQuickFilterNavigate?: (targetType: AssetTypeId, filterKey: string, value: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  router?: ReturnType<typeof useRouter>
}

export function TechnologyDetailView({
  row,
  onQuickFilterNavigate,
  canEdit = false,
  canDelete = false,
  canRequestRemoval = false,
  onDeleteClick,
  onRequestRemovalClick,
  router: routerProp,
}: TechnologyDetailViewProps) {
  const router = useRouter()
  const resolvedRouter = routerProp ?? router
  const [activeTab, setActiveTab] = useState<TechnologyDetailTabId>("overview")
  const [tabTechId, setTabTechId] = useState(row.id)
  if (tabTechId !== row.id) {
    setTabTechId(row.id)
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
      <TechnologyHeroCard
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
          {TECHNOLOGY_DETAIL_TABS.map((tab) => (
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
        <TechnologyOverviewPanel row={row} onOpenTab={setActiveTab} onQuickFilterNavigate={navigate} />
      )}
      {activeTab === "identity" && (
        <TechnologyIdentityPanel row={row} onQuickFilterNavigate={navigate} />
      )}
      {activeTab === "assets" && (
        <TechnologyAssetsPanel row={row} onQuickFilterNavigate={navigate} />
      )}
      {activeTab === "coverage" && <TechnologyCoveragePanel row={row} />}
      {activeTab === "related" && (
        <TechnologyRelatedPanel row={row} onQuickFilterNavigate={navigate} />
      )}
      {activeTab === "raw" && <TechnologyRawPanel row={row} />}
    </div>
  )
}

export type TechnologiesViewProps = {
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
  switchFilters?: TechnologySwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  children?: React.ReactNode
}

type TechnologiesViewContextValue = {
  pageRows: AssetRow[]
  switchRows: AssetRow[]
  compareRows: AssetRow[]
  totalCount: number
  inventoryCount: number
  filteredCount: number
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  viewMode: TechnologyViewMode
  setViewMode: (mode: TechnologyViewMode) => void
  selectedCompareIds: Set<string>
  toggleCompareSelection: (id: string) => void
  clearCompareSelection: () => void
  switchFilters?: TechnologySwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  hasFilters?: boolean
}

const TechnologiesViewContext = createContext<TechnologiesViewContextValue | null>(null)

function useTechnologiesViewContext() {
  const ctx = useContext(TechnologiesViewContext)
  if (!ctx) throw new Error("Technologies view components must be used within TechnologiesViewProvider")
  return ctx
}

function useTechnologiesViewModel(props: TechnologiesViewProps): TechnologiesViewContextValue | null {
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
  const [viewMode, setViewMode] = useState<TechnologyViewMode>("summary")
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

export function TechnologiesViewProvider({
  children,
  ...props
}: TechnologiesViewProps & { children: React.ReactNode }) {
  const vm = useTechnologiesViewModel(props)
  if (!vm) {
    return <TechnologiesEmptyState hasFilters={props.hasFilters} />
  }
  return <TechnologiesViewContext.Provider value={vm}>{children}</TechnologiesViewContext.Provider>
}

export function TechnologiesMainPanel({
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
  } = useTechnologiesViewContext()

  const showingFiltered = Boolean(hasFilters) && filteredCount !== totalCount
  const canCompare = compareRows.length >= 2

  return (
    <div className={cn("min-w-0 space-y-4", className)}>
      <TechnologiesTopBar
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
        <TechnologiesComparisonPanel rows={compareRows} />
      ) : (
        <>
          <TechnologiesPostureInsights rows={switchRows} />
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {pageRows.length} technolog{pageRows.length === 1 ? "y" : "ies"} on this page
              {showingFiltered ? ` · ${filteredCount} match filters` : ""}
            </p>
            <TechnologiesFilterBar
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
              <p className="text-sm font-medium text-foreground">No technologies match this view</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Adjust filters, search, or clear them to see more results.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {pageRows.map((row) => (
                <TechnologySummaryCard
                  key={row.id}
                  row={row}
                  href={`/cubesight/assets/technologies/${row.id}`}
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

export function TechnologiesSwitchPanel({ className }: { className?: string }) {
  const {
    switchRows,
    inventoryCount,
    sidebarOpen,
    setSidebarOpen,
    setViewMode,
    selectedCompareIds,
    toggleCompareSelection,
    clearCompareSelection,
  } = useTechnologiesViewContext()

  if (!sidebarOpen || inventoryCount === 0) return null

  return (
    <aside
      className={cn(
        "w-full shrink-0 md:w-[280px] md:min-w-[280px] md:max-w-[280px] md:sticky md:top-4 md:self-start",
        className,
      )}
    >
      <TechnologiesSwitchSidebar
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

export function TechnologiesViewGrid({
  children,
  className,
}: {
  children?: React.ReactNode
  className?: string
}) {
  const { sidebarOpen, inventoryCount } = useTechnologiesViewContext()
  const showSidebar = sidebarOpen && inventoryCount > 0

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 md:items-start",
        showSidebar ? "md:grid-cols-[minmax(0,1fr)_280px]" : "md:grid-cols-1",
        className,
      )}
    >
      <TechnologiesMainPanel>{children}</TechnologiesMainPanel>
      <TechnologiesSwitchPanel />
    </div>
  )
}

export function TechnologiesView(props: TechnologiesViewProps) {
  const { children, className, ...rest } = props
  return (
    <TechnologiesViewProvider {...rest}>
      <TechnologiesViewGrid className={className}>{children}</TechnologiesViewGrid>
    </TechnologiesViewProvider>
  )
}

export function TechnologiesViewSkeleton({ cardCount = 5 }: { cardCount?: number }) {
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
