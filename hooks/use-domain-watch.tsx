"use client"

import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useWorkspaceApiOptions } from "@/contexts/workspace-api-options"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { fetchAllPaginatedApiData } from "@/lib/paginated-api"
import { getOrgIdsToFetch, getNumericOrgId } from "@/lib/cubex-org-ids"
import { getSafeDate, formatDate, normalizeStatus, normalizeSeverity } from "@/lib/finding-utils"
import { normalizeReportedBy } from "@/app/cubex/(cubex-app)/workspace/utils/reported-by"

function normalizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((value) => String(value ?? "").trim())
    .filter((value) => value.length > 0)
}

function parseDomainSnippet(domain: Record<string, unknown>): Record<string, unknown> {
  const raw = domain.snippet
  if (raw == null || raw === "") return {}
  if (typeof raw === "object") return raw as Record<string, unknown>
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>
      return parsed && typeof parsed === "object" ? parsed : {}
    } catch {
      return {}
    }
  }
  return {}
}

function countSources(domain: Record<string, unknown>, snippet: Record<string, unknown>): number {
  if (Array.isArray(domain.sources)) return domain.sources.length
  if (Array.isArray(snippet.sources)) return snippet.sources.length
  if (typeof snippet.sources_length === "number") return snippet.sources_length
  if (typeof domain.sourceCount === "number") return domain.sourceCount
  return domain.source ? 1 : 0
}

function resolveRiskScore(domain: Record<string, unknown>, snippet: Record<string, unknown>): number | undefined {
  if (typeof domain.scoring === "number") return domain.scoring
  if (typeof domain.riskScore === "number") return domain.riskScore
  if (typeof domain.risk_score === "number") return domain.risk_score
  const breakdown = snippet.scoreBreakdown ?? domain.scoreBreakdown ?? domain.score_breakdown
  if (breakdown && typeof breakdown === "object" && typeof (breakdown as Record<string, unknown>).score === "number") {
    return (breakdown as Record<string, unknown>).score as number
  }
  return undefined
}

function resolveRiskLevel(score: number | undefined, domain: Record<string, unknown>, snippet: Record<string, unknown>): string | undefined {
  const explicit = domain.riskLevel ?? domain.risk_level
  if (explicit) return String(explicit)
  const breakdown = snippet.scoreBreakdown ?? domain.scoreBreakdown ?? domain.score_breakdown
  if (breakdown && typeof breakdown === "object" && (breakdown as Record<string, unknown>).level) {
    return String((breakdown as Record<string, unknown>).level)
  }
  if (score == null) return undefined
  if (score >= 90) return "Critical"
  if (score >= 75) return "High"
  if (score >= 50) return "Medium"
  return "Low"
}

function severityFromDomain(
  domain: Record<string, unknown>,
  snippet: Record<string, unknown>,
  riskScore?: number,
): "Critical" | "High" | "Medium" | "Low" {
  if (domain.severity != null && String(domain.severity).trim() !== "") {
    return normalizeSeverity(String(domain.severity), "Low")
  }

  const riskLevel = resolveRiskLevel(riskScore, domain, snippet)?.toLowerCase()
  if (riskLevel === "critical") return "Critical"
  if (riskLevel === "high") return "High"
  if (riskLevel === "medium") return "Medium"
  if (riskLevel === "low") return "Low"
  if (riskScore != null) {
    if (riskScore >= 90) return "Critical"
    if (riskScore >= 75) return "High"
    if (riskScore >= 50) return "Medium"
    return "Low"
  }
  return "Low"
}

function resolveScoreBreakdown(
  domain: Record<string, unknown>,
  snippet: Record<string, unknown>,
  riskScore?: number,
): Record<string, unknown> | undefined {
  const raw = snippet.scoreBreakdown ?? domain.scoring ?? domain.scoreBreakdown ?? domain.score_breakdown
  if (raw && typeof raw === "object") return raw as Record<string, unknown>
  if (typeof domain.scoring === "number") {
    return {
      score: domain.scoring,
      level: resolveRiskLevel(domain.scoring, domain, snippet),
    }
  }
  if (riskScore != null) {
    return {
      score: riskScore,
      level: resolveRiskLevel(riskScore, domain, snippet),
    }
  }
  return undefined
}

function transformDomainWatchRecord(
  domain: Record<string, unknown>,
  organizations: Array<{ id: string; name: string }>,
): DomainWatchFinding {
  let screenshots: string[] = []
  if (domain.screenshot) {
    if (typeof domain.screenshot === "string" && (domain.screenshot.startsWith("http://") || domain.screenshot.startsWith("https://"))) {
      screenshots = [domain.screenshot]
    }
  }
  if (Array.isArray(domain.screenshots) && domain.screenshots.length > 0) {
    screenshots = [
      ...screenshots,
      ...domain.screenshots.filter(
        (s: unknown) => typeof s === "string" && (s.startsWith("http://") || s.startsWith("https://")),
      ),
    ]
  }
  if (screenshots.length === 0) {
    screenshots = ["/placeholder.jpg"]
  }

  const fallbackDate = "2025-01-01T00:00:00.000Z"
  const detectedAtDate = getSafeDate(domain, "detectedAt", "firstSeen", "first_seen", "createdAt", "date", "created") || fallbackDate
  const modifiedAtDate =
    getSafeDate(domain, "updatedAt", "modifiedAt", "lastSeen", "last_seen", "detectedAt", "createdAt", "date", "updated") ||
    detectedAtDate
  const displayDate = getSafeDate(domain, "createdAt", "detectedAt", "firstSeen", "first_seen", "date", "created") || detectedAtDate
  const firstSeenDate = getSafeDate(domain, "firstSeen", "first_seen", "detectedAt", "createdAt") || detectedAtDate
  const lastSeenDate = getSafeDate(domain, "lastSeen", "last_seen", "updatedAt", "modifiedAt") || modifiedAtDate

  const domainOrgId =
    (domain.organization as Record<string, unknown> | undefined)?.org_id ||
    (domain.organization as Record<string, unknown> | undefined)?.organization_id ||
    (domain.organization as Record<string, unknown> | undefined)?.id ||
    domain.organizationId
  const org = domainOrgId ? organizations.find((o) => o.id === domainOrgId) : null

  const createHash = (str: string): string => {
    let hash = 0
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i)
      hash = (hash << 5) - hash + char
      hash = hash & hash
    }
    return Math.abs(hash).toString(36)
  }

  const domainKey = `${domain.url || domain.domain || "unknown"}-${domain.createdAt || domain.detectedAt || "no-date"}-${domain.id || "no-id"}`
  const fallbackId = domain.id ? `FND-${String(domain.id)}` : `FND-${createHash(domainKey)}`
  const fallbackFindingId = domain.findingId
    ? `FND-${String(domain.findingId)}`
    : domain.id
      ? `FND-${String(domain.id)}`
      : `FND-${createHash(domainKey)}`

  let domainUrl = String(domain.url || domain.domain || "")
  if (
    domainUrl &&
    !domainUrl.startsWith("http://") &&
    !domainUrl.startsWith("https://") &&
    domainUrl.includes(".") &&
    !domainUrl.includes("..") &&
    domainUrl.trim().length > 0
  ) {
    domainUrl = `https://${domainUrl.trim()}`
  }

  const domainName = String(domain.domain || domain.hostname || domainUrl.replace(/^https?:\/\//, "").split("/")[0] || "")
  const domainTitle = String(domain.title || domain.type || domainName || "Impersonated Domain")
  const evidenceText = String(domain.description || domain.summary || domain.evidence || "No description available")
  const snippet = parseDomainSnippet(domain)
  const platformTags = normalizeStringArray(domain.tags ?? (domain.metadata as Record<string, unknown> | undefined)?.tags)
  const sourceTags = normalizeStringArray(domain.sourceTags ?? domain.source_tags ?? snippet.tags)
  const riskScore = resolveRiskScore(domain, snippet)
  const scoreBreakdown = resolveScoreBreakdown(domain, snippet, riskScore)

  return {
    id: String(domain.incidentId || domain.id || fallbackId),
    findingId: String(domain.findingId || domain.id || fallbackFindingId),
    public_id: (domain.public_id || domain.publicId) as string | undefined,
    section: "Domain Watch",
    subsection: "Impersonated Domain",
    title: domainTitle,
    url: domainUrl,
    domain: domainName,
    severity: severityFromDomain(domain, snippet, riskScore),
    status: normalizeStatus(String(domain.status || "")),
    source: String(domain.source || domain.detectionMechanism || domain.detection_mechanism || "CyberCube"),
    created: formatDate(displayDate),
    modified: formatDate(modifiedAtDate),
    firstSeen: formatDate(firstSeenDate),
    lastSeen: formatDate(lastSeenDate),
    sourceCount: countSources(domain, snippet),
    detectionMechanism: String(domain.detectionMechanism ?? domain.detection_mechanism ?? ""),
    riskScore,
    riskLevel: resolveRiskLevel(riskScore, domain, snippet),
    scoreBreakdown,
    matchedKeyword: (domain.matchedKeyword ?? domain.matched_keyword ?? snippet.matchedQuery) as string | undefined,
    rawSnippet: snippet,
    evidence: {
      screenshots,
      text: evidenceText,
    },
    metadata: {
      platform: String(domain.platform || "Web"),
      type: String(domain.type || "Impersonated Domain"),
      tags: platformTags,
    },
    sourceTags,
    notes: String(domain.notes || domain.analystNotes || ""),
    reportedBy: normalizeReportedBy(domain.reportedBy),
    organization: org ? { id: org.id, name: org.name } : undefined,
  }
}

export type DomainWatchFinding = {
  id: string
  findingId: string
  public_id?: string
  section: "Domain Watch"
  subsection: "Impersonated Domain"
  title: string
  url: string
  domain?: string
  severity: "Critical" | "High" | "Medium" | "Low"
  status: string
  source: string
  created: string
  modified: string
  firstSeen?: string
  lastSeen?: string
  sourceCount?: number
  detectionMechanism?: string
  riskScore?: number
  riskLevel?: string
  scoreBreakdown?: Record<string, unknown>
  matchedKeyword?: string
  rawSnippet?: Record<string, unknown>
  evidence: {
    screenshots: string[]
    text: string
  }
  metadata: {
    platform: string
    type: string
    tags: string[]
  }
  sourceTags: string[]
  notes: string
  reportedBy: string
  organization?: {
    id: string
    name: string
  }
}

type WorkspaceFetchOptions = {
  enabled?: boolean
  currentPage?: number
  itemsPerPage?: number
}

export function useDomainWatch(options?: WorkspaceFetchOptions) {
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const [findings, setFindings] = useState<DomainWatchFinding[]>([])
  const [totalItems, setTotalItems] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fetchingRef = useRef(false)
  const hasInitializedFromStorage = useRef(false)

  const { useNumericOrgIdInGet } = useWorkspaceApiOptions()
  const shouldUseUnscopedAllOrganizations =
    selectedOrganizations.length === 0 && options?.enabled === true && isInternalUser
  const effectiveOrgIdsToFetch = useMemo(() => {
    if (selectedOrganizations.length > 0) {
      return getOrgIdsToFetch(organizations, selectedOrganizations)
    }

    if (options?.enabled && !isInternalUser) {
      if (isProfileLoading) return []
      return organizations.map((organization) => organization.id).filter((organizationId): organizationId is string => Boolean(organizationId))
    }

    return getOrgIdsToFetch(organizations, selectedOrganizations)
  }, [selectedOrganizations, organizations, options?.enabled, isInternalUser, isProfileLoading])

  // Fetch domain watch data from API
  const fetchDomainWatch = useCallback(async (force: boolean = false) => {
    // Allow bypassing guard when force=true (for explicit refetches)
    if (!force && (fetchingRef.current || organizations.length === 0)) {
      return
    }

    if (selectedOrganizations.length === 0 && options && !options.enabled) {
      setFindings([])
      setTotalItems(0)
      setIsLoading(false)
      return
    }
    
    // When none selected (header "All organizations"): fetch all orgs. Otherwise use selected.
    const orgsToFetch = effectiveOrgIdsToFetch
    if (orgsToFetch.length === 0) return
    fetchingRef.current = true
    setIsLoading(true)
    setError(null)
    
    try {
      if (shouldUseUnscopedAllOrganizations) {
        const page = options.currentPage ?? 1
        const limit = options.itemsPerPage ?? 10
        const response = await apiClient.get<any>(
          `/domain-watch/impersonated-domains?page=${page}&limit=${limit}`,
          undefined,
          true,
        )

        if (response.error) {
          throw new Error(response.error)
        }

        const domainsPage = extractArrayData(response)
        const transformedFindings: DomainWatchFinding[] = domainsPage.map((domain: any) =>
          transformDomainWatchRecord(domain, organizations),
        )

        setFindings(transformedFindings)
        setTotalItems(response.data?.total ?? transformedFindings.length)
        return
      }

      // Fetch domains for all selected organizations
      const allDomainsPromises = orgsToFetch.map(async (orgIdHash) => {
        // CubeX workspace page only: use numeric org ID in GET path; other pages use general endpoint + client filter
        let numericOrgId: string | null = null
        if (useNumericOrgIdInGet) {
          const numericId = getNumericOrgId(organizations, orgIdHash)
          numericOrgId = numericId != null ? String(numericId) : null
        } else if (typeof window !== "undefined") {
          try {
            const storedOrgs = localStorage.getItem("cybercube_organizations")
            if (storedOrgs) {
              const parsed = JSON.parse(storedOrgs)
              const rawOrg = Array.isArray(parsed)
                ? parsed.find((o: any) => o.org_id === orgIdHash || o.organization_id === orgIdHash || String(o.id) === orgIdHash)
                : null
              if (rawOrg?.id) numericOrgId = String(rawOrg.id)
            }
          } catch (_) {}
        }

        let endpoint: string
        if (numericOrgId) {
          endpoint = `/domain-watch/impersonated-domains/organization/${numericOrgId}`
        } else {
          endpoint = `/domain-watch/impersonated-domains`
        }

        const response = await fetchAllPaginatedApiData<any>(endpoint, numericOrgId ? true : false)
        
        if (response.error) {
          // If org-specific endpoint fails, try the general endpoint
          const fallbackEndpoint = `/domain-watch/impersonated-domains`
          const fallbackResponse = await fetchAllPaginatedApiData<any>(fallbackEndpoint, false)
          
          if (fallbackResponse.error) {
            return []
          }
          
          const allDomains = extractArrayData(fallbackResponse)
          // Filter by organization if possible - match by org_id hash
          const filtered = allDomains.filter((domain: any) => {
            const domainOrgId = domain.organization?.org_id || domain.organization?.organization_id
            return domainOrgId === orgIdHash
          })
          return filtered
        }
        
        const domainsList = extractArrayData(response)
        
        // If we used the general endpoint, filter by org_id hash
        if (!numericOrgId) {
          const filtered = domainsList.filter((domain: any) => {
            const domainOrgId = domain.organization?.org_id || domain.organization?.organization_id
            return domainOrgId === orgIdHash
          })
          return filtered
        }
        
        return domainsList
      })
      
      // Wait for all requests to complete
      const allDomainsArrays = await Promise.all(allDomainsPromises)
      const allDomains = allDomainsArrays.flat()
      
      // Transform API response to match our finding structure
      const transformedFindings: DomainWatchFinding[] = allDomains.map((domain: any) =>
        transformDomainWatchRecord(domain, organizations),
      )
      
      setFindings(transformedFindings)
      setTotalItems(transformedFindings.length)
    } catch (err: any) {
      setError(err.message || "Failed to fetch domain watch data")
      setFindings([])
      setTotalItems(0)
    } finally {
      setIsLoading(false)
      fetchingRef.current = false
    }
  }, [selectedOrganizations, organizations, useNumericOrgIdInGet, options, effectiveOrgIdsToFetch, shouldUseUnscopedAllOrganizations])

  // Fetch when organization is selected or organizations are loaded
  useEffect(() => {
    if (organizations.length > 0) {
      // Wait for initial state to be set from localStorage before first fetch
      if (!hasInitializedFromStorage.current) {
        hasInitializedFromStorage.current = true
        const timeoutId = setTimeout(() => {
          fetchDomainWatch()
        }, 50) // Small delay to let localStorage state initialize
        return () => clearTimeout(timeoutId)
      }
      fetchDomainWatch()
    }
  }, [selectedOrganizations, organizations.length, fetchDomainWatch])

  return {
    findings,
    totalItems,
    isLoading,
    error,
    refetch: () => fetchDomainWatch(true), // Force refetch to bypass guard
  }
}
