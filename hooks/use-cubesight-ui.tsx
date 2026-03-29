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
  useRef,
} from "react"
import { useOrganizations } from "@/hooks/use-organizations"

const SHARED_SELECTED_ORGS_STORAGE_KEY = "shared.selectedOrganizations"
/** When true, empty multi-select means user chose "All organizations"; otherwise we sync with primary org (Redux). */
const EXPLICIT_ALL_ORGS_STORAGE_KEY = "shared.cubesightExplicitAllOrganizations"

function normalizeToNumberIds(parsed: unknown): number[] {
  if (!Array.isArray(parsed)) return []
  return parsed
    .map((id) => (typeof id === "number" && !Number.isNaN(id) ? id : Number(id)))
    .filter((n) => !Number.isNaN(n))
}

type CubeSightUIContextValue = {
  selectedOrganizations: number[]
  /** True only when the user explicitly chose "All organizations" in the header multi-select. */
  explicitAllOrganizations: boolean
  setSelectedOrganizations: (ids: number[]) => void
}

const CubeSightUIContext = createContext<CubeSightUIContextValue | undefined>(undefined)

export function CubeSightUIProvider({ children }: { children: ReactNode }) {
  const { selectedOrganization } = useOrganizations()
  const [selectedOrganizations, setSelectedOrganizationsState] = useState<number[]>([])
  const [explicitAllOrganizations, setExplicitAllOrganizations] = useState(false)
  const hasHydratedRef = useRef(false)

  // Hydrate from localStorage before passive effects run. If this were useEffect, the persist
  // effect below would run in the same flush with stale [] and removeItem — clearing storage
  // before setState applied (worse under Strict Mode), so Assets counts fetch with no org filter.
  useLayoutEffect(() => {
    if (typeof window === "undefined") return
    try {
      const explicitAll = window.localStorage.getItem(EXPLICIT_ALL_ORGS_STORAGE_KEY) === "true"
      if (explicitAll) {
        setSelectedOrganizationsState([])
        setExplicitAllOrganizations(true)
      } else {
        const stored = window.localStorage.getItem(SHARED_SELECTED_ORGS_STORAGE_KEY)
        if (stored) {
          const parsed = JSON.parse(stored) as unknown
          const ids = normalizeToNumberIds(parsed)
          setSelectedOrganizationsState(ids.length > 0 ? ids : [])
        } else {
          setSelectedOrganizationsState([])
        }
        setExplicitAllOrganizations(false)
      }
    } catch (error) {
      console.error("Failed to load selected organizations", error)
    } finally {
      hasHydratedRef.current = true
    }
  }, [])

  // After LS hydrate, align header multi-select with Redux primary org when we have no explicit ids and
  // the user did not choose "All organizations". Otherwise the trigger shows "All organizations" for []
  // while the rest of the app still reflects selectedOrganization (hash) from Redux.
  useEffect(() => {
    if (typeof window === "undefined") return
    if (!hasHydratedRef.current) return
    if (explicitAllOrganizations) return
    if (selectedOrganizations.length > 0) return

    const n = selectedOrganization?.numericId
    if (typeof n === "number" && Number.isFinite(n)) {
      setSelectedOrganizationsState([n])
    }
  }, [selectedOrganization?.numericId, explicitAllOrganizations, selectedOrganizations.length])

  // Persist selected organizations to localStorage (skip until hydrate finished — avoids wiping keys on first paint)
  useEffect(() => {
    if (typeof window === "undefined") return
    if (!hasHydratedRef.current) return

    try {
      if (explicitAllOrganizations) {
        window.localStorage.removeItem(SHARED_SELECTED_ORGS_STORAGE_KEY)
        window.localStorage.setItem(EXPLICIT_ALL_ORGS_STORAGE_KEY, "true")
      } else if (selectedOrganizations.length > 0) {
        window.localStorage.setItem(SHARED_SELECTED_ORGS_STORAGE_KEY, JSON.stringify(selectedOrganizations))
        window.localStorage.removeItem(EXPLICIT_ALL_ORGS_STORAGE_KEY)
      } else {
        window.localStorage.removeItem(SHARED_SELECTED_ORGS_STORAGE_KEY)
        window.localStorage.removeItem(EXPLICIT_ALL_ORGS_STORAGE_KEY)
      }
    } catch (error) {
      console.error("Failed to persist organization selection", error)
    }

    window.dispatchEvent(
      new CustomEvent("organizations-selection-changed", {
        detail: { selectedOrganizations, explicitAllOrganizations },
      }),
    )
  }, [selectedOrganizations, explicitAllOrganizations])

  // Listen for storage changes from other tabs/windows
  useEffect(() => {
    if (typeof window === "undefined") return

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key !== SHARED_SELECTED_ORGS_STORAGE_KEY && e.key !== EXPLICIT_ALL_ORGS_STORAGE_KEY) {
        return
      }
      try {
        const explicitAll = window.localStorage.getItem(EXPLICIT_ALL_ORGS_STORAGE_KEY) === "true"
        if (explicitAll) {
          setSelectedOrganizationsState([])
          setExplicitAllOrganizations(true)
          return
        }
        setExplicitAllOrganizations(false)
        const raw = window.localStorage.getItem(SHARED_SELECTED_ORGS_STORAGE_KEY)
        const ids = raw ? normalizeToNumberIds(JSON.parse(raw) as unknown) : []
        setSelectedOrganizationsState(ids)
      } catch (error) {
        console.error("Failed to parse storage change", error)
      }
    }

    const handleCustomChange = (e: CustomEvent) => {
      const d = e.detail as { selectedOrganizations?: unknown; explicitAllOrganizations?: boolean } | undefined
      if (!d || !Array.isArray(d.selectedOrganizations)) return
      const explicitAll = d.explicitAllOrganizations === true
      if (explicitAll) {
        setSelectedOrganizationsState([])
        setExplicitAllOrganizations(true)
        return
      }
      const newOrgs = normalizeToNumberIds(d.selectedOrganizations)
      if (JSON.stringify(newOrgs) !== JSON.stringify(selectedOrganizations)) {
        setSelectedOrganizationsState(newOrgs)
        setExplicitAllOrganizations(false)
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
    const normalized = normalizeToNumberIds(ids)
    if (normalized.length === 0) {
      setSelectedOrganizationsState([])
      setExplicitAllOrganizations(true)
    } else {
      setSelectedOrganizationsState(normalized)
      setExplicitAllOrganizations(false)
    }
  }, [])

  const value = useMemo(
    () => ({
      selectedOrganizations,
      explicitAllOrganizations,
      setSelectedOrganizations: handleSetSelectedOrganizations,
    }),
    [selectedOrganizations, explicitAllOrganizations, handleSetSelectedOrganizations],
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

