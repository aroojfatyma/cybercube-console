"use client"

import React, { createContext, useContext, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  ChartPie,
  FileSearch,
  Globe,
  KeyRound,
  Link2,
  Monitor,
  Share2,
  Shield,
  ShieldCheck,
  Tag,
  User,
} from "lucide-react"
import { Bar, BarChart, Cell, Label, LabelList, Pie, PieChart, XAxis, YAxis } from "recharts"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Skeleton } from "@/components/ui/skeleton"
import {
  DOMAINS_CARD,
  DomainHeroCard,
  DomainsSwitchSidebar,
  DomainsTopBar,
} from "@/components/cubesight/assets/domains-layout"
import { ASSET_PURPLE, DNS_TYPE_FILLS } from "@/lib/asset-theme"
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

const DNS_TYPE_COLORS: Record<string, string> = DNS_TYPE_FILLS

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

/** Turn snake_case / camelCase API keys into readable labels (query_time → Query Time). */
function humanizeFieldLabel(key: string): string {
  const acronyms: Record<string, string> = {
    dns: "DNS",
    ns: "NS",
    mx: "MX",
    txt: "TXT",
    ip: "IP",
    ttl: "TTL",
    url: "URL",
    id: "ID",
    spf: "SPF",
    dkim: "DKIM",
    dmarc: "DMARC",
    whois: "WHOIS",
    asn: "ASN",
  }
  const known: Record<string, string> = {
    domain_name: "Domain Name",
    query_time: "Query Time",
    whois_server: "WHOIS Server",
    whois_raw_domain: "Raw WHOIS",
    create_date: "Created",
    update_date: "Updated",
    expiry_date: "Expires",
    name_servers: "Name Servers",
    domain_status: "Domain Status",
    registrant_contact: "Registrant Contact",
    domain_registrar: "Domain Registrar",
  }
  if (known[key]) return known[key]

  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .split(/[_\s.-]+/)
    .filter(Boolean)
    .map((part) => {
      const lower = part.toLowerCase()
      if (acronyms[lower]) return acronyms[lower]
      return lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join(" ")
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

function ChartCenterLabel({
  viewBox,
  primary,
  secondary,
}: {
  viewBox?: { cx?: number; cy?: number }
  primary: string
  secondary: string
}) {
  if (!viewBox || viewBox.cx == null || viewBox.cy == null) return null
  const { cx, cy } = viewBox
  return (
    <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
      <tspan x={cx} y={cy - 4} fill="var(--foreground)" fontSize="20" fontWeight="700">
        {primary}
      </tspan>
      <tspan x={cx} y={cy + 14} fill="var(--muted-foreground)" fontSize="10">
        {secondary}
      </tspan>
    </text>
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
      compact
      className="h-full min-h-0"
      headerRight={
        allIps.length > 0 ? (
          <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            {allIps.length} linked
          </span>
        ) : null
      }
    >
      <div className="flex h-full min-h-36 flex-col">
        <p className="mb-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          Linked IPs ({allIps.length})
        </p>
        {allIps.length > 0 ? (
          <div className="flex flex-1 flex-wrap content-start gap-2">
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
          <p className="flex flex-1 items-center text-sm text-muted-foreground">No linked IPs recorded.</p>
        )}
      </div>
    </SectionCard>
  )
}

function RegistrationDetailsCard({ row }: { row: AssetRow }) {
  const registrantName = displayOrNull((row as { registrantName?: string }).registrantName)
  const registrantEmail = displayOrNull((row as { registrantEmail?: string }).registrantEmail)
  const registrantOrg = displayOrNull((row as { registrantOrg?: string }).registrantOrg)
  const registrar = displayOrNull(row.registrar)
  const nameservers = arr(row.nameservers).map(String).filter(isMeaningfulValue)
  const contact = (row.registrantContact as Record<string, unknown> | null) ?? null
  const domainRegistrar = (row.domainRegistrar as Record<string, unknown> | null) ?? null
  const contactLines = contact
    ? Object.entries(contact)
        .filter(([, v]) => isMeaningfulValue(v) && (typeof v === "string" || typeof v === "number" || typeof v === "boolean"))
        .map(([k, v]) => ({ label: humanizeFieldLabel(k), value: String(v) }))
    : []
  const registrarLines = domainRegistrar
    ? Object.entries(domainRegistrar)
        .filter(([, v]) => isMeaningfulValue(v) && typeof v !== "object")
        .map(([k, v]) => ({ label: humanizeFieldLabel(k), value: String(v) }))
    : []

  return (
    <SectionCard title="Registration Details" icon={User}>
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Registrant</p>
            <p className={cn("mt-1 text-sm", registrantName ? "text-foreground" : "text-muted-foreground")}>
              {registrantName ?? "—"}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
            <p className={cn("mt-1 text-sm", registrantOrg ? "text-foreground" : "text-muted-foreground")}>
              {registrantOrg ?? "—"}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Email</p>
            <p className={cn("mt-1 break-all text-sm", registrantEmail ? "text-foreground" : "text-muted-foreground")}>
              {registrantEmail ?? "—"}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Registrar</p>
            <p className={cn("mt-1 text-sm", registrar ? "text-foreground" : "text-muted-foreground")}>
              {registrar ?? "—"}
            </p>
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Nameservers</p>
          {nameservers.length > 0 ? (
            <p className="text-xs leading-relaxed text-foreground/90">{nameservers.join(", ")}</p>
          ) : (
            <p className="text-xs text-muted-foreground">—</p>
          )}
        </div>
        {contactLines.length > 0 && (
          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Registrant contact (WHOIS)
            </p>
            <div className="space-y-1">
              {contactLines.map((line) => (
                <div key={line.label} className="flex justify-between gap-3 text-xs">
                  <span className="shrink-0 text-muted-foreground">{line.label}</span>
                  <span className="max-w-[70%] break-all text-right text-foreground/90">{line.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {registrarLines.length > 0 && (
          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Domain registrar (WHOIS)
            </p>
            <div className="space-y-1">
              {registrarLines.map((line) => (
                <div key={line.label} className="flex justify-between gap-3 text-xs">
                  <span className="shrink-0 text-muted-foreground">{line.label}</span>
                  <span className="max-w-[70%] break-all text-right text-foreground/90">{line.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </SectionCard>
  )
}

function whoisStatusTextClass(status: string) {
  const normalized = status.toLowerCase()
  if (normalized.includes("active") || normalized.includes("ok")) return "text-emerald-400"
  if (normalized.includes("expired") || normalized === "high") return "text-rose-400"
  if (normalized.includes("medium") || normalized.includes("pending")) return "text-amber-300"
  return "text-foreground/90"
}

function WhoisSnapshotCard({ row }: { row: AssetRow }) {
  const registrantName = displayOrNull((row as { registrantName?: string }).registrantName)
  const lastSeen = displayOrNull(row.lastSeen)
  const updatedDate = displayOrNull((row as { updatedDate?: string }).updatedDate)
  const creationDate = displayOrNull((row as { creationDate?: string }).creationDate)
  const expirationDate = displayOrNull((row as { expirationDate?: string }).expirationDate)
  const nameservers = arr(row.nameservers).map(String).filter(isMeaningfulValue)
  const statusDisplay = getDomainStatusDisplay(row)
  const whois = (row.completeWhoisResponse as Record<string, unknown> | null) ?? null

  // Skip keys already shown above or as nested objects elsewhere
  const skipKeys = new Set([
    "domain_registrar",
    "registrant_contact",
    "name_servers",
    "domain_status",
    "domain_name",
    "status",
    "whois_raw_domain",
  ])

  const whoisExtra = whois
    ? Object.entries(whois)
        .filter(([key, value]) => {
          if (skipKeys.has(key)) return false
          return (
            isMeaningfulValue(value) &&
            (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
          )
        })
        .slice(0, 12)
        .map(([key, value]) => ({
          key,
          label: humanizeFieldLabel(key),
          value:
            key === "query_time" && typeof value === "string"
              ? formatDate(value.includes("T") ? value : value.replace(" ", "T"))
              : String(value),
        }))
    : []

  const rawWhois =
    whois && typeof whois.whois_raw_domain === "string" ? whois.whois_raw_domain.trim() : null

  type WhoisLine =
    | { label: string; value: string; key?: string }
    | { label: string; value: string[]; multiline: true; key?: string }
    | { label: string; value: string; statusText: true; key?: string }

  const lines: WhoisLine[] = [
    { key: "domain", label: "Domain", value: row.name },
    { key: "registrant", label: "Registrant", value: registrantName ?? "—" },
    { key: "created", label: "Created", value: creationDate ? formatDate(creationDate) : "—" },
    {
      key: "updated",
      label: "Updated",
      value: updatedDate ? formatDate(updatedDate) : lastSeen ? formatDate(lastSeen) : "—",
    },
    { key: "expires", label: "Expires", value: expirationDate ? formatDate(expirationDate) : "—" },
    ...(nameservers.length > 0
      ? [{ key: "ns", label: "Name Servers", value: nameservers, multiline: true as const }]
      : [{ key: "ns", label: "Name Servers", value: "—" }]),
    ...(statusDisplay
      ? [{ key: "status", label: "Status", value: statusDisplay, statusText: true as const }]
      : [{ key: "status", label: "Status", value: "—" }]),
    ...whoisExtra.map((item) => ({ key: item.key, label: item.label, value: item.value })),
  ]

  return (
    <SectionCard title="WHOIS Snapshot" icon={FileSearch}>
      <div>
        {lines.map((line) => (
          <div
            key={line.key ?? line.label}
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
              <span className="max-w-[65%] break-all text-right text-xs text-foreground/90">{line.value}</span>
            )}
          </div>
        ))}
        {rawWhois && (
          <details className="mt-2 rounded-lg border border-border/60 bg-muted/15">
            <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-primary/90">
              Raw WHOIS
            </summary>
            <pre className="max-h-48 overflow-auto border-t border-border/60 p-3 font-mono text-[10px] leading-relaxed text-foreground/85 whitespace-pre-wrap break-words">
              {rawWhois}
            </pre>
          </details>
        )}
      </div>
    </SectionCard>
  )
}

type EnrichmentTagDetail = { key: string; name: string; value?: boolean; evidence?: string }

function flattenEnrichmentTagDetails(row: AssetRow): EnrichmentTagDetail[] {
  const existing = Array.isArray(row.enrichmentTagDetails)
    ? (row.enrichmentTagDetails as EnrichmentTagDetail[])
    : []
  if (existing.length > 0) {
    return existing.flatMap((tag) => {
      const nested = (row.enrichmentTags as Record<string, unknown> | null)?.[tag.key]
      if (nested && typeof nested === "object" && !("evidence" in (nested as object)) && !("value" in (nested as object))) {
        return Object.entries(nested as Record<string, unknown>).map(([subKey, subVal]) => {
          const detail = subVal && typeof subVal === "object" ? (subVal as { value?: boolean; evidence?: string }) : {}
          return {
            key: `${tag.key}.${subKey}`,
            name: `${tag.name}: ${subKey.replace(/[_-]+/g, " ")}`,
            value: detail.value,
            evidence: detail.evidence,
          }
        })
      }
      return [tag]
    })
  }
  const enrichmentTags = (row.enrichmentTags as Record<string, unknown> | null) ?? null
  if (!enrichmentTags) return []
  return Object.entries(enrichmentTags).flatMap(([key, value]) => {
    if (value && typeof value === "object" && !("evidence" in value) && !("value" in value)) {
      return Object.entries(value as Record<string, unknown>).map(([subKey, subVal]) => {
        const detail = subVal && typeof subVal === "object" ? (subVal as { value?: boolean; evidence?: string }) : {}
        return {
          key: `${key}.${subKey}`,
          name: `${key.replace(/[_-]+/g, " ")}: ${subKey.replace(/[_-]+/g, " ")}`,
          value: detail.value,
          evidence: detail.evidence,
        }
      })
    }
    const detail = value && typeof value === "object" ? (value as { value?: boolean; evidence?: string }) : {}
    return [{
      key,
      name: key.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      value: detail.value,
      evidence: detail.evidence,
    }]
  })
}

function TagsEnrichmentCard({ row }: { row: AssetRow }) {
  const tagName = displayOrNull((row as { tagName?: string }).tagName) || displayOrNull(row.tag as string)
  const tagDetails = Array.isArray(row.tagDetails)
    ? (row.tagDetails as { key: string; name: string }[])
    : []
  const enrichmentDetails = flattenEnrichmentTagDetails(row)

  return (
    <SectionCard title="Tags & Classification" icon={Tag} subtitle="Primary and scanner enrichment tags">
      <div className="space-y-4">
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Primary tag</p>
          {tagName ? (
            <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary">
              {tagName}
            </Badge>
          ) : (
            <p className="text-sm text-muted-foreground">No primary tag</p>
          )}
        </div>
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Platform tags</p>
          {tagDetails.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {tagDetails.map((tag) => (
                <Badge key={tag.key} variant="outline" className="text-xs">
                  {tag.name}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No platform tags</p>
          )}
        </div>
        <div>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Enrichment tags ({enrichmentDetails.length})
          </p>
          {enrichmentDetails.length > 0 ? (
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {enrichmentDetails.map((tag) => (
                <div
                  key={tag.key}
                  className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-foreground">{tag.name}</span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "h-5 text-[10px]",
                        tag.value === false
                          ? "border-border/70 text-muted-foreground"
                          : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
                      )}
                    >
                      {tag.value === false ? "false" : tag.value === true ? "true" : "—"}
                    </Badge>
                  </div>
                  {tag.evidence && (
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{tag.evidence}</p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No enrichment tags yet. Run asset enrichment from Global Settings.</p>
          )}
        </div>
      </div>
    </SectionCard>
  )
}

function SecurityPolicyCard({ row }: { row: AssetRow }) {
  const policy = (row.securityPolicy as {
    spf?: { detected?: boolean; value?: string }
    dkim?: { detected?: boolean; selectors?: { selector: string; value: string }[] }
    dmarc?: { detected?: boolean; value?: string }
  } | null) ?? null

  const rows = [
    {
      label: "SPF",
      detected: !!policy?.spf?.detected,
      detail: policy?.spf?.value || null,
    },
    {
      label: "DKIM",
      detected: !!policy?.dkim?.detected,
      detail:
        policy?.dkim?.selectors?.map((s) => `${s.selector}: ${s.value}`).join("\n") || null,
    },
    {
      label: "DMARC",
      detected: !!policy?.dmarc?.detected,
      detail: policy?.dmarc?.value || null,
    },
  ]

  return (
    <SectionCard title="Email Security Policy" icon={ShieldCheck} subtitle="SPF, DKIM, and DMARC from enrichment">
      {!policy ? (
        <p className="text-sm text-muted-foreground">No security policy data yet.</p>
      ) : (
        <div className="space-y-3">
          {rows.map((item) => (
            <div key={item.label} className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-foreground">{item.label}</span>
                <Badge
                  variant="outline"
                  className={cn(
                    "h-5 text-[10px]",
                    item.detected
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border/70 text-muted-foreground",
                  )}
                >
                  {item.detected ? "Detected" : "Not found"}
                </Badge>
              </div>
              {item.detail && (
                <pre className="mt-2 max-h-28 overflow-auto whitespace-pre-wrap break-all font-mono text-[11px] text-foreground/85">
                  {item.detail}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  )
}

function WebHostingScanCard({ row }: { row: AssetRow }) {
  const scan = (row.webHostingScan as Record<string, unknown> | null) ?? null
  if (!scan) {
    return (
      <SectionCard title="Web Hosting Activity" icon={Monitor} subtitle="HTTPX / scanner web activity">
        <p className="text-sm text-muted-foreground">No web hosting scan data yet.</p>
      </SectionCard>
    )
  }

  const isWebHosting = scan.is_web_hosting === true
  const results = Array.isArray(scan.results) ? scan.results : []
  const scalarEntries = Object.entries(scan).filter(
    ([key, value]) => key !== "results" && isMeaningfulValue(value) && (typeof value === "string" || typeof value === "number" || typeof value === "boolean"),
  )

  return (
    <SectionCard
      title="Web Hosting Activity"
      icon={Monitor}
      subtitle={isWebHosting ? "Web hosting detected" : "No web hosting signal"}
      headerRight={
        <Badge
          variant="outline"
          className={cn(
            "h-5 text-[10px]",
            isWebHosting ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-border/70 text-muted-foreground",
          )}
        >
          {isWebHosting ? "Hosting" : "Inactive"}
        </Badge>
      }
    >
      <div className="space-y-3">
        {scalarEntries.length > 0 && (
          <div className="space-y-1.5">
            {scalarEntries.map(([key, value]) => (
              <div key={key} className="flex justify-between gap-3 text-xs">
                <span className="text-muted-foreground">{humanizeFieldLabel(key)}</span>
                <span className="max-w-[70%] break-all text-right font-mono text-foreground/90">{String(value)}</span>
              </div>
            ))}
          </div>
        )}
        {results.length > 0 && (
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Results ({results.length})
            </p>
            <div className="max-h-56 space-y-2 overflow-y-auto">
              {results.map((item, index) => (
                <pre
                  key={index}
                  className="overflow-x-auto rounded-lg border border-border/60 bg-muted/20 p-2 font-mono text-[10px] text-foreground/85"
                >
                  {typeof item === "string" ? item : JSON.stringify(item, null, 2)}
                </pre>
              ))}
            </div>
          </div>
        )}
      </div>
    </SectionCard>
  )
}

function RawEnrichmentDataCard({ row }: { row: AssetRow }) {
  const payloads: { label: string; value: unknown }[] = [
    { label: "Complete WHOIS Response", value: row.completeWhoisResponse },
    { label: "Complete DNS Record", value: row.completeDnsRecord },
    { label: "Security Policy", value: row.securityPolicy },
    { label: "Enrichment Tags", value: row.enrichmentTags },
    { label: "Web Hosting Scan", value: row.webHostingScan },
    { label: "Registrant Contact", value: row.registrantContact },
    { label: "Domain Registrar", value: row.domainRegistrar },
    { label: "Scan Metadata", value: row.scanMetadata },
    { label: "Security Reputation", value: row.securityReputation },
  ].filter((item) => item.value != null)

  return (
    <SectionCard title="All Enrichment Payloads" icon={KeyRound} subtitle="Full JSON returned by the backend">
      {payloads.length === 0 ? (
        <p className="text-sm text-muted-foreground">No enrichment payloads stored on this domain yet.</p>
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

type DomainDetailTabId =
  | "overview"
  | "tags"
  | "security"
  | "registration"
  | "dns"
  | "web"
  | "raw"

const DOMAIN_DETAIL_TABS: { id: DomainDetailTabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "tags", label: "Tags" },
  { id: "security", label: "Email Security" },
  { id: "registration", label: "Registration" },
  { id: "dns", label: "DNS" },
  { id: "web", label: "Web Activity" },
  { id: "raw", label: "All Data" },
]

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
        fill: DNS_TYPE_COLORS[type] ?? ASSET_PURPLE.chart1,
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
      <SectionCard title="DNS Record Distribution" icon={ChartPie} compact className="h-full min-h-0">
        <p className="flex min-h-36 items-center justify-center text-xs text-muted-foreground sm:text-sm">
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
      className="h-full min-h-0"
      subtitle={`${totalRecords} record${totalRecords === 1 ? "" : "s"} across ${typesWithRecords} type${typesWithRecords === 1 ? "" : "s"}`}
    >
      <div className="flex min-h-36 w-full min-w-0 flex-1 flex-col items-center justify-center gap-3 py-1 sm:flex-row sm:items-center sm:gap-4">
        <ChartContainer
          config={chartConfig}
          className="aspect-auto h-36 w-full min-w-0 flex-1 sm:h-40 sm:max-h-48"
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
  "bg-[#7c5bc8]",
  "bg-primary",
  "bg-[#8c70d2]",
  "bg-[#362766]",
  "bg-[#a78bfa]",
  "bg-primary",
  "bg-[#a78bfa]",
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
    case "tag":
      return displayOrNull((row as { tagName?: string }).tagName) || displayOrNull(row.tag as string) || "—"
    case "easmScore": {
      const score = (row as { easmAssetScore?: number | null }).easmAssetScore
      return score != null && !Number.isNaN(Number(score)) ? String(score) : "—"
    }
    case "spf": {
      const policy = row.securityPolicy as { spf?: { detected?: boolean } } | null
      return policy?.spf?.detected ? "Detected" : "—"
    }
    case "dmarc": {
      const policy = row.securityPolicy as { dmarc?: { detected?: boolean } } | null
      return policy?.dmarc?.detected ? "Detected" : "—"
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
  { key: "tag", label: "Primary Tag" },
  { key: "risk", label: "Risk" },
  { key: "easmScore", label: "EASM Score" },
  { key: "organization", label: "Organization" },
  { key: "ip", label: "IP Address", mono: true },
  { key: "dnsProvider", label: "DNS Provider", mono: true },
  { key: "tld", label: "TLD" },
  { key: "registrant", label: "Registrant" },
  { key: "spf", label: "SPF" },
  { key: "dmarc", label: "DMARC" },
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

function OverviewMetricTile({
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
  accentClass: string
  onClick?: () => void
}) {
  const TagName = onClick ? "button" : "div"
  return (
    <TagName
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={cn(
        DOMAINS_CARD,
        "flex h-full min-h-0 min-w-0 flex-col p-3.5 text-left transition sm:p-4",
        onClick && "hover:border-primary/40 hover:bg-muted/20",
      )}
    >
      <div className="mb-2.5 flex items-start justify-between gap-2">
        <span className="min-w-0 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border/60 bg-muted/40",
            accentClass,
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">{value}</p>
      {hint && (
        <p className="mt-1 truncate text-[11px] text-muted-foreground" title={hint}>
          {hint}
        </p>
      )}
    </TagName>
  )
}

function AssetCompositionChart({
  ips,
  certificates,
  subdomains,
  dnsTotal,
}: {
  ips: number
  certificates: number
  subdomains: number
  dnsTotal: number
}) {
  const data = useMemo(
    () =>
      [
        { name: "IPs", value: ips, fill: ASSET_PURPLE.chart1 },
        { name: "Certificates", value: certificates, fill: ASSET_PURPLE.chart3 },
        { name: "Subdomains", value: subdomains, fill: ASSET_PURPLE.chart2 },
        { name: "DNS", value: dnsTotal, fill: ASSET_PURPLE.chart5 },
      ].filter((item) => item.value > 0),
    [ips, certificates, subdomains, dnsTotal],
  )

  const total = data.reduce((sum, item) => sum + item.value, 0)
  const chartConfig = useMemo(() => {
    const config: ChartConfig = {}
    data.forEach((item) => {
      config[item.name] = { label: item.name, color: item.fill }
    })
    return config
  }, [data])

  return (
    <SectionCard
      title="Asset Composition"
      icon={ChartPie}
      subtitle={total > 0 ? `${total} linked signals` : "No linked assets yet"}
      compact
      className="h-full min-h-0"
    >
      {total === 0 ? (
        <p className="flex min-h-36 items-center justify-center text-sm text-muted-foreground">
          Enrich this domain to populate composition.
        </p>
      ) : (
        <div className="flex min-h-36 w-full flex-col items-center gap-3 sm:flex-row sm:items-center">
          <ChartContainer
            config={chartConfig}
            className="mx-auto aspect-square h-32 w-32 shrink-0 sm:h-36 sm:w-36 lg:h-40 lg:w-40"
          >
            <PieChart>
              <ChartTooltip content={<ChartTooltipContent nameKey="name" />} />
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius="58%"
                outerRadius="88%"
                paddingAngle={data.length > 1 ? 2 : 0}
                strokeWidth={0}
              >
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
                <Label
                  content={({ viewBox }) => (
                    <ChartCenterLabel
                      viewBox={viewBox as { cx?: number; cy?: number }}
                      primary={String(total)}
                      secondary="assets"
                    />
                  )}
                />
              </Pie>
            </PieChart>
          </ChartContainer>
          <div className="flex w-full min-w-0 flex-1 flex-col gap-1.5">
            {data.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/20 px-2.5 py-1.5 text-xs"
              >
                <span className="inline-flex min-w-0 items-center gap-2 text-foreground/90">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.fill }} />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </SectionCard>
  )
}

function EmailSecurityChart({ row }: { row: AssetRow }) {
  const policy = (row.securityPolicy as {
    spf?: { detected?: boolean }
    dkim?: { detected?: boolean }
    dmarc?: { detected?: boolean }
  } | null) ?? null

  const items = [
    { name: "SPF", detected: !!policy?.spf?.detected, fill: ASSET_PURPLE.chart1 },
    { name: "DKIM", detected: !!policy?.dkim?.detected, fill: ASSET_PURPLE.chart3 },
    { name: "DMARC", detected: !!policy?.dmarc?.detected, fill: ASSET_PURPLE.chart2 },
  ]
  const score = items.filter((i) => i.detected).length
  const pct = Math.round((score / items.length) * 100)

  // Pie ring closes cleanly at 0% and 100% (unlike RadialBar + cornerRadius).
  const ringData = useMemo(() => {
    if (pct >= 100) return [{ name: "covered", value: 100, fill: ASSET_PURPLE.chart3 }]
    if (pct <= 0) return [{ name: "remaining", value: 100, fill: "var(--muted)" }]
    return [
      { name: "covered", value: pct, fill: ASSET_PURPLE.chart3 },
      { name: "remaining", value: 100 - pct, fill: "var(--muted)" },
    ]
  }, [pct])

  const chartConfig: ChartConfig = {
    covered: { label: "Covered", color: ASSET_PURPLE.chart3 },
    remaining: { label: "Remaining", color: "var(--muted)" },
  }

  return (
    <SectionCard
      title="Email Security"
      icon={ShieldCheck}
      subtitle={policy ? `${score} of 3 controls detected` : "No security policy yet"}
      compact
      className="h-full min-h-0"
    >
      <div className="flex min-h-36 w-full flex-col items-center gap-3 sm:flex-row sm:items-center">
        <ChartContainer
          config={chartConfig}
          className="mx-auto aspect-square h-32 w-32 shrink-0 sm:h-36 sm:w-36 lg:h-40 lg:w-40"
        >
          <PieChart>
            <Pie
              data={ringData}
              dataKey="value"
              nameKey="name"
              innerRadius="62%"
              outerRadius="90%"
              startAngle={90}
              endAngle={-270}
              paddingAngle={0}
              strokeWidth={0}
              isAnimationActive={false}
            >
              {ringData.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
              <Label
                content={({ viewBox }) => (
                  <ChartCenterLabel
                    viewBox={viewBox as { cx?: number; cy?: number }}
                    primary={`${pct}%`}
                    secondary="coverage"
                  />
                )}
              />
            </Pie>
          </PieChart>
        </ChartContainer>
        <div className="flex w-full min-w-0 flex-1 flex-col gap-1.5">
          {items.map((item) => (
            <div
              key={item.name}
              className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/20 px-2.5 py-1.5 text-xs"
            >
              <span className="inline-flex min-w-0 items-center gap-2 text-foreground/90">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.fill }} />
                <span className="truncate">{item.name}</span>
              </span>
              <Badge
                variant="outline"
                className={cn(
                  "h-5 shrink-0 text-[10px]",
                  item.detected
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border/70 text-muted-foreground",
                )}
              >
                {item.detected ? "On" : "Off"}
              </Badge>
            </div>
          ))}
        </div>
      </div>
    </SectionCard>
  )
}

function CompactWhoisHighlights({
  row,
  onOpenRegistration,
}: {
  row: AssetRow
  onOpenRegistration: () => void
}) {
  const registrantName = displayOrNull((row as { registrantName?: string }).registrantName)
  const statusDisplay = getDomainStatusDisplay(row)
  const nameservers = arr(row.nameservers).map(String).filter(isMeaningfulValue)
  const whois = (row.completeWhoisResponse as Record<string, unknown> | null) ?? null
  const whoisServer =
    whois && typeof whois.whois_server === "string" ? whois.whois_server : null

  const highlights = [
    { label: "Registrant", value: registrantName ?? "—" },
    { label: "Status", value: statusDisplay ?? "—" },
    { label: "WHOIS Server", value: whoisServer ?? "—" },
    { label: "Name Servers", value: nameservers.length > 0 ? `${nameservers.length} servers` : "—" },
  ]

  return (
    <SectionCard
      title="WHOIS Highlights"
      icon={FileSearch}
      subtitle="Key registration facts"
      compact
      className="h-full min-h-0"
      headerRight={
        <button
          type="button"
          onClick={onOpenRegistration}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
        >
          Full WHOIS
          <ArrowRight className="h-3 w-3" />
        </button>
      }
    >
      <div className="flex h-full min-h-36 flex-col gap-2">
        <div className="space-y-1.5">
          {highlights.map((item) => (
            <div
              key={item.label}
              className="flex min-w-0 items-start justify-between gap-3 rounded-md px-1 py-1.5"
            >
              <span className="shrink-0 text-[11px] font-medium text-muted-foreground">{item.label}</span>
              <span
                className={cn(
                  "min-w-0 max-w-[70%] break-words text-right text-xs font-medium text-foreground/90",
                  item.label === "Status" && item.value === "Active" && "text-emerald-400",
                )}
              >
                {item.value}
              </span>
            </div>
          ))}
        </div>
        {nameservers.length > 0 && (
          <div className="mt-auto rounded-lg border border-border/50 bg-muted/10 px-3 py-2">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Primary NS
            </p>
            <p className="truncate font-mono text-[11px] text-foreground/85" title={nameservers.join(", ")}>
              {nameservers[0]}
              {nameservers.length > 1 ? ` · +${nameservers.length - 1} more` : ""}
            </p>
          </div>
        )}
      </div>
    </SectionCard>
  )
}

function DomainOverviewPanel({
  row,
  allIps,
  primaryIp,
  certificatesCount,
  subdomainsCount,
  onQuickFilterNavigate,
  onOpenTab,
}: {
  row: AssetRow
  allIps: string[]
  primaryIp?: string | null
  certificatesCount: number
  subdomainsCount: number
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
  onOpenTab: (tab: DomainDetailTabId) => void
}) {
  const dnsData = useMemo(() => buildDnsData(row), [row])
  const dnsTotal = ALL_DNS_TABS.reduce((sum, type) => sum + (dnsData[type]?.length ?? 0), 0)
  const webHostingScan = (row.webHostingScan as { is_web_hosting?: boolean } | null) ?? null
  const isWebHosting = webHostingScan?.is_web_hosting === true
  const scanStatus = displayOrNull(row.scanStatus as string)

  return (
    <div className="w-full min-w-0 space-y-3 sm:space-y-4">
      {/* Counts not already shown in the domain hero (IP, EASM, tags, TLD, etc.) */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <OverviewMetricTile
          label="Certificates"
          value={certificatesCount}
          hint="Linked refs"
          icon={Shield}
          accentClass="text-primary"
          onClick={() => onOpenTab("registration")}
        />
        <OverviewMetricTile
          label="Subdomains"
          value={subdomainsCount}
          hint="Stored refs"
          icon={Link2}
          accentClass="text-primary"
        />
        <OverviewMetricTile
          label="DNS Records"
          value={dnsTotal}
          hint="NS / MX / TXT / A"
          icon={Globe}
          accentClass="text-primary"
          onClick={() => onOpenTab("dns")}
        />
        <OverviewMetricTile
          label="Web Hosting"
          value={webHostingScan == null ? "—" : isWebHosting ? "Yes" : "No"}
          hint={scanStatus ? `Scan: ${scanStatus}` : "From enrichment"}
          icon={Monitor}
          accentClass="text-chart-4"
          onClick={() => onOpenTab("web")}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2 lg:items-stretch">
        <DnsDistributionCard row={row} />
        <AssetCompositionChart
          ips={allIps.length}
          certificates={certificatesCount}
          subdomains={subdomainsCount}
          dnsTotal={dnsTotal}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-3 lg:items-stretch">
        <EmailSecurityChart row={row} />
        <RelatedAssetsCard
          allIps={allIps}
          primaryIp={primaryIp}
          onQuickFilterNavigate={onQuickFilterNavigate}
        />
        <CompactWhoisHighlights row={row} onOpenRegistration={() => onOpenTab("registration")} />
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
  onEnrichDomain,
  isEnriching,
  enrichingDomainName,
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
  onEnrichDomain?: (domainName: string, rowOrganizationId?: number) => void
  isEnriching?: boolean
  enrichingDomainName?: string | null
  router: ReturnType<typeof useRouter>
}) {
  const [activeTab, setActiveTab] = useState<DomainDetailTabId>("overview")
  const ipAddress = displayOrNull(row.ipAddress)
  const associatedIps = arr(row.associatedIps)
    .map((ip) => (typeof ip === "string" ? ip : String((ip as { ip_address?: string }).ip_address || ip)))
    .filter(isMeaningfulValue)
  const allIps = [...new Set([...(ipAddress ? [ipAddress] : []), ...associatedIps])]
  const certificates = arr(row.certificates)
  const subdomains = arr(row.subdomains)

  const rowOrganizationId =
    (row as { organizationId?: number }).organizationId ??
    ((row as { orgId?: number }).orgId != null ? Number((row as { orgId?: number }).orgId) : undefined)

  // Reset to overview when switching focused domain
  useEffect(() => {
    setActiveTab("overview")
  }, [row.id])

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
        onEnrichDomain={onEnrichDomain}
        isEnriching={isEnriching}
        enrichingDomainName={enrichingDomainName}
        router={router}
        rowOrganizationId={rowOrganizationId}
      />

      <div className={cn(DOMAINS_CARD, "p-2 sm:p-2.5")}>
        <div className="flex gap-1 overflow-x-auto pb-0.5">
          {DOMAIN_DETAIL_TABS.map((tab) => (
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
        <DomainOverviewPanel
          row={row}
          allIps={allIps}
          primaryIp={ipAddress}
          certificatesCount={certificates.length}
          subdomainsCount={subdomains.length}
          onQuickFilterNavigate={onQuickFilterNavigate}
          onOpenTab={setActiveTab}
        />
      )}

      {activeTab === "tags" && <TagsEnrichmentCard row={row} />}

      {activeTab === "security" && <SecurityPolicyCard row={row} />}

      {activeTab === "registration" && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <RegistrationDetailsCard row={row} />
          <WhoisSnapshotCard row={row} />
        </div>
      )}

      {activeTab === "dns" && (
        <div className="grid grid-cols-1 gap-2 sm:gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-4">
          <DnsRecordsCard row={row} />
          <DnsDistributionCard row={row} />
        </div>
      )}

      {activeTab === "web" && <WebHostingScanCard row={row} />}

      {activeTab === "raw" && <RawEnrichmentDataCard row={row} />}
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
  onEnrichDomain?: (domainName: string, rowOrganizationId?: number) => void
  isEnriching?: boolean
  enrichingDomainName?: string | null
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
    onEnrichDomain,
    isEnriching,
    enrichingDomainName,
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
          onEnrichDomain={onEnrichDomain}
          isEnriching={isEnriching}
          enrichingDomainName={enrichingDomainName}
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
      <div className="flex w-full min-w-0 flex-col gap-4 md:flex-row md:items-start">
        <DomainsMainPanel className="min-w-0 flex-1" />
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
    <div className="flex w-full min-w-0 flex-col gap-4 md:flex-row md:items-start">
      <div className="min-w-0 flex-1 space-y-4">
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
