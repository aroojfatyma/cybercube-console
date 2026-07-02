"use client"

import React from "react"
import {
  ArrowRight,
  CheckCircle2,
  Globe,
  MapPin,
  Monitor,
  MoreHorizontal,
  Server,
  ShieldAlert,
  XCircle,
} from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { ASSET_CARD_CLASS } from "@/components/cubesight/assets/domains-layout"

export const HOST_CARD_CLASS = ASSET_CARD_CLASS

const PORT_CHIP_COLORS = [
  "border-rose-500/40 bg-rose-500/15 text-rose-300",
  "border-violet-500/40 bg-violet-500/15 text-violet-300",
  "border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-300",
  "border-sky-500/40 bg-sky-500/15 text-sky-300",
  "border-amber-500/40 bg-amber-500/15 text-amber-300",
]

const TECH_CHIP_CLASS = "border-violet-500/35 bg-violet-500/12 text-violet-200"

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

export function formatRelativeTime(dateString: string | null | undefined): string {
  if (!dateString) return "—"
  try {
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return dateString
    const diffMs = Date.now() - date.getTime()
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
    if (diffDays < 1) return "today"
    if (diffDays === 1) return "1 day ago"
    if (diffDays < 30) return `${diffDays} days ago`
    const diffMonths = Math.floor(diffDays / 30)
    if (diffMonths === 1) return "1 month ago"
    if (diffMonths < 12) return `${diffMonths} months ago`
    const diffYears = Math.floor(diffMonths / 12)
    return diffYears === 1 ? "1 year ago" : `${diffYears} years ago`
  } catch {
    return dateString
  }
}

export function getHostPorts(row: AssetRow, portsByHostname?: Map<string, Set<string>>): string[] {
  const fromMap = portsByHostname?.get(row.name) ? Array.from(portsByHostname.get(row.name)!) : []
  const fromRow = arr((row as { openPorts?: unknown }).openPorts)
    .map((port) => {
      if (typeof port === "string" || typeof port === "number") return String(port)
      if (port && typeof port === "object") {
        const record = port as { port?: number | string; service_name?: string; service?: string }
        if (record.port != null) return String(record.port)
        if (record.service_name) return record.service_name
        if (record.service) return record.service
      }
      return ""
    })
    .filter(Boolean)
  return [...new Set([...fromMap, ...fromRow])].sort((a, b) => {
    const na = Number(a)
    const nb = Number(b)
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb
    return a.localeCompare(b)
  })
}

export function getHostTechnologies(row: AssetRow): string[] {
  return arr((row as { technologies?: unknown }).technologies)
    .map((tech) => {
      if (typeof tech === "string") return tech
      if (tech && typeof tech === "object") {
        const record = tech as { name?: string; technology_name?: string; product_name?: string }
        return record.name || record.technology_name || record.product_name || ""
      }
      return ""
    })
    .filter(Boolean)
}

export function getHostCnameChain(row: AssetRow): string | null {
  const records = arr((row as { dnsRecords?: unknown }).dnsRecords)
  const cnames = records
    .filter((record) => {
      if (!record || typeof record !== "object") return false
      const type = str((record as { type?: string }).type) || str((record as { dnsType?: string }).dnsType)
      return type.toUpperCase() === "CNAME"
    })
    .map((record) => {
      const value =
        str((record as { value?: string }).value) ||
        str((record as { target?: string }).target) ||
        str((record as { name?: string }).name)
      return value
    })
    .filter(Boolean)

  if (cnames.length === 0) return null
  const hostname = row.name
  if (cnames.length === 1) return `${hostname} → ${cnames[0]}`
  return cnames.join(" → ")
}

export function getHostPtr(row: AssetRow): string | null {
  const ptr = str((row as { ptrRecord?: string }).ptrRecord) || str((row as { ptr_record?: string }).ptr_record)
  return ptr || null
}

export function getHostStatusDotClass(status: string): string {
  const normalized = status.toLowerCase()
  if (normalized.includes("active") || normalized.includes("ok") || normalized.includes("live")) {
    return "bg-chart-4"
  }
  if (normalized.includes("expired") || normalized.includes("offline") || normalized.includes("down")) {
    return "bg-muted-foreground/50"
  }
  return "bg-chart-4"
}

function deriveHealthScore(row: AssetRow): number {
  const risk = str(row.risk).toLowerCase()
  if (risk === "high") return 42
  if (risk === "medium") return 68
  const httpStatus = Number(str((row as { httpStatus?: string }).httpStatus))
  if (!Number.isNaN(httpStatus)) {
    if (httpStatus >= 200 && httpStatus < 300) return 96
    if (httpStatus >= 300 && httpStatus < 400) return 82
    if (httpStatus >= 400) return 55
  }
  if (risk === "low") return 94
  return 78
}

function HostHealthGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score))
  const angle = -90 + (clamped / 100) * 180

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-[88px] w-[140px]">
        <svg viewBox="0 0 140 88" className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id="hostGaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--chart-5)" />
              <stop offset="50%" stopColor="var(--chart-4)" />
              <stop offset="100%" stopColor="var(--chart-3)" />
            </linearGradient>
          </defs>
          <path
            d="M 16 78 A 54 54 0 0 1 124 78"
            fill="none"
            stroke="url(#hostGaugeGradient)"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M 16 78 A 54 54 0 0 1 124 78"
            fill="none"
            stroke="color-mix(in oklch, var(--muted-foreground) 18%, transparent)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray="4 6"
            opacity="0.35"
          />
          <g transform={`rotate(${angle} 70 78)`}>
            <line x1="70" y1="78" x2="70" y2="30" stroke="var(--foreground)" strokeWidth="2" strokeLinecap="round" />
            <circle cx="70" cy="78" r="4" fill="var(--foreground)" />
          </g>
        </svg>
        <div className="absolute inset-x-0 bottom-0 text-center">
          <span className="text-2xl font-bold tabular-nums text-foreground">{clamped}%</span>
        </div>
      </div>
    </div>
  )
}

type HostAssetCardProps = {
  row: AssetRow
  portsByHostname?: Map<string, Set<string>>
  onSelect: (row: AssetRow) => void
  onQuickFilterNavigate: (targetType: "hosts" | "ips" | "portsServices" | "domains", filterKey: string, value: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  onEdit?: (assetId: string) => void
}

export function HostAssetCard({
  row,
  portsByHostname,
  onSelect,
  onQuickFilterNavigate,
  canEdit,
  canDelete,
  canRequestRemoval,
  onDeleteClick,
  onRequestRemovalClick,
  onEdit,
}: HostAssetCardProps) {
  const ports = getHostPorts(row, portsByHostname)
  const technologies = getHostTechnologies(row)
  const visiblePorts = ports.slice(0, 3)
  const hiddenPortCount = Math.max(0, ports.length - visiblePorts.length)
  const visibleTech = technologies.slice(0, 3)
  const hiddenTechCount = Math.max(0, technologies.length - visibleTech.length)

  const resolvedIp = str((row as { resolvedIp?: string }).resolvedIp) || str((row as { ip?: string }).ip)
  const domain = str(row.domain)
  const country = str((row as { country?: string }).country)
  const region = str((row as { region?: string }).region)
  const provider =
    str((row as { hostingInfo?: string }).hostingInfo) ||
    str((row as { ispName?: string }).ispName) ||
    str((row as { isp?: string }).isp) ||
    str((row as { registrarOrg?: string }).registrarOrg) ||
    str((row as { cloudProvider?: string }).cloudProvider)

  const ptr = getHostPtr(row)
  const cnameChain = getHostCnameChain(row)
  const status = str(row.status) || "Unknown"
  const healthScore = deriveHealthScore(row)
  const hasCertificate = Boolean(str((row as { certificateId?: string }).certificateId))
  const httpStatus = str((row as { httpStatus?: string }).httpStatus)
  const missedHeaders = httpStatus && Number(httpStatus) >= 400 ? 1 : httpStatus ? 0 : 1

  const rowOrganizationId =
    (row as { organizationId?: number }).organizationId ??
    ((row as { orgId?: number }).orgId != null ? Number((row as { orgId?: number }).orgId) : undefined)

  return (
    <article
      className={cn(
        HOST_CARD_CLASS,
        "group grid grid-cols-1 overflow-hidden transition hover:border-primary/30 lg:grid-cols-[minmax(0,1fr)_220px]",
      )}
    >
      <div className="min-w-0 p-4 sm:p-5">
        <div className="flex gap-3 sm:gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/60 bg-muted/40 sm:h-16 sm:w-16">
            <Monitor className="h-6 w-6 text-muted-foreground/80" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", getHostStatusDotClass(status))} />
                <h3 className="truncate text-base font-semibold text-foreground sm:text-lg">{row.name}</h3>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  className="h-7 px-3 text-[11px] font-semibold"
                  onClick={(event) => event.stopPropagation()}
                >
                  Rescan
                </Button>
                {(canEdit || canDelete || canRequestRemoval) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {canEdit && onEdit && (
                        <DropdownMenuItem onClick={() => onEdit(row.id)}>Edit</DropdownMenuItem>
                      )}
                      {canRequestRemoval && onRequestRemovalClick && (
                        <DropdownMenuItem onClick={() => onRequestRemovalClick(row.id, row.name, rowOrganizationId)}>
                          Request removal
                        </DropdownMenuItem>
                      )}
                      {canDelete && onDeleteClick && (
                        <DropdownMenuItem
                          onClick={() => onDeleteClick(row.id, row.name)}
                          className="text-destructive focus:text-destructive"
                        >
                          Delete
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </div>

            <div className="mt-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Ports</span>
                {visiblePorts.length > 0 ? (
                  <>
                    {visiblePorts.map((port, index) => (
                      <button
                        key={port}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation()
                          onQuickFilterNavigate("portsServices", "port", port)
                        }}
                        className={cn(
                          "rounded-md border px-2 py-0.5 text-[11px] font-medium transition hover:opacity-90",
                          PORT_CHIP_COLORS[index % PORT_CHIP_COLORS.length],
                        )}
                      >
                        {port}
                      </button>
                    ))}
                    {hiddenPortCount > 0 && (
                      <span className="rounded-md border border-border/70 bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground">
                        +{hiddenPortCount}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </div>

              <div className="grid gap-1.5 text-xs sm:grid-cols-2">
                <div className="min-w-0">
                  <span className="font-semibold text-muted-foreground">PTR </span>
                  {ptr ? (
                    <span className="font-mono text-primary">{ptr}</span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </div>
                <div className="min-w-0">
                  <span className="font-semibold text-muted-foreground">CNAME </span>
                  {cnameChain ? (
                    <span className="text-primary">{cnameChain}</span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                {resolvedIp ? (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 font-mono text-primary hover:underline"
                    onClick={(event) => {
                      event.stopPropagation()
                      onQuickFilterNavigate("ips", "ip", resolvedIp)
                    }}
                  >
                    <Globe className="h-3 w-3" />
                    {resolvedIp}
                  </button>
                ) : null}
                {provider ? <span className="text-foreground/85">{provider}</span> : null}
                {(country || region) && (
                  <span className="inline-flex items-center gap-1 text-foreground/85">
                    <MapPin className="h-3 w-3 text-muted-foreground" />
                    {[country, region].filter(Boolean).join(", ")}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Technologies</span>
                {visibleTech.length > 0 ? (
                  <>
                    {visibleTech.map((tech) => (
                      <Badge key={tech} variant="outline" className={cn("h-6 px-2 text-[10px] font-medium", TECH_CHIP_CLASS)}>
                        {tech}
                      </Badge>
                    ))}
                    {hiddenTechCount > 0 && (
                      <Badge variant="outline" className="h-6 border-border/70 bg-muted/30 px-2 text-[10px] text-muted-foreground">
                        +{hiddenTechCount}
                      </Badge>
                    )}
                  </>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </div>
            </div>

            <p className="mt-3 text-[11px] text-muted-foreground">
              Last seen: {formatRelativeTime(str(row.lastSeen))}
              {domain ? (
                <>
                  {" · "}
                  <button
                    type="button"
                    className="text-primary hover:underline"
                    onClick={(event) => {
                      event.stopPropagation()
                      onQuickFilterNavigate("hosts", "domain", domain)
                    }}
                  >
                    {domain}
                  </button>
                </>
              ) : null}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-between border-t border-border/60 bg-muted/15 p-4 lg:border-t-0 lg:border-l">
        <HostHealthGauge score={healthScore} />
        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-2 text-xs">
            {hasCertificate ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-chart-3" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0 text-muted-foreground" />
            )}
            <span className="text-foreground/90">{hasCertificate ? "1 Valid" : "No certificate"}</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            {missedHeaders > 0 ? (
              <XCircle className="h-4 w-4 shrink-0 text-destructive" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-chart-3" />
            )}
            <span className="text-foreground/90">
              {missedHeaders > 0 ? `${missedHeaders} Missed` : "Headers OK"}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelect(row)}
          className="mt-4 inline-flex items-center gap-1 self-end text-xs font-medium text-primary transition hover:underline"
        >
          More Details
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </article>
  )
}

export function HostsEmptyState({ hasFilters }: { hasFilters?: boolean }) {
  return (
    <div className={cn(HOST_CARD_CLASS, "py-16 text-center")}>
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-muted-foreground">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
          <Server className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">
            {hasFilters ? "No hostnames match this view" : "No hostnames found"}
          </p>
          <p className="text-xs text-muted-foreground">
            {hasFilters ? "Adjust filters or search to continue." : "No hostname assets available yet."}
          </p>
        </div>
      </div>
    </div>
  )
}
