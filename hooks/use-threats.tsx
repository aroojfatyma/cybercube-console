"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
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
  title: string
  summary: string
  url: string
  organizationId: string
  organizationName: string
  severity: "Critical" | "High" | "Medium" | "Low"
  status: string
  type: string
  tags: string[]
  source: string
  added: string
  modified: string
  screenshots: string[]
  attachments: string[]
  comments: Comment[]
  timeline: TimelineEvent[]
}

export function useThreats() {
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fetchingRef = useRef(false)
  const hasInitializedFromStorage = useRef(false)

  // Fetch threats from API
  const fetchThreats = useCallback(async () => {
    if (fetchingRef.current || organizations.length === 0) {
      if (process.env.NODE_ENV === 'development') {
        console.log("[useThreats] fetchThreats skipped:", { fetchingRef: fetchingRef.current, orgsLength: organizations.length })
      }
      return
    }
    
    // Determine which organizations to fetch threats for
    // Priority: selectedOrganizations > selectedOrganizationId > first org (default)
    const orgsToFetch = selectedOrganizations.length > 0 
      ? selectedOrganizations 
      : selectedOrganizationId 
        ? [selectedOrganizationId]
        : organizations.length > 0
          ? [organizations[0].id] // Default to first org if nothing is selected
          : []
    
    if (orgsToFetch.length === 0) {
      if (process.env.NODE_ENV === 'development') {
        console.log("[useThreats] No organizations to fetch")
      }
      return
    }
    
    if (process.env.NODE_ENV === 'development') {
      console.log("[useThreats] fetchThreats called for orgs:", orgsToFetch)
    }
    fetchingRef.current = true
    setIsLoading(true)
    setError(null)
    
    try {
      // Fetch threats for all selected organizations
      const allThreatsPromises = orgsToFetch.map(async (orgId) => {
        // Set current org ID for API client
        apiClient.setCurrentOrgId(orgId)
        
        // Construct endpoint with org_id as path parameter
        // Bust client cache so actions reflect immediately
        const endpoint = `/organizations/threats/${orgId}?status=APPROVED&_=${Date.now()}`
        if (process.env.NODE_ENV === 'development') {
          console.log("[useThreats] Fetching from endpoint:", endpoint)
        }
        const response = await apiClient.get<any[]>(endpoint, undefined, true) // skipOrgId = true since org is in path
        
        if (response.error) {
          if (process.env.NODE_ENV === 'development') {
            console.warn(`[useThreats] Error fetching threats for org ${orgId}:`, response.error)
          }
          return []
        }
        
        const threatsList = extractArrayData(response)
        if (process.env.NODE_ENV === 'development') {
          console.log(`[useThreats] Extracted ${threatsList.length} threats for org ${orgId}`)
        }
        return threatsList
      })
      
      // Wait for all requests to complete
      const allThreatsArrays = await Promise.all(allThreatsPromises)
      const allThreats = allThreatsArrays.flat()
      if (process.env.NODE_ENV === 'development') {
        console.log("[useThreats] Total threats fetched:", allThreats.length)
      }
      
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
        
        return {
          id: String(threat.incidentId || threat.id || fallbackId),
          findingId: safeFindingId,
          title: threat.title || threat.type || "Threat",
          summary: threat.description || threat.summary || "No description available",
          url: resolveThreatUrl(threat) || threat.url || "",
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
          source: threat.source || "System",
          added: displayDate,
          modified: modifiedAtDate,
          screenshots: screenshots,
          attachments: attachments,
          comments: threat.comments || [],
          timeline: threat.timeline || [],
        }
      })
      
      if (process.env.NODE_ENV === 'development') {
        console.log("[useThreats] Transformed incidents:", transformedIncidents.length)
      }
      setIncidents(transformedIncidents)
    } catch (err: any) {
      console.error("Error fetching threats:", err)
      setError(err.message || "Failed to fetch threats")
      setIncidents([])
    } finally {
      setIsLoading(false)
      fetchingRef.current = false
    }
  }, [selectedOrganizations, selectedOrganizationId, organizations])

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

  // Fetch threats when organization is selected or organizations are loaded
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      console.log("[useThreats] useEffect triggered:", { orgsLength: organizations.length, selectedOrgs: selectedOrganizations, selectedOrgId: selectedOrganizationId })
    }
    if (organizations.length > 0) {
      // Wait for initial state to be set from localStorage before first fetch
      // This prevents showing "all organizations" briefly on page reload
      if (!hasInitializedFromStorage.current) {
        hasInitializedFromStorage.current = true
        const timeoutId = setTimeout(() => {
          fetchThreats()
        }, 50) // Small delay to let localStorage state initialize
        return () => clearTimeout(timeoutId)
      }
      fetchThreats()
    } else {
      if (process.env.NODE_ENV === 'development') {
        console.log("[useThreats] Not fetching - organizations not loaded yet")
      }
    }
  }, [selectedOrganizations, selectedOrganizationId, organizations.length, fetchThreats])

  return {
    incidents,
    isLoading,
    error,
    refetch: fetchThreats,
  }
}
