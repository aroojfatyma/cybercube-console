"use client"

import { useEffect, useMemo, useState } from "react"
import { Sparkles } from "lucide-react"
import { usePathname } from "next/navigation"
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"
import { HeaderHomeButton } from "@/components/header-home-button"
import { NotificationInboxPopover } from "@/components/notification-inbox-popover"
import { PlatformSwitcher } from "@/components/platform-switcher"
import { ProfileMenu } from "@/components/profile-menu"
import {
  CUBEVISION_ACTIVE_COLLECTION_STORAGE_KEY,
  CUBEVISION_COLLECTIONS_UPDATED_EVENT,
} from "@/app/cubevision/collections/collection-data"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getCubeVisionCollectionSelector, type CubeVisionCollectionSelectorItem } from "@/lib/cubevision/collections-api"

export function CubeVisionTopHeader() {
  const pathname = usePathname()
  const { activeCollectionId, setActiveCollectionId } = useCubeVisionUI()
  const [collections, setCollections] = useState<CubeVisionCollectionSelectorItem[]>([])

  useEffect(() => {
    let cancelled = false

    const refreshCollections = async () => {
      try {
        const nextCollections = await getCubeVisionCollectionSelector()
        if (cancelled) return

        setCollections(nextCollections)
        if (!activeCollectionId && nextCollections.length > 0) {
          setActiveCollectionId(nextCollections[0].id)
        } else if (activeCollectionId && !nextCollections.some((collection) => collection.id === activeCollectionId)) {
          setActiveCollectionId(nextCollections[0]?.id ?? null)
        }
      } catch {
        if (!cancelled) {
          setCollections([])
        }
      }
    }

    void refreshCollections()

    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === CUBEVISION_ACTIVE_COLLECTION_STORAGE_KEY) {
        setActiveCollectionId(event.newValue || null)
      }
    }

    const handleCollectionsUpdated = () => {
      void refreshCollections()
    }

    window.addEventListener("storage", handleStorageChange)
    window.addEventListener(CUBEVISION_COLLECTIONS_UPDATED_EVENT, handleCollectionsUpdated)
    return () => {
      cancelled = true
      window.removeEventListener("storage", handleStorageChange)
      window.removeEventListener(CUBEVISION_COLLECTIONS_UPDATED_EVENT, handleCollectionsUpdated)
    }
  }, [activeCollectionId, pathname, setActiveCollectionId])

  const selectedCollectionLabel = useMemo(() => {
    const activeCollection = collections.find((collection) => collection.id === activeCollectionId)
    return activeCollection?.name ?? "Select collection"
  }, [collections, activeCollectionId])

  return (
    <>
      <header className="fixed left-0 right-0 top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card px-2 sm:px-4 md:left-[var(--sidebar-offset,16rem)]">
        <div className="flex w-[130px] min-w-[130px] items-center gap-2 shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary shrink-0">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="leading-tight min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">CubeVISION</p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1 sm:gap-2 shrink-0">
          <HeaderHomeButton />
          <PlatformSwitcher />
        </div>

        <div className="flex items-center justify-end gap-1 sm:gap-2 min-w-[220px] shrink-0">
          <div className="hidden min-w-[220px] md:flex">
            <Select value={activeCollectionId ?? undefined} onValueChange={setActiveCollectionId}>
              <SelectTrigger className="h-9 min-w-[240px] bg-transparent">
                <SelectValue placeholder="Select collection">{selectedCollectionLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {collections.map((collection) => (
                  <SelectItem key={collection.id} value={collection.id}>
                    {collection.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <NotificationInboxPopover />
          <ProfileMenu />
        </div>
      </header>
      <div className="h-14" />
    </>
  )
}
