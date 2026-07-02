"use client"

import React, { createContext, useContext, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Globe,
  Layers,
  Network,
  Route,
  ShieldAlert,
  XCircle,
} from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"
import { ASSET_CARD_CLASS } from "@/components/cubesight/assets/domains-layout"
import {
  deriveHostHealthScore,
  getHostCnameChain,
  getHostPorts,
  getHostPtr,
  getHostTechnologies,
  HostHeroCard,
  HostsEmptyState,
  HostsSwitchSidebar,
  HostsTopBar,
  PortChip,
} from "@/components/cubesight/assets/hosts-layout"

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

  return (
    <SectionCard title="DNS Routing" subtitle="PTR and CNAME chain" icon={Route} compact>
      <div className="space-y-4">
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">PTR Record</p>
          {ptr ? (
            <div className={cn("rounded-lg border border-border/60 bg-muted/25 px-3 py-2.5 font-mono text-xs text-primary")}>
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

function SecurityPostureCard({ row }: { row: AssetRow }) {
  const hasCertificate = Boolean(str((row as { certificateId?: string }).certificateId))
  const httpStatus = str((row as { httpStatus?: string }).httpStatus)
  const httpNum = Number(httpStatus)
  const headersOk = httpStatus && !Number.isNaN(httpNum) && httpNum < 400
  const isResolvable = str((row as { isResolvable?: string }).isResolvable)
  const healthScore = deriveHostHealthScore(row)

  const checks = [
    {
      label: hasCertificate ? "Valid TLS certificate" : "No TLS certificate",
      ok: hasCertificate,
    },
    {
      label: headersOk ? `HTTP ${httpStatus} — healthy response` : httpStatus ? `HTTP ${httpStatus} — check response` : "HTTP status unknown",
      ok: headersOk,
    },
    {
      label: isResolvable === "Yes" ? "DNS resolves" : isResolvable === "No" ? "DNS does not resolve" : "Resolvability unknown",
      ok: isResolvable === "Yes",
    },
    {
      label: `Exposure health score: ${healthScore}%`,
      ok: healthScore >= 70,
    },
  ]

  return (
    <SectionCard title="Security Posture" subtitle="Certificate, HTTP, and exposure signals" icon={ShieldAlert} compact>
      <div className="space-y-2.5">
        {checks.map((check) => (
          <div key={check.label} className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5">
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
    { label: "Resolved IP", value: resolvedIp, mono: true, onClick: resolvedIp ? () => onQuickFilterNavigate("ips", "ip", resolvedIp) : undefined },
    { label: "ASN", value: asn ? `AS${asn}${asnOrg ? ` · ${asnOrg}` : ""}` : "" },
    { label: "ASN Name", value: asnName },
    { label: "Provider / ISP", value: provider },
    { label: "Location", value: [country, region].filter(Boolean).join(", ") },
    { label: "Parent Domain", value: domain, onClick: domain ? () => onQuickFilterNavigate("hosts", "domain", domain) : undefined },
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

const COMPARISON_CHIP_COLORS = [
  "bg-chart-1",
  "bg-chart-3",
  "bg-chart-2",
  "bg-chart-5",
  "bg-chart-4",
  "bg-primary",
]

function getComparisonValue(row: AssetRow, key: string, portsByHostname?: Map<string, Set<string>>): string {
  switch (key) {
    case "status":
      return displayOrDash(row.status)
    case "risk":
      return displayOrDash(row.risk)
    case "domain":
      return displayOrDash(row.domain)
    case "ip":
      return displayOrDash((row as { resolvedIp?: string }).resolvedIp) || displayOrDash((row as { ip?: string }).ip)
    case "httpStatus":
      return displayOrDash((row as { httpStatus?: string }).httpStatus)
    case "ports":
      return getHostPorts(row, portsByHostname).join(", ") || "—"
    case "technologies":
      return getHostTechnologies(row).join(", ") || "—"
    case "ptr":
      return getHostPtr(row) || "—"
    case "cname":
      return getHostCnameChain(row) || "—"
    case "provider":
      return (
        displayOrDash((row as { hostingInfo?: string }).hostingInfo) ||
        displayOrDash((row as { ispName?: string }).ispName) ||
        "—"
      )
    case "location": {
      const country = str((row as { country?: string }).country)
      const region = str((row as { region?: string }).region)
      return [country, region].filter(Boolean).join(", ") || "—"
    }
    case "health":
      return `${deriveHostHealthScore(row)}%`
    default:
      return "—"
  }
}

const COMPARISON_FIELDS: { key: string; label: string; mono?: boolean }[] = [
  { key: "status", label: "Status" },
  { key: "risk", label: "Risk" },
  { key: "domain", label: "Parent Domain" },
  { key: "ip", label: "Resolved IP", mono: true },
  { key: "httpStatus", label: "HTTP Status", mono: true },
  { key: "ports", label: "Open Ports", mono: true },
  { key: "technologies", label: "Technologies" },
  { key: "ptr", label: "PTR", mono: true },
  { key: "cname", label: "CNAME Chain" },
  { key: "provider", label: "Provider" },
  { key: "location", label: "Location" },
  { key: "health", label: "Health Score" },
]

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
        <p className="text-sm font-medium text-foreground">Add at least two hostnames to compare</p>
        <p className="mt-1 text-xs text-muted-foreground">Use &ldquo;Add hostname&rdquo; in the toolbar above.</p>
      </div>
    )
  }

  return (
    <div className={cn(ASSET_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/70 px-4 py-3 sm:px-5">
        <h3 className="text-sm font-semibold text-foreground">Hostname Comparison</h3>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Side-by-side exposure view of {rows.length} hostname{rows.length === 1 ? "" : "s"}
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-xs">
          <thead>
            <tr className="border-b border-border/70 bg-muted/20">
              <th className="sticky left-0 z-10 min-w-[120px] bg-muted/20 px-4 py-3 text-left font-semibold text-muted-foreground sm:min-w-[140px] sm:px-5">
                Attribute
              </th>
              {rows.map((row, index) => (
                <th key={row.id} className="min-w-[160px] px-3 py-3 text-left font-semibold text-foreground sm:px-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={cn(
                        "h-2 w-2 shrink-0 rounded-full",
                        COMPARISON_CHIP_COLORS[index % COMPARISON_CHIP_COLORS.length],
                      )}
                    />
                    <span className="truncate font-mono">{row.name}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARISON_FIELDS.map((field) => {
              const values = rows.map((row) => getComparisonValue(row, field.key, portsByHostname))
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

function HostDetailContent({
  row,
  portsByHostname,
  canEdit,
  canDelete,
  canRequestRemoval,
  onDeleteClick,
  onRequestRemovalClick,
  onQuickFilterNavigate,
  onViewComparison,
  onRescan,
  rescanning,
  router,
}: {
  row: AssetRow
  portsByHostname?: Map<string, Set<string>>
  canEdit: boolean
  canDelete: boolean
  canRequestRemoval: boolean
  onDeleteClick: (assetId: string, assetName: string) => void
  onRequestRemovalClick: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
  onViewComparison?: () => void
  onRescan?: () => void
  rescanning?: boolean
  router: ReturnType<typeof useRouter>
}) {
  const rowOrganizationId =
    (row as { organizationId?: number }).organizationId ??
    ((row as { orgId?: number }).orgId != null ? Number((row as { orgId?: number }).orgId) : undefined)

  return (
    <div className="space-y-3">
      <HostHeroCard
        row={row}
        portsByHostname={portsByHostname}
        canEdit={canEdit}
        canDelete={canDelete}
        canRequestRemoval={canRequestRemoval}
        onDeleteClick={onDeleteClick}
        onRequestRemovalClick={onRequestRemovalClick}
        onViewComparison={onViewComparison}
        onRescan={onRescan}
        rescanning={rescanning}
        onQuickFilterNavigate={onQuickFilterNavigate}
        router={router}
        rowOrganizationId={rowOrganizationId}
      />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <OpenPortsCard row={row} portsByHostname={portsByHostname} onQuickFilterNavigate={onQuickFilterNavigate} />
        <DnsRoutingCard row={row} />
        <TechnologiesCard row={row} />
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        <SecurityPostureCard row={row} />
        <NetworkContextCard row={row} onQuickFilterNavigate={onQuickFilterNavigate} />
        <RelatedNavigationCard row={row} onQuickFilterNavigate={onQuickFilterNavigate} />
      </div>
    </div>
  )
}

export type HostsViewProps = {
  rows: AssetRow[]
  allRows?: AssetRow[]
  portsByHostname?: Map<string, Set<string>>
  onSelect?: (row: AssetRow) => void
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  onEdit?: (assetId: string) => void
  className?: string
  hasFilters?: boolean
  router?: ReturnType<typeof useRouter>
}

type HostViewMode = "summary" | "comparison"

type HostsViewContextValue = {
  browseRows: AssetRow[]
  totalCount: number
  focusedRow: AssetRow | null
  effectiveFocusedId: string | null
  setFocusedHostId: (id: string) => void
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  viewMode: HostViewMode
  setViewMode: (mode: HostViewMode) => void
  props: HostsViewProps
}

const HostsViewContext = createContext<HostsViewContextValue | null>(null)

function useHostsViewContext() {
  const ctx = useContext(HostsViewContext)
  if (!ctx) throw new Error("Hosts view components must be used within HostsViewProvider")
  return ctx
}

function useHostsViewModel(props: HostsViewProps): HostsViewContextValue | null {
  const { rows, allRows } = props

  const [focusedHostId, setFocusedHostId] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [viewMode, setViewMode] = useState<HostViewMode>("summary")

  const browseRows = rows
  const totalCount = allRows?.length ?? rows.length

  const effectiveFocusedId = useMemo(() => {
    if (browseRows.length === 0) return null
    if (focusedHostId && browseRows.some((r) => r.id === focusedHostId)) return focusedHostId
    return browseRows[0].id
  }, [browseRows, focusedHostId])

  const focusedRow = effectiveFocusedId
    ? (browseRows.find((r) => r.id === effectiveFocusedId) ?? null)
    : null

  if (rows.length === 0) return null

  return {
    browseRows,
    totalCount,
    focusedRow,
    effectiveFocusedId,
    setFocusedHostId,
    sidebarOpen,
    setSidebarOpen,
    viewMode,
    setViewMode,
    props,
  }
}

export function HostsMainPanel({ className }: { className?: string }) {
  const {
    browseRows,
    totalCount,
    focusedRow,
    viewMode,
    setViewMode,
    sidebarOpen,
    setSidebarOpen,
    props,
  } = useHostsViewContext()

  const {
    portsByHostname,
    canEdit = false,
    canDelete = false,
    canRequestRemoval = false,
    onDeleteClick,
    onRequestRemovalClick,
    onQuickFilterNavigate,
    router: routerProp,
  } = props

  const router = useRouter()
  const resolvedRouter = routerProp ?? router
  const [rescanning, setRescanning] = useState(false)
  const openComparison = () => setViewMode("comparison")

  const handleRescan = async (row: AssetRow) => {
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
    <div className={cn("min-w-0 space-y-3", className)}>
      <HostsTopBar
        browseCount={browseRows.length}
        totalCount={totalCount}
        focusedName={focusedRow?.name}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        sidebarOpen={sidebarOpen}
        onOpenSidebar={() => setSidebarOpen(true)}
      />

      {browseRows.length === 0 ? (
        <div className={cn(ASSET_CARD_CLASS, "py-16 text-center")}>
          <p className="text-sm font-medium text-foreground">No hostnames match this view</p>
          <p className="mt-1 text-xs text-muted-foreground">Adjust filters or search to continue.</p>
        </div>
      ) : viewMode === "comparison" ? (
        <HostsComparisonPanel rows={browseRows} portsByHostname={portsByHostname} />
      ) : focusedRow ? (
        <HostDetailContent
          row={focusedRow}
          portsByHostname={portsByHostname}
          canEdit={canEdit}
          canDelete={canDelete}
          canRequestRemoval={canRequestRemoval}
          onDeleteClick={onDeleteClick ?? (() => {})}
          onRequestRemovalClick={onRequestRemovalClick ?? (() => {})}
          onQuickFilterNavigate={onQuickFilterNavigate}
          onViewComparison={browseRows.length > 1 ? openComparison : undefined}
          onRescan={() => handleRescan(focusedRow)}
          rescanning={rescanning}
          router={resolvedRouter}
        />
      ) : null}
    </div>
  )
}

export function HostsSwitchPanel({ className }: { className?: string }) {
  const {
    browseRows,
    effectiveFocusedId,
    setFocusedHostId,
    sidebarOpen,
    setSidebarOpen,
    setViewMode,
    props,
  } = useHostsViewContext()

  if (!sidebarOpen || browseRows.length === 0) return null

  return (
    <aside
      className={cn(
        "w-full shrink-0 lg:w-[248px] lg:min-w-[248px] lg:max-w-[248px] lg:sticky lg:top-4 lg:self-start",
        className,
      )}
    >
      <HostsSwitchSidebar
        rows={browseRows}
        focusedId={effectiveFocusedId}
        onFocus={(id) => {
          setFocusedHostId(id)
          setViewMode("summary")
        }}
        onClose={() => setSidebarOpen(false)}
        onCompareAll={() => setViewMode("comparison")}
        portsByHostname={props.portsByHostname}
      />
    </aside>
  )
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

export function HostsView(props: HostsViewProps) {
  return (
    <HostsViewProvider {...props}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <HostsMainPanel className="min-w-0 flex-1" />
        <HostsSwitchPanel />
      </div>
    </HostsViewProvider>
  )
}
