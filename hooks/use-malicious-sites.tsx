"use client"

import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { fetchAllPaginatedApiData } from "@/lib/paginated-api"
import { useWorkspaceApiOptions } from "@/contexts/workspace-api-options"
import { getOrgIdsToFetch, getNumericOrgId } from "@/lib/cubex-org-ids"
import { getSafeDate, formatDate, normalizeStatus, normalizeSeverity } from "@/lib/finding-utils"
import { normalizeReportedBy } from "@/app/cubex/(cubex-app)/workspace/utils/reported-by"

export type MaliciousSitesFinding = {
  id: string
  findingId: string
  public_id?: string
  section: "Malicious Sites"
  subsection: "Phishing" | "Bogus Site" | "Clone Site" | "Fake Survey" | "Malicious Redirect"
  title: string
  url: string
  severity: "Critical" | "High" | "Medium" | "Low"
  status: string
  source: string
  created: string
  modified: string
  evidence: {
    screenshots: string[]
    text: string
  }
  metadata: {
    platform: string
    type: string
    tags: string[]
  }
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
  activeSubsection?: string
}

export function useMaliciousSites(options?: WorkspaceFetchOptions) {
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const [findings, setFindings] = useState<MaliciousSitesFinding[]>([])
  const [totalItems, setTotalItems] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fetchingRef = useRef(false)
  const hasInitializedFromStorage = useRef(false)
  const { useNumericOrgIdInGet } = useWorkspaceApiOptions()
  const shouldUseUnscopedAllOrganizations =
    selectedOrganizations.length === 0 && options?.enabled === true && isInternalUser
  const effectiveOrgIdsToFetch = useMemo(() => {
    if (selectedOrganizations.length > 0) return getOrgIdsToFetch(organizations, selectedOrganizations)
    if (options?.enabled && !isInternalUser) {
      if (isProfileLoading) return []
      return organizations.map((organization) => organization.id).filter((organizationId): organizationId is string => Boolean(organizationId))
    }
    return getOrgIdsToFetch(organizations, selectedOrganizations)
  }, [selectedOrganizations, organizations, options?.enabled, isInternalUser, isProfileLoading])

  // Fetch malicious sites data from API
  const fetchMaliciousSites = useCallback(async (force: boolean = false) => {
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
        const subsection = options.activeSubsection || "Phishing"
        const page = options.currentPage ?? 1
        const limit = options.itemsPerPage ?? 10
        const endpointMap: Record<string, string> = {
          Phishing: "/malicious-sites/phishing",
          "Bogus Site": "/malicious-sites/bogus-site",
          "Clone Site": "/malicious-sites/clone-site",
          "Fake Survey": "/malicious-sites/fake-survey",
          "Malicious Redirect": "/malicious-sites/malicious-redirect",
        }
        const endpointBase = endpointMap[subsection] || "/malicious-sites/phishing"
        const response = await apiClient.get<any>(`${endpointBase}?page=${page}&limit=${limit}`, undefined, true)
        if (response.error) {
          throw new Error(response.error)
        }

        const allRawFindings = extractArrayData(response).map((item: any) => ({ ...item, _subsection: subsection }))
        const allFindings: MaliciousSitesFinding[] = allRawFindings.map((item: any) => {
          const subsectionName = item._subsection as "Phishing" | "Bogus Site" | "Clone Site" | "Fake Survey" | "Malicious Redirect"

          let itemId: string
          if (item.id) {
            itemId = String(item.id)
          } else {
            const prefix = subsectionName === "Phishing" ? "PHISH"
              : subsectionName === "Bogus Site" ? "BOGUS"
              : subsectionName === "Clone Site" ? "CLONE"
              : subsectionName === "Fake Survey" ? "SURVEY"
              : "REDIRECT"
            const urlField = subsectionName === "Malicious Redirect"
              ? (item.sourceUrl || item.url || "")
              : (item.url || "")
            itemId = `${prefix}-${(urlField || "").replace(/[^a-zA-Z0-9]/g, "").substring(0, 8).toUpperCase() || "UNKNOWN"}`
          }

          const itemOrgId = item.organization?.org_id || item.organization?.organization_id || item.organization?.id || item.organizationId
          const org = itemOrgId ? organizations.find(o => o.id === itemOrgId) : null

          const fallbackDate = '2025-01-01T00:00:00.000Z'
          const createdDate = getSafeDate(item, "discoveryDate", "created", "createdAt", "detectedAt") || fallbackDate
          const modifiedDate = getSafeDate(item, "updatedAt", "modified", "updated") || createdDate
          const created = formatDate(createdDate)
          const modified = formatDate(modifiedDate)

          let title: string
          let url: string
          if (subsectionName === "Malicious Redirect") {
            url = item.sourceUrl || item.url || ""
            title = item.title || url || "Malicious Redirect"
          } else {
            url = item.url || ""
            title = item.title || url || (subsectionName === "Phishing" ? "Phishing Site"
              : subsectionName === "Bogus Site" ? "Bogus Site"
              : subsectionName === "Clone Site" ? "Clone Site"
              : "Fake Survey")
          }

          return {
            id: itemId,
            findingId: `FND-${itemId}`,
            public_id: item.public_id || item.publicId || undefined,
            section: "Malicious Sites" as const,
            subsection: subsectionName,
            title,
            url,
            severity: normalizeSeverity(item.severity, "Medium"),
            status: normalizeStatus(item.status),
            source: item.source || "External",
            created,
            modified,
            evidence: {
              screenshots: item.screenshot ? [item.screenshot] : [],
              text: item.description || item.summary || "",
            },
            metadata: {
              platform: item.platform || "Web",
              type: subsectionName,
              tags: item.tags || [],
            },
            notes: item.notes || "",
            reportedBy: normalizeReportedBy(item.reportedBy),
            organization: org ? { id: org.id, name: org.name } : undefined,
            similarityPercent: subsectionName === "Clone Site" ? (item.similarityPercent !== null && item.similarityPercent !== undefined ? item.similarityPercent : null) : undefined,
          }
        })

        setFindings(allFindings)
        setTotalItems(response.data?.total ?? allFindings.length)
        return
      }

      // Fetch all five types: Phishing, Bogus Site, Clone Site, Fake Survey, Malicious Redirect
      // Use robust approach: try org-specific endpoints when numeric ID available, fallback to general + client-side filtering
      const allFindingsPromises = orgsToFetch.map(async (orgIdHash) => {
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

        const phishingEndpoint = numericOrgId
          ? `/malicious-sites/phishing/organization/${numericOrgId}`
          : `/malicious-sites/phishing`
        
        const bogusEndpoint = numericOrgId
          ? `/malicious-sites/bogus-site/organization/${numericOrgId}`
          : `/malicious-sites/bogus-site`
        
        const cloneEndpoint = numericOrgId
          ? `/malicious-sites/clone-site/organization/${numericOrgId}`
          : `/malicious-sites/clone-site`
        
        const surveyEndpoint = numericOrgId
          ? `/malicious-sites/fake-survey/organization/${numericOrgId}`
          : `/malicious-sites/fake-survey`
        
        const redirectEndpoint = numericOrgId
          ? `/malicious-sites/malicious-redirect/organization/${numericOrgId}`
          : `/malicious-sites/malicious-redirect`
        
        // Fetch all endpoints in parallel
        const [phishingResponse, bogusResponse, cloneResponse, surveyResponse, redirectResponse] = await Promise.allSettled([
          fetchAllPaginatedApiData<any>(phishingEndpoint, numericOrgId ? true : false),
          fetchAllPaginatedApiData<any>(bogusEndpoint, numericOrgId ? true : false),
          fetchAllPaginatedApiData<any>(cloneEndpoint, numericOrgId ? true : false),
          fetchAllPaginatedApiData<any>(surveyEndpoint, numericOrgId ? true : false),
          fetchAllPaginatedApiData<any>(redirectEndpoint, numericOrgId ? true : false),
        ])
        
        // Helper to extract response from Promise.allSettled result
        const getResponse = (result: PromiseSettledResult<any>) => {
          if (result.status === 'fulfilled') {
            return result.value
          } else {
            return { error: result.reason?.message || 'Request failed', data: null }
          }
        }
        
        const phishingRes = getResponse(phishingResponse)
        const bogusRes = getResponse(bogusResponse)
        const cloneRes = getResponse(cloneResponse)
        const surveyRes = getResponse(surveyResponse)
        const redirectRes = getResponse(redirectResponse)
        
        // Process each subsection with fallback logic
        const processSubsection = async (response: any, fallbackEndpoint: string, subsectionName: string): Promise<any[]> => {
          let items: any[] = []
          
          if (response.error) {
            // If org-specific endpoint fails, try the general endpoint
            const fallbackResponse = await fetchAllPaginatedApiData<any>(fallbackEndpoint, false)
            if (!fallbackResponse.error && fallbackResponse.data) {
              const allItems = extractArrayData(fallbackResponse)
              // Filter by organization if possible - match by org_id hash
              items = allItems.filter((item: any) => {
                const itemOrgId = item.organization?.org_id || item.organization?.organization_id || item.organization?.id || item.organizationId
                return itemOrgId === orgIdHash
              })
            }
          } else {
            const itemsList = extractArrayData(response)
            // If we used the general endpoint, filter by org_id hash
            if (!numericOrgId) {
              items = itemsList.filter((item: any) => {
                const itemOrgId = item.organization?.org_id || item.organization?.organization_id || item.organization?.id || item.organizationId
                return itemOrgId === orgIdHash
              })
            } else {
              items = itemsList
            }
          }
          
          return items.map((item: any) => ({ ...item, _subsection: subsectionName }))
        }
        
        // Process all subsections
        const [phishing, bogus, clone, survey, redirect] = await Promise.all([
          processSubsection(phishingRes, "/malicious-sites/phishing", "Phishing"),
          processSubsection(bogusRes, "/malicious-sites/bogus-site", "Bogus Site"),
          processSubsection(cloneRes, "/malicious-sites/clone-site", "Clone Site"),
          processSubsection(surveyRes, "/malicious-sites/fake-survey", "Fake Survey"),
          processSubsection(redirectRes, "/malicious-sites/malicious-redirect", "Malicious Redirect"),
        ])
        
        // Return all findings for this organization
        return [...phishing, ...bogus, ...clone, ...survey, ...redirect]
      })
      
      // Wait for all requests to complete
      const allFindingsArrays = await Promise.all(allFindingsPromises)
      const allRawFindings = allFindingsArrays.flat()
      
      // Transform API response to match our finding structure
      const allFindings: MaliciousSitesFinding[] = allRawFindings.map((item: any) => {
      
        // Determine subsection-specific fields
        const subsection = item._subsection as "Phishing" | "Bogus Site" | "Clone Site" | "Fake Survey" | "Malicious Redirect"
        
        // Generate ID based on subsection
        let itemId: string
        if (item.id) {
          itemId = String(item.id)
        } else {
          const prefix = subsection === "Phishing" ? "PHISH"
            : subsection === "Bogus Site" ? "BOGUS"
            : subsection === "Clone Site" ? "CLONE"
            : subsection === "Fake Survey" ? "SURVEY"
            : "REDIRECT"
          
          // Malicious Redirect uses sourceUrl instead of url
          const urlField = subsection === "Malicious Redirect" 
            ? (item.sourceUrl || item.url || "")
            : (item.url || "")
          
          itemId = `${prefix}-${(urlField || "").replace(/[^a-zA-Z0-9]/g, "").substring(0, 8).toUpperCase() || "UNKNOWN"}`
        }
        
        // Get organization info
        const itemOrgId = item.organization?.org_id || item.organization?.organization_id || item.organization?.id || item.organizationId
        const org = itemOrgId ? organizations.find(o => o.id === itemOrgId) : null
        
        // Get dates
        const fallbackDate = '2025-01-01T00:00:00.000Z'
        const createdDate = getSafeDate(item, "discoveryDate", "created", "createdAt", "detectedAt") || fallbackDate
        const modifiedDate = getSafeDate(item, "updatedAt", "modified", "updated") || createdDate
        
        const created = formatDate(createdDate)
        const modified = formatDate(modifiedDate)
        
        // Determine title and URL based on subsection
        let title: string
        let url: string
        
        if (subsection === "Malicious Redirect") {
          // Malicious Redirect uses sourceUrl instead of url
          url = item.sourceUrl || item.url || ""
          title = item.title || url || "Malicious Redirect"
        } else {
          url = item.url || ""
          title = item.title || url || (subsection === "Phishing" ? "Phishing Site" 
            : subsection === "Bogus Site" ? "Bogus Site"
            : subsection === "Clone Site" ? "Clone Site"
            : "Fake Survey")
        }
        
        return {
          id: itemId,
          findingId: `FND-${itemId}`,
          public_id: item.public_id || item.publicId || undefined,
          section: "Malicious Sites" as const,
          subsection,
          title,
          url,
          severity: normalizeSeverity(item.severity, "Medium"),
          status: normalizeStatus(item.status),
          source: item.source || "External",
          created,
          modified,
          evidence: {
            screenshots: item.screenshot ? [item.screenshot] : [],
            text: item.description || item.summary || "",
          },
          metadata: {
            platform: item.platform || "Web",
            type: subsection,
            tags: item.tags || [],
          },
          notes: item.notes || "",
          reportedBy: normalizeReportedBy(item.reportedBy),
          organization: org ? { id: org.id, name: org.name } : undefined,
          // Clone Site specific field
          similarityPercent: subsection === "Clone Site" ? (item.similarityPercent !== null && item.similarityPercent !== undefined ? item.similarityPercent : null) : undefined,
        }
      })
      
      setFindings(allFindings)
      setTotalItems(allFindings.length)
    } catch (err: any) {
      setError(err?.message || "Failed to fetch malicious sites findings")
      setFindings([])
      setTotalItems(0)
    } finally {
      setIsLoading(false)
      fetchingRef.current = false
    }
  }, [organizations, options, selectedOrganizations, useNumericOrgIdInGet, effectiveOrgIdsToFetch, shouldUseUnscopedAllOrganizations])

  // Initial fetch on mount and when dependencies change
  useEffect(() => {
    if (organizations.length > 0 && !hasInitializedFromStorage.current) {
      // Small delay to ensure localStorage is initialized
      const timer = setTimeout(() => {
        hasInitializedFromStorage.current = true
        fetchMaliciousSites()
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [organizations.length, fetchMaliciousSites])

  // Refetch when selected organizations change
  useEffect(() => {
    if (hasInitializedFromStorage.current) {
      fetchMaliciousSites()
    }
  }, [selectedOrganizations.length, fetchMaliciousSites])

  return {
    findings,
    totalItems,
    isLoading,
    error,
    refetch: () => fetchMaliciousSites(true), // Force refetch to bypass guard
  }
}
