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

export type SocialMediaFinding = {
  id: string
  findingId: string
  public_id?: string
  section: "Social Media"
  subsection: "Brand Impersonation" | "VVIP Impersonation"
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


// Platform normalization
const normalizePlatform = (platform: string): string => {
  if (!platform || !platform.trim()) {
    return "Twitter"
  }
  const normalized = platform.trim().toUpperCase()
  const platformMap: Record<string, string> = {
    "TWITTER": "Twitter",
    "FACEBOOK": "Facebook",
    "INSTAGRAM": "Instagram",
    "LINKEDIN": "LinkedIn",
    "TELEGRAM": "Telegram",
    "TIKTOK": "TikTok",
  }
  return platformMap[normalized] || platform
}

type WorkspaceFetchOptions = {
  enabled?: boolean
  currentPage?: number
  itemsPerPage?: number
  activeSubsection?: string
}

export function useSocialMedia(options?: WorkspaceFetchOptions) {
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const [findings, setFindings] = useState<SocialMediaFinding[]>([])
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

  // Fetch social media data from API
  const fetchSocialMedia = useCallback(async (force: boolean = false) => {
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
        const subsection = options.activeSubsection === "VVIP Impersonation" ? "VVIP Impersonation" : "Brand Impersonation"
        const page = options.currentPage ?? 1
        const limit = options.itemsPerPage ?? 10
        const endpoint = subsection === "VVIP Impersonation"
          ? `/social-media/vvip-impersonation?page=${page}&limit=${limit}`
          : `/social-media/brand-impersonation?page=${page}&limit=${limit}`

        const response = await apiClient.get<any>(endpoint, undefined, true)
        if (response.error) {
          throw new Error(response.error)
        }

        const allRawFindings = extractArrayData(response).map((item: any) => ({
          ...item,
          _subsection: subsection,
        }))

        const allFindings: SocialMediaFinding[] = allRawFindings.map((item: any) => {
          const itemId = item.id ? String(item.id) : (item._subsection === "Brand Impersonation"
            ? `BI-${item.url?.replace(/[^a-zA-Z0-9]/g, "").substring(0, 8).toUpperCase() || "UNKNOWN"}`
            : `VVIP-${item.url?.replace(/[^a-zA-Z0-9]/g, "").substring(0, 8).toUpperCase() || "UNKNOWN"}`)

          const itemOrgId = item.organization?.org_id || item.organization?.organization_id || item.organization?.id || item.organizationId
          const org = itemOrgId ? organizations.find(o => o.id === itemOrgId) : null

          const fallbackDate = '2025-01-01T00:00:00.000Z'
          const createdDate = getSafeDate(item, "discoveryDate", "created", "createdAt") || fallbackDate
          const modifiedDate = getSafeDate(item, "updatedAt", "modified", "updated") || createdDate
          const created = formatDate(createdDate)
          const modified = formatDate(modifiedDate)

          const isBrand = item._subsection === "Brand Impersonation"
          const title = isBrand
            ? (item.profileName || item.url || "Brand Impersonation")
            : (item.profileName || item.targetExecutive || item.url || "VVIP Impersonation")

          return {
            id: itemId,
            findingId: `FND-${itemId}`,
            public_id: item.public_id || item.publicId || undefined,
            section: "Social Media" as const,
            subsection: (item._subsection || "Brand Impersonation") as "Brand Impersonation" | "VVIP Impersonation",
            title,
            url: item.url || "",
            severity: normalizeSeverity(item.severity, "Medium"),
            status: normalizeStatus(item.status),
            source: "External",
            created,
            modified,
            evidence: {
              screenshots: item.screenshot ? [item.screenshot] : [],
              text: item.bio || "",
            },
            metadata: {
              platform: normalizePlatform(item.platform),
              type: item._subsection || "Brand Impersonation",
              tags: item.tags || [],
            },
            notes: item.linkedIncident || "",
            reportedBy: normalizeReportedBy(item.reportedBy),
            organization: org ? { id: org.id, name: org.name } : undefined,
          }
        })

        setFindings(allFindings)
        setTotalItems(response.data?.total ?? allFindings.length)
        return
      }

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

        const brandEndpoint = numericOrgId
          ? `/social-media/brand-impersonation/organization/${numericOrgId}`
          : `/social-media/brand-impersonation`
        
        const brandResponse = await fetchAllPaginatedApiData<any>(
          brandEndpoint, 
          numericOrgId ? true : false // skipOrgId = true if org is in path
        )
        
        // Fetch VVIP Impersonation
        const vvipEndpoint = numericOrgId
          ? `/social-media/vvip-impersonation/organization/${numericOrgId}`
          : `/social-media/vvip-impersonation`
        
        const vvipResponse = await fetchAllPaginatedApiData<any>(
          vvipEndpoint, 
          numericOrgId ? true : false // skipOrgId = true if org is in path
        )
        
        // Process Brand Impersonation
        let brandFindings: any[] = []
        if (brandResponse.error) {
          // If org-specific endpoint fails, try the general endpoint
          const fallbackResponse = await fetchAllPaginatedApiData<any>("/social-media/brand-impersonation", false)
          if (!fallbackResponse.error && fallbackResponse.data) {
            const allBrands = extractArrayData(fallbackResponse)
            // Filter by organization if possible - match by org_id hash
            brandFindings = allBrands.filter((brand: any) => {
              const brandOrgId = brand.organization?.org_id || brand.organization?.organization_id || brand.organization?.id || brand.organizationId
              return brandOrgId === orgIdHash
            })
          }
        } else {
          const brandsList = extractArrayData(brandResponse)
          // If we used the general endpoint, filter by org_id hash
          if (!numericOrgId) {
            brandFindings = brandsList.filter((brand: any) => {
              const brandOrgId = brand.organization?.org_id || brand.organization?.organization_id || brand.organization?.id || brand.organizationId
              return brandOrgId === orgIdHash
            })
          } else {
            brandFindings = brandsList
          }
        }
        
        // Process VVIP Impersonation
        let vvipFindings: any[] = []
        if (vvipResponse.error) {
          // If org-specific endpoint fails, try the general endpoint
          const fallbackResponse = await fetchAllPaginatedApiData<any>("/social-media/vvip-impersonation", false)
          if (!fallbackResponse.error && fallbackResponse.data) {
            const allVvips = extractArrayData(fallbackResponse)
            // Filter by organization if possible - match by org_id hash
            vvipFindings = allVvips.filter((vvip: any) => {
              const vvipOrgId = vvip.organization?.org_id || vvip.organization?.organization_id || vvip.organization?.id || vvip.organizationId
              return vvipOrgId === orgIdHash
            })
          }
        } else {
          const vvipsList = extractArrayData(vvipResponse)
          // If we used the general endpoint, filter by org_id hash
          if (!numericOrgId) {
            vvipFindings = vvipsList.filter((vvip: any) => {
              const vvipOrgId = vvip.organization?.org_id || vvip.organization?.organization_id || vvip.organization?.id || vvip.organizationId
              return vvipOrgId === orgIdHash
            })
          } else {
            vvipFindings = vvipsList
          }
        }
        
        // Return both types with their subsection identifiers
        return [
          ...brandFindings.map((brand: any) => ({ ...brand, _subsection: "Brand Impersonation" })),
          ...vvipFindings.map((vvip: any) => ({ ...vvip, _subsection: "VVIP Impersonation" }))
        ]
      })
      
      // Wait for all requests to complete
      const allFindingsArrays = await Promise.all(allFindingsPromises)
      const allRawFindings = allFindingsArrays.flat()
      
      // Transform API response to match our finding structure
      const allFindings: SocialMediaFinding[] = allRawFindings.map((item: any) => {
        const itemId = item.id ? String(item.id) : (item._subsection === "Brand Impersonation" 
          ? `BI-${item.url?.replace(/[^a-zA-Z0-9]/g, "").substring(0, 8).toUpperCase() || "UNKNOWN"}`
          : `VVIP-${item.url?.replace(/[^a-zA-Z0-9]/g, "").substring(0, 8).toUpperCase() || "UNKNOWN"}`)
        
        // Get organization info
        const itemOrgId = item.organization?.org_id || item.organization?.organization_id || item.organization?.id || item.organizationId
        const org = itemOrgId ? organizations.find(o => o.id === itemOrgId) : null
        
        // Get dates using same logic as Domain Watch
        const fallbackDate = '2025-01-01T00:00:00.000Z'
        const createdDate = getSafeDate(item, "discoveryDate", "created", "createdAt") || fallbackDate
        const modifiedDate = getSafeDate(item, "updatedAt", "modified", "updated") || createdDate
        
        // Format dates same as Domain Watch (YYYY-MM-DD HH:mm:ss)
        const created = formatDate(createdDate)
        const modified = formatDate(modifiedDate)
        
        // Determine subsection-specific fields
        const isBrand = item._subsection === "Brand Impersonation"
        const title = isBrand 
          ? (item.profileName || item.url || "Brand Impersonation")
          : (item.profileName || item.targetExecutive || item.url || "VVIP Impersonation")
        
        return {
          id: itemId,
          findingId: `FND-${itemId}`,
          public_id: item.public_id || item.publicId || undefined,
          section: "Social Media" as const,
          subsection: (item._subsection || "Brand Impersonation") as "Brand Impersonation" | "VVIP Impersonation",
          title: title,
          url: item.url || "",
          severity: normalizeSeverity(item.severity, "Medium"),
          status: normalizeStatus(item.status),
          source: "External",
          created,
          modified,
          evidence: {
            screenshots: item.screenshot ? [item.screenshot] : [],
            text: item.bio || "",
          },
          metadata: {
            platform: normalizePlatform(item.platform),
            type: item._subsection || "Brand Impersonation",
            tags: item.tags || [],
          },
          notes: item.linkedIncident || "",
          reportedBy: normalizeReportedBy(item.reportedBy),
          organization: org ? { id: org.id, name: org.name } : undefined,
        }
      })
      
      setFindings(allFindings)
      setTotalItems(allFindings.length)
    } catch (err: any) {
      setError(err?.message || "Failed to fetch social media findings")
      setFindings([])
      setTotalItems(0)
    } finally {
      setIsLoading(false)
      fetchingRef.current = false
    }
  }, [organizations, options, selectedOrganizations, useNumericOrgIdInGet, effectiveOrgIdsToFetch, shouldUseUnscopedAllOrganizations])

  // Fetch when organization is selected or organizations are loaded
  useEffect(() => {
    if (organizations.length > 0) {
      // Wait for initial state to be set from localStorage before first fetch
      if (!hasInitializedFromStorage.current) {
        hasInitializedFromStorage.current = true
        const timeoutId = setTimeout(() => {
          fetchSocialMedia()
        }, 50) // Small delay to let localStorage state initialize
        return () => clearTimeout(timeoutId)
      }
      fetchSocialMedia()
    }
  }, [selectedOrganizations, organizations.length, fetchSocialMedia])

  return {
    findings,
    totalItems,
    isLoading,
    error,
    refetch: () => fetchSocialMedia(true), // Force refetch to bypass guard
  }
}
