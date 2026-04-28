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

export type DataExposureFinding = {
  id: string
  findingId: string
  public_id?: string
  section: "Data Exposure"
  subsection: "Exposed Docs" | "Exposed Emails" | "Exposed Tokens" | "Exposed Repositories" | "Exposed Buckets" | "Exposed Pastes"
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

export function useDataExposure(options?: WorkspaceFetchOptions) {
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const [findings, setFindings] = useState<DataExposureFinding[]>([])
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

  // Fetch data exposure data from API
  const fetchDataExposure = useCallback(async (force: boolean = false) => {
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
        const subsection = options.activeSubsection || "Exposed Docs"
        const page = options.currentPage ?? 1
        const limit = options.itemsPerPage ?? 10
        const endpointMap: Record<string, string> = {
          "Exposed Docs": "/data-exposure/exposed-docs",
          "Exposed Emails": "/data-exposure/exposed-emails",
          "Exposed Tokens": "/data-exposure/exposed-tokens",
          "Exposed Repositories": "/data-exposure/exposed-repos",
          "Exposed Buckets": "/data-exposure/exposed-buckets",
          "Exposed Pastes": "/data-exposure/exposed-pastes",
        }
        const endpointBase = endpointMap[subsection] || "/data-exposure/exposed-docs"
        const response = await apiClient.get<any>(`${endpointBase}?page=${page}&limit=${limit}`, undefined, true)
        if (response.error) {
          throw new Error(response.error)
        }

        const allRawFindings = extractArrayData(response).map((item: any) => ({ ...item, _subsection: subsection }))
        const allFindings: DataExposureFinding[] = allRawFindings.map((item: any) => {
          const subsectionName = item._subsection as "Exposed Docs" | "Exposed Emails" | "Exposed Tokens" | "Exposed Repositories" | "Exposed Buckets" | "Exposed Pastes"

          let itemId: string
          if (item.id) {
            itemId = String(item.id)
          } else {
            const prefix = subsectionName === "Exposed Docs" ? "DOC"
              : subsectionName === "Exposed Emails" ? "EMAIL"
              : subsectionName === "Exposed Tokens" ? "TOKEN"
              : subsectionName === "Exposed Repositories" ? "REPO"
              : subsectionName === "Exposed Buckets" ? "BUCKET"
              : "PASTE"

            const urlField = subsectionName === "Exposed Repositories" ? item.repositoryUrl
              : subsectionName === "Exposed Buckets" ? item.bucketUrl
              : subsectionName === "Exposed Pastes" ? item.pasteUrl
              : subsectionName === "Exposed Emails" ? item.email
              : item.url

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

          if (subsectionName === "Exposed Docs") {
            title = item.title || item.filename || item.url || "Exposed Document"
            url = item.url || ""
          } else if (subsectionName === "Exposed Emails") {
            title = item.title || item.url || "Exposed Email"
            url = item.url || ""
          } else if (subsectionName === "Exposed Tokens") {
            title = item.title || item.tokenType || "Exposed Token"
            url = item.url || ""
          } else if (subsectionName === "Exposed Repositories") {
            title = item.title || item.repositoryUrl || "Exposed Repository"
            url = item.repositoryUrl || item.url || ""
          } else if (subsectionName === "Exposed Buckets") {
            title = item.title || item.bucketUrl || "Exposed Bucket"
            url = item.bucketUrl || item.url || ""
          } else {
            title = item.title || item.pasteUrl || "Exposed Paste"
            url = item.pasteUrl || item.url || ""
          }

          const platform = subsectionName === "Exposed Repositories" ? "Git"
            : subsectionName === "Exposed Buckets" ? "Cloud Storage"
            : subsectionName === "Exposed Pastes" ? "Pastebin"
            : item.platform || "Web"

          return {
            id: itemId,
            findingId: `FND-${itemId}`,
            public_id: item.public_id || item.publicId || undefined,
            section: "Data Exposure" as const,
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
              platform,
              type: subsectionName,
              tags: item.tags || [],
            },
            notes: item.notes || "",
            reportedBy: normalizeReportedBy(item.reportedBy),
            organization: org ? { id: org.id, name: org.name } : undefined,
            email: subsectionName === "Exposed Emails" ? (item.email !== null && item.email !== undefined ? item.email : null) : undefined,
          }
        })

        setFindings(allFindings)
        setTotalItems(response.data?.total ?? allFindings.length)
        return
      }

      // Fetch all six types: Docs, Emails, Tokens, Repos, Buckets, Pastes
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

        const docsEndpoint = numericOrgId
          ? `/data-exposure/exposed-docs/organization/${numericOrgId}`
          : `/data-exposure/exposed-docs`
        
        const emailsEndpoint = numericOrgId
          ? `/data-exposure/exposed-emails/organization/${numericOrgId}`
          : `/data-exposure/exposed-emails`
        
        const tokensEndpoint = numericOrgId
          ? `/data-exposure/exposed-tokens/organization/${numericOrgId}`
          : `/data-exposure/exposed-tokens`
        
        const reposEndpoint = numericOrgId
          ? `/data-exposure/exposed-repos/organization/${numericOrgId}`
          : `/data-exposure/exposed-repos`
        
        const bucketsEndpoint = numericOrgId
          ? `/data-exposure/exposed-buckets/organization/${numericOrgId}`
          : `/data-exposure/exposed-buckets`
        
        const pastesEndpoint = numericOrgId
          ? `/data-exposure/exposed-pastes/organization/${numericOrgId}`
          : `/data-exposure/exposed-pastes`
        
        // Fetch all endpoints in parallel
        const [docsResponse, emailsResponse, tokensResponse, reposResponse, bucketsResponse, pastesResponse] = await Promise.allSettled([
          fetchAllPaginatedApiData<any>(docsEndpoint, numericOrgId ? true : false),
          fetchAllPaginatedApiData<any>(emailsEndpoint, numericOrgId ? true : false),
          fetchAllPaginatedApiData<any>(tokensEndpoint, numericOrgId ? true : false),
          fetchAllPaginatedApiData<any>(reposEndpoint, numericOrgId ? true : false),
          fetchAllPaginatedApiData<any>(bucketsEndpoint, numericOrgId ? true : false),
          fetchAllPaginatedApiData<any>(pastesEndpoint, numericOrgId ? true : false),
        ])
        
        // Helper to extract response from Promise.allSettled result
        const getResponse = (result: PromiseSettledResult<any>) => {
          if (result.status === 'fulfilled') {
            return result.value
          } else {
            return { error: result.reason?.message || 'Request failed', data: null }
          }
        }
        
        const docsRes = getResponse(docsResponse)
        const emailsRes = getResponse(emailsResponse)
        const tokensRes = getResponse(tokensResponse)
        const reposRes = getResponse(reposResponse)
        const bucketsRes = getResponse(bucketsResponse)
        const pastesRes = getResponse(pastesResponse)
        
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
        const [docs, emails, tokens, repos, buckets, pastes] = await Promise.all([
          processSubsection(docsRes, "/data-exposure/exposed-docs", "Exposed Docs"),
          processSubsection(emailsRes, "/data-exposure/exposed-emails", "Exposed Emails"),
          processSubsection(tokensRes, "/data-exposure/exposed-tokens", "Exposed Tokens"),
          processSubsection(reposRes, "/data-exposure/exposed-repos", "Exposed Repositories"),
          processSubsection(bucketsRes, "/data-exposure/exposed-buckets", "Exposed Buckets"),
          processSubsection(pastesRes, "/data-exposure/exposed-pastes", "Exposed Pastes"),
        ])
        
        // Return all findings for this organization
        return [...docs, ...emails, ...tokens, ...repos, ...buckets, ...pastes]
      })
      
      // Wait for all requests to complete
      const allFindingsArrays = await Promise.all(allFindingsPromises)
      const allRawFindings = allFindingsArrays.flat()
      
      // Transform API response to match our finding structure
      const allFindings: DataExposureFinding[] = allRawFindings.map((item: any) => {
      
        // Determine subsection-specific fields
        const subsection = item._subsection as "Exposed Docs" | "Exposed Emails" | "Exposed Tokens" | "Exposed Repositories" | "Exposed Buckets" | "Exposed Pastes"
        
        // Generate ID based on subsection
        let itemId: string
        if (item.id) {
          itemId = String(item.id)
        } else {
          const prefix = subsection === "Exposed Docs" ? "DOC" 
            : subsection === "Exposed Emails" ? "EMAIL"
            : subsection === "Exposed Tokens" ? "TOKEN"
            : subsection === "Exposed Repositories" ? "REPO"
            : subsection === "Exposed Buckets" ? "BUCKET"
            : "PASTE"
          
          const urlField = subsection === "Exposed Repositories" ? item.repositoryUrl
            : subsection === "Exposed Buckets" ? item.bucketUrl
            : subsection === "Exposed Pastes" ? item.pasteUrl
            : subsection === "Exposed Emails" ? item.email
            : item.url
          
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
        
        if (subsection === "Exposed Docs") {
          title = item.title || item.filename || item.url || "Exposed Document"
          url = item.url || ""
        } else if (subsection === "Exposed Emails") {
          title = item.title || item.url || "Exposed Email"
          url = item.url || ""
        } else if (subsection === "Exposed Tokens") {
          title = item.title || item.tokenType || "Exposed Token"
          url = item.url || ""
        } else if (subsection === "Exposed Repositories") {
          title = item.title || item.repositoryUrl || "Exposed Repository"
          url = item.repositoryUrl || item.url || ""
        } else if (subsection === "Exposed Buckets") {
          title = item.title || item.bucketUrl || "Exposed Bucket"
          url = item.bucketUrl || item.url || ""
        } else { // Exposed Pastes
          title = item.title || item.pasteUrl || "Exposed Paste"
          url = item.pasteUrl || item.url || ""
        }
        
        // Determine platform based on subsection
        const platform = subsection === "Exposed Repositories" ? "Git"
          : subsection === "Exposed Buckets" ? "Cloud Storage"
          : subsection === "Exposed Pastes" ? "Pastebin"
          : item.platform || "Web"
        
        return {
          id: itemId,
          findingId: `FND-${itemId}`,
          public_id: item.public_id || item.publicId || undefined,
          section: "Data Exposure" as const,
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
            platform,
            type: subsection,
            tags: item.tags || [],
          },
          notes: item.notes || "",
          reportedBy: normalizeReportedBy(item.reportedBy),
          organization: org ? { id: org.id, name: org.name } : undefined,
          // Exposed Emails specific field
          email: subsection === "Exposed Emails" ? (item.email !== null && item.email !== undefined ? item.email : null) : undefined,
        }
      })
      
      setFindings(allFindings)
      setTotalItems(allFindings.length)
    } catch (err: any) {
      setError(err?.message || "Failed to fetch data exposure findings")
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
        fetchDataExposure()
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [organizations.length, fetchDataExposure])

  // Refetch when selected organizations change
  useEffect(() => {
    if (hasInitializedFromStorage.current) {
      fetchDataExposure()
    }
  }, [selectedOrganizations.length, fetchDataExposure])

  return {
    findings,
    totalItems,
    isLoading,
    error,
    refetch: () => fetchDataExposure(true), // Force refetch to bypass guard
  }
}
