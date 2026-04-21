"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import {
  ArrowLeft,
  Building2,
  Check,
  Globe,
  Layers,
  Pencil,
  Radio,
  Save,
  Shield,
  Users,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { CountryMultiSelect } from "@/components/organization/country-multi-select"
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"
import { usePermissions } from "@/hooks/use-permissions"
import { cn } from "@/lib/utils"
import {
  allPlatforms,
  CUBEVISION_COLLECTIONS_STORAGE_KEY,
  CUBEVISION_COLLECTIONS_UPDATED_EVENT,
  getCubeVisionCollectionById,
  getCubeVisionCollectionsFromStorage,
  persistCubeVisionCollections,
  sectorOptions,
  type CollectionRecord,
  type Platform,
  type Sector,
} from "@/app/cubevision/collections/collection-data"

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

function totalAssignedUsers(collection: CollectionRecord) {
  return collection.assignedUsers.view + collection.assignedUsers.manage
}

function buildEntityPreview(collection: CollectionRecord) {
  const domainBase = collection.name.toLowerCase().replace(/[^a-z0-9]+/g, "")
  const visibleRows = Math.min(collection.entityCount, 4)

  return Array.from({ length: visibleRows }, (_, index) => ({
    name: `${collection.sector} Entity ${index + 1}`,
    industry: collection.sector,
    domain: `${domainBase || "collection"}-${index + 1}.example.com`,
  }))
}

function buildAccessPreview(collection: CollectionRecord) {
  const manageRows = Array.from({ length: collection.assignedUsers.manage }, (_, index) => ({
    name: `Collection Manager ${index + 1}`,
    email: `manager${index + 1}@cybercube.io`,
    level: "Manage" as const,
  }))

  const viewRows = Array.from({ length: collection.assignedUsers.view }, (_, index) => ({
    name: `Regulator Viewer ${index + 1}`,
    email: `viewer${index + 1}@cybercube.io`,
    level: "View" as const,
  }))

  return [...manageRows, ...viewRows].slice(0, 6)
}

export default function CubeVisionCollectionDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { isInternal } = usePermissions()
  const { setActiveCollectionId } = useCubeVisionUI()
  const collectionId = typeof params.id === "string" ? params.id : ""

  const [collection, setCollection] = useState<CollectionRecord | null>(null)
  const [draft, setDraft] = useState<CollectionRecord | null>(null)
  const [isEditing, setIsEditing] = useState(false)

  const loadCollection = useCallback(() => {
    if (!collectionId) return
    const record = getCubeVisionCollectionById(collectionId)
    setCollection(record)
    setDraft(record)
    if (record) {
      setActiveCollectionId(record.id)
    }
  }, [collectionId, setActiveCollectionId])

  useEffect(() => {
    loadCollection()
  }, [loadCollection])

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === CUBEVISION_COLLECTIONS_STORAGE_KEY) {
        loadCollection()
      }
    }

    window.addEventListener("storage", handleStorageChange)
    window.addEventListener(CUBEVISION_COLLECTIONS_UPDATED_EVENT, loadCollection)

    return () => {
      window.removeEventListener("storage", handleStorageChange)
      window.removeEventListener(CUBEVISION_COLLECTIONS_UPDATED_EVENT, loadCollection)
    }
  }, [loadCollection])

  const entityPreview = useMemo(() => (collection ? buildEntityPreview(collection) : []), [collection])
  const accessPreview = useMemo(() => (collection ? buildAccessPreview(collection) : []), [collection])

  const togglePlatform = (platform: Platform) => {
    setDraft((current) => {
      if (!current) return current

      const nextPlatforms = current.platforms.includes(platform)
        ? current.platforms.filter((value) => value !== platform)
        : [...current.platforms, platform]
      const finalPlatforms = nextPlatforms.length > 0 ? nextPlatforms : [platform]

      return {
        ...current,
        platforms: finalPlatforms,
        syncStatus: current.syncStatus.filter((item) => finalPlatforms.includes(item.platform)),
      }
    })
  }

  const handleCancelEdit = () => {
    setDraft(collection)
    setIsEditing(false)
  }

  const handleSave = () => {
    if (!draft) return

    const timestamp = new Date().toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })

    const nextPlatforms = draft.platforms.length > 0 ? draft.platforms : ["CubeSight"]
    const updatedCollection: CollectionRecord = {
      ...draft,
      name: draft.name.trim() || "Untitled Collection",
      description: draft.description.trim(),
      countries: draft.countries,
      subscriptionTag: draft.subscriptionTag.trim() || "Unlinked subscription",
      platforms: nextPlatforms,
      syncStatus:
        draft.syncStatus.length > 0
          ? nextPlatforms.map((platform) => draft.syncStatus.find((item) => item.platform === platform) ?? { platform, lastSynced: "Pending first sync" })
          : nextPlatforms.map((platform) => ({ platform, lastSynced: "Pending first sync" })),
      auditLog: [
        {
          action: "Collection updated",
          actor: "Current user",
          timestamp,
        },
        ...draft.auditLog,
      ].slice(0, 10),
    }

    const nextCollections = getCubeVisionCollectionsFromStorage().map((item) =>
      item.id === updatedCollection.id ? updatedCollection : item,
    )

    persistCubeVisionCollections(nextCollections)
    setCollection(updatedCollection)
    setDraft(updatedCollection)
    setActiveCollectionId(updatedCollection.id)
    setIsEditing(false)
  }

  if (!collection || !draft) {
    return (
      <div className="space-y-6">
        <Button variant="outline" asChild>
          <Link href="/cubevision/collections">
            <ArrowLeft className="h-4 w-4" />
            Back to Collections
          </Link>
        </Button>

        <Card className="border-border/70">
          <CardContent className="flex min-h-[320px] flex-col items-center justify-center gap-3 text-center">
            <Layers className="h-10 w-10 text-muted-foreground" />
            <div>
              <p className="text-lg font-semibold text-foreground">Collection not found</p>
              <p className="text-sm text-muted-foreground">
                This mock record may have been archived or removed from local storage.
              </p>
            </div>
            <Button variant="outline" onClick={() => router.push("/cubevision/collections")}>
              Return to Collections
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <Layers className="h-3.5 w-3.5" />
              Collection Detail
            </Badge>
            <Badge variant="outline">{collection.sector}</Badge>
            <Badge variant="outline">{isInternal ? "Internal manage view" : "Client view only"}</Badge>
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">{collection.name}</h1>
            <p className="text-sm text-muted-foreground">
              Frontend scaffold for the collection detail/edit page, ready to be swapped to real backend-backed data later.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href="/cubevision/collections">
              <ArrowLeft className="h-4 w-4" />
              Back to Collections
            </Link>
          </Button>
          {isInternal && !isEditing && (
            <Button onClick={() => setIsEditing(true)}>
              <Pencil className="h-4 w-4" />
              Edit Collection
            </Button>
          )}
          {isInternal && isEditing && (
            <>
              <Button variant="outline" onClick={handleCancelEdit}>
                Cancel
              </Button>
              <Button onClick={handleSave}>
                <Save className="h-4 w-4" />
                Save Changes
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-border/70">
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Entities Monitored</p>
            <p className="mt-2 text-3xl font-semibold text-foreground">{collection.entityCount}</p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Assigned Users</p>
            <p className="mt-2 text-3xl font-semibold text-foreground">{totalAssignedUsers(collection)}</p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Incidents</p>
            <p className="mt-2 text-3xl font-semibold text-foreground">{collection.totalIncidents}</p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Assets</p>
            <p className="mt-2 text-3xl font-semibold text-foreground">{collection.totalAssets.toLocaleString()}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-4">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle>Identity & Scope</CardTitle>
              <CardDescription>Name, sector, countries, and collection description.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Collection Name</label>
                  {isEditing ? (
                    <Input
                      value={draft.name}
                      onChange={(event) => setDraft((current) => (current ? { ...current, name: event.target.value } : current))}
                    />
                  ) : (
                    <div className="rounded-lg border bg-muted/20 px-3 py-2 text-sm text-foreground">{collection.name}</div>
                  )}
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Sector</label>
                  {isEditing ? (
                    <Select
                      value={draft.sector}
                      onValueChange={(value) =>
                        setDraft((current) => (current ? { ...current, sector: value as Sector } : current))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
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
                  ) : (
                    <div className="rounded-lg border bg-muted/20 px-3 py-2 text-sm text-foreground">{collection.sector}</div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Description</label>
                {isEditing ? (
                  <Textarea
                    rows={4}
                    value={draft.description}
                    onChange={(event) =>
                      setDraft((current) => (current ? { ...current, description: event.target.value } : current))
                    }
                  />
                ) : (
                  <div className="rounded-lg border bg-muted/20 px-3 py-2 text-sm text-foreground">
                    {collection.description || "No description provided."}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Country Tags</label>
                {isEditing ? (
                  <CountryMultiSelect
                    selectedCountries={draft.countries}
                    onChange={(countries) => setDraft((current) => (current ? { ...current, countries } : current))}
                    placeholder="Select countries..."
                  />
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {collection.countries.map((country) => (
                      <Badge key={country} variant="secondary">
                        {country}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle>Platform Scope</CardTitle>
              <CardDescription>Which source platforms currently feed this collection.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-3">
                {(isEditing ? draft.platforms : collection.platforms).length === 0 && (
                  <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                    No platforms configured.
                  </div>
                )}
                {allPlatforms.map((platform) => {
                  const active = (isEditing ? draft.platforms : collection.platforms).includes(platform)
                  return (
                    <button
                      key={platform}
                      type="button"
                      disabled={!isEditing}
                      onClick={() => isEditing && togglePlatform(platform)}
                      className={cn(
                        "rounded-xl border p-4 text-left transition-colors",
                        active
                          ? platformStyles[platform]
                          : "border-border bg-muted/20 text-muted-foreground",
                        !isEditing && "cursor-default",
                      )}
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <div className="flex items-center gap-2 font-semibold">
                          {platformIcon(platform)}
                          <span>{platform}</span>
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
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle>Entity Workspace</CardTitle>
              <CardDescription>
                This uses mock entity previews for now. The live page will use Settings organizations as the single source of truth.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {entityPreview.map((entity) => (
                <div key={entity.domain} className="flex items-center justify-between rounded-lg border bg-muted/20 p-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{entity.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {entity.industry} · {entity.domain}
                    </p>
                  </div>
                  <Badge variant="outline">
                    <Building2 className="h-3.5 w-3.5" />
                    In Scope
                  </Badge>
                </div>
              ))}
              {collection.entityCount > entityPreview.length && (
                <div className="rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">
                  +{collection.entityCount - entityPreview.length} more entities will be shown once backend-backed organization mapping is wired.
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle>Access & Subscription</CardTitle>
              <CardDescription>Assignment counts are editable for internal users in this scaffold.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Subscription Tag</label>
                {isEditing ? (
                  <Input
                    value={draft.subscriptionTag}
                    onChange={(event) =>
                      setDraft((current) => (current ? { ...current, subscriptionTag: event.target.value } : current))
                    }
                  />
                ) : (
                  <div className="rounded-lg border bg-muted/20 px-3 py-2 text-sm text-foreground">
                    {collection.subscriptionTag}
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Manage Access</label>
                  {isEditing ? (
                    <Input
                      type="number"
                      min={0}
                      value={draft.assignedUsers.manage}
                      onChange={(event) =>
                        setDraft((current) =>
                          current
                            ? {
                                ...current,
                                assignedUsers: {
                                  ...current.assignedUsers,
                                  manage: Math.max(0, Number(event.target.value) || 0),
                                },
                              }
                            : current,
                        )
                      }
                    />
                  ) : (
                    <div className="rounded-lg border bg-muted/20 px-3 py-2 text-sm text-foreground">
                      {collection.assignedUsers.manage}
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">View Access</label>
                  {isEditing ? (
                    <Input
                      type="number"
                      min={0}
                      value={draft.assignedUsers.view}
                      onChange={(event) =>
                        setDraft((current) =>
                          current
                            ? {
                                ...current,
                                assignedUsers: {
                                  ...current.assignedUsers,
                                  view: Math.max(0, Number(event.target.value) || 0),
                                },
                              }
                            : current,
                        )
                      }
                    />
                  ) : (
                    <div className="rounded-lg border bg-muted/20 px-3 py-2 text-sm text-foreground">
                      {collection.assignedUsers.view}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border bg-muted/10 p-4 text-sm text-muted-foreground">
                The live backend version will replace these mock counters with actual subscription-linked user assignments and access levels.
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle>Assigned Users Preview</CardTitle>
              <CardDescription>Mock roster generated from the current view/manage counts.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {accessPreview.map((user) => (
                <div key={`${user.level}-${user.email}`} className="flex items-center justify-between rounded-lg border bg-muted/20 p-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{user.name}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                  </div>
                  <Badge variant={user.level === "Manage" ? "default" : "secondary"}>{user.level}</Badge>
                </div>
              ))}
              {totalAssignedUsers(collection) > accessPreview.length && (
                <div className="rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">
                  +{totalAssignedUsers(collection) - accessPreview.length} more assigned users in the live backend roster.
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle>Platform Sync</CardTitle>
              <CardDescription>Per-platform last successful sync timestamps.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {collection.syncStatus.map((item) => (
                <div key={item.platform} className="flex items-center justify-between rounded-lg border bg-muted/20 p-3">
                  <div className="flex items-center gap-2">
                    {platformIcon(item.platform)}
                    <span className="text-sm font-medium text-foreground">{item.platform}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{item.lastSynced}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle>Audit Log</CardTitle>
              <CardDescription>Recent collection lifecycle changes in this mock record.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {collection.auditLog.map((item) => (
                <div key={`${item.action}-${item.timestamp}`} className="rounded-lg border bg-muted/20 p-3">
                  <p className="text-sm font-medium text-foreground">{item.action}</p>
                  <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{item.actor}</span>
                    <span>{item.timestamp}</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle>Implementation Note</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              This page is intentionally frontend-only for now. It is shaped around the future backend contract: collection identity,
              platform scope, linked subscription, assigned users, sync metadata, and audit history.
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
