"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { Organization } from "@/hooks/use-organizations"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"

export type BrandIncidentStatus = "Awaiting Feedback" | "In Progress" | "Resolved"
export type BrandIncidentSeverity = "Critical" | "High" | "Medium" | "Low"
export type BrandIncidentType =
  | "Domain Phishing"
  | "Typosquatting"
  | "Rogue App"
  | "Social Impersonation"
  | "Dark Web Mention"
  | "BEC / Email Fraud"
  | "Fake Advertisement"
  | "Fake Job Listing"
  | "Data Exposure"
  | "Malware Distribution"
  | "SMS Phishing"

export type BrandIncident = {
  id: string
  entity: string
  type: BrandIncidentType
  infrastructureProvider: string
  platform: string
  severity: BrandIncidentSeverity
  status: BrandIncidentStatus
  detectedAt: string
  indicator: string
  tags: string[]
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

function normalizeIncidentType(value: unknown): BrandIncidentType {
  const normalized = String(value || "").trim().toLowerCase()
  if (normalized.includes("typo")) return "Typosquatting"
  if (normalized.includes("rogue") || normalized.includes("app") || normalized.includes("mobile")) return "Rogue App"
  if (normalized.includes("social") || normalized.includes("imperson")) return "Social Impersonation"
  if (normalized.includes("bec") || normalized.includes("email")) return "BEC / Email Fraud"
  if (normalized.includes("ad")) return "Fake Advertisement"
  if (normalized.includes("job") || normalized.includes("hiring")) return "Fake Job Listing"
  if (normalized.includes("malware")) return "Malware Distribution"
  if (normalized.includes("sms") || normalized.includes("smishing")) return "SMS Phishing"
  if (normalized.includes("data") || normalized.includes("exposure") || normalized.includes("leak")) return "Data Exposure"
  if (normalized.includes("dark") || normalized.includes("forum")) return "Dark Web Mention"
  return "Domain Phishing"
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
        const rawType = threat.type ?? threat.title ?? threat.category ?? ""
        const incidentId = getThreatId(threat, `${org.id}-${index}`)

        return {
          id: incidentId,
          entity: org.name,
          type: normalizeIncidentType(rawType),
          infrastructureProvider: getPlaceholderInfrastructureProvider(`${incidentId}-${indicator}-${org.id}`),
          platform: resolvePlatform(threat, indicator),
          severity: normalizeSeverity(threat.severity),
          status: normalizeStatus(threat.threatStatus ?? threat.status),
          detectedAt,
          indicator,
          tags: normalizeTags(threat.tags ?? threat.tag),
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
