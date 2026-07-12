"use client"

import { createContext, type ReactNode, useContext, useMemo, useState, useEffect, useCallback, useRef } from "react"
import { CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, getClientActiveSubscriptionId } from "@/lib/client-active-subscription"
import { filterSelectedOrganizationsToScope } from "@/lib/cubex-org-ids"
import { useOrganizations } from "@/hooks/use-organizations"

const SHARED_SELECTED_ORGS_STORAGE_KEY = "shared.selectedOrganizations"

function normalizeToNumberIds(parsed: unknown): number[] {
  if (!Array.isArray(parsed)) return []
  return parsed
    .map((id) => (typeof id === "number" && !Number.isNaN(id) ? id : Number(id)))
    .filter((n) => !Number.isNaN(n))
}

type ThreatHubUIContextValue = {
  selectedOrganizations: number[]
  setSelectedOrganizations: (ids: number[]) => void
  hasHydratedSelectedOrganizations: boolean
}

const ThreatHubUIContext = createContext<ThreatHubUIContextValue | undefined>(undefined)

export function ThreatHubUIProvider({ children }: { children: ReactNode }) {
  const { organizations } = useOrganizations()
  const [selectedOrganizations, setSelectedOrganizations] = useState<number[]>([])
  const [hasHydratedSelectedOrganizations, setHasHydratedSelectedOrganizations] = useState(false)
  // Initialize with current subscription ID so we can detect actual changes
  const previousSubscriptionIdRef = useRef<number | null>(getClientActiveSubscriptionId())

  const scopedSelectedOrganizations = useMemo(
    () => filterSelectedOrganizationsToScope(organizations, selectedOrganizations),
    [organizations, selectedOrganizations],
  )

  // Load persisted selected organizations from localStorage on mount (same key as CubeSight)
  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const stored = window.localStorage.getItem(SHARED_SELECTED_ORGS_STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored) as unknown
        const ids = normalizeToNumberIds(parsed)
        if (ids.length > 0) setSelectedOrganizations(ids)
      }
    } catch (error) {
      console.error("Failed to load selected organizations", error)
    } finally {
      setHasHydratedSelectedOrganizations(true)
    }
  }, [])

  // Clear in-memory selected organizations when subscription changes
  // (localStorage is already cleared by setClientActiveSubscriptionId)
  useEffect(() => {
    if (typeof window === "undefined") return

    const handleSubscriptionChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ subscriptionId?: number | null }>).detail
      const newSubscriptionId = detail?.subscriptionId ?? null

      // Only clear if this is an actual subscription change (not the initial load)
      if (previousSubscriptionIdRef.current !== null && previousSubscriptionIdRef.current !== newSubscriptionId) {
        setSelectedOrganizations([])
      }

      previousSubscriptionIdRef.current = newSubscriptionId
    }

    window.addEventListener(CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, handleSubscriptionChanged)
    return () => window.removeEventListener(CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, handleSubscriptionChanged)
  }, [])

  // Persist selected organizations to localStorage
  useEffect(() => {
    if (typeof window === "undefined") return
    if (!hasHydratedSelectedOrganizations) return
    if (scopedSelectedOrganizations.length > 0) {
      window.localStorage.setItem(SHARED_SELECTED_ORGS_STORAGE_KEY, JSON.stringify(scopedSelectedOrganizations))
    } else {
      window.localStorage.removeItem(SHARED_SELECTED_ORGS_STORAGE_KEY)
    }
    
    window.dispatchEvent(new CustomEvent("organizations-selection-changed", {
      detail: { selectedOrganizations: scopedSelectedOrganizations },
    }))
  }, [scopedSelectedOrganizations, hasHydratedSelectedOrganizations])

  // Listen for storage changes from other tabs/windows
  useEffect(() => {
    if (typeof window === "undefined") return

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === SHARED_SELECTED_ORGS_STORAGE_KEY) {
        try {
          const newValue = e.newValue ? (JSON.parse(e.newValue) as unknown) : []
          const ids = normalizeToNumberIds(newValue)
          setSelectedOrganizations(ids)
        } catch (error) {
          console.error("Failed to parse storage change", error)
        }
      }
    }

    // Listen for custom events from same tab
    const handleCustomChange = (e: CustomEvent) => {
      if (e.detail?.selectedOrganizations) {
        const newOrgs = e.detail.selectedOrganizations
        if (JSON.stringify(newOrgs) !== JSON.stringify(scopedSelectedOrganizations)) {
          setSelectedOrganizations(Array.isArray(newOrgs) ? normalizeToNumberIds(newOrgs) : [])
        }
      }
    }

    window.addEventListener("storage", handleStorageChange)
    window.addEventListener("organizations-selection-changed", handleCustomChange as EventListener)

    return () => {
      window.removeEventListener("storage", handleStorageChange)
      window.removeEventListener("organizations-selection-changed", handleCustomChange as EventListener)
    }
  }, [scopedSelectedOrganizations])

  const handleSetSelectedOrganizations = useCallback((ids: number[]) => {
    setSelectedOrganizations(normalizeToNumberIds(ids))
  }, [])

  const value = useMemo(
    () => ({
      selectedOrganizations: scopedSelectedOrganizations,
      setSelectedOrganizations: handleSetSelectedOrganizations,
      hasHydratedSelectedOrganizations,
    }),
    [scopedSelectedOrganizations, handleSetSelectedOrganizations, hasHydratedSelectedOrganizations],
  )

  return <ThreatHubUIContext.Provider value={value}>{children}</ThreatHubUIContext.Provider>
}

export function useThreatHubUI() {
  const context = useContext(ThreatHubUIContext)
  if (!context) {
    throw new Error("useThreatHubUI must be used within a ThreatHubUIProvider")
  }
  return context
}
