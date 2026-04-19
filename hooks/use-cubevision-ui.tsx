"use client"

import { createContext, type ReactNode, useContext, useMemo, useState, useEffect, useCallback } from "react"
import {
  CUBEVISION_ACTIVE_COLLECTION_STORAGE_KEY,
  CUBEVISION_COLLECTIONS_STORAGE_KEY,
  CUBEVISION_COLLECTIONS_UPDATED_EVENT,
  getCubeVisionCollectionsFromStorage,
  type CollectionRecord,
} from "@/app/cubevision/collections/collection-data"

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
  const [selectedOrganizations, setSelectedOrganizations] = useState<number[]>([])
  const [hasHydratedSelectedOrganizations, setHasHydratedSelectedOrganizations] = useState(false)
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null)
  const [hasHydratedActiveCollection, setHasHydratedActiveCollection] = useState(false)
  const [collectionsVersion, setCollectionsVersion] = useState(0)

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
      const collections = getCubeVisionCollectionsFromStorage()
      const stored = window.localStorage.getItem(CUBEVISION_ACTIVE_COLLECTION_STORAGE_KEY)

      if (stored && collections.some((collection) => collection.id === stored)) {
        setActiveCollectionId(stored)
      } else if (collections.length > 0) {
        setActiveCollectionId(collections[0].id)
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

      if (e.key === CUBEVISION_COLLECTIONS_STORAGE_KEY) {
        setCollectionsVersion((current) => current + 1)
        const collections = getCubeVisionCollectionsFromStorage()
        if (collections.length === 0) {
          setActiveCollectionId(null)
          return
        }
        if (!collections.some((collection) => collection.id === activeCollectionId)) {
          setActiveCollectionId(collections[0].id)
        }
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
      setCollectionsVersion((current) => current + 1)
      const collections = getCubeVisionCollectionsFromStorage()
      if (collections.length === 0) {
        setActiveCollectionId(null)
        return
      }
      if (!activeCollectionId || !collections.some((collection) => collection.id === activeCollectionId)) {
        setActiveCollectionId(collections[0].id)
      }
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

  const activeCollection = useMemo(() => {
    if (typeof window === "undefined" || !activeCollectionId) return null
    const collections = getCubeVisionCollectionsFromStorage()
    return collections.find((collection) => collection.id === activeCollectionId) ?? null
  }, [activeCollectionId, collectionsVersion])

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
