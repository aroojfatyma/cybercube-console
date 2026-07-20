"use client"

import React, { createContext, useCallback, useContext, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  CheckCircle2,
  Globe,
  Layers,
  Lock,
  Network,
  Server,
  ShieldAlert,
  Unlock,
  XCircle,
} from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { ASSET_CARD_CLASS } from "@/components/cubesight/assets/domains-layout"
import {
  WebsiteHeroCard,
  WebsiteSummaryCard,
  WebsitesEmptyState,
  WebsitesFilterBar,
  WebsitesPostureInsights,
  WebsitesSwitchSidebar,
  WebsitesTopBar,
  getWebsiteCmsFramework,
  getWebsiteDomain,
  getWebsiteExposure,
  getWebsiteHeaderScore,
  getWebsiteHosting,
  getWebsiteHttps,
  getWebsiteIp,
  getWebsiteSecurityHeaders,
  getWebsiteTechStack,
  getWebsiteUrl,
  type WebsiteSwitchFilterDef,
} from "@/components/cubesight/assets/websites-layout"

type WebsiteViewMode = "summary" | "comparison"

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

const WEBSITE_COMPARISON_CHIP_COLORS = [
  "bg-[#7c5bc8]",
  "bg-primary",
  "bg-[#8c70d2]",
  "bg-[#362766]",
  "bg-[#a78bfa]",
]

const WEBSITE_COMPARISON_FIELDS: { key: string; label: string; mono?: boolean }[] = [
  { key: "status", label: "Status" },
  { key: "https", label: "HTTPS" },
  { key: "exposure", label: "Exposure" },
  { key: "domain", label: "Domain", mono: true },
  { key: "ip", label: "IP Address", mono: true },
  { key: "hosting", label: "Hosting" },
  { key: "tech", label: "Tech Count" },
  { key: "cms", label: "CMS / Framework" },
  { key: "headers", label: "Security Headers" },
  { key: "risk", label: "Risk" },
]

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

function displayOrDash(value: unknown): string {
  const text = str(value)
  return text || "—"
}

function websiteComparisonValue(row: AssetRow, key: string): string {
  switch (key) {
    case "status":
      return str(row.status) || "—"
    case "https":
      return getWebsiteHttps(row) || "—"
    case "exposure":
      return getWebsiteExposure(row)
    case "domain":
      return getWebsiteDomain(row) || "—"
    case "ip":
      return getWebsiteIp(row) || "—"
    case "hosting":
      return getWebsiteHosting(row)
    case "tech": {
      const count = getWebsiteTechStack(row).length
      return count > 0 ? String(count) : "—"
    }
    case "cms": {
      const cms = getWebsiteCmsFramework(row)
      return cms.length > 0 ? cms.join(", ") : "—"
    }
    case "headers": {
      const score = getWebsiteHeaderScore(row)
      return score.total > 0 ? `${score.present}/${score.total}` : "—"
    }
    case "risk":
      return str(row.risk) || "—"
    default:
      return "—"
  }
}

function WebsitesComparisonPanel({ rows }: { rows: AssetRow[] }) {
  if (rows.length < 2) {
    return (
      <div className={cn(ASSET_CARD_CLASS, "py-12 text-center")}>
        <p className="text-sm font-medium text-foreground">Need at least two websites to compare</p>
        <p className="mt-1 text-xs text-muted-foreground">Select at least two websites in the switch panel.</p>
      </div>
    )
  }

  return (
    <div className={cn(ASSET_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/70 px-4 py-3 sm:px-5">
        <h3 className="text-sm font-semibold text-foreground">Website comparison</h3>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Side-by-side view of {rows.length} selected website{rows.length === 1 ? "" : "s"}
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
                        WEBSITE_COMPARISON_CHIP_COLORS[index % WEBSITE_COMPARISON_CHIP_COLORS.length],
                      )}
                    />
                    <span className="truncate font-mono">{row.name}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {WEBSITE_COMPARISON_FIELDS.map((field) => {
              const values = rows.map((row) => websiteComparisonValue(row, field.key))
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
      {hint && <p className="mt-1 truncate text-[11px] text-muted-foreground">{hint}</p>}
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

type WebsiteDetailTabId = "overview" | "tech" | "headers" | "hosting" | "related" | "raw"

const WEBSITE_DETAIL_TABS: { id: WebsiteDetailTabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "tech", label: "Technology" },
  { id: "headers", label: "Security Headers" },
  { id: "hosting", label: "Hosting" },
  { id: "related", label: "Related" },
  { id: "raw", label: "All Data" },
]

function WebsiteOverviewPanel({
  row,
  onOpenTab,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onOpenTab: (tab: WebsiteDetailTabId) => void
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const tech = getWebsiteTechStack(row)
  const headers = getWebsiteHeaderScore(row)
  const https = getWebsiteHttps(row)
  const domain = getWebsiteDomain(row)
  const ip = getWebsiteIp(row)

  return (
    <div className="w-full min-w-0 space-y-3 sm:space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <MetricTile
          label="HTTPS"
          value={https || "—"}
          hint={str(row.status) || "Status unknown"}
          icon={https === "Yes" ? Lock : Unlock}
          accentClass={https === "Yes" ? "text-primary" : "text-chart-4"}
          onClick={() => onOpenTab("headers")}
        />
        <MetricTile
          label="Technologies"
          value={tech.length}
          hint={tech.slice(0, 2).join(", ") || "No stack detected"}
          icon={Layers}
          accentClass="text-chart-2"
          onClick={() => onOpenTab("tech")}
        />
        <MetricTile
          label="Headers"
          value={headers.total > 0 ? `${headers.present}/${headers.total}` : "—"}
          hint="Security header coverage"
          icon={ShieldAlert}
          accentClass="text-chart-5"
          onClick={() => onOpenTab("headers")}
        />
        <MetricTile
          label="Exposure"
          value={getWebsiteExposure(row)}
          hint={getWebsiteHosting(row)}
          icon={Globe}
          accentClass="text-chart-1"
          onClick={() => onOpenTab("hosting")}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <SectionCard title="Identity" subtitle="URL, domain, and network" icon={Globe} compact>
          <DetailLines
            lines={[
              { label: "URL", value: getWebsiteUrl(row) || "—", mono: true },
              {
                label: "Domain",
                value: domain || "—",
                mono: true,
                onClick: domain ? () => onQuickFilterNavigate("hosts", "domain", domain) : undefined,
              },
              {
                label: "IP Address",
                value: ip || "—",
                mono: true,
                onClick: ip ? () => onQuickFilterNavigate("ips", "ip", ip) : undefined,
              },
              { label: "Status", value: str(row.status) || "—" },
            ]}
          />
        </SectionCard>
        <SectionCard title="Exposure & Hosting" icon={Server} compact>
          <DetailLines
            lines={[
              { label: "Exposure", value: getWebsiteExposure(row) },
              { label: "Hosting", value: getWebsiteHosting(row) },
              { label: "HTTPS", value: https || "—" },
              { label: "First Seen", value: str((row as { firstSeen?: string }).firstSeen) || "—" },
              { label: "Last Seen", value: str(row.lastSeen) || "—" },
            ]}
          />
        </SectionCard>
      </div>
    </div>
  )
}

function WebsiteTechPanel({ row }: { row: AssetRow }) {
  const tech = getWebsiteTechStack(row)
  const cms = getWebsiteCmsFramework(row)

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="Technology stack" subtitle="Detected from enrich payload" icon={Layers} compact>
        {tech.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {tech.map((item) => (
              <Badge
                key={item}
                variant="outline"
                className="h-7 border-chart-2/35 bg-chart-2/10 px-2.5 text-[11px] text-foreground"
              >
                {item}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No technology stack recorded for this website.</p>
        )}
      </SectionCard>
      <SectionCard title="CMS / Framework" icon={Network} compact>
        {cms.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {cms.map((item) => (
              <Badge key={item} variant="outline" className="h-7 border-border/70 bg-muted/20 px-2.5 text-[11px]">
                {item}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No CMS or framework detected.</p>
        )}
      </SectionCard>
    </div>
  )
}

function WebsiteHeadersPanel({ row }: { row: AssetRow }) {
  const headers = getWebsiteSecurityHeaders(row)
  const score = getWebsiteHeaderScore(row)
  const https = getWebsiteHttps(row)

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard
        title="Security headers"
        subtitle={score.total > 0 ? `${score.present} of ${score.total} present` : "From enrich response"}
        icon={ShieldAlert}
        compact
      >
        {headers.length > 0 ? (
          <div className="space-y-2">
            {headers.map((header) => (
              <div
                key={header.name}
                className="flex items-start justify-between gap-3 rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-foreground">{header.name || "Header"}</p>
                  {header.value ? (
                    <p className="mt-0.5 break-all font-mono text-[11px] text-muted-foreground">{header.value}</p>
                  ) : null}
                </div>
                {header.present ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No security headers in enrich response.</p>
        )}
      </SectionCard>
      <SectionCard title="Transport security" icon={Lock} compact>
        <div className="space-y-2.5">
          {[
            {
              label: https === "Yes" ? "HTTPS is enabled" : https === "No" ? "HTTPS is not enabled" : "HTTPS status unknown",
              ok: https === "Yes",
            },
            {
              label:
                score.total > 0
                  ? `${score.present}/${score.total} security headers present`
                  : "No security header inventory",
              ok: score.total > 0 && score.present === score.total,
            },
            {
              label:
                getWebsiteExposure(row) === "Public"
                  ? "Website is publicly exposed"
                  : getWebsiteExposure(row) === "Restricted"
                    ? "Website exposure is restricted"
                    : "Exposure unknown",
              ok: getWebsiteExposure(row) === "Restricted",
            },
          ].map((check) => (
            <div
              key={check.label}
              className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5"
            >
              {check.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              )}
              <span className="text-xs leading-relaxed text-foreground/90">{check.label}</span>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  )
}

function WebsiteHostingPanel({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const ip = getWebsiteIp(row)
  const domain = getWebsiteDomain(row)

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="Hosting provider" icon={Server} compact>
        <DetailLines
          lines={[
            { label: "Provider", value: getWebsiteHosting(row) },
            { label: "Exposure", value: getWebsiteExposure(row) },
            {
              label: "IP Address",
              value: ip || "—",
              mono: true,
              onClick: ip ? () => onQuickFilterNavigate("ips", "ip", ip) : undefined,
            },
            {
              label: "Domain",
              value: domain || "—",
              mono: true,
              onClick: domain ? () => onQuickFilterNavigate("hosts", "domain", domain) : undefined,
            },
          ]}
        />
      </SectionCard>
      <SectionCard title="Lifecycle" icon={Globe} compact>
        <DetailLines
          lines={[
            { label: "Status", value: str(row.status) || "—" },
            { label: "Organization", value: str(row.organization) || "—" },
            { label: "First Seen", value: str((row as { firstSeen?: string }).firstSeen) || "—" },
            { label: "Last Seen", value: str(row.lastSeen) || "—" },
          ]}
        />
      </SectionCard>
    </div>
  )
}

function WebsiteRelatedPanel({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const domain = getWebsiteDomain(row)
  const ip = getWebsiteIp(row)
  const links = [
    domain ? { label: "Filter hostnames by domain", value: domain, type: "hosts" as const, key: "domain" } : null,
    ip ? { label: "Open IP asset", value: ip, type: "ips" as const, key: "ip" } : null,
    domain ? { label: "Filter websites by domain", value: domain, type: "webAssets" as const, key: "domain" } : null,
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
                className="group flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5 text-left text-xs transition hover:border-chart-2/40"
              >
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{link.label}</p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">{link.value}</p>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-chart-2 opacity-60" />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No related domain or IP identity available.</p>
        )}
      </SectionCard>
    </div>
  )
}

function WebsiteRawPanel({ row }: { row: AssetRow }) {
  const payloads = [
    { label: "Metadata", value: row.detail?.metadata },
    { label: "Relationships", value: row.detail?.relationships },
    { label: "Timeline", value: row.detail?.timeline },
    { label: "Risk Indicators", value: row.detail?.riskIndicators },
    { label: "Technology Stack", value: (row as { technologyStack?: unknown }).technologyStack ?? (row as { techStack?: unknown }).techStack },
    { label: "CMS / Framework", value: (row as { cmsFramework?: unknown }).cmsFramework },
    { label: "Security Headers", value: (row as { securityHeaders?: unknown }).securityHeaders },
  ].filter((item) => item.value != null && item.value !== "")

  return (
    <SectionCard title="All Enrichment Payloads" subtitle="Full enrich response for this website" icon={Layers} compact>
      {payloads.length === 0 ? (
        <p className="text-sm text-muted-foreground">No enrichment payloads stored on this website yet.</p>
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

export type WebsiteDetailViewProps = {
  row: AssetRow
  onQuickFilterNavigate?: (targetType: AssetTypeId, filterKey: string, value: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  router?: ReturnType<typeof useRouter>
}

export function WebsiteDetailView({
  row,
  onQuickFilterNavigate,
  canEdit = false,
  canDelete = false,
  canRequestRemoval = false,
  onDeleteClick,
  onRequestRemovalClick,
  router: routerProp,
}: WebsiteDetailViewProps) {
  const router = useRouter()
  const resolvedRouter = routerProp ?? router
  const [activeTab, setActiveTab] = useState<WebsiteDetailTabId>("overview")
  const [tabWebsiteId, setTabWebsiteId] = useState(row.id)
  if (tabWebsiteId !== row.id) {
    setTabWebsiteId(row.id)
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
      <WebsiteHeroCard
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
          {WEBSITE_DETAIL_TABS.map((tab) => (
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
        <WebsiteOverviewPanel row={row} onOpenTab={setActiveTab} onQuickFilterNavigate={navigate} />
      )}
      {activeTab === "tech" && <WebsiteTechPanel row={row} />}
      {activeTab === "headers" && <WebsiteHeadersPanel row={row} />}
      {activeTab === "hosting" && <WebsiteHostingPanel row={row} onQuickFilterNavigate={navigate} />}
      {activeTab === "related" && <WebsiteRelatedPanel row={row} onQuickFilterNavigate={navigate} />}
      {activeTab === "raw" && <WebsiteRawPanel row={row} />}
    </div>
  )
}

export type WebsitesViewProps = {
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
  switchFilters?: WebsiteSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  children?: React.ReactNode
}

type WebsitesViewContextValue = {
  pageRows: AssetRow[]
  switchRows: AssetRow[]
  compareRows: AssetRow[]
  totalCount: number
  inventoryCount: number
  filteredCount: number
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  viewMode: WebsiteViewMode
  setViewMode: (mode: WebsiteViewMode) => void
  selectedCompareIds: Set<string>
  toggleCompareSelection: (id: string) => void
  clearCompareSelection: () => void
  switchFilters?: WebsiteSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  hasFilters?: boolean
}

const WebsitesViewContext = createContext<WebsitesViewContextValue | null>(null)

function useWebsitesViewContext() {
  const ctx = useContext(WebsitesViewContext)
  if (!ctx) throw new Error("Websites view components must be used within WebsitesViewProvider")
  return ctx
}

function useWebsitesViewModel(props: WebsitesViewProps): WebsitesViewContextValue | null {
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
  const [viewMode, setViewMode] = useState<WebsiteViewMode>("summary")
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

export function WebsitesViewProvider({
  children,
  ...props
}: WebsitesViewProps & { children: React.ReactNode }) {
  const vm = useWebsitesViewModel(props)
  if (!vm) {
    return <WebsitesEmptyState hasFilters={props.hasFilters} />
  }
  return <WebsitesViewContext.Provider value={vm}>{children}</WebsitesViewContext.Provider>
}

export function WebsitesMainPanel({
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
  } = useWebsitesViewContext()

  const showingFiltered = Boolean(hasFilters) && filteredCount !== totalCount
  const canCompare = compareRows.length >= 2

  return (
    <div className={cn("min-w-0 space-y-4", className)}>
      <WebsitesTopBar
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
        <WebsitesComparisonPanel rows={compareRows} />
      ) : (
        <>
          <WebsitesPostureInsights rows={switchRows} />
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {pageRows.length} website{pageRows.length === 1 ? "" : "s"} on this page
              {showingFiltered ? ` · ${filteredCount} match filters` : ""}
            </p>
            <WebsitesFilterBar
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
              <p className="text-sm font-medium text-foreground">No websites match this view</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Adjust filters, search, or clear them to see more results.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {pageRows.map((row) => (
                <WebsiteSummaryCard
                  key={row.id}
                  row={row}
                  href={`/cubesight/assets/websites/${row.id}`}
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

export function WebsitesSwitchPanel({ className }: { className?: string }) {
  const {
    switchRows,
    inventoryCount,
    sidebarOpen,
    setSidebarOpen,
    setViewMode,
    selectedCompareIds,
    toggleCompareSelection,
    clearCompareSelection,
  } = useWebsitesViewContext()

  if (!sidebarOpen || inventoryCount === 0) return null

  return (
    <aside
      className={cn(
        "w-full shrink-0 md:w-[280px] md:min-w-[280px] md:max-w-[280px] md:sticky md:top-4 md:self-start",
        className,
      )}
    >
      <WebsitesSwitchSidebar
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

export function WebsitesViewGrid({
  children,
  className,
}: {
  children?: React.ReactNode
  className?: string
}) {
  const { sidebarOpen, inventoryCount } = useWebsitesViewContext()
  const showSidebar = sidebarOpen && inventoryCount > 0

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 md:items-start",
        showSidebar ? "md:grid-cols-[minmax(0,1fr)_280px]" : "md:grid-cols-1",
        className,
      )}
    >
      <WebsitesMainPanel>{children}</WebsitesMainPanel>
      <WebsitesSwitchPanel />
    </div>
  )
}

export function WebsitesView(props: WebsitesViewProps) {
  const { children, className, ...rest } = props
  return (
    <WebsitesViewProvider {...rest}>
      <WebsitesViewGrid className={className}>{children}</WebsitesViewGrid>
    </WebsitesViewProvider>
  )
}

export function WebsitesViewSkeleton({ cardCount = 5 }: { cardCount?: number }) {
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
