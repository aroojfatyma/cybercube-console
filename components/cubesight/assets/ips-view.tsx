"use client"

import React, { createContext, useCallback, useContext, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  Cpu,
  Globe,
  Layers,
  MapPin,
  Network,
  Server,
  ShieldAlert,
  XCircle,
} from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { ASSET_CARD_CLASS } from "@/components/cubesight/assets/domains-layout"
import {
  deriveIpExposureScore,
  getIpAsnLabel,
  getIpExposure,
  getIpHostnames,
  getIpLocation,
  getIpPorts,
  getIpProvider,
  getIpTechnologies,
  IpHeroCard,
  IpsEmptyState,
  IpsFilterBar,
  IpsNetworkInsights,
  IpsSwitchSidebar,
  IpsTopBar,
  IpSummaryCard,
  type IpSwitchFilterDef,
} from "@/components/cubesight/assets/ips-layout"
import { PortChip } from "@/components/cubesight/assets/hosts-layout"

type IpViewMode = "summary" | "comparison"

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

const IP_COMPARISON_CHIP_COLORS = [
  "bg-chart-1",
  "bg-chart-3",
  "bg-chart-2",
  "bg-chart-5",
  "bg-chart-4",
]

const IP_COMPARISON_FIELDS: { key: string; label: string; mono?: boolean }[] = [
  { key: "status", label: "Status" },
  { key: "risk", label: "Risk" },
  { key: "exposure", label: "Exposure" },
  { key: "hostname", label: "Hostname", mono: true },
  { key: "asn", label: "ASN" },
  { key: "provider", label: "Provider / ISP" },
  { key: "location", label: "Location" },
  { key: "ptr", label: "PTR", mono: true },
  { key: "ports", label: "Open Ports" },
  { key: "technologies", label: "Technologies" },
  { key: "score", label: "Exposure Score" },
  { key: "lastSeen", label: "Last Seen" },
]

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

function displayOrDash(value: unknown): string {
  const text = str(value)
  return text || "—"
}

function ipComparisonValue(row: AssetRow, key: string): string {
  switch (key) {
    case "status":
      return str(row.status) || "—"
    case "risk":
      return str(row.risk) || "—"
    case "exposure":
      return getIpExposure(row)
    case "hostname":
      return getIpHostnames(row)[0] || "—"
    case "asn":
      return getIpAsnLabel(row)
    case "provider":
      return getIpProvider(row)
    case "location":
      return getIpLocation(row)
    case "ptr":
      return str((row as { ptrRecord?: string }).ptrRecord) || "—"
    case "ports": {
      const count = getIpPorts(row).length
      return count > 0 ? String(count) : "—"
    }
    case "technologies": {
      const count = getIpTechnologies(row).length
      return count > 0 ? String(count) : "—"
    }
    case "score":
      return `${deriveIpExposureScore(row)}%`
    case "lastSeen":
      return str(row.lastSeen) || "—"
    default:
      return "—"
  }
}

function IpsComparisonPanel({ rows }: { rows: AssetRow[] }) {
  if (rows.length < 2) {
    return (
      <div className={cn(ASSET_CARD_CLASS, "py-12 text-center")}>
        <p className="text-sm font-medium text-foreground">Need at least two IPs to compare</p>
        <p className="mt-1 text-xs text-muted-foreground">Select at least two IPs in the switch panel.</p>
      </div>
    )
  }

  return (
    <div className={cn(ASSET_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/70 px-4 py-3 sm:px-5">
        <h3 className="text-sm font-semibold text-foreground">Network comparison</h3>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Side-by-side view of {rows.length} selected address{rows.length === 1 ? "" : "es"}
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
                        IP_COMPARISON_CHIP_COLORS[index % IP_COMPARISON_CHIP_COLORS.length],
                      )}
                    />
                    <span className="truncate font-mono">{row.name}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {IP_COMPARISON_FIELDS.map((field) => {
              const values = rows.map((row) => ipComparisonValue(row, field.key))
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
                          highlight && "bg-chart-2/5",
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
                "flex shrink-0 items-center justify-center rounded-md bg-chart-2/15",
                compact ? "h-6 w-6 sm:h-7 sm:w-7" : "h-7 w-7",
              )}
            >
              <Icon className={cn("text-chart-2", compact ? "h-3 w-3 sm:h-3.5 sm:w-3.5" : "h-3.5 w-3.5")} />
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
        onClick && "hover:border-chart-2/40 hover:bg-muted/20",
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <Icon className={cn("h-3.5 w-3.5", accentClass ?? "text-chart-2")} />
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
              className={cn("max-w-[65%] text-right text-xs text-chart-2 hover:underline", line.mono && "font-mono")}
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

type IpDetailTabId = "overview" | "network" | "geo" | "security" | "related" | "raw"

const IP_DETAIL_TABS: { id: IpDetailTabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "network", label: "Network" },
  { id: "geo", label: "Geo" },
  { id: "security", label: "Security" },
  { id: "related", label: "Related" },
  { id: "raw", label: "All Data" },
]

function IpOverviewPanel({
  row,
  onQuickFilterNavigate,
  onOpenTab,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
  onOpenTab: (tab: IpDetailTabId) => void
}) {
  const ports = getIpPorts(row)
  const techs = getIpTechnologies(row)
  const hostnames = getIpHostnames(row)
  const score = deriveIpExposureScore(row)

  return (
    <div className="w-full min-w-0 space-y-3 sm:space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <MetricTile
          label="Open Ports"
          value={ports.length}
          hint="Exposed services"
          icon={Layers}
          accentClass="text-chart-1"
          onClick={() => onOpenTab("security")}
        />
        <MetricTile
          label="Technologies"
          value={techs.length}
          hint="Fingerprinted stack"
          icon={Cpu}
          accentClass="text-chart-3"
        />
        <MetricTile
          label="Hostnames"
          value={hostnames.length}
          hint="Resolved names"
          icon={Server}
          accentClass="text-chart-5"
          onClick={() => onOpenTab("related")}
        />
        <MetricTile
          label="Exposure Score"
          value={`${score}%`}
          hint={getIpExposure(row)}
          icon={ShieldAlert}
          accentClass="text-chart-4"
          onClick={() => onOpenTab("security")}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2 lg:items-stretch">
        <SectionCard title="Network Snapshot" subtitle="ASN, ISP, and hosting" icon={Network} compact>
          <DetailLines
            lines={[
              { label: "ASN", value: getIpAsnLabel(row) },
              {
                label: "ASN Name",
                value: str((row as { asnName?: string }).asnName) || "—",
              },
              { label: "Provider / ISP", value: getIpProvider(row) },
              {
                label: "PTR Record",
                value: str((row as { ptrRecord?: string }).ptrRecord) || "—",
                mono: true,
              },
            ]}
          />
        </SectionCard>
        <SectionCard title="Open Ports" subtitle="Services on this IP" icon={Layers} compact>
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
            <p className="text-sm text-muted-foreground">No open ports recorded for this IP.</p>
          )}
        </SectionCard>
      </div>
    </div>
  )
}

function IpNetworkPanel({ row }: { row: AssetRow }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="ASN Details" icon={Network} compact>
        <DetailLines
          lines={[
            { label: "ASN", value: str((row as { asn?: string }).asn) || "—", mono: true },
            {
              label: "ASN Name",
              value: str((row as { asnName?: string }).asnName) || "—",
            },
            {
              label: "ASN Owner",
              value:
                str((row as { asnOrg?: string }).asnOrg) ||
                str((row as { asnOwner?: string }).asnOwner) ||
                "—",
            },
          ]}
        />
      </SectionCard>
      <SectionCard title="Hosting & ISP" icon={Cloud} compact>
        <DetailLines
          lines={[
            {
              label: "Cloud Provider",
              value: str((row as { cloudProvider?: string }).cloudProvider) || "—",
            },
            {
              label: "ISP",
              value: str((row as { ispName?: string }).ispName) || str((row as { isp?: string }).isp) || "—",
            },
            {
              label: "PTR Record",
              value: str((row as { ptrRecord?: string }).ptrRecord) || "—",
              mono: true,
            },
          ]}
        />
      </SectionCard>
    </div>
  )
}

function IpGeoPanel({ row }: { row: AssetRow }) {
  const country =
    str((row as { countryName?: string }).countryName) || str((row as { country?: string }).country)
  const region = str((row as { region?: string }).region)
  const city = str((row as { city?: string }).city)
  const location = getIpLocation(row)

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
      <SectionCard title="Geo Details" subtitle="Location enrichment" icon={MapPin} compact>
        <DetailLines
          lines={[
            { label: "Country", value: country || "—" },
            { label: "Region", value: region || "—" },
            { label: "City", value: city || "—" },
            { label: "Summary", value: location },
          ]}
        />
      </SectionCard>
      <div className={cn(ASSET_CARD_CLASS, "flex flex-col items-center justify-center p-6 text-center")}>
        <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-chart-5/30 bg-chart-5/10">
          <MapPin className="h-8 w-8 text-chart-5" />
        </div>
        <p className="text-sm font-semibold text-foreground">{location !== "—" ? location : "Unknown location"}</p>
        {country && (
          <Badge variant="outline" className="mt-2 border-chart-5/35 bg-chart-5/10 text-chart-5">
            {country}
          </Badge>
        )}
      </div>
    </div>
  )
}

function IpSecurityPanel({ row }: { row: AssetRow }) {
  const exposure = getIpExposure(row)
  const score = deriveIpExposureScore(row)
  const ports = getIpPorts(row)
  const indicators = Array.isArray(row.detail?.riskIndicators) ? row.detail.riskIndicators : []
  const checks = [
    {
      label: exposure === "Public" ? "Publicly routable address" : exposure === "Private" ? "Private address space" : "Exposure unknown",
      ok: exposure === "Private",
    },
    {
      label: ports.length > 0 ? `${ports.length} open port${ports.length === 1 ? "" : "s"} observed` : "No open ports recorded",
      ok: ports.length === 0,
    },
    {
      label: str((row as { ptrRecord?: string }).ptrRecord) ? "PTR record present" : "No PTR record",
      ok: Boolean(str((row as { ptrRecord?: string }).ptrRecord)),
    },
    { label: `Exposure score: ${score}%`, ok: score >= 70 },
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
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-chart-3" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              )}
              <span className="text-xs leading-relaxed text-foreground/90">{check.label}</span>
            </div>
          ))}
        </div>
      </SectionCard>
      <SectionCard title="Risk Indicators" icon={ShieldAlert} compact>
        {indicators.length > 0 || exposure === "Public" ? (
          <div className="flex flex-wrap gap-2">
            {(indicators.length > 0 ? indicators : ["Public exposure"]).map((item, idx) => {
              const label = typeof item === "string" ? item : String(item)
              return (
                <Badge
                  key={`${label}-${idx}`}
                  variant="outline"
                  className="text-sm font-normal border-amber-500/40 bg-amber-500/10 text-amber-300"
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

function IpRelatedPanel({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const hostnames = getIpHostnames(row)
  const techs = getIpTechnologies(row)
  const links = [
    ...hostnames.map((hostname) => ({
      label: "View hostname",
      value: hostname,
      type: "hosts" as const,
      key: "hostname",
    })),
    { label: "View port services for this IP", value: row.name, type: "portsServices" as const, key: "ip" },
  ]

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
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
      <SectionCard title="Technologies" subtitle="Detected on this IP" icon={Cpu} compact>
        {techs.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {techs.map((tech) => (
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
    </div>
  )
}

function IpRawPanel({ row }: { row: AssetRow }) {
  const payloads = [
    { label: "Metadata", value: row.detail?.metadata },
    { label: "Relationships", value: row.detail?.relationships },
    { label: "Timeline", value: row.detail?.timeline },
    { label: "Risk Indicators", value: row.detail?.riskIndicators },
    { label: "Open Ports", value: (row as { openPorts?: unknown }).openPorts },
    { label: "Technologies", value: (row as { technologies?: unknown }).technologies },
    { label: "Hostnames", value: (row as { hostnames?: unknown }).hostnames },
  ].filter((item) => item.value != null)

  return (
    <SectionCard title="All Enrichment Payloads" subtitle="Full data returned for this IP" icon={Layers} compact>
      {payloads.length === 0 ? (
        <p className="text-sm text-muted-foreground">No enrichment payloads stored on this IP yet.</p>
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

export type IpDetailViewProps = {
  row: AssetRow
  onQuickFilterNavigate?: (targetType: AssetTypeId, filterKey: string, value: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  router?: ReturnType<typeof useRouter>
}

export function IpDetailView({
  row,
  onQuickFilterNavigate,
  canEdit = false,
  canDelete = false,
  canRequestRemoval = false,
  onDeleteClick,
  onRequestRemovalClick,
  router: routerProp,
}: IpDetailViewProps) {
  const router = useRouter()
  const resolvedRouter = routerProp ?? router
  const [activeTab, setActiveTab] = useState<IpDetailTabId>("overview")
  const [tabIpId, setTabIpId] = useState(row.id)
  if (tabIpId !== row.id) {
    setTabIpId(row.id)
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
      <IpHeroCard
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
          {IP_DETAIL_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition",
                activeTab === tab.id
                  ? "border border-chart-2/50 bg-chart-2/15 text-foreground"
                  : "border border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "overview" && (
        <IpOverviewPanel row={row} onQuickFilterNavigate={navigate} onOpenTab={setActiveTab} />
      )}
      {activeTab === "network" && <IpNetworkPanel row={row} />}
      {activeTab === "geo" && <IpGeoPanel row={row} />}
      {activeTab === "security" && <IpSecurityPanel row={row} />}
      {activeTab === "related" && <IpRelatedPanel row={row} onQuickFilterNavigate={navigate} />}
      {activeTab === "raw" && <IpRawPanel row={row} />}
    </div>
  )
}

export type IpsViewProps = {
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
  switchFilters?: IpSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  children?: React.ReactNode
}

type IpsViewContextValue = {
  pageRows: AssetRow[]
  switchRows: AssetRow[]
  compareRows: AssetRow[]
  totalCount: number
  inventoryCount: number
  filteredCount: number
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  viewMode: IpViewMode
  setViewMode: (mode: IpViewMode) => void
  selectedCompareIds: Set<string>
  toggleCompareSelection: (id: string) => void
  clearCompareSelection: () => void
  switchFilters?: IpSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  hasFilters?: boolean
}

const IpsViewContext = createContext<IpsViewContextValue | null>(null)

function useIpsViewContext() {
  const ctx = useContext(IpsViewContext)
  if (!ctx) throw new Error("Ips view components must be used within IpsViewProvider")
  return ctx
}

function useIpsViewModel(props: IpsViewProps): IpsViewContextValue | null {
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
  const [viewMode, setViewMode] = useState<IpViewMode>("summary")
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

export function IpsViewProvider({
  children,
  ...props
}: IpsViewProps & { children: React.ReactNode }) {
  const vm = useIpsViewModel(props)

  if (!vm) {
    return <IpsEmptyState hasFilters={props.hasFilters} />
  }

  return <IpsViewContext.Provider value={vm}>{children}</IpsViewContext.Provider>
}

export function IpsMainPanel({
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
  } = useIpsViewContext()

  const showingFiltered = Boolean(hasFilters) && filteredCount !== totalCount
  const canCompare = compareRows.length >= 2

  return (
    <div className={cn("min-w-0 space-y-4", className)}>
      <IpsTopBar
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
        <IpsComparisonPanel rows={compareRows} />
      ) : (
        <>
          <IpsNetworkInsights rows={switchRows} />
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {pageRows.length} address{pageRows.length === 1 ? "" : "es"} on this page
              {showingFiltered ? ` · ${filteredCount} match filters` : ""}
            </p>
            <IpsFilterBar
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
              <p className="text-sm font-medium text-foreground">No addresses match this view</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Adjust filters, search, or clear them to see more results.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {pageRows.map((row) => (
                <IpSummaryCard key={row.id} row={row} href={`/cubesight/assets/ips/${row.id}`} />
              ))}
            </div>
          )}
        </>
      )}
      {children}
    </div>
  )
}

export function IpsSwitchPanel({ className }: { className?: string }) {
  const {
    switchRows,
    inventoryCount,
    sidebarOpen,
    setSidebarOpen,
    setViewMode,
    selectedCompareIds,
    toggleCompareSelection,
    clearCompareSelection,
  } = useIpsViewContext()

  if (!sidebarOpen || inventoryCount === 0) return null

  return (
    <aside
      className={cn(
        "w-full shrink-0 md:w-[280px] md:min-w-[280px] md:max-w-[280px] md:sticky md:top-4 md:self-start",
        className,
      )}
    >
      <IpsSwitchSidebar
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

export function IpsViewGrid({
  children,
  className,
}: {
  children?: React.ReactNode
  className?: string
}) {
  const { sidebarOpen, inventoryCount } = useIpsViewContext()
  const showSidebar = sidebarOpen && inventoryCount > 0

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 md:items-start",
        showSidebar ? "md:grid-cols-[minmax(0,1fr)_280px]" : "md:grid-cols-1",
        className,
      )}
    >
      <IpsMainPanel>{children}</IpsMainPanel>
      <IpsSwitchPanel />
    </div>
  )
}

export function IpsView(props: IpsViewProps) {
  const { children, className, ...rest } = props
  return (
    <IpsViewProvider {...rest}>
      <IpsViewGrid className={className}>{children}</IpsViewGrid>
    </IpsViewProvider>
  )
}

export function IpsViewSkeleton({ cardCount = 5 }: { cardCount?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_280px] md:items-start">
      <div className="min-w-0 space-y-4">
        <Skeleton className="h-8 w-48 rounded-lg" />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Skeleton className="h-9 w-full rounded-lg" />
        <div className="flex flex-col gap-3">
          {Array.from({ length: cardCount }).map((_, index) => (
            <div key={index} className={cn(ASSET_CARD_CLASS, "overflow-hidden p-4")}>
              <div className="flex flex-col gap-3 lg:flex-row lg:items-stretch">
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex gap-3">
                    <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        <Skeleton className="h-5 w-14 rounded-full" />
                        <Skeleton className="h-5 w-16 rounded-full" />
                      </div>
                      <Skeleton className="h-6 w-40 max-w-full" />
                      <Skeleton className="h-3 w-28" />
                    </div>
                  </div>
                  <Skeleton className="h-8 w-full max-w-md rounded-lg" />
                </div>
                <div className="space-y-2 lg:w-[220px] lg:border-l lg:border-border/60 lg:pl-4">
                  <div className="flex flex-wrap gap-1.5">
                    <Skeleton className="h-6 w-12 rounded-md" />
                    <Skeleton className="h-6 w-12 rounded-md" />
                    <Skeleton className="h-6 w-12 rounded-md" />
                  </div>
                  <Skeleton className="h-8 w-full rounded-full" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <Skeleton className="h-[420px] w-full rounded-2xl md:w-[280px]" />
    </div>
  )
}
