"use client"

import { useEffect, useMemo, useState } from "react"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAssets } from "@/hooks/use-assets"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { usePermissions } from "@/hooks/use-permissions"
import { transformAssets, type AssetRow } from "@/lib/asset-transform"
import { cn } from "@/lib/utils"
import { ComingSoonCard } from "@/components/coming-soon-card"
import {
  Building2,
  CheckCircle2,
  CircleDot,
  Clock3,
  Cpu,
  Download,
  Info,
  Layers,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react"

type VersionAvailability = "all" | "withVersion" | "withoutVersion"
type SortMode = "lastSeenDesc" | "lastSeenAsc" | "nameAsc" | "nameDesc"

type TechnologyViewModel = {
  id: string
  name: string
  status: string
  type: string
  vendor: string
  version: string
  productName: string
  productVersion: string
  cpe: string
  coverage: string
  organization: string
  tags: string[]
  lastSeen: string
  hasVersion: boolean
  lastSeenDate: Date | null
}

const DATE_FORMATTER = new Intl.DateTimeFormat("en-CA")

function cleanText(value: unknown): string {
  if (value == null) return ""
  const parsed = typeof value === "string" ? value.trim() : String(value).trim()
  if (!parsed || parsed === "-" || parsed.toLowerCase() === "undefined" || parsed.toLowerCase() === "null") return ""
  return parsed
}

function toDisplay(value: unknown): string {
  const parsed = cleanText(value)
  return parsed || "-"
}

function formatDate(value: string): string {
  const parsed = cleanText(value)
  if (!parsed) return "-"
  const d = new Date(parsed)
  if (Number.isNaN(d.getTime())) return parsed
  return DATE_FORMATTER.format(d)
}

function parseDate(value: string): Date | null {
  const parsed = cleanText(value)
  if (!parsed) return null
  const d = new Date(parsed)
  return Number.isNaN(d.getTime()) ? null : d
}

function getLoadedTimeLabel(value: Date): string {
  const diffMs = Date.now() - value.getTime()
  const diffMinutes = Math.max(0, Math.floor(diffMs / (1000 * 60)))
  if (diffMinutes < 1) return "Loaded just now"
  if (diffMinutes < 60) return `Loaded ${diffMinutes}m ago`
  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) return `Loaded ${diffHours}h ago`
  const diffDays = Math.floor(diffHours / 24)
  return `Loaded ${diffDays}d ago`
}

function splitTags(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((tag) => cleanText(tag))
      .filter(Boolean)
  }
  const text = cleanText(value)
  if (!text) return []
  return text
    .split(",")
    .map((tag) => cleanText(tag))
    .filter(Boolean)
}

function getMetadataValue(row: AssetRow, labels: string[]): string {
  const metadata = Array.isArray(row.detail?.metadata) ? row.detail.metadata : []
  for (const label of labels) {
    const found = metadata.find((item) => item.label === label)
    const parsed = cleanText(found?.value)
    if (parsed) return parsed
  }
  return ""
}

function getTypeValue(row: AssetRow): string {
  return (
    cleanText((row as any).category) ||
    cleanText((row as any).stack) ||
    getMetadataValue(row, ["Category", "Stack", "Type"])
  )
}

function getVersionValue(row: AssetRow): string {
  return (
    cleanText((row as any).version) ||
    cleanText((row as any).productVersion) ||
    getMetadataValue(row, ["Product Version", "Version"])
  )
}

function getProductNameValue(row: AssetRow): string {
  return (
    cleanText((row as any).productName) ||
    cleanText(row.name) ||
    getMetadataValue(row, ["Product Name", "Technology"])
  )
}

function getProductVersionValue(row: AssetRow): string {
  return (
    cleanText((row as any).productVersion) ||
    cleanText((row as any).version) ||
    getMetadataValue(row, ["Product Version", "Version"])
  )
}

function getVendorValue(row: AssetRow): string {
  return cleanText((row as any).vendor) || getMetadataValue(row, ["Vendor"])
}

function getCoverageValue(row: AssetRow): string {
  return cleanText((row as any).coverage) || getMetadataValue(row, ["Coverage"])
}

function getCpeValue(row: AssetRow): string {
  return cleanText((row as any).cpe) || getMetadataValue(row, ["CPE"])
}

function toTechnologyViewModel(row: AssetRow): TechnologyViewModel {
  const tags = splitTags((row as any).tags ?? row.detail?.tags)
  const name = cleanText(row.name) || cleanText((row as any).productName) || "Unknown technology"
  const status = cleanText(row.status) || "Active"
  const type = getTypeValue(row)
  const version = getVersionValue(row)
  const lastSeen = cleanText(row.lastSeen) || cleanText((row as any).updatedDate) || ""
  const organization = cleanText(row.organization)

  return {
    id: row.id,
    name,
    status,
    type,
    vendor: getVendorValue(row),
    version,
    productName: getProductNameValue(row),
    productVersion: getProductVersionValue(row),
    cpe: getCpeValue(row),
    coverage: getCoverageValue(row),
    organization,
    tags,
    lastSeen,
    hasVersion: Boolean(version),
    lastSeenDate: parseDate(lastSeen),
  }
}

function isNewTag(tag: string): boolean {
  return tag.toLowerCase() === "new"
}

export default function TechnologiesPage() {
  const { selectedOrganizations } = useCubeSightUI()
  const { organizations, selectedOrganization } = useOrganizations()
  const { isInternal } = usePermissions()
  const [searchQuery, setSearchQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState("all")
  const [tagFilter, setTagFilter] = useState("all")
  const [versionFilter, setVersionFilter] = useState<VersionAvailability>("all")
  const [recentOnlyFilter, setRecentOnlyFilter] = useState(false)
  const [typedOnlyFilter, setTypedOnlyFilter] = useState(false)
  const [organizationOnlyFilter, setOrganizationOnlyFilter] = useState(false)
  const [sortMode, setSortMode] = useState<SortMode>("lastSeenDesc")
  const [selectedTechnology, setSelectedTechnology] = useState<TechnologyViewModel | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isInventorySearchOpen, setIsInventorySearchOpen] = useState(false)
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date>(new Date())

  const scopedOrgIds = selectedOrganizations.length > 0 ? selectedOrganizations : undefined
  const { data, loading, error, refetch } = useAssets({
    assetType: "technologies",
    orgIds: scopedOrgIds,
    enabled: isInternal,
  })

  useEffect(() => {
    document.documentElement.classList.add("asset-stable-scroll")
    return () => {
      document.documentElement.classList.remove("asset-stable-scroll")
    }
  }, [])

  useEffect(() => {
    if (!selectedTechnology) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedTechnology(null)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [selectedTechnology])

  useEffect(() => {
    if (!loading) {
      setLastUpdatedAt(new Date())
    }
  }, [loading, data])

  const transformedRows = useMemo(() => {
    const fallbackOrgName = selectedOrganization?.name || organizations[0]?.name || "Unknown Organization"
    return transformAssets((data ?? []) as any[], "technologies", fallbackOrgName)
  }, [data, organizations, selectedOrganization?.name])

  const technologies = useMemo(() => transformedRows.map(toTechnologyViewModel), [transformedRows])

  const filterOptions = useMemo(() => {
    const typeSet = new Set<string>()
    const tagSet = new Set<string>()
    technologies.forEach((tech) => {
      if (tech.type) typeSet.add(tech.type)
      tech.tags.forEach((tag) => tagSet.add(tag))
    })
    return {
      types: Array.from(typeSet).sort((a, b) => a.localeCompare(b)),
      tags: Array.from(tagSet).sort((a, b) => a.localeCompare(b)),
    }
  }, [technologies])

  const filteredTechnologies = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const now = Date.now()
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000
    return technologies.filter((tech) => {
      if (typeFilter !== "all" && tech.type !== typeFilter) return false
      if (tagFilter !== "all" && !tech.tags.some((tag) => tag === tagFilter)) return false
      if (versionFilter === "withVersion" && !tech.hasVersion) return false
      if (versionFilter === "withoutVersion" && tech.hasVersion) return false
      if (recentOnlyFilter && (!tech.lastSeenDate || now - tech.lastSeenDate.getTime() > thirtyDaysMs)) return false
      if (typedOnlyFilter && !tech.type) return false
      if (organizationOnlyFilter && !tech.organization) return false

      if (!query) return true
      const searchTargets = [
        tech.name,
        tech.type,
        tech.organization,
        tech.vendor,
        tech.version,
        tech.coverage,
        ...tech.tags,
      ]
      return searchTargets.some((target) => target.toLowerCase().includes(query))
    })
  }, [technologies, searchQuery, typeFilter, tagFilter, versionFilter, recentOnlyFilter, typedOnlyFilter, organizationOnlyFilter])

  const sortedTechnologies = useMemo(() => {
    const rows = [...filteredTechnologies]
    rows.sort((a, b) => {
      if (sortMode === "nameAsc") return a.name.localeCompare(b.name)
      if (sortMode === "nameDesc") return b.name.localeCompare(a.name)
      if (sortMode === "lastSeenAsc") {
        const aDate = a.lastSeenDate?.getTime() ?? Number.POSITIVE_INFINITY
        const bDate = b.lastSeenDate?.getTime() ?? Number.POSITIVE_INFINITY
        return aDate - bDate
      }
      const aDate = a.lastSeenDate?.getTime() ?? 0
      const bDate = b.lastSeenDate?.getTime() ?? 0
      return bDate - aDate
    })
    return rows
  }, [filteredTechnologies, sortMode])

  const summary = useMemo(() => {
    const now = Date.now()
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000
    const typeSet = new Set<string>()
    const orgSet = new Set<string>()
    let withVersion = 0
    let recentlySeen = 0

    technologies.forEach((tech) => {
      if (tech.type) typeSet.add(tech.type)
      if (tech.organization) orgSet.add(tech.organization)
      if (tech.hasVersion) withVersion += 1
      if (tech.lastSeenDate && now - tech.lastSeenDate.getTime() <= thirtyDaysMs) {
        recentlySeen += 1
      }
    })

    return {
      total: technologies.length,
      types: typeSet.size,
      withVersion,
      recentlySeen,
      organizationsCovered: orgSet.size,
    }
  }, [technologies])

  const overview = useMemo(() => {
    const typeCounts = new Map<string, number>()
    const tagCounts = new Map<string, number>()
    const orgCounts = new Map<string, number>()

    technologies.forEach((tech) => {
      if (tech.type) typeCounts.set(tech.type, (typeCounts.get(tech.type) ?? 0) + 1)
      if (tech.organization) orgCounts.set(tech.organization, (orgCounts.get(tech.organization) ?? 0) + 1)
      tech.tags.forEach((tag) => tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1))
    })

    const toSortedEntries = (map: Map<string, number>, limit = 8) =>
      Array.from(map.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, limit)

    return {
      types: toSortedEntries(typeCounts, 10),
      tags: toSortedEntries(tagCounts, 14),
      organizations: toSortedEntries(orgCounts, 8),
    }
  }, [technologies])

  const hasActiveFilters =
    typeFilter !== "all" ||
    tagFilter !== "all" ||
    versionFilter !== "all" ||
    recentOnlyFilter ||
    typedOnlyFilter ||
    organizationOnlyFilter ||
    searchQuery.trim() !== ""

  const clearFilters = () => {
    setSearchQuery("")
    setIsInventorySearchOpen(false)
    setTypeFilter("all")
    setTagFilter("all")
    setVersionFilter("all")
    setRecentOnlyFilter(false)
    setTypedOnlyFilter(false)
    setOrganizationOnlyFilter(false)
  }

  const showAllTechnologies = () => {
    clearFilters()
  }

  const filterToVersionedTechnologies = () => {
    clearFilters()
    setVersionFilter("withVersion")
  }

  const filterToTypedTechnologies = () => {
    clearFilters()
    setTypedOnlyFilter(true)
  }

  const filterToRecentlySeenTechnologies = () => {
    clearFilters()
    setRecentOnlyFilter(true)
  }

  const filterToOrganizationTechnologies = () => {
    clearFilters()
    setOrganizationOnlyFilter(true)
  }

  const handleRefresh = async () => {
    setIsRefreshing(true)
    try {
      await Promise.all([
        refetch(),
        new Promise((resolve) => setTimeout(resolve, 700)),
      ])
      setLastUpdatedAt(new Date())
    } finally {
      setIsRefreshing(false)
    }
  }

  const handleExport = () => {
    const header = ["Technology", "Type", "Version", "Coverage", "Organization", "Tags", "Last Seen"]
    const bodyRows = sortedTechnologies.map((tech) => [
      tech.name,
      tech.type || "-",
      tech.version || "-",
      tech.coverage || "-",
      tech.organization || "-",
      tech.tags.join(", ") || "-",
      tech.lastSeen ? formatDate(tech.lastSeen) : "-",
    ])
    const csvLines = [header, ...bodyRows].map((line) =>
      line
        .map((value) => {
          const escaped = value.replace(/"/g, '""')
          return `"${escaped}"`
        })
        .join(","),
    )
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `technology-watch-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const statusLabel = loading || isRefreshing ? "Refreshing snapshot..." : getLoadedTimeLabel(lastUpdatedAt)
  const isDataLoading = loading || isRefreshing
  const versionCoveragePercent = summary.total > 0 ? Math.round((summary.withVersion / summary.total) * 100) : 0
  const topType = overview.types[0]
  const topTag = overview.tags[0]

  if (!isInternal) {
    return (
      <div className="flex min-h-screen w-full min-w-0 bg-background text-foreground">
        <NavSidebar />
        <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
          <TopHeader />
          <main className="flex min-h-[calc(100vh-4rem)] flex-col p-4 pl-10 sm:p-6 sm:pl-5">
            <ComingSoonCard
              title="Technologies"
              icon={Cpu}
              description="Technology Watch is currently available for internal users only."
            />
          </main>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen w-full min-w-0 bg-background text-foreground">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex flex-col min-w-0 w-full overflow-x-hidden px-3 py-3 pl-10 pr-3 sm:px-4 sm:pl-5 sm:pr-4 sm:py-4 md:px-4 md:py-5 lg:px-4 lg:py-5 xl:px-5 xl:py-5 2xl:px-8 2xl:py-8">
          <div className="w-full max-w-full min-w-0 mx-auto space-y-4 2xl:space-y-5 lg:max-w-[1400px] xl:max-w-[1500px] 2xl:max-w-[1800px]">
            <section className="relative overflow-hidden rounded-2xl border border-border/70 bg-gradient-to-br from-primary/[0.08] via-card to-violet-500/[0.07] px-4 py-5 shadow-sm sm:px-5 xl:px-5 xl:py-5 2xl:px-7 2xl:py-7">
              <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-violet-500/10 blur-3xl" />
              <div className="relative grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-stretch 2xl:gap-6 2xl:grid-cols-[minmax(0,1fr)_420px]">
                <div className="flex min-w-0 flex-col justify-between gap-4 2xl:gap-6">
                  <div className="space-y-3 2xl:space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary shadow-sm ring-1 ring-primary/20 2xl:h-12 2xl:w-12 2xl:rounded-2xl">
                        <Cpu className="h-5 w-5 2xl:h-6 2xl:w-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h1 className="text-balance text-2xl font-bold tracking-tight text-foreground 2xl:text-3xl">
                            Technology Watch
                          </h1>
                          <Badge variant="secondary" className="font-medium">
                            Asset Intelligence
                          </Badge>
                        </div>
                        <p className="mt-1 max-w-3xl text-pretty text-sm text-muted-foreground 2xl:text-base">
                          Monitor detected technologies across your external attack surface using the latest available asset intelligence.
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-3 2xl:gap-3">
                      <HeroInsight
                        label="Version coverage"
                        value={`${versionCoveragePercent}%`}
                        hint={`${summary.withVersion.toLocaleString()} versioned`}
                        loading={isDataLoading}
                        onClick={filterToVersionedTechnologies}
                        active={versionFilter === "withVersion"}
                      />
                      <HeroInsight
                        label="Top type"
                        value={topType?.[0] ?? "No data"}
                        hint={topType ? `${topType[1].toLocaleString()} technologies` : "Waiting for scan"}
                        loading={isDataLoading}
                        onClick={topType ? () => {
                          clearFilters()
                          setTypeFilter(topType[0])
                        } : undefined}
                        active={topType != null && typeFilter === topType[0]}
                      />
                      <HeroInsight
                        label="Top tag"
                        value={topTag?.[0] ?? "No tags"}
                        hint={topTag ? `${topTag[1].toLocaleString()} matches` : "No tag signal"}
                        loading={isDataLoading}
                        onClick={topTag ? () => {
                          clearFilters()
                          setTagFilter(topTag[0])
                        } : undefined}
                        active={topTag != null && tagFilter === topTag[0]}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                    <div className="relative min-w-0 flex-1">
                      <Search className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-primary/80" />
                      <Input
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                        placeholder="Search technology, type, organization, vendor, version, or tag..."
                        className="h-10 border-border/70 bg-background/80 pl-11 shadow-sm backdrop-blur-sm 2xl:h-11"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="gap-2 bg-background/80 shadow-sm backdrop-blur-sm"
                        onClick={handleExport}
                        disabled={isDataLoading || sortedTechnologies.length === 0}
                      >
                        <Download className="h-4 w-4" />
                        Export
                      </Button>
                      <Button
                        type="button"
                        className="gap-2 shadow-sm"
                        onClick={handleRefresh}
                        disabled={loading || isRefreshing}
                      >
                        <RefreshCw className={cn("h-4 w-4", (loading || isRefreshing) && "animate-spin")} />
                        Refresh
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="relative flex flex-col justify-between gap-3 rounded-2xl border border-border/60 bg-background/45 p-4 shadow-sm backdrop-blur-sm 2xl:gap-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">Current snapshot</p>
                      {isDataLoading ? (
                        <PurpleLoader className="mt-2" />
                      ) : (
                        <p className="mt-1 text-2xl font-bold tabular-nums text-foreground 2xl:text-3xl">
                          {sortedTechnologies.length.toLocaleString()}
                        </p>
                      )}
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
                      <CircleDot className="h-3.5 w-3.5 fill-emerald-300" />
                      Live
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {isDataLoading
                      ? "Loading technologies from the API..."
                      : `Showing filtered technologies from ${summary.total.toLocaleString()} total records. ${statusLabel}.`}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <SnapshotTile label="Types" value={summary.types} loading={isDataLoading} />
                    <SnapshotTile label="Organizations" value={summary.organizationsCovered} loading={isDataLoading} />
                  </div>
                </div>
              </div>
            </section>

            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <SummaryCard
                label="Total Technologies"
                value={summary.total}
                icon={Layers}
                hint="API records"
                tone="emerald"
                loading={isDataLoading}
                onClick={showAllTechnologies}
                active={!hasActiveFilters}
              />
              <SummaryCard
                label="Technology Types"
                value={summary.types}
                icon={Cpu}
                hint="Unique API categories"
                tone="violet"
                loading={isDataLoading}
                onClick={filterToTypedTechnologies}
                active={typedOnlyFilter}
              />
              <SummaryCard
                label="Versioned Technologies"
                value={summary.withVersion}
                icon={CheckCircle2}
                hint={`${versionCoveragePercent}% coverage`}
                tone="sky"
                loading={isDataLoading}
                onClick={filterToVersionedTechnologies}
                active={versionFilter === "withVersion"}
              />
              <SummaryCard
                label="Recently Seen"
                value={summary.recentlySeen}
                icon={Clock3}
                hint="API last_seen in 30d"
                tone="lime"
                loading={isDataLoading}
                onClick={filterToRecentlySeenTechnologies}
                active={recentOnlyFilter}
              />
              <SummaryCard
                label="Organizations Covered"
                value={summary.organizationsCovered}
                icon={Building2}
                hint="Unique API orgs"
                tone="pink"
                loading={isDataLoading}
                onClick={filterToOrganizationTechnologies}
                active={organizationOnlyFilter}
              />
            </section>

            <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              <Card className="overflow-hidden border-border/70 bg-card/70 shadow-sm xl:col-span-7">
                <CardContent className="space-y-5 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <CardTitle className="text-base">Filter Intelligence</CardTitle>
                      <CardDescription className="mt-1 text-xs">
                        Fast pivots for technology type, tag signal, and coverage.
                      </CardDescription>
                    </div>
                    {hasActiveFilters && (
                      <Button type="button" variant="ghost" size="sm" className="h-8 text-xs text-primary" onClick={clearFilters}>
                        Reset all
                      </Button>
                    )}
                  </div>

                  <FilterChipGroup
                    title="Technology Type"
                    entries={overview.types}
                    selectedValue={typeFilter}
                    allCount={technologies.length}
                    emptyLabel="No type data"
                    onSelect={(value) => setTypeFilter((prev) => (prev === value ? "all" : value))}
                    loading={isDataLoading}
                  />

                  <FilterChipGroup
                    title="Tags"
                    entries={overview.tags}
                    selectedValue={tagFilter}
                    emptyLabel="No tags available"
                    onSelect={(value) => setTagFilter((prev) => (prev === value ? "all" : value))}
                    compact
                    loading={isDataLoading}
                  />

                </CardContent>
              </Card>

              <Card className="overflow-hidden border-border/70 bg-card/70 shadow-sm xl:col-span-5">
                <CardContent className="p-4 sm:p-5">
                  <OrganizationCoverage entries={overview.organizations} total={Math.max(summary.total, 1)} loading={isDataLoading} />
                </CardContent>
              </Card>
            </section>

            <Card className="overflow-hidden border-border/70 bg-card/70 shadow-sm">
              <CardHeader className="border-b border-border/70 bg-muted/10 px-4 py-3 2xl:py-4">
                <div className="grid gap-3 xl:grid-cols-[minmax(220px,280px)_minmax(0,1fr)] xl:items-start 2xl:grid-cols-[minmax(260px,360px)_minmax(0,1fr)]">
                  <div className="flex items-start gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary 2xl:h-10 2xl:w-10">
                      <Layers className="h-4 w-4 2xl:h-5 2xl:w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-lg 2xl:text-xl">Technology Inventory</CardTitle>
                      <CardDescription className="text-sm 2xl:text-base">
                        {isDataLoading
                          ? "Loading technologies from the API..."
                          : `Showing ${sortedTechnologies.length.toLocaleString()} of ${technologies.length.toLocaleString()} technologies`}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="grid grid-cols-[auto_minmax(118px,1fr)_minmax(118px,1fr)_minmax(118px,1fr)_minmax(150px,1fr)_auto] items-center gap-2 xl:justify-self-end 2xl:grid-cols-[auto_180px_180px_180px_190px_auto]">
                    {isInventorySearchOpen || searchQuery.trim() !== "" ? (
                      <div className="relative col-span-2 min-w-[220px] 2xl:col-span-1 2xl:min-w-0">
                        <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-primary/70" />
                        <Input
                          value={searchQuery}
                          onChange={(event) => setSearchQuery(event.target.value)}
                          placeholder="Search inventory..."
                          autoFocus
                          className="h-8 w-full border-border/70 bg-background/70 pl-9 pr-9 text-[13px] 2xl:h-9 2xl:text-sm"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2 text-muted-foreground hover:bg-transparent hover:text-foreground"
                          onClick={() => {
                            setSearchQuery("")
                            setIsInventorySearchOpen(false)
                          }}
                          aria-label="Close inventory search"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 bg-background/70 2xl:h-9 2xl:w-9"
                        onClick={() => setIsInventorySearchOpen(true)}
                        aria-label="Open inventory search"
                        title="Search inventory"
                      >
                        <Search className="h-4 w-4 text-primary/80" />
                      </Button>
                    )}
                    <Select value={typeFilter} onValueChange={setTypeFilter}>
                      <SelectTrigger className="h-8 w-full bg-background/70 text-[13px] 2xl:h-9 2xl:text-sm">
                        <SelectValue placeholder="Filter by type" />
                      </SelectTrigger>
                      <SelectContent side="bottom" align="start" sideOffset={4} avoidCollisions={false}>
                        <SelectItem value="all">All types</SelectItem>
                        {filterOptions.types.map((type) => (
                          <SelectItem key={type} value={type}>
                            {type}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={tagFilter} onValueChange={setTagFilter}>
                      <SelectTrigger className="h-8 w-full bg-background/70 text-[13px] 2xl:h-9 2xl:text-sm">
                        <SelectValue placeholder="Filter by tag" />
                      </SelectTrigger>
                      <SelectContent side="bottom" align="start" sideOffset={4} avoidCollisions={false}>
                        <SelectItem value="all">All tags</SelectItem>
                        {filterOptions.tags.map((tag) => (
                          <SelectItem key={tag} value={tag}>
                            {tag}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={versionFilter} onValueChange={(value) => setVersionFilter(value as VersionAvailability)}>
                      <SelectTrigger className="h-8 w-full bg-background/70 text-[13px] 2xl:h-9 2xl:text-sm">
                        <SelectValue placeholder="Version availability" />
                      </SelectTrigger>
                      <SelectContent side="bottom" align="start" sideOffset={4} avoidCollisions={false}>
                        <SelectItem value="all">All versions</SelectItem>
                        <SelectItem value="withVersion">With version</SelectItem>
                        <SelectItem value="withoutVersion">Without version</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={sortMode} onValueChange={(value) => setSortMode(value as SortMode)}>
                      <SelectTrigger className="h-8 w-full bg-background/70 text-[13px] 2xl:h-9 2xl:text-sm">
                        <SelectValue placeholder="Sort by" />
                      </SelectTrigger>
                      <SelectContent side="bottom" align="start" sideOffset={4} avoidCollisions={false}>
                        <SelectItem value="lastSeenDesc">Last seen (Newest)</SelectItem>
                        <SelectItem value="lastSeenAsc">Last seen (Oldest)</SelectItem>
                        <SelectItem value="nameAsc">Technology (A-Z)</SelectItem>
                        <SelectItem value="nameDesc">Technology (Z-A)</SelectItem>
                      </SelectContent>
                    </Select>
                    {hasActiveFilters && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-xs font-medium text-primary hover:bg-transparent hover:text-primary/80 2xl:h-9"
                        onClick={clearFilters}
                      >
                        Reset all
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-3">
                {error && !loading && (
                  <div className="mb-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    <span className="font-medium">Unable to load technologies.</span> {error}
                  </div>
                )}
                <div className="max-h-[640px] overflow-auto rounded-xl border border-border/60 bg-background/30">
                  <Table>
                    <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur">
                      <TableRow>
                        <TableHead className="min-w-[220px]">Technology</TableHead>
                        <TableHead className="min-w-[150px]">Type</TableHead>
                        <TableHead className="min-w-[120px]">Version</TableHead>
                        <TableHead className="min-w-[120px]">Coverage</TableHead>
                        <TableHead className="min-w-[170px]">Organization</TableHead>
                        <TableHead className="min-w-[220px]">Tags</TableHead>
                        <TableHead className="min-w-[130px]">Last Seen</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading &&
                        Array.from({ length: 8 }).map((_, index) => (
                          <TableRow key={`technology-skeleton-${index}`}>
                            {Array.from({ length: 7 }).map((__, cellIndex) => (
                              <TableCell key={`technology-skeleton-cell-${index}-${cellIndex}`}>
                                <Skeleton className="h-5 w-full" />
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      {!loading && sortedTechnologies.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={7} className="py-16 text-center">
                            <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-sm text-muted-foreground">
                              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border/70 bg-muted/30">
                                <Search className="h-5 w-5" />
                              </div>
                              <div>
                                <p className="font-medium text-foreground">No technologies match this view</p>
                                <p className="mt-1">Try a broader search term or clear the active filters.</p>
                              </div>
                              {hasActiveFilters && (
                                <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
                                  Clear filters
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                      {!loading &&
                        sortedTechnologies.map((tech) => (
                          <TableRow
                            key={tech.id}
                            className="cursor-pointer transition-colors hover:bg-muted/35"
                            onClick={() => setSelectedTechnology(tech)}
                          >
                            <TableCell>
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/25 text-primary">
                                  <Cpu className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                  <span className="block truncate font-medium text-foreground">{toDisplay(tech.name)}</span>
                                  <span className="text-xs text-muted-foreground">{toDisplay(tech.vendor)}</span>
                                </div>
                                <Badge variant="outline" className="border-border/70 bg-muted/20 text-[10px] uppercase tracking-wide">
                                  {toDisplay(tech.status)}
                                </Badge>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="border-primary/20 bg-primary/5 text-xs">
                                {toDisplay(tech.type)}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {tech.version ? (
                                <Badge variant="outline" className="border-emerald-500/35 bg-emerald-500/10 text-emerald-300 font-mono">
                                  {tech.version}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground">-</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <span className="text-sm text-foreground/90">{toDisplay(tech.coverage)}</span>
                            </TableCell>
                            <TableCell>
                              <span className="line-clamp-2 text-sm text-foreground/90">{toDisplay(tech.organization)}</span>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1.5">
                                {tech.tags.length > 0 ? (
                                  tech.tags.slice(0, 3).map((tag) => (
                                    <Badge
                                      key={`${tech.id}-${tag}`}
                                      variant="outline"
                                      className={cn(
                                        "max-w-[120px] truncate",
                                        isNewTag(tag)
                                          ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                                          : "border-border/70 bg-muted/20",
                                      )}
                                    >
                                      {tag}
                                    </Badge>
                                  ))
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                                {tech.tags.length > 3 && (
                                  <Badge variant="outline" className="border-border/70 bg-muted/20">
                                    +{tech.tags.length - 3}
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <span className="font-mono text-xs text-muted-foreground">
                                {tech.lastSeen ? formatDate(tech.lastSeen) : "-"}
                              </span>
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>

      {selectedTechnology && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close technology profile"
            className="absolute inset-0 bg-black/50"
            onClick={() => setSelectedTechnology(null)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="technology-profile-title"
            className="absolute inset-y-0 right-0 flex w-full flex-col border-l border-border bg-background shadow-2xl sm:max-w-[560px]"
          >
            <div className="h-full overflow-y-auto bg-background">
              <div className="relative overflow-hidden border-b border-border/70 bg-gradient-to-br from-primary/[0.08] via-card to-violet-500/[0.06] p-4 pb-5 md:gap-1.5">
                <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-3 top-3 z-10 h-8 w-8"
                  onClick={() => setSelectedTechnology(null)}
                  aria-label="Close technology profile"
                >
                  <X className="h-4 w-4" />
                </Button>
                <div className="relative flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/20">
                    <Cpu className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1 pr-9">
                    <h2 id="technology-profile-title" className="text-xl font-semibold leading-tight text-foreground">
                      {toDisplay(selectedTechnology.name)}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Technology profile and metadata snapshot
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="border-border/70 bg-background/50">
                        {toDisplay(selectedTechnology.status)}
                      </Badge>
                      <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary">
                        {toDisplay(selectedTechnology.type)}
                      </Badge>
                      {selectedTechnology.version && (
                        <Badge variant="outline" className="border-emerald-500/35 bg-emerald-500/10 font-mono text-emerald-300">
                          v{selectedTechnology.version}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4 p-4">
                <div className="grid grid-cols-2 gap-3">
                  <SnapshotTile label="Coverage" value={toDisplay(selectedTechnology.coverage)} />
                  <SnapshotTile label="Last seen" value={selectedTechnology.lastSeen ? formatDate(selectedTechnology.lastSeen) : "-"} />
                </div>

                <Card className="border-border/70 bg-card/70 shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Vendor & Version</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <DetailRow label="Vendor" value={toDisplay(selectedTechnology.vendor)} />
                    <DetailRow
                      label="Version"
                      value={selectedTechnology.version ? selectedTechnology.version : "-"}
                      valueClassName={selectedTechnology.version ? "font-mono text-emerald-300" : "text-muted-foreground"}
                    />
                  </CardContent>
                </Card>

                <Card className="border-border/70 bg-card/70 shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Technology Information</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <DetailRow label="Product Name" value={toDisplay(selectedTechnology.productName)} />
                    <DetailRow label="Product Version" value={toDisplay(selectedTechnology.productVersion)} valueClassName="font-mono" />
                    <DetailRow label="CPE" value={toDisplay(selectedTechnology.cpe)} valueClassName="font-mono text-xs break-all" />
                    <DetailRow label="Coverage" value={toDisplay(selectedTechnology.coverage)} />
                    <DetailRow label="Type" value={toDisplay(selectedTechnology.type)} />
                  </CardContent>
                </Card>

                <Card className="border-border/70 bg-card/70 shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Tags</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {selectedTechnology.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedTechnology.tags.map((tag) => (
                          <Badge
                            key={`drawer-tag-${selectedTechnology.id}-${tag}`}
                            variant="outline"
                            className={cn(
                              isNewTag(tag)
                                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                                : "border-border/70 bg-muted/20",
                            )}
                          >
                            {isNewTag(tag) && <Sparkles className="mr-1 h-3 w-3" />}
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">-</p>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-border/70 bg-card/70 shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Metadata</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <DetailRow label="Organization" value={toDisplay(selectedTechnology.organization)} />
                    <DetailRow label="Last Seen" value={selectedTechnology.lastSeen ? formatDate(selectedTechnology.lastSeen) : "-"} />
                  </CardContent>
                </Card>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}

const summaryToneClasses = {
  emerald: {
    icon: "border-emerald-400/20 bg-emerald-500/15 text-emerald-300 shadow-emerald-500/10",
    badge: "border-emerald-400/20 bg-emerald-500/10 text-emerald-300",
  },
  violet: {
    icon: "border-violet-400/20 bg-violet-500/15 text-violet-300 shadow-violet-500/10",
    badge: "border-violet-400/20 bg-violet-500/10 text-violet-300",
  },
  sky: {
    icon: "border-sky-400/20 bg-sky-500/15 text-sky-300 shadow-sky-500/10",
    badge: "border-sky-400/20 bg-sky-500/10 text-sky-300",
  },
  lime: {
    icon: "border-lime-400/20 bg-lime-500/15 text-lime-300 shadow-lime-500/10",
    badge: "border-lime-400/20 bg-lime-500/10 text-lime-300",
  },
  pink: {
    icon: "border-fuchsia-400/20 bg-fuchsia-500/15 text-fuchsia-300 shadow-fuchsia-500/10",
    badge: "border-fuchsia-400/20 bg-fuchsia-500/10 text-fuchsia-300",
  },
}

function PurpleLoader({ className }: { className?: string }) {
  return <div className={cn("h-6 w-6 rounded-full border-2 border-primary/50 border-t-primary animate-spin", className)} />
}

function HeroInsight({
  label,
  value,
  hint,
  loading,
  onClick,
  active,
}: {
  label: string
  value: string
  hint: string
  loading?: boolean
  onClick?: () => void
  active?: boolean
}) {
  const content = (
    <>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      {loading ? (
        <div className="mt-2 flex h-9 items-center">
          <PurpleLoader />
        </div>
      ) : (
        <>
          <p className="mt-1 truncate text-base font-semibold text-foreground 2xl:text-lg">{value}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p>
        </>
      )}
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className={cn(
          "w-full rounded-xl border border-border/60 bg-background/45 p-2.5 text-left shadow-sm backdrop-blur-sm transition hover:border-primary/35 hover:bg-primary/5 disabled:pointer-events-none disabled:opacity-80 2xl:p-3",
          active && "border-primary/45 bg-primary/10",
        )}
      >
        {content}
      </button>
    )
  }

  return (
    <div className="rounded-xl border border-border/60 bg-background/45 p-2.5 shadow-sm backdrop-blur-sm 2xl:p-3">
      {content}
    </div>
  )
}

function SnapshotTile({ label, value, loading }: { label: string; value: string | number; loading?: boolean }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/60 px-3 py-2">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      {loading ? (
        <PurpleLoader className="mt-2 h-4 w-4 border-[1.5px]" />
      ) : (
        <p className="mt-1 truncate text-sm font-semibold tabular-nums text-foreground">
          {typeof value === "number" ? value.toLocaleString() : value}
        </p>
      )}
    </div>
  )
}

function SummaryCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  loading,
  onClick,
  active,
}: {
  label: string
  value: number
  hint: string
  icon: React.ComponentType<{ className?: string }>
  tone: keyof typeof summaryToneClasses
  loading?: boolean
  onClick?: () => void
  active?: boolean
}) {
  const toneClass = summaryToneClasses[tone]
  const content = (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
      <CardContent className="relative px-3 py-4 2xl:p-5">
        <div className="flex items-start gap-2.5 2xl:gap-3">
          <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border shadow-lg 2xl:h-11 2xl:w-11", toneClass.icon)}>
            <Icon className="h-4 w-4 2xl:h-5 2xl:w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
              <Info className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" />
            </div>
            {loading ? (
              <div className="mt-3 flex h-10 items-center">
                <PurpleLoader />
              </div>
            ) : (
              <>
                <div className="mt-2 flex items-end justify-between gap-2 2xl:gap-3">
                  <p className="text-2xl font-bold leading-none tracking-tight text-foreground tabular-nums 2xl:text-3xl">
                    {value.toLocaleString()}
                  </p>
                  <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-medium", toneClass.badge)}>
                    API
                  </span>
                </div>
                <p className="mt-2 text-[10px] text-muted-foreground 2xl:mt-3 2xl:text-[11px]">{hint}</p>
              </>
            )}
          </div>
        </div>
      </CardContent>
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className={cn(
          "group relative w-full overflow-hidden rounded-xl border border-border/70 bg-card/70 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-lg disabled:pointer-events-none disabled:opacity-80",
          active && "border-primary/45 bg-primary/10",
        )}
      >
        {content}
      </button>
    )
  }

  return (
    <Card className="group relative overflow-hidden border-border/70 bg-card/70 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-lg">
      {content}
    </Card>
  )
}

function FilterChipGroup({
  title,
  entries,
  selectedValue,
  emptyLabel,
  onSelect,
  allCount,
  compact,
  loading,
}: {
  title: string
  entries: Array<[string, number]>
  selectedValue: string
  emptyLabel: string
  onSelect: (value: string) => void
  allCount?: number
  compact?: boolean
  loading?: boolean
}) {
  const [isExpanded, setIsExpanded] = useState(false)
  const collapsedLimit = compact ? 7 : 5
  const visibleEntries = isExpanded ? entries : entries.slice(0, collapsedLimit)
  const hiddenCount = Math.max(0, entries.length - visibleEntries.length)
  const canToggle = entries.length > collapsedLimit

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      {loading ? (
        <div className="flex min-h-12 items-center rounded-lg border border-border/60 bg-muted/20 px-3">
          <PurpleLoader />
        </div>
      ) : entries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border/70 bg-muted/20 p-3 text-sm text-muted-foreground">{emptyLabel}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {typeof allCount === "number" && (
            <button
              type="button"
              onClick={() => onSelect("all")}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition",
                selectedValue === "all"
                  ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                  : "border-border/60 bg-muted/20 text-muted-foreground hover:border-emerald-400/30 hover:text-foreground",
              )}
            >
              All
              <span className="text-[10px] tabular-nums opacity-75">{allCount.toLocaleString()}</span>
            </button>
          )}
          {visibleEntries.map(([label, count]) => {
            const isActive = label === selectedValue
            return (
              <button
                key={`${title}-${label}`}
                type="button"
                onClick={() => onSelect(label)}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-xs font-medium transition",
                  isActive
                    ? "border-primary/45 bg-primary/15 text-primary"
                    : "border-border/60 bg-muted/20 text-muted-foreground hover:border-primary/30 hover:text-foreground",
                )}
              >
                <span className="max-w-[140px] truncate">{label}</span>
                <span className="text-[10px] tabular-nums opacity-75">{count.toLocaleString()}</span>
              </button>
            )
          })}
          {canToggle && (
            <button
              type="button"
              onClick={() => setIsExpanded((current) => !current)}
              aria-expanded={isExpanded}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-border/60 bg-muted/20 px-3 text-xs font-medium text-muted-foreground transition hover:border-primary/30 hover:text-foreground"
            >
              {isExpanded ? "Less" : compact ? `+${hiddenCount}` : `More ${hiddenCount}`}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function OrganizationCoverage({
  entries,
  total,
  loading,
}: {
  entries: Array<[string, number]>
  total: number
  loading?: boolean
}) {
  const visibleEntries = entries.slice(0, 7)
  const maxCount = Math.max(...visibleEntries.map((entry) => entry[1]), 1)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <CardTitle className="text-base">Organization Coverage</CardTitle>
          <Info className="h-3.5 w-3.5 text-muted-foreground/70" />
        </div>
        <button type="button" className="text-xs font-medium text-primary hover:underline">
          View all
        </button>
      </div>

      {loading ? (
        <div className="flex min-h-40 items-center justify-center rounded-lg border border-border/60 bg-muted/20">
          <PurpleLoader />
        </div>
      ) : visibleEntries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border/70 bg-muted/20 p-3 text-sm text-muted-foreground">No organization data</p>
      ) : (
        <div className="space-y-2.5">
          {visibleEntries.map(([label, count]) => {
            const width = Math.max(8, Math.round((count / maxCount) * 100))
            const percent = Math.round((count / total) * 1000) / 10
            return (
              <div key={`organization-${label}`} className="grid grid-cols-[130px_minmax(0,1fr)_82px] items-center gap-3">
                <span className="truncate text-xs text-foreground/90">{label}</span>
                <div className="h-3 overflow-hidden rounded-sm bg-muted/60">
                  <div className="h-full rounded-sm bg-violet-500" style={{ width: `${width}%` }} />
                </div>
                <span className="text-right text-xs tabular-nums text-muted-foreground">
                  {count.toLocaleString()} ({percent}%)
                </span>
              </div>
            )
          })}
          <div className="grid grid-cols-[130px_minmax(0,1fr)_82px] items-center gap-3 pt-2 text-xs text-muted-foreground">
            <span>Organizations</span>
            <div className="flex justify-between">
              <span>0</span>
              <span>{Math.round(maxCount / 2).toLocaleString()}</span>
              <span>{maxCount.toLocaleString()}</span>
            </div>
            <span />
          </div>
        </div>
      )}
    </div>
  )
}

function DetailRow({
  label,
  value,
  valueClassName,
}: {
  label: string
  value: string
  valueClassName?: string
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-border/50 bg-muted/15 px-3 py-2">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("text-right font-medium", valueClassName)}>{value}</span>
    </div>
  )
}
