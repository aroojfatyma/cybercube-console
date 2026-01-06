"use client"

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react"
import type { IssueScanResult, ScanReport } from "@/types/scan"
import { BACKEND_MODE } from "@/src/config/featureFlags"
import { loadMockOrganizations, queueMockScan } from "@/src/services/mockClient"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { useAuth } from "@/contexts/auth-context"
import { usePathname } from "next/navigation"

const STORAGE_KEY = "easm.organizations"
const SELECTED_STORAGE_KEY = "easm.selectedOrganization"
export const ALL_ORGS_VALUE = "__all__"

type ScanStatus = "Idle" | "Running" | "Completed"

export type Organization = {
  id: string
  name: string
  primaryDomain?: string
  industry: string
  primaryContact: string
  tier: string
  assets: number
  criticalIssues: number
  status: "Active" | "Monitored" | "Paused"
  createdAt: string
  lastAssetScan?: string
  lastIssueScan?: string
  assetScanStatus: ScanStatus
  issueScanStatus: ScanStatus
  lastAssetScanResult?: ScanReport
  lastIssueScanResult?: IssueScanResult
  scanHistory?: { id: string; type: "assets" | "issues"; queuedAt: string }[]
}

type OrganizationInput = {
  name: string
  primaryDomain: string
  industry: string
  primaryContact: string
  tier: string
}

type OrganizationsContextValue = {
  organizations: Organization[]
  selectedOrganization: Organization | undefined
  selectedOrganizationId: string | null
  addOrganization: (input: OrganizationInput) => Organization
  importAssets: (orgId: string, assets: number) => void
  triggerScan: (orgId: string, type: "assets" | "issues") => Promise<ScanReport | undefined>
  selectOrganization: (orgId: string) => void
  refetchOrganizations: () => Promise<void>
}

const defaultOrganizations: Organization[] = BACKEND_MODE === "mock" ? loadMockOrganizations() : []

const generateId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return Math.random().toString(36).slice(2)
}

const OrganizationsContext = createContext<OrganizationsContextValue | undefined>(undefined)

// Map API organization to our Organization type
function mapApiOrganizationToOrganization(apiOrg: any): Organization {
  const orgId = String(apiOrg.org_id || apiOrg.organization_id || apiOrg.id || "")
  const orgName = apiOrg.name || apiOrg.brandName || apiOrg.brand_name || "Unknown Organization"
  const primaryDomain = apiOrg.domain || (Array.isArray(apiOrg.domains) && apiOrg.domains.length > 0 ? apiOrg.domains[0] : undefined)
  
  return {
    id: orgId,
    name: orgName,
    primaryDomain,
    industry: apiOrg.industry || "Unknown",
    primaryContact: apiOrg.primaryContact || apiOrg.contact || "",
    tier: apiOrg.tier || apiOrg.subscription || "Standard",
    assets: apiOrg.assets ?? 0,
    criticalIssues: apiOrg.criticalIssues ?? 0,
    status: (apiOrg.status === "Active" || apiOrg.status === "Monitored" || apiOrg.status === "Paused") 
      ? apiOrg.status 
      : "Active",
    createdAt: apiOrg.createdAt || apiOrg.created_at || new Date().toISOString(),
    lastAssetScan: apiOrg.lastAssetScan,
    lastIssueScan: apiOrg.lastIssueScan,
    assetScanStatus: apiOrg.assetScanStatus || "Idle",
    issueScanStatus: apiOrg.issueScanStatus || "Idle",
    lastAssetScanResult: apiOrg.lastAssetScanResult,
    lastIssueScanResult: apiOrg.lastIssueScanResult,
    scanHistory: apiOrg.scanHistory || [],
  }
}

function useProvideOrganizations(): OrganizationsContextValue {
  const [organizations, setOrganizations] = useState<Organization[]>(defaultOrganizations)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(BACKEND_MODE === "api")
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const pathname = usePathname()

  // Fetch organizations from API when not in mock mode
  useEffect(() => {
    // Don't fetch if we're on the login page
    if (pathname?.startsWith('/login')) {
      return
    }

    // Don't fetch if user is not authenticated yet
    if (authLoading || !isAuthenticated) {
      return
    }

    if (BACKEND_MODE === "mock") {
      // Load from localStorage for mock mode
      if (typeof window === "undefined") return
      const stored = window.localStorage.getItem(STORAGE_KEY)
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as Organization[]
          const hydrated = parsed.map((org) => ({
            ...org,
            assets: org.assets ?? 0,
            criticalIssues: org.criticalIssues ?? 0,
            status: org.status ?? "Active",
            assetScanStatus: org.assetScanStatus ?? "Idle",
            issueScanStatus: org.issueScanStatus ?? "Idle",
            scanHistory: org.scanHistory ?? [],
          }))
          setOrganizations(hydrated)
        } catch (error) {
          console.error("Failed to parse stored organizations", error)
        }
      }
      return
    }

    // Fetch from API
    const fetchOrganizations = async () => {
      setIsLoading(true)
      try {
        const response = await apiClient.get<any[]>('/organizations')
        
        if (response.error) {
          console.error("Failed to fetch organizations:", response.error)
          // Fallback to localStorage if API fails
          if (typeof window !== "undefined") {
            const stored = window.localStorage.getItem(STORAGE_KEY)
            if (stored) {
              try {
                const parsed = JSON.parse(stored) as Organization[]
                setOrganizations(parsed)
              } catch (error) {
                console.error("Failed to parse stored organizations", error)
              }
            }
          }
        } else {
          const apiOrgs = extractArrayData(response)
          const mappedOrgs = apiOrgs.map(mapApiOrganizationToOrganization)
          setOrganizations(mappedOrgs)
          
          // Handle migration from old numeric ID to new hash format
          if (typeof window !== "undefined") {
            const oldNumericId = window.localStorage.getItem('_migration_old_org_id')
            if (oldNumericId) {
              // Find the organization with matching numeric id in raw API data
              const matchingOrg = apiOrgs.find((org: any) => String(org.id) === oldNumericId)
              if (matchingOrg && matchingOrg.org_id) {
                // Found it! Update to use the hash org_id
                const newHashId = matchingOrg.org_id
                setSelectedOrganizationId(newHashId)
                window.localStorage.setItem(SELECTED_STORAGE_KEY, newHashId)
                console.log(`[Organizations] Migrated org ID from ${oldNumericId} to ${newHashId}`)
              }
              // Clear the migration flag
              window.localStorage.removeItem('_migration_old_org_id')
            }
          }
          
          // Also store in localStorage for offline access
          if (typeof window !== "undefined") {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(mappedOrgs))
          }
        }
      } catch (error: any) {
        console.error("Error fetching organizations:", error)
        // Fallback to localStorage
        if (typeof window !== "undefined") {
          const stored = window.localStorage.getItem(STORAGE_KEY)
          if (stored) {
            try {
              const parsed = JSON.parse(stored) as Organization[]
              setOrganizations(parsed)
            } catch (parseError) {
              console.error("Failed to parse stored organizations", parseError)
            }
          }
        }
      } finally {
        setIsLoading(false)
      }
    }

    fetchOrganizations()
  }, [isAuthenticated, authLoading, pathname])

  useEffect(() => {
    if (typeof window === "undefined") return
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(organizations))
  }, [organizations])

  useEffect(() => {
    if (typeof window === "undefined") return
    const stored = window.localStorage.getItem(SELECTED_STORAGE_KEY)
    if (stored) {
      // Check if stored ID is in old numeric format (just digits)
      const isNumericId = /^\d+$/.test(stored)
      if (isNumericId) {
        // This is an old numeric ID, we'll handle it when organizations are loaded
        // Store it temporarily to check against organizations later
        window.localStorage.setItem('_migration_old_org_id', stored)
        // Don't set it yet, wait for organizations to load
      } else {
        // It's already in the new hash format, use it directly
        setSelectedOrganizationId(stored)
      }
    }
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    if (selectedOrganizationId) {
      window.localStorage.setItem(SELECTED_STORAGE_KEY, selectedOrganizationId)
    } else {
      window.localStorage.removeItem(SELECTED_STORAGE_KEY)
    }
  }, [selectedOrganizationId])

  useEffect(() => {
    if (organizations.length === 0) return
    
    // Handle migration from old numeric ID format to new hash format
    if (typeof window !== "undefined") {
      const oldNumericId = window.localStorage.getItem('_migration_old_org_id')
      if (oldNumericId && !selectedOrganizationId) {
        // Try to find organization by numeric ID in the raw API data
        // Since we now use org_id (hash) as the id, we need to check if any org has this as a numeric id
        // Actually, the API returns both 'id' (numeric) and 'org_id' (hash)
        // But our mapping now uses org_id as the id, so we need to check the raw data
        // For now, just clear the old ID and let it default to first org
        // The user can manually select their preferred org
        window.localStorage.removeItem('_migration_old_org_id')
        // Don't auto-select, let user choose
      }
    }
    
    // Check if selected organization exists in the list first
    // If not found, try to preserve it if it looks like a valid hash (32+ chars)
    if (selectedOrganizationId && !organizations.some((org) => org.id === selectedOrganizationId)) {
      // Check if it's a valid hash format (32+ hex characters)
      const isValidHash = /^[a-f0-9]{32,}$/i.test(selectedOrganizationId)
      if (isValidHash) {
        // It's a valid hash but not in the list - might be from a different session
        // Keep it for now, don't reset - let the user's selection persist
        console.warn(`Selected organization ${selectedOrganizationId} not found in organizations list, but keeping selection`)
        return // Don't auto-select, preserve user's choice
      } else {
        // Invalid format or not found, but only reset if it's clearly invalid
        // Don't reset valid-looking IDs that just aren't in the current list
        console.warn(`Selected organization ${selectedOrganizationId} has invalid format, resetting`)
        setSelectedOrganizationId(organizations[0]?.id ?? null)
        return
      }
    }
    
    // Only set default if no organization is selected AND nothing is stored in localStorage
    // This prevents overriding user's persisted selection on page reload
    if (!selectedOrganizationId && organizations.length > 0) {
      // Check if there's a stored selection that we should respect
      if (typeof window !== "undefined") {
        const stored = window.localStorage.getItem(SELECTED_STORAGE_KEY)
        if (!stored) {
          // No stored selection, safe to default to first org
          setSelectedOrganizationId(organizations[0].id)
        }
        // If stored exists, it should have been loaded in the earlier useEffect
      } else {
        // Server-side, default to first
        setSelectedOrganizationId(organizations[0].id)
      }
    }
  }, [organizations, selectedOrganizationId])

  const addOrganization = useCallback((input: OrganizationInput) => {
    const newOrg: Organization = {
      id: generateId(),
      name: input.name,
      primaryDomain: input.primaryDomain,
      industry: input.industry,
      primaryContact: input.primaryContact,
      tier: input.tier,
      assets: 0,
      criticalIssues: 0,
      status: "Active",
      createdAt: new Date().toISOString(),
      assetScanStatus: "Idle",
      issueScanStatus: "Idle",
    }
    setOrganizations((prev) => [newOrg, ...prev])
    setSelectedOrganizationId(newOrg.id)
    return newOrg
  }, [])

  const importAssets = useCallback((orgId: string, assets: number) => {
    if (assets <= 0) return
    setOrganizations((prev) =>
      prev.map((org) =>
        org.id === orgId
          ? {
              ...org,
              assets: org.assets + assets,
              assetScanStatus: org.assetScanStatus === "Running" ? "Running" : "Completed",
            }
          : org,
      ),
    )
  }, [])

  const triggerScan = useCallback(
    async (orgId: string, type: "assets" | "issues") => {
      const target = organizations.find((org) => org.id === orgId)
      if (!target) throw new Error("Organization not found.")
      const timestamp = new Date().toISOString()
      const domain = target.primaryDomain ?? "example.com"
      const scanEvent = { id: generateId(), type, queuedAt: timestamp }

      setOrganizations((prev) =>
        prev.map((org) => {
          if (org.id !== orgId) return org
          if (type === "assets") {
            return {
              ...org,
              assetScanStatus: "Running",
              lastAssetScan: timestamp,
              scanHistory: [...(org.scanHistory ?? []), scanEvent],
            }
          }
          return {
            ...org,
            issueScanStatus: "Running",
            lastIssueScan: timestamp,
            scanHistory: [...(org.scanHistory ?? []), scanEvent],
          }
        }),
      )

      try {
        const report = await queueMockScan({ type, organizationId: orgId, domain })

        setOrganizations((prev) =>
          prev.map((org) => {
            if (org.id !== orgId) return org
            if (type === "assets") {
              const scanReport = report as ScanReport | undefined
              const completionTimestamp = scanReport?.scanTimestamp ?? timestamp
              const criticalIssues = scanReport
                ? scanReport.issues.filter((issue) => issue.severity === "Critical" || issue.severity === "High").length
                : org.criticalIssues
              const assetsCount = scanReport && "subdomains" in scanReport ? scanReport.subdomains.length : org.assets
              return {
                ...org,
                assetScanStatus: "Completed",
                assets: Math.max(org.assets, assetsCount),
                criticalIssues,
                lastAssetScanResult: scanReport ?? org.lastAssetScanResult,
                lastAssetScan: completionTimestamp,
              }
            }
            const issueResult = report as IssueScanResult | undefined
            const completionTimestamp = issueResult?.scanTimestamp ?? issueResult?.completedAt ?? timestamp
            const criticalIssues = issueResult
              ? issueResult.issues.filter((issue) => issue.severity === "Critical" || issue.severity === "High").length
              : org.criticalIssues
            return {
              ...org,
              issueScanStatus: "Completed",
              criticalIssues,
              lastIssueScanResult: issueResult ?? org.lastIssueScanResult,
              lastIssueScan: completionTimestamp,
            }
          }),
        )

        // Return ScanReport for assets, undefined for issues (since return type is ScanReport | undefined)
        return type === "assets" ? (report as ScanReport | undefined) : undefined
      } catch (error) {
        setOrganizations((prev) =>
          prev.map((org) => {
            if (org.id !== orgId) return org
            if (type === "assets") {
              return { ...org, assetScanStatus: "Idle" }
            }
            return { ...org, issueScanStatus: "Idle" }
          }),
        )
        throw error
      }
    },
    [organizations],
  )

  const selectOrganization = useCallback(
    (orgId: string) => {
      if (orgId === ALL_ORGS_VALUE) {
        setSelectedOrganizationId(null)
        return
      }
      if (organizations.some((org) => org.id === orgId)) {
        setSelectedOrganizationId(orgId)
      }
    },
    [organizations],
  )

  const refetchOrganizations = useCallback(async () => {
    // Don't refetch if user is not authenticated
    if (!isAuthenticated) {
      return
    }

    if (BACKEND_MODE === "mock") {
      // Load from localStorage for mock mode
      if (typeof window === "undefined") return
      const stored = window.localStorage.getItem(STORAGE_KEY)
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as Organization[]
          const hydrated = parsed.map((org) => ({
            ...org,
            assets: org.assets ?? 0,
            criticalIssues: org.criticalIssues ?? 0,
            status: org.status ?? "Active",
            assetScanStatus: org.assetScanStatus ?? "Idle",
            issueScanStatus: org.issueScanStatus ?? "Idle",
            scanHistory: org.scanHistory ?? [],
          }))
          setOrganizations(hydrated)
        } catch (error) {
          console.error("Failed to parse stored organizations", error)
        }
      }
      return
    }

    // Fetch from API
    setIsLoading(true)
    try {
      const response = await apiClient.get<any[]>('/organizations')
      
      if (response.error) {
        console.error("Failed to fetch organizations:", response.error)
        // Fallback to localStorage if API fails
        if (typeof window !== "undefined") {
          const stored = window.localStorage.getItem(STORAGE_KEY)
          if (stored) {
            try {
              const parsed = JSON.parse(stored) as Organization[]
              setOrganizations(parsed)
            } catch (error) {
              console.error("Failed to parse stored organizations", error)
            }
          }
        }
      } else {
        const apiOrgs = extractArrayData(response)
        const mappedOrgs = apiOrgs.map(mapApiOrganizationToOrganization)
        setOrganizations(mappedOrgs)
        
        // Also store in localStorage for offline access and cubex compatibility
        if (typeof window !== "undefined") {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(mappedOrgs))
          // Also save to cubex-compatible format
          localStorage.setItem('cybercube_organizations', JSON.stringify(apiOrgs))
        }
      }
    } catch (error: any) {
      console.error("Error fetching organizations:", error)
      // Fallback to localStorage
      if (typeof window !== "undefined") {
        const stored = window.localStorage.getItem(STORAGE_KEY)
        if (stored) {
          try {
            const parsed = JSON.parse(stored) as Organization[]
            setOrganizations(parsed)
          } catch (parseError) {
            console.error("Failed to parse stored organizations", parseError)
          }
        }
      }
    } finally {
      setIsLoading(false)
    }
  }, [isAuthenticated])

  const selectedOrganization = useMemo(
    () => organizations.find((org) => org.id === selectedOrganizationId),
    [organizations, selectedOrganizationId],
  )

  return {
    organizations,
    selectedOrganization,
    selectedOrganizationId,
    addOrganization,
    importAssets,
    triggerScan,
    selectOrganization,
    refetchOrganizations,
  }
}

export function OrganizationsProvider({ children }: { children: ReactNode }) {
  const value = useProvideOrganizations()
  return <OrganizationsContext.Provider value={value}>{children}</OrganizationsContext.Provider>
}

export function useOrganizations() {
  const context = useContext(OrganizationsContext)
  if (!context) {
    throw new Error("useOrganizations must be used within an OrganizationsProvider")
  }
  return context
}
