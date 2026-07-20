"use client"

import React, { createContext, useCallback, useContext, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  CreditCard,
  Globe,
  Layers,
  ShieldAlert,
} from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { ASSET_CARD_CLASS } from "@/components/cubesight/assets/domains-layout"
import {
  BinHeroCard,
  BinSummaryCard,
  BinsEmptyState,
  BinsFilterBar,
  BinsPostureInsights,
  BinsSwitchSidebar,
  BinsTopBar,
  formatBinRelativeTime,
  getBinBrand,
  getBinCardType,
  getBinCountry,
  getBinExposure,
  getBinFirstSeen,
  getBinIssuer,
  getBinLastSeen,
  getBinLevel,
  getBinNumber,
  getBinRegion,
  getBinRiskIndicators,
  type BinSwitchFilterDef,
} from "@/components/cubesight/assets/bins-layout"

type BinViewMode = "summary" | "comparison"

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

const BINS_COMPARISON_CHIP_COLORS = [
  "bg-destructive",
  "bg-chart-3",
  "bg-chart-2",
  "bg-chart-5",
  "bg-chart-4",
]

const BINS_COMPARISON_FIELDS: { key: string; label: string; mono?: boolean }[] = [
  { key: "status", label: "Status" },
  { key: "brand", label: "Brand" },
  { key: "cardType", label: "Card Type" },
  { key: "level", label: "Level" },
  { key: "country", label: "Country" },
  { key: "issuer", label: "Issuer" },
  { key: "exposure", label: "Exposure" },
  { key: "risk", label: "Risk" },
]

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

function displayOrDash(value: unknown): string {
  const text = str(value)
  return text || "—"
}

function binComparisonValue(row: AssetRow, key: string): string {
  switch (key) {
    case "status":
      return str(row.status) || "—"
    case "brand":
      return getBinBrand(row) || "—"
    case "cardType":
      return getBinCardType(row) || "—"
    case "level":
      return getBinLevel(row) || "—"
    case "country":
      return getBinCountry(row) || "—"
    case "issuer":
      return getBinIssuer(row) || "—"
    case "exposure":
      return getBinExposure(row) || "—"
    case "risk":
      return str(row.risk) || "—"
    default:
      return "—"
  }
}

function BinsComparisonPanel({ rows }: { rows: AssetRow[] }) {
  if (rows.length < 2) {
    return (
      <div className={cn(ASSET_CARD_CLASS, "py-12 text-center")}>
        <p className="text-sm font-medium text-foreground">Need at least two card BINs to compare</p>
        <p className="mt-1 text-xs text-muted-foreground">Select at least two card BINs in the switch panel.</p>
      </div>
    )
  }

  return (
    <div className={cn(ASSET_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/70 px-4 py-3 sm:px-5">
        <h3 className="text-sm font-semibold text-foreground">Card BIN comparison</h3>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Side-by-side view of {rows.length} selected BIN{rows.length === 1 ? "" : "s"}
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
                        BINS_COMPARISON_CHIP_COLORS[index % BINS_COMPARISON_CHIP_COLORS.length],
                      )}
                    />
                    <span className="truncate font-mono">{getBinNumber(row) || row.name}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {BINS_COMPARISON_FIELDS.map((field) => {
              const values = rows.map((row) => binComparisonValue(row, field.key))
              const allSame = values.every((value) => value === values[0])
              return (
                <tr key={field.key} className="border-b border-border/60 last:border-0">
                  <td className="sticky left-0 z-10 bg-card/95 px-4 py-2.5 font-medium text-muted-foreground sm:px-5">
                    {field.label}
                  </td>
                  {rows.map((row, index) => {
                    const value = values[index]
                    const highlight = !allSame && value !== "—"
                    const isExposureOpen = field.key === "exposure" && value === "Open"
                    return (
                      <td
                        key={row.id}
                        className={cn(
                          "px-3 py-2.5 text-foreground/90 sm:px-4",
                          field.mono && "font-mono",
                          highlight && "bg-destructive/5",
                          isExposureOpen && "font-medium text-destructive",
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
              "flex shrink-0 items-center justify-center rounded-md bg-destructive/15",
              compact ? "h-6 w-6 sm:h-7 sm:w-7" : "h-7 w-7",
            )}
          >
            <Icon className={cn("text-destructive", compact ? "h-3 w-3 sm:h-3.5 sm:w-3.5" : "h-3.5 w-3.5")} />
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
  valueClassName,
}: {
  label: string
  value: string | number
  hint?: string
  icon: React.ComponentType<{ className?: string }>
  accentClass?: string
  onClick?: () => void
  valueClassName?: string
}) {
  const TagEl = onClick ? "button" : "div"
  return (
    <TagEl
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={cn(
        ASSET_CARD_CLASS,
        "p-3 text-left transition",
        onClick && "hover:border-destructive/40 hover:bg-muted/20",
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <Icon className={cn("h-3.5 w-3.5", accentClass ?? "text-destructive")} />
      </div>
      <p className={cn("truncate text-xl font-bold tabular-nums text-foreground", valueClassName)}>{value}</p>
      {hint && <p className="mt-1 truncate text-[11px] text-muted-foreground">{hint}</p>}
    </TagEl>
  )
}

function DetailLines({
  lines,
}: {
  lines: { label: string; value: string; mono?: boolean; onClick?: () => void; valueClassName?: string }[]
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
              className={cn(
                "max-w-[65%] break-all text-right text-xs text-destructive hover:underline",
                line.mono && "font-mono",
                line.valueClassName,
              )}
            >
              {line.value}
            </button>
          ) : (
            <span
              className={cn(
                "max-w-[65%] break-all text-right text-xs text-foreground/90",
                line.mono && "font-mono",
                (!line.value || line.value === "—") && "text-muted-foreground",
                line.valueClassName,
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

type BinDetailTabId = "overview" | "identity" | "exposure" | "related" | "raw"

const BIN_DETAIL_TABS: { id: BinDetailTabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "identity", label: "Identity" },
  { id: "exposure", label: "Exposure" },
  { id: "related", label: "Related" },
  { id: "raw", label: "All Data" },
]

function BinOverviewPanel({
  row,
  onOpenTab,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onOpenTab: (tab: BinDetailTabId) => void
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const brand = getBinBrand(row)
  const cardType = getBinCardType(row)
  const level = getBinLevel(row)
  const country = getBinCountry(row)
  const issuer = getBinIssuer(row)
  const exposure = getBinExposure(row)
  const riskIndicators = getBinRiskIndicators(row)

  return (
    <div className="w-full min-w-0 space-y-3 sm:space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <MetricTile
          label="Brand"
          value={brand || "—"}
          hint={cardType || "No card type"}
          icon={CreditCard}
          accentClass="text-destructive"
          onClick={() => onOpenTab("identity")}
        />
        <MetricTile
          label="Card type"
          value={cardType || "—"}
          hint={level || "No level"}
          icon={Layers}
          accentClass="text-chart-2"
          onClick={() => onOpenTab("identity")}
        />
        <MetricTile
          label="Country"
          value={country || "—"}
          hint={getBinRegion(row) || "No region"}
          icon={Globe}
          accentClass="text-chart-3"
          onClick={() => onOpenTab("identity")}
        />
        <MetricTile
          label="Exposure"
          value={exposure || "—"}
          hint={riskIndicators.length > 0 ? riskIndicators[0] : "No risk indicators"}
          icon={ShieldAlert}
          accentClass="text-destructive"
          valueClassName={exposure === "Open" ? "text-destructive" : undefined}
          onClick={() => onOpenTab("exposure")}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <SectionCard title="Card identity" subtitle="BIN number, brand, and issuer" icon={CreditCard} compact>
          <DetailLines
            lines={[
              { label: "BIN Number", value: getBinNumber(row) || str(row.name) || "—", mono: true },
              {
                label: "Brand",
                value: brand || "—",
                onClick: brand ? () => onQuickFilterNavigate("bins", "brand", brand) : undefined,
              },
              { label: "Card Type", value: cardType || "—" },
              { label: "Level", value: level || "—" },
              {
                label: "Issuer Bank",
                value: issuer || "—",
                onClick: issuer ? () => onQuickFilterNavigate("bins", "issuer", issuer) : undefined,
              },
              { label: "Status", value: str(row.status) || "—" },
            ]}
          />
        </SectionCard>
        <SectionCard title="Geography & lifecycle" icon={Globe} compact>
          <DetailLines
            lines={[
              {
                label: "Country",
                value: country || "—",
                onClick: country ? () => onQuickFilterNavigate("bins", "country", country) : undefined,
              },
              { label: "Region", value: getBinRegion(row) || "—" },
              {
                label: "Exposure",
                value: exposure || "—",
                valueClassName: exposure === "Open" ? "text-destructive font-medium" : undefined,
              },
              { label: "First Seen", value: getBinFirstSeen(row) || "—" },
              {
                label: "Last Seen",
                value: getBinLastSeen(row)
                  ? formatBinRelativeTime(getBinLastSeen(row))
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

function BinIdentityPanel({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const brand = getBinBrand(row)
  const country = getBinCountry(row)
  const issuer = getBinIssuer(row)

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="BIN identity" subtitle="From enrich card BIN payload" icon={CreditCard} compact>
        <DetailLines
          lines={[
            { label: "BIN Number", value: getBinNumber(row) || str(row.name) || "—", mono: true },
            {
              label: "Brand",
              value: brand || "—",
              onClick: brand ? () => onQuickFilterNavigate("bins", "brand", brand) : undefined,
            },
            { label: "Card Type", value: getBinCardType(row) || "—" },
            { label: "Level", value: getBinLevel(row) || "—" },
            {
              label: "Issuer Bank",
              value: issuer || "—",
              onClick: issuer ? () => onQuickFilterNavigate("bins", "issuer", issuer) : undefined,
            },
            {
              label: "Asset ID",
              value: str((row as { assetId?: string }).assetId) || "—",
              mono: true,
            },
          ]}
        />
      </SectionCard>
      <SectionCard title="Geography & status" icon={Globe} compact>
        <DetailLines
          lines={[
            {
              label: "Country",
              value: country || "—",
              onClick: country ? () => onQuickFilterNavigate("bins", "country", country) : undefined,
            },
            { label: "Region", value: getBinRegion(row) || "—" },
            { label: "Status", value: str(row.status) || "—" },
            { label: "Risk", value: str(row.risk) || "—" },
            { label: "Organization", value: str(row.organization) || "—" },
          ]}
        />
      </SectionCard>
    </div>
  )
}

function BinExposurePanel({ row }: { row: AssetRow }) {
  const exposure = getBinExposure(row)
  const riskIndicators = getBinRiskIndicators(row)

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="Exposure status" subtitle="Open or restricted BIN visibility" icon={ShieldAlert} compact>
        <div className="mb-3">
          <Badge
            variant="outline"
            className={cn(
              "h-7 px-3 text-xs font-medium",
              exposure === "Open"
                ? "border-destructive/40 bg-destructive/10 text-destructive"
                : "border-border/70 bg-muted/20 text-muted-foreground",
            )}
          >
            {exposure || "Unknown"}
          </Badge>
        </div>
        <DetailLines
          lines={[
            {
              label: "Exposure",
              value: exposure || "—",
              valueClassName: exposure === "Open" ? "text-destructive font-medium" : undefined,
            },
            { label: "Risk", value: str(row.risk) || "—" },
            { label: "First Seen", value: getBinFirstSeen(row) || "—" },
            { label: "Last Seen", value: getBinLastSeen(row) || "—" },
            {
              label: "Last Seen (relative)",
              value: getBinLastSeen(row) ? formatBinRelativeTime(getBinLastSeen(row)) : "—",
            },
          ]}
        />
      </SectionCard>
      <SectionCard title="Risk indicators" subtitle="Shown when BIN is exposed" icon={ShieldAlert} compact>
        {riskIndicators.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {riskIndicators.map((indicator) => (
              <div
                key={indicator}
                className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive"
              >
                {indicator}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {exposure === "Open"
              ? "No additional risk indicators recorded for this exposed BIN."
              : "No risk indicators — BIN exposure is restricted."}
          </p>
        )}
      </SectionCard>
    </div>
  )
}

function BinRelatedPanel({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const brand = getBinBrand(row)
  const country = getBinCountry(row)
  const issuer = getBinIssuer(row)

  const links = [
    brand
      ? { label: "Filter BINs by brand", value: brand, type: "bins" as const, key: "brand" }
      : null,
    country
      ? { label: "Filter BINs by country", value: country, type: "bins" as const, key: "country" }
      : null,
    issuer
      ? { label: "Filter BINs by issuer", value: issuer, type: "bins" as const, key: "issuer" }
      : null,
  ].filter(Boolean) as { label: string; value: string; type: AssetTypeId; key: string }[]

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4">
      <SectionCard title="Related BINs" subtitle="Cross-navigate using brand and country" icon={Globe} compact>
        {links.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {links.map((link) => (
              <button
                key={`${link.type}-${link.key}-${link.value}`}
                type="button"
                onClick={() => onQuickFilterNavigate(link.type, link.key, link.value)}
                className="group flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5 text-left text-xs transition hover:border-destructive/40"
              >
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{link.label}</p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">{link.value}</p>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-destructive opacity-60" />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No related brand, country, or issuer identity available.</p>
        )}
      </SectionCard>
    </div>
  )
}

function BinRawPanel({ row }: { row: AssetRow }) {
  const payloads = [
    { label: "Metadata", value: row.detail?.metadata },
    { label: "Relationships", value: row.detail?.relationships },
    { label: "Timeline", value: row.detail?.timeline },
    { label: "Risk Indicators", value: row.detail?.riskIndicators },
    { label: "Brand", value: (row as { brand?: unknown }).brand },
    { label: "Card Type", value: (row as { cardType?: unknown }).cardType },
    { label: "Level", value: (row as { level?: unknown }).level },
    { label: "Country", value: (row as { country?: unknown }).country },
    { label: "Issuer Bank", value: (row as { issuerBank?: unknown }).issuerBank },
    { label: "Region", value: (row as { region?: unknown }).region },
    { label: "Exposure", value: (row as { exposure?: unknown }).exposure },
    { label: "BIN Number", value: (row as { binNumber?: unknown }).binNumber },
  ].filter((item) => item.value != null && item.value !== "")

  return (
    <SectionCard title="All Enrichment Payloads" subtitle="Full enrich response for this card BIN" icon={Layers} compact>
      {payloads.length === 0 ? (
        <p className="text-sm text-muted-foreground">No enrichment payloads stored on this card BIN yet.</p>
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

export type BinDetailViewProps = {
  row: AssetRow
  onQuickFilterNavigate?: (targetType: AssetTypeId, filterKey: string, value: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  router?: ReturnType<typeof useRouter>
}

export function BinDetailView({
  row,
  onQuickFilterNavigate,
  canEdit = false,
  canDelete = false,
  canRequestRemoval = false,
  onDeleteClick,
  onRequestRemovalClick,
  router: routerProp,
}: BinDetailViewProps) {
  const router = useRouter()
  const resolvedRouter = routerProp ?? router
  const [activeTab, setActiveTab] = useState<BinDetailTabId>("overview")
  const [tabBinId, setTabBinId] = useState(row.id)
  if (tabBinId !== row.id) {
    setTabBinId(row.id)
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
      <BinHeroCard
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
          {BIN_DETAIL_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition",
                activeTab === tab.id
                  ? "border border-destructive/50 bg-destructive/15 text-foreground"
                  : "border border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "overview" && (
        <BinOverviewPanel row={row} onOpenTab={setActiveTab} onQuickFilterNavigate={navigate} />
      )}
      {activeTab === "identity" && (
        <BinIdentityPanel row={row} onQuickFilterNavigate={navigate} />
      )}
      {activeTab === "exposure" && <BinExposurePanel row={row} />}
      {activeTab === "related" && (
        <BinRelatedPanel row={row} onQuickFilterNavigate={navigate} />
      )}
      {activeTab === "raw" && <BinRawPanel row={row} />}
    </div>
  )
}

export type BinsViewProps = {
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
  switchFilters?: BinSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  children?: React.ReactNode
}

type BinsViewContextValue = {
  pageRows: AssetRow[]
  switchRows: AssetRow[]
  compareRows: AssetRow[]
  totalCount: number
  inventoryCount: number
  filteredCount: number
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  viewMode: BinViewMode
  setViewMode: (mode: BinViewMode) => void
  selectedCompareIds: Set<string>
  toggleCompareSelection: (id: string) => void
  clearCompareSelection: () => void
  switchFilters?: BinSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  hasFilters?: boolean
}

const BinsViewContext = createContext<BinsViewContextValue | null>(null)

function useBinsViewContext() {
  const ctx = useContext(BinsViewContext)
  if (!ctx) throw new Error("Bins view components must be used within BinsViewProvider")
  return ctx
}

function useBinsViewModel(props: BinsViewProps): BinsViewContextValue | null {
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
  const [viewMode, setViewMode] = useState<BinViewMode>("summary")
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

export function BinsViewProvider({
  children,
  ...props
}: BinsViewProps & { children: React.ReactNode }) {
  const vm = useBinsViewModel(props)
  if (!vm) {
    return <BinsEmptyState hasFilters={props.hasFilters} />
  }
  return <BinsViewContext.Provider value={vm}>{children}</BinsViewContext.Provider>
}

export function BinsMainPanel({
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
  } = useBinsViewContext()

  const showingFiltered = Boolean(hasFilters) && filteredCount !== totalCount
  const canCompare = compareRows.length >= 2

  return (
    <div className={cn("min-w-0 space-y-4", className)}>
      <BinsTopBar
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
        <BinsComparisonPanel rows={compareRows} />
      ) : (
        <>
          <BinsPostureInsights rows={switchRows} />
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {pageRows.length} card BIN{pageRows.length === 1 ? "" : "s"} on this page
              {showingFiltered ? ` · ${filteredCount} match filters` : ""}
            </p>
            <BinsFilterBar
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
              <p className="text-sm font-medium text-foreground">No card BINs match this view</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Adjust filters, search, or clear them to see more results.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {pageRows.map((row) => (
                <BinSummaryCard
                  key={row.id}
                  row={row}
                  href={`/cubesight/assets/bins/${row.id}`}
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

export function BinsSwitchPanel({ className }: { className?: string }) {
  const {
    switchRows,
    inventoryCount,
    sidebarOpen,
    setSidebarOpen,
    setViewMode,
    selectedCompareIds,
    toggleCompareSelection,
    clearCompareSelection,
  } = useBinsViewContext()

  if (!sidebarOpen || inventoryCount === 0) return null

  return (
    <aside
      className={cn(
        "w-full shrink-0 md:w-[280px] md:min-w-[280px] md:max-w-[280px] md:sticky md:top-4 md:self-start",
        className,
      )}
    >
      <BinsSwitchSidebar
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

export function BinsViewGrid({
  children,
  className,
}: {
  children?: React.ReactNode
  className?: string
}) {
  const { sidebarOpen, inventoryCount } = useBinsViewContext()
  const showSidebar = sidebarOpen && inventoryCount > 0

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 md:items-start",
        showSidebar ? "md:grid-cols-[minmax(0,1fr)_280px]" : "md:grid-cols-1",
        className,
      )}
    >
      <BinsMainPanel>{children}</BinsMainPanel>
      <BinsSwitchPanel />
    </div>
  )
}

export function BinsView(props: BinsViewProps) {
  const { children, className, ...rest } = props
  return (
    <BinsViewProvider {...rest}>
      <BinsViewGrid className={className}>{children}</BinsViewGrid>
    </BinsViewProvider>
  )
}

export function BinsViewSkeleton({ cardCount = 5 }: { cardCount?: number }) {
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
