"use client"

import { useMemo, useState } from "react"
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Globe,
  Layers,
  Pencil,
  Plus,
  Radio,
  Search,
  Shield,
  Trash2,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"
import { cn } from "@/lib/utils"

type Sector = "Banking" | "Telecom" | "Insurance" | "Healthcare" | "Energy" | "Government"
type Visibility = "Private" | "Shared"
type RiskLevel = "HIGH" | "MED" | "LOW"
type Platform = "CubeSight" | "CubeX" | "CubeIntel"

type CollectionRecord = {
  id: string
  name: string
  sector: Sector
  region: string
  visibility: Visibility
  platforms: Platform[]
  entities: number
  openAlerts: number
  avgCompositeScore: number
  riskLevel: RiskLevel
  reportFrequency: "Weekly" | "Monthly" | "Quarterly"
  alertThreshold: "All" | "Critical+High" | "Critical"
  lastUpdated: string
}

const initialCollections: CollectionRecord[] = [
  {
    id: "banking-gcc",
    name: "GCC Banking Sector Q2 2026",
    sector: "Banking",
    region: "GCC",
    visibility: "Private",
    platforms: ["CubeSight", "CubeX", "CubeIntel"],
    entities: 12,
    openAlerts: 28,
    avgCompositeScore: 58,
    riskLevel: "HIGH",
    reportFrequency: "Monthly",
    alertThreshold: "Critical+High",
    lastUpdated: "2 min ago",
  },
  {
    id: "telecom-mena",
    name: "MENA Telecom Providers",
    sector: "Telecom",
    region: "MENA",
    visibility: "Shared",
    platforms: ["CubeSight", "CubeX"],
    entities: 5,
    openAlerts: 11,
    avgCompositeScore: 42,
    riskLevel: "MED",
    reportFrequency: "Monthly",
    alertThreshold: "Critical+High",
    lastUpdated: "14 min ago",
  },
  {
    id: "insurance-gcc",
    name: "KSA + UAE Insurance Group",
    sector: "Insurance",
    region: "GCC",
    visibility: "Private",
    platforms: ["CubeSight", "CubeIntel"],
    entities: 6,
    openAlerts: 4,
    avgCompositeScore: 31,
    riskLevel: "LOW",
    reportFrequency: "Quarterly",
    alertThreshold: "All",
    lastUpdated: "2 hours ago",
  },
  {
    id: "gov-gcc",
    name: "GCC Government Entities",
    sector: "Government",
    region: "GCC",
    visibility: "Private",
    platforms: ["CubeSight", "CubeX", "CubeIntel"],
    entities: 9,
    openAlerts: 21,
    avgCompositeScore: 44,
    riskLevel: "MED",
    reportFrequency: "Weekly",
    alertThreshold: "Critical+High",
    lastUpdated: "5 min ago",
  },
]

const allPlatforms: Platform[] = ["CubeSight", "CubeX", "CubeIntel"]
const sectorOptions: Array<"All" | Sector> = ["All", "Banking", "Telecom", "Insurance", "Healthcare", "Energy", "Government"]

const platformStyles: Record<Platform, string> = {
  CubeSight: "border-sky-500/30 bg-sky-500/10 text-sky-500",
  CubeX: "border-violet-500/30 bg-violet-500/10 text-violet-500",
  CubeIntel: "border-amber-500/30 bg-amber-500/10 text-amber-500",
}

function riskStyles(level: RiskLevel) {
  if (level === "HIGH") return "border-rose-500/30 bg-rose-500/10 text-rose-500"
  if (level === "MED") return "border-orange-500/30 bg-orange-500/10 text-orange-500"
  return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
}

function scoreText(score: number) {
  if (score >= 70) return "text-rose-500"
  if (score >= 50) return "text-orange-500"
  if (score >= 30) return "text-sky-500"
  return "text-emerald-500"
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
  const [sector, setSector] = useState<Sector>(initialValue?.sector ?? "Banking")
  const [region, setRegion] = useState(initialValue?.region ?? "GCC")
  const [visibility, setVisibility] = useState<Visibility>(initialValue?.visibility ?? "Private")
  const [reportFrequency, setReportFrequency] = useState<CollectionRecord["reportFrequency"]>(
    initialValue?.reportFrequency ?? "Monthly",
  )
  const [alertThreshold, setAlertThreshold] = useState<CollectionRecord["alertThreshold"]>(
    initialValue?.alertThreshold ?? "Critical+High",
  )
  const [platforms, setPlatforms] = useState<Platform[]>(initialValue?.platforms ?? ["CubeSight", "CubeX", "CubeIntel"])

  const resetFromInitial = () => {
    setName(initialValue?.name ?? "")
    setSector(initialValue?.sector ?? "Banking")
    setRegion(initialValue?.region ?? "GCC")
    setVisibility(initialValue?.visibility ?? "Private")
    setReportFrequency(initialValue?.reportFrequency ?? "Monthly")
    setAlertThreshold(initialValue?.alertThreshold ?? "Critical+High")
    setPlatforms(initialValue?.platforms ?? ["CubeSight", "CubeX", "CubeIntel"])
  }

  const togglePlatform = (platform: Platform) => {
    setPlatforms((current) =>
      current.includes(platform) ? current.filter((value) => value !== platform) : [...current, platform],
    )
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) resetFromInitial()
    onOpenChange(nextOpen)
  }

  const handleSave = () => {
    const base = initialValue ?? {
      id: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`,
      entities: 0,
      openAlerts: 0,
      avgCompositeScore: 0,
      riskLevel: "LOW" as RiskLevel,
      lastUpdated: "just now",
    }

    onSave({
      ...base,
      name: name.trim() || "Untitled Collection",
      sector,
      region,
      visibility,
      reportFrequency,
      alertThreshold,
      platforms: platforms.length > 0 ? platforms : ["CubeSight"],
      lastUpdated: "just now",
    })

    handleOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "New Collection" : "Edit Collection"}</DialogTitle>
          <DialogDescription>
            Configure the collection identity, platform coverage, and reporting settings.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 py-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Collection Name</label>
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter collection name" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Region</label>
              <Input value={region} onChange={(event) => setRegion(event.target.value)} placeholder="GCC" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Sector</label>
              <Select value={sector} onValueChange={(value) => setSector(value as Sector)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select sector" />
                </SelectTrigger>
                <SelectContent>
                  {sectorOptions.filter((value) => value !== "All").map((value) => (
                    <SelectItem key={value} value={value}>
                      {value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Visibility</label>
              <Select value={visibility} onValueChange={(value) => setVisibility(value as Visibility)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Private">Private</SelectItem>
                  <SelectItem value="Shared">Shared</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Report Frequency</label>
              <Select value={reportFrequency} onValueChange={(value) => setReportFrequency(value as CollectionRecord["reportFrequency"])}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Weekly">Weekly</SelectItem>
                  <SelectItem value="Monthly">Monthly</SelectItem>
                  <SelectItem value="Quarterly">Quarterly</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Alert Threshold</label>
            <Select value={alertThreshold} onValueChange={(value) => setAlertThreshold(value as CollectionRecord["alertThreshold"])}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All</SelectItem>
                <SelectItem value="Critical+High">Critical + High</SelectItem>
                <SelectItem value="Critical">Critical only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-medium text-foreground">Platforms</label>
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
                      active ? platformStyles[platform] : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/30",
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
                        ? "Attack surface and vulnerability coverage"
                        : platform === "CubeX"
                          ? "Brand abuse and phishing coverage"
                          : "Threat intelligence and leak visibility"}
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
  onConfirm,
  onOpenChange,
}: {
  target: CollectionRecord | null
  onConfirm: () => void
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={!!target} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete Collection</DialogTitle>
          <DialogDescription>
            {target ? `Are you sure you want to delete ${target.name}? This action cannot be undone.` : ""}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            Delete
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
  onEdit,
  onSetActive,
}: {
  collection: CollectionRecord | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onEdit: () => void
  onSetActive: () => void
}) {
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
                  <SheetDescription>
                    {collection.sector} · {collection.region}
                  </SheetDescription>
                </div>
              </div>
            </SheetHeader>

            <div className="flex-1 space-y-6 overflow-auto px-4 pb-4">
              <div className="flex flex-wrap gap-2">
                <Badge className={riskStyles(collection.riskLevel)} variant="outline">
                  {collection.riskLevel}
                </Badge>
                <Badge variant="outline">{collection.visibility}</Badge>
                {collection.platforms.map((platform) => (
                  <Badge key={platform} variant="outline" className={platformStyles[platform]}>
                    {platform}
                  </Badge>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Card className="py-4">
                  <CardContent className="px-4">
                    <p className="text-xs text-muted-foreground">Entities</p>
                    <p className="mt-1 text-2xl font-semibold text-foreground">{collection.entities}</p>
                  </CardContent>
                </Card>
                <Card className="py-4">
                  <CardContent className="px-4">
                    <p className="text-xs text-muted-foreground">Open Alerts</p>
                    <p className="mt-1 text-2xl font-semibold text-rose-500">{collection.openAlerts}</p>
                  </CardContent>
                </Card>
                <Card className="py-4">
                  <CardContent className="px-4">
                    <p className="text-xs text-muted-foreground">Risk Score</p>
                    <p className={cn("mt-1 text-2xl font-semibold", scoreText(collection.avgCompositeScore))}>
                      {collection.avgCompositeScore}
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Collection Settings</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Sector</span>
                    <span className="font-medium text-foreground">{collection.sector}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Region</span>
                    <span className="font-medium text-foreground">{collection.region}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Visibility</span>
                    <span className="font-medium text-foreground">{collection.visibility}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Alert Threshold</span>
                    <span className="font-medium text-foreground">{collection.alertThreshold}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Report Frequency</span>
                    <span className="font-medium text-foreground">{collection.reportFrequency}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Last Updated</span>
                    <span className="font-medium text-foreground">{collection.lastUpdated}</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            <SheetFooter className="border-t">
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={onEdit}>
                  <Pencil className="h-4 w-4" />
                  Edit
                </Button>
                <Button onClick={onSetActive}>
                  <CheckCircle2 className="h-4 w-4" />
                  Set Active
                </Button>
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
  isActive,
  onSetActive,
  onViewDetails,
  onEdit,
  onDelete,
}: {
  collection: CollectionRecord
  isActive: boolean
  onSetActive: () => void
  onViewDetails: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <Card className={cn("border-border/70 transition-colors hover:border-primary/30", isActive && "border-primary/50")}>
      <CardContent className="space-y-4 p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-muted/30 font-semibold text-foreground">
            {collectionInitials(collection.name)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center gap-2">
              <p className="truncate text-sm font-semibold text-foreground">{collection.name}</p>
              {isActive && (
                <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary">
                  Active
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {collection.sector} · {collection.region}
            </p>
          </div>
          <Badge variant="outline" className={riskStyles(collection.riskLevel)}>
            {collection.riskLevel}
          </Badge>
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
            <p className="mt-1 text-lg font-semibold text-foreground">{collection.entities}</p>
          </div>
          <div className="rounded-lg border bg-muted/20 p-3 text-center">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Alerts</p>
            <p className="mt-1 text-lg font-semibold text-rose-500">{collection.openAlerts}</p>
          </div>
          <div className="rounded-lg border bg-muted/20 p-3 text-center">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Risk</p>
            <p className={cn("mt-1 text-lg font-semibold", scoreText(collection.avgCompositeScore))}>
              {collection.avgCompositeScore}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isActive ? (
            <Button variant="outline" size="sm" onClick={onSetActive}>
              <CheckCircle2 className="h-4 w-4" />
              Set Active
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">Updated {collection.lastUpdated}</span>
          )}
          <Button variant="ghost" size="sm" onClick={onViewDetails}>
            View Details
          </Button>
          <div className="ml-auto flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" onClick={onEdit} aria-label={`Edit ${collection.name}`}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon-sm" className="text-destructive" onClick={onDelete} aria-label={`Delete ${collection.name}`}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function CubeVisionCollectionsPage() {
  const { selectedOrganizations } = useCubeVisionUI()
  const [collections, setCollections] = useState(initialCollections)
  const [activeCollectionId, setActiveCollectionId] = useState(initialCollections[0]?.id ?? "")
  const [search, setSearch] = useState("")
  const [sectorFilter, setSectorFilter] = useState<"All" | Sector>("All")
  const [sortKey, setSortKey] = useState<"risk" | "alerts" | "name">("risk")
  const [createOpen, setCreateOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<CollectionRecord | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<CollectionRecord | null>(null)
  const [detailTarget, setDetailTarget] = useState<CollectionRecord | null>(null)

  const filteredCollections = useMemo(() => {
    const next = collections.filter((collection) => {
      if (sectorFilter !== "All" && collection.sector !== sectorFilter) return false
      if (search.trim() && !collection.name.toLowerCase().includes(search.trim().toLowerCase())) return false
      return true
    })

    return next.sort((a, b) => {
      if (sortKey === "name") return a.name.localeCompare(b.name)
      if (sortKey === "alerts") return b.openAlerts - a.openAlerts
      return b.avgCompositeScore - a.avgCompositeScore
    })
  }, [collections, sectorFilter, search, sortKey])

  const totalEntities = useMemo(() => collections.reduce((sum, collection) => sum + collection.entities, 0), [collections])
  const totalAlerts = useMemo(() => collections.reduce((sum, collection) => sum + collection.openAlerts, 0), [collections])
  const highRiskCount = useMemo(() => collections.filter((collection) => collection.riskLevel === "HIGH").length, [collections])
  const activeCollection = useMemo(
    () => collections.find((collection) => collection.id === activeCollectionId) ?? null,
    [collections, activeCollectionId],
  )

  const selectedOrgLabel = useMemo(() => {
    if (selectedOrganizations.length === 0) return "All organizations"
    if (selectedOrganizations.length === 1) return "1 organization selected"
    return `${selectedOrganizations.length} organizations selected`
  }, [selectedOrganizations])

  const handleCreate = (collection: CollectionRecord) => {
    setCollections((current) => [collection, ...current])
    setActiveCollectionId(collection.id)
  }

  const handleEdit = (updatedCollection: CollectionRecord) => {
    setCollections((current) =>
      current.map((collection) => (collection.id === updatedCollection.id ? updatedCollection : collection)),
    )
    setEditTarget(null)
    setDetailTarget(updatedCollection)
  }

  const handleDelete = () => {
    if (!deleteTarget) return
    setCollections((current) => current.filter((collection) => collection.id !== deleteTarget.id))
    if (activeCollectionId === deleteTarget.id) {
      const nextActive = collections.find((collection) => collection.id !== deleteTarget.id)
      if (nextActive) setActiveCollectionId(nextActive.id)
    }
    setDeleteTarget(null)
    setDetailTarget(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <Layers className="h-3.5 w-3.5" />
              Collections
            </Badge>
            <Badge variant="outline">{selectedOrgLabel}</Badge>
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">Collections</h1>
            <p className="text-sm text-muted-foreground">
              Manage supervisory collections, track active scopes, and review grouped risk across monitored entities.
            </p>
          </div>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New Collection
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="border-border/70">
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Collections</p>
            <p className="mt-2 text-3xl font-bold text-primary">{collections.length}</p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Entities Monitored</p>
            <p className="mt-2 text-3xl font-bold text-foreground">{totalEntities}</p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Open Alerts</p>
            <p className="mt-2 text-3xl font-bold text-rose-500">{totalAlerts}</p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">High Risk</p>
            <p className="mt-2 text-3xl font-bold text-orange-500">{highRiskCount}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/70">
        <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-2">
            {sectorOptions.map((sector) => (
              <Button
                key={sector}
                variant={sectorFilter === sector ? "secondary" : "outline"}
                size="sm"
                onClick={() => setSectorFilter(sector)}
              >
                {sector}
              </Button>
            ))}
          </div>
          <div className="lg:ml-auto flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative min-w-[240px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" placeholder="Search collections..." />
            </div>
            <Select value={sortKey} onValueChange={(value) => setSortKey(value as "risk" | "alerts" | "name")}>
              <SelectTrigger className="w-full sm:w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="risk">Risk Score</SelectItem>
                <SelectItem value="alerts">Open Alerts</SelectItem>
                <SelectItem value="name">Name</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {activeCollection && (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 font-semibold text-primary">
              {collectionInitials(activeCollection.name)}
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">
                Active collection: <span className="text-primary">{activeCollection.name}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                Current CubeVISION dashboards and future workflows are scoped to this collection.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {filteredCollections.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <Building2 className="h-10 w-10 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium text-foreground">No collections found</p>
              <p className="text-xs text-muted-foreground">Try a different sector filter or search term.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2 2xl:grid-cols-3">
          {filteredCollections.map((collection) => (
            <CollectionCard
              key={collection.id}
              collection={collection}
              isActive={collection.id === activeCollectionId}
              onSetActive={() => setActiveCollectionId(collection.id)}
              onViewDetails={() => setDetailTarget(collection)}
              onEdit={() => setEditTarget(collection)}
              onDelete={() => setDeleteTarget(collection)}
            />
          ))}
        </div>
      )}

      <CollectionFormDialog open={createOpen} onOpenChange={setCreateOpen} mode="create" onSave={handleCreate} />
      <CollectionFormDialog
        open={!!editTarget}
        onOpenChange={(open) => !open && setEditTarget(null)}
        mode="edit"
        initialValue={editTarget}
        onSave={handleEdit}
      />
      <DeleteCollectionDialog target={deleteTarget} onConfirm={handleDelete} onOpenChange={(open) => !open && setDeleteTarget(null)} />
      <CollectionDetailsSheet
        collection={detailTarget}
        open={!!detailTarget}
        onOpenChange={(open) => !open && setDetailTarget(null)}
        onEdit={() => {
          setEditTarget(detailTarget)
          setDetailTarget(null)
        }}
        onSetActive={() => {
          if (detailTarget) {
            setActiveCollectionId(detailTarget.id)
            setDetailTarget(null)
          }
        }}
      />
    </div>
  )
}
