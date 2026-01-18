"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { getSafeDate, formatDate, normalizeStatus, normalizeSeverity } from "@/lib/finding-utils"

export type DomainWatchFinding = {
  id: string
  findingId: string
  public_id?: string
  section: "Domain Watch"
  subsection: "Impersonated Domain"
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


export function useDomainWatch() {
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const [findings, setFindings] = useState<DomainWatchFinding[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fetchingRef = useRef(false)
  const hasInitializedFromStorage = useRef(false)

  // Fetch domain watch data from API
  const fetchDomainWatch = useCallback(async (force: boolean = false) => {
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
          ? [organizations[0].id] // Default to first org if nothing is selected
          : []
    
    if (orgsToFetch.length === 0) {
      // Try fetching from general endpoint if no orgs selected
      if (organizations.length === 0) {
        return
      }
    }
    fetchingRef.current = true
    setIsLoading(true)
    setError(null)
    
    try {
      // Fetch domains for all selected organizations
      const allDomainsPromises = orgsToFetch.map(async (orgIdHash) => {
        // Find the organization to get its numeric ID
        const org = organizations.find(o => o.id === orgIdHash)
        
        // Try to get numeric ID from localStorage (where raw API data might be stored)
        // Or use the general endpoint and filter client-side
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
        
        // Use organization-specific endpoint if we have numeric ID, otherwise use general endpoint
        let endpoint: string
        if (numericOrgId) {
          endpoint = `/domain-watch/impersonated-domains/organization/${numericOrgId}`
        } else {
          // Use general endpoint and filter client-side
          endpoint = `/domain-watch/impersonated-domains`
        }
        
        const response = await apiClient.get<any[]>(endpoint, undefined, numericOrgId ? true : false) // skipOrgId = true if org is in path
        
        if (response.error) {
          // If org-specific endpoint fails, try the general endpoint
          const fallbackEndpoint = `/domain-watch/impersonated-domains`
          const fallbackResponse = await apiClient.get<any[]>(fallbackEndpoint, undefined, false)
          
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
      const transformedFindings: DomainWatchFinding[] = allDomains.map((domain: any) => {
        // Handle screenshots
        let screenshots: string[] = []
        if (domain.screenshot) {
          if (typeof domain.screenshot === 'string' && (domain.screenshot.startsWith('http://') || domain.screenshot.startsWith('https://'))) {
            screenshots = [domain.screenshot]
          }
        }
        if (Array.isArray(domain.screenshots) && domain.screenshots.length > 0) {
          screenshots = [...screenshots, ...domain.screenshots.filter((s: string) => s && (s.startsWith('http://') || s.startsWith('https://')))]
        }
        if (screenshots.length === 0) {
          screenshots = ["/placeholder.jpg"] // Fallback
        }
        
        // Safely extract dates
        const fallbackDate = '2025-01-01T00:00:00.000Z'
        const detectedAtDate = getSafeDate(domain, 'detectedAt', 'firstSeen', 'createdAt', 'date', 'created') || fallbackDate
        const modifiedAtDate = getSafeDate(domain, 'updatedAt', 'modifiedAt', 'lastSeen', 'detectedAt', 'createdAt', 'date', 'updated') || detectedAtDate
        const displayDate = getSafeDate(domain, 'createdAt', 'detectedAt', 'firstSeen', 'date', 'created') || detectedAtDate
        
        // Get organization info
        const domainOrgId = domain.organization?.org_id || domain.organization?.organization_id || domain.organization?.id || domain.organizationId
        const org = domainOrgId ? organizations.find(o => o.id === domainOrgId) : null
        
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
        
        const domainKey = `${domain.url || domain.domain || 'unknown'}-${domain.createdAt || domain.detectedAt || 'no-date'}-${domain.id || 'no-id'}`
        const fallbackId = domain.id ? `FND-${String(domain.id)}` : `FND-${createHash(domainKey)}`
        // Fix: Check findingId first, then fall back to id, then to hash
        const fallbackFindingId = domain.findingId 
          ? `FND-${String(domain.findingId)}` 
          : domain.id 
            ? `FND-${String(domain.id)}` 
            : `FND-${createHash(domainKey)}`
        
        // Extract URL - ensure it's a full URL if it's just a domain
        let domainUrl = domain.url || domain.domain || ""
        // If it's just a domain (no protocol), add https://
        // Basic validation: must contain at least one dot and no consecutive dots
        if (domainUrl && 
            !domainUrl.startsWith('http://') && 
            !domainUrl.startsWith('https://') && 
            domainUrl.includes('.') &&
            !domainUrl.includes('..') && // No consecutive dots
            domainUrl.trim().length > 0) {
          domainUrl = `https://${domainUrl.trim()}`
        }
        
        // Extract title
        const domainTitle = domain.title || domain.type || domain.domain || "Impersonated Domain"
        
        // Extract description/evidence text
        const evidenceText = domain.description || domain.summary || domain.evidence || "No description available"
        
        // Extract tags
        const tags = domain.tags || domain.metadata?.tags || []
        
        return {
          id: String(domain.incidentId || domain.id || fallbackId),
          findingId: String(domain.findingId || domain.id || fallbackFindingId),
          public_id: domain.public_id || domain.publicId || undefined,
          section: "Domain Watch" as const,
          subsection: "Impersonated Domain" as const,
          title: domainTitle,
          url: domainUrl,
          severity: normalizeSeverity(domain.severity, "Low"),
          status: normalizeStatus(domain.status || ""),
          source: domain.source || "CyberCube",
          created: formatDate(displayDate),
          modified: formatDate(modifiedAtDate),
          evidence: {
            screenshots: screenshots,
            text: evidenceText,
          },
          metadata: {
            platform: domain.platform || "Web",
            type: domain.type || "Impersonated Domain",
            tags: Array.isArray(tags) ? tags : [],
          },
          notes: domain.notes || domain.analystNotes || "",
          organization: org ? { id: org.id, name: org.name } : undefined,
        }
      })
      
      setFindings(transformedFindings)
    } catch (err: any) {
      setError(err.message || "Failed to fetch domain watch data")
      setFindings([])
    } finally {
      setIsLoading(false)
      fetchingRef.current = false
    }
  }, [selectedOrganizations, selectedOrganizationId, organizations])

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
  }, [selectedOrganizations, selectedOrganizationId, organizations.length, fetchDomainWatch])

  return {
    findings,
    isLoading,
    error,
    refetch: () => fetchDomainWatch(true), // Force refetch to bypass guard
  }
}
