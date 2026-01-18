"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { getSafeDate, formatDate, normalizeStatus, normalizeSeverity } from "@/lib/finding-utils"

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


export function useSocialMedia() {
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const [findings, setFindings] = useState<SocialMediaFinding[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fetchingRef = useRef(false)
  const hasInitializedFromStorage = useRef(false)

  // Fetch social media data from API
  const fetchSocialMedia = useCallback(async (force: boolean = false) => {
    // Allow bypassing guard when force=true (for explicit refetches)
    if (!force && (fetchingRef.current || organizations.length === 0)) {
      return
    }
    
    // Determine which organizations to fetch for
    // Priority: selectedOrganizations > selectedOrganizationId > first org (default)
    const orgsToFetch = selectedOrganizations.length > 0 
      ? selectedOrganizations 
      : selectedOrganizationId 
        ? [selectedOrganizationId]
        : organizations.length > 0 
          ? [organizations[0].id]
          : []

    if (orgsToFetch.length === 0) {
      return
    }

    fetchingRef.current = true
    setIsLoading(true)
    setError(null)
    
    try {
      // Fetch Brand Impersonation and VVIP Impersonation for all selected organizations
      // Use robust approach: try org-specific endpoints when numeric ID available, fallback to general + client-side filtering
      const allFindingsPromises = orgsToFetch.map(async (orgIdHash) => {
        // Find the organization to get its numeric ID
        const org = organizations.find(o => o.id === orgIdHash)
        
        // Try to get numeric ID from localStorage (where raw API data might be stored)
        let numericOrgId: string | null = null
        
        // Check if we can get numeric ID from stored raw API data
        if (typeof window !== 'undefined') {
          try {
            const storedOrgs = localStorage.getItem('cybercube_organizations')
            if (storedOrgs) {
              const parsed = JSON.parse(storedOrgs)
              const rawOrg = Array.isArray(parsed) 
                ? parsed.find((o: any) => o.org_id === orgIdHash || o.organization_id === orgIdHash || String(o.id) === orgIdHash)
                : null
              if (rawOrg && rawOrg.id) {
                numericOrgId = String(rawOrg.id)
              }
            }
          } catch (e) {
            // Failed to get numeric ID from localStorage, will use general endpoint
          }
        }
        
        // Fetch Brand Impersonation
        const brandEndpoint = numericOrgId
          ? `/social-media/brand-impersonation/organization/${numericOrgId}`
          : `/social-media/brand-impersonation`
        
        const brandResponse = await apiClient.get<any[]>(
          brandEndpoint, 
          undefined, 
          numericOrgId ? true : false // skipOrgId = true if org is in path
        )
        
        // Fetch VVIP Impersonation
        const vvipEndpoint = numericOrgId
          ? `/social-media/vvip-impersonation/organization/${numericOrgId}`
          : `/social-media/vvip-impersonation`
        
        const vvipResponse = await apiClient.get<any[]>(
          vvipEndpoint, 
          undefined, 
          numericOrgId ? true : false // skipOrgId = true if org is in path
        )
        
        // Process Brand Impersonation
        let brandFindings: any[] = []
        if (brandResponse.error) {
          // If org-specific endpoint fails, try the general endpoint
          const fallbackResponse = await apiClient.get<any[]>("/social-media/brand-impersonation", undefined, false)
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
          const fallbackResponse = await apiClient.get<any[]>("/social-media/vvip-impersonation", undefined, false)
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
          organization: org ? { id: org.id, name: org.name } : undefined,
        }
      })
      
      setFindings(allFindings)
    } catch (err: any) {
      setError(err?.message || "Failed to fetch social media findings")
      setFindings([])
    } finally {
      setIsLoading(false)
      fetchingRef.current = false
    }
  }, [organizations, selectedOrganizationId, selectedOrganizations])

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
  }, [selectedOrganizations, selectedOrganizationId, organizations.length, fetchSocialMedia])

  return {
    findings,
    isLoading,
    error,
    refetch: () => fetchSocialMedia(true), // Force refetch to bypass guard
  }
}
