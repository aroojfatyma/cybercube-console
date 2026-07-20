"use client"

import React, { createContext, useCallback, useContext, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Layers,
  Network,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react"
import type { AssetRow } from "@/app/cubesight/(cubesight-app)/assets/page"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { ASSET_CARD_CLASS } from "@/components/cubesight/assets/domains-layout"
import {
  CertHeroCard,
  CertsEmptyState,
  CertsFilterBar,
  CertsSwitchSidebar,
  CertsTlsInsights,
  CertsTopBar,
  CertSummaryCard,
  getCertAssociatedDomains,
  getCertAssociatedHostnames,
  getCertCipher,
  getCertDiscoverySources,
  getCertExpiryLabel,
  getCertFingerprint,
  getCertIsSelfSigned,
  getCertIssuer,
  getCertSanDns,
  getCertSerial,
  getCertSignature,
  getCertTlsVersion,
  getCertValidationType,
  truncateFingerprint,
  type CertSwitchFilterDef,
} from "@/components/cubesight/assets/certificates-layout"

type CertViewMode = "summary" | "comparison"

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

const CERT_COMPARISON_CHIP_COLORS = [
  "bg-[#7c5bc8]",
  "bg-primary",
  "bg-[#8c70d2]",
  "bg-[#362766]",
  "bg-[#a78bfa]",
]

const CERT_COMPARISON_FIELDS: { key: string; label: string; mono?: boolean }[] = [
  { key: "status", label: "Status" },
  { key: "issuer", label: "Issuer" },
  { key: "validation", label: "Validation" },
  { key: "validFrom", label: "Valid From" },
  { key: "validTo", label: "Valid To" },
  { key: "expiry", label: "Expiry" },
  { key: "selfSigned", label: "Self-signed" },
  { key: "fingerprint", label: "Fingerprint", mono: true },
  { key: "serial", label: "Serial", mono: true },
  { key: "signature", label: "Signature" },
  { key: "tls", label: "TLS Version" },
  { key: "cipher", label: "Cipher" },
  { key: "sans", label: "SAN Count" },
  { key: "risk", label: "Risk" },
]

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

function displayOrDash(value: unknown): string {
  const text = str(value)
  return text || "—"
}

function certComparisonValue(row: AssetRow, key: string): string {
  switch (key) {
    case "status":
      return str(row.status) || "—"
    case "issuer":
      return getCertIssuer(row)
    case "validation":
      return getCertValidationType(row) || "—"
    case "validFrom":
      return str((row as { validFrom?: string }).validFrom) || "—"
    case "validTo":
      return str((row as { validTo?: string }).validTo) || str((row as { expiry?: string }).expiry) || "—"
    case "expiry":
      return getCertExpiryLabel(row)
    case "selfSigned": {
      const value = getCertIsSelfSigned(row)
      return value == null ? "—" : value ? "Yes" : "No"
    }
    case "fingerprint":
      return truncateFingerprint(getCertFingerprint(row), 12, 10)
    case "serial":
      return getCertSerial(row) || "—"
    case "signature":
      return getCertSignature(row)
    case "tls":
      return getCertTlsVersion(row)
    case "cipher":
      return getCertCipher(row)
    case "sans": {
      const count = getCertSanDns(row).length
      return count > 0 ? String(count) : "—"
    }
    case "risk":
      return str(row.risk) || "—"
    default:
      return "—"
  }
}

function CertsComparisonPanel({ rows }: { rows: AssetRow[] }) {
  if (rows.length < 2) {
    return (
      <div className={cn(ASSET_CARD_CLASS, "py-12 text-center")}>
        <p className="text-sm font-medium text-foreground">Need at least two certificates to compare</p>
        <p className="mt-1 text-xs text-muted-foreground">Select at least two certificates in the switch panel.</p>
      </div>
    )
  }

  return (
    <div className={cn(ASSET_CARD_CLASS, "overflow-hidden")}>
      <div className="border-b border-border/70 px-4 py-3 sm:px-5">
        <h3 className="text-sm font-semibold text-foreground">Certificate comparison</h3>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Side-by-side view of {rows.length} selected certificate{rows.length === 1 ? "" : "s"}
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
                        CERT_COMPARISON_CHIP_COLORS[index % CERT_COMPARISON_CHIP_COLORS.length],
                      )}
                    />
                    <span className="truncate font-mono">{row.name}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CERT_COMPARISON_FIELDS.map((field) => {
              const values = rows.map((row) => certComparisonValue(row, field.key))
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
                          highlight && "bg-chart-4/5",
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
              "flex shrink-0 items-center justify-center rounded-md bg-chart-4/15",
              compact ? "h-6 w-6 sm:h-7 sm:w-7" : "h-7 w-7",
            )}
          >
            <Icon className={cn("text-chart-4", compact ? "h-3 w-3 sm:h-3.5 sm:w-3.5" : "h-3.5 w-3.5")} />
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
        onClick && "hover:border-primary/40 hover:bg-muted/20",
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <Icon className={cn("h-3.5 w-3.5", accentClass ?? "text-chart-4")} />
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
              className={cn("max-w-[65%] text-right text-xs text-chart-4 hover:underline", line.mono && "font-mono")}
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

type CertDetailTabId = "overview" | "identity" | "crypto" | "sans" | "security" | "raw"

const CERT_DETAIL_TABS: { id: CertDetailTabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "identity", label: "Identity" },
  { id: "crypto", label: "Crypto" },
  { id: "sans", label: "Names" },
  { id: "security", label: "Security" },
  { id: "raw", label: "All Data" },
]

function CertOverviewPanel({
  row,
  onOpenTab,
}: {
  row: AssetRow
  onOpenTab: (tab: CertDetailTabId) => void
}) {
  const sanCount = getCertSanDns(row).length
  const validation = getCertValidationType(row)

  return (
    <div className="w-full min-w-0 space-y-3 sm:space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <MetricTile
          label="Status"
          value={str(row.status) || "—"}
          hint={getCertExpiryLabel(row)}
          icon={ShieldCheck}
          accentClass="text-chart-4"
          onClick={() => onOpenTab("security")}
        />
        <MetricTile
          label="Validation"
          value={validation || "—"}
          hint={getCertIsSelfSigned(row) === true ? "Self-signed" : "CA-signed"}
          icon={KeyRound}
          accentClass="text-primary"
          onClick={() => onOpenTab("identity")}
        />
        <MetricTile
          label="SAN names"
          value={sanCount}
          hint="Subject alternative names"
          icon={Network}
          accentClass="text-primary"
          onClick={() => onOpenTab("sans")}
        />
        <MetricTile
          label="TLS"
          value={getCertTlsVersion(row)}
          hint={getCertCipher(row)}
          icon={ShieldAlert}
          accentClass="text-chart-3"
          onClick={() => onOpenTab("crypto")}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <SectionCard title="Subject & Issuer" subtitle="From enrich certificate payload" icon={ShieldCheck} compact>
          <DetailLines
            lines={[
              { label: "Subject CN", value: row.name || "—", mono: true },
              {
                label: "Subject Org",
                value: str((row as { subjectOrg?: string }).subjectOrg) || "—",
              },
              { label: "Issuer CN", value: getCertIssuer(row) },
              {
                label: "Issuer Org",
                value: str((row as { issuerOrg?: string }).issuerOrg) || "—",
              },
            ]}
          />
        </SectionCard>
        <SectionCard title="Validity" subtitle="Lifecycle from enrich dates" icon={Layers} compact>
          <DetailLines
            lines={[
              { label: "Valid From", value: str((row as { validFrom?: string }).validFrom) || "—" },
              {
                label: "Valid To",
                value: str((row as { validTo?: string }).validTo) || str((row as { expiry?: string }).expiry) || "—",
              },
              { label: "Expiry", value: getCertExpiryLabel(row) },
              { label: "First Seen", value: str((row as { firstSeen?: string }).firstSeen) || "—" },
              { label: "Last Seen", value: str(row.lastSeen) || "—" },
            ]}
          />
        </SectionCard>
      </div>
    </div>
  )
}

function CertIdentityPanel({ row }: { row: AssetRow }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="Subject" icon={ShieldCheck} compact>
        <DetailLines
          lines={[
            { label: "Common Name", value: row.name || "—", mono: true },
            { label: "Organization", value: str((row as { subjectOrg?: string }).subjectOrg) || "—" },
            { label: "Country", value: str((row as { subjectCountry?: string }).subjectCountry) || "—" },
            { label: "Validation", value: getCertValidationType(row) || "—" },
          ]}
        />
      </SectionCard>
      <SectionCard title="Issuer" icon={KeyRound} compact>
        <DetailLines
          lines={[
            { label: "Common Name", value: getCertIssuer(row) },
            { label: "Organization", value: str((row as { issuerOrg?: string }).issuerOrg) || "—" },
            { label: "Country", value: str((row as { issuerCountry?: string }).issuerCountry) || "—" },
            {
              label: "Self-signed",
              value:
                getCertIsSelfSigned(row) == null ? "—" : getCertIsSelfSigned(row) ? "Yes" : "No",
            },
          ]}
        />
      </SectionCard>
    </div>
  )
}

function CertCryptoPanel({ row }: { row: AssetRow }) {
  const fingerprint = getCertFingerprint(row)
  const md5 = str((row as { fingerprintMd5?: string }).fingerprintMd5)
  const sha1 = str((row as { fingerprintSha1?: string }).fingerprintSha1)
  const jarm = str((row as { fingerprintJarm?: string }).fingerprintJarm)
  const supported = arrSafe((row as { supportedTlsVersions?: unknown }).supportedTlsVersions)

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="Cryptography" icon={ShieldAlert} compact>
        <DetailLines
          lines={[
            { label: "Signature Algorithm", value: getCertSignature(row) },
            { label: "Cipher", value: getCertCipher(row) },
            { label: "TLS Version", value: getCertTlsVersion(row) },
            { label: "Serial Number", value: getCertSerial(row) || "—", mono: true },
          ]}
        />
        {supported.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {supported.map((version) => (
              <Badge key={version} variant="outline" className="h-6 border-primary/35 bg-primary/10 text-[11px]">
                {version}
              </Badge>
            ))}
          </div>
        )}
      </SectionCard>
      <SectionCard title="Fingerprints" subtitle="From enrich normalized_data" icon={KeyRound} compact>
        <div className="space-y-3">
          {fingerprint ? (
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">SHA-256</p>
              <p className="break-all font-mono text-[11px] text-foreground/85">{fingerprint}</p>
            </div>
          ) : null}
          {sha1 ? (
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">SHA-1</p>
              <p className="break-all font-mono text-[11px] text-foreground/85">{sha1}</p>
            </div>
          ) : null}
          {md5 ? (
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">MD5</p>
              <p className="break-all font-mono text-[11px] text-foreground/85">{md5}</p>
            </div>
          ) : null}
          {jarm ? (
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">JARM</p>
              <p className="break-all font-mono text-[11px] text-foreground/85">{jarm}</p>
            </div>
          ) : null}
          {!fingerprint && !sha1 && !md5 && !jarm && (
            <p className="text-sm text-muted-foreground">No fingerprint data in enrich response.</p>
          )}
        </div>
      </SectionCard>
    </div>
  )
}

function arrSafe(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((entry) => String(entry).trim()).filter(Boolean)
}

function CertSansPanel({
  row,
  onQuickFilterNavigate,
}: {
  row: AssetRow
  onQuickFilterNavigate: (targetType: AssetTypeId, filterKey: string, value: string) => void
}) {
  const sans = getCertSanDns(row)
  const domains = getCertAssociatedDomains(row)
  const hostnames = getCertAssociatedHostnames(row)
  const sources = getCertDiscoverySources(row)

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
      <SectionCard title="SAN DNS" subtitle="Subject alternative names" icon={Network} compact>
        {sans.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {sans.map((name) => (
              <Badge
                key={name}
                variant="outline"
                className="h-7 max-w-full truncate border-border/70 bg-muted/20 px-2.5 font-mono text-[11px]"
              >
                {name}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No SAN DNS names in enrich response.</p>
        )}
      </SectionCard>
      <SectionCard title="Related names & sources" icon={Layers} compact>
        <div className="space-y-3">
          {hostnames.length > 0 && (
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Associated hostnames
              </p>
              <div className="flex flex-col gap-1.5">
                {hostnames.slice(0, 8).map((hostname) => (
                  <button
                    key={hostname}
                    type="button"
                    onClick={() => onQuickFilterNavigate("hosts", "hostname", hostname)}
                    className="group flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-left text-xs transition hover:border-primary/40"
                  >
                    <span className="truncate font-mono">{hostname}</span>
                    <ArrowRight className="h-3 w-3 text-chart-4 opacity-60" />
                  </button>
                ))}
              </div>
            </div>
          )}
          {domains.length > 0 && hostnames.length === 0 && (
            <div className="flex flex-wrap gap-1.5">
              {domains.slice(0, 12).map((domain) => (
                <Badge key={domain} variant="outline" className="h-6 max-w-full truncate font-mono text-[11px]">
                  {domain}
                </Badge>
              ))}
            </div>
          )}
          {sources.length > 0 && (
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Discovery sources
              </p>
              <div className="flex flex-wrap gap-1.5">
                {sources.map((source) => (
                  <Badge
                    key={source}
                    variant="outline"
                    className="h-6 border-primary/35 bg-primary/10 px-2 text-[11px] text-chart-4"
                  >
                    {source}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {sans.length === 0 && domains.length === 0 && hostnames.length === 0 && sources.length === 0 && (
            <p className="text-sm text-muted-foreground">No related names or discovery sources recorded.</p>
          )}
        </div>
      </SectionCard>
    </div>
  )
}

function CertSecurityPanel({ row }: { row: AssetRow }) {
  const indicators = Array.isArray(row.detail?.riskIndicators) ? row.detail.riskIndicators : []
  const status = str(row.status)
  const selfSigned = getCertIsSelfSigned(row)
  const checks = [
    {
      label: status === "Valid" ? "Certificate is currently valid" : `Status: ${status || "Unknown"}`,
      ok: status === "Valid",
    },
    {
      label:
        selfSigned === true
          ? "Certificate is self-signed"
          : selfSigned === false
            ? "Certificate is CA-signed"
            : "Self-signed status unknown",
      ok: selfSigned === false,
    },
    {
      label: getCertFingerprint(row) ? "SHA-256 fingerprint present" : "No SHA-256 fingerprint",
      ok: Boolean(getCertFingerprint(row)),
    },
    {
      label: getCertValidationType(row)
        ? `Validation type: ${getCertValidationType(row)}`
        : "Validation type unknown",
      ok: Boolean(getCertValidationType(row)),
    },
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
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              )}
              <span className="text-xs leading-relaxed text-foreground/90">{check.label}</span>
            </div>
          ))}
        </div>
      </SectionCard>
      <SectionCard title="Risk Indicators" icon={ShieldAlert} compact>
        {indicators.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {indicators.map((item, idx) => {
              const label = typeof item === "string" ? item : String(item)
              return (
                <Badge
                  key={`${label}-${idx}`}
                  variant="outline"
                  className="border-primary/40 bg-primary/10 text-sm font-normal text-chart-4"
                >
                  {label}
                </Badge>
              )
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No risk indicators from enrich response.</p>
        )}
      </SectionCard>
    </div>
  )
}

function CertRawPanel({ row }: { row: AssetRow }) {
  const payloads = [
    { label: "Metadata", value: row.detail?.metadata },
    { label: "Relationships", value: row.detail?.relationships },
    { label: "Timeline", value: row.detail?.timeline },
    { label: "Risk Indicators", value: row.detail?.riskIndicators },
    { label: "Normalized Data", value: (row as { normalizedData?: unknown }).normalizedData },
    { label: "Discovery Sources", value: (row as { discoverySources?: unknown }).discoverySources },
    { label: "SAN DNS", value: (row as { sanDns?: unknown }).sanDns },
  ].filter((item) => item.value != null && item.value !== "")

  return (
    <SectionCard title="All Enrichment Payloads" subtitle="Full enrich response for this certificate" icon={Layers} compact>
      {payloads.length === 0 ? (
        <p className="text-sm text-muted-foreground">No enrichment payloads stored on this certificate yet.</p>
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

export type CertDetailViewProps = {
  row: AssetRow
  onQuickFilterNavigate?: (targetType: AssetTypeId, filterKey: string, value: string) => void
  canEdit?: boolean
  canDelete?: boolean
  canRequestRemoval?: boolean
  onDeleteClick?: (assetId: string, assetName: string) => void
  onRequestRemovalClick?: (assetId: string, assetName: string, rowOrganizationId?: number) => void
  router?: ReturnType<typeof useRouter>
}

export function CertDetailView({
  row,
  onQuickFilterNavigate,
  canEdit = false,
  canDelete = false,
  canRequestRemoval = false,
  onDeleteClick,
  onRequestRemovalClick,
  router: routerProp,
}: CertDetailViewProps) {
  const router = useRouter()
  const resolvedRouter = routerProp ?? router
  const [activeTab, setActiveTab] = useState<CertDetailTabId>("overview")
  const [tabCertId, setTabCertId] = useState(row.id)
  if (tabCertId !== row.id) {
    setTabCertId(row.id)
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
      <CertHeroCard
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
          {CERT_DETAIL_TABS.map((tab) => (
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

      {activeTab === "overview" && <CertOverviewPanel row={row} onOpenTab={setActiveTab} />}
      {activeTab === "identity" && <CertIdentityPanel row={row} />}
      {activeTab === "crypto" && <CertCryptoPanel row={row} />}
      {activeTab === "sans" && <CertSansPanel row={row} onQuickFilterNavigate={navigate} />}
      {activeTab === "security" && <CertSecurityPanel row={row} />}
      {activeTab === "raw" && <CertRawPanel row={row} />}
    </div>
  )
}

export type CertificatesViewProps = {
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
  switchFilters?: CertSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  children?: React.ReactNode
}

type CertificatesViewContextValue = {
  pageRows: AssetRow[]
  switchRows: AssetRow[]
  compareRows: AssetRow[]
  totalCount: number
  inventoryCount: number
  filteredCount: number
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  viewMode: CertViewMode
  setViewMode: (mode: CertViewMode) => void
  selectedCompareIds: Set<string>
  toggleCompareSelection: (id: string) => void
  clearCompareSelection: () => void
  switchFilters?: CertSwitchFilterDef[]
  contextFilters?: Record<string, string[]>
  onContextFilterChange?: (key: string, values: string[]) => void
  onClearContextFilters?: () => void
  searchQuery?: string
  onSearchQueryChange?: (value: string) => void
  searchPlaceholder?: string
  hasFilters?: boolean
}

const CertificatesViewContext = createContext<CertificatesViewContextValue | null>(null)

function useCertificatesViewContext() {
  const ctx = useContext(CertificatesViewContext)
  if (!ctx) throw new Error("Certificates view components must be used within CertificatesViewProvider")
  return ctx
}

function useCertificatesViewModel(props: CertificatesViewProps): CertificatesViewContextValue | null {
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
  const [viewMode, setViewMode] = useState<CertViewMode>("summary")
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

export function CertificatesViewProvider({
  children,
  ...props
}: CertificatesViewProps & { children: React.ReactNode }) {
  const vm = useCertificatesViewModel(props)
  if (!vm) {
    return <CertsEmptyState hasFilters={props.hasFilters} />
  }
  return <CertificatesViewContext.Provider value={vm}>{children}</CertificatesViewContext.Provider>
}

export function CertificatesMainPanel({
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
  } = useCertificatesViewContext()

  const showingFiltered = Boolean(hasFilters) && filteredCount !== totalCount
  const canCompare = compareRows.length >= 2

  return (
    <div className={cn("min-w-0 space-y-4", className)}>
      <CertsTopBar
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
        <CertsComparisonPanel rows={compareRows} />
      ) : (
        <>
          <CertsTlsInsights rows={switchRows} />
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {pageRows.length} certificate{pageRows.length === 1 ? "" : "s"} on this page
              {showingFiltered ? ` · ${filteredCount} match filters` : ""}
            </p>
            <CertsFilterBar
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
              <p className="text-sm font-medium text-foreground">No certificates match this view</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Adjust filters, search, or clear them to see more results.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {pageRows.map((row) => (
                <CertSummaryCard
                  key={row.id}
                  row={row}
                  href={`/cubesight/assets/certificates/${row.id}`}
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

export function CertificatesSwitchPanel({ className }: { className?: string }) {
  const {
    switchRows,
    inventoryCount,
    sidebarOpen,
    setSidebarOpen,
    setViewMode,
    selectedCompareIds,
    toggleCompareSelection,
    clearCompareSelection,
  } = useCertificatesViewContext()

  if (!sidebarOpen || inventoryCount === 0) return null

  return (
    <aside
      className={cn(
        "w-full shrink-0 md:w-[280px] md:min-w-[280px] md:max-w-[280px] md:sticky md:top-4 md:self-start",
        className,
      )}
    >
      <CertsSwitchSidebar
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

export function CertificatesViewGrid({
  children,
  className,
}: {
  children?: React.ReactNode
  className?: string
}) {
  const { sidebarOpen, inventoryCount } = useCertificatesViewContext()
  const showSidebar = sidebarOpen && inventoryCount > 0

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 md:items-start",
        showSidebar ? "md:grid-cols-[minmax(0,1fr)_280px]" : "md:grid-cols-1",
        className,
      )}
    >
      <CertificatesMainPanel>{children}</CertificatesMainPanel>
      <CertificatesSwitchPanel />
    </div>
  )
}

export function CertificatesView(props: CertificatesViewProps) {
  const { children, className, ...rest } = props
  return (
    <CertificatesViewProvider {...rest}>
      <CertificatesViewGrid className={className}>{children}</CertificatesViewGrid>
    </CertificatesViewProvider>
  )
}

export function CertificatesViewSkeleton({ cardCount = 5 }: { cardCount?: number }) {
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
