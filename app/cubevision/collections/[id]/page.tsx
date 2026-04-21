"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import {
  ArrowLeft,
  Building2,
  Check,
  Globe,
  Layers,
  Loader2,
  Pencil,
  Radio,
  Save,
  Shield,
  Users,
} from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { CountryMultiSelect } from "@/components/organization/country-multi-select"
import { OrganizationMultiSelect } from "@/components/organization-multi-select"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"
import { usePermissions } from "@/hooks/use-permissions"
import { COUNTRIES_SORTED } from "@/lib/organization-data"
import { cn } from "@/lib/utils"
import {
  allPlatforms,
  CUBEVISION_COLLECTIONS_UPDATED_EVENT,
  sectorOptions,
  type CollectionRecord,
  type Platform,
  type Sector,
} from "@/app/cubevision/collections/collection-data"
import {
  getCubeVisionCollectionById as getCubeVisionCollectionByIdFromApi,
  updateCubeVisionCollection,
} from "@/lib/cubevision/collections-api"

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

const CANONICAL_COUNTRY_NAME_BY_VALUE = new Map(
  COUNTRIES_SORTED.flatMap((country) => [
    [country.name.toLowerCase(), country.name],
    [country.code.toLowerCase(), country.name],
  ]),
)

function normalizeCountrySelection(countries: string[]): string[] {
  const seen = new Set<string>()

  return countries.flatMap((country) => {
    const canonical =
      CANONICAL_COUNTRY_NAME_BY_VALUE.get(country.trim().toLowerCase()) ?? country.trim()

    if (!canonical || seen.has(canonical)) {
      return []
    }

    seen.add(canonical)
    return [canonical]
  })
}

export default function CubeVisionCollectionDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { isInternal } = usePermissions()
  const { organizations, refetchOrganizations } = useOrganizations()
  const { setActiveCollectionId } = useCubeVisionUI()
  const collectionId = typeof params.id === "string" ? params.id : ""

  const [collection, setCollection] = useState<CollectionRecord | null>(null)
  const [draft, setDraft] = useState<CollectionRecord | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [isLoadingCollection, setIsLoadingCollection] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  const loadCollection = useCallback(async () => {
    if (!collectionId) return

    setIsLoadingCollection(true)
    try {
      const record = await getCubeVisionCollectionByIdFromApi(collectionId)
      const normalizedRecord = record
        ? {
            ...record,
            countries: normalizeCountrySelection(record.countries),
          }
        : null

      setCollection(normalizedRecord)
      setDraft(normalizedRecord)
      if (normalizedRecord) {
        setActiveCollectionId(normalizedRecord.id)
      }
    } finally {
      setIsLoadingCollection(false)
    }
  }, [collectionId, setActiveCollectionId])

  useEffect(() => {
    void loadCollection()
  }, [loadCollection])

  useEffect(() => {
    const handleCollectionsUpdated = () => {
      void loadCollection()
    }

    window.addEventListener(CUBEVISION_COLLECTIONS_UPDATED_EVENT, handleCollectionsUpdated)

    return () => {
      window.removeEventListener(CUBEVISION_COLLECTIONS_UPDATED_EVENT, handleCollectionsUpdated)
    }
  }, [loadCollection])

  useEffect(() => {
    if (isInternal && searchParams.get("edit") === "1") {
      setIsEditing(true)
    }
  }, [isInternal, searchParams])

  const mappedEntities = useMemo(() => {
    const targetEntityIds = (isEditing ? draft?.entityIds : collection?.entityIds) ?? []
    if (!targetEntityIds.length) return []

    const orgByNumericId = new Map(
      organizations
        .filter((org) => Number.isFinite(org.numericId))
        .map((org) => [Number(org.numericId), org]),
    )

    return targetEntityIds.map((entityId) => {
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
  }, [collection?.entityIds, draft?.entityIds, isEditing, organizations])

  const entityPreview = useMemo(() => mappedEntities.slice(0, 6), [mappedEntities])
  const unresolvedEntityCount = useMemo(
    () => mappedEntities.filter((entity) => !entity.resolved).length,
    [mappedEntities],
  )

  const accessPreview = useMemo(
    () =>
      (collection?.assignedUserDetails ?? []).map((user) => ({
        key: `${user.userId}-${user.accessLevel}`,
        name: `User #${user.userId}`,
        email: `Access level: ${user.accessLevel}`,
        level: user.accessLevel === "MANAGE" ? "Manage" : "View",
      })),
    [collection],
  )

  const subscriptionDetailsPreview = useMemo(
    () =>
      (collection?.subscriptionLinks ?? []).map((link) => ({
        ...link,
        detailEntries: Object.entries(link.details ?? {}).slice(0, 4),
      })),
    [collection],
  )

  const organizationOptions = useMemo(
    () =>
      organizations
        .map((org) => ({
          id: org.numericId ?? Number(org.id),
          name: org.name,
        }))
        .filter((org) => Number.isFinite(org.id)),
    [organizations],
  )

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

  const handleSave = async () => {
    if (!draft || !collection || isSaving) return

    setIsSaving(true)

    try {
      const nextPlatforms = draft.platforms.length > 0 ? draft.platforms : ["CubeSight"]
      const updatedCollection = await updateCubeVisionCollection(collection.id, {
        name: draft.name,
        description: draft.description,
        sector: draft.sector,
        countries: normalizeCountrySelection(draft.countries),
        platforms: nextPlatforms,
        entityIds: draft.entityIds ?? [],
      })

      if (!updatedCollection) {
        toast.error("Failed to save collection changes.")
        return
      }

      setCollection(updatedCollection)
      setDraft({
        ...updatedCollection,
        countries: normalizeCountrySelection(updatedCollection.countries),
      })
      setActiveCollectionId(updatedCollection.id)
      setIsEditing(false)
      window.dispatchEvent(new CustomEvent(CUBEVISION_COLLECTIONS_UPDATED_EVENT))
      toast.success("Collection updated successfully.")
    } catch {
      toast.error("Failed to save collection changes.")
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoadingCollection) {
    return (
      <div className="space-y-6">
        <Button variant="outline" asChild>
          <Link href="/cubevision/collections">
            <ArrowLeft className="h-4 w-4" />
            Back to Collections
          </Link>
        </Button>

        <Card className="border-border/70">
          <CardContent className="flex min-h-[320px] items-center justify-center gap-3 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading collection...</span>
          </CardContent>
        </Card>
      </div>
    )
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
                This collection may have been deleted or may no longer be accessible.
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
              Review the live collection record, including scope, sync status, subscription tag, access summary, and audit trail.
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
              <Button variant="outline" onClick={handleCancelEdit} disabled={isSaving}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={isSaving}>
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {isSaving ? "Saving..." : "Save Changes"}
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
                Resolved against the shared Settings organizations list when matching organization IDs are available.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {isEditing ? (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Linked Entities</label>
                  <OrganizationMultiSelect
                    organizations={organizationOptions}
                    selectedIds={draft.entityIds ?? []}
                    onChange={(entityIds) =>
                      setDraft((current) => (current ? { ...current, entityIds } : current))
                    }
                    onRefetch={refetchOrganizations}
                  />
                  <p className="text-xs text-muted-foreground">
                    Select one or more organizations from Settings to include in this collection.
                  </p>
                </div>
              ) : null}
              {entityPreview.length === 0 ? (
                <div className="rounded-lg border border-dashed px-3 py-6 text-sm text-muted-foreground">
                  {isEditing
                    ? "No entities selected for this collection yet."
                    : "No entities are currently linked to this collection."}
                </div>
              ) : null}
              {entityPreview.map((entity) => (
                <div key={entity.id} className="flex items-center justify-between rounded-lg border bg-muted/20 p-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{entity.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {[entity.industry, entity.domain].filter(Boolean).join(" · ") || `Organization ID ${entity.id}`}
                    </p>
                  </div>
                  <Badge variant={entity.resolved ? "outline" : "secondary"}>
                    <Building2 className="h-3.5 w-3.5" />
                    {entity.resolved ? "In Scope" : "Unresolved"}
                  </Badge>
                </div>
              ))}
              {collection.entityCount > entityPreview.length && (
                <div className="rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">
                  +{collection.entityCount - entityPreview.length} more linked entities are available in this collection.
                </div>
              )}
              {unresolvedEntityCount > 0 && (
                <div className="rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">
                  {unresolvedEntityCount} linked {unresolvedEntityCount === 1 ? "entity is" : "entities are"} not currently
                  resolvable from the loaded Settings organization list.
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle>Access & Subscription</CardTitle>
              <CardDescription>Live backend summary for assigned-user counts and linked subscription context.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Subscription Tag</label>
                <div className="rounded-lg border bg-muted/20 px-3 py-2 text-sm text-foreground">
                  {collection.subscriptionTag}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Manage Access</label>
                  <div className="rounded-lg border bg-muted/20 px-3 py-2 text-sm text-foreground">
                    {collection.assignedUsers.manage}
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">View Access</label>
                  <div className="rounded-lg border bg-muted/20 px-3 py-2 text-sm text-foreground">
                    {collection.assignedUsers.view}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border bg-muted/10 p-4 text-sm text-muted-foreground">
                User assignments and access levels are enforced by backend. This page currently shows the live summary counts only.
              </div>

              <div className="space-y-3">
                <label className="text-sm font-medium text-foreground">Linked Subscriptions</label>
                {subscriptionDetailsPreview.length === 0 ? (
                  <div className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
                    No subscription links are currently attached to this collection.
                  </div>
                ) : (
                  subscriptionDetailsPreview.map((link) => (
                    <div key={link.subscriptionId} className="rounded-lg border bg-muted/20 p-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-foreground">{link.tag}</p>
                          <p className="text-xs text-muted-foreground">Subscription #{link.subscriptionId}</p>
                        </div>
                        <Badge variant="secondary">{link.allowedUserIds.length} allowed users</Badge>
                      </div>
                      {link.detailEntries.length > 0 ? (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {link.detailEntries.map(([key, value]) => (
                            <div key={key} className="rounded-md border bg-background/70 px-2 py-1.5 text-xs">
                              <span className="text-muted-foreground">{key}: </span>
                              <span className="text-foreground">{String(value)}</span>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle>Assigned Users</CardTitle>
              <CardDescription>Live user assignments returned by the backend for this collection.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {accessPreview.length === 0 ? (
                <div className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
                  No users are currently assigned to this collection.
                </div>
              ) : null}
              {accessPreview.map((user) => (
                <div key={user.key} className="flex items-center justify-between rounded-lg border bg-muted/20 p-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">{user.name}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                  </div>
                  <Badge variant={user.level === "Manage" ? "default" : "secondary"}>{user.level}</Badge>
                </div>
              ))}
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
              <CardDescription>Recent collection lifecycle changes returned by the backend.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {collection.auditLog.map((item, index) => (
                <div key={`${item.action}-${item.actor}-${item.timestamp}-${index}`} className="rounded-lg border bg-muted/20 p-3">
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
              Identity and scope edits on this page now save to the live CubeVISION collections backend. Subscription-linked
              user assignment management can be wired next as a dedicated flow.
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
