"use client"

import React, { createContext, useCallback, useContext, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  BadgeCheck,
  Layers,
  ShieldAlert,
  User,
  Users,
} from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { ASSET_CARD_CLASS } from "@/components/cubesight/assets/domains-layout"
import {
  SocialEmptyState,
  SocialFilterBar,
  SocialHeroCard,
  SocialPostureInsights,
  SocialSummaryCard,
  SocialSwitchSidebar,
  SocialTopBar,
  formatSocialRelativeTime,
  getSocialExecutives,
  getSocialFirstName,
  getSocialImpersonationRisk,
  getSocialLastSeen,
  getSocialPlatform,
  getSocialProfileUrl,
  getSocialVerification,
  truncateSocialValue,
  type SocialSwitchFilterDef,
} from "@/components/cubesight/assets/social-layout"

type SocialViewMode = "summary" | "comparison"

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

const SOCIAL_COMPARISON_CHIP_COLORS = [
  "bg-[#7c5bc8]",
  "bg-primary",
  "bg-[#8c70d2]",
  "bg-[#362766]",
  "bg-[#a78bfa]",
]

const SOCIAL_COMPARISON_FIELDS: { key: string; label: string; mono?: boolean }[] = [
  { key: "status", label: "Status" },
  { key: "platform", label: "Platform" },
  { key: "verification", label: "Verification" },
  { key: "impersonationRisk", label: "Impersonation" },
  { key: "firstName", label: "First Name" },
  { key: "risk", label: "Risk" },
]

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

function displayOrDash(value: unknown): string {
  const text = str(value)
  return text || "—"
}

function socialComparisonValue(row: AssetRow, key: string): string {
  switch (key) {
    case "status":
      return str(row.status) || "—"
    case "platform":
      return getSocialPlatform(row) || "—"
    case "verification":
      return getSocialVerification(row) || "—"
    case "impersonationRisk":
      return getSocialImpersonationRisk(row) || "—"
    case "firstName":
      return getSocialFirstName(row) || "—"
    case "risk":
      return str(row.risk) || "—"
    default:
      return "—"
  }
}

function SocialComparisonPanel({ rows }: { rows: AssetRow[] }) {
  if (rows.length < 2) {
    return (
      <div className={cn(ASSET_CARD_CLASS, "py-12 text-center")}>
        <p className="text-sm font-medium text-foreground">Need at least two profiles to compare</p>
        <p className="mt-1 text-xs text-muted-foreground">Select at least two profiles in the switch panel.</p>
      </div>
    )
  }

  return (
    <div className={cn(ASSET_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/70 px-4 py-3 sm:px-5">
        <h3 className="text-sm font-semibold text-foreground">Social profile comparison</h3>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Side-by-side view of {rows.length} selected profile{rows.length === 1 ? "" : "s"}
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
                        SOCIAL_COMPARISON_CHIP_COLORS[index % SOCIAL_COMPARISON_CHIP_COLORS.length],
                      )}
                    />
                    <span className="truncate">{truncateSocialValue(row.name, 32)}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SOCIAL_COMPARISON_FIELDS.map((field) => {
              const values = rows.map((row) => socialComparisonValue(row, field.key))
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

type SocialDetailTabId = "overview" | "profile" | "security" | "related" | "raw"

const SOCIAL_DETAIL_TABS: { id: SocialDetailTabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "profile", label: "Profile" },
  { id: "security", label: "Security" },
  { id: "related", label: "Related" },
  { id: "raw", label: "All Data" },
]

function SocialOverviewPanel({
  row,
  onOpenTab,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onOpenTab: (tab: SocialDetailTabId) => void
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const platform = getSocialPlatform(row)
  const verification = getSocialVerification(row)
  const impersonationRisk = getSocialImpersonationRisk(row)
  const firstName = getSocialFirstName(row)
  const profileUrl = getSocialProfileUrl(row)
  const executives = getSocialExecutives(row)

  return (
    <div className="w-full min-w-0 space-y-3 sm:space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <MetricTile
          label="Platform"
          value={platform || "—"}
          hint={verification || "No verification status"}
          icon={Users}
          accentClass="text-primary"
          onClick={() => onOpenTab("profile")}
        />
        <MetricTile
          label="Verification"
          value={verification || "—"}
          hint={impersonationRisk ? `Impersonation ${impersonationRisk}` : "No impersonation data"}
          icon={BadgeCheck}
          accentClass="text-chart-3"
          onClick={() => onOpenTab("security")}
        />
        <MetricTile
          label="First name"
          value={firstName || "—"}
          hint={getSocialLastSeen(row) ? formatSocialRelativeTime(getSocialLastSeen(row)) : "No last seen"}
          icon={User}
          accentClass="text-primary"
          onClick={() => onOpenTab("profile")}
        />
        <MetricTile
          label="Executives"
          value={executives.length > 0 ? executives.length : "—"}
          hint={executives.length > 0 ? "Linked executives" : "No linked executives"}
          icon={Users}
          accentClass="text-chart-4"
          onClick={() => onOpenTab("related")}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <SectionCard title="Profile summary" subtitle="Account identity and platform" icon={Users} compact>
          <DetailLines
            lines={[
              { label: "Name / URL", value: str(row.name) || "—", mono: true },
              {
                label: "Profile URL",
                value: profileUrl || "—",
                mono: true,
              },
              {
                label: "Platform",
                value: platform || "—",
                onClick: platform
                  ? () => onQuickFilterNavigate("social", "platform", platform)
                  : undefined,
              },
              { label: "First Name", value: firstName || "—" },
              { label: "Status", value: str(row.status) || "—" },
            ]}
          />
        </SectionCard>
        <SectionCard title="Risk & lifecycle" icon={ShieldAlert} compact>
          <DetailLines
            lines={[
              { label: "Verification", value: verification || "—" },
              { label: "Impersonation Risk", value: impersonationRisk || "—" },
              { label: "Risk", value: str(row.risk) || "—" },
              {
                label: "Last Seen",
                value: getSocialLastSeen(row)
                  ? formatSocialRelativeTime(getSocialLastSeen(row))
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

function SocialProfilePanel({ row }: { row: AssetRow }) {
  const profileUrl = getSocialProfileUrl(row)
  const platform = getSocialPlatform(row)
  const firstName = getSocialFirstName(row)
  const verification = getSocialVerification(row)

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="Profile fields" subtitle="From enrich social payload" icon={User} compact>
        <DetailLines
          lines={[
            { label: "Display name / URL", value: str(row.name) || "—", mono: true },
            { label: "Profile URL", value: profileUrl || "—", mono: true },
            { label: "Platform", value: platform || "—" },
            { label: "First Name", value: firstName || "—" },
            { label: "Verification", value: verification || "—" },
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
            { label: "Organization", value: str(row.organization) || "—" },
            { label: "Last Seen", value: getSocialLastSeen(row) || "—" },
            {
              label: "Last Seen (relative)",
              value: getSocialLastSeen(row) ? formatSocialRelativeTime(getSocialLastSeen(row)) : "—",
            },
          ]}
        />
      </SectionCard>
    </div>
  )
}

function SocialSecurityPanel({ row }: { row: AssetRow }) {
  const indicators = Array.isArray(row.detail?.riskIndicators) ? row.detail.riskIndicators : []
  const verification = getSocialVerification(row)
  const impersonationRisk = getSocialImpersonationRisk(row)
  const checks = [
    {
      label: verification === "Verified" ? "Profile is verified" : "Profile is not verified",
      ok: verification === "Verified",
    },
    {
      label:
        impersonationRisk === "High"
          ? "High impersonation risk detected"
          : impersonationRisk
            ? `Impersonation risk: ${impersonationRisk}`
            : "Impersonation risk unknown",
      ok: impersonationRisk !== "High",
    },
    {
      label: str(row.risk) === "High" ? "Overall asset risk is high" : `Overall risk: ${str(row.risk) || "Unknown"}`,
      ok: str(row.risk) !== "High",
    },
    {
      label: indicators.length > 0 ? `${indicators.length} risk indicator(s) present` : "No risk indicators flagged",
      ok: indicators.length === 0,
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="Security checks" icon={ShieldAlert} compact>
        <div className="space-y-2.5">
          {checks.map((check) => (
            <div
              key={check.label}
              className={cn(
                "flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs",
                check.ok
                  ? "border-emerald-500/30 bg-emerald-500/5 text-foreground"
                  : "border-rose-500/30 bg-rose-500/5 text-foreground",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 h-2 w-2 shrink-0 rounded-full",
                  check.ok ? "bg-emerald-500" : "bg-rose-500",
                )}
              />
              <span>{check.label}</span>
            </div>
          ))}
        </div>
      </SectionCard>
      <SectionCard title="Risk indicators" subtitle="From enrich impersonation signals" icon={ShieldAlert} compact>
        {indicators.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {indicators.map((indicator) => (
              <Badge
                key={indicator}
                variant="outline"
                className="h-7 border-rose-500/35 bg-rose-500/10 px-2.5 text-[11px] text-rose-300"
              >
                {indicator}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No risk indicators flagged for this profile.</p>
        )}
      </SectionCard>
    </div>
  )
}

function SocialRelatedPanel({
  row,
  onQuickFilterNavigate,
  router,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
  router?: ReturnType<typeof useRouter>
}) {
  const platform = getSocialPlatform(row)
  const executives = getSocialExecutives(row)

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4">
      <SectionCard title="Related assets" subtitle="Cross-navigate using social identity" icon={Users} compact>
        <div className="space-y-4">
          {platform ? (
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Same platform
              </p>
              <button
                type="button"
                onClick={() => onQuickFilterNavigate("social", "platform", platform)}
                className="group flex w-full items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5 text-left text-xs transition hover:border-primary/40"
              >
                <div className="min-w-0">
                  <p className="font-medium text-foreground">Filter social by platform</p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{platform}</p>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-primary opacity-60" />
              </button>
            </div>
          ) : null}

          {executives.length > 0 ? (
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Linked executives
              </p>
              <div className="flex flex-wrap gap-1.5">
                {executives.map((name) => (
                  <Badge
                    key={name}
                    variant="outline"
                    className="h-7 max-w-full truncate border-primary/35 bg-primary/10 px-2.5 text-[11px] text-foreground"
                    title={name}
                  >
                    {name}
                  </Badge>
                ))}
              </div>
              {router && (
                <button
                  type="button"
                  onClick={() => router.push("/cubesight/assets?tab=executives")}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  View executives tab
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
          ) : null}

          {!platform && executives.length === 0 && (
            <p className="text-sm text-muted-foreground">No related platform or executive links available.</p>
          )}
        </div>
      </SectionCard>
    </div>
  )
}

function SocialRawPanel({ row }: { row: AssetRow }) {
  const payloads = [
    { label: "Metadata", value: row.detail?.metadata },
    { label: "Relationships", value: row.detail?.relationships },
    { label: "Timeline", value: row.detail?.timeline },
    { label: "Risk Indicators", value: row.detail?.riskIndicators },
    { label: "Profile URL", value: (row as { profileUrl?: unknown }).profileUrl },
    { label: "Platform", value: (row as { platform?: unknown }).platform },
    { label: "First Name", value: (row as { firstName?: unknown }).firstName },
    { label: "Verification", value: (row as { verification?: unknown }).verification },
    { label: "Impersonation Risk", value: (row as { impersonationRisk?: unknown }).impersonationRisk },
    { label: "Asset ID", value: (row as { assetId?: unknown }).assetId },
  ].filter((item) => item.value != null && item.value !== "")

  return (
    <SectionCard title="All Enrichment Payloads" subtitle="Full enrich response for this profile" icon={Layers} compact>
      {payloads.length === 0 ? (
        <p className="text-sm text-muted-foreground">No enrichment payloads stored on this profile yet.</p>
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

export type SocialDetailViewProps = {
  row: AssetRow
  onQuickFilterNavigate?: (targetType: AssetTypeId, filterKey: string, value: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  router?: ReturnType<typeof useRouter>
}

export function SocialDetailView({
  row,
  onQuickFilterNavigate,
  canEdit = false,
  canDelete = false,
  canRequestRemoval = false,
  onDeleteClick,
  onRequestRemovalClick,
  router: routerProp,
}: SocialDetailViewProps) {
  const router = useRouter()
  const resolvedRouter = routerProp ?? router
  const [activeTab, setActiveTab] = useState<SocialDetailTabId>("overview")
  const [tabSocialId, setTabSocialId] = useState(row.id)
  if (tabSocialId !== row.id) {
    setTabSocialId(row.id)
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
      <SocialHeroCard
        row={row}
        canEdit={canEdit}
        canDelete={canDelete}
        canRequestRemoval={canRequestRemoval}
        onDeleteClick={onDeleteClick}
        onRequestRemovalClick={onRequestRemovalClick}
        router={resolvedRouter}
        rowOrganizationId={rowOrganizationId}
      />

      <div className={cn(ASSET_CARD_CLASS, "p-2 sm:p-2.5")}>
        <div className="flex gap-1 overflow-x-auto pb-0.5">
          {SOCIAL_DETAIL_TABS.map((tab) => (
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
        <SocialOverviewPanel row={row} onOpenTab={setActiveTab} onQuickFilterNavigate={navigate} />
      )}
      {activeTab === "profile" && <SocialProfilePanel row={row} />}
      {activeTab === "security" && <SocialSecurityPanel row={row} />}
      {activeTab === "related" && (
        <SocialRelatedPanel row={row} onQuickFilterNavigate={navigate} router={resolvedRouter} />
      )}
      {activeTab === "raw" && <SocialRawPanel row={row} />}
    </div>
  )
}

export type SocialViewProps = {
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
  switchFilters?: SocialSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  children?: React.ReactNode
}

type SocialViewContextValue = {
  pageRows: AssetRow[]
  switchRows: AssetRow[]
  compareRows: AssetRow[]
  totalCount: number
  inventoryCount: number
  filteredCount: number
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  viewMode: SocialViewMode
  setViewMode: (mode: SocialViewMode) => void
  selectedCompareIds: Set<string>
  toggleCompareSelection: (id: string) => void
  clearCompareSelection: () => void
  switchFilters?: SocialSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  hasFilters?: boolean
}

const SocialViewContext = createContext<SocialViewContextValue | null>(null)

function useSocialViewContext() {
  const ctx = useContext(SocialViewContext)
  if (!ctx) throw new Error("Social view components must be used within SocialViewProvider")
  return ctx
}

function useSocialViewModel(props: SocialViewProps): SocialViewContextValue | null {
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
  const [viewMode, setViewMode] = useState<SocialViewMode>("summary")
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

export function SocialViewProvider({
  children,
  ...props
}: SocialViewProps & { children: React.ReactNode }) {
  const vm = useSocialViewModel(props)
  if (!vm) {
    return <SocialEmptyState hasFilters={props.hasFilters} />
  }
  return <SocialViewContext.Provider value={vm}>{children}</SocialViewContext.Provider>
}

export function SocialMainPanel({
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
  } = useSocialViewContext()

  const showingFiltered = Boolean(hasFilters) && filteredCount !== totalCount
  const canCompare = compareRows.length >= 2

  return (
    <div className={cn("min-w-0 space-y-4", className)}>
      <SocialTopBar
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
        <SocialComparisonPanel rows={compareRows} />
      ) : (
        <>
          <SocialPostureInsights rows={switchRows} />
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {pageRows.length} profile{pageRows.length === 1 ? "" : "s"} on this page
              {showingFiltered ? ` · ${filteredCount} match filters` : ""}
            </p>
            <SocialFilterBar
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
              <p className="text-sm font-medium text-foreground">No profiles match this view</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Adjust filters, search, or clear them to see more results.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {pageRows.map((row) => (
                <SocialSummaryCard
                  key={row.id}
                  row={row}
                  href={`/cubesight/assets/social/${row.id}`}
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

export function SocialSwitchPanel({ className }: { className?: string }) {
  const {
    switchRows,
    inventoryCount,
    sidebarOpen,
    setSidebarOpen,
    setViewMode,
    selectedCompareIds,
    toggleCompareSelection,
    clearCompareSelection,
  } = useSocialViewContext()

  if (!sidebarOpen || inventoryCount === 0) return null

  return (
    <aside
      className={cn(
        "w-full shrink-0 md:w-[280px] md:min-w-[280px] md:max-w-[280px] md:sticky md:top-4 md:self-start",
        className,
      )}
    >
      <SocialSwitchSidebar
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

export function SocialViewGrid({
  children,
  className,
}: {
  children?: React.ReactNode
  className?: string
}) {
  const { sidebarOpen, inventoryCount } = useSocialViewContext()
  const showSidebar = sidebarOpen && inventoryCount > 0

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 md:items-start",
        showSidebar ? "md:grid-cols-[minmax(0,1fr)_280px]" : "md:grid-cols-1",
        className,
      )}
    >
      <SocialMainPanel>{children}</SocialMainPanel>
      <SocialSwitchPanel />
    </div>
  )
}

export function SocialView(props: SocialViewProps) {
  const { children, className, ...rest } = props
  return (
    <SocialViewProvider {...rest}>
      <SocialViewGrid className={className}>{children}</SocialViewGrid>
    </SocialViewProvider>
  )
}

export function SocialViewSkeleton({ cardCount = 5 }: { cardCount?: number }) {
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
