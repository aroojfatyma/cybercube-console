"use client"

import { useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  BellRing,
  Building2,
  CalendarRange,
  ChevronDown,
  FileText,
  Globe,
  Mail,
  MessageSquareWarning,
  Search,
  Shield,
  Smartphone,
  Sparkles,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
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
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"
import {
  type BrandIncident,
  type BrandIncidentSeverity as IncidentSeverity,
  type BrandIncidentStatus as IncidentStatus,
  type BrandIncidentType as IncidentType,
  useCubeVisionBrandIncidents,
} from "@/hooks/use-cubevision-brand-incidents"
import { useOrganizations } from "@/hooks/use-organizations"
import { cn } from "@/lib/utils"

type TimeRangeKey = "7d" | "30d" | "90d" | "1y" | "custom"

const INCIDENT_TYPES: IncidentType[] = [
  "Domain Phishing",
  "Typosquatting",
  "Rogue App",
  "Social Impersonation",
  "Dark Web Mention",
  "BEC / Email Fraud",
  "Fake Advertisement",
  "Fake Job Listing",
  "Data Exposure",
  "Malware Distribution",
  "SMS Phishing",
]

const TYPE_COLORS: Record<IncidentType, string> = {
  "Domain Phishing": "#f43f5e",
  Typosquatting: "#f97316",
  "Rogue App": "#ec4899",
  "Social Impersonation": "#8b5cf6",
  "Dark Web Mention": "#6366f1",
  "BEC / Email Fraud": "#ef4444",
  "Fake Advertisement": "#3b82f6",
  "Fake Job Listing": "#10b981",
  "Data Exposure": "#eab308",
  "Malware Distribution": "#dc2626",
  "SMS Phishing": "#fb923c",
}

const TIME_RANGE_OPTIONS: Array<{ key: TimeRangeKey; label: string }> = [
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
  { key: "1y", label: "1 year" },
  { key: "custom", label: "Custom range" },
]

const TIME_RANGE_DAYS: Record<Exclude<TimeRangeKey, "custom">, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "1y": 365,
}

const PLATFORM_TILE_STYLES = [
  "from-fuchsia-500/15 to-rose-500/5",
  "from-sky-500/15 to-indigo-500/5",
  "from-emerald-500/15 to-teal-500/5",
  "from-amber-500/15 to-orange-500/5",
  "from-violet-500/15 to-fuchsia-500/5",
  "from-cyan-500/15 to-blue-500/5",
]

const MOST_TARGETED_ORG_COLORS = {
  awaiting: "#7d5fa8",
  inProgress: "#362766",
  resolved: "#160f39",
}

const SOCIAL_PLATFORM_KEYWORDS = [
  "facebook",
  "instagram",
  "linkedin",
  "meta",
  "social",
  "tiktok",
  "twitter",
  "x /",
  "youtube",
]

type ChartThemeColors = {
  axisText: string
  tooltipBackground: string
  tooltipBorder: string
  tooltipText: string
  grid: string
  cursor: string
}

function resolveCssVariableColor(variableName: string, fallback: string) {
  if (typeof window === "undefined") return fallback
  const rawValue = window.getComputedStyle(document.documentElement).getPropertyValue(variableName).trim()
  if (!rawValue) return fallback
  if (rawValue.startsWith("#") || rawValue.startsWith("rgb") || rawValue.startsWith("hsl")) return rawValue
  return `hsl(${rawValue})`
}

function statusClass(status: IncidentStatus) {
  if (status === "Awaiting Feedback") return "border-rose-500/30 bg-rose-500/10 text-rose-500"
  if (status === "In Progress") return "border-orange-500/30 bg-orange-500/10 text-orange-500"
  return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
}

function severityClass(severity: IncidentSeverity) {
  if (severity === "Critical") return "border-rose-500/30 bg-rose-500/10 text-rose-500"
  if (severity === "High") return "border-orange-500/30 bg-orange-500/10 text-orange-500"
  if (severity === "Medium") return "border-sky-500/30 bg-sky-500/10 text-sky-500"
  return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
}

function isSocialMediaPlatform(platform: string) {
  const normalized = platform.toLowerCase()
  return SOCIAL_PLATFORM_KEYWORDS.some((keyword) => normalized.includes(keyword))
}

function isSocialMediaIncident(incident: BrandIncident) {
  if (incident.type === "Social Impersonation") return true
  return incident.type === "Fake Advertisement" && isSocialMediaPlatform(incident.platform)
}

function formatDateShort(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(date)
}

function platformIcon(platform: string) {
  const lower = platform.toLowerCase()
  if (lower.includes("domain") || lower.includes(".com") || lower.includes(".net")) {
    return Globe
  }
  if (lower.includes("google play") || lower.includes("apple")) {
    return Smartphone
  }
  if (lower.includes("email")) {
    return Mail
  }
  if (lower.includes("sms")) {
    return MessageSquareWarning
  }
  return Shield
}

function incidentDescription(incident: BrandIncident) {
  const descriptions: Record<IncidentType, string> = {
    "Domain Phishing": `A phishing domain (${incident.platform}) is mimicking the organization's web presence and attempting to harvest credentials.`,
    Typosquatting: `A typosquatted domain on ${incident.platform} is redirecting users into a fraudulent brand journey.`,
    "Rogue App": `A rogue mobile app on ${incident.platform} is impersonating the official brand and may be used for credential theft or malware delivery.`,
    "Social Impersonation": `A fake social profile on ${incident.platform} is impersonating the organization and pushing fraudulent support or promotional messages.`,
    "Dark Web Mention": `The organization has been referenced on ${incident.platform} in a sale, leak, or exposure context that warrants review.`,
    "BEC / Email Fraud": `A business email compromise signal on ${incident.platform} suggests spoofing, impersonation, or fraudulent payment redirection.`,
    "Fake Advertisement": `Fraudulent advertisements on ${incident.platform} are using the brand to lure users into phishing or scam funnels.`,
    "Fake Job Listing": `A fake job listing on ${incident.platform} is using the organization's identity to harvest applicant information.`,
    "Data Exposure": `Potentially sensitive organizational data has been observed on ${incident.platform}, suggesting leakage or unauthorized sharing.`,
    "Malware Distribution": `Malicious content on ${incident.platform} is using the brand as cover to distribute malware or trojanized downloads.`,
    "SMS Phishing": `A smishing campaign through ${incident.platform} is using brand cues to collect OTPs, credentials, or personal details.`,
  }

  return descriptions[incident.type]
}

export default function CubeVisionBrandPage() {
  const { activeCollection } = useCubeVisionUI()
  const { organizations } = useOrganizations()
  const [activeTab, setActiveTab] = useState("overview")
  const [timeRange, setTimeRange] = useState<TimeRangeKey>("1y")
  const [customRange, setCustomRange] = useState<{ from: string; to: string }>({ from: "", to: "" })
  const [isTimeRangeOpen, setIsTimeRangeOpen] = useState(false)
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false)
  const [generatedSummary, setGeneratedSummary] = useState<string | null>(null)
  const [entityFilter, setEntityFilter] = useState<string[]>([])
  const [incidentTypeFilter, setIncidentTypeFilter] = useState<string>("All")
  const [platformFilter, setPlatformFilter] = useState<string[]>([])
  const [severityFilter, setSeverityFilter] = useState<string>("All")
  const [statusFilter, setStatusFilter] = useState<string>("All")
  const [incidentSearch, setIncidentSearch] = useState("")
  const [pageSize, setPageSize] = useState("25")
  const [page, setPage] = useState(1)
  const [selectedIncidentIds, setSelectedIncidentIds] = useState<string[]>([])
  const [selectedIncident, setSelectedIncident] = useState<BrandIncident | null>(null)
  const [chartThemeColors, setChartThemeColors] = useState<ChartThemeColors>({
    axisText: "#94a3b8",
    tooltipBackground: "#111827",
    tooltipBorder: "#334155",
    tooltipText: "#f8fafc",
    grid: "#334155",
    cursor: "rgba(125, 95, 168, 0.08)",
  })

  useEffect(() => {
    const updateChartThemeColors = () => {
      setChartThemeColors({
        axisText: resolveCssVariableColor("--muted-foreground", "#94a3b8"),
        tooltipBackground: resolveCssVariableColor("--card", "#111827"),
        tooltipBorder: resolveCssVariableColor("--border", "#334155"),
        tooltipText: resolveCssVariableColor("--foreground", "#f8fafc"),
        grid: resolveCssVariableColor("--border", "#334155"),
        cursor: "rgba(125, 95, 168, 0.08)",
      })
    }

    updateChartThemeColors()

    const observer = new MutationObserver(() => {
      updateChartThemeColors()
    })

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    })

    return () => observer.disconnect()
  }, [])

  const collectionEntities = useMemo(() => {
    const ids = activeCollection?.entityIds ?? []
    if (!ids.length) return []

    const orgById = new Map(
      organizations
        .filter((org) => Number.isFinite(org.numericId))
        .map((org) => [Number(org.numericId), org]),
    )

    return ids.map((id, index) => {
      const org = orgById.get(id)
      return {
        id,
        name: org?.name || `Collection Entity ${index + 1}`,
        domain: org?.primaryDomain || "",
      }
    })
  }, [activeCollection?.entityIds, organizations])

  const collectionContextLabel = useMemo(
    () => (activeCollection ? `Collection: ${activeCollection.name}` : "Collection: not selected"),
    [activeCollection],
  )

  const supportsBrandProtection = activeCollection?.platforms.includes("CubeX") ?? false
  const {
    incidents: scopedIncidents,
    isLoading: isLoadingBrandIncidents,
    error: brandIncidentsError,
    warning: brandIncidentsWarning,
    refetch: refetchBrandIncidents,
  } = useCubeVisionBrandIncidents({
    entityIds: activeCollection?.entityIds ?? [],
    organizations,
    enabled: Boolean(activeCollection && supportsBrandProtection),
  })

  const timeFilteredIncidents = useMemo(() => {
    const now = new Date()
    if (timeRange === "custom") {
      if (!customRange.from || !customRange.to) return scopedIncidents
      const from = new Date(customRange.from)
      const to = new Date(customRange.to)
      to.setHours(23, 59, 59, 999)
      return scopedIncidents.filter((incident) => {
        const detectedAt = new Date(incident.detectedAt)
        return detectedAt >= from && detectedAt <= to
      })
    }

    const maxAgeDays = TIME_RANGE_DAYS[timeRange]
    return scopedIncidents.filter((incident) => {
      const detectedAt = new Date(incident.detectedAt)
      const ageDays = (now.getTime() - detectedAt.getTime()) / 86400000
      return ageDays <= maxAgeDays
    })
  }, [customRange.from, customRange.to, scopedIncidents, timeRange])

  const typeBreakdown = useMemo(
    () =>
      Object.entries(
        timeFilteredIncidents.reduce<Record<string, number>>((accumulator, incident) => {
          accumulator[incident.type] = (accumulator[incident.type] ?? 0) + 1
          return accumulator
        }, {}),
      )
        .map(([type, count]) => ({
          type: type as IncidentType,
          count,
          color: TYPE_COLORS[type as IncidentType],
        }))
        .sort((left, right) => right.count - left.count),
    [timeFilteredIncidents],
  )

  const platformDistribution = useMemo(
    () =>
      Object.entries(
        timeFilteredIncidents.reduce<Record<string, number>>((accumulator, incident) => {
          accumulator[incident.platform] = (accumulator[incident.platform] ?? 0) + 1
          return accumulator
        }, {}),
      )
        .map(([platform, count]) => ({ platform, count }))
        .sort((left, right) => right.count - left.count)
        .slice(0, 8),
    [timeFilteredIncidents],
  )

  const socialPlatformDistribution = useMemo(
    () =>
      Object.entries(
        timeFilteredIncidents
          .filter(isSocialMediaIncident)
          .reduce<Record<string, number>>((accumulator, incident) => {
            accumulator[incident.platform] = (accumulator[incident.platform] ?? 0) + 1
            return accumulator
          }, {}),
      )
        .map(([platform, count]) => ({ platform, count }))
        .sort((left, right) => right.count - left.count),
    [timeFilteredIncidents],
  )

  const infrastructureDistribution = useMemo(
    () =>
      Object.entries(
        timeFilteredIncidents.reduce<Record<string, number>>((accumulator, incident) => {
          accumulator[incident.infrastructureProvider] = (accumulator[incident.infrastructureProvider] ?? 0) + 1
          return accumulator
        }, {}),
      )
        .map(([provider, count]) => ({ provider, count }))
        .sort((left, right) => right.count - left.count),
    [timeFilteredIncidents],
  )

  const mostTargetedOrgData = useMemo(
    () =>
      collectionEntities
        .map((entity) => {
          const incidents = timeFilteredIncidents.filter((incident) => incident.entity === entity.name)
          return {
            entity: entity.name,
            shortName: entity.name.length > 18 ? `${entity.name.slice(0, 18)}...` : entity.name,
            awaiting: incidents.filter((incident) => incident.status === "Awaiting Feedback").length,
            inProgress: incidents.filter((incident) => incident.status === "In Progress").length,
            resolved: incidents.filter((incident) => incident.status === "Resolved").length,
            total: incidents.length,
          }
        })
        .sort((left, right) => right.total - left.total),
    [collectionEntities, timeFilteredIncidents],
  )

  const orgExposure = useMemo(
    () =>
      collectionEntities.map((entity) => {
        const incidents = timeFilteredIncidents.filter((incident) => incident.entity === entity.name)
        return {
          entity: entity.name,
          phishing: incidents.filter(
            (incident) => incident.type === "Domain Phishing" || incident.type === "Typosquatting",
          ).length,
          apps: incidents.filter((incident) => incident.type === "Rogue App").length,
          social: incidents.filter((incident) => incident.type === "Social Impersonation").length,
          abuse: incidents.filter(
            (incident) =>
              incident.type === "Fake Advertisement" ||
              incident.type === "BEC / Email Fraud" ||
              incident.type === "Dark Web Mention",
          ).length,
          total: incidents.length,
        }
      }),
    [collectionEntities, timeFilteredIncidents],
  )

  const recentIncidents = useMemo(
    () =>
      [...timeFilteredIncidents]
        .sort((left, right) => new Date(right.detectedAt).getTime() - new Date(left.detectedAt).getTime())
        .slice(0, 8),
    [timeFilteredIncidents],
  )

  const totals = useMemo(() => {
    const total = timeFilteredIncidents.length
    const awaiting = timeFilteredIncidents.filter((incident) => incident.status === "Awaiting Feedback").length
    const inProgress = timeFilteredIncidents.filter((incident) => incident.status === "In Progress").length
    const resolved = timeFilteredIncidents.filter((incident) => incident.status === "Resolved").length
    const actionable = inProgress + resolved
    return {
      total,
      awaiting,
      inProgress,
      resolved,
      takedownRate: actionable > 0 ? Math.round((resolved / actionable) * 100) : 0,
    }
  }, [timeFilteredIncidents])

  const topTag = useMemo(() => {
    const tagCounts = timeFilteredIncidents.reduce<Record<string, { label: string; count: number }>>(
      (accumulator, incident) => {
        incident.tags.forEach((tag) => {
          const label = tag.trim()
          if (!label) return

          const key = label.toLowerCase()
          accumulator[key] = {
            label: accumulator[key]?.label ?? label,
            count: (accumulator[key]?.count ?? 0) + 1,
          }
        })

        return accumulator
      },
      {},
    )

    return Object.values(tagCounts).sort((left, right) => right.count - left.count)[0]
  }, [timeFilteredIncidents])

  const filteredIncidents = useMemo(
    () =>
      timeFilteredIncidents.filter((incident) => {
        if (entityFilter.length > 0 && !entityFilter.includes(incident.entity)) return false
        if (incidentTypeFilter !== "All" && incident.type !== incidentTypeFilter) return false
        if (platformFilter.length > 0 && !platformFilter.includes(incident.platform)) return false
        if (severityFilter !== "All" && incident.severity !== severityFilter) return false
        if (statusFilter !== "All" && incident.status !== statusFilter) return false
        if (incidentSearch.trim()) {
          const query = incidentSearch.trim().toLowerCase()
          return (
            incident.id.toLowerCase().includes(query) ||
            incident.entity.toLowerCase().includes(query) ||
            incident.type.toLowerCase().includes(query) ||
            incident.platform.toLowerCase().includes(query) ||
            incident.indicator.toLowerCase().includes(query)
          )
        }
        return true
      }),
    [
      entityFilter,
      incidentSearch,
      incidentTypeFilter,
      platformFilter,
      severityFilter,
      statusFilter,
      timeFilteredIncidents,
    ],
  )

  const mostAbusedType = typeBreakdown[0]
  const mostAbusedInfrastructure = infrastructureDistribution[0]
  const topSocialPlatform = socialPlatformDistribution[0]

  const summaryText = useMemo(() => {
    if (!activeCollection) return ""
    return `${activeCollection.name} currently shows ${totals.total} scoped incidents over the selected range, led by ${
      mostAbusedType?.type ?? "mixed abuse signals"
    }. ${
      topSocialPlatform
        ? `${topSocialPlatform.platform} is the top social platform by volume.`
        : "Social platform distribution remains balanced."
    } The takedown rate is ${totals.takedownRate}%, indicating how much of the actively handled workload has been resolved so far.`
  }, [activeCollection, mostAbusedType?.type, topSocialPlatform, totals.takedownRate, totals.total])

  const totalPages = Math.max(1, Math.ceil(filteredIncidents.length / Number(pageSize)))
  const paginatedIncidents = useMemo(() => {
    const size = Number(pageSize)
    const start = (page - 1) * size
    return filteredIncidents.slice(start, start + size)
  }, [filteredIncidents, page, pageSize])

  useEffect(() => {
    setPage(1)
  }, [entityFilter, incidentTypeFilter, incidentSearch, pageSize, platformFilter, severityFilter, statusFilter, timeRange, customRange.from, customRange.to])

  useEffect(() => {
    setSelectedIncidentIds([])
  }, [page, pageSize, filteredIncidents.length])

  const selectedOnPage = paginatedIncidents.filter((incident) => selectedIncidentIds.includes(incident.id)).length
  const allCurrentPageSelected = paginatedIncidents.length > 0 && selectedOnPage === paginatedIncidents.length

  const timeRangeLabel = useMemo(() => {
    if (timeRange === "custom") {
      if (customRange.from && customRange.to) return `${customRange.from} -> ${customRange.to}`
      return "Custom range"
    }
    return TIME_RANGE_OPTIONS.find((option) => option.key === timeRange)?.label ?? "1 year"
  }, [customRange.from, customRange.to, timeRange])

  const handleGenerateSummary = () => {
    setIsGeneratingSummary(true)
    window.setTimeout(() => {
      setGeneratedSummary(summaryText)
      setIsGeneratingSummary(false)
    }, 700)
  }

  const handleBulkAction = (action: "notify" | "escalate" | "report") => {
    if (selectedIncidentIds.length === 0) return
    const label =
      action === "notify" ? "Notify" : action === "escalate" ? "Escalate" : "Generate report"
    const suffix = selectedIncidentIds.length === 1 ? "incident" : "incidents"
    window.alert(`${label} action placeholder for ${selectedIncidentIds.length} selected ${suffix}.`)
  }

  if (!activeCollection) {
    return (
      <Card className="border-border/70">
        <CardContent className="flex min-h-[320px] flex-col items-center justify-center gap-3 text-center">
          <Shield className="h-10 w-10 text-muted-foreground" />
          <div>
            <p className="text-lg font-semibold text-foreground">No active collection selected</p>
            <p className="text-sm text-muted-foreground">
              Select a collection from the top bar to scope Brand Protection.
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!supportsBrandProtection) {
    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <Shield className="h-3.5 w-3.5" />
              Brand Protection
            </Badge>
            <Badge variant="outline">{collectionContextLabel}</Badge>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">Brand Protection</h1>
          <p className="text-sm text-muted-foreground">
            Monitor phishing, impersonation, rogue apps, fake ads, BEC, and abuse signals across the active collection.
          </p>
        </div>

        <Card className="border-border/70">
          <CardContent className="flex min-h-[280px] flex-col items-center justify-center gap-4 text-center">
            <AlertTriangle className="h-10 w-10 text-amber-500" />
            <div className="space-y-2">
              <p className="text-lg font-semibold text-foreground">CubeX is not enabled for this collection</p>
              <p className="max-w-2xl text-sm text-muted-foreground">
                Brand Protection is scoped to the active collection and requires CubeX platform coverage. Add CubeX to
                this collection to enable brand abuse monitoring here.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <Shield className="h-3.5 w-3.5" />
              Brand Protection
            </Badge>
            <Badge variant="outline">{collectionContextLabel}</Badge>
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">Brand Protection</h1>
            <p className="text-sm text-muted-foreground">
              Monitor phishing, impersonation, rogue apps, fake ads, BEC, and abuse signals across the active collection.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Popover open={isTimeRangeOpen} onOpenChange={setIsTimeRangeOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="min-w-[180px] justify-between bg-transparent">
                <span className="flex items-center gap-2">
                  <CalendarRange className="h-4 w-4" />
                  {timeRangeLabel}
                </span>
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[320px] p-3">
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Time Range</p>
                  <p className="text-xs text-muted-foreground">
                    This filter applies globally to both Overview and Incidents.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {TIME_RANGE_OPTIONS.map((option) => (
                    <Button
                      key={option.key}
                      type="button"
                      variant={timeRange === option.key ? "default" : "outline"}
                      className={cn("justify-start", timeRange !== option.key && "bg-transparent")}
                      onClick={() => setTimeRange(option.key)}
                    >
                      {option.label}
                    </Button>
                  ))}
                </div>
                {timeRange === "custom" ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input
                      type="date"
                      value={customRange.from}
                      onChange={(event) => setCustomRange((current) => ({ ...current, from: event.target.value }))}
                    />
                    <Input
                      type="date"
                      value={customRange.to}
                      onChange={(event) => setCustomRange((current) => ({ ...current, to: event.target.value }))}
                    />
                  </div>
                ) : null}
              </div>
            </PopoverContent>
          </Popover>

          <Button onClick={handleGenerateSummary} disabled={isGeneratingSummary}>
            {isGeneratingSummary ? <Sparkles className="h-4 w-4 animate-pulse" /> : <Sparkles className="h-4 w-4" />}
            {generatedSummary ? "Regenerate AI Brand Summary" : "Generate AI Brand Summary"}
          </Button>
        </div>
      </div>

      {generatedSummary ? (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="flex gap-3 p-4">
            <div className="mt-0.5 rounded-lg bg-primary/15 p-2 text-primary">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">AI Brand Summary</p>
              <p className="text-sm leading-6 text-muted-foreground">{generatedSummary}</p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {isLoadingBrandIncidents ? (
        <Card className="border-border/70">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-muted-foreground">
            <Sparkles className="h-4 w-4 animate-pulse text-primary" />
            Loading live CubeX threats for the active collection...
          </CardContent>
        </Card>
      ) : null}

      {brandIncidentsError ? (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 text-destructive" />
              <div>
                <p className="text-sm font-medium text-foreground">Unable to load live Brand Protection data</p>
                <p className="text-sm text-muted-foreground">{brandIncidentsError}</p>
              </div>
            </div>
            <Button variant="outline" className="bg-transparent" onClick={() => void refetchBrandIncidents()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {brandIncidentsWarning && !brandIncidentsError ? (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="flex items-start gap-3 p-4">
            <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-500" />
            <div>
              <p className="text-sm font-medium text-foreground">Partial Brand Protection data loaded</p>
              <p className="text-sm text-muted-foreground">{brandIncidentsWarning}</p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="incidents">Incidents</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Incidents</p>
                <p className="mt-2 text-3xl font-semibold text-foreground">{totals.total}</p>
                <p className="mt-1 text-sm text-muted-foreground">Across all entities in this collection</p>
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardContent className="space-y-3 p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Breakdown by Type</p>
                {typeBreakdown.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No live incidents found for this range.</p>
                ) : (
                  typeBreakdown.slice(0, 4).map((item) => (
                    <div key={item.type} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="text-sm text-foreground">{item.type}</span>
                      </div>
                      <span className="text-sm font-semibold text-foreground">{item.count}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Most Abused Infrastructure</p>
                <p className="mt-2 text-xl font-semibold text-foreground">
                  {mostAbusedInfrastructure?.provider ?? "No incidents"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {mostAbusedInfrastructure?.count ?? 0} incidents
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Top Social Platform</p>
                <p className="mt-2 text-xl font-semibold text-foreground">
                  {topSocialPlatform?.platform ?? "No social incidents"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{topSocialPlatform?.count ?? 0} incidents</p>
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Takedown Rate</p>
                <p className="mt-2 text-3xl font-semibold text-emerald-500">{totals.takedownRate}%</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Based on resolved vs. in-progress and resolved incidents
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Top Tag</p>
                <p className="mt-2 text-xl font-semibold text-foreground">{topTag?.label ?? "No tags yet"}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {topTag ? `${topTag.count} tagged incidents` : "No tags returned from live incidents yet."}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Breakdown by Type</CardTitle>
              <CardDescription>
                Live incident distribution across the active collection and selected time range.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {typeBreakdown.length === 0 ? (
                <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
                  No incident types returned for the active collection and time range.
                </div>
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  {typeBreakdown.map((item) => {
                    const percentage = totals.total > 0 ? Math.round((item.count / totals.total) * 100) : 0
                    return (
                      <div key={item.type} className="rounded-xl border bg-muted/20 p-4">
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                            <span className="text-sm font-medium text-foreground">{item.type}</span>
                          </div>
                          <span className="text-sm font-semibold text-foreground">{item.count}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-background">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${percentage}%`, backgroundColor: item.color }}
                          />
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">{percentage}% of incidents</p>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Most Targeted Org</CardTitle>
                <CardDescription>
                  Stacked status composition per entity across the active collection.
                </CardDescription>
              </CardHeader>
              <CardContent className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={mostTargetedOrgData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid stroke={chartThemeColors.grid} strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="shortName"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 11, fill: chartThemeColors.axisText }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 11, fill: chartThemeColors.axisText }}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: chartThemeColors.tooltipBackground,
                        border: `1px solid ${chartThemeColors.tooltipBorder}`,
                        borderRadius: 10,
                        color: chartThemeColors.tooltipText,
                      }}
                      labelStyle={{ color: chartThemeColors.tooltipText, fontWeight: 600 }}
                      itemStyle={{ color: chartThemeColors.tooltipText }}
                      cursor={{ fill: chartThemeColors.cursor }}
                    />
                    <Bar
                      dataKey="awaiting"
                      stackId="status"
                      fill={MOST_TARGETED_ORG_COLORS.awaiting}
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar dataKey="inProgress" stackId="status" fill={MOST_TARGETED_ORG_COLORS.inProgress} />
                    <Bar
                      dataKey="resolved"
                      stackId="status"
                      fill={MOST_TARGETED_ORG_COLORS.resolved}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: MOST_TARGETED_ORG_COLORS.awaiting }}
                    />{" "}
                    Awaiting
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: MOST_TARGETED_ORG_COLORS.inProgress }}
                    />{" "}
                    In Progress
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: MOST_TARGETED_ORG_COLORS.resolved }}
                    />{" "}
                    Resolved
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Platform Distribution</CardTitle>
                <CardDescription>Designed view of where incidents are surfacing most often.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {platformDistribution.map((item, index) => {
                  const Icon = platformIcon(item.platform)
                  return (
                    <div
                      key={item.platform}
                      className={cn(
                        "rounded-xl border bg-gradient-to-br p-4",
                        PLATFORM_TILE_STYLES[index % PLATFORM_TILE_STYLES.length],
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="rounded-lg border bg-background/70 p-2 text-foreground">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-lg font-semibold text-foreground">{item.count}</span>
                      </div>
                      <p className="mt-3 text-sm font-medium text-foreground">{item.platform}</p>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Org Exposure</CardTitle>
                <CardDescription>Breakdown of incident categories per entity in the active collection.</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Entity</TableHead>
                      <TableHead>Phishing</TableHead>
                      <TableHead>Apps</TableHead>
                      <TableHead>Social</TableHead>
                      <TableHead>Abuse</TableHead>
                      <TableHead>Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orgExposure.map((item) => (
                      <TableRow key={item.entity}>
                        <TableCell className="font-medium">{item.entity}</TableCell>
                        <TableCell>{item.phishing || "—"}</TableCell>
                        <TableCell>{item.apps || "—"}</TableCell>
                        <TableCell>{item.social || "—"}</TableCell>
                        <TableCell>{item.abuse || "—"}</TableCell>
                        <TableCell className="font-semibold text-foreground">{item.total}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Recent Incidents</CardTitle>
                <CardDescription>Latest incidents across the active collection.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {recentIncidents.map((incident) => (
                  <button
                    key={incident.id}
                    type="button"
                    onClick={() => setSelectedIncident(incident)}
                    className="w-full rounded-xl border bg-muted/20 p-3 text-left transition-colors hover:bg-muted/40"
                  >
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg border bg-background/70 p-2">
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">{incident.entity}</span>
                          <Badge variant="outline" className={severityClass(incident.severity)}>
                            {incident.severity}
                          </Badge>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{incident.type}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {incident.platform} • {formatDateShort(incident.detectedAt)}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="incidents" className="space-y-4">
          <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
            <Card className="h-fit border-border/70 xl:sticky xl:top-20">
              <CardHeader>
                <CardTitle className="text-base">Incident Filters</CardTitle>
                <CardDescription>
                  Use CubeX-style regulator controls to focus the collection’s incident queue.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Search</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={incidentSearch}
                      onChange={(event) => setIncidentSearch(event.target.value)}
                      className="pl-9"
                      placeholder="Incident ID, entity, type, platform"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-foreground">Entity</label>
                    {entityFilter.length > 0 ? (
                      <Button variant="ghost" size="sm" onClick={() => setEntityFilter([])}>
                        Clear
                      </Button>
                    ) : null}
                  </div>
                  <div className="space-y-2 rounded-xl border bg-muted/10 p-3">
                    {collectionEntities.map((entity) => (
                      <label key={entity.id} className="flex items-center gap-3 text-sm">
                        <Checkbox
                          checked={entityFilter.includes(entity.name)}
                          onCheckedChange={(checked) =>
                            setEntityFilter((current) =>
                              checked ? [...current, entity.name] : current.filter((value) => value !== entity.name),
                            )
                          }
                        />
                        <span>{entity.name}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Incident Type</label>
                  <Select value={incidentTypeFilter} onValueChange={setIncidentTypeFilter}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="All">All incident types</SelectItem>
                      {INCIDENT_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {type}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-foreground">Platform</label>
                    {platformFilter.length > 0 ? (
                      <Button variant="ghost" size="sm" onClick={() => setPlatformFilter([])}>
                        Clear
                      </Button>
                    ) : null}
                  </div>
                  <div className="space-y-2 rounded-xl border bg-muted/10 p-3">
                    {platformDistribution.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No platforms returned yet.</p>
                    ) : (
                      platformDistribution.map((item) => (
                        <label key={item.platform} className="flex items-center gap-3 text-sm">
                          <Checkbox
                            checked={platformFilter.includes(item.platform)}
                            onCheckedChange={(checked) =>
                              setPlatformFilter((current) =>
                                checked ? [...current, item.platform] : current.filter((value) => value !== item.platform),
                              )
                            }
                          />
                          <span>{item.platform}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">Severity</label>
                    <Select value={severityFilter} onValueChange={setSeverityFilter}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All">All severities</SelectItem>
                        {["Critical", "High", "Medium", "Low"].map((severity) => (
                          <SelectItem key={severity} value={severity}>
                            {severity}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">Status</label>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All">All statuses</SelectItem>
                        {["Awaiting Feedback", "In Progress", "Resolved"].map((status) => (
                          <SelectItem key={status} value={status}>
                            {status}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Date Range</label>
                  <div className="rounded-xl border bg-muted/10 p-3 text-sm text-muted-foreground">
                    Global range: <span className="font-medium text-foreground">{timeRangeLabel}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Actions</label>
                  <div className="grid gap-2">
                    <Button onClick={() => handleBulkAction("notify")} disabled={selectedIncidentIds.length === 0}>
                      <BellRing className="h-4 w-4" />
                      Notify
                    </Button>
                    <Button
                      variant="outline"
                      className="bg-transparent"
                      onClick={() => handleBulkAction("escalate")}
                      disabled={selectedIncidentIds.length === 0}
                    >
                      <AlertTriangle className="h-4 w-4" />
                      Escalate
                    </Button>
                    <Button
                      variant="outline"
                      className="bg-transparent"
                      onClick={() => handleBulkAction("report")}
                      disabled={selectedIncidentIds.length === 0}
                    >
                      <FileText className="h-4 w-4" />
                      Generate Report
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {selectedIncidentIds.length === 0
                      ? "Select incidents from the table to enable regulator actions."
                      : `${selectedIncidentIds.length} incidents selected.`}
                  </p>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card className="border-border/70">
                  <CardContent className="p-5">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Incidents</p>
                    <p className="mt-2 text-3xl font-semibold text-foreground">{totals.total}</p>
                  </CardContent>
                </Card>
                <Card className="border-border/70">
                  <CardContent className="p-5">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Awaiting</p>
                    <p className="mt-2 text-3xl font-semibold text-rose-500">{totals.awaiting}</p>
                  </CardContent>
                </Card>
                <Card className="border-border/70">
                  <CardContent className="p-5">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">In Progress</p>
                    <p className="mt-2 text-3xl font-semibold text-orange-500">{totals.inProgress}</p>
                  </CardContent>
                </Card>
                <Card className="border-border/70">
                  <CardContent className="p-5">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Resolved</p>
                    <p className="mt-2 text-3xl font-semibold text-emerald-500">{totals.resolved}</p>
                  </CardContent>
                </Card>
              </div>

              <Card className="border-border/70">
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="text-base">Incidents Table</CardTitle>
                    <CardDescription>
                      {filteredIncidents.length} incidents match the active collection, time range, and current filters.
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">Rows</span>
                    <Select value={pageSize} onValueChange={setPageSize}>
                      <SelectTrigger className="w-[90px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="25">25</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                        <SelectItem value="100">100</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[48px]">
                          <Checkbox
                            checked={allCurrentPageSelected}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedIncidentIds((current) =>
                                  Array.from(new Set([...current, ...paginatedIncidents.map((incident) => incident.id)])),
                                )
                              } else {
                                setSelectedIncidentIds((current) =>
                                  current.filter((id) => !paginatedIncidents.some((incident) => incident.id === id)),
                                )
                              }
                            }}
                          />
                        </TableHead>
                        <TableHead>Incident ID</TableHead>
                        <TableHead>Entity</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Platform</TableHead>
                        <TableHead>Severity</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Details</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedIncidents.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                            {isLoadingBrandIncidents
                              ? "Loading live incidents..."
                              : "No incidents match the active collection and filters."}
                          </TableCell>
                        </TableRow>
                      ) : (
                        paginatedIncidents.map((incident) => (
                          <TableRow key={incident.id}>
                            <TableCell>
                              <Checkbox
                                checked={selectedIncidentIds.includes(incident.id)}
                                onCheckedChange={(checked) =>
                                  setSelectedIncidentIds((current) =>
                                    checked ? [...current, incident.id] : current.filter((id) => id !== incident.id),
                                  )
                                }
                              />
                            </TableCell>
                            <TableCell className="font-medium text-foreground">{incident.id}</TableCell>
                            <TableCell>{incident.entity}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: TYPE_COLORS[incident.type] }} />
                                <span>{incident.type}</span>
                              </div>
                            </TableCell>
                            <TableCell>{incident.platform}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className={severityClass(incident.severity)}>
                                {incident.severity}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className={statusClass(incident.status)}>
                                {incident.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button variant="outline" className="bg-transparent" onClick={() => setSelectedIncident(incident)}>
                                Details
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>

                  <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-muted-foreground">
                      Page {page} of {totalPages} • Showing {paginatedIncidents.length} of {filteredIncidents.length} incidents
                    </p>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" className="bg-transparent" disabled={page === 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>
                        Previous
                      </Button>
                      <Button variant="outline" className="bg-transparent" disabled={page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>
                        Next
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <Sheet open={!!selectedIncident} onOpenChange={(open) => !open && setSelectedIncident(null)}>
        <SheetContent className="w-full overflow-y-auto px-5 py-6 sm:max-w-xl sm:px-6">
          {selectedIncident ? (
            <>
              <SheetHeader className="p-0 text-left sm:text-left">
                <SheetTitle>{selectedIncident.type}</SheetTitle>
                <SheetDescription>{selectedIncident.entity}</SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className={severityClass(selectedIncident.severity)}>
                    {selectedIncident.severity}
                  </Badge>
                  <Badge variant="outline" className={statusClass(selectedIncident.status)}>
                    {selectedIncident.status}
                  </Badge>
                </div>

                <div className="rounded-xl border bg-muted/20 p-4">
                  <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Description</p>
                  <p className="text-sm leading-6 text-foreground">{incidentDescription(selectedIncident)}</p>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4 border-b pb-3">
                    <span className="text-sm text-muted-foreground">Incident ID</span>
                    <span className="min-w-0 text-right text-sm font-medium text-foreground break-all">
                      {selectedIncident.id}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-b pb-3">
                    <span className="text-sm text-muted-foreground">Entity</span>
                    <span className="min-w-0 text-right text-sm font-medium text-foreground">{selectedIncident.entity}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-b pb-3">
                    <span className="text-sm text-muted-foreground">Platform</span>
                    <span className="min-w-0 text-right text-sm font-medium text-foreground">{selectedIncident.platform}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-b pb-3">
                    <span className="text-sm text-muted-foreground">Indicator</span>
                    <span className="min-w-0 text-right font-mono text-xs text-foreground break-all">
                      {selectedIncident.indicator}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-b pb-3">
                    <span className="text-sm text-muted-foreground">Detected</span>
                    <span className="text-sm font-medium text-foreground">{formatDateShort(selectedIncident.detectedAt)}</span>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border bg-muted/20 p-4">
                    <BellRing className="mb-2 h-4 w-4 text-primary" />
                    <p className="text-sm font-medium text-foreground">Notify</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Notify the relevant entity or internal team about this incident.
                    </p>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-4">
                    <AlertTriangle className="mb-2 h-4 w-4 text-orange-500" />
                    <p className="text-sm font-medium text-foreground">Escalate</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Escalate this incident into a regulator workflow when context demands it.
                    </p>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-4">
                    <FileText className="mb-2 h-4 w-4 text-emerald-500" />
                    <p className="text-sm font-medium text-foreground">Generate Report</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Prepare incident material for export or follow-up reporting.
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  )
}
