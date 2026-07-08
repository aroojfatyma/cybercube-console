"use client"

import { createContext, type ReactNode, useContext, useMemo, useState, useEffect, useCallback, useRef } from "react"
import { DEFAULT_CUBESIGHT_DATE_FILTER_MODE, type CubeSightDateFilterMode } from "@/lib/cubesight-timeline"
import { CLIENT_ACTIVE_SUBSCRIPTION_CHANGED, getClientActiveSubscriptionId } from "@/lib/client-active-subscription"
import { filterSelectedOrganizationsToScope } from "@/lib/cubex-org-ids"
import { useOrganizations } from "@/hooks/use-organizations"

const SHARED_SELECTED_ORGS_STORAGE_KEY = "shared.selectedOrganizations"
const CUBESIGHT_DATE_FILTER_MODE_KEY = "cubesight.dateFilterMode"
const CUBESIGHT_CUSTOM_START_DATE_KEY = "cubesight.customStartDate"
const CUBESIGHT_CUSTOM_END_DATE_KEY = "cubesight.customEndDate"

function normalizeToNumberIds(parsed: unknown): number[] {
  if (!Array.isArray(parsed)) return []
  return parsed
    .map((id) => (typeof id === "number" && !Number.isNaN(id) ? id : Number(id)))
    .filter((n) => !Number.isNaN(n))
}

type CubeSightUIContextValue = {
  selectedOrganizations: number[]
  setSelectedOrganizations: (ids: number[]) => void
  hasHydratedSelectedOrganizations: boolean
  dateFilterMode: CubeSightDateFilterMode
  setDateFilterMode: (mode: CubeSightDateFilterMode) => void
  customStartDate: string
  setCustomStartDate: (value: string) => void
  customEndDate: string
  setCustomEndDate: (value: string) => void
}

const CubeSightUIContext = createContext<CubeSightUIContextValue | undefined>(undefined)

export function CubeSightUIProvider({ children }: { children: ReactNode }) {
  const { organizations } = useOrganizations()
  const [selectedOrganizations, setSelectedOrganizations] = useState<number[]>([])
  const [dateFilterMode, setDateFilterMode] = useState<CubeSightDateFilterMode>(DEFAULT_CUBESIGHT_DATE_FILTER_MODE)
  const [customStartDate, setCustomStartDate] = useState("")
  const [customEndDate, setCustomEndDate] = useState("")
  const [hasHydratedSelectedOrganizations, setHasHydratedSelectedOrganizations] = useState(false)

  const scopedSelectedOrganizations = useMemo(
    () => filterSelectedOrganizationsToScope(organizations, selectedOrganizations),
    [organizations, selectedOrganizations],
  )

  // Initialize with current subscription ID so we can detect actual changes
  const previousSubscriptionIdRef = useRef<number | null>(getClientActiveSubscriptionId())

  // Load persisted selected organizations from localStorage on mount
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

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const storedDateFilterMode = window.localStorage.getItem(CUBESIGHT_DATE_FILTER_MODE_KEY)
      if (
        storedDateFilterMode === "last24" ||
        storedDateFilterMode === "last7" ||
        storedDateFilterMode === "last30" ||
        storedDateFilterMode === "last90" ||
        storedDateFilterMode === "last365" ||
        storedDateFilterMode === "custom"
      ) {
        setDateFilterMode(storedDateFilterMode)
      }
      const storedCustomStartDate = window.localStorage.getItem(CUBESIGHT_CUSTOM_START_DATE_KEY)
      if (storedCustomStartDate) {
        setCustomStartDate(storedCustomStartDate)
      }
      const storedCustomEndDate = window.localStorage.getItem(CUBESIGHT_CUSTOM_END_DATE_KEY)
      if (storedCustomEndDate) {
        setCustomEndDate(storedCustomEndDate)
      }
    } catch (error) {
      console.error("Failed to load cubesight timeline settings", error)
    }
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

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      window.localStorage.setItem(CUBESIGHT_DATE_FILTER_MODE_KEY, dateFilterMode)
      if (customStartDate) {
        window.localStorage.setItem(CUBESIGHT_CUSTOM_START_DATE_KEY, customStartDate)
      } else {
        window.localStorage.removeItem(CUBESIGHT_CUSTOM_START_DATE_KEY)
      }

      if (customEndDate) {
        window.localStorage.setItem(CUBESIGHT_CUSTOM_END_DATE_KEY, customEndDate)
      } else {
        window.localStorage.removeItem(CUBESIGHT_CUSTOM_END_DATE_KEY)
      }
    } catch (error) {
      console.error("Failed to persist cubesight timeline settings", error)
    }
  }, [dateFilterMode, customStartDate, customEndDate])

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
      dateFilterMode,
      setDateFilterMode,
      customStartDate,
      setCustomStartDate,
      customEndDate,
      setCustomEndDate,
    }),
    [
      scopedSelectedOrganizations,
      handleSetSelectedOrganizations,
      hasHydratedSelectedOrganizations,
      dateFilterMode,
      customStartDate,
      customEndDate,
    ],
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

