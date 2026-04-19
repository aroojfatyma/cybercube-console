"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, Check, Layers, Loader2, Radio, Shield, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
import { CountryMultiSelect } from "@/components/organization/country-multi-select"
import { OrganizationMultiSelect } from "@/components/organization-multi-select"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"
import { usePermissions } from "@/hooks/use-permissions"
import {
  CUBEVISION_ACTIVE_COLLECTION_STORAGE_KEY,
  allPlatforms,
  getCubeVisionCollectionsFromStorage,
  persistCubeVisionCollections,
  sectorOptions,
  type CollectionRecord,
  type Platform,
  type Sector,
} from "@/app/cubevision/collections/collection-data"
import { cn } from "@/lib/utils"

const STEPS = ["Identity", "Platform Scope", "Entities", "Review & Confirm"] as const

const platformStyles: Record<Platform, string> = {
  CubeSight: "border-sky-500/30 bg-sky-500/10 text-sky-500",
  CubeX: "border-violet-500/30 bg-violet-500/10 text-violet-500",
  CubeIntel: "border-amber-500/30 bg-amber-500/10 text-amber-500",
}

function platformIcon(platform: Platform) {
  if (platform === "CubeSight") return <Layers className="h-4 w-4" />
  if (platform === "CubeX") return <Shield className="h-4 w-4" />
  return <Radio className="h-4 w-4" />
}

function createCollectionId(name: string) {
  return `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`
}

export default function CubeVisionNewCollectionPage() {
  const router = useRouter()
  const { isInternal } = usePermissions()
  const { organizations, refetchOrganizations } = useOrganizations()
  const { setActiveCollectionId } = useCubeVisionUI()

  const [stepIndex, setStepIndex] = useState(0)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [sector, setSector] = useState<Sector>("Banking")
  const [countries, setCountries] = useState<string[]>([])
  const [platforms, setPlatforms] = useState<Platform[]>(["CubeSight", "CubeX", "CubeIntel"])
  const [selectedEntityIds, setSelectedEntityIds] = useState<number[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isInternal) {
      router.replace("/cubevision/collections")
    }
  }, [isInternal, router])

  const organizationOptions = useMemo(
    () =>
      organizations
        .map((org) => ({
          id: org.numericId ?? Number(org.id),
          name: org.name,
          domain: org.primaryDomain || "—",
          industry: org.industry,
        }))
        .filter((org) => Number.isFinite(org.id)),
    [organizations],
  )

  const selectedOrganizations = useMemo(
    () => organizationOptions.filter((org) => selectedEntityIds.includes(org.id)),
    [organizationOptions, selectedEntityIds],
  )

  const identityComplete = name.trim().length > 0 && countries.length > 0
  const platformScopeComplete = platforms.length > 0
  const entitiesComplete = selectedEntityIds.length > 0

  const canGoNext =
    stepIndex === 0 ? identityComplete : stepIndex === 1 ? platformScopeComplete : stepIndex === 2 ? entitiesComplete : true

  const progress = ((stepIndex + 1) / STEPS.length) * 100

  const togglePlatform = (platform: Platform) => {
    setPlatforms((current) =>
      current.includes(platform) ? current.filter((value) => value !== platform) : [...current, platform],
    )
  }

  const handleBack = () => {
    if (stepIndex === 0) {
      router.push("/cubevision/collections")
      return
    }
    setStepIndex((current) => current - 1)
  }

  const handleNext = () => {
    if (stepIndex < STEPS.length - 1 && canGoNext) {
      setStepIndex((current) => current + 1)
    }
  }

  const handleCreate = async () => {
    if (!identityComplete || !platformScopeComplete || !entitiesComplete) return

    setIsSubmitting(true)

    try {
      const timestamp = new Date().toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })

      const newCollection: CollectionRecord = {
        id: createCollectionId(name),
        name: name.trim(),
        description: description.trim(),
        sector,
        countries,
        platforms,
        entityCount: selectedEntityIds.length,
        totalIncidents: 0,
        totalAssets: 0,
        lastSynced: "Pending first sync",
        subscriptionTag: "Unlinked subscription",
        assignedUsers: { view: 0, manage: 0 },
        syncStatus: platforms.map((platform) => ({
          platform,
          lastSynced: "Pending first sync",
        })),
        auditLog: [
          {
            action: "Collection created",
            actor: "Current user",
            timestamp,
          },
        ],
      }

                  const nextCollections = [newCollection, ...getCubeVisionCollectionsFromStorage()]

                  persistCubeVisionCollections(nextCollections)
                  window.localStorage.setItem(CUBEVISION_ACTIVE_COLLECTION_STORAGE_KEY, newCollection.id)
                  setActiveCollectionId(newCollection.id)
      toast.success("Collection wizard scaffold completed.")
      router.push("/cubevision/collections")
    } catch {
      toast.error("Failed to save the collection draft.")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isInternal) return null

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              New Collection
            </Badge>
            <Badge variant="outline">4-step wizard</Badge>
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">Create Collection</h1>
            <p className="text-sm text-muted-foreground">
              Define the oversight scope, choose platform coverage, select entities from Settings, and review before saving.
            </p>
          </div>
        </div>

        <Button variant="outline" onClick={() => router.push("/cubevision/collections")}>
          <ArrowLeft className="h-4 w-4" />
          Back to Collections
        </Button>
      </div>

      <Card className="border-border/70">
        <CardContent className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-foreground">
                Step {stepIndex + 1} of {STEPS.length}
              </p>
              <p className="text-xs text-muted-foreground">{STEPS[stepIndex]}</p>
            </div>
            <p className="text-xs text-muted-foreground">{Math.round(progress)}% complete</p>
          </div>
          <Progress value={progress} className="h-2" />
          <div className="grid gap-3 md:grid-cols-4">
            {STEPS.map((step, index) => (
              <div
                key={step}
                className={cn(
                  "rounded-xl border px-3 py-3 text-sm transition-colors",
                  index === stepIndex
                    ? "border-primary bg-primary/5 text-foreground"
                    : index < stepIndex
                      ? "border-emerald-500/20 bg-emerald-500/5 text-foreground"
                      : "border-border/70 bg-muted/20 text-muted-foreground",
                )}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold",
                      index === stepIndex
                        ? "border-primary bg-primary/10 text-primary"
                        : index < stepIndex
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600"
                          : "border-border bg-background text-muted-foreground",
                    )}
                  >
                    {index < stepIndex ? <Check className="h-3.5 w-3.5" /> : index + 1}
                  </div>
                  <span className="font-medium">{step}</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {stepIndex === 0 && (
        <Card className="border-border/70">
          <CardHeader>
            <CardTitle>Identity</CardTitle>
            <CardDescription>
              Add the collection name, optional description, sector, and country tags.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Collection Name</label>
                <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. GCC Banking Sector Q2 2026" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Sector</label>
                <Select value={sector} onValueChange={(value) => setSector(value as Sector)}>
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
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Description</label>
              <Textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Optional collection description"
                rows={4}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Country Tags</label>
              <CountryMultiSelect
                selectedCountries={countries}
                onChange={setCountries}
                placeholder="Select countries..."
              />
              <p className="text-xs text-muted-foreground">Select one or more countries for this oversight scope.</p>
            </div>
          </CardContent>
        </Card>
      )}

      {stepIndex === 1 && (
        <Card className="border-border/70">
          <CardHeader>
            <CardTitle>Platform Scope</CardTitle>
            <CardDescription>Choose which platforms feed this collection. At least one is required.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            {allPlatforms.map((platform) => {
              const active = platforms.includes(platform)
              return (
                <button
                  key={platform}
                  type="button"
                  onClick={() => togglePlatform(platform)}
                  className={cn(
                    "rounded-xl border p-4 text-left transition-colors",
                    active ? platformStyles[platform] : "border-border bg-muted/20 hover:bg-muted/30",
                  )}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2 font-semibold">
                      {platformIcon(platform)}
                      <span>{platform}</span>
                    </div>
                    {active && <Check className="h-4 w-4" />}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {platform === "CubeSight"
                      ? "Attack surface and vulnerability coverage."
                      : platform === "CubeX"
                        ? "Brand abuse, phishing, and impersonation coverage."
                        : "Threat intelligence, actors, leaks, and dark web visibility."}
                  </p>
                </button>
              )
            })}
          </CardContent>
        </Card>
      )}

      {stepIndex === 2 && (
        <Card className="border-border/70">
          <CardHeader>
            <CardTitle>Entities</CardTitle>
            <CardDescription>
              Select from the existing organization list in Settings. No manual entry is allowed here.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Organizations</label>
              <OrganizationMultiSelect
                organizations={organizationOptions.map((org) => ({ id: org.id, name: org.name }))}
                selectedIds={selectedEntityIds}
                onChange={setSelectedEntityIds}
                onRefetch={refetchOrganizations}
              />
              <p className="text-xs text-muted-foreground">
                This list is sourced from the existing Settings organizations only.
              </p>
            </div>

            <div className="rounded-xl border bg-muted/10 p-4">
              <p className="mb-3 text-sm font-medium text-foreground">Selected Entities</p>
              {selectedOrganizations.length === 0 ? (
                <p className="text-sm text-muted-foreground">No entities selected yet.</p>
              ) : (
                <div className="space-y-3">
                  {selectedOrganizations.map((org) => (
                    <div key={org.id} className="flex items-center justify-between rounded-lg border bg-background p-3">
                      <div>
                        <p className="text-sm font-medium text-foreground">{org.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {org.industry} · {org.domain}
                        </p>
                      </div>
                      <Badge variant="secondary">Included</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {stepIndex === 3 && (
        <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle>Review & Confirm</CardTitle>
              <CardDescription>Check the full scope before saving the collection.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Identity</p>
                <div className="rounded-xl border bg-muted/20 p-4">
                  <p className="text-sm font-semibold text-foreground">{name || "Untitled Collection"}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{description || "No description provided."}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Badge variant="outline">{sector}</Badge>
                    {countries.map((country) => (
                      <Badge key={country} variant="secondary">
                        {country}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Platform Scope</p>
                <div className="flex flex-wrap gap-2">
                  {platforms.map((platform) => (
                    <Badge key={platform} variant="outline" className={platformStyles[platform]}>
                      {platformIcon(platform)}
                      {platform}
                    </Badge>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Entities</p>
                <div className="space-y-2">
                  {selectedOrganizations.map((org) => (
                    <div key={org.id} className="rounded-lg border bg-muted/20 px-3 py-2 text-sm text-foreground">
                      {org.name}
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle>Creation Summary</CardTitle>
              <CardDescription>This will be saved as frontend mock data until backend integration is ready.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Countries</span>
                <span className="font-medium text-foreground">{countries.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Platforms</span>
                <span className="font-medium text-foreground">{platforms.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Entities</span>
                <span className="font-medium text-foreground">{selectedEntityIds.length}</span>
              </div>
              <div className="rounded-xl border bg-primary/5 p-4 text-muted-foreground">
                The backend-ready version of this flow will later persist subscription links, assigned users, sync metadata,
                and audit history.
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="outline" onClick={handleBack}>
          <ArrowLeft className="h-4 w-4" />
          {stepIndex === 0 ? "Cancel" : "Back"}
        </Button>

        <div className="flex gap-2">
          {stepIndex < STEPS.length - 1 ? (
            <Button onClick={handleNext} disabled={!canGoNext}>
              Next
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={handleCreate} disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Create Collection
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
