"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Archive,
  Building2,
  Check,
  Globe,
  Layers,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Radio,
  Search,
  Shield,
  Users,
} from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { CountryMultiSelect } from "@/components/organization/country-multi-select"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeVisionRbac } from "@/hooks/use-cubevision-rbac"
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"
import { cn } from "@/lib/utils"
import {
  CUBEVISION_COLLECTIONS_UPDATED_EVENT,
  allPlatforms,
  sectorOptions,
  type CollectionRecord,
  type Platform,
  type Sector,
} from "@/app/cubevision/collections/collection-data"
import { deleteCubeVisionCollection, getCubeVisionCollections } from "@/lib/cubevision/collections-api"

const platformStyles: Record<Platform, string> = {
  CubeSight: "border-sky-500/30 bg-sky-500/10 text-sky-500",
  CubeX: "border-violet-500/30 bg-violet-500/10 text-violet-500",
  CubeIntel: "border-amber-500/30 bg-amber-500/10 text-amber-500",
}

function platformIcon(platform: Platform) {
  if (platform === "CubeSight") return <Globe className="h-3.5 w-3.5" />
  if (platform === "CubeX") return <Shield className="h-3.5 w-3.5" />
  return <Radio className="h-3.5 w-3.5" />
}

function collectionInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()
}

function totalAssignedUsers(collection: CollectionRecord) {
  return collection.assignedUsers.view + collection.assignedUsers.manage
}

function CollectionFormDialog({
  open,
  onOpenChange,
  mode,
  initialValue,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "create" | "edit"
  initialValue?: CollectionRecord | null
  onSave: (value: CollectionRecord) => void
}) {
  const [name, setName] = useState(initialValue?.name ?? "")
  const [description, setDescription] = useState(initialValue?.description ?? "")
  const [sector, setSector] = useState<Sector>(initialValue?.sector ?? "Banking")
  const [countries, setCountries] = useState<string[]>(initialValue?.countries ?? [])
  const [subscriptionTag, setSubscriptionTag] = useState(initialValue?.subscriptionTag ?? "")
  const [platforms, setPlatforms] = useState<Platform[]>(initialValue?.platforms ?? ["CubeSight", "CubeX", "CubeIntel"])

  const resetFromInitial = () => {
    setName(initialValue?.name ?? "")
    setDescription(initialValue?.description ?? "")
    setSector(initialValue?.sector ?? "Banking")
    setCountries(initialValue?.countries ?? [])
    setSubscriptionTag(initialValue?.subscriptionTag ?? "")
    setPlatforms(initialValue?.platforms ?? ["CubeSight", "CubeX", "CubeIntel"])
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) resetFromInitial()
    onOpenChange(nextOpen)
  }

  const togglePlatform = (platform: Platform) => {
    setPlatforms((current) =>
      current.includes(platform) ? current.filter((value) => value !== platform) : [...current, platform],
    )
  }

  const handleSave = () => {
    const base =
      initialValue ??
      ({
        id: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`,
        entityCount: 0,
        totalIncidents: 0,
        totalAssets: 0,
        lastSynced: "Pending first sync",
        subscriptionTag: "",
        assignedUsers: { view: 0, manage: 0 },
        syncStatus: [],
        auditLog: [],
      } satisfies Omit<CollectionRecord, "name" | "description" | "sector" | "countries" | "platforms">)

    const nextPlatforms = platforms.length > 0 ? platforms : ["CubeSight"]

    onSave({
      ...base,
      name: name.trim() || "Untitled Collection",
      description: description.trim(),
      sector,
      countries,
      platforms: nextPlatforms,
      subscriptionTag: subscriptionTag.trim() || "Unlinked subscription",
      lastSynced: initialValue?.lastSynced ?? "Pending first sync",
      syncStatus:
        initialValue?.syncStatus.length
          ? initialValue.syncStatus.filter((item) => nextPlatforms.includes(item.platform))
          : nextPlatforms.map((platform) => ({ platform, lastSynced: "Pending first sync" })),
    })

    handleOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "New Collection" : "Edit Collection"}</DialogTitle>
          <DialogDescription>
            Edit wiring is being completed against the live CubeVISION collections API.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 py-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Collection Name</label>
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter collection name" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Sector</label>
              <Select value={sector} onValueChange={(value) => setSector(value as Sector)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select sector" />
                </SelectTrigger>
                <SelectContent>
                  {sectorOptions
                    .filter((value) => value !== "All")
                    .map((value) => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Description</label>
            <Input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Optional description"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Countries</label>
              <CountryMultiSelect
                selectedCountries={countries}
                onChange={setCountries}
                placeholder="Select countries..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Subscription Tag</label>
              <Input
                value={subscriptionTag}
                onChange={(event) => setSubscriptionTag(event.target.value)}
                placeholder="Linked subscription"
              />
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-medium text-foreground">Platform Scope</label>
            <div className="grid gap-3 sm:grid-cols-3">
              {allPlatforms.map((platform) => {
                const active = platforms.includes(platform)
                return (
                  <button
                    key={platform}
                    type="button"
                    onClick={() => togglePlatform(platform)}
                    className={cn(
                      "rounded-xl border p-4 text-left transition-colors",
                      active
                        ? platformStyles[platform]
                        : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/30",
                    )}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {platformIcon(platform)}
                        <span className="text-sm font-semibold">{platform}</span>
                      </div>
                      {active && <Check className="h-4 w-4" />}
                    </div>
                    <p className="text-xs opacity-80">
                      {platform === "CubeSight"
                        ? "Attack surface coverage"
                        : platform === "CubeX"
                          ? "Brand abuse coverage"
                          : "Threat intelligence coverage"}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
            <Button onClick={handleSave}>{mode === "create" ? "Create Collection" : "Save Changes"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function DeleteCollectionDialog({
  target,
  isDeleting,
  onConfirm,
  onOpenChange,
}: {
  target: CollectionRecord | null
  isDeleting: boolean
  onConfirm: () => void
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog
      open={!!target}
      onOpenChange={(open) => {
        if (!isDeleting) onOpenChange(open)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete Collection</DialogTitle>
          <DialogDescription>
            {target
              ? `Delete ${target.name}? This will permanently remove it through the live CubeVISION collections API.`
              : ""}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isDeleting}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={isDeleting}>
            {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {isDeleting ? "Deleting..." : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function CollectionDetailsSheet({
  collection,
  open,
  onOpenChange,
  canManageCollections,
  onOpenDetailPage,
  onEdit,
}: {
  collection: CollectionRecord | null
  open: boolean
  onOpenChange: (open: boolean) => void
  canManageCollections: boolean
  onOpenDetailPage: () => void
  onEdit: () => void
}) {
  const { organizations } = useOrganizations()
  const resolvedEntities = useMemo(() => {
    if (!collection?.entityIds?.length) return []

    const orgByNumericId = new Map(
      organizations
        .filter((org) => Number.isFinite(org.numericId))
        .map((org) => [Number(org.numericId), org]),
    )

    return collection.entityIds.map((entityId) => {
      const org = orgByNumericId.get(entityId)
      if (!org) {
        return {
          id: entityId,
          name: `Organization #${entityId}`,
          industry: "",
          domain: "",
          resolved: false,
        }
      }

      return {
        id: entityId,
        name: org.name,
        industry: org.industry !== "Unknown" ? org.industry : "",
        domain: org.primaryDomain ?? "",
        resolved: true,
      }
    })
  }, [collection?.entityIds, organizations])

  const visibleEntities = useMemo(() => resolvedEntities.slice(0, 4), [resolvedEntities])
  const remainingEntitiesCount = Math.max(0, resolvedEntities.length - visibleEntities.length)
  const unresolvedEntitiesCount = useMemo(
    () => resolvedEntities.filter((entity) => !entity.resolved).length,
    [resolvedEntities],
  )

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        {collection && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border bg-muted/30 font-semibold text-foreground">
                  {collectionInitials(collection.name)}
                </div>
                <div>
                  <SheetTitle>{collection.name}</SheetTitle>
                  <p className="text-sm text-muted-foreground">{collection.description || collection.sector}</p>
                </div>
              </div>
            </SheetHeader>

            <div className="flex-1 space-y-6 overflow-auto px-4 pb-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{collection.sector}</Badge>
                <Badge variant="outline">{collection.subscriptionTag}</Badge>
                {collection.platforms.map((platform) => (
                  <Badge key={platform} variant="outline" className={platformStyles[platform]}>
                    {platformIcon(platform)}
                    {platform}
                  </Badge>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Card className="py-4">
                  <CardContent className="px-4">
                    <p className="text-xs text-muted-foreground">Entities Monitored</p>
                    <p className="mt-1 text-2xl font-semibold text-foreground">{collection.entityCount}</p>
                  </CardContent>
                </Card>
                <Card className="py-4">
                  <CardContent className="px-4">
                    <p className="text-xs text-muted-foreground">Total Incidents</p>
                    <p className="mt-1 text-2xl font-semibold text-foreground">{collection.totalIncidents}</p>
                  </CardContent>
                </Card>
                <Card className="py-4">
                  <CardContent className="px-4">
                    <p className="text-xs text-muted-foreground">Total Assets</p>
                    <p className="mt-1 text-2xl font-semibold text-foreground">
                      {collection.totalAssets.toLocaleString()}
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Scope</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div>
                    <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Countries</p>
                    <div className="flex flex-wrap gap-2">
                      {collection.countries.map((country) => (
                        <Badge key={country} variant="secondary">
                          {country}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Last Synced</span>
                    <span className="font-medium text-foreground">{collection.lastSynced}</span>
                  </div>

                  <div>
                    <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Entities</p>
                    {visibleEntities.length === 0 ? (
                      <div className="rounded-lg border border-dashed px-3 py-3 text-sm text-muted-foreground">
                        No linked entities yet.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {visibleEntities.map((entity) => (
                          <div key={entity.id} className="rounded-lg border bg-muted/20 p-3">
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="font-medium text-foreground">{entity.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {[entity.industry, entity.domain].filter(Boolean).join(" · ") || `Organization ID ${entity.id}`}
                                </p>
                              </div>
                              <Badge variant={entity.resolved ? "outline" : "secondary"}>
                                {entity.resolved ? "In Scope" : "Unresolved"}
                              </Badge>
                            </div>
                          </div>
                        ))}
                        {remainingEntitiesCount > 0 ? (
                          <div className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
                            +{remainingEntitiesCount} more linked entities
                          </div>
                        ) : null}
                        {unresolvedEntitiesCount > 0 ? (
                          <div className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
                            {unresolvedEntitiesCount} {unresolvedEntitiesCount === 1 ? "entity is" : "entities are"} not
                            currently resolvable from the loaded Settings organization list.
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Access & Subscription</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Assigned Users</span>
                    <span className="font-medium text-foreground">{totalAssignedUsers(collection)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Manage Access</span>
                    <span className="font-medium text-foreground">{collection.assignedUsers.manage}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">View Access</span>
                    <span className="font-medium text-foreground">{collection.assignedUsers.view}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Subscription Tag</span>
                    <span className="font-medium text-foreground">{collection.subscriptionTag}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Platform Sync</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {collection.syncStatus.map((item) => (
                    <div key={item.platform} className="flex items-center justify-between rounded-lg border bg-muted/20 p-3">
                      <div className="flex items-center gap-2">
                        {platformIcon(item.platform)}
                        <span className="font-medium text-foreground">{item.platform}</span>
                      </div>
                      <span className="text-muted-foreground">{item.lastSynced}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Audit Log</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {collection.auditLog.map((item, index) => (
                    <div key={`${item.action}-${item.actor}-${item.timestamp}-${index}`} className="rounded-lg border bg-muted/20 p-3">
                      <p className="font-medium text-foreground">{item.action}</p>
                      <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                        <span>{item.actor}</span>
                        <span>{item.timestamp}</span>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            <SheetFooter className="border-t">
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={onOpenDetailPage}>
                  Open Detail Page
                </Button>
                {canManageCollections && (
                  <Button variant="outline" onClick={onEdit}>
                    <Pencil className="h-4 w-4" />
                    Edit
                  </Button>
                )}
              </div>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

function CollectionCard({
  collection,
  canManageCollections,
  onOpenDetails,
  onEdit,
  onArchive,
}: {
  collection: CollectionRecord
  canManageCollections: boolean
  onOpenDetails: () => void
  onEdit: () => void
  onArchive: () => void
}) {
  return (
    <Card
      className="cursor-pointer border-border/70 transition-colors hover:border-primary/30"
      onClick={onOpenDetails}
    >
      <CardContent className="space-y-4 p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-muted/30 font-semibold text-foreground">
            {collectionInitials(collection.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{collection.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">{collection.sector}</p>
          </div>
          {canManageCollections && (
            <div className="flex items-center gap-1" onClick={(event) => event.stopPropagation()}>
              <Button variant="ghost" size="icon-sm" onClick={onEdit} aria-label={`Edit ${collection.name}`}>
                <Pencil className="h-4 w-4" />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label={`More actions for ${collection.name}`}>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={onOpenDetails}>
                    <Users className="h-4 w-4" />
                    Assign Users
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={onEdit}>
                    <Pencil className="h-4 w-4" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={onArchive}>
                    <Archive className="h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {collection.countries.map((country) => (
            <Badge key={country} variant="secondary">
              {country}
            </Badge>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {collection.platforms.map((platform) => (
            <Badge key={platform} variant="outline" className={platformStyles[platform]}>
              {platformIcon(platform)}
              {platform}
            </Badge>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border bg-muted/20 p-3 text-center">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Entities</p>
            <p className="mt-1 text-lg font-semibold text-foreground">{collection.entityCount}</p>
          </div>
          <div className="rounded-lg border bg-muted/20 p-3 text-center">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Incidents</p>
            <p className="mt-1 text-lg font-semibold text-foreground">{collection.totalIncidents}</p>
          </div>
          <div className="rounded-lg border bg-muted/20 p-3 text-center">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Assets</p>
            <p className="mt-1 text-lg font-semibold text-foreground">{collection.totalAssets.toLocaleString()}</p>
          </div>
        </div>

        <div className="grid gap-3 text-xs text-muted-foreground sm:grid-cols-2">
          <div className="rounded-lg border bg-muted/20 p-3">
            <p className="uppercase tracking-wide">Last Synced</p>
            <p className="mt-1 text-sm font-medium text-foreground">{collection.lastSynced}</p>
          </div>
          <div className="rounded-lg border bg-muted/20 p-3">
            <p className="uppercase tracking-wide">Subscription</p>
            <p className="mt-1 text-sm font-medium text-foreground">{collection.subscriptionTag}</p>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border bg-muted/10 px-3 py-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <Users className="h-3.5 w-3.5" />
            {totalAssignedUsers(collection)} users assigned
          </span>
          <span>Open details</span>
        </div>
      </CardContent>
    </Card>
  )
}

export default function CubeVisionCollectionsPage() {
  const router = useRouter()
  const { canManageCollections } = useCubeVisionRbac()
  const { activeCollectionId, setActiveCollectionId } = useCubeVisionUI()
  const [collections, setCollections] = useState<CollectionRecord[]>([])
  const [isLoadingCollections, setIsLoadingCollections] = useState(true)
  const [isDeletingCollection, setIsDeletingCollection] = useState(false)
  const [collectionsError, setCollectionsError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [sectorFilter, setSectorFilter] = useState<"All" | Sector>("All")
  const [countryFilter, setCountryFilter] = useState("All")
  const [archiveTarget, setArchiveTarget] = useState<CollectionRecord | null>(null)
  const [detailTarget, setDetailTarget] = useState<CollectionRecord | null>(null)

  useEffect(() => {
    let cancelled = false

    const loadCollections = async () => {
      setIsLoadingCollections(true)
      setCollectionsError(null)
      try {
        const nextCollections = await getCubeVisionCollections()
        if (cancelled) return

        setCollections(nextCollections)
        setIsLoadingCollections(false)

        if (nextCollections.length === 0 && activeCollectionId) {
          setActiveCollectionId(null)
          return
        }

        if (activeCollectionId && !nextCollections.some((collection) => collection.id === activeCollectionId)) {
          setActiveCollectionId(nextCollections[0]?.id ?? null)
        }
      } catch {
        if (cancelled) return
        setCollections([])
        setCollectionsError("Failed to load collections.")
        setIsLoadingCollections(false)
      }
    }

    const handleCollectionsUpdated = () => {
      void loadCollections()
    }

    void loadCollections()
    window.addEventListener(CUBEVISION_COLLECTIONS_UPDATED_EVENT, handleCollectionsUpdated)

    return () => {
      cancelled = true
      window.removeEventListener(CUBEVISION_COLLECTIONS_UPDATED_EVENT, handleCollectionsUpdated)
    }
  }, [activeCollectionId, setActiveCollectionId])

  const handleOpenDetailPage = (collectionId: string) => {
    setDetailTarget(null)
    router.push(`/cubevision/collections/${collectionId}`)
  }

  const handleEdit = (collectionId: string) => {
    setDetailTarget(null)
    router.push(`/cubevision/collections/${collectionId}?edit=1`)
  }

  const handleArchive = async () => {
    if (!archiveTarget || isDeletingCollection) return

    const archivedId = archiveTarget.id
    const archivedName = archiveTarget.name
    setIsDeletingCollection(true)
    const success = await deleteCubeVisionCollection(archivedId)

    if (!success) {
      setIsDeletingCollection(false)
      toast.error("Failed to delete the collection.")
      return
    }

    const remainingCollections = collections.filter((collection) => collection.id !== archivedId)
    setCollections(remainingCollections)
    setArchiveTarget(null)
    if (detailTarget?.id === archivedId) setDetailTarget(null)
    if (activeCollectionId === archivedId) {
      const nextActive = remainingCollections[0]?.id ?? null
      setActiveCollectionId(nextActive)
    }

    window.dispatchEvent(new CustomEvent(CUBEVISION_COLLECTIONS_UPDATED_EVENT))
    setIsDeletingCollection(false)
    toast.success(`${archivedName} deleted.`)
  }

  const availableCountries = useMemo(
    () =>
      Array.from(new Set(collections.flatMap((collection) => collection.countries)))
        .sort((a, b) => a.localeCompare(b)),
    [collections],
  )

  const filteredCollections = useMemo(() => {
    return collections.filter((collection) => {
      if (sectorFilter !== "All" && collection.sector !== sectorFilter) return false
      if (countryFilter !== "All" && !collection.countries.includes(countryFilter)) return false

      if (!search.trim()) return true

      const query = search.trim().toLowerCase()
      return (
        collection.name.toLowerCase().includes(query) ||
        collection.description.toLowerCase().includes(query) ||
        collection.subscriptionTag.toLowerCase().includes(query) ||
        collection.countries.some((country) => country.toLowerCase().includes(query))
      )
    })
  }, [collections, countryFilter, search, sectorFilter])

  const totalEntities = useMemo(
    () => collections.reduce((sum, collection) => sum + collection.entityCount, 0),
    [collections],
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <Layers className="h-3.5 w-3.5" />
              Collections
            </Badge>
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">Collections</h1>
            <p className="text-sm text-muted-foreground">
              Configure regulator monitoring scopes, linked platforms, and access boundaries for CubeVISION.
            </p>
          </div>
        </div>

        {canManageCollections && (
          <Button asChild>
            <Link href="/cubevision/collections/new">
            <Plus className="h-4 w-4" />
            New Collection
            </Link>
          </Button>
        )}
      </div>

      <Card className="border-border/70">
        <CardContent className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center">
          <div className="relative min-w-[240px] flex-1 xl:min-w-[320px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="pl-9"
              placeholder="Search collections..."
            />
          </div>
          <Select value={sectorFilter} onValueChange={(value) => setSectorFilter(value as "All" | Sector)}>
            <SelectTrigger className="w-full xl:w-[220px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sectorOptions.map((sector) => (
                <SelectItem key={sector} value={sector}>
                  {sector}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={countryFilter} onValueChange={setCountryFilter}>
            <SelectTrigger className="w-full xl:w-[220px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Countries</SelectItem>
              {availableCountries.map((country) => (
                <SelectItem key={country} value={country}>
                  {country}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="grid gap-3 sm:grid-cols-2 xl:min-w-[360px] xl:grid-cols-2">
            <div className="rounded-lg border border-border/70 bg-muted/20 px-4 py-3">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Total Collections</p>
              <p className="mt-1 text-2xl font-bold text-primary">{collections.length}</p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/20 px-4 py-3">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Total Entities Monitored</p>
              <p className="mt-1 text-2xl font-bold text-foreground">{totalEntities}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {collectionsError ? (
        <Card className="border-destructive/30">
          <CardContent className="py-6 text-sm text-destructive">
            Failed to load CubeVISION collections from backend.
          </CardContent>
        </Card>
      ) : null}

      {isLoadingCollections ? (
        <Card className="border-dashed">
          <CardContent className="flex items-center justify-center gap-3 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading collections...</span>
          </CardContent>
        </Card>
      ) : filteredCollections.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <Building2 className="h-10 w-10 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium text-foreground">No collections found</p>
              <p className="text-xs text-muted-foreground">Try a different search, sector, or country filter.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2 2xl:grid-cols-3">
          {filteredCollections.map((collection) => (
            <CollectionCard
              key={collection.id}
              collection={collection}
              canManageCollections={canManageCollections}
              onOpenDetails={() => setDetailTarget(collection)}
              onEdit={() => handleEdit(collection.id)}
              onArchive={() => setArchiveTarget(collection)}
            />
          ))}
        </div>
      )}

      {canManageCollections && (
        <>
          <DeleteCollectionDialog
            target={archiveTarget}
            isDeleting={isDeletingCollection}
            onConfirm={handleArchive}
            onOpenChange={(open) => {
              if (!open && !isDeletingCollection) setArchiveTarget(null)
            }}
          />
        </>
      )}

      <CollectionDetailsSheet
        collection={detailTarget}
        open={!!detailTarget}
        onOpenChange={(open) => !open && setDetailTarget(null)}
        canManageCollections={canManageCollections}
        onOpenDetailPage={() => {
          if (detailTarget) handleOpenDetailPage(detailTarget.id)
        }}
        onEdit={() => {
          if (detailTarget) handleEdit(detailTarget.id)
        }}
      />
    </div>
  )
}
