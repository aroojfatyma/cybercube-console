"use client"

import React, { createContext, useContext, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, ChartPie, FileSearch, Globe, Share2, User } from "lucide-react"
import { Bar, BarChart, Cell, LabelList, XAxis, YAxis } from "recharts"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import {
  DOMAINS_CARD,
  DomainHeroCard,
  DomainsSwitchSidebar,
  DomainsTopBar,
} from "@/components/cubesight/attack-surface/domains-assets-layout"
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
  NS: "#7C3AED",
  TXT: "#00c853",
  MX: "#00bcd4",
  A: "#e91e63",
  CNAME: "#2979ff",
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
}: {
  title: string
  subtitle?: string
  icon?: React.ComponentType<{ className?: string }>
  children: React.ReactNode
  className?: string
  headerRight?: React.ReactNode
}) {
  return (
    <div className={cn(DOMAINS_CARD, "flex min-h-[200px] flex-col p-4 sm:p-5", className)}>
      <div className="mb-4 flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          {Icon && (
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#7C3AED]/15">
              <Icon className="h-3.5 w-3.5 text-[#7C3AED]" />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-white">{title}</h3>
            {subtitle && <p className="mt-0.5 text-[11px] text-[#8b8fa3]">{subtitle}</p>}
          </div>
        </div>
        {headerRight}
      </div>
      <div className="flex-1">{children}</div>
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
          ? "border border-[#7C3AED]/50 bg-[#7C3AED]/20 text-white shadow-[0_0_12px_rgba(124,58,237,0.25)]"
          : "border border-[#1e1e2e] bg-[#0D0D15] text-white/90",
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
          <span className="shrink-0 rounded-md bg-[#1e1e2e] px-2 py-0.5 text-[10px] font-medium text-[#8b8fa3]">
            {allIps.length} linked
          </span>
        ) : null
      }
    >
      <p className="mb-3 text-[10px] font-semibold uppercase tracking-wide text-[#8b8fa3]">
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
        <p className="text-sm text-[#8b8fa3]">No linked IPs recorded.</p>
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
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8b8fa3]">Registrant</p>
        <p className={cn("mt-1.5 text-sm leading-relaxed", registrantName ? "text-white" : "text-[#8b8fa3]")}>
          {registrantName ?? "—"}
        </p>
      </div>
      <div>
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#8b8fa3]">Nameservers</p>
        {nameservers.length > 0 ? (
          <p className="text-xs leading-relaxed text-white/90">
            {nameservers.join(", ")}
          </p>
        ) : (
          <p className="text-xs text-[#8b8fa3]">—</p>
        )}
      </div>
    </SectionCard>
  )
}

function whoisStatusTextClass(status: string) {
  const normalized = status.toLowerCase()
  if (normalized.includes("active") || normalized.includes("ok")) return "text-[#00c853]"
  if (normalized.includes("expired") || normalized === "high") return "text-destructive"
  if (normalized.includes("medium") || normalized.includes("pending")) return "text-[#ffb300]"
  return "text-white/90"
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
            className="flex items-start justify-between gap-4 border-b border-[#1e1e2e] py-2.5 last:border-0"
          >
            <span className="shrink-0 text-xs font-medium text-[#7C3AED]/90">{line.label}</span>
            {"statusText" in line && line.statusText ? (
              <span className={cn("text-xs font-medium", whoisStatusTextClass(line.value))}>
                {line.value}
              </span>
            ) : "multiline" in line && line.multiline ? (
              <div className="max-w-[65%] space-y-0.5 text-right font-mono text-xs text-white/90">
                {line.value.map((ns) => (
                  <p key={ns}>{ns}</p>
                ))}
              </div>
            ) : (
              <span className="max-w-[65%] text-right text-xs text-white/90">{line.value}</span>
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
    <SectionCard title="DNS Records" icon={Globe}>
      <div className="mb-4 flex flex-wrap gap-2">
        {ALL_DNS_TABS.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setActiveTab(type)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium transition",
              activeTab === type
                ? "border border-[#7C3AED]/60 bg-[#7C3AED]/15 text-white"
                : "border border-transparent text-[#8b8fa3] hover:text-white",
            )}
          >
            {type}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-[#1e1e2e]">
              <th className="pb-2 pr-3 text-left text-[10px] font-medium uppercase tracking-wide text-[#8b8fa3]">#</th>
              <th className="pb-2 pr-3 text-left text-[10px] font-medium uppercase tracking-wide text-[#8b8fa3]">Domain</th>
              <th className="pb-2 text-left text-[10px] font-medium uppercase tracking-wide text-[#8b8fa3]">Value</th>
            </tr>
          </thead>
          <tbody>
            {activeRecords.length > 0 ? (
              activeRecords.map((value, index) => (
                <tr key={`${activeTab}-${index}`} className="border-b border-[#1e1e2e]/80 last:border-0">
                  <td className="py-2.5 pr-3 text-xs text-[#8b8fa3]">{index + 1}</td>
                  <td className="py-2.5 pr-3 text-xs text-white">{row.name}</td>
                  <td className="break-all py-2.5 font-mono text-xs text-white/90">{value}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={3} className="py-8 text-center text-sm text-[#8b8fa3]">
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
          className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#7C3AED] transition hover:underline"
        >
          View all DNS records
          <ArrowRight className="h-3.5 w-3.5" />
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
        fill: DNS_TYPE_COLORS[type] ?? "#7C3AED",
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
      <SectionCard title="DNS Record Distribution" icon={ChartPie}>
        <p className="flex h-48 items-center justify-center text-sm text-[#8b8fa3]">
          No DNS records to chart yet.
        </p>
      </SectionCard>
    )
  }

  return (
    <SectionCard
      title="DNS Record Distribution"
      icon={ChartPie}
      subtitle={`${totalRecords} record${totalRecords === 1 ? "" : "s"} across ${typesWithRecords} type${typesWithRecords === 1 ? "" : "s"}`}
    >
      <div className="flex gap-4">
        <ChartContainer config={chartConfig} className="h-52 min-w-0 flex-1">
          <BarChart data={chartData} margin={{ top: 24, right: 4, left: -18, bottom: 0 }}>
            <XAxis
              dataKey="type"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "#8b8fa3" }}
            />
            <YAxis
              allowDecimals={false}
              domain={[0, yMax]}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "#8b8fa3" }}
              width={28}
            />
            <ChartTooltip
              cursor={{ fill: "rgba(124, 58, 237, 0.08)" }}
              content={<ChartTooltipContent formatter={(value) => [`${value ?? 0}`, "Count"]} />}
            />
            <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={40}>
              {chartData.map((entry) => (
                <Cell key={entry.type} fill={entry.fill} />
              ))}
              <LabelList dataKey="count" position="top" fill="#ffffff" fontSize={11} fontWeight={600} />
            </Bar>
          </BarChart>
        </ChartContainer>
        <div className="flex w-[108px] shrink-0 flex-col justify-center gap-2 rounded-lg bg-[#0D0D15]/60 p-3">
          {legendItems.map((item) => (
            <div
              key={item.type}
              className="flex items-center gap-2 rounded-md bg-[#1e1e2e] px-2.5 py-1.5 text-[11px] text-white"
            >
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: item.fill }} />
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

function DomainDetailContent({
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
        canSelect={canSelect}
        isSelected={isSelected}
        onToggleSelection={onToggleSelection}
        canEdit={canEdit}
        canDelete={canDelete}
        canRequestRemoval={canRequestRemoval}
        onDeleteClick={onDeleteClick}
        onRequestRemovalClick={onRequestRemovalClick}
        router={router}
        rowOrganizationId={rowOrganizationId}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <RelatedAssetsCard allIps={allIps} primaryIp={ipAddress} onQuickFilterNavigate={onQuickFilterNavigate} />
        <RegistrationDetailsCard row={row} />
        <WhoisSnapshotCard row={row} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <DnsRecordsCard row={row} />
        <DnsDistributionCard row={row} />
      </div>
    </div>
  )
}

type DomainsEsmViewProps = {
  rows: AssetRow[]
  allRows?: AssetRow[]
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
}

type DomainsViewContextValue = {
  viewRows: AssetRow[]
  availablePool: AssetRow[]
  focusedRow: AssetRow
  effectiveFocusedId: string | null
  setFocusedDomainId: (id: string) => void
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  handleRemoveFromView: (id: string) => void
  handleAddToView: (id: string) => void
  handleClearAll: () => void
  props: DomainsEsmViewProps
}

const DomainsViewContext = createContext<DomainsViewContextValue | null>(null)

function useDomainsViewContext() {
  const ctx = useContext(DomainsViewContext)
  if (!ctx) throw new Error("Domains view components must be used within DomainsEsmView")
  return ctx
}

function useDomainsViewModel(props: DomainsEsmViewProps): DomainsViewContextValue | null {
  const {
    rows,
    allRows,
    selectedAssetIds,
    onToggleSelection,
    canSelect,
  } = props

  const [pinnedIds, setPinnedIds] = useState<string[]>([])
  const [focusedDomainId, setFocusedDomainId] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const availablePool = allRows ?? rows

  const viewDomainIds = useMemo(() => {
    if (selectedAssetIds.length > 0) return selectedAssetIds
    if (pinnedIds.length > 0) return pinnedIds
    return rows.slice(0, 5).map((r) => r.id)
  }, [selectedAssetIds, pinnedIds, rows])

  const viewRows = useMemo(
    () => viewDomainIds.map((id) => availablePool.find((r) => r.id === id) ?? rows.find((r) => r.id === id)).filter(Boolean) as AssetRow[],
    [viewDomainIds, availablePool, rows],
  )

  const effectiveFocusedId = useMemo(() => {
    if (viewRows.length === 0) return null
    if (focusedDomainId && viewRows.some((r) => r.id === focusedDomainId)) return focusedDomainId
    return viewRows[0].id
  }, [viewRows, focusedDomainId])

  const focusedRow = viewRows.find((r) => r.id === effectiveFocusedId) ?? viewRows[0]

  const handleRemoveFromView = (id: string) => {
    if (selectedAssetIds.includes(id)) {
      onToggleSelection(id)
      return
    }
    setPinnedIds((prev) => prev.filter((x) => x !== id))
  }

  const handleAddToView = (id: string) => {
    if (canSelect) {
      onToggleSelection(id)
    } else {
      setPinnedIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
    }
  }

  const handleClearAll = () => {
    selectedAssetIds.forEach((id) => onToggleSelection(id))
    setPinnedIds([])
  }

  if (rows.length === 0 || !focusedRow) return null

  return {
    viewRows,
    availablePool,
    focusedRow,
    effectiveFocusedId,
    setFocusedDomainId,
    sidebarOpen,
    setSidebarOpen,
    handleRemoveFromView,
    handleAddToView,
    handleClearAll,
    props,
  }
}

export function DomainsEsmMainPanel({ className }: { className?: string }) {
  const {
    viewRows,
    availablePool,
    focusedRow,
    handleRemoveFromView,
    handleAddToView,
    handleClearAll,
    props,
  } = useDomainsViewContext()

  const {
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
  } = props

  return (
    <div className={cn("min-w-0 space-y-4", className)}>
      <DomainsTopBar
        selectedRows={viewRows}
        availableRows={availablePool}
        onRemove={handleRemoveFromView}
        onAdd={handleAddToView}
        onClearAll={handleClearAll}
      />

      <DomainDetailContent
        row={focusedRow}
        canEdit={canEdit}
        canDelete={canDelete}
        canRequestRemoval={canRequestRemoval}
        canSelect={canSelect}
        isSelected={selectedAssetIds.includes(focusedRow.id)}
        onToggleSelection={onToggleSelection}
        onDeleteClick={onDeleteClick}
        onRequestRemovalClick={onRequestRemovalClick}
        onQuickFilterNavigate={onQuickFilterNavigate}
        router={router}
      />
    </div>
  )
}

export function DomainsEsmSwitchPanel({ className }: { className?: string }) {
  const {
    viewRows,
    effectiveFocusedId,
    setFocusedDomainId,
    sidebarOpen,
    setSidebarOpen,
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
        onFocus={setFocusedDomainId}
        onClose={() => setSidebarOpen(false)}
        onCompareAll={() => {}}
      />
    </aside>
  )
}

export function DomainsEsmViewProvider({
  children,
  ...props
}: DomainsEsmViewProps & { children: React.ReactNode }) {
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

export function DomainsEsmView(props: DomainsEsmViewProps) {
  return (
    <DomainsEsmViewProvider {...props}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_280px] md:items-start">
        <DomainsEsmMainPanel />
        <DomainsEsmSwitchPanel />
      </div>
    </DomainsEsmViewProvider>
  )
}
