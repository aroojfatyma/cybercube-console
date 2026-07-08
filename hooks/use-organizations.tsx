"use client"

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import type { IssueScanResult, ScanReport } from "@/types/scan"
import { BACKEND_MODE } from "@/src/config/featureFlags"
import { queueMockScan } from "@/src/services/mockClient"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { useAuth } from "@/contexts/auth-context"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { usePathname } from "next/navigation"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import {
  CLIENT_ACTIVE_SUBSCRIPTION_CHANGED,
  getClientActiveSubscriptionId,
} from "@/lib/client-active-subscription"
import { withClientSubscriptionQuery } from "@/lib/client-subscription-query"
import {
  setOrganizations as setReduxOrganizations,
  addOrganization as addReduxOrganization,
  updateOrganization as updateReduxOrganization,
  setSelectedOrganizationId as setReduxSelectedOrganizationId,
  setLoading as setReduxLoading,
  setError as setReduxError,
  selectOrganizations,
  selectSelectedOrganizationId,
  selectSelectedOrganization,
  type Organization as ReduxOrganization,
  clearOrganizations,
} from "@/store/slices/organizationsSlice"

const STORAGE_KEY = "easm.organizations"
const SELECTED_STORAGE_KEY = "easm.selectedOrganization"
export const ALL_ORGS_VALUE = "__all__"

type ScanStatus = "Idle" | "Running" | "Completed"

export type Organization = {
  id: string
  /** Numeric org id from API (e.g. scans use this); used for matching scan.orgId to org name */
  numericId?: number
  name: string
  primaryDomain?: string
  /** Domains from API when present (used for org switcher chips) */
  domains?: string[]
  logoUrl?: string | null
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

const defaultOrganizations: Organization[] = []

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
  const domainsFromApi: string[] = Array.isArray(apiOrg.domains)
    ? apiOrg.domains
        .map((d: unknown) => {
          if (typeof d === "string") return d.trim()
          if (d && typeof d === "object") {
            const o = d as Record<string, unknown>
            return String(o.name ?? o.domain ?? o.hostname ?? o.url ?? "").trim()
          }
          return String(d ?? "").trim()
        })
        .filter((d: string) => d.length > 0)
    : []
  let primaryDomain: string | undefined
  const rawDomain = apiOrg.domain
  if (Array.isArray(rawDomain)) {
    const first = rawDomain.find((d) => typeof d === "string" && String(d).trim() !== "")
    primaryDomain = typeof first === "string" ? first.trim() : undefined
  } else if (typeof rawDomain === "string" && rawDomain.trim()) {
    primaryDomain = rawDomain.trim()
  } else if (rawDomain && typeof rawDomain === "object") {
    const o = rawDomain as Record<string, unknown>
    const extracted = String(o.name ?? o.supplier ?? "").trim()
    primaryDomain = extracted || undefined
  }
  if (!primaryDomain && domainsFromApi.length > 0) {
    primaryDomain = domainsFromApi[0]
  }
  const domainListFromField =
    Array.isArray(rawDomain) && domainsFromApi.length === 0
      ? rawDomain
          .filter((d: unknown): d is string => typeof d === "string" && d.trim() !== "")
          .map((d) => d.trim())
      : []
  const baseDomains = domainsFromApi.length > 0 ? domainsFromApi : domainListFromField
  const domains =
    primaryDomain && !baseDomains.includes(primaryDomain)
      ? [primaryDomain, ...baseDomains]
      : baseDomains.length > 0
        ? baseDomains
        : primaryDomain
          ? [primaryDomain]
          : []
  const numericId =
    typeof apiOrg.id === "number" && Number.isFinite(apiOrg.id)
      ? apiOrg.id
      : typeof apiOrg.organization_id === "number" && Number.isFinite(apiOrg.organization_id)
        ? apiOrg.organization_id
        : (() => {
            const n = Number(apiOrg.id ?? apiOrg.organization_id)
            return Number.isFinite(n) ? n : undefined
          })()

  return {
    id: orgId,
    numericId,
    name: orgName,
    primaryDomain,
    domains: domains.length > 0 ? domains : undefined,
    logoUrl: apiOrg.logoUrl ?? apiOrg.logo_url ?? null,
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
  const dispatch = useAppDispatch()
  const reduxOrganizations = useAppSelector(selectOrganizations)
  const reduxSelectedOrganizationId = useAppSelector(selectSelectedOrganizationId)
  const reduxSelectedOrganization = useAppSelector(selectSelectedOrganization)
  const reduxIsLoading = useAppSelector(state => state.organizations.isLoading)
  
  // Use Redux state as primary source, maintain local state for backward compatibility
  const [organizations, setOrganizations] = useState<Organization[]>(reduxOrganizations.length > 0 ? reduxOrganizations : defaultOrganizations)
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<string | null>(reduxSelectedOrganizationId)
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const { profile, isClientUser } = useCurrentUserProfile()
  const pathname = usePathname()
  const [activeSubscriptionId, setActiveSubscriptionId] = useState<number | null>(() =>
    getClientActiveSubscriptionId(),
  )
  const previousSubscriptionIdRef = useRef<number | null>(activeSubscriptionId)

  useEffect(() => {
    const onSubscriptionChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ subscriptionId?: number | null }>).detail
      setActiveSubscriptionId(detail?.subscriptionId ?? getClientActiveSubscriptionId())
    }
    window.addEventListener(CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, onSubscriptionChanged)
    return () => window.removeEventListener(CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, onSubscriptionChanged)
  }, [])

  // Clear organizations when subscription changes for client users
  useEffect(() => {
    if (!isClientUser) return
    if (previousSubscriptionIdRef.current !== activeSubscriptionId) {
      previousSubscriptionIdRef.current = activeSubscriptionId
      if (activeSubscriptionId != null) {
        dispatch(clearOrganizations())
      }
    }
  }, [activeSubscriptionId, dispatch, isClientUser])
  
  // Sync Redux state to local state
  useEffect(() => {
    if (reduxOrganizations.length > 0) {
      setOrganizations(reduxOrganizations)
    }
  }, [reduxOrganizations])
  
  useEffect(() => {
    setSelectedOrganizationId(reduxSelectedOrganizationId)
  }, [reduxSelectedOrganizationId])

  // Fetch organizations from API when not in mock mode
  useEffect(() => {
    // Don't fetch organizations during invite onboarding (short-lived invite tokens).
    if (pathname?.startsWith('/login') || pathname?.startsWith('/complete-invite') || pathname?.startsWith('/select-subscription')) {
      return
    }

    // Client users must pick a subscription before organizations can be scoped correctly.
    if (isClientUser && activeSubscriptionId == null) {
      dispatch(clearOrganizations())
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

    // Fetch from API: INTERNAL users get all organizations; CLIENT users get only assigned orgs.
    const fetchOrganizations = async () => {
      dispatch(setReduxLoading(true))
      try {
        const endpoint = isClientUser
          ? withClientSubscriptionQuery("/organizations", activeSubscriptionId)
          : "/organizations"
        const response = await apiClient.get<any[]>(endpoint, undefined, true)
        
        if (response.error) {
          console.error("Failed to fetch organizations:", response.error)
          dispatch(setReduxError(response.error))
          // Fallback to Redux persisted state if API fails
          if (reduxOrganizations.length > 0) {
            // Use existing Redux state
            return
          }
        } else {
          const apiOrgs = extractArrayData(response)
          const mappedOrgs = apiOrgs.map(mapApiOrganizationToOrganization)
          
          // Update Redux store (this will persist automatically)
          dispatch(setReduxOrganizations(mappedOrgs))

          if (isClientUser && mappedOrgs.length > 0) {
            const currentSelected = reduxSelectedOrganizationId
            const stillValid =
              currentSelected != null && mappedOrgs.some((org) => org.id === currentSelected)
            if (!stillValid) {
              dispatch(setReduxSelectedOrganizationId(mappedOrgs[0].id))
            }
          }
          
          // Handle migration from old numeric ID to new hash format
          if (typeof window !== "undefined") {
            const oldNumericId = window.localStorage.getItem('_migration_old_org_id')
            if (oldNumericId) {
              // Find the organization with matching numeric id in raw API data
              const matchingOrg = apiOrgs.find((org: any) => String(org.id) === oldNumericId)
              if (matchingOrg && matchingOrg.org_id) {
                // Found it! Update to use the hash org_id
                const newHashId = matchingOrg.org_id
                dispatch(setReduxSelectedOrganizationId(newHashId))
                console.log(`[Organizations] Migrated org ID from ${oldNumericId} to ${newHashId}`)
              }
              // Clear the migration flag
              window.localStorage.removeItem('_migration_old_org_id')
            }
          }
        }
      } catch (error: any) {
        console.error("Error fetching organizations:", error)
        dispatch(setReduxError(error.message || "Failed to fetch organizations"))
        // Fallback to Redux persisted state
        if (reduxOrganizations.length > 0) {
          // Use existing Redux state
          return
        }
      } finally {
        dispatch(setReduxLoading(false))
      }
    }

    fetchOrganizations()
  }, [isAuthenticated, authLoading, pathname, profile?.id, isClientUser, activeSubscriptionId, dispatch])

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      dispatch(clearOrganizations())
    }
  }, [authLoading, isAuthenticated, dispatch])

  // Initialize selected organization from localStorage on mount (for migration)
  useEffect(() => {
    if (typeof window === "undefined") return
    if (reduxSelectedOrganizationId) return // Already set in Redux
    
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
        dispatch(setReduxSelectedOrganizationId(stored))
      }
    }
  }, [dispatch, reduxSelectedOrganizationId])

  useEffect(() => {
    if (reduxOrganizations.length === 0) return
    
    // Handle migration from old numeric ID format to new hash format
    if (typeof window !== "undefined") {
      const oldNumericId = window.localStorage.getItem('_migration_old_org_id')
      if (oldNumericId && !reduxSelectedOrganizationId) {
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
    if (reduxSelectedOrganizationId && !reduxOrganizations.some((org) => org.id === reduxSelectedOrganizationId)) {
      // Check if it's a valid hash format (32+ hex characters)
      const isValidHash = /^[a-f0-9]{32,}$/i.test(reduxSelectedOrganizationId)
      if (isValidHash) {
        // It's a valid hash but not in the list - might be from a different session
        // Keep it for now, don't reset - let the user's selection persist
        console.warn(`Selected organization ${reduxSelectedOrganizationId} not found in organizations list, but keeping selection`)
        return // Don't auto-select, preserve user's choice
      } else {
        // Invalid format or not found, but only reset if it's clearly invalid
        // Don't reset valid-looking IDs that just aren't in the current list
        console.warn(`Selected organization ${reduxSelectedOrganizationId} has invalid format, resetting`)
        if (reduxOrganizations.length > 0) {
          dispatch(setReduxSelectedOrganizationId(reduxOrganizations[0].id))
        }
        return
      }
    }
    
    // Only set default if no organization is selected AND nothing is stored in Redux
    // This prevents overriding user's persisted selection on page reload
    if (!reduxSelectedOrganizationId && reduxOrganizations.length > 0) {
      // Check if there's a stored selection that we should respect
      if (typeof window !== "undefined") {
        const stored = window.localStorage.getItem(SELECTED_STORAGE_KEY)
        if (!stored) {
          // No stored selection, safe to default to first org
          dispatch(setReduxSelectedOrganizationId(reduxOrganizations[0].id))
        }
        // If stored exists, it should have been loaded in the earlier useEffect
      } else {
        // Server-side, default to first
        dispatch(setReduxSelectedOrganizationId(reduxOrganizations[0].id))
      }
    }
  }, [reduxOrganizations, reduxSelectedOrganizationId, dispatch])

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
    dispatch(addReduxOrganization(newOrg))
    dispatch(setReduxSelectedOrganizationId(newOrg.id))
    return newOrg
  }, [dispatch])

  const importAssets = useCallback((orgId: string, assets: number) => {
    if (assets <= 0) return
    const org = reduxOrganizations.find(o => o.id === orgId)
    if (org) {
      dispatch(updateReduxOrganization({
        id: orgId,
        updates: {
          assets: org.assets + assets,
          assetScanStatus: org.assetScanStatus === "Running" ? "Running" : "Completed",
        }
      }))
    }
  }, [dispatch, reduxOrganizations])

  const triggerScan = useCallback(
    async (orgId: string, type: "assets" | "issues") => {
      const target = reduxOrganizations.find((org) => org.id === orgId)
      if (!target) throw new Error("Organization not found.")
      const timestamp = new Date().toISOString()
      const domain = target.primaryDomain ?? "example.com"
      const scanEvent = { id: generateId(), type, queuedAt: timestamp }

      // Update scan status in Redux
      if (type === "assets") {
        dispatch(updateReduxOrganization({
          id: orgId,
          updates: {
            assetScanStatus: "Running",
            lastAssetScan: timestamp,
            scanHistory: [...(target.scanHistory ?? []), scanEvent],
          }
        }))
      } else {
        dispatch(updateReduxOrganization({
          id: orgId,
          updates: {
            issueScanStatus: "Running",
            lastIssueScan: timestamp,
            scanHistory: [...(target.scanHistory ?? []), scanEvent],
          }
        }))
      }

      try {
        const report = await queueMockScan({ type, organizationId: orgId, domain })
        const currentOrg = reduxOrganizations.find(o => o.id === orgId)
        if (!currentOrg) return type === "assets" ? (report as ScanReport | undefined) : undefined

        if (type === "assets") {
          const scanReport = report as ScanReport | undefined
          const completionTimestamp = scanReport?.scanTimestamp ?? timestamp
          const criticalIssues = scanReport
            ? scanReport.issues.filter((issue) => issue.severity === "Critical" || issue.severity === "High").length
            : currentOrg.criticalIssues
          const assetsCount = scanReport && "subdomains" in scanReport ? scanReport.subdomains.length : currentOrg.assets
          dispatch(updateReduxOrganization({
            id: orgId,
            updates: {
              assetScanStatus: "Completed",
              assets: Math.max(currentOrg.assets, assetsCount),
              criticalIssues,
              lastAssetScanResult: scanReport ?? currentOrg.lastAssetScanResult,
              lastAssetScan: completionTimestamp,
            }
          }))
        } else {
          const issueResult = report as IssueScanResult | undefined
          const completionTimestamp = issueResult?.scanTimestamp ?? issueResult?.completedAt ?? timestamp
          const criticalIssues = issueResult
            ? issueResult.issues.filter((issue) => issue.severity === "Critical" || issue.severity === "High").length
            : currentOrg.criticalIssues
          dispatch(updateReduxOrganization({
            id: orgId,
            updates: {
              issueScanStatus: "Completed",
              criticalIssues,
              lastIssueScanResult: issueResult ?? currentOrg.lastIssueScanResult,
              lastIssueScan: completionTimestamp,
            }
          }))
        }

        // Return ScanReport for assets, undefined for issues (since return type is ScanReport | undefined)
        return type === "assets" ? (report as ScanReport | undefined) : undefined
      } catch (error) {
        const currentOrg = reduxOrganizations.find(o => o.id === orgId)
        if (currentOrg) {
          if (type === "assets") {
            dispatch(updateReduxOrganization({
              id: orgId,
              updates: { assetScanStatus: "Idle" }
            }))
          } else {
            dispatch(updateReduxOrganization({
              id: orgId,
              updates: { issueScanStatus: "Idle" }
            }))
          }
        }
        throw error
      }
    },
    [dispatch, reduxOrganizations],
  )

  const selectOrganization = useCallback(
    (orgId: string) => {
      if (orgId === ALL_ORGS_VALUE) {
        dispatch(setReduxSelectedOrganizationId(null))
        return
      }
      if (reduxOrganizations.some((org) => org.id === orgId)) {
        dispatch(setReduxSelectedOrganizationId(orgId))
      }
    },
    [dispatch, reduxOrganizations],
  )

  const refetchOrganizations = useCallback(async () => {
    // Don't refetch if user is not authenticated
    if (!isAuthenticated) {
      return
    }

    if (BACKEND_MODE === "mock") {
      // Load from Redux persisted state for mock mode
      if (reduxOrganizations.length > 0) {
        return
      }
      return
    }

    // Fetch from API
    dispatch(setReduxLoading(true))
    try {
      const endpoint = isClientUser
        ? withClientSubscriptionQuery("/organizations", activeSubscriptionId)
        : "/organizations"
      const response = await apiClient.get<any[]>(endpoint)
      
      if (response.error) {
        console.error("Failed to fetch organizations:", response.error)
        dispatch(setReduxError(response.error))
      } else {
        const apiOrgs = extractArrayData(response)
        const mappedOrgs = apiOrgs.map(mapApiOrganizationToOrganization)
        
        // Update Redux store (this will persist automatically)
        dispatch(setReduxOrganizations(mappedOrgs))

        if (isClientUser && mappedOrgs.length > 0) {
          const currentSelected = reduxSelectedOrganizationId
          const stillValid =
            currentSelected != null && mappedOrgs.some((org) => org.id === currentSelected)
          if (!stillValid) {
            dispatch(setReduxSelectedOrganizationId(mappedOrgs[0].id))
          }
        }
      }
    } catch (error: any) {
      console.error("Error fetching organizations:", error)
      dispatch(setReduxError(error.message || "Failed to fetch organizations"))
    } finally {
      dispatch(setReduxLoading(false))
    }
  }, [isAuthenticated, dispatch, reduxOrganizations, isClientUser, activeSubscriptionId])

  const selectedOrganization = useMemo(
    () => reduxSelectedOrganization || organizations.find((org) => org.id === selectedOrganizationId),
    [reduxSelectedOrganization, organizations, selectedOrganizationId],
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
