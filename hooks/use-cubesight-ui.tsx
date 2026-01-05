"use client"

import { createContext, type ReactNode, useContext, useMemo, useState, useEffect, useCallback } from "react"

const SHARED_SELECTED_ORGS_STORAGE_KEY = "shared.selectedOrganizations"

type CubeSightUIContextValue = {
  selectedOrganizations: string[]
  setSelectedOrganizations: (ids: string[]) => void
}

const CubeSightUIContext = createContext<CubeSightUIContextValue | undefined>(undefined)

export function CubeSightUIProvider({ children }: { children: ReactNode }) {
  const [selectedOrganizations, setSelectedOrganizations] = useState<string[]>([])

  // Load persisted selected organizations from localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const stored = window.localStorage.getItem(SHARED_SELECTED_ORGS_STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored) as string[]
        if (Array.isArray(parsed)) {
          setSelectedOrganizations(parsed)
        }
      }
    } catch (error) {
      console.error("Failed to load selected organizations", error)
    }
  }, [])

  // Persist selected organizations to localStorage
  useEffect(() => {
    if (typeof window === "undefined") return
    if (selectedOrganizations.length > 0) {
      window.localStorage.setItem(SHARED_SELECTED_ORGS_STORAGE_KEY, JSON.stringify(selectedOrganizations))
    } else {
      window.localStorage.removeItem(SHARED_SELECTED_ORGS_STORAGE_KEY)
    }
    
    // Dispatch custom event to sync with other components
    window.dispatchEvent(new CustomEvent('organizations-selection-changed', {
      detail: { selectedOrganizations }
    }))
  }, [selectedOrganizations])

  // Listen for storage changes from other tabs/windows
  useEffect(() => {
    if (typeof window === "undefined") return

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === SHARED_SELECTED_ORGS_STORAGE_KEY) {
        try {
          const newValue = e.newValue ? JSON.parse(e.newValue) as string[] : []
          if (Array.isArray(newValue)) {
            setSelectedOrganizations(newValue)
          }
        } catch (error) {
          console.error("Failed to parse storage change", error)
        }
      }
    }

    // Listen for custom events from same tab
    const handleCustomChange = (e: CustomEvent) => {
      if (e.detail?.selectedOrganizations) {
        const newOrgs = e.detail.selectedOrganizations
        // Only update if different to prevent infinite loops
        if (JSON.stringify(newOrgs) !== JSON.stringify(selectedOrganizations)) {
          setSelectedOrganizations(newOrgs)
        }
      }
    }

    window.addEventListener('storage', handleStorageChange)
    window.addEventListener('organizations-selection-changed', handleCustomChange as EventListener)
    
    return () => {
      window.removeEventListener('storage', handleStorageChange)
      window.removeEventListener('organizations-selection-changed', handleCustomChange as EventListener)
    }
  }, [selectedOrganizations])

  const handleSetSelectedOrganizations = useCallback((ids: string[]) => {
    setSelectedOrganizations(ids)
  }, [])

  const value = useMemo(
    () => ({
      selectedOrganizations,
      setSelectedOrganizations: handleSetSelectedOrganizations,
    }),
    [selectedOrganizations, handleSetSelectedOrganizations],
  )

  return <CubeSightUIContext.Provider value={value}>{children}</CubeSightUIContext.Provider>
}

export function useCubeSightUI() {
  const context = useContext(CubeSightUIContext)
  if (!context) {
    throw new Error("useCubeSightUI must be used within a CubeSightUIProvider")
  }
  return context
}

