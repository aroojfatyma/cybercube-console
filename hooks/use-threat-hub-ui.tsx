"use client"

import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
} from "react"

const SHARED_SELECTED_ORGS_STORAGE_KEY = "shared.selectedOrganizations"
const EXPLICIT_ALL_ORGS_STORAGE_KEY = "shared.cubesightExplicitAllOrganizations"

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
  const [selectedOrganizations, setSelectedOrganizations] = useState<number[]>([])
  const [hasHydratedSelectedOrganizations, setHasHydratedSelectedOrganizations] = useState(false)

  // useLayoutEffect so state updates before the persist useEffect runs (same key as CubeSight).
  // Otherwise persist sees [] once and removeItem wipes storage before hydration setState applies.
  useLayoutEffect(() => {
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

  // Persist selected organizations to localStorage (clear CubeSight explicit-all flag when we write ids or empty)
  useEffect(() => {
    if (typeof window === "undefined") return
    if (selectedOrganizations.length > 0) {
      window.localStorage.setItem(SHARED_SELECTED_ORGS_STORAGE_KEY, JSON.stringify(selectedOrganizations))
      window.localStorage.removeItem(EXPLICIT_ALL_ORGS_STORAGE_KEY)
    } else {
      window.localStorage.removeItem(SHARED_SELECTED_ORGS_STORAGE_KEY)
      window.localStorage.removeItem(EXPLICIT_ALL_ORGS_STORAGE_KEY)
    }

    window.dispatchEvent(
      new CustomEvent("organizations-selection-changed", {
        detail: { selectedOrganizations, explicitAllOrganizations: false },
      }),
    )
  }, [selectedOrganizations])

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
        if (JSON.stringify(newOrgs) !== JSON.stringify(selectedOrganizations)) {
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
  }, [selectedOrganizations])

  const handleSetSelectedOrganizations = useCallback((ids: number[]) => {
    setSelectedOrganizations(normalizeToNumberIds(ids))
  }, [])

  const value = useMemo(
    () => ({
      selectedOrganizations,
      setSelectedOrganizations: handleSetSelectedOrganizations,
      hasHydratedSelectedOrganizations,
    }),
    [selectedOrganizations, handleSetSelectedOrganizations, hasHydratedSelectedOrganizations],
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
