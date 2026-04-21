"use client"

import { createContext, type ReactNode, useContext, useMemo, useState, useEffect, useCallback } from "react"
import { useAuth } from "@/contexts/auth-context"
import {
  CUBEVISION_ACTIVE_COLLECTION_STORAGE_KEY,
  CUBEVISION_COLLECTIONS_UPDATED_EVENT,
  type CollectionRecord,
} from "@/app/cubevision/collections/collection-data"
import { getCubeVisionCollectionById } from "@/lib/cubevision/collections-api"

const SHARED_SELECTED_ORGS_STORAGE_KEY = "shared.selectedOrganizations"

function normalizeToNumberIds(parsed: unknown): number[] {
  if (!Array.isArray(parsed)) return []
  return parsed
    .map((id) => (typeof id === "number" && !Number.isNaN(id) ? id : Number(id)))
    .filter((n) => !Number.isNaN(n))
}

type CubeVisionUIContextValue = {
  selectedOrganizations: number[]
  setSelectedOrganizations: (ids: number[]) => void
  activeCollectionId: string | null
  setActiveCollectionId: (id: string | null) => void
  activeCollection: CollectionRecord | null
}

const CubeVisionUIContext = createContext<CubeVisionUIContextValue | undefined>(undefined)

export function CubeVisionUIProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  const [selectedOrganizations, setSelectedOrganizations] = useState<number[]>([])
  const [hasHydratedSelectedOrganizations, setHasHydratedSelectedOrganizations] = useState(false)
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null)
  const [hasHydratedActiveCollection, setHasHydratedActiveCollection] = useState(false)
  const [activeCollection, setActiveCollection] = useState<CollectionRecord | null>(null)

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

  useEffect(() => {
    if (typeof window === "undefined") return

    try {
      const stored = window.localStorage.getItem(CUBEVISION_ACTIVE_COLLECTION_STORAGE_KEY)
      if (stored) {
        setActiveCollectionId(stored)
      }
    } finally {
      setHasHydratedActiveCollection(true)
    }
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    if (!hasHydratedSelectedOrganizations) return
    if (selectedOrganizations.length > 0) {
      window.localStorage.setItem(SHARED_SELECTED_ORGS_STORAGE_KEY, JSON.stringify(selectedOrganizations))
    } else {
      window.localStorage.removeItem(SHARED_SELECTED_ORGS_STORAGE_KEY)
    }

    window.dispatchEvent(
      new CustomEvent("organizations-selection-changed", {
        detail: { selectedOrganizations },
      }),
    )
  }, [selectedOrganizations, hasHydratedSelectedOrganizations])

  useEffect(() => {
    if (typeof window === "undefined") return
    if (!hasHydratedActiveCollection) return

    if (activeCollectionId) {
      window.localStorage.setItem(CUBEVISION_ACTIVE_COLLECTION_STORAGE_KEY, activeCollectionId)
    } else {
      window.localStorage.removeItem(CUBEVISION_ACTIVE_COLLECTION_STORAGE_KEY)
    }
  }, [activeCollectionId, hasHydratedActiveCollection])

  useEffect(() => {
    if (!hasHydratedActiveCollection) return
    if (typeof window === "undefined") return
    if (isLoading) return

    if (!isAuthenticated || !activeCollectionId) {
      setActiveCollection(null)
      return
    }

    let cancelled = false

    const loadActiveCollection = async () => {
      try {
        const collection = await getCubeVisionCollectionById(activeCollectionId)
        if (!cancelled) {
          setActiveCollection(collection)
        }
      } catch {
        if (!cancelled) {
          setActiveCollection(null)
        }
      }
    }

    void loadActiveCollection()

    return () => {
      cancelled = true
    }
  }, [activeCollectionId, hasHydratedActiveCollection, isAuthenticated, isLoading])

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

      if (e.key === CUBEVISION_ACTIVE_COLLECTION_STORAGE_KEY) {
        setActiveCollectionId(e.newValue || null)
      }
    }

    const handleCustomChange = (e: CustomEvent) => {
      if (e.detail?.selectedOrganizations) {
        const newOrgs = e.detail.selectedOrganizations
        if (JSON.stringify(newOrgs) !== JSON.stringify(selectedOrganizations)) {
          setSelectedOrganizations(Array.isArray(newOrgs) ? normalizeToNumberIds(newOrgs) : [])
        }
      }
    }

    const handleCollectionsUpdated = () => {
      if (!activeCollectionId) {
        setActiveCollection(null)
        return
      }

      void getCubeVisionCollectionById(activeCollectionId).then((collection) => {
        setActiveCollection(collection)
      }).catch(() => {
        setActiveCollection(null)
      })
    }

    window.addEventListener("storage", handleStorageChange)
    window.addEventListener("organizations-selection-changed", handleCustomChange as EventListener)
    window.addEventListener(CUBEVISION_COLLECTIONS_UPDATED_EVENT, handleCollectionsUpdated)

    return () => {
      window.removeEventListener("storage", handleStorageChange)
      window.removeEventListener("organizations-selection-changed", handleCustomChange as EventListener)
      window.removeEventListener(CUBEVISION_COLLECTIONS_UPDATED_EVENT, handleCollectionsUpdated)
    }
  }, [selectedOrganizations, activeCollectionId])

  const handleSetSelectedOrganizations = useCallback((ids: number[]) => {
    setSelectedOrganizations(normalizeToNumberIds(ids))
  }, [])

  const handleSetActiveCollectionId = useCallback((id: string | null) => {
    setActiveCollectionId(id)
  }, [])

  const value = useMemo(
    () => ({
      selectedOrganizations,
      setSelectedOrganizations: handleSetSelectedOrganizations,
      activeCollectionId,
      setActiveCollectionId: handleSetActiveCollectionId,
      activeCollection,
    }),
    [selectedOrganizations, handleSetSelectedOrganizations, activeCollectionId, handleSetActiveCollectionId, activeCollection],
  )

  return <CubeVisionUIContext.Provider value={value}>{children}</CubeVisionUIContext.Provider>
}

export function useCubeVisionUI() {
  const context = useContext(CubeVisionUIContext)
  if (!context) {
    throw new Error("useCubeVisionUI must be used within a CubeVisionUIProvider")
  }
  return context
}
