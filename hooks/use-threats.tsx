"use client"

import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { getOrgIdsToFetch } from "@/lib/cubex-org-ids"
import { getPromotedIncidents, PROMOTION_EVENT } from "@/lib/pre-authorization"

// Helper functions for date handling
const getSafeDate = (threat: any, ...fieldNames: string[]): string | null => {
  for (const fieldName of fieldNames) {
    const value = threat[fieldName]
    if (value) {
      try {
        const date = new Date(value)
        // Check if date is valid (not NaN and not epoch 0)
        if (!isNaN(date.getTime()) && date.getTime() !== 0) {
          return date.toISOString()
        }
      } catch {
        continue
      }
    }
  }
  return null
}

// Helper to resolve threat URL (backend may use different fields per incident type)
const resolveThreatUrl = (threat: any): string => {
  if (!threat || typeof threat !== "object") return ""

  const str = (v: unknown): string | null =>
    v != null && typeof v === "string" && v.trim() ? v.trim() : null

  return (
    str(threat.url) ??
    str(threat.domain) ??
    str(threat.adUrl) ?? // google-ad, social-media-ad
    str(threat.pasteUrl) ?? // exposed-pastes
    str(threat.sourceUrl) ?? // malicious-redirect
    str(threat.emailAddress) ?? // email-fraud
    ""
  )
}

// Status conversion
const statusFromApiFormat = (status: string): string => {
  const statusLower = status.toLowerCase().trim()
  const statusMap: Record<string, string> = {
    "awaiting feedback": "Awaiting Feedback",
    "work in progress": "Work In Progress",
    "in progress": "Work In Progress",
    "monitor": "Awaiting Feedback",
    "takedown completed": "Takedown Completed",
    "closed": "Closed",
    "approved": "Approved",
    "rejected": "Rejected",
  }
  return statusMap[statusLower] || "Awaiting Feedback"
}

// Severity normalization
const normalizeSeverity = (severity: string): "Critical" | "High" | "Medium" | "Low" => {
  const normalized = severity?.trim() || "Medium"
  const severityMap: Record<string, "Critical" | "High" | "Medium" | "Low"> = {
    "critical": "Critical",
    "high": "High",
    "medium": "Medium",
    "low": "Low",
  }
  return severityMap[normalized.toLowerCase()] || "Medium"
}

export const resolveThreatCommentCount = (threat: Record<string, unknown>): number => {
  const explicit =
    threat.commentCount ??
    threat.comment_count ??
    threat.notesCount ??
    threat.notes_count ??
    threat.noteCount ??
    threat.note_count
  if (typeof explicit === "number" && Number.isFinite(explicit)) {
    return Math.max(0, explicit)
  }
  if (typeof explicit === "string" && explicit.trim().length > 0) {
    const parsed = Number(explicit)
    if (Number.isFinite(parsed)) return Math.max(0, parsed)
  }
  if (Array.isArray(threat.comments)) return threat.comments.length
  if (Array.isArray(threat.notes)) return threat.notes.length
  return 0
}

export type Comment = {
  id: string
  author: string
  role: string
  time: string
  message: string
}

export type TimelineEvent = {
  id: string
  type: string
  time: string
  label: string
}

export type Incident = {
  id: string
  findingId: string
  tagTargetIds?: string[]
  title: string
  summary: string
  url: string
  platformSource: string
  platformSourceLabel?: string
  platformSourceIconUrl?: string
  organizationId: string
  organizationName: string
  severity: "Critical" | "High" | "Medium" | "Low"
  status: string
  type: string
  tags: string[]
  source: string
  mttr: string
  added: string
  modified: string
  screenshots: string[]
  attachments: string[]
  comments: Comment[]
  commentCount: number
  timeline: TimelineEvent[]
}

export type UseThreatsOptions = {
  enableUnscopedAllOrganizations?: boolean
  allOrganizationsQueryParams?: Record<string, string>
}

const THREATS_CACHE_STORAGE_KEY = "cubex.threats-cache.v2"
const THREATS_CACHE_TTL_MS = 5 * 60 * 1000
const THREAT_TAG_OVERRIDES_STORAGE_KEY = "cubex.threats-tag-overrides.v1"
const THREAT_TAG_OVERRIDE_TTL_MS = 5 * 60 * 1000

type ThreatsCacheEntry = {
  key: string
  timestamp: number
  incidents: Incident[]
}

type ThreatTagOverrideEntry = {
  tags: string[]
  timestamp: number
}

type ThreatTagOverrides = Record<string, ThreatTagOverrideEntry>

function getThreatsCacheKey(orgIds: string[]): string {
  return orgIds.slice().sort().join(",")
}

function readThreatsCache(cacheKey: string): Incident[] | null {
  if (typeof window === "undefined" || !cacheKey) return null

  try {
    const raw = window.localStorage.getItem(THREATS_CACHE_STORAGE_KEY)
    if (!raw) return null

    const parsed = JSON.parse(raw) as Partial<ThreatsCacheEntry>
    if (!parsed || parsed.key !== cacheKey || !Array.isArray(parsed.incidents) || typeof parsed.timestamp !== "number") {
      return null
    }

    if (Date.now() - parsed.timestamp > THREATS_CACHE_TTL_MS) {
      window.localStorage.removeItem(THREATS_CACHE_STORAGE_KEY)
      return null
    }

    return parsed.incidents as Incident[]
  } catch {
    return null
  }
}

function writeThreatsCache(cacheKey: string, incidents: Incident[]): void {
  if (typeof window === "undefined" || !cacheKey) return

  try {
    const entry: ThreatsCacheEntry = {
      key: cacheKey,
      timestamp: Date.now(),
      incidents,
    }
    window.localStorage.setItem(THREATS_CACHE_STORAGE_KEY, JSON.stringify(entry))
  } catch {
    // Ignore cache write failures (e.g. storage quota) and keep live fetch behavior.
  }
}

function normalizeIncidentTags(tags: string[] | undefined | null): string[] {
  return Array.from(
    new Set(
      (tags || [])
        .map((tag) => String(tag || "").trim())
        .filter((tag) => tag.length > 0),
    ),
  )
}

function areIncidentTagsEqual(left: string[] | undefined | null, right: string[] | undefined | null): boolean {
  const leftNormalized = normalizeIncidentTags(left).map((tag) => tag.toLowerCase()).sort()
  const rightNormalized = normalizeIncidentTags(right).map((tag) => tag.toLowerCase()).sort()
  if (leftNormalized.length !== rightNormalized.length) return false
  return leftNormalized.every((tag, index) => tag === rightNormalized[index])
}

function readThreatTagOverrides(): ThreatTagOverrides {
  if (typeof window === "undefined") return {}

  try {
    const raw = window.localStorage.getItem(THREAT_TAG_OVERRIDES_STORAGE_KEY)
    if (!raw) return {}

    const parsed = JSON.parse(raw) as Record<string, Partial<ThreatTagOverrideEntry>>
    const now = Date.now()
    const nextOverrides: ThreatTagOverrides = {}

    Object.entries(parsed || {}).forEach(([incidentId, override]) => {
      const normalizedIncidentId = String(incidentId || "").trim()
      const timestamp = Number(override?.timestamp)
      if (!normalizedIncidentId || !Number.isFinite(timestamp)) {
        return
      }
      if (now - timestamp > THREAT_TAG_OVERRIDE_TTL_MS) {
        return
      }

      nextOverrides[normalizedIncidentId] = {
        tags: normalizeIncidentTags(Array.isArray(override?.tags) ? override.tags : []),
        timestamp,
      }
    })

    return nextOverrides
  } catch {
    return {}
  }
}

function writeThreatTagOverrides(overrides: ThreatTagOverrides): void {
  if (typeof window === "undefined") return

  try {
    if (Object.keys(overrides).length === 0) {
      window.localStorage.removeItem(THREAT_TAG_OVERRIDES_STORAGE_KEY)
      return
    }

    window.localStorage.setItem(THREAT_TAG_OVERRIDES_STORAGE_KEY, JSON.stringify(overrides))
  } catch {
    // Ignore override write failures and keep live behavior.
  }
}

function applyThreatTagOverrides(incidents: Incident[]): Incident[] {
  const overrides = readThreatTagOverrides()
  const overrideEntries = Object.entries(overrides)
  if (overrideEntries.length === 0 || incidents.length === 0) {
    return incidents
  }

  let didApply = false
  let didPrune = false
  const nextIncidents = incidents.map((incident) => {
    const override = overrides[incident.id]
    if (!override) {
      return incident
    }

    const normalizedOverrideTags = normalizeIncidentTags(override.tags)
    if (areIncidentTagsEqual(incident.tags, normalizedOverrideTags)) {
      delete overrides[incident.id]
      didPrune = true
      return incident
    }

    didApply = true
    return {
      ...incident,
      tags: normalizedOverrideTags,
    }
  })

  if (didPrune) {
    writeThreatTagOverrides(overrides)
  }

  return didApply ? nextIncidents : incidents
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

function normalizeDetectionSource(value?: string | null): "CyberCube" | "Member Submitted" {
  return value === "Member" || value === "Member submitted" || value === "Member Submitted"
    ? "Member Submitted"
    : "CyberCube"
}

function buildAllOrganizationsThreatsEndpoint(params: {
  page: number
  limit: number
  queryParams?: Record<string, string>
  cacheBust?: string | null
}) {
  const searchParams = new URLSearchParams()
  searchParams.set("page", String(params.page))
  searchParams.set("limit", String(params.limit))
  searchParams.set("status", "APPROVED")

  Object.entries(params.queryParams ?? {}).forEach(([key, value]) => {
    const normalizedValue = typeof value === "string" ? value.trim() : ""
    if (normalizedValue) {
      searchParams.set(key, normalizedValue)
    }
  })

  if (params.cacheBust) {
    searchParams.set("_", params.cacheBust)
  }

  return `/organizations/threats?${searchParams.toString()}`
}

function getThreatDedupeKey(threat: any): string {
  const incidentId =
    threat.incidentId ?? threat.incidentUUID ?? threat.incidentUuid ?? threat.uuid ?? threat.incident_id
  if (incidentId != null && String(incidentId).trim().length > 0) {
    return `incident:${String(incidentId).trim()}`
  }

  const threatId = threat.id ?? threat.threatId ?? threat.threat_id
  const orgId = threat.organizationId ?? threat.orgId ?? threat.organization_id ?? ""
  if (threatId != null && String(threatId).trim().length > 0) {
    return `threat:${String(orgId)}:${String(threatId).trim()}`
  }

  return `fallback:${String(threat.url || "")}:${String(threat.createdAt || threat.discoveryDate || "")}`
}

function dedupeThreatRecords(threats: any[]): any[] {
  const seen = new Map<string, any>()

  for (const threat of threats) {
    const key = getThreatDedupeKey(threat)
    if (!seen.has(key)) {
      seen.set(key, threat)
    }
  }

  return Array.from(seen.values())
}

export function useThreats(hookOptions?: UseThreatsOptions) {
  const { organizations } = useOrganizations()
  const { selectedOrganizations, hasHydratedSelectedOrganizations } = useThreatHubUI()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [totalItems, setTotalItems] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const latestRequestIdRef = useRef(0)
  const inFlightScopeKeyRef = useRef<string | null>(null)
  const previousScopeKeyRef = useRef("")
  const isAllOrganizationsMode = selectedOrganizations.length === 0
  const shouldUseUnscopedAllOrganizations =
    hookOptions?.enableUnscopedAllOrganizations === true && isAllOrganizationsMode && isInternalUser
  const effectiveOrgIdsToFetch = useMemo(() => {
    if (!hasHydratedSelectedOrganizations || organizations.length === 0) {
      return []
    }

    if (selectedOrganizations.length > 0) {
      return getOrgIdsToFetch(organizations, selectedOrganizations)
    }

    if (hookOptions?.enableUnscopedAllOrganizations === true && !isInternalUser) {
      return organizations
        .map((organization) => organization.id)
        .filter((organizationId): organizationId is string => Boolean(organizationId))
    }

    return getOrgIdsToFetch(organizations, selectedOrganizations)
  }, [
    hasHydratedSelectedOrganizations,
    hookOptions?.enableUnscopedAllOrganizations,
    isInternalUser,
    organizations,
    selectedOrganizations,
  ])

  const currentScopeKey = useMemo(() => {
    if (organizations.length === 0 || !hasHydratedSelectedOrganizations) {
      return ""
    }

    if (hookOptions?.enableUnscopedAllOrganizations === true && isAllOrganizationsMode && isProfileLoading) {
      return ""
    }

    if (shouldUseUnscopedAllOrganizations) {
      const queryKey = JSON.stringify(hookOptions?.allOrganizationsQueryParams ?? {})
      return `all:${queryKey}`
    }

    if (effectiveOrgIdsToFetch.length === 0) {
      return ""
    }

    return `scoped:${getThreatsCacheKey(effectiveOrgIdsToFetch)}`
  }, [
    effectiveOrgIdsToFetch,
    organizations,
    hasHydratedSelectedOrganizations,
    hookOptions?.allOrganizationsQueryParams,
    hookOptions?.enableUnscopedAllOrganizations,
    isAllOrganizationsMode,
    isProfileLoading,
    shouldUseUnscopedAllOrganizations,
  ])

  // Fetch threats from API. Pass { bustCache: true } to skip cache (e.g. after user clicks Refresh).
  const fetchThreats = useCallback(async (fetchOptions?: { bustCache?: boolean }) => {
    if (organizations.length === 0 || !hasHydratedSelectedOrganizations || !currentScopeKey) {
      if (process.env.NODE_ENV === 'development') {
        console.log("[useThreats] fetchThreats skipped:", {
          orgsLength: organizations.length,
          hasHydratedSelectedOrganizations,
          currentScopeKey,
        })
      }
      return
    }

    if (inFlightScopeKeyRef.current === currentScopeKey) {
      if (process.env.NODE_ENV === 'development') {
        console.log("[useThreats] fetchThreats skipped for in-flight scope:", currentScopeKey)
      }
      return
    }

    const requestId = latestRequestIdRef.current + 1
    latestRequestIdRef.current = requestId
    inFlightScopeKeyRef.current = currentScopeKey
    
    setIsLoading(true)
    setError(null)
    
    try {
      const cacheBust = fetchOptions?.bustCache ? String(Date.now()) : null
      const scopedCacheBustSuffix = cacheBust ? `&_=${cacheBust}` : ""
      let allThreats: any[] = []
      let cacheKey: string | null = null

      if (shouldUseUnscopedAllOrganizations) {
        const limit = 100
        const firstPageEndpoint = buildAllOrganizationsThreatsEndpoint({
          page: 1,
          limit,
          queryParams: hookOptions?.allOrganizationsQueryParams,
          cacheBust,
        })
        const firstPageResponse = await apiClient.get<any>(firstPageEndpoint, undefined, true)

        if (firstPageResponse.error) {
          throw new Error(firstPageResponse.error)
        }

        const { items: firstPageItems, total } = extractPaginatedThreats<any>(firstPageResponse)
        const totalPages = Math.max(1, Math.ceil(total / limit))

        if (process.env.NODE_ENV === 'development') {
          console.log("[useThreats] Fetching all-org filtered threats:", {
            total,
            limit,
            totalPages,
            queryParams: hookOptions?.allOrganizationsQueryParams,
          })
        }

        if (totalPages > 1) {
          const remainingPageResponses = await Promise.all(
            Array.from({ length: totalPages - 1 }, (_, index) => index + 2).map(async (page) => {
              const endpoint = buildAllOrganizationsThreatsEndpoint({
                page,
                limit,
                queryParams: hookOptions?.allOrganizationsQueryParams,
                cacheBust,
              })
              const response = await apiClient.get<any>(endpoint, undefined, true)

              if (response.error) {
                throw new Error(response.error)
              }

              return extractPaginatedThreats<any>(response).items
            }),
          )

          allThreats = [firstPageItems, ...remainingPageResponses].flat()
        } else {
          allThreats = firstPageItems
        }
        if (latestRequestIdRef.current !== requestId) {
          return
        }
        setTotalItems(total)
      } else {
        // Determine which organizations to fetch threats for
        // For client users in all-org mode, mimic explicit multi-org selection
        // by fetching each organization already available in their scoped org list.
        const orgsToFetch = effectiveOrgIdsToFetch
        cacheKey = getThreatsCacheKey(orgsToFetch)

        if (orgsToFetch.length === 0) {
          if (process.env.NODE_ENV === 'development') {
            console.log("[useThreats] No organizations to fetch")
          }
          return
        }

        if (process.env.NODE_ENV === 'development') {
          console.log("[useThreats] fetchThreats called for orgs:", orgsToFetch)
        }

        const allThreatsPromises = orgsToFetch.map(async (orgId) => {
          apiClient.setCurrentOrgId(orgId)

          const limit = 100
          const firstPageEndpoint = `/organizations/threats/${orgId}?status=APPROVED&page=1&limit=${limit}${scopedCacheBustSuffix}`
          if (process.env.NODE_ENV === 'development') {
            console.log("[useThreats] Fetching from endpoint:", firstPageEndpoint)
          }
          const response = await apiClient.get<any>(firstPageEndpoint, undefined, true) // skipOrgId = true since org is in path

          if (response.error) {
            if (process.env.NODE_ENV === 'development') {
              console.warn(`[useThreats] Error fetching threats for org ${orgId}:`, response.error)
            }
            return []
          }

          const { items: firstPageItems, total } = extractPaginatedThreats<any>(response)
          const totalPages = Math.max(1, Math.ceil(total / limit))

          if (totalPages === 1) {
            if (process.env.NODE_ENV === 'development') {
              console.log(`[useThreats] Extracted ${firstPageItems.length} threats for org ${orgId}`)
            }
            return firstPageItems
          }

          const remainingPageResponses = await Promise.all(
            Array.from({ length: totalPages - 1 }, (_, index) => index + 2).map(async (page) => {
              const endpoint = `/organizations/threats/${orgId}?status=APPROVED&page=${page}&limit=${limit}${scopedCacheBustSuffix}`
              const nextResponse = await apiClient.get<any>(endpoint, undefined, true)

              if (nextResponse.error) {
                throw new Error(nextResponse.error)
              }

              return extractPaginatedThreats<any>(nextResponse).items
            }),
          )

          const threatsList = [firstPageItems, ...remainingPageResponses].flat()
          if (process.env.NODE_ENV === 'development') {
            console.log(`[useThreats] Extracted ${threatsList.length} threats for org ${orgId}`)
          }
          return threatsList
        })

        const allThreatsArrays = await Promise.all(allThreatsPromises)
        allThreats = allThreatsArrays.flat()
        if (latestRequestIdRef.current !== requestId) {
          return
        }
        setTotalItems(allThreats.length)
      }

      if (process.env.NODE_ENV === 'development') {
        console.log("[useThreats] Total threats fetched:", allThreats.length)
      }

      allThreats = dedupeThreatRecords(allThreats)
      
      // Transform API response to match our incident structure
      const transformedIncidents = allThreats.map((threat: any) => {
        // Handle screenshots
        let screenshots: string[] = []
        if (threat.screenshot) {
          if (typeof threat.screenshot === 'string' && (threat.screenshot.startsWith('http://') || threat.screenshot.startsWith('https://'))) {
            screenshots = [threat.screenshot]
          }
        }
        if (Array.isArray(threat.screenshots) && threat.screenshots.length > 0) {
          screenshots = [...screenshots, ...threat.screenshots.filter((s: string) => s && (s.startsWith('http://') || s.startsWith('https://')))]
        }
        if (screenshots.length === 0) {
          screenshots = ["/placeholder.jpg"] // Fallback
        }
        
        // Handle attachments (single URL or array from API)
        let attachments: string[] = []
        if (threat.attachment && typeof threat.attachment === "string" && (threat.attachment.startsWith("http://") || threat.attachment.startsWith("https://"))) {
          attachments = [threat.attachment]
        }
        if (Array.isArray(threat.attachments) && threat.attachments.length > 0) {
          attachments = [...attachments, ...threat.attachments.filter((a: string) => a && (a.startsWith("http://") || a.startsWith("https://")))]
        }
        
        // Safely extract dates - use a fixed fallback date to avoid hydration errors
        const fallbackDate = '2025-01-01T00:00:00.000Z' // Fixed date for hydration safety
        const detectedAtDate = getSafeDate(threat, 'detectedAt', 'firstSeen', 'createdAt', 'date') || fallbackDate
        const modifiedAtDate = getSafeDate(threat, 'updatedAt', 'modifiedAt', 'lastSeen', 'detectedAt', 'createdAt', 'date') || detectedAtDate
        const displayDate = getSafeDate(threat, 'createdAt', 'detectedAt', 'firstSeen', 'date') || detectedAtDate
        
        // Get organization info from threat data or find by org_id
        const threatOrgId = threat.organization?.org_id || threat.organization?.id || threat.organizationId
        const org = threatOrgId ? organizations.find(o => o.id === threatOrgId) : null
        const orgName = org?.name || threat.organization?.brandName || threat.organization?.organization_name || "Unknown Organization"
        const finalOrgId = threatOrgId || org?.id || "unknown"
        
        // Generate deterministic fallback IDs to avoid hydration errors
        // Use threat data to create stable IDs instead of Date.now()/Math.random()
        // Create a simple hash from threat data for uniqueness
        const createHash = (str: string): string => {
          let hash = 0
          for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i)
            hash = ((hash << 5) - hash) + char
            hash = hash & hash // Convert to 32bit integer
          }
          return Math.abs(hash).toString(36)
        }
        const threatKey = `${threat.url || threat.incidentId || 'unknown'}-${threat.createdAt || threat.discoveryDate || 'no-date'}-${threat.id || 'no-id'}`
        const fallbackId = threat.id ? `INC-${String(threat.id)}` : `INC-${createHash(threatKey)}`
        const fallbackFindingId = threat.id ? `FND-${String(threat.id)}` : `FND-${createHash(threatKey)}`
        
        // Ensure findingId is always a string
        const rawFindingId = threat.findingId || threat.id || fallbackFindingId
        const safeFindingId = String(rawFindingId)
        
        const resolvedIncidentId = String(
          threat.incidentId ??
            threat.incidentUUID ??
            threat.incidentUuid ??
            threat.uuid ??
            threat.id ??
            fallbackId,
        )
        const rawTagCandidates = [
          resolvedIncidentId,
          safeFindingId,
          threat.incidentId != null ? String(threat.incidentId) : null,
          threat.findingId != null ? String(threat.findingId) : null,
          threat.id != null ? String(threat.id) : null,
          threat.incident_id != null ? String(threat.incident_id) : null,
          threat.finding_id != null ? String(threat.finding_id) : null,
          threat.incidentUUID != null ? String(threat.incidentUUID) : null,
          threat.incidentUuid != null ? String(threat.incidentUuid) : null,
          threat.uuid != null ? String(threat.uuid) : null,
          threat.threatId != null ? String(threat.threatId) : null,
          threat.threat_id != null ? String(threat.threat_id) : null,
          threat.recordId != null ? String(threat.recordId) : null,
          threat.incident?.id != null ? String(threat.incident.id) : null,
          threat.finding?.id != null ? String(threat.finding.id) : null,
        ]
          .filter((value): value is string => Boolean(value && String(value).trim().length > 0))
          .flatMap((value) => {
            const normalized = value.trim()
            const stripped = normalized.replace(/^(INC-|FND-)/i, "")
            return stripped && stripped !== normalized ? [normalized, stripped] : [normalized]
          })
        const tagTargetIds = Array.from(new Set(rawTagCandidates))

        return {
          id: resolvedIncidentId,
          findingId: safeFindingId,
          tagTargetIds,
          title: threat.title || threat.type || "Threat",
          summary: threat.description || threat.summary || "No description available",
          url: resolveThreatUrl(threat) || threat.url || "",
          platformSource: String(threat.platformSource || threat.platform_source || threat.platform || "unknown"),
          platformSourceLabel:
            typeof threat.platformSourceLabel === "string"
              ? threat.platformSourceLabel
              : typeof threat.platform_source_label === "string"
                ? threat.platform_source_label
                : undefined,
          platformSourceIconUrl:
            typeof threat.platformSourceIconUrl === "string"
              ? threat.platformSourceIconUrl
              : typeof threat.platform_source_icon_url === "string"
                ? threat.platform_source_icon_url
                : undefined,
          organizationId: finalOrgId,
          organizationName: orgName,
          severity: normalizeSeverity(threat.severity || "Medium"),
          status: statusFromApiFormat(threat.threatStatus || threat.status || "awaiting feedback"),
          type: threat.type || "Unknown",
          tags: (
            Array.isArray(threat.tags) ? threat.tags :
            Array.isArray(threat.tag) ? threat.tag :
            []
          )
            .filter((t: any) => typeof t === "string" && t.trim().length > 0)
            .map((t: string) => t.trim()),
          source: normalizeDetectionSource(threat.reportedBy),
          mttr:
            threat.mttr != null && String(threat.mttr).trim().length > 0
              ? String(threat.mttr).trim()
              : "-",
          added: displayDate,
          modified: modifiedAtDate,
          screenshots: screenshots,
          attachments: attachments,
          comments: threat.comments || [],
          commentCount: resolveThreatCommentCount(threat),
          timeline: threat.timeline || [],
        }
      })
      
      if (process.env.NODE_ENV === 'development') {
        console.log("[useThreats] Transformed incidents:", transformedIncidents.length)
      }
      if (latestRequestIdRef.current !== requestId) {
        return
      }
      const incidentsWithTagOverrides = applyThreatTagOverrides(transformedIncidents)
      setIncidents(incidentsWithTagOverrides)
      if (cacheKey) {
        writeThreatsCache(cacheKey, incidentsWithTagOverrides)
      }
    } catch (err: any) {
      if (latestRequestIdRef.current !== requestId) {
        return
      }
      console.error("Error fetching threats:", err)
      setError(err.message || "Failed to fetch threats")
      setIncidents([])
      setTotalItems(0)
    } finally {
      if (latestRequestIdRef.current === requestId) {
        setIsLoading(false)
      }
      if (inFlightScopeKeyRef.current === currentScopeKey) {
        inFlightScopeKeyRef.current = null
      }
    }
  }, [
    currentScopeKey,
    effectiveOrgIdsToFetch,
    organizations,
    hasHydratedSelectedOrganizations,
    shouldUseUnscopedAllOrganizations,
    hookOptions?.allOrganizationsQueryParams,
  ])

  const applyLocalTagOverrides = useCallback((tagUpdates: Record<string, string[]>) => {
    const normalizedEntries = Array.from(
      new Map(
        Object.entries(tagUpdates || {}).flatMap(([incidentId, tags]) => {
          const normalizedIncidentId = String(incidentId || "").trim()
          if (!normalizedIncidentId) {
            return []
          }

          return [[normalizedIncidentId, normalizeIncidentTags(tags)]]
        }),
      ).entries(),
    )

    if (normalizedEntries.length === 0) {
      return
    }

    const now = Date.now()
    const nextOverrides = readThreatTagOverrides()
    normalizedEntries.forEach(([incidentId, tags]) => {
      nextOverrides[incidentId] = { tags, timestamp: now }
    })
    writeThreatTagOverrides(nextOverrides)

    const cacheKey =
      !shouldUseUnscopedAllOrganizations && effectiveOrgIdsToFetch.length > 0
        ? getThreatsCacheKey(effectiveOrgIdsToFetch)
        : null

    setIncidents((prev) => {
      let didChange = false
      const nextIncidents = prev.map((incident) => {
        const updatedTags = normalizedEntries.find(([incidentId]) => incidentId === incident.id)?.[1]
        if (!updatedTags || areIncidentTagsEqual(incident.tags, updatedTags)) {
          return incident
        }

        didChange = true
        return {
          ...incident,
          tags: updatedTags,
        }
      })

      if (didChange && cacheKey) {
        writeThreatsCache(cacheKey, nextIncidents)
      }

      return didChange ? nextIncidents : prev
    })
  }, [effectiveOrgIdsToFetch, shouldUseUnscopedAllOrganizations])

  const applyLocalCommentCounts = useCallback((commentCounts: Record<string, number>) => {
    const normalizedEntries = Array.from(
      new Map(
        Object.entries(commentCounts || {}).flatMap(([incidentId, count]) => {
          const normalizedIncidentId = String(incidentId || "").trim()
          if (!normalizedIncidentId || !Number.isFinite(count)) {
            return []
          }

          return [[normalizedIncidentId, Math.max(0, Math.floor(count))]]
        }),
      ).entries(),
    )

    if (normalizedEntries.length === 0) {
      return
    }

    const cacheKey =
      !shouldUseUnscopedAllOrganizations && effectiveOrgIdsToFetch.length > 0
        ? getThreatsCacheKey(effectiveOrgIdsToFetch)
        : null

    setIncidents((prev) => {
      let didChange = false
      const nextIncidents = prev.map((incident) => {
        const updatedCount = normalizedEntries.find(([incidentId]) => incidentId === incident.id)?.[1]
        if (updatedCount === undefined || incident.commentCount === updatedCount) {
          return incident
        }

        didChange = true
        return {
          ...incident,
          commentCount: updatedCount,
        }
      })

      if (didChange && cacheKey) {
        writeThreatsCache(cacheKey, nextIncidents)
      }

      return didChange ? nextIncidents : prev
    })
  }, [effectiveOrgIdsToFetch, shouldUseUnscopedAllOrganizations])

  useEffect(() => {
    if (!currentScopeKey) {
      return
    }

    if (previousScopeKeyRef.current === currentScopeKey) {
      return
    }

    previousScopeKeyRef.current = currentScopeKey
    setIncidents([])
    setTotalItems(0)
    setError(null)
    setIsLoading(true)
  }, [currentScopeKey])

  // Merge promoted incidents
  useEffect(() => {
    if (typeof window === "undefined") return
    const mergePromoted = () => {
      const promoted = getPromotedIncidents()
      if (promoted.length === 0) return
      setIncidents((prev) => {
        const existing = new Set(prev.map((item) => item.findingId))
        const additions = promoted.filter((item) => !existing.has(item.findingId))
        return additions.length ? [...additions, ...prev] : prev
      })
    }
    mergePromoted()
    const handlePromotion = () => mergePromoted()
    window.addEventListener(PROMOTION_EVENT, handlePromotion)
    window.addEventListener("storage", handlePromotion)
    return () => {
      window.removeEventListener(PROMOTION_EVENT, handlePromotion)
      window.removeEventListener("storage", handlePromotion)
    }
  }, [])

  // Hydrate recent threats from a small local cache so dashboard and Threats Hub can
  // paint quickly on first load / hard refresh, then refresh in the background.
  useEffect(() => {
    if (organizations.length === 0 || !hasHydratedSelectedOrganizations) {
      return
    }

    if (shouldUseUnscopedAllOrganizations) {
      return
    }

    const cacheKey = getThreatsCacheKey(effectiveOrgIdsToFetch)
    const cachedIncidents = readThreatsCache(cacheKey)

    if (cachedIncidents && cachedIncidents.length > 0) {
      const incidentsWithTagOverrides = applyThreatTagOverrides(cachedIncidents)
      setIncidents(incidentsWithTagOverrides)
      setTotalItems(incidentsWithTagOverrides.length)
      if (incidentsWithTagOverrides !== cachedIncidents) {
        writeThreatsCache(cacheKey, incidentsWithTagOverrides)
      }
    }
  }, [effectiveOrgIdsToFetch, organizations, hasHydratedSelectedOrganizations, shouldUseUnscopedAllOrganizations, currentScopeKey])

  // Fetch threats only after organizations are ready and the Threat Hub org selection
  // has finished hydrating from localStorage. This prevents refresh-time fetches from
  // running with an empty selection before the real selected orgs are restored.
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      console.log("[useThreats] useEffect triggered:", {
        orgsLength: organizations.length,
        selectedOrgs: selectedOrganizations,
        hasHydratedSelectedOrganizations,
        currentScopeKey,
      })
    }
    if (organizations.length > 0 && hasHydratedSelectedOrganizations && currentScopeKey) {
      fetchThreats()
    } else {
      if (process.env.NODE_ENV === 'development') {
        console.log("[useThreats] Not fetching - organizations or Threat Hub selection not ready yet")
      }
    }
  }, [selectedOrganizations, organizations.length, hasHydratedSelectedOrganizations, currentScopeKey, fetchThreats])

  const refetch = useCallback(() => fetchThreats({ bustCache: true }), [fetchThreats])

  return {
    incidents,
    totalItems,
    isLoading,
    error,
    refetch,
    applyLocalTagOverrides,
    applyLocalCommentCounts,
  }
}
