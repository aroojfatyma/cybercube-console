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

export type FakeHiringFinding = {
  id: string
  findingId: string
  public_id?: string
  section: "Fake Hiring"
  subsection: "Fake Hiring"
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
}

export function useFakeHiring(options?: WorkspaceFetchOptions) {
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const [findings, setFindings] = useState<FakeHiringFinding[]>([])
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

  // Fetch fake hiring data from API
  const fetchFakeHiring = useCallback(async (force: boolean = false) => {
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
        const response = await apiClient.get<any>(`/incidents/fake-hiring?page=${page}&limit=${limit}`, undefined, true)
        if (response.error) {
          throw new Error(response.error)
        }
        const allFindings = extractArrayData(response)
        const transformedFindings: FakeHiringFinding[] = allFindings.map((finding: any) => {
          let screenshots: string[] = []
          if (finding.screenshot) {
            if (typeof finding.screenshot === 'string' && (finding.screenshot.startsWith('http://') || finding.screenshot.startsWith('https://'))) {
              screenshots = [finding.screenshot]
            }
          }
          if (Array.isArray(finding.screenshots) && finding.screenshots.length > 0) {
            screenshots = [...screenshots, ...finding.screenshots.filter((s: string) => s && (s.startsWith('http://') || s.startsWith('https://')))]
          }
          if (screenshots.length === 0) {
            screenshots = ["/placeholder.jpg"]
          }

          const fallbackDate = '2025-01-01T00:00:00.000Z'
          const detectedAtDate = getSafeDate(finding, 'detectedAt', 'discoveryDate', 'firstSeen', 'createdAt', 'date', 'created') || fallbackDate
          const modifiedAtDate = getSafeDate(finding, 'updatedAt', 'modifiedAt', 'lastSeen', 'detectedAt', 'createdAt', 'date', 'updated') || detectedAtDate
          const displayDate = getSafeDate(finding, 'createdAt', 'detectedAt', 'discoveryDate', 'firstSeen', 'date', 'created') || detectedAtDate

          const findingOrgId = finding.organization?.org_id || finding.organization?.organization_id || finding.organization?.id || finding.organizationId
          const org = findingOrgId ? organizations.find(o => o.id === findingOrgId) : null

          const createHash = (str: string): string => {
            let hash = 0
            for (let i = 0; i < str.length; i++) {
              const char = str.charCodeAt(i)
              hash = ((hash << 5) - hash) + char
              hash = hash & hash
            }
            return Math.abs(hash).toString(36)
          }

          const findingKey = `${finding.url || finding.jobUrl || finding.postingUrl || 'unknown'}-${finding.createdAt || finding.detectedAt || finding.discoveryDate || 'no-date'}-${finding.id || 'no-id'}`
          const fallbackId = finding.id ? `FND-${String(finding.id)}` : `FND-${createHash(findingKey)}`
          const fallbackFindingId = finding.findingId
            ? `FND-${String(finding.findingId)}`
            : finding.id
              ? `FND-${String(finding.id)}`
              : `FND-${createHash(findingKey)}`

          let findingUrl = finding.url || finding.jobUrl || finding.postingUrl || ""
          if (findingUrl && !findingUrl.startsWith('http://') && !findingUrl.startsWith('https://') && findingUrl.includes('.') && !findingUrl.includes('..') && findingUrl.trim().length > 0) {
            findingUrl = `https://${findingUrl.trim()}`
          }

          const findingTitle = finding.title || finding.jobTitle || finding.companyName || finding.url || "Fake Hiring"
          const evidenceText = finding.description || finding.summary || finding.evidence || finding.jobDescription || "No description available"
          const tags = finding.tags || finding.metadata?.tags || []

          return {
            id: String(finding.incidentId || finding.id || fallbackId),
            findingId: String(finding.findingId || finding.id || fallbackFindingId),
            public_id: finding.public_id || finding.publicId || undefined,
            section: "Fake Hiring" as const,
            subsection: "Fake Hiring" as const,
            title: findingTitle,
            url: findingUrl,
            severity: normalizeSeverity(finding.severity, "Medium"),
            status: normalizeStatus(finding.status || ""),
            source: finding.source || "External",
            created: formatDate(displayDate),
            modified: formatDate(modifiedAtDate),
            evidence: {
              screenshots,
              text: evidenceText,
            },
            metadata: {
              platform: finding.platform || "Web",
              type: finding.type || "Fake Hiring",
              tags: Array.isArray(tags) ? tags : [],
            },
            notes: finding.notes || finding.analystNotes || "",
            reportedBy: normalizeReportedBy(finding.reportedBy),
            organization: org ? { id: org.id, name: org.name } : undefined,
          }
        })
        setFindings(transformedFindings)
        setTotalItems(response.data?.total ?? transformedFindings.length)
        return
      }

      // Fetch fake hiring findings for all selected organizations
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

        let endpoint: string
        if (numericOrgId) {
          endpoint = `/incidents/fake-hiring/organization/${numericOrgId}`
        } else {
          endpoint = `/incidents/fake-hiring`
        }

        const response = await fetchAllPaginatedApiData<any>(endpoint, numericOrgId ? true : false)
        
        if (response.error) {
          // If org-specific endpoint fails, try the general endpoint
          const fallbackEndpoint = `/incidents/fake-hiring`
          const fallbackResponse = await fetchAllPaginatedApiData<any>(fallbackEndpoint, false)
          
          if (fallbackResponse.error) {
            return []
          }
          
          const allFindings = extractArrayData(fallbackResponse)
          // Filter by organization if possible - match by org_id hash
          const filtered = allFindings.filter((finding: any) => {
            const findingOrgId = finding.organization?.org_id || finding.organization?.organization_id
            return findingOrgId === orgIdHash
          })
          return filtered
        }
        
        const findingsList = extractArrayData(response)
        
        // If we used the general endpoint, filter by org_id hash
        if (!numericOrgId) {
          const filtered = findingsList.filter((finding: any) => {
            const findingOrgId = finding.organization?.org_id || finding.organization?.organization_id
            return findingOrgId === orgIdHash
          })
          return filtered
        }
        
        return findingsList
      })
      
      // Wait for all requests to complete
      const allFindingsArrays = await Promise.all(allFindingsPromises)
      const allFindings = allFindingsArrays.flat()
      
      // Transform API response to match our finding structure
      const transformedFindings: FakeHiringFinding[] = allFindings.map((finding: any) => {
        // Handle screenshots
        let screenshots: string[] = []
        if (finding.screenshot) {
          if (typeof finding.screenshot === 'string' && (finding.screenshot.startsWith('http://') || finding.screenshot.startsWith('https://'))) {
            screenshots = [finding.screenshot]
          }
        }
        if (Array.isArray(finding.screenshots) && finding.screenshots.length > 0) {
          screenshots = [...screenshots, ...finding.screenshots.filter((s: string) => s && (s.startsWith('http://') || s.startsWith('https://')))]
        }
        if (screenshots.length === 0) {
          screenshots = ["/placeholder.jpg"] // Fallback
        }
        
        // Safely extract dates
        const fallbackDate = '2025-01-01T00:00:00.000Z'
        const detectedAtDate = getSafeDate(finding, 'detectedAt', 'discoveryDate', 'firstSeen', 'createdAt', 'date', 'created') || fallbackDate
        const modifiedAtDate = getSafeDate(finding, 'updatedAt', 'modifiedAt', 'lastSeen', 'detectedAt', 'createdAt', 'date', 'updated') || detectedAtDate
        const displayDate = getSafeDate(finding, 'createdAt', 'detectedAt', 'discoveryDate', 'firstSeen', 'date', 'created') || detectedAtDate
        
        // Get organization info
        const findingOrgId = finding.organization?.org_id || finding.organization?.organization_id || finding.organization?.id || finding.organizationId
        const org = findingOrgId ? organizations.find(o => o.id === findingOrgId) : null
        
        // Generate stable IDs
        const createHash = (str: string): string => {
          let hash = 0
          for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i)
            hash = ((hash << 5) - hash) + char
            hash = hash & hash
          }
          return Math.abs(hash).toString(36)
        }
        
        const findingKey = `${finding.url || finding.jobUrl || finding.postingUrl || 'unknown'}-${finding.createdAt || finding.detectedAt || finding.discoveryDate || 'no-date'}-${finding.id || 'no-id'}`
        const fallbackId = finding.id ? `FND-${String(finding.id)}` : `FND-${createHash(findingKey)}`
        // Check findingId first, then fall back to id, then to hash
        const fallbackFindingId = finding.findingId 
          ? `FND-${String(finding.findingId)}` 
          : finding.id 
            ? `FND-${String(finding.id)}` 
            : `FND-${createHash(findingKey)}`
        
        // Extract URL - could be jobUrl, postingUrl, or url
        let findingUrl = finding.url || finding.jobUrl || finding.postingUrl || ""
        // If it's just a domain (no protocol), add https://
        if (findingUrl && 
            !findingUrl.startsWith('http://') && 
            !findingUrl.startsWith('https://') && 
            findingUrl.includes('.') &&
            !findingUrl.includes('..') && // No consecutive dots
            findingUrl.trim().length > 0) {
          findingUrl = `https://${findingUrl.trim()}`
        }
        
        // Extract title
        const findingTitle = finding.title || finding.jobTitle || finding.companyName || finding.url || "Fake Hiring"
        
        // Extract description/evidence text
        const evidenceText = finding.description || finding.summary || finding.evidence || finding.jobDescription || "No description available"
        
        // Extract tags
        const tags = finding.tags || finding.metadata?.tags || []
        
        return {
          id: String(finding.incidentId || finding.id || fallbackId),
          findingId: String(finding.findingId || finding.id || fallbackFindingId),
          public_id: finding.public_id || finding.publicId || undefined,
          section: "Fake Hiring" as const,
          subsection: "Fake Hiring" as const,
          title: findingTitle,
          url: findingUrl,
          severity: normalizeSeverity(finding.severity, "Medium"),
          status: normalizeStatus(finding.status || ""),
          source: finding.source || "External",
          created: formatDate(displayDate),
          modified: formatDate(modifiedAtDate),
          evidence: {
            screenshots: screenshots,
            text: evidenceText,
          },
          metadata: {
            platform: finding.platform || "Web",
            type: finding.type || "Fake Hiring",
            tags: Array.isArray(tags) ? tags : [],
          },
          notes: finding.notes || finding.analystNotes || "",
          reportedBy: normalizeReportedBy(finding.reportedBy),
          organization: org ? { id: org.id, name: org.name } : undefined,
        }
      })
      
      setFindings(transformedFindings)
      setTotalItems(transformedFindings.length)
    } catch (err: any) {
      setError(err.message || "Failed to fetch fake hiring data")
      setFindings([])
      setTotalItems(0)
    } finally {
      setIsLoading(false)
      fetchingRef.current = false
    }
  }, [selectedOrganizations, organizations, options, useNumericOrgIdInGet, effectiveOrgIdsToFetch, shouldUseUnscopedAllOrganizations])

  // Fetch when organization is selected or organizations are loaded
  useEffect(() => {
    if (organizations.length > 0) {
      // Wait for initial state to be set from localStorage before first fetch
      if (!hasInitializedFromStorage.current) {
        hasInitializedFromStorage.current = true
        const timeoutId = setTimeout(() => {
          fetchFakeHiring()
        }, 50) // Small delay to let localStorage state initialize
        return () => clearTimeout(timeoutId)
      }
      fetchFakeHiring()
    }
  }, [selectedOrganizations, organizations.length, fetchFakeHiring])

  return {
    findings,
    totalItems,
    isLoading,
    error,
    refetch: () => fetchFakeHiring(true), // Force refetch to bypass guard
  }
}
