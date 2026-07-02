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

export type FakeAdsFinding = {
  id: string
  findingId: string
  public_id?: string
  section: "Fake Ads"
  subsection: "Social Media Ads" | "Google Ads"
  title: string
  url: string
  destinationUrl?: string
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
    keyword?: string
    matching?: string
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

export function useFakeAds(options?: WorkspaceFetchOptions) {
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const [findings, setFindings] = useState<FakeAdsFinding[]>([])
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

  // Fetch fake ads data from API
  const fetchFakeAds = useCallback(async (force: boolean = false) => {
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
        const subsection = options.activeSubsection === "Google Ads" ? "Google Ads" : "Social Media Ads"
        const page = options.currentPage ?? 1
        const limit = options.itemsPerPage ?? 10
        const endpointBase = subsection === "Google Ads" ? "/malvertising/google-ads" : "/malvertising/social-media-ads"
        const response = await apiClient.get<any>(`${endpointBase}?page=${page}&limit=${limit}`, undefined, true)
        if (response.error) {
          throw new Error(response.error)
        }

        const allAds = extractArrayData(response).map((ad: any) => ({ ...ad, _subsection: subsection }))
        const transformedFindings: FakeAdsFinding[] = allAds.map((ad: any) => {
          const fallbackDate = '2025-01-01T00:00:00.000Z'
          const detectedAtDate = getSafeDate(ad, 'detectionDate', 'detectedAt', 'firstSeen', 'createdAt', 'date', 'created') || fallbackDate
          const modifiedAtDate = getSafeDate(ad, 'updatedAt', 'modifiedAt', 'lastSeen', 'detectionDate', 'detectedAt', 'createdAt', 'date', 'updated') || detectedAtDate
          const displayDate = getSafeDate(ad, 'createdAt', 'detectionDate', 'detectedAt', 'firstSeen', 'date', 'created') || detectedAtDate

          const formatDateTime = (dateStr: string): string => {
            try {
              const date = new Date(dateStr)
              const year = date.getFullYear()
              const month = String(date.getMonth() + 1).padStart(2, '0')
              const day = String(date.getDate()).padStart(2, '0')
              const hours = String(date.getHours()).padStart(2, '0')
              const minutes = String(date.getMinutes()).padStart(2, '0')
              const seconds = String(date.getSeconds()).padStart(2, '0')
              return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
            } catch {
              return dateStr
            }
          }

          const adOrgId = ad.organization?.org_id || ad.organization?.organization_id || ad.organization?.id || ad.organizationId
          const org = adOrgId ? organizations.find(o => o.id === adOrgId) : null

          const createHash = (str: string): string => {
            let hash = 0
            for (let i = 0; i < str.length; i++) {
              const char = str.charCodeAt(i)
              hash = ((hash << 5) - hash) + char
              hash = hash & hash
            }
            return Math.abs(hash).toString(36)
          }

          const adKey = `${ad.adUrl || ad.url || 'unknown'}-${ad.createdAt || ad.detectionDate || 'no-date'}-${ad.id || 'no-id'}`
          const fallbackId = ad.id ? `FND-${String(ad.id)}` : `FND-${createHash(adKey)}`
          const fallbackFindingId = ad.findingId
            ? `FND-${String(ad.findingId)}`
            : ad.id
              ? `FND-${String(ad.id)}`
              : `FND-${createHash(adKey)}`

          const adUrl = ad.adUrl || ad.url || ""
          const destinationUrl = ad.destinationUrl || ""
          const adTitle = ad.title || ad.platform || (ad._subsection === "Social Media Ads" ? "Social Media Ad" : "Google Ad")
          const evidenceText = ad.description || ad.summary || ad.evidence || "No description available"
          const tags = ad.tags || ad.metadata?.tags || []
          const platform = ad.platform || (ad._subsection === "Social Media Ads" ? "Social Media" : "Google")

          return {
            id: String(ad.incidentId || ad.id || fallbackId),
            findingId: String(ad.findingId || ad.id || fallbackFindingId),
            public_id: ad.public_id || ad.publicId || undefined,
            section: "Fake Ads" as const,
            subsection: (ad._subsection || "Social Media Ads") as "Social Media Ads" | "Google Ads",
            title: adTitle,
            url: adUrl,
            destinationUrl: destinationUrl || undefined,
            severity: normalizeSeverity(ad.severity, "Low"),
            status: normalizeStatus(ad.status || ""),
            source: ad.source || "CyberCube",
            created: formatDateTime(displayDate),
            modified: formatDateTime(modifiedAtDate),
            evidence: {
              screenshots: [],
              text: evidenceText,
            },
            metadata: {
              platform,
              type: ad._subsection || "Fake Ad",
              tags: Array.isArray(tags) ? tags : [],
              keyword: ad.keyword || undefined,
              matching: ad.matching || undefined,
            },
            notes: ad.notes || ad.analystNotes || "",
            reportedBy: normalizeReportedBy(ad.reportedBy),
            organization: org ? { id: org.id, name: org.name } : undefined,
          }
        })

        setFindings(transformedFindings)
        setTotalItems(response.data?.total ?? transformedFindings.length)
        return
      }

      // Fetch both Social Media Ads and Google Ads for all selected organizations
      const allAdsPromises = orgsToFetch.flatMap(async (orgIdHash) => {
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

        const socialMediaEndpoint = numericOrgId
          ? `/malvertising/social-media-ads/organization/${numericOrgId}`
          : `/malvertising/social-media-ads`
        
        const socialMediaResponse = await fetchAllPaginatedApiData<any>(
          socialMediaEndpoint, 
          numericOrgId ? true : false // skipOrgId = true if org is in path
        )
        
        // Fetch Google Ads
        const googleAdsEndpoint = numericOrgId
          ? `/malvertising/google-ads/organization/${numericOrgId}`
          : `/malvertising/google-ads`
        
        const googleAdsResponse = await fetchAllPaginatedApiData<any>(
          googleAdsEndpoint, 
          numericOrgId ? true : false // skipOrgId = true if org is in path
        )
        
        // Process Social Media Ads
        let socialMediaAds: any[] = []
        if (socialMediaResponse.error) {
          // If org-specific endpoint fails, try the general endpoint
          const fallbackResponse = await fetchAllPaginatedApiData<any>("/malvertising/social-media-ads", false)
          if (!fallbackResponse.error && fallbackResponse.data) {
            const allAds = extractArrayData(fallbackResponse)
            // Filter by organization if possible - match by org_id hash
            socialMediaAds = allAds.filter((ad: any) => {
              const adOrgId = ad.organization?.org_id || ad.organization?.organization_id || ad.organization?.id || ad.organizationId
              return adOrgId === orgIdHash
            })
          }
        } else {
          const adsList = extractArrayData(socialMediaResponse)
          // If we used the general endpoint, filter by org_id hash
          if (!numericOrgId) {
            socialMediaAds = adsList.filter((ad: any) => {
              const adOrgId = ad.organization?.org_id || ad.organization?.organization_id || ad.organization?.id || ad.organizationId
              return adOrgId === orgIdHash
            })
          } else {
            socialMediaAds = adsList
          }
        }
        
        // Process Google Ads
        let googleAds: any[] = []
        if (googleAdsResponse.error) {
          // If org-specific endpoint fails, try the general endpoint
          const fallbackResponse = await fetchAllPaginatedApiData<any>("/malvertising/google-ads", false)
          if (!fallbackResponse.error && fallbackResponse.data) {
            const allAds = extractArrayData(fallbackResponse)
            // Filter by organization if possible - match by org_id hash
            googleAds = allAds.filter((ad: any) => {
              const adOrgId = ad.organization?.org_id || ad.organization?.organization_id || ad.organization?.id || ad.organizationId
              return adOrgId === orgIdHash
            })
          }
        } else {
          const adsList = extractArrayData(googleAdsResponse)
          // If we used the general endpoint, filter by org_id hash
          if (!numericOrgId) {
            googleAds = adsList.filter((ad: any) => {
              const adOrgId = ad.organization?.org_id || ad.organization?.organization_id || ad.organization?.id || ad.organizationId
              return adOrgId === orgIdHash
            })
          } else {
            googleAds = adsList
          }
        }
        
        // Return both types with their subsection identifiers
        return [
          ...socialMediaAds.map((ad: any) => ({ ...ad, _subsection: "Social Media Ads" })),
          ...googleAds.map((ad: any) => ({ ...ad, _subsection: "Google Ads" }))
        ]
      })
      
      // Wait for all requests to complete
      const allAdsArrays = await Promise.all(allAdsPromises)
      const allAds = allAdsArrays.flat()
      
      // Transform API response to match our finding structure
      const transformedFindings: FakeAdsFinding[] = allAds.map((ad: any) => {
        // Safely extract dates
        const fallbackDate = '2025-01-01T00:00:00.000Z'
        const detectedAtDate = getSafeDate(ad, 'detectionDate', 'detectedAt', 'firstSeen', 'createdAt', 'date', 'created') || fallbackDate
        const modifiedAtDate = getSafeDate(ad, 'updatedAt', 'modifiedAt', 'lastSeen', 'detectionDate', 'detectedAt', 'createdAt', 'date', 'updated') || detectedAtDate
        const displayDate = getSafeDate(ad, 'createdAt', 'detectionDate', 'detectedAt', 'firstSeen', 'date', 'created') || detectedAtDate
        
        // Format dates for display (YYYY-MM-DD HH:mm:ss)
        const formatDate = (dateStr: string): string => {
          try {
            const date = new Date(dateStr)
            const year = date.getFullYear()
            const month = String(date.getMonth() + 1).padStart(2, '0')
            const day = String(date.getDate()).padStart(2, '0')
            const hours = String(date.getHours()).padStart(2, '0')
            const minutes = String(date.getMinutes()).padStart(2, '0')
            const seconds = String(date.getSeconds()).padStart(2, '0')
            return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
          } catch {
            return dateStr
          }
        }
        
        // Get organization info
        const adOrgId = ad.organization?.org_id || ad.organization?.organization_id || ad.organization?.id || ad.organizationId
        const org = adOrgId ? organizations.find(o => o.id === adOrgId) : null
        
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
        
        const adKey = `${ad.adUrl || ad.url || 'unknown'}-${ad.createdAt || ad.detectionDate || 'no-date'}-${ad.id || 'no-id'}`
        const fallbackId = ad.id ? `FND-${String(ad.id)}` : `FND-${createHash(adKey)}`
        const fallbackFindingId = ad.findingId 
          ? `FND-${String(ad.findingId)}` 
          : ad.id 
            ? `FND-${String(ad.id)}` 
            : `FND-${createHash(adKey)}`
        
        // Extract URLs
        const adUrl = ad.adUrl || ad.url || ""
        const destinationUrl = ad.destinationUrl || ""
        
        // Extract title
        const adTitle = ad.title || ad.platform || (ad._subsection === "Social Media Ads" ? "Social Media Ad" : "Google Ad")
        
        // Extract description/evidence text
        const evidenceText = ad.description || ad.summary || ad.evidence || "No description available"
        
        // Extract tags
        const tags = ad.tags || ad.metadata?.tags || []
        
        // Extract platform
        const platform = ad.platform || (ad._subsection === "Social Media Ads" ? "Social Media" : "Google")
        
        return {
          id: String(ad.incidentId || ad.id || fallbackId),
          findingId: String(ad.findingId || ad.id || fallbackFindingId),
          public_id: ad.public_id || ad.publicId || undefined,
          section: "Fake Ads" as const,
          subsection: (ad._subsection || "Social Media Ads") as "Social Media Ads" | "Google Ads",
          title: adTitle,
          url: adUrl,
          destinationUrl: destinationUrl || undefined,
          severity: normalizeSeverity(ad.severity, "Low"),
          status: normalizeStatus(ad.status || ""),
          source: ad.source || "CyberCube",
          created: formatDate(displayDate),
          modified: formatDate(modifiedAtDate),
          evidence: {
            screenshots: [], // Fake Ads may not have screenshots
            text: evidenceText,
          },
          metadata: {
            platform: platform,
            type: ad._subsection || "Fake Ad",
            tags: Array.isArray(tags) ? tags : [],
            keyword: ad.keyword || undefined,
            matching: ad.matching || undefined,
          },
          notes: ad.notes || ad.analystNotes || "",
          reportedBy: normalizeReportedBy(ad.reportedBy),
          organization: org ? { id: org.id, name: org.name } : undefined,
        }
      })
      
      setFindings(transformedFindings)
      setTotalItems(transformedFindings.length)
    } catch (err: any) {
      setError(err.message || "Failed to fetch fake ads data")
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
          fetchFakeAds()
        }, 50) // Small delay to let localStorage state initialize
        return () => clearTimeout(timeoutId)
      }
      fetchFakeAds()
    }
  }, [selectedOrganizations, organizations.length, fetchFakeAds])

  return {
    findings,
    totalItems,
    isLoading,
    error,
    refetch: () => fetchFakeAds(true), // Force refetch to bypass guard
  }
}
