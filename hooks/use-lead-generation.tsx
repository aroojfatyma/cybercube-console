"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { getSafeDate, formatDate, normalizeStatus, normalizeSeverity } from "@/lib/finding-utils"

export type LeadGenerationFinding = {
  id: string
  findingId: string
  public_id?: string
  section: "Lead Generation"
  subsection: "Lead Generation"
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


export function useLeadGeneration() {
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const [findings, setFindings] = useState<LeadGenerationFinding[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fetchingRef = useRef(false)
  const hasInitializedFromStorage = useRef(false)

  // Fetch lead generation data from API
  const fetchLeadGeneration = useCallback(async (force: boolean = false) => {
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
      // Fetch lead generation findings for all selected organizations
      const allFindingsPromises = orgsToFetch.map(async (orgIdHash) => {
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
          endpoint = `/incidents/lead-generation/organization/${numericOrgId}`
        } else {
          // Use general endpoint and filter client-side
          endpoint = `/incidents/lead-generation`
        }
        
        const response = await apiClient.get<any[]>(endpoint, undefined, numericOrgId ? true : false) // skipOrgId = true if org is in path
        
        if (response.error) {
          // If org-specific endpoint fails, try the general endpoint
          const fallbackEndpoint = `/incidents/lead-generation`
          const fallbackResponse = await apiClient.get<any[]>(fallbackEndpoint, undefined, false)
          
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
      const transformedFindings: LeadGenerationFinding[] = allFindings.map((finding: any) => {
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
        
        const findingKey = `${finding.url || finding.formUrl || finding.landingUrl || 'unknown'}-${finding.createdAt || finding.detectedAt || finding.discoveryDate || 'no-date'}-${finding.id || 'no-id'}`
        const fallbackId = finding.id ? `FND-${String(finding.id)}` : `FND-${createHash(findingKey)}`
        // Check findingId first, then fall back to id, then to hash
        const fallbackFindingId = finding.findingId 
          ? `FND-${String(finding.findingId)}` 
          : finding.id 
            ? `FND-${String(finding.id)}` 
            : `FND-${createHash(findingKey)}`
        
        // Extract URL - could be formUrl, landingUrl, or url
        let findingUrl = finding.url || finding.formUrl || finding.landingUrl || ""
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
        const findingTitle = finding.title || finding.formTitle || finding.companyName || finding.url || "Lead Generation"
        
        // Extract description/evidence text
        const evidenceText = finding.description || finding.summary || finding.evidence || finding.formDescription || "No description available"
        
        // Extract tags
        const tags = finding.tags || finding.metadata?.tags || []
        
        // Extract platform
        const platform = finding.platform || finding.source || "Web"
        
        return {
          id: String(finding.incidentId || finding.id || fallbackId),
          findingId: String(finding.findingId || finding.id || fallbackFindingId),
          public_id: finding.public_id || finding.publicId || undefined,
          section: "Lead Generation" as const,
          subsection: "Lead Generation" as const,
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
            platform: platform,
            type: finding.type || "Lead Generation",
            tags: Array.isArray(tags) ? tags : [],
          },
          notes: finding.notes || finding.analystNotes || "",
          organization: org ? { id: org.id, name: org.name } : undefined,
        }
      })
      
      setFindings(transformedFindings)
    } catch (err: any) {
      setError(err.message || "Failed to fetch lead generation data")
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
          fetchLeadGeneration()
        }, 50) // Small delay to let localStorage state initialize
        return () => clearTimeout(timeoutId)
      }
      fetchLeadGeneration()
    }
  }, [selectedOrganizations, selectedOrganizationId, organizations.length, fetchLeadGeneration])

  return {
    findings,
    isLoading,
    error,
    refetch: () => fetchLeadGeneration(true), // Force refetch to bypass guard
  }
}
