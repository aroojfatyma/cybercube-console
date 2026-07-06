"use client"

import React, { createContext, useContext, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, ChartPie, FileSearch, Globe, Share2, User } from "lucide-react"
import { Bar, BarChart, Cell, LabelList, XAxis, YAxis } from "recharts"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Skeleton } from "@/components/ui/skeleton"
import {
  DOMAINS_CARD,
  DomainHeroCard,
  DomainsSwitchSidebar,
  DomainsTopBar,
} from "@/components/cubesight/assets/domains-layout"
import { cn } from "@/lib/utils"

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

const DNS_TYPE_COLORS: Record<string, string> = {
  NS: "var(--chart-1)",
  TXT: "var(--chart-3)",
  MX: "var(--chart-2)",
  A: "var(--chart-5)",
  CNAME: "var(--chart-4)",
}

function str(value: unknown): string {
  return typeof value === "string" ? value : ""
}

function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

const EMPTY_VALUES = new Set(["", "—", "-", "n/a", "na", "unknown", "none", "null"])

function isMeaningfulValue(value: unknown): boolean {
  if (value == null) return false
  if (typeof value === "number") return !Number.isNaN(value)
  if (typeof value === "boolean") return true
  const text = String(value).trim()
  if (!text) return false
  return !EMPTY_VALUES.has(text.toLowerCase())
}

function displayOrNull(value: unknown): string | null {
  if (!isMeaningfulValue(value)) return null
  return String(value).trim()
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

function getDomainStatusDisplay(row: AssetRow): string | null {
  const domainStatus = displayOrNull((row as { domainStatus?: string }).domainStatus)
  if (domainStatus) {
    const first = domainStatus.split(",")[0].trim()
    const normalized = first.toLowerCase()
    if (normalized.includes("active") || normalized.includes("ok")) return "Active"
    if (normalized.includes("expired")) return "Expired"
    if (normalized.includes("pending")) return "Pending"
    return first
  }
  const expiryStatus = displayOrNull((row as { expiryStatus?: string }).expiryStatus)
  if (expiryStatus) return expiryStatus
  return displayOrNull(row.status)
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
        DOMAINS_CARD,
        "flex min-h-0 flex-col",
        compact ? "p-3 sm:p-4 lg:p-5" : "min-h-[200px] p-4 sm:p-5",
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

function IpChip({ ip, isPrimary, onClick }: { ip: string; isPrimary?: boolean; onClick?: () => void }) {
  const Tag = onClick ? "button" : "span"
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={cn(
        "inline-flex items-center rounded-lg px-3 py-1.5 font-mono text-xs transition",
        isPrimary
          ? "border border-primary/50 bg-primary/20 text-foreground shadow-[0_0_12px_color-mix(in_oklch,var(--primary)_25%,transparent)]"
          : "border border-border/70 bg-muted/40 text-foreground/90",
        onClick && "hover:opacity-90",
      )}
    >
      {ip}
    </Tag>
  )
}

function RelatedAssetsCard({
  allIps,
  primaryIp,
  onQuickFilterNavigate,
}: {
  allIps: string[]
  primaryIp?: string | null
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  return (
    <SectionCard
      title="Related Assets"
      icon={Share2}
      headerRight={
        allIps.length > 0 ? (
          <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            {allIps.length} linked
          </span>
        ) : null
      }
    >
      <p className="mb-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        Linked IPs ({allIps.length})
      </p>
      {allIps.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {allIps.map((ip) => (
            <IpChip
              key={ip}
              ip={ip}
              isPrimary={primaryIp != null && ip === primaryIp}
              onClick={() => onQuickFilterNavigate("ips", "ip", ip)}
            />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No linked IPs recorded.</p>
      )}
    </SectionCard>
  )
}

function RegistrationDetailsCard({ row }: { row: AssetRow }) {
  const registrantName = displayOrNull((row as { registrantName?: string }).registrantName)
  const nameservers = arr(row.nameservers).map(String).filter(isMeaningfulValue)

  return (
    <SectionCard title="Registration Details" icon={User}>
      <div className="mb-4">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Registrant</p>
        <p className={cn("mt-1.5 text-sm leading-relaxed", registrantName ? "text-foreground" : "text-muted-foreground")}>
          {registrantName ?? "—"}
        </p>
      </div>
      <div>
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Nameservers</p>
        {nameservers.length > 0 ? (
          <p className="text-xs leading-relaxed text-foreground/90">
            {nameservers.join(", ")}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">—</p>
        )}
      </div>
    </SectionCard>
  )
}

function whoisStatusTextClass(status: string) {
  const normalized = status.toLowerCase()
  if (normalized.includes("active") || normalized.includes("ok")) return "text-chart-3"
  if (normalized.includes("expired") || normalized === "high") return "text-destructive"
  if (normalized.includes("medium") || normalized.includes("pending")) return "text-chart-4"
  return "text-foreground/90"
}

function WhoisSnapshotCard({ row }: { row: AssetRow }) {
  const registrantName = displayOrNull((row as { registrantName?: string }).registrantName)
  const lastSeen = displayOrNull(row.lastSeen)
  const nameservers = arr(row.nameservers).map(String).filter(isMeaningfulValue)
  const statusDisplay = getDomainStatusDisplay(row)

  type WhoisLine =
    | { label: string; value: string }
    | { label: string; value: string[]; multiline: true }
    | { label: string; value: string; statusText: true }

  const lines: WhoisLine[] = [
    { label: "Domain", value: row.name },
    { label: "Registrant", value: registrantName ?? "—" },
    { label: "Updated", value: lastSeen ? formatDate(lastSeen) : "—" },
    ...(nameservers.length > 0
      ? [{ label: "NS", value: nameservers, multiline: true as const }]
      : [{ label: "NS", value: "—" }]),
    ...(statusDisplay
      ? [{ label: "Status", value: statusDisplay, statusText: true as const }]
      : [{ label: "Status", value: "—" }]),
  ]

  return (
    <SectionCard title="WHOIS Snapshot" icon={FileSearch}>
      <div>
        {lines.map((line) => (
          <div
            key={line.label}
            className="flex items-start justify-between gap-4 border-b border-border/70 py-2.5 last:border-0"
          >
            <span className="shrink-0 text-xs font-medium text-primary/90">{line.label}</span>
            {"statusText" in line && line.statusText ? (
              <span className={cn("text-xs font-medium", whoisStatusTextClass(line.value))}>
                {line.value}
              </span>
            ) : "multiline" in line && line.multiline ? (
              <div className="max-w-[65%] space-y-0.5 text-right font-mono text-xs text-foreground/90">
                {line.value.map((ns) => (
                  <p key={ns}>{ns}</p>
                ))}
              </div>
            ) : (
              <span className="max-w-[65%] text-right text-xs text-foreground/90">{line.value}</span>
            )}
          </div>
        ))}
      </div>
    </SectionCard>
  )
}

type DnsTab = "NS" | "MX" | "TXT" | "CNAME" | "A"

const ALL_DNS_TABS: DnsTab[] = ["NS", "MX", "TXT", "A"]

const CHART_DNS_ORDER: DnsTab[] = ["NS", "TXT", "MX", "A"]

function buildDnsData(row: AssetRow) {
  const nameservers = arr(row.nameservers).map(String).filter(isMeaningfulValue)
  const mx = arr(row.dnsMxRecords).map(String).filter(isMeaningfulValue)
  const txt = arr(row.dnsTxtRecords)
    .map((item) => (typeof item === "string" ? item : String((item as { value?: string }).value || item)))
    .filter(isMeaningfulValue)
  const cname = arr(row.dnsCnameRecords).map(String).filter(isMeaningfulValue)
  const ips = arr(row.associatedIps).map((ip) =>
    typeof ip === "string" ? ip : String((ip as { ip_address?: string }).ip_address || ip),
  )
  const primaryIp = str(row.ipAddress)
  const aRecords = [...new Set([...(primaryIp ? [primaryIp] : []), ...ips])]

  return { NS: nameservers, MX: mx, TXT: txt, CNAME: cname, A: aRecords }
}

function DnsRecordsCard({ row }: { row: AssetRow }) {
  const dnsData = useMemo(() => buildDnsData(row), [row])
  const [activeTab, setActiveTab] = useState<DnsTab>("NS")
  const activeRecords = dnsData[activeTab] ?? []

  return (
    <SectionCard title="DNS Records" icon={Globe} compact>
      <div className="mb-2 flex flex-wrap gap-1 sm:mb-3 sm:gap-2">
        {ALL_DNS_TABS.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setActiveTab(type)}
            className={cn(
              "rounded-md px-2 py-1 text-[10px] font-medium transition sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-xs",
              activeTab === type
                ? "border border-primary/60 bg-primary/15 text-foreground"
                : "border border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {type}
          </button>
        ))}
      </div>
      <div className="max-h-36 overflow-x-auto overflow-y-auto sm:max-h-44 lg:max-h-none">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border/70">
              <th className="pb-1.5 pr-2 text-left text-[9px] font-medium uppercase tracking-wide text-muted-foreground sm:pb-2 sm:pr-3 sm:text-[10px]">
                #
              </th>
              <th className="hidden pb-1.5 pr-2 text-left text-[9px] font-medium uppercase tracking-wide text-muted-foreground sm:table-cell sm:pb-2 sm:pr-3 sm:text-[10px]">
                Domain
              </th>
              <th className="pb-1.5 text-left text-[9px] font-medium uppercase tracking-wide text-muted-foreground sm:pb-2 sm:text-[10px]">
                Value
              </th>
            </tr>
          </thead>
          <tbody>
            {activeRecords.length > 0 ? (
              activeRecords.map((value, index) => (
                <tr key={`${activeTab}-${index}`} className="border-b border-border/60 last:border-0">
                  <td className="py-1.5 pr-2 text-[10px] text-muted-foreground sm:py-2.5 sm:pr-3 sm:text-xs">
                    {index + 1}
                  </td>
                  <td className="hidden py-1.5 pr-2 text-[10px] text-foreground sm:table-cell sm:py-2.5 sm:pr-3 sm:text-xs">
                    {row.name}
                  </td>
                  <td className="break-all py-1.5 font-mono text-[10px] text-foreground/90 sm:py-2.5 sm:text-xs">
                    {value}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={3} className="py-6 text-center text-xs text-muted-foreground sm:py-8 sm:text-sm">
                  No {activeTab} records for this domain.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {activeRecords.length > 0 && (
        <button
          type="button"
          className="mt-2 inline-flex items-center gap-1 text-[10px] font-medium text-primary transition hover:underline sm:mt-3 sm:text-xs"
        >
          View all DNS records
          <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
        </button>
      )}
    </SectionCard>
  )
}

function DnsDistributionCard({ row }: { row: AssetRow }) {
  const dnsData = useMemo(() => buildDnsData(row), [row])
  const chartData = useMemo(
    () =>
      CHART_DNS_ORDER.map((type) => ({
        type,
        count: dnsData[type]?.length ?? 0,
        fill: DNS_TYPE_COLORS[type] ?? "var(--chart-1)",
      })),
    [dnsData],
  )

  const totalRecords = chartData.reduce((sum, item) => sum + item.count, 0)
  const typesWithRecords = chartData.filter((item) => item.count > 0).length
  const legendItems = chartData.filter((item) => item.count > 0)
  const yMax = Math.max(4, ...chartData.map((item) => item.count))

  const chartConfig = useMemo(() => {
    const config: ChartConfig = { count: { label: "Records", color: DNS_TYPE_COLORS.NS } }
    chartData.forEach((item) => {
      config[item.type] = { label: item.type, color: item.fill }
    })
    return config
  }, [chartData])

  if (totalRecords === 0) {
    return (
      <SectionCard title="DNS Record Distribution" icon={ChartPie} compact>
        <p className="flex h-28 items-center justify-center text-xs text-muted-foreground sm:h-36 sm:text-sm">
          No DNS records to chart yet.
        </p>
      </SectionCard>
    )
  }

  return (
    <SectionCard
      title="DNS Record Distribution"
      icon={ChartPie}
      compact
      className="h-full"
      subtitle={`${totalRecords} record${totalRecords === 1 ? "" : "s"} across ${typesWithRecords} type${typesWithRecords === 1 ? "" : "s"}`}
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 py-1 sm:flex-row sm:gap-3 lg:gap-4">
        <ChartContainer
          config={chartConfig}
          className="aspect-auto h-32 w-full min-w-0 flex-1 sm:h-full sm:min-h-[9rem] sm:max-h-[14rem] lg:max-h-[16rem]"
        >
          <BarChart data={chartData} margin={{ top: 22, right: 2, left: -20, bottom: 8 }}>
            <XAxis
              dataKey="type"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10 }}
            />
            <YAxis
              allowDecimals={false}
              domain={[0, yMax]}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10 }}
              width={22}
            />
            <ChartTooltip
              cursor={{ fill: "color-mix(in oklch, var(--primary) 8%, transparent)" }}
              content={<ChartTooltipContent formatter={(value) => [`${value ?? 0}`, "Count"]} />}
            />
            <Bar dataKey="count" radius={[3, 3, 0, 0]} maxBarSize={28}>
              {chartData.map((entry) => (
                <Cell key={entry.type} fill={entry.fill} />
              ))}
              <LabelList dataKey="count" position="top" fill="var(--foreground)" fontSize={10} fontWeight={600} />
            </Bar>
          </BarChart>
        </ChartContainer>
        <div className="flex shrink-0 flex-row flex-wrap items-center justify-center gap-1.5 sm:w-[96px] sm:flex-col sm:justify-center lg:w-[108px]">
          {legendItems.map((item) => (
            <div
              key={item.type}
              className="flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-[10px] text-foreground sm:gap-2 sm:px-2.5 sm:py-1.5 sm:text-[11px]"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full sm:h-2 sm:w-2" style={{ backgroundColor: item.fill }} />
              <span className="tabular-nums">
                {item.type}: {item.count}
              </span>
            </div>
          ))}
        </div>
      </div>
    </SectionCard>
  )
}

const COMPARISON_CHIP_COLORS = [
  "bg-chart-1",
  "bg-chart-3",
  "bg-chart-2",
  "bg-chart-5",
  "bg-chart-4",
  "bg-primary",
  "bg-chart-4",
]

type DomainViewMode = "summary" | "comparison"

function getComparisonValue(row: AssetRow, key: string): string {
  switch (key) {
    case "status":
      return getDomainStatusDisplay(row) ?? "—"
    case "risk":
      return displayOrNull(row.risk) ?? "—"
    case "organization":
      return displayOrNull(row.organization) ?? "—"
    case "ip":
      return displayOrNull(row.ipAddress) ?? "—"
    case "dnsProvider": {
      const dnsProvider = displayOrNull(row.dnsProvider)
      const primaryNs = arr(row.nameservers).map(String).find(isMeaningfulValue)
      return dnsProvider ?? primaryNs ?? "—"
    }
    case "tld":
      return displayOrNull(row.tld) ? `.${displayOrNull(row.tld)}` : "—"
    case "registrant":
      return displayOrNull((row as { registrantName?: string }).registrantName) ?? "—"
    case "firstSeen":
      return displayOrNull(row.firstSeen) ? formatDate(String(row.firstSeen)) : "—"
    case "lastSeen":
      return displayOrNull(row.lastSeen) ? formatDate(String(row.lastSeen)) : "—"
    case "nameservers": {
      const ns = arr(row.nameservers).map(String).filter(isMeaningfulValue)
      return ns.length > 0 ? ns.join(", ") : "—"
    }
    case "nsCount":
      return String(arr(row.nameservers).filter(isMeaningfulValue).length)
    case "mxCount":
      return String(arr(row.dnsMxRecords).filter(isMeaningfulValue).length)
    case "txtCount":
      return String(arr(row.dnsTxtRecords).filter(isMeaningfulValue).length)
    case "aCount": {
      const dnsData = buildDnsData(row)
      return String(dnsData.A.length)
    }
    default:
      return "—"
  }
}

const COMPARISON_FIELDS: { key: string; label: string; mono?: boolean }[] = [
  { key: "status", label: "Status" },
  { key: "risk", label: "Risk" },
  { key: "organization", label: "Organization" },
  { key: "ip", label: "IP Address", mono: true },
  { key: "dnsProvider", label: "DNS Provider", mono: true },
  { key: "tld", label: "TLD" },
  { key: "registrant", label: "Registrant" },
  { key: "firstSeen", label: "First Seen" },
  { key: "lastSeen", label: "Last Seen" },
  { key: "nameservers", label: "Nameservers", mono: true },
  { key: "nsCount", label: "NS Records" },
  { key: "mxCount", label: "MX Records" },
  { key: "txtCount", label: "TXT Records" },
  { key: "aCount", label: "A Records" },
]

function DomainsComparisonPanel({ rows }: { rows: AssetRow[] }) {
  if (rows.length < 2) {
    return (
      <div className={cn(DOMAINS_CARD, "py-12 text-center")}>
        <p className="text-sm font-medium text-foreground">Add at least two domains to compare</p>
        <p className="mt-1 text-xs text-muted-foreground">Use &ldquo;Add more&rdquo; in the toolbar above.</p>
      </div>
    )
  }

  return (
    <div className={cn(DOMAINS_CARD, "overflow-hidden")}>
      <div className="border-b border-border/70 px-4 py-3 sm:px-5">
        <h3 className="text-sm font-semibold text-foreground">Domain Comparison</h3>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Side-by-side view of {rows.length} domain{rows.length === 1 ? "" : "s"}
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
                        COMPARISON_CHIP_COLORS[index % COMPARISON_CHIP_COLORS.length],
                      )}
                    />
                    <span className="truncate">{row.name}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARISON_FIELDS.map((field) => {
              const values = rows.map((row) => getComparisonValue(row, field.key))
              const allSame = values.every((v) => v === values[0])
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

function DomainDetailContent({
  row,
  canEdit,
  canDelete,
  canRequestRemoval,
  onDeleteClick,
  onRequestRemovalClick,
  onQuickFilterNavigate,
  onViewComparison,
  router,
}: {
  row: AssetRow
  canEdit: boolean
  canDelete: boolean
  canRequestRemoval: boolean
  onDeleteClick: (assetId: string, assetName: string) => void
  onRequestRemovalClick: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
  onViewComparison?: () => void
  router: ReturnType<typeof useRouter>
}) {
  const ipAddress = displayOrNull(row.ipAddress)
  const associatedIps = arr(row.associatedIps)
    .map((ip) => (typeof ip === "string" ? ip : String((ip as { ip_address?: string }).ip_address || ip)))
    .filter(isMeaningfulValue)
  const allIps = [...new Set([...(ipAddress ? [ipAddress] : []), ...associatedIps])]

  const rowOrganizationId =
    (row as { organizationId?: number }).organizationId ??
    ((row as { orgId?: number }).orgId != null ? Number((row as { orgId?: number }).orgId) : undefined)

  return (
    <div className="space-y-4">
      <DomainHeroCard
        row={row}
        canEdit={canEdit}
        canDelete={canDelete}
        canRequestRemoval={canRequestRemoval}
        onDeleteClick={onDeleteClick}
        onRequestRemovalClick={onRequestRemovalClick}
        onViewComparison={onViewComparison}
        router={router}
        rowOrganizationId={rowOrganizationId}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <RelatedAssetsCard allIps={allIps} primaryIp={ipAddress} onQuickFilterNavigate={onQuickFilterNavigate} />
        <RegistrationDetailsCard row={row} />
        <WhoisSnapshotCard row={row} />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-4">
        <DnsRecordsCard row={row} />
        <DnsDistributionCard row={row} />
      </div>
    </div>
  )
}

type DomainsViewProps = {
  rows: AssetRow[]
  allRows?: AssetRow[]
  canEdit: boolean
  canDelete: boolean
  canRequestRemoval: boolean
  onDeleteClick: (assetId: string, assetName: string) => void
  onRequestRemovalClick: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
  router: ReturnType<typeof useRouter>
}

type DomainsViewContextValue = {
  viewRows: AssetRow[]
  availablePool: AssetRow[]
  focusedRow: AssetRow | null
  effectiveFocusedId: string | null
  setFocusedDomainId: (id: string) => void
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  viewMode: DomainViewMode
  setViewMode: (mode: DomainViewMode) => void
  handleRemoveFromView: (id: string) => void
  handleAddToView: (id: string) => void
  handleClearAll: () => void
  props: DomainsViewProps
}

const DomainsViewContext = createContext<DomainsViewContextValue | null>(null)

function useDomainsViewContext() {
  const ctx = useContext(DomainsViewContext)
  if (!ctx) throw new Error("Domains view components must be used within DomainsView")
  return ctx
}

function useDomainsViewModel(props: DomainsViewProps): DomainsViewContextValue | null {
  const { rows, allRows } = props

  const [workspaceIds, setWorkspaceIds] = useState<string[]>([])
  const [focusedDomainId, setFocusedDomainId] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [viewMode, setViewMode] = useState<DomainViewMode>("summary")

  const availablePool = allRows ?? rows

  useEffect(() => {
    const availableIdSet = new Set(rows.map((r) => r.id))
    setWorkspaceIds((prev) => {
      const kept = prev.filter((id) => availableIdSet.has(id))
      if (kept.length > 0) return kept
      return rows.slice(0, 5).map((r) => r.id)
    })
  }, [rows])

  const viewRows = useMemo(
    () =>
      workspaceIds
        .map((id) => availablePool.find((r) => r.id === id) ?? rows.find((r) => r.id === id))
        .filter(Boolean) as AssetRow[],
    [workspaceIds, availablePool, rows],
  )

  const effectiveFocusedId = useMemo(() => {
    if (viewRows.length === 0) return null
    if (focusedDomainId && viewRows.some((r) => r.id === focusedDomainId)) return focusedDomainId
    return viewRows[0].id
  }, [viewRows, focusedDomainId])

  const focusedRow = effectiveFocusedId
    ? (viewRows.find((r) => r.id === effectiveFocusedId) ?? null)
    : null

  const handleRemoveFromView = (id: string) => {
    setWorkspaceIds((prev) => {
      const next = prev.filter((x) => x !== id)
      if (next.length < 2) setViewMode("summary")
      return next
    })
    if (focusedDomainId === id) setFocusedDomainId(null)
  }

  const handleAddToView = (id: string) => {
    setWorkspaceIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
  }

  const handleClearAll = () => {
    setWorkspaceIds([])
    setFocusedDomainId(null)
    setViewMode("summary")
  }

  if (rows.length === 0) return null

  return {
    viewRows,
    availablePool,
    focusedRow,
    effectiveFocusedId,
    setFocusedDomainId,
    sidebarOpen,
    setSidebarOpen,
    viewMode,
    setViewMode,
    handleRemoveFromView,
    handleAddToView,
    handleClearAll,
    props,
  }
}

export function DomainsMainPanel({ className }: { className?: string }) {
  const {
    viewRows,
    availablePool,
    focusedRow,
    handleRemoveFromView,
    handleAddToView,
    handleClearAll,
    viewMode,
    setViewMode,
    sidebarOpen,
    setSidebarOpen,
    props,
  } = useDomainsViewContext()

  const {
    canEdit,
    canDelete,
    canRequestRemoval,
    onDeleteClick,
    onRequestRemovalClick,
    onQuickFilterNavigate,
    router,
  } = props

  const openComparison = () => setViewMode("comparison")

  return (
    <div className={cn("min-w-0 space-y-4", className)}>
      <DomainsTopBar
        selectedRows={viewRows}
        availableRows={availablePool}
        onRemove={handleRemoveFromView}
        onAdd={handleAddToView}
        onClearAll={handleClearAll}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        sidebarOpen={sidebarOpen}
        onOpenSidebar={() => setSidebarOpen(true)}
      />

      {viewRows.length === 0 ? (
        <div className={cn(DOMAINS_CARD, "py-16 text-center")}>
          <p className="text-sm font-medium text-foreground">No domains in workspace</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Use &ldquo;Add more&rdquo; above to add domains to this view.
          </p>
        </div>
      ) : viewMode === "comparison" ? (
        <DomainsComparisonPanel rows={viewRows} />
      ) : focusedRow ? (
        <DomainDetailContent
          row={focusedRow}
          canEdit={canEdit}
          canDelete={canDelete}
          canRequestRemoval={canRequestRemoval}
          onDeleteClick={onDeleteClick}
          onRequestRemovalClick={onRequestRemovalClick}
          onQuickFilterNavigate={onQuickFilterNavigate}
          onViewComparison={viewRows.length > 1 ? openComparison : undefined}
          router={router}
        />
      ) : null}
    </div>
  )
}

export function DomainsSwitchPanel({ className }: { className?: string }) {
  const {
    viewRows,
    effectiveFocusedId,
    setFocusedDomainId,
    sidebarOpen,
    setSidebarOpen,
    setViewMode,
  } = useDomainsViewContext()

  if (!sidebarOpen || viewRows.length === 0) return null

  return (
    <aside
      className={cn(
        "w-full shrink-0 md:w-[280px] md:min-w-[280px] md:max-w-[280px] md:sticky md:top-4 md:self-start",
        className,
      )}
    >
      <DomainsSwitchSidebar
        rows={viewRows}
        focusedId={effectiveFocusedId}
        onFocus={(id) => {
          setFocusedDomainId(id)
          setViewMode("summary")
        }}
        onClose={() => setSidebarOpen(false)}
        onCompareAll={() => setViewMode("comparison")}
      />
    </aside>
  )
}

export function DomainsViewProvider({
  children,
  ...props
}: DomainsViewProps & { children: React.ReactNode }) {
  const vm = useDomainsViewModel(props)

  if (!vm) {
    return (
      <div className="rounded-2xl border border-border/70 bg-card/50 py-16 text-center text-sm text-muted-foreground">
        No domain data available on this page.
      </div>
    )
  }

  return <DomainsViewContext.Provider value={vm}>{children}</DomainsViewContext.Provider>
}

export function DomainsView(props: DomainsViewProps) {
  return (
    <DomainsViewProvider {...props}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_280px] md:items-start">
        <DomainsMainPanel />
        <DomainsSwitchPanel />
      </div>
    </DomainsViewProvider>
  )
}

function DomainHeroCardSkeleton() {
  return (
    <div className={cn(DOMAINS_CARD, "p-5 sm:p-6")}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <Skeleton className="h-14 w-14 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <Skeleton className="h-8 w-64 max-w-full" />
            <Skeleton className="h-4 w-40" />
          </div>
        </div>
        <Skeleton className="h-9 w-28 shrink-0 rounded-md" />
      </div>
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-20 rounded-xl" />
        ))}
      </div>
    </div>
  )
}

export function DomainsViewSkeleton({ sidebarRows = 5 }: { sidebarRows?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_280px] md:items-start">
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-7 w-36 rounded-lg" />
            <Skeleton className="h-7 w-24 rounded-lg" />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Skeleton className="h-8 w-24 rounded-md" />
            <Skeleton className="h-8 w-8 rounded-md" />
          </div>
        </div>

        <DomainHeroCardSkeleton />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-48 rounded-xl" />
          ))}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-4">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      </div>

      <aside className="w-full shrink-0 md:w-[280px] md:min-w-[280px] md:max-w-[280px] md:sticky md:top-4 md:self-start">
        <div className={cn(DOMAINS_CARD, "flex min-h-[480px] flex-col overflow-hidden")}>
          <div className="flex shrink-0 items-center justify-between px-4 py-4">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-4 w-4 rounded" />
          </div>
          <div className="px-4 pb-3">
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
          <div className="min-h-[200px] flex-1 px-3">
            {Array.from({ length: sidebarRows }).map((_, index) => (
              <div
                key={index}
                className={cn("flex items-center gap-2.5 px-1 py-3", index < sidebarRows - 1 && "border-b border-border/70")}
              >
                <Skeleton className="h-2.5 w-2.5 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-[80%]" />
                  <Skeleton className="h-3 w-[55%]" />
                </div>
                <Skeleton className="h-5 w-14 shrink-0 rounded-full" />
              </div>
            ))}
          </div>
          <div className="shrink-0 p-4 pt-2">
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>
        </div>
      </aside>
    </div>
  )
}
