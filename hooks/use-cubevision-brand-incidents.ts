"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { Organization } from "@/hooks/use-organizations"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"

export type BrandIncidentStatus = "Awaiting Feedback" | "In Progress" | "Resolved"
export type BrandIncidentSeverity = "Critical" | "High" | "Medium" | "Low"
export type BrandIncidentType = string

export type BrandIncident = {
  id: string
  organizationId: string
  organizationNumericId?: number
  entity: string
  type: BrandIncidentType
  title: string
  summary: string
  url: string
  infrastructureProvider: string
  platform: string
  platformSource: string
  platformSourceLabel?: string
  platformIconUrl?: string
  source: string
  severity: BrandIncidentSeverity
  status: BrandIncidentStatus
  rawStatus: string
  detectedAt: string
  added: string
  modified: string
  indicator: string
  tags: string[]
  screenshots: string[]
  attachments: string[]
}

type UseCubeVisionBrandIncidentsInput = {
  entityIds: number[]
  organizations: Organization[]
  enabled: boolean
}

const PLACEHOLDER_INFRASTRUCTURE_PROVIDERS = [
  "GoDaddy",
  "Hostinger",
  "Namecheap",
  "Cloudflare",
  "DigitalOcean",
  "AWS",
  "Google Cloud",
  "Hetzner",
  "OVHcloud",
  "Bluehost",
]

const WORKSPACE_TYPE_LABEL_BY_KEY: Record<string, string> = {
  "brand impersonation": "Brand Impersonation",
  "brand-impersonation": "Brand Impersonation",
  brand_impersonation: "Brand Impersonation",
  "bogus site": "Bogus Sites",
  "bogus sites": "Bogus Sites",
  "bogus-site": "Bogus Sites",
  "bogus-sites": "Bogus Sites",
  bogus_site: "Bogus Sites",
  bogus_sites: "Bogus Sites",
  "clone site": "Clone Site",
  "clone-site": "Clone Site",
  clone_site: "Clone Site",
  "email fraud": "Email Fraud",
  "email-fraud": "Email Fraud",
  email_fraud: "Email Fraud",
  "exposed buckets": "Exposed Buckets",
  "exposed bucket": "Exposed Buckets",
  "exposed-bucket": "Exposed Buckets",
  "exposed-buckets": "Exposed Buckets",
  exposed_bucket: "Exposed Buckets",
  exposed_buckets: "Exposed Buckets",
  "exposed docs": "Exposed Docs",
  "exposed doc": "Exposed Docs",
  "exposed-doc": "Exposed Docs",
  "exposed-docs": "Exposed Docs",
  exposed_doc: "Exposed Docs",
  exposed_docs: "Exposed Docs",
  "exposed emails": "Exposed Emails",
  "exposed email": "Exposed Emails",
  "exposed-email": "Exposed Emails",
  "exposed-emails": "Exposed Emails",
  exposed_email: "Exposed Emails",
  exposed_emails: "Exposed Emails",
  "exposed pastes": "Exposed Pastes",
  "exposed paste": "Exposed Pastes",
  "exposed-paste": "Exposed Pastes",
  "exposed-pastes": "Exposed Pastes",
  exposed_paste: "Exposed Pastes",
  exposed_pastes: "Exposed Pastes",
  "exposed repositories": "Exposed Repositories",
  "exposed repository": "Exposed Repositories",
  "exposed repo": "Exposed Repositories",
  "exposed-repository": "Exposed Repositories",
  "exposed-repo": "Exposed Repositories",
  "exposed-repositories": "Exposed Repositories",
  "exposed-repos": "Exposed Repositories",
  exposed_repository: "Exposed Repositories",
  exposed_repo: "Exposed Repositories",
  exposed_repositories: "Exposed Repositories",
  exposed_repos: "Exposed Repositories",
  "exposed tokens": "Exposed Tokens",
  "exposed token": "Exposed Tokens",
  "exposed-token": "Exposed Tokens",
  "exposed-tokens": "Exposed Tokens",
  exposed_token: "Exposed Tokens",
  exposed_tokens: "Exposed Tokens",
  "fake hiring": "Fake Hiring",
  "fake-hiring": "Fake Hiring",
  fake_hiring: "Fake Hiring",
  "fake location": "Fake Locations",
  "fake locations": "Fake Locations",
  "fake-location": "Fake Locations",
  "fake-locations": "Fake Locations",
  fake_location: "Fake Locations",
  fake_locations: "Fake Locations",
  "fake survey": "Fake Survey",
  "fake-survey": "Fake Survey",
  fake_survey: "Fake Survey",
  "google ads": "Google Ads",
  "google ad": "Google Ads",
  "google-ad": "Google Ads",
  "google-ads": "Google Ads",
  google_ad: "Google Ads",
  google_ads: "Google Ads",
  "impersonated domain": "Impersonated Domain",
  "impersonated-domain": "Impersonated Domain",
  impersonated_domain: "Impersonated Domain",
  "lead generation": "Lead Generation",
  "lead-generation": "Lead Generation",
  lead_generation: "Lead Generation",
  malware: "Malware",
  "malicious redirect": "Malicious Redirect",
  "malicious-redirect": "Malicious Redirect",
  malicious_redirect: "Malicious Redirect",
  phishing: "Phishing",
  "rogue app": "Rogue App",
  "rogue-app": "Rogue App",
  rogue_app: "Rogue App",
  "rogue apps": "Rogue Apps",
  "rogue-apps": "Rogue Apps",
  rogue_apps: "Rogue Apps",
  "social media ads": "Social Media Ads",
  "social media ad": "Social Media Ads",
  "social-media-ad": "Social Media Ads",
  "social-media-ads": "Social Media Ads",
  social_media_ad: "Social Media Ads",
  social_media_ads: "Social Media Ads",
  "vvip impersonation": "VVIP Impersonation",
  "vvip-impersonation": "VVIP Impersonation",
  vvip_impersonation: "VVIP Impersonation",
}

function extractPaginatedThreats<T>(response: { data?: T[] | { data?: T[]; total?: number }; total?: number }) {
  const items = extractArrayData(response as { data?: T[] })
  const wrappedTotal =
    response.data && typeof response.data === "object" && !Array.isArray(response.data)
      ? Number((response.data as { total?: number }).total)
      : NaN
  const directTotal = Number(response.total)
  const total = Number.isFinite(directTotal)
    ? directTotal
    : Number.isFinite(wrappedTotal)
      ? wrappedTotal
      : items.length

  return { items, total }
}

function getSafeDate(threat: Record<string, unknown>, ...fieldNames: string[]): string {
  for (const fieldName of fieldNames) {
    const value = threat[fieldName]
    if (!value) continue

    const date = new Date(String(value))
    if (!Number.isNaN(date.getTime()) && date.getTime() !== 0) {
      return date.toISOString()
    }
  }

  return new Date().toISOString()
}

function normalizeSeverity(value: unknown): BrandIncidentSeverity {
  const normalized = String(value || "").trim().toLowerCase()
  if (normalized === "critical") return "Critical"
  if (normalized === "high") return "High"
  if (normalized === "low") return "Low"
  return "Medium"
}

function normalizeStatus(value: unknown): BrandIncidentStatus {
  const normalized = String(value || "").trim().toLowerCase()
  if (
    normalized.includes("resolved") ||
    normalized.includes("closed") ||
    normalized.includes("completed")
  ) {
    return "Resolved"
  }
  if (normalized.includes("progress") || normalized.includes("investigat")) {
    return "In Progress"
  }
  return "Awaiting Feedback"
}

function normalizeRawStatus(value: unknown): string {
  const normalized = String(value || "").trim()
  return normalized || "awaiting feedback"
}

function toTitleCaseLabel(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim()
    .split(/\s+/)
    .map((word) => {
      const lower = word.toLowerCase()
      if (lower === "vvip") return "VVIP"
      if (lower === "url") return "URL"
      if (lower === "ip") return "IP"
      if (lower === "bec") return "BEC"
      return lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join(" ")
}

function normalizeIncidentType(value: unknown): BrandIncidentType {
  const raw = String(value || "").trim()
  if (!raw) return "Unknown Type"

  const key = raw.toLowerCase()
  return WORKSPACE_TYPE_LABEL_BY_KEY[key] ?? toTitleCaseLabel(raw)
}

function resolveThreatIndicator(threat: Record<string, unknown>): string {
  const candidates = [
    threat.url,
    threat.domain,
    threat.adUrl,
    threat.pasteUrl,
    threat.sourceUrl,
    threat.emailAddress,
  ]

  return candidates
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .find(Boolean) ?? ""
}

function resolvePlatform(threat: Record<string, unknown>, indicator: string): string {
  const platform = [
    threat.platformSourceLabel,
    threat.platform_source_label,
    threat.platformSource,
    threat.platform_source,
    threat.platform,
  ]
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .find(Boolean)

  if (platform) return platform

  if (indicator) {
    try {
      return new URL(indicator.startsWith("http") ? indicator : `https://${indicator}`).hostname
    } catch {
      return indicator
    }
  }

  return "Unknown Platform"
}

function resolvePlatformSource(threat: Record<string, unknown>): string {
  return [threat.platformSource, threat.platform_source, threat.platform]
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .find(Boolean) ?? "unknown"
}

function resolvePlatformSourceLabel(threat: Record<string, unknown>): string | undefined {
  return [threat.platformSourceLabel, threat.platform_source_label]
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .find(Boolean) || undefined
}

function resolvePlatformIconUrl(threat: Record<string, unknown>): string | undefined {
  const iconUrl = [threat.platformSourceIconUrl, threat.platform_source_icon_url]
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .find(Boolean)

  return iconUrl || undefined
}

function normalizeDetectionSource(value: unknown): string {
  const source = typeof value === "string" ? value.trim() : ""
  if (!source) return "CyberCube"
  if (source === "Member" || source === "Member submitted" || source === "Member Submitted") return "Member Submitted"
  return source
}

function normalizeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return Array.from(
    new Set(
      value
        .map((tag) => (typeof tag === "string" ? tag.trim() : ""))
        .filter(Boolean),
    ),
  )
}

function normalizeUrlArray(...values: unknown[]): string[] {
  return values
    .flatMap((value) => {
      if (Array.isArray(value)) return value
      return [value]
    })
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item.startsWith("http://") || item.startsWith("https://"))
}

function getThreatId(threat: Record<string, unknown>, fallbackKey: string): string {
  const id =
    threat.incidentId ??
    threat.id ??
    threat.findingId ??
    threat.incident_id ??
    threat.finding_id ??
    fallbackKey

  return String(id)
}

function getPlaceholderInfrastructureProvider(seed: string): string {
  let hash = 0
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0
  }

  return PLACEHOLDER_INFRASTRUCTURE_PROVIDERS[hash % PLACEHOLDER_INFRASTRUCTURE_PROVIDERS.length]
}

export function useCubeVisionBrandIncidents({
  entityIds,
  organizations,
  enabled,
}: UseCubeVisionBrandIncidentsInput) {
  const [incidents, setIncidents] = useState<BrandIncident[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const latestRequestRef = useRef(0)
  const entityIdsKey = useMemo(
    () => entityIds.filter((entityId) => Number.isFinite(entityId)).sort((left, right) => left - right).join(","),
    [entityIds],
  )

  const scopedOrganizations = useMemo(() => {
    const orgByNumericId = new Map(
      organizations
        .filter((org) => Number.isFinite(org.numericId))
        .map((org) => [Number(org.numericId), org]),
    )

    return entityIdsKey.split(",").flatMap((entityIdValue) => {
      const entityId = Number(entityIdValue)
      if (!Number.isFinite(entityId)) return []

      const org = orgByNumericId.get(entityId)
      return org ? [{ entityId, org }] : []
    })
  }, [entityIdsKey, organizations])

  const fetchIncidents = useCallback(async () => {
    if (!enabled || scopedOrganizations.length === 0) {
      setIncidents((current) => (current.length > 0 ? [] : current))
      setError(null)
      setWarning(null)
      setIsLoading(false)
      return
    }

    const requestId = latestRequestRef.current + 1
    latestRequestRef.current = requestId
    setIsLoading(true)
    setIncidents((current) => (current.length > 0 ? [] : current))
    setError(null)
    setWarning(null)

    try {
      const limit = 100
      const results = await Promise.all(
        scopedOrganizations.map(async ({ org }) => {
          try {
            const orgIdForRequest = org.id || String(org.numericId)
            const firstPageEndpoint = `/organizations/threats/${encodeURIComponent(orgIdForRequest)}?status=APPROVED&page=1&limit=${limit}`
            const firstPageResponse = await apiClient.get<Record<string, unknown> | Record<string, unknown>[]>(
              firstPageEndpoint,
              undefined,
              true,
            )

            if (firstPageResponse.error) {
              throw new Error(firstPageResponse.error)
            }

            const { items: firstPageItems, total } = extractPaginatedThreats<Record<string, unknown>>(firstPageResponse)
            const totalPages = Math.max(1, Math.ceil(total / limit))

            if (totalPages === 1) {
              return {
                org,
                items: firstPageItems.map((threat, index) => ({ threat, org, index })),
                error: null,
              }
            }

            const remainingPages = await Promise.all(
              Array.from({ length: totalPages - 1 }, (_, index) => index + 2).map(async (page) => {
                const endpoint = `/organizations/threats/${encodeURIComponent(orgIdForRequest)}?status=APPROVED&page=${page}&limit=${limit}`
                const response = await apiClient.get<Record<string, unknown> | Record<string, unknown>[]>(
                  endpoint,
                  undefined,
                  true,
                )

                if (response.error) {
                  throw new Error(response.error)
                }

                return extractPaginatedThreats<Record<string, unknown>>(response).items
              }),
            )

            return {
              org,
              items: [firstPageItems, ...remainingPages]
                .flat()
                .map((threat, index) => ({ threat, org, index })),
              error: null,
            }
          } catch (err: any) {
            return {
              org,
              items: [],
              error: err?.message || "Failed to load threats",
            }
          }
        }),
      )

      if (latestRequestRef.current !== requestId) return

      const failedOrgNames = results
        .filter((result) => result.error)
        .map((result) => result.org.name)

      const normalizedIncidents = results.flatMap((result) => result.items).map(({ threat, org, index }) => {
        const indicator = resolveThreatIndicator(threat)
        const detectedAt = getSafeDate(threat, "detectedAt", "firstSeen", "createdAt", "date", "discoveryDate")
        const modifiedAt = getSafeDate(threat, "modifiedAt", "updatedAt", "lastSeen", "lastModified", "createdAt")
        const rawType = threat.type ?? threat.subType ?? threat.subtype ?? threat.category ?? threat.title ?? ""
        const rawStatus = normalizeRawStatus(threat.threatStatus ?? threat.status)
        const incidentId = getThreatId(threat, `${org.id}-${index}`)
        const summary =
          [threat.description, threat.summary]
            .map((value) => (typeof value === "string" ? value.trim() : ""))
            .find(Boolean) ?? "No description available."
        const url = indicator || (typeof threat.url === "string" ? threat.url : "")

        return {
          id: incidentId,
          organizationId: org.id || String(org.numericId),
          organizationNumericId: Number.isFinite(org.numericId) ? Number(org.numericId) : undefined,
          entity: org.name,
          type: normalizeIncidentType(rawType),
          title: typeof threat.title === "string" && threat.title.trim() ? threat.title.trim() : normalizeIncidentType(rawType),
          summary,
          url,
          infrastructureProvider: getPlaceholderInfrastructureProvider(`${incidentId}-${indicator}-${org.id}`),
          platform: resolvePlatform(threat, indicator),
          platformSource: resolvePlatformSource(threat),
          platformSourceLabel: resolvePlatformSourceLabel(threat),
          platformIconUrl: resolvePlatformIconUrl(threat),
          source: normalizeDetectionSource(threat.reportedBy),
          severity: normalizeSeverity(threat.severity),
          status: normalizeStatus(rawStatus),
          rawStatus,
          detectedAt,
          added: detectedAt,
          modified: modifiedAt,
          indicator,
          tags: normalizeTags(threat.tags ?? threat.tag),
          screenshots: normalizeUrlArray(threat.screenshot, threat.screenshots),
          attachments: normalizeUrlArray(threat.attachment, threat.attachments),
        }
      })

      if (failedOrgNames.length > 0) {
        setWarning(
          `Some entities could not be loaded: ${failedOrgNames.slice(0, 3).join(", ")}${
            failedOrgNames.length > 3 ? `, +${failedOrgNames.length - 3} more` : ""
          }`,
        )
      }
      setIncidents(normalizedIncidents)
    } catch (err: any) {
      if (latestRequestRef.current !== requestId) return
      setError(err?.message || "Failed to load Brand Protection incidents")
      setWarning(null)
      setIncidents([])
    } finally {
      if (latestRequestRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [enabled, scopedOrganizations])

  useEffect(() => {
    void fetchIncidents()
  }, [fetchIncidents])

  return {
    incidents,
    isLoading,
    error,
    warning,
    refetch: fetchIncidents,
  }
}
