"use client"

import React, { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import {
  AlertTriangle,
  CheckCircle2,
  Edit,
  MoreHorizontal,
  Trash2,
} from "lucide-react"
import { Bar, BarChart, Cell, XAxis, YAxis } from "recharts"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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

const DOMAIN_PANEL_CLASS = "rounded-2xl border border-border/70 bg-card/70 shadow-sm"

const THEME_CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
] as const

function themeChartColor(index: number): string {
  return THEME_CHART_COLORS[index % THEME_CHART_COLORS.length]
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

function DomainSectionCard({
  title,
  children,
  className,
  headerRight,
  delay = 0,
}: {
  title: string
  children: React.ReactNode
  className?: string
  headerRight?: React.ReactNode
  delay?: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
      className={cn(DOMAIN_PANEL_CLASS, "relative overflow-hidden p-4 sm:p-5", className)}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_100%_0%,color-mix(in_oklch,var(--primary)_11%,transparent),transparent_52%)]"
      />
      <div className="relative">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {headerRight}
        </div>
        {children}
      </div>
    </motion.div>
  )
}

function statusBadgeClass(status: string) {
  const normalized = status.toLowerCase()
  if (normalized.includes("active") || normalized.includes("ok") || normalized === "valid") {
    return "border-chart-3/40 bg-chart-3/10 text-chart-3"
  }
  if (normalized.includes("expired") || normalized.includes("expire") || normalized === "high") {
    return "border-destructive/40 bg-destructive/10 text-destructive"
  }
  if (normalized.includes("monitor") || normalized.includes("medium") || normalized.includes("pending")) {
    return "border-chart-4/40 bg-chart-4/10 text-chart-4"
  }
  return "border-border/70 bg-muted/30 text-muted-foreground"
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

type OverviewFact = { label: string; value: string; mono?: boolean }

function FactGrid({ facts }: { facts: OverviewFact[] }) {
  if (facts.length === 0) return null
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {facts.map((fact) => (
        <div key={fact.label} className="rounded-xl border border-border/60 bg-card/50 px-3 py-2.5">
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{fact.label}</p>
          <p className={cn("mt-1 text-sm font-medium text-foreground", fact.mono && "break-all font-mono text-xs")}>{fact.value}</p>
        </div>
      ))}
    </div>
  )
}

function RelatedEntitiesPanel({
  subdomains,
  allIps,
  certificates,
  relatedCount,
  onQuickFilterNavigate,
}: {
  subdomains: string[]
  allIps: string[]
  certificates: string[]
  relatedCount: number
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const sectionAccents: Record<string, string> = {
    subdomains: "border-chart-1/25 bg-chart-1/10",
    ips: "border-chart-2/25 bg-chart-2/10",
    certs: "border-chart-3/25 bg-chart-3/10",
  }

  const sections = [
    { key: "subdomains", label: "Subdomains", count: subdomains.length },
    { key: "ips", label: "IP addresses", count: allIps.length },
    { key: "certs", label: "Certificates", count: certificates.length },
  ].filter((section) => section.count > 0)

  if (relatedCount === 0) return null

  return (
    <DomainSectionCard
      title="Related assets"
      delay={0.15}
      headerRight={
        <span className="text-xs font-medium text-muted-foreground">
          {relatedCount} linked
        </span>
      }
    >
      {sections.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {sections.map((section) => (
            <div
              key={section.key}
              className={cn(
                "flex min-w-28 items-baseline gap-2 rounded-xl border px-3 py-2",
                sectionAccents[section.key] ?? "border-border/60 bg-card/50",
              )}
            >
              <span className="text-lg font-semibold tabular-nums text-foreground">{section.count}</span>
              <span className="text-xs text-muted-foreground">{section.label}</span>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-4">
        {subdomains.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Subdomains {subdomains.length > 1 ? `(${subdomains.length})` : ""}
            </p>
            <RecordList
              items={subdomains}
              onItemClick={(hostname) => onQuickFilterNavigate("hosts", "hostname", hostname)}
            />
          </div>
        )}
        {allIps.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Linked IPs {allIps.length > 1 ? `(${allIps.length})` : ""}
            </p>
            <RecordList items={allIps} onItemClick={(ip) => onQuickFilterNavigate("portsServices", "ip", ip)} />
          </div>
        )}
        {certificates.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Certificates {certificates.length > 1 ? `(${certificates.length})` : ""}
            </p>
            <RecordList items={certificates} />
          </div>
        )}
      </div>
    </DomainSectionCard>
  )
}

function normalizeTxtRecords(row: AssetRow): string[] {
  return arr(row.dnsTxtRecords).map((item) =>
    typeof item === "string" ? item : String((item as { value?: string }).value || item),
  )
}

type DnsTab = "NS" | "MX" | "TXT" | "CNAME" | "A" | "SPF" | "DMARC"

function buildDnsData(row: AssetRow) {
  const nameservers = arr(row.nameservers).map(String)
  const mx = arr(row.dnsMxRecords).map(String)
  const txt = normalizeTxtRecords(row)
  const cname = arr(row.dnsCnameRecords).map(String)
  const ips = arr(row.associatedIps).map((ip) =>
    typeof ip === "string" ? ip : String((ip as { ip_address?: string }).ip_address || ip),
  )
  const primaryIp = str(row.ipAddress)
  const aRecords = [...new Set([...(primaryIp ? [primaryIp] : []), ...ips])]

  return {
    NS: nameservers,
    MX: mx,
    TXT: txt,
    CNAME: cname,
    A: aRecords,
    SPF: txt.filter((r) => r.toLowerCase().includes("v=spf1")),
    DMARC: txt.filter((r) => r.toLowerCase().includes("v=dmarc1")),
  }
}

function dnsHasRecords(row: AssetRow): boolean {
  const data = buildDnsData(row)
  return Object.values(data).some((values) => values.length > 0)
}

function DnsRecordDistribution({ row }: { row: AssetRow }) {
  const dnsData = useMemo(() => buildDnsData(row), [row])
  const chartData = useMemo(
    () =>
      (Object.entries(dnsData) as [DnsTab, string[]][])
        .map(([type, values], index) => ({
          type,
          count: values.length,
          fill: themeChartColor(index),
        }))
        .filter((item) => item.count > 0)
        .sort((a, b) => b.count - a.count),
    [dnsData],
  )

  const chartConfig = useMemo(() => {
    const config: ChartConfig = {
      count: { label: "Records", color: "var(--chart-1)" },
    }
    chartData.forEach((item) => {
      config[item.type] = { label: item.type, color: item.fill }
    })
    return config
  }, [chartData])

  const totalRecords = chartData.reduce((sum, item) => sum + item.count, 0)

  if (chartData.length === 0) return null

  return (
    <DomainSectionCard title="DNS record distribution" delay={0.5}>
      <p className="mb-3 text-xs text-muted-foreground">
        {totalRecords} record{totalRecords === 1 ? "" : "s"} across {chartData.length} type{chartData.length === 1 ? "" : "s"}
      </p>
      <ChartContainer config={chartConfig} className="h-56 w-full">
        <BarChart data={chartData} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
          <XAxis dataKey="type" tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
          <ChartTooltip
            cursor={{ fill: "color-mix(in oklch, var(--muted) 35%, transparent)" }}
            content={<ChartTooltipContent formatter={(value) => [`${value ?? 0} record${value === 1 ? "" : "s"}`, "Count"]} />}
          />
          <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={40}>
            {chartData.map((entry) => (
              <Cell key={entry.type} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
      <div className="mt-4 flex flex-wrap gap-2">
        {chartData.map((item) => (
          <Badge key={item.type} variant="outline" className="gap-1.5 text-xs font-normal">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.fill }} />
            {item.type}: {item.count}
          </Badge>
        ))}
      </div>
    </DomainSectionCard>
  )
}

function RecordList({
  items,
  emptyLabel = "—",
  onItemClick,
}: {
  items: string[]
  emptyLabel?: string
  onItemClick?: (item: string) => void
}) {
  if (items.length === 0) return <span className="text-sm text-muted-foreground">{emptyLabel}</span>
  return (
    <div className="space-y-1.5">
      {items.map((item, idx) =>
        onItemClick ? (
          <button
            key={`${item}-${idx}`}
            type="button"
            onClick={() => onItemClick(item)}
            className="block w-full rounded-lg border border-border/60 bg-card/50 px-3 py-1.5 text-left font-mono text-xs text-primary transition hover:border-primary/30 hover:bg-muted/30 hover:underline"
          >
            {item}
          </button>
        ) : (
          <div key={`${item}-${idx}`} className="rounded-lg border border-border/60 bg-card/50 px-3 py-1.5 font-mono text-xs text-foreground">
            {item}
          </div>
        ),
      )}
    </div>
  )
}

function DomainDnsRecords({ row }: { row: AssetRow }) {
  const dnsData = useMemo(() => buildDnsData(row), [row])
  const availableTabs = useMemo(
    () => (Object.keys(dnsData) as DnsTab[]).filter((key) => dnsData[key].length > 0),
    [dnsData],
  )
  const [activeTab, setActiveTab] = useState<DnsTab>("NS")
  const effectiveTab = availableTabs.includes(activeTab) ? activeTab : (availableTabs[0] ?? "NS")

  if (availableTabs.length === 0) return null

  return (
    <DomainSectionCard title="DNS Records" delay={0.45}>
      <div className="mb-4 flex flex-wrap gap-2">
        {availableTabs.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setActiveTab(type)}
              className={cn(
                "rounded-lg px-4 py-2 text-xs font-medium transition",
                effectiveTab === type
                  ? "border border-primary/60 bg-primary/10 text-primary ring-2 ring-primary/30"
                  : "border border-border/60 bg-card/50 text-muted-foreground hover:border-border hover:bg-muted/30",
              )}
            >
              {type}
            </button>
          ))}
      </div>
      <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border/70">
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">#</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Domain</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Value</th>
              </tr>
            </thead>
            <tbody>
              {dnsData[effectiveTab].map((value, index) => (
                <tr key={`${effectiveTab}-${index}`} className="border-b border-border/40 hover:bg-muted/15">
                  <td className="px-3 py-2 text-xs">{index + 1}</td>
                  <td className="px-3 py-2 text-xs">{row.name}</td>
                  <td className="break-all px-3 py-2 font-mono text-xs">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
    </DomainSectionCard>
  )
}

function DomainDetailPanel({
  row,
  canEdit,
  canDelete,
  canRequestRemoval,
  canSelect,
  isSelected,
  onToggleSelection,
  onDeleteClick,
  onRequestRemovalClick,
  onQuickFilterNavigate,
  router,
  getTagColor,
}: {
  row: AssetRow
  canEdit: boolean
  canDelete: boolean
  canRequestRemoval: boolean
  canSelect: boolean
  isSelected: boolean
  onToggleSelection: (assetId: string) => void
  onDeleteClick: (assetId: string, assetName: string) => void
  onRequestRemovalClick: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
  router: ReturnType<typeof useRouter>
  getTagColor?: (tag: string) => string | undefined
}) {
  const organization = displayOrNull(row.organization)
  const ipAddress = displayOrNull(row.ipAddress)
  const registrar = displayOrNull(row.registrar)
  const dnsProvider = displayOrNull(row.dnsProvider)
  const tld = displayOrNull(row.tld)
  const creationDate = displayOrNull(row.creationDate)
  const expirationDate = displayOrNull(row.expirationDate)
  const firstSeen = displayOrNull(row.firstSeen)
  const lastSeen = displayOrNull(row.lastSeen)
  const lastScanAt = displayOrNull((row as { lastScanAt?: string }).lastScanAt)
  const scanStatus = displayOrNull((row as { scanStatus?: string }).scanStatus)
  const domainStatus = displayOrNull((row as { domainStatus?: string }).domainStatus)
  const expiryStatus = displayOrNull((row as { expiryStatus?: string }).expiryStatus)
  const securityReputation = displayOrNull((row as { securityReputation?: string }).securityReputation)
  const registrantName = displayOrNull((row as { registrantName?: string }).registrantName)
  const registrantEmail = displayOrNull((row as { registrantEmail?: string }).registrantEmail)
  const registrantOrg = displayOrNull((row as { registrantOrg?: string }).registrantOrg)

  const subdomains = arr(row.subdomains)
    .map((s) =>
      typeof s === "string" ? s : String((s as { hostname?: string; domain_name?: string }).hostname || (s as { domain_name?: string }).domain_name || s),
    )
    .filter(isMeaningfulValue)
  const associatedIps = arr(row.associatedIps)
    .map((ip) => (typeof ip === "string" ? ip : String((ip as { ip_address?: string }).ip_address || ip)))
    .filter(isMeaningfulValue)
  const allIps = [...new Set([...(ipAddress ? [ipAddress] : []), ...associatedIps])]
  const certificates = arr((row as { certificates?: unknown[] }).certificates)
    .map((c) =>
      typeof c === "string" ? c : String((c as { subject_cn?: string; common_name?: string }).subject_cn || (c as { common_name?: string }).common_name || c),
    )
    .filter(isMeaningfulValue)

  const txtRecords = normalizeTxtRecords(row)
  const spf = txtRecords.find((t) => t.toLowerCase().includes("v=spf1")) ?? null
  const dmarc = txtRecords.find((t) => t.toLowerCase().includes("v=dmarc1")) ?? null
  const relatedCount = subdomains.length + allIps.length + certificates.length

  const rawTags = arr((row as { tags?: unknown[] }).tags).length > 0 ? arr((row as { tags?: unknown[] }).tags) : arr(row.detail?.tags)
  const tags = rawTags.map(String).filter(isMeaningfulValue)
  const riskIndicators = arr(row.detail?.riskIndicators).map(String).filter(isMeaningfulValue)
  const statusDisplay = getDomainStatusDisplay(row)

  const nameservers = arr(row.nameservers)
    .map((ns) => (typeof ns === "string" ? ns : String((ns as { name?: string }).name || ns)))
    .filter(isMeaningfulValue)
  const primaryNs = nameservers[0] ?? null

  const rowOrganizationId =
    (row as { organizationId?: number }).organizationId ??
    ((row as { orgId?: number }).orgId != null ? Number((row as { orgId?: number }).orgId) : undefined)

  const overviewFacts: OverviewFact[] = [
    organization ? { label: "Organization", value: organization } : null,
    registrar ? { label: "Registrar", value: registrar } : null,
    allIps.length > 0 ? { label: "IP address", value: allIps.join(", "), mono: true } : null,
    dnsProvider || primaryNs ? { label: "DNS provider", value: (dnsProvider || primaryNs)!, mono: true } : null,
    domainStatus ? { label: "Domain status", value: domainStatus } : null,
    expiryStatus ? { label: "Expiry status", value: expiryStatus } : null,
    creationDate ? { label: "Created", value: formatDate(creationDate) } : null,
    expirationDate ? { label: "Expires", value: formatDate(expirationDate) } : null,
    firstSeen ? { label: "First seen", value: formatDate(firstSeen) } : null,
    lastSeen ? { label: "Last seen", value: formatDate(lastSeen) } : null,
    lastScanAt ? { label: "Last scan", value: formatDate(lastScanAt) } : null,
    scanStatus ? { label: "Scan status", value: scanStatus } : null,
    securityReputation ? { label: "Security reputation", value: securityReputation } : null,
    tld ? { label: "TLD", value: `.${tld}` } : null,
  ].filter(Boolean) as OverviewFact[]

  const registrationFacts: OverviewFact[] = [
    registrantName ? { label: "Registrant", value: registrantName } : null,
    registrantOrg ? { label: "Registrant org", value: registrantOrg } : null,
    registrantEmail ? { label: "Registrant email", value: registrantEmail } : null,
    primaryNs ? { label: "Nameserver", value: nameservers.join(", "), mono: true } : null,
  ].filter(Boolean) as OverviewFact[]

  const whoisLines = [
    row.name ? `Domain: ${row.name}` : null,
    registrar ? `Registrar: ${registrar}` : null,
    registrantName ? `Registrant: ${registrantName}` : null,
    registrantOrg ? `Organization: ${registrantOrg}` : null,
    registrantEmail ? `Email: ${registrantEmail}` : null,
    creationDate ? `Created: ${formatDate(creationDate)}` : null,
    expirationDate ? `Expires: ${formatDate(expirationDate)}` : null,
    lastSeen ? `Updated: ${formatDate(lastSeen)}` : null,
    nameservers.length > 0 ? `NS: ${nameservers.join(", ")}` : null,
    domainStatus || statusDisplay ? `Status: ${domainStatus || statusDisplay}` : null,
  ].filter(Boolean) as string[]

  const hasDns = dnsHasRecords(row)
  const subtitleParts = [tld ? `.${tld}` : null, lastSeen ? `Last seen ${formatDate(lastSeen)}` : null].filter(Boolean)

  return (
    <div className="space-y-5">
      <div className={cn(DOMAIN_PANEL_CLASS, "p-4 sm:p-5")}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {isMeaningfulValue(row.risk) && (
              <Badge variant={row.risk === "High" ? "destructive" : row.risk === "Medium" ? "default" : "secondary"}>
                {row.risk}
              </Badge>
            )}
            {statusDisplay && (
              <Badge variant="outline" className={statusBadgeClass(statusDisplay)}>
                {statusDisplay}
              </Badge>
            )}
            {expiryStatus && expiryStatus !== statusDisplay && (
              <Badge variant="outline" className={statusBadgeClass(expiryStatus)}>
                {expiryStatus}
              </Badge>
            )}
            {organization && <span className="truncate text-xs text-muted-foreground">{organization}</span>}
          </div>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">{row.name}</h2>
          {subtitleParts.length > 0 && (
            <p className="mt-1 text-sm text-muted-foreground">{subtitleParts.join(" · ")}</p>
          )}
          {tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <Badge
                  key={tag}
                  variant="outline"
                  className="text-xs"
                  style={getTagColor?.(tag) ? { borderColor: getTagColor(tag), color: getTagColor(tag) } : undefined}
                >
                  {tag}
                </Badge>
              ))}
            </div>
          )}
          </div>
          <div className="flex items-center gap-2">
          {canSelect && (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <Checkbox checked={isSelected} onCheckedChange={() => onToggleSelection(row.id)} />
              Select
            </label>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canEdit && (
                <DropdownMenuItem onClick={() => router.push(`/cubesight/assets/${row.id}/edit?type=domains`)}>
                  <Edit className="mr-2 h-4 w-4" />
                  Edit
                </DropdownMenuItem>
              )}
              {canRequestRemoval && (
                <DropdownMenuItem onClick={() => onRequestRemovalClick(row.id, row.name, rowOrganizationId)}>
                  Request removal
                </DropdownMenuItem>
              )}
              {canDelete && (
                <DropdownMenuItem onClick={() => onDeleteClick(row.id, row.name)} className="text-destructive focus:text-destructive">
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
        </div>
      </div>

      {riskIndicators.length > 0 && (
        <DomainSectionCard title="Risk indicators" delay={0.05}>
          <div className="flex flex-wrap gap-2">
            {riskIndicators.map((indicator) => (
              <Badge key={indicator} variant="outline" className="border-chart-4/40 bg-chart-4/10 text-chart-4">
                <AlertTriangle className="mr-1 h-3 w-3" />
                {indicator}
              </Badge>
            ))}
          </div>
        </DomainSectionCard>
      )}

      {overviewFacts.length > 0 && (
        <DomainSectionCard title="What we know about this domain" delay={0.08}>
          <FactGrid facts={overviewFacts} />
        </DomainSectionCard>
      )}

      {overviewFacts.length === 0 && !hasDns && relatedCount === 0 && (
        <DomainSectionCard title="Domain inventory" delay={0.08}>
          <p className="text-sm text-muted-foreground">
            Only the domain name is recorded so far. Run a scan or enrich this asset to populate DNS, registrar, and connection data.
          </p>
        </DomainSectionCard>
      )}

      <RelatedEntitiesPanel
        subdomains={subdomains}
        allIps={allIps}
        certificates={certificates}
        relatedCount={relatedCount}
        onQuickFilterNavigate={onQuickFilterNavigate}
      />

      {(spf || dmarc) && (
        <DomainSectionCard title="Email authentication" delay={0.2}>
          <div className="grid gap-4 sm:grid-cols-2">
            {spf && (
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <span className="text-sm font-medium text-primary">SPF</span>
                  <CheckCircle2 className="h-4 w-4 text-chart-3" />
                </div>
                <p className="break-all text-xs text-foreground">{spf}</p>
              </div>
            )}
            {dmarc && (
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <span className="text-sm font-medium text-primary">DMARC</span>
                  <CheckCircle2 className="h-4 w-4 text-chart-3" />
                </div>
                <p className="break-all text-xs text-foreground">{dmarc}</p>
              </div>
            )}
          </div>
        </DomainSectionCard>
      )}

      {registrationFacts.length > 0 && (
        <DomainSectionCard title="Registration details" delay={0.25}>
          <FactGrid facts={registrationFacts} />
        </DomainSectionCard>
      )}

      {whoisLines.length > 1 && (
        <DomainSectionCard title="WHOIS snapshot" delay={0.3}>
          <pre className="overflow-x-auto whitespace-pre-wrap wrap-break-word rounded-xl border border-border/60 bg-card/50 p-4 font-mono text-xs leading-relaxed text-foreground">
            {whoisLines.join("\n")}
          </pre>
        </DomainSectionCard>
      )}

      <DomainDnsRecords row={row} />
      <DnsRecordDistribution row={row} />
    </div>
  )
}

export function DomainsEsmView({
  rows,
  canEdit,
  canDelete,
  canRequestRemoval,
  canSelect,
  selectedAssetIds,
  onToggleSelection,
  onDeleteClick,
  onRequestRemovalClick,
  onQuickFilterNavigate,
  router,
  getTagColor,
}: {
  rows: AssetRow[]
  canEdit: boolean
  canDelete: boolean
  canRequestRemoval: boolean
  canSelect: boolean
  selectedAssetIds: string[]
  onToggleSelection: (assetId: string) => void
  onDeleteClick: (assetId: string, assetName: string) => void
  onRequestRemovalClick: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
  router: ReturnType<typeof useRouter>
  getTagColor?: (tag: string) => string | undefined
}) {
  const [userSelectedDomainId, setUserSelectedDomainId] = useState<string | null>(null)
  const selectedDomainId = useMemo(() => {
    if (rows.length === 0) return null
    if (userSelectedDomainId && rows.some((row) => row.id === userSelectedDomainId)) return userSelectedDomainId
    return rows[0].id
  }, [rows, userSelectedDomainId])

  const selectedRow = rows.find((row) => row.id === selectedDomainId) ?? rows[0]
  if (rows.length === 0) return null

  return (
    <div className="space-y-5">
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn(DOMAIN_PANEL_CLASS, "p-4")}
      >
        <h3 className="mb-3 text-sm font-semibold text-foreground">Domains</h3>
        <div className="flex flex-wrap gap-2">
          {rows.map((row) => {
            const isSelected = selectedDomainId === row.id
            return (
              <button
                key={row.id}
                type="button"
                onClick={() => setUserSelectedDomainId(row.id)}
                className={cn(
                  "rounded-xl border px-3 py-2 text-sm font-medium transition",
                  isSelected
                    ? "border-primary/60 bg-primary/10 text-foreground ring-2 ring-primary/40"
                    : "border-border/60 bg-card/50 text-muted-foreground hover:border-border hover:bg-muted/30",
                )}
              >
                {row.name}
              </button>
            )
          })}
        </div>
      </motion.div>

      {selectedRow && (
        <DomainDetailPanel
          row={selectedRow}
          canEdit={canEdit}
          canDelete={canDelete}
          canRequestRemoval={canRequestRemoval}
          canSelect={canSelect}
          isSelected={selectedAssetIds.includes(selectedRow.id)}
          onToggleSelection={onToggleSelection}
          onDeleteClick={onDeleteClick}
          onRequestRemovalClick={onRequestRemovalClick}
          onQuickFilterNavigate={onQuickFilterNavigate}
          router={router}
          getTagColor={getTagColor}
        />
      )}
    </div>
  )
}
