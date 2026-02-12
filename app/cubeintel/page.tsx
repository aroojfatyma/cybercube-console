"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import Image from "next/image"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { Loader2, TrendingUp, Globe, Building2, Shield, Activity, X, AlertTriangle, Edit, Trash2, Sparkles } from "lucide-react"
import { format } from "date-fns"
import { fetchWithAuth } from "@/lib/utils"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
  AreaChart,
  RadialBarChart,
  RadialBar,
  PolarAngleAxis,
} from "@/components/charts/dynamic-charts"

interface LandscapeData {
  stats: {
    totalClaims: number
    totalRansomware: number
    totalDDoS: number
    mostTargetedCountry: { name: string; count: number } | null
    mostTargetedIndustry: { name: string; count: number } | null
  }
  topCountries: Array<{ name: string; count: number }>
  topIndustries: Array<{ name: string; count: number }>
  attackTypeDistribution: Array<{ category: string; count: number }>
  topRansomwareGroups: Array<{ name: string; count: number }>
  attacksOverTime: Array<{ period: string; count: number }>
  latestClaims: Array<{
    id: string
    title: string
    category: string
    threatActor: string
    victim: string
    publishedDate: string
    content?: string
    victimRegion?: string
    victimIndustry?: string
    victimName?: string
    victimDomain?: string
    country?: string
    subregion?: string
    imageUuids?: string[]
    tags?: string[]
    source?: string
    claimUrl?: string
    isManual?: boolean
  }>
}

interface Claim {
  id: string
  title: string
  category: string
  threatActor: string
  content: string
  publishedDate: string
  victimRegion?: string
  victimIndustry?: string
  victimName?: string
  victimDomain?: string
  country?: string
  subregion?: string
  imageUuids?: string[]
  isManual?: boolean
  source?: string
  claimUrl?: string
  tags?: string[]
  victim?: string
}

const COLORS = {
  ransomware: "#ef4444",
  "data breach": "#f97316",
  "data leak": "#f59e0b",
  malware: "#eab308",
  "ddos attack": "#a855f7",
  phishing: "#3b82f6",
  defacement: "#06b6d4",
  "combo list": "#ec4899",
  logs: "#6366f1",
  alert: "#22c55e",
  "initial access": "#8b5cf6",
  other: "#525252",
}

const getCategoryColor = (category: string) => {
  const lower = category.toLowerCase()
  if (lower.includes("ransomware")) return COLORS.ransomware
  if (lower.includes("data breach")) return COLORS["data breach"]
  if (lower.includes("data leak")) return COLORS["data leak"]
  if (lower.includes("malware")) return COLORS.malware
  if (lower.includes("ddos")) return COLORS["ddos attack"]
  if (lower.includes("phishing")) return COLORS.phishing
  if (lower.includes("defacement")) return COLORS.defacement
  if (lower.includes("combo list")) return COLORS["combo list"]
  if (lower.includes("logs")) return COLORS.logs
  if (lower.includes("alert")) return COLORS.alert
  if (lower.includes("initial access")) return COLORS["initial access"]
  return COLORS.other
}

const getCategoryBadgeClass = (category: string) => {
  const lower = category.toLowerCase()
  if (lower.includes("ransomware")) return "bg-red-500"
  if (lower.includes("data breach")) return "bg-orange-500"
  if (lower.includes("data leak")) return "bg-amber-500"
  if (lower.includes("malware")) return "bg-yellow-500"
  if (lower.includes("ddos")) return "bg-purple-500"
  if (lower.includes("phishing")) return "bg-blue-500"
  if (lower.includes("defacement")) return "bg-cyan-500"
  if (lower.includes("combo list")) return "bg-pink-500"
  if (lower.includes("logs")) return "bg-indigo-500"
  if (lower.includes("alert")) return "bg-green-500"
  if (lower.includes("initial access")) return "bg-violet-500"
  return "bg-neutral-600"
}

const timeRanges = [
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "3mo", label: "Last 3 months" },
  { value: "custom", label: "Custom range" },
]

export default function ThreatLandscapePage() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<LandscapeData | null>(null)

  // Filters
  const [timeRange, setTimeRange] = useState("7d")
  const [customStartDate, setCustomStartDate] = useState<string>("")
  const [customEndDate, setCustomEndDate] = useState<string>("")
  const [region, setRegion] = useState("all")
  const [country, setCountry] = useState("all")
  const [industry, setIndustry] = useState("all")
  const [categories, setCategories] = useState<string[]>([])

  // Filter options
  const [filterOptions, setFilterOptions] = useState({
    regions: [] as string[],
    countries: [] as string[],
    industries: [] as string[],
  })

  // Claim modal state
  const [selectedClaim, setSelectedClaim] = useState<Claim | null>(null)
  const [selectedClaimImages, setSelectedClaimImages] = useState<string[]>([])
  const [loadingImages, setLoadingImages] = useState(false)
  const [imageLoadError, setImageLoadError] = useState<string | null>(null)
  const [generatingReport, setGeneratingReport] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [claimToDelete, setClaimToDelete] = useState<Claim | null>(null)
  const [saving, setSaving] = useState(false)
  const [showAIReport, setShowAIReport] = useState(false)
  const [aiReportData, setAiReportData] = useState<{
    claim: Claim
    report: string
    generatedAt: string
  } | null>(null)
  const [reportError, setReportError] = useState<string | null>(null)

  // Calculate publishedSince timestamp from time range
  const getPublishedSince = (range: string, startDate?: string, endDate?: string): number => {
    if (range === "custom" && startDate) {
      return new Date(startDate).getTime()
    }
    const now = Date.now()
    switch (range) {
      case "24h":
        return now - 24 * 60 * 60 * 1000
      case "7d":
        return now - 7 * 24 * 60 * 60 * 1000
      case "30d":
        return now - 30 * 24 * 60 * 60 * 1000
      case "3mo":
        return now - 90 * 24 * 60 * 60 * 1000
      default:
        return now - 7 * 24 * 60 * 60 * 1000
    }
  }

  // Get publishedUntil timestamp for custom range
  const getPublishedUntil = (range: string, endDate?: string): number | null => {
    if (range === "custom" && endDate) {
      const date = new Date(endDate)
      date.setHours(23, 59, 59, 999)
      return date.getTime()
    }
    return null
  }

  // Fetch landscape data
  const fetchLandscapeData = async () => {
    if (timeRange === "custom") {
      if (!customStartDate || !customEndDate) {
        return
      }
      const today = getTodayDate()
      if (customEndDate > today) {
        setError("End date cannot exceed today's date")
        return
      }
      if (customEndDate < customStartDate) {
        setError("End date cannot be before start date")
        return
      }
    }

    setLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams({
        publishedSince: getPublishedSince(timeRange, customStartDate, customEndDate).toString(),
      })

      const publishedUntil = getPublishedUntil(timeRange, customEndDate)
      if (publishedUntil !== null) {
        params.append("publishedUntil", publishedUntil.toString())
      }

      if (region !== "all") {
        params.append("victimRegion", region)
      }
      if (country !== "all") {
        params.append("country", country)
      }
      if (industry !== "all") {
        params.append("victimIndustry", industry)
      }
      categories.forEach((cat) => {
        if (cat !== "all") {
          params.append("category", cat)
        }
      })

      const response = await fetchWithAuth(`/api/threat/landscape?${params.toString()}`)

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to fetch landscape data")
      }

      const landscapeData = await response.json()
      setData(landscapeData)
    } catch (err: any) {
      setError(err.message || "Failed to fetch threat landscape data")
    } finally {
      setLoading(false)
    }
  }

  // Fetch filter options
  const fetchFilterOptions = async () => {
    try {
      const response = await fetchWithAuth("/api/threat/feed?page=1&limit=1&includeFilterOptions=true")
      if (response.ok) {
        const data = await response.json()
        if (data.filterOptions) {
          setFilterOptions({
            regions: data.filterOptions.victimRegions || [],
            countries: data.filterOptions.countries || [],
            industries: data.filterOptions.victimIndustries || [],
          })
        }
      }
    } catch (err) {
      // Silently fail - filters will just be empty
    }
  }

  useEffect(() => {
    fetchFilterOptions()
  }, [])

  useEffect(() => {
    fetchLandscapeData()
  }, [timeRange, customStartDate, customEndDate, region, country, industry, categories])

  // Get today's date in YYYY-MM-DD format
  const getTodayDate = () => {
    const today = new Date()
    return today.toISOString().split('T')[0]
  }

  // Handle custom date changes
  const handleCustomStartDateChange = (date: string) => {
    setCustomStartDate(date)
    if (customEndDate && date > customEndDate) {
      setCustomEndDate("")
    }
  }

  const handleCustomEndDateChange = (date: string) => {
    const today = getTodayDate()
    if (date > today) {
      setCustomEndDate(date)
      return
    }
    if (customStartDate && date < customStartDate) {
      setCustomEndDate(date)
      return
    }
    setCustomEndDate(date)
  }

  // Format date for display
  const formatDate = (dateString: string) => {
    try {
      return format(new Date(dateString), "MMM d, yyyy")
    } catch {
      return dateString
    }
  }

  // Format period for time series
  const formatPeriod = (period: string) => {
    try {
      const date = new Date(period)
      return format(date, "MMM d")
    } catch {
      return period
    }
  }

  // Format published date
  const formatPublishedDate = (dateString: string) => {
    try {
      const date = new Date(dateString)
      return format(date, "yyyy-MM-dd HH:mm") + " UTC"
    } catch {
      return dateString
    }
  }

  // Load screenshots for selected claim
  const handleLoadScreenshots = async () => {
    if (!selectedClaim || !selectedClaim.imageUuids || selectedClaim.imageUuids.length === 0) {
      return
    }

    setLoadingImages(true)
    setSelectedClaimImages([])
    setImageLoadError(null)

    try {
      const imagePromises = selectedClaim.imageUuids.map(async (uuid) => {
        try {
          const response = await fetchWithAuth(`/api/threat/image?uuid=${uuid}`)
          
          if (!response.ok) {
            return null
          }

          const data = await response.json()
          
          if (data.image) {
            let imageData = data.image
            if (!imageData.startsWith("data:")) {
              imageData = `data:image/png;base64,${imageData}`
            }
            return imageData
          }
          
          return null
        } catch (err) {
          return null
        }
      })

      const images = await Promise.all(imagePromises)
      const validImages = images.filter((img) => img !== null)
      
      if (validImages.length === 0 && selectedClaim.imageUuids.length > 0) {
        setImageLoadError("Failed to load screenshots. They may not be available.")
      } else if (validImages.length < selectedClaim.imageUuids.length) {
        setImageLoadError(`Loaded ${validImages.length} of ${selectedClaim.imageUuids.length} screenshots.`)
      }
      
      setSelectedClaimImages(validImages)
    } catch (err) {
      setImageLoadError("An error occurred while loading screenshots. Please try again.")
    } finally {
      setLoadingImages(false)
    }
  }

  // Handle view claim button click
  const handleViewClaim = (claimId: string) => {
    if (!data || !data.latestClaims) return
    
    const claim = data.latestClaims.find(c => c.id === claimId)
    if (claim) {
      const { victim, ...claimData } = claim
      setSelectedClaim(claimData as Claim)
      setSelectedClaimImages([])
      setImageLoadError(null)
    } else {
      setError("Claim not found in cache")
    }
  }

  // Escape HTML entities to prevent XSS
  const escapeHtml = (text: string): string => {
    if (!text) return ""
    const map: { [key: string]: string } = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return text.replace(/[&<>"']/g, (char) => map[char])
  }

  // Parse markdown bold (**text**) to HTML with HTML escaping for security
  const parseMarkdownBold = (text: string): string => {
    if (!text) return ""
    // First escape HTML entities to prevent XSS
    const escaped = escapeHtml(text)
    // Then convert **text** to <strong>text</strong>
    // Handle multiple occurrences
    return escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  }

  // Parse AI report into sections (7 sections as per company requirements)
  const parseAIReport = (report: string) => {
    const sections: {
      executiveSummary?: string
      claimDetails?: string
      victimInformation?: string
      attackTypeAndTechnicalHighlights?: string
      assessment?: string
      visibility?: string
      notesAndLimitations?: string
    } = {}

    // Try to extract sections from structured response
    // Using [\s\S] instead of . with 's' flag for ES2017 compatibility
    
    // 1. Executive Summary
    const execSummaryMatch = report.match(/(?:1\.\s*)?Executive Summary[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:2\.|Claim Details))/i)
    if (execSummaryMatch) {
      sections.executiveSummary = execSummaryMatch[1].trim()
    }

    // 2. Claim Details
    const claimDetailsMatch = report.match(/(?:2\.\s*)?Claim Details[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:3\.|Victim Information))/i)
    if (claimDetailsMatch) {
      sections.claimDetails = claimDetailsMatch[1].trim()
    }

    // 3. Victim Information
    const victimInfoMatch = report.match(/(?:3\.\s*)?Victim Information[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:4\.|Attack Type))/i)
    if (victimInfoMatch) {
      sections.victimInformation = victimInfoMatch[1].trim()
    }

    // 4. Attack Type and Technical Highlights
    const attackTypeMatch = report.match(/(?:4\.\s*)?Attack Type and Technical Highlights[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:5\.|Assessment))/i)
    if (attackTypeMatch) {
      sections.attackTypeAndTechnicalHighlights = attackTypeMatch[1].trim()
    }

    // 5. Assessment
    const assessmentMatch = report.match(/(?:5\.\s*)?Assessment[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:6\.|Visibility))/i)
    if (assessmentMatch) {
      sections.assessment = assessmentMatch[1].trim()
    }

    // 6. Visibility
    const visibilityMatch = report.match(/(?:6\.\s*)?Visibility[:\-]?\s*([\s\S]+?)(?=\n\n|\n(?:7\.|Notes and Limitations))/i)
    if (visibilityMatch) {
      sections.visibility = visibilityMatch[1].trim()
    }

    // 7. Notes and Limitations
    const notesMatch = report.match(/(?:7\.\s*)?Notes and Limitations[:\-]?\s*([\s\S]+?)$/i)
    if (notesMatch) {
      sections.notesAndLimitations = notesMatch[1].trim()
    }

    return sections
  }

  const handleAIReport = async (claim: Claim) => {
    setGeneratingReport(true)
    setReportError(null)
    setShowAIReport(true)
    setAiReportData(null)

    try {
      const response = await fetchWithAuth("/api/ai/report", {
        method: "POST",
        body: JSON.stringify({ claimId: claim.id }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to generate AI report")
      }

      const data = await response.json()
      setAiReportData({
        claim: data.claim,
        report: data.report,
        generatedAt: data.generatedAt,
      })
    } catch (err: any) {
      setReportError(err.message || "Failed to generate AI report")
    } finally {
      setGeneratingReport(false)
    }
  }

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary mr-2" />
        <span className="text-muted-foreground">Loading threat landscape...</span>
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="space-y-6">
        <CubeIntelPageHeader
          title="Threat Landscape"
          description="Strategic situational awareness derived exclusively from adversary claims."
        />
        <Card className="bg-destructive/10 border-destructive">
          <CardContent className="p-4">
            <p className="text-destructive text-sm">{error}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!data) {
    return null
  }

  // Guard stats so we never show a long/random number on first load or bad API response
  const raw = data.stats && typeof data.stats === "object" ? data.stats : null
  const safeStats = raw
    ? {
        totalClaims: Number.isFinite(raw.totalClaims) ? Number(raw.totalClaims) : 0,
        totalRansomware: Number.isFinite(raw.totalRansomware) ? Number(raw.totalRansomware) : 0,
        totalDDoS: Number.isFinite(raw.totalDDoS) ? Number(raw.totalDDoS) : 0,
        mostTargetedCountry: raw.mostTargetedCountry ?? null,
        mostTargetedIndustry: raw.mostTargetedIndustry ?? null,
      }
    : { totalClaims: 0, totalRansomware: 0, totalDDoS: 0, mostTargetedCountry: null, mostTargetedIndustry: null }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Threat Landscape"
        description="Strategic situational awareness derived exclusively from adversary claims."
        actions={
          <Button size="sm" className="no-print" onClick={() => window.print()}>
            Export PDF
          </Button>
        }
      />

      <Card className="no-print">
        <CardHeader>
          <CardTitle className="text-base">Filters</CardTitle>
          <CardDescription>Filters map directly to adversary claim parameters.</CardDescription>
        </CardHeader>
        <CardContent className="rounded-xl border border-border/60 bg-muted/10 p-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1fr_1fr_1.2fr]">
            <div className="rounded-lg border border-border/70 bg-card/70 p-3 shadow-sm transition hover:border-primary/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Time Range</p>
              <Select value={timeRange} onValueChange={setTimeRange}>
                <SelectTrigger className="mt-2 h-9">
                  <SelectValue placeholder="Select range" />
                </SelectTrigger>
                <SelectContent>
                  {timeRanges.map((range) => (
                    <SelectItem key={range.value} value={range.value}>
                      {range.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {timeRange === "custom" && (
                <div className="mt-2 grid gap-2 md:grid-cols-2">
                  <Input 
                    type="date" 
                    value={customStartDate} 
                    onChange={(event) => handleCustomStartDateChange(event.target.value)}
                    max={customEndDate || getTodayDate()}
                  />
                  <Input 
                    type="date" 
                    value={customEndDate} 
                    onChange={(event) => handleCustomEndDateChange(event.target.value)}
                    min={customStartDate}
                    max={getTodayDate()}
                  />
                </div>
              )}
            </div>
            <div className="rounded-lg border border-border/70 bg-card/70 p-3 shadow-sm transition hover:border-primary/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Region</p>
              <Select value={region} onValueChange={setRegion}>
                <SelectTrigger className="mt-2 h-9">
                  <SelectValue placeholder="All regions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Regions</SelectItem>
                  {filterOptions.regions.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-lg border border-border/70 bg-card/70 p-3 shadow-sm transition hover:border-primary/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Country</p>
              <Select value={country} onValueChange={setCountry}>
                <SelectTrigger className="mt-2 h-9">
                  <SelectValue placeholder="All countries" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Countries</SelectItem>
                  {filterOptions.countries.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                      </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-lg border border-border/70 bg-card/70 p-3 shadow-sm transition hover:border-primary/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Industry</p>
              <Select value={industry} onValueChange={setIndustry}>
                <SelectTrigger className="mt-2 h-9">
                  <SelectValue placeholder="All industries" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Industries</SelectItem>
                  {filterOptions.industries.map((i) => (
                    <SelectItem key={i} value={i}>
                      {i}
                      </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-lg border border-border/70 bg-card/70 p-3 shadow-sm transition hover:border-primary/40">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Attack Category</p>
              <Select
                value={categories.length === 0 ? "all" : categories[0]}
                onValueChange={(value) => {
                  if (value === "all") {
                    setCategories([])
                  } else {
                    setCategories([value])
                  }
                }}
              >
                <SelectTrigger className="mt-2 h-9">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="Ransomware">Ransomware</SelectItem>
                  <SelectItem value="Data Breach">Data Breach</SelectItem>
                  <SelectItem value="Data Leak">Data Leak</SelectItem>
                  <SelectItem value="DDoS Attack">DDoS Attack</SelectItem>
                  <SelectItem value="Defacement">Defacement</SelectItem>
                  <SelectItem value="Phishing">Phishing</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Scope Summary</CardTitle>
          <CardDescription>Contextual highlights from the filtered claim set.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-4">
          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">Top Attack Category</p>
            <p className="text-lg font-semibold">
              {data.attackTypeDistribution.length > 0 ? data.attackTypeDistribution[0].category : "N/A"}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">Ransomware Share</p>
            <p className="text-lg font-semibold">
              {safeStats.totalClaims > 0 
                ? Math.round((safeStats.totalRansomware / safeStats.totalClaims) * 100) 
                : 0}%
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">DDoS Share</p>
            <p className="text-lg font-semibold">
              {safeStats.totalClaims > 0 
                ? Math.round((safeStats.totalDDoS / safeStats.totalClaims) * 100) 
                : 0}%
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">Claims per Day</p>
            <p className="text-lg font-semibold">
              {timeRange !== "custom" && safeStats.totalClaims > 0
                ? Math.round(safeStats.totalClaims / (timeRange === "24h" ? 1 : timeRange === "7d" ? 7 : timeRange === "30d" ? 30 : 90))
                : "Custom"}
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">Total Threat Claims</p>
            <p className="text-2xl font-semibold">{safeStats.totalClaims.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">Total DDoS Attacks</p>
            <p className="text-2xl font-semibold">{safeStats.totalDDoS.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">Most Targeted Country</p>
            <p className="text-2xl font-semibold">
              {safeStats.mostTargetedCountry?.name || "N/A"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground">Most Targeted Industry</p>
            <p className="text-2xl font-semibold">
              {safeStats.mostTargetedIndustry?.name || "N/A"}
            </p>
          </CardContent>
        </Card>
      </div>

      {country === "all" && data.topCountries.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Top Targeted Countries</CardTitle>
            <CardDescription>Top countries by claim count.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 pt-4 lg:grid-cols-[1fr_220px]">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={data.topCountries.map(c => ({ name: c.name, value: c.count }))} layout="vertical" margin={{ left: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a3a" />
                <XAxis type="number" stroke="#9ca3af" />
                <YAxis dataKey="name" type="category" stroke="#9ca3af" width={120} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#151525",
                    border: "1px solid #2a2a3a",
                    borderRadius: "6px",
                  }}
                />
                <Bar dataKey="value" fill="#8b5cf6" radius={[0, 4, 4, 0]}>
                  <LabelList dataKey="value" position="right" fill="#9ca3af" fontSize={10} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="space-y-2 text-xs text-muted-foreground">
              {data.topCountries.map((countryItem) => {
                const percent = safeStats.totalClaims > 0 
                  ? Math.round((countryItem.count / safeStats.totalClaims) * 100) 
                  : 0
                return (
                <div key={countryItem.name} className="flex items-center justify-between">
                  <span>{countryItem.name}</span>
                    <span>{countryItem.count} · {percent}%</span>
                </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top Targeted Industries</CardTitle>
            <CardDescription>Top sectors by claim count.</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {data.topIndustries.length > 0 ? (
              <div className="flex flex-col lg:flex-row gap-6 items-center justify-center">
                <ResponsiveContainer width="100%" height={300}>
                  <RadialBarChart
                    cx="50%"
                    cy="50%"
                    innerRadius="10%"
                    outerRadius="80%"
                    barSize={15}
                    data={(() => {
                      const colors = ["#6e6ad5", "#3b82f6", "#06b6d4", "#f97316", "#ef4444"]
                      const reversedColors = [...colors].reverse()
                      const maxCount = Math.max(...data.topIndustries.map((item) => item.count))
                      const industries = data.topIndustries.map((item, index) => ({
                        name: item.name,
                        count: item.count,
                        fill: reversedColors[index % reversedColors.length],
                        value: maxCount > 0 ? (item.count / maxCount) * 100 : 0,
                        actualPercent: safeStats.totalClaims > 0 ? (item.count / safeStats.totalClaims) * 100 : 0,
                      }))
                      return industries
                    })()}
                    startAngle={0}
                    endAngle={360}
                  >
                    <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                    <RadialBar
                      dataKey="value"
                      cornerRadius={4}
                      background={{ fill: "#252440" }}
                    />
                <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length > 0) {
                          const data = payload[0].payload
                          return (
                            <div
                              style={{
                                backgroundColor: "#1D1C3A",
                                border: "1px solid #374151",
                                borderRadius: "4px",
                                padding: "8px",
                                color: "#fff",
                              }}
                            >
                              <div style={{ fontWeight: "600", marginBottom: "4px" }}>
                                {data.name}
                              </div>
                              <div style={{ color: "#9ca3af", fontSize: "12px" }}>
                                Count: {data.count}
                              </div>
                              <div style={{ color: "#9ca3af", fontSize: "12px" }}>
                                Percentage: {data.actualPercent.toFixed(1)}%
                              </div>
                            </div>
                          )
                        }
                        return null
                      }}
                    />
                  </RadialBarChart>
            </ResponsiveContainer>
                <div className="flex flex-col justify-center gap-3 min-w-[250px]">
                  {(() => {
                    const colors = ["#6e6ad5", "#3b82f6", "#06b6d4", "#f97316", "#ef4444"]
                    const reversedColors = [...colors].reverse()
                    return data.topIndustries.map((item, index) => {
                      const percent = safeStats.totalClaims > 0 ? ((item.count / safeStats.totalClaims) * 100).toFixed(1) : "0.0"
                      return (
                        <div key={index} className="flex items-center gap-3">
                          <div
                            className="w-4 h-4 rounded"
                            style={{ backgroundColor: reversedColors[index % reversedColors.length] }}
                          />
                          <div className="flex-1">
                            <div className="text-sm text-foreground">{item.name}</div>
                            <div className="text-xs text-muted-foreground">{item.count} claims</div>
                          </div>
                          <div className="text-sm font-semibold">{percent}%</div>
                        </div>
                      )
                    })
                  })()}
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground text-sm text-center py-8">No industry data available</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Attack Type Distribution</CardTitle>
            <CardDescription>Category mix based on filtered claims.</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {data.attackTypeDistribution.length > 0 ? (
              <div className="flex flex-col lg:flex-row gap-6 items-center justify-center">
                <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                    <Pie
                      data={data.attackTypeDistribution}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={false}
                      outerRadius="80%"
                      innerRadius={0}
                      fill="#8884d8"
                      dataKey="count"
                      stroke="none"
                    >
                      {data.attackTypeDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={getCategoryColor(entry.category)} stroke="none" />
                  ))}
                </Pie>
                <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length > 0) {
                          const tooltipData = payload[0].payload
                          const total = data.attackTypeDistribution.reduce((sum, item) => sum + item.count, 0)
                          const percent = total > 0 ? ((tooltipData.count / total) * 100).toFixed(1) : "0"
                          return (
                            <div
                              style={{
                                backgroundColor: "#1D1C3A",
                                border: "1px solid #374151",
                                borderRadius: "4px",
                                padding: "8px",
                                color: "#fff",
                              }}
                            >
                              <div style={{ fontWeight: "600", marginBottom: "4px" }}>
                                {tooltipData.category}
                              </div>
                              <div style={{ color: "#9ca3af", fontSize: "12px" }}>
                                Count: {tooltipData.count}
                              </div>
                              <div style={{ color: "#9ca3af", fontSize: "12px" }}>
                                Percentage: {percent}%
                              </div>
                            </div>
                          )
                        }
                        return null
                      }}
                      cursor={{ fill: "rgba(255, 255, 255, 0.1)" }}
                      allowEscapeViewBox={{ x: true, y: true }}
                />
              </PieChart>
            </ResponsiveContainer>
                <div className="flex flex-col justify-center gap-3 min-w-[250px]">
                  {(() => {
                    const total = data.attackTypeDistribution.reduce((sum, item) => sum + item.count, 0)
                    return data.attackTypeDistribution.map((entry, index) => {
                      const percent = total > 0 ? ((entry.count / total) * 100).toFixed(1) : "0.0"
                      return (
                        <div key={index} className="flex items-center gap-3">
                          <div
                            className="w-4 h-4 rounded"
                            style={{ backgroundColor: getCategoryColor(entry.category) }}
                          />
                          <div className="flex-1">
                            <div className="text-sm text-foreground">{entry.category}</div>
                            <div className="text-xs text-muted-foreground">{entry.count} claims</div>
                          </div>
                          <div className="text-sm font-semibold">{percent}%</div>
                        </div>
                      )
                    })
                  })()}
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground text-sm text-center py-8">No attack type data available</p>
            )}
          </CardContent>
        </Card>
      </div>

      {safeStats.totalRansomware > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Top Active Ransomware Groups</CardTitle>
            <CardDescription>Visible when ransomware appears in the dataset.</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {data.topRansomwareGroups.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={data.topRansomwareGroups} margin={{ top: 0, right: 5, bottom: 40, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a3a" />
                  <XAxis
                    dataKey="name"
                    angle={-45}
                    textAnchor="end"
                    height={60}
                    stroke="#9ca3af"
                    fontSize={12}
                    interval={0}
                    tick={{ fill: "#9ca3af" }}
                  />
                  <YAxis stroke="#9ca3af" width={35} />
                <Tooltip
                    contentStyle={{ backgroundColor: "#151525", border: "1px solid #2a2a3a", color: "#fff" }}
                />
                  <Bar dataKey="count" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center">
                <p className="text-muted-foreground text-sm">No ransomware groups found</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Attacks Over Time</CardTitle>
          <CardDescription>Daily or weekly trend based on selected range.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={data.attacksOverTime.map(a => ({ period: formatPeriod(a.period), count: a.count }))}>
              <defs>
                <linearGradient id="colorAttack" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.15} />
                  <stop offset="50%" stopColor="#8b5cf6" stopOpacity={0.08} />
                  <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#2a2a3a" />
              <XAxis 
                dataKey="period" 
                stroke="#9ca3af" 
                angle={-45}
                textAnchor="end"
                height={60}
                fontSize={14}
              />
              <YAxis stroke="#9ca3af" allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#151525",
                  border: "1px solid #2a2a3a",
                  borderRadius: "6px",
                }}
              />
              <Area
                type="monotone"
                dataKey="count"
                stroke="#8b5cf6"
                strokeWidth={3}
                fill="url(#colorAttack)"
                dot={{ fill: "#8b5cf6", r: 4 }}
                activeDot={{ r: 6, fill: "#fff" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
          <CardTitle>Latest Adversary Claims</CardTitle>
          <CardDescription>Snapshot for context only.</CardDescription>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/cubeintel/adversary-claims">View All Claims →</Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-3 pt-4">
          {data.latestClaims.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-4">No claims found</p>
          ) : (
            data.latestClaims.map((claim) => (
            <div key={claim.id} className="rounded-lg border border-border bg-muted/20 p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{claim.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {claim.category} · {claim.threatActor}
                  </p>
                </div>
                  <Badge variant="outline">{formatDate(claim.publishedDate)}</Badge>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span>Victim: {claim.victim || "N/A"}</span>
                  {claim.country && <span>Country: {claim.country}</span>}
              </div>
              <div className="mt-3">
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className="bg-transparent"
                    onClick={() => handleViewClaim(claim.id)}
                  >
                    View Claim
                </Button>
              </div>
            </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Claim Detail Modal */}
      {selectedClaim && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setSelectedClaim(null)}>
          <Card
            className="bg-card border-border w-full max-w-4xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex-1">
                <div className="mb-2">
                  <Badge className={getCategoryBadgeClass(selectedClaim.category)}>
                    {selectedClaim.category.toUpperCase()}
                  </Badge>
                </div>
                <CardTitle className="text-xl font-bold mb-2">
                  {selectedClaim.title}
                </CardTitle>
                <p className="text-sm text-muted-foreground">By: {selectedClaim.threatActor}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Published: {formatPublishedDate(selectedClaim.publishedDate)}
                </p>
                {selectedClaim.source && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Source: <span className="text-foreground">{selectedClaim.source.charAt(0).toUpperCase() + selectedClaim.source.slice(1)}</span>
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                onClick={() => setSelectedClaim(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-6">
              {selectedClaim.content && (
                <div>
                  <h3 className="text-sm font-medium mb-2">CLAIM CONTENT</h3>
                  <p className="text-sm whitespace-pre-wrap">{selectedClaim.content}</p>
                </div>
              )}

              <div>
                <h3 className="text-sm font-medium mb-2">VICTIM INFORMATION</h3>
                <div className="space-y-3 text-sm">
                  {selectedClaim.victimRegion && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">REGION</div>
                      <div>{selectedClaim.victimRegion}</div>
                    </div>
                  )}
                  {selectedClaim.victimIndustry && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">INDUSTRY</div>
                      <div>{selectedClaim.victimIndustry}</div>
                    </div>
                  )}
                  {selectedClaim.country && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">COUNTRY</div>
                      <div>{selectedClaim.country}</div>
                    </div>
                  )}
                  {selectedClaim.subregion && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">SUBREGION</div>
                      <div>{selectedClaim.subregion}</div>
                    </div>
                  )}
                  {selectedClaim.victimName && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">VICTIM NAME</div>
                      <div>{selectedClaim.victimName}</div>
                    </div>
                  )}
                  {selectedClaim.victimDomain && (
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground mb-1">VICTIM DOMAIN</div>
                      <div>{selectedClaim.victimDomain}</div>
                    </div>
                  )}
                </div>
              </div>

              {selectedClaim.claimUrl && (
                <div>
                  <h3 className="text-sm font-medium mb-2">CLAIM URL</h3>
                  <a
                    href={selectedClaim.claimUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary hover:underline break-all"
                  >
                    {selectedClaim.claimUrl}
                  </a>
                </div>
              )}

              {selectedClaim.tags && selectedClaim.tags.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium mb-2">TAGS</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedClaim.tags.map((tag, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {selectedClaim.imageUuids && selectedClaim.imageUuids.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-medium">SCREENSHOT</h3>
                    {selectedClaimImages.length === 0 && !loadingImages && !imageLoadError && (
                      <Button
                        onClick={handleLoadScreenshots}
                        className="text-xs"
                        size="sm"
                      >
                        Load Screenshot
                      </Button>
                    )}
                  </div>

                  {loadingImages ? (
                    <div className="w-full h-96 flex items-center justify-center bg-muted rounded-lg">
                      <Loader2 className="w-8 h-8 animate-spin text-primary" />
                    </div>
                  ) : imageLoadError ? (
                    <div className="w-full h-48 flex flex-col items-center justify-center bg-muted rounded-lg space-y-2">
                      <p className="text-sm text-destructive">{imageLoadError}</p>
                      {selectedClaimImages.length > 0 && (
                        <p className="text-xs text-muted-foreground">Partial images loaded below</p>
                      )}
                    </div>
                  ) : selectedClaimImages.length > 0 ? (
                    <div className="space-y-4">
                      {selectedClaimImages.map((imageData, index) => (
                        <div 
                          key={index} 
                          className="w-full h-96 relative rounded-lg overflow-hidden bg-muted"
                        >
                          <Image
                            src={imageData}
                            alt={`${selectedClaim.title} - Screenshot ${index + 1}`}
                            fill
                            className="object-contain"
                            unoptimized
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="w-full h-48 flex items-center justify-center bg-muted rounded-lg">
                      <p className="text-sm text-muted-foreground">Click &quot;Load Screenshot&quot; to view images</p>
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2 pt-4 border-t border-border">
                <Button
                  variant="outline"
                  onClick={() => {
                    // Edit functionality - can be implemented when API is ready
                    alert("Edit functionality coming soon")
                  }}
                  disabled={!selectedClaim.isManual || saving}
                >
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Claim
                </Button>
                <Button
                  variant="outline"
                  className="border-destructive text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => {
                    setClaimToDelete(selectedClaim)
                    setShowDeleteConfirm(true)
                  }}
                  disabled={!selectedClaim.isManual || saving}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Claim
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (selectedClaim) {
                      handleAIReport(selectedClaim)
                    }
                  }}
                  disabled={generatingReport}
                >
                  {generatingReport ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      AI Report
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && claimToDelete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Delete Claim</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Are you sure you want to delete the claim &quot;{claimToDelete.title}&quot;? This action cannot be undone.
              </p>
              <div className="flex gap-2 pt-4">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setShowDeleteConfirm(false)
                    setClaimToDelete(null)
                  }}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                  onClick={async () => {
                    if (!claimToDelete) return
                    setSaving(true)
                    try {
                      const response = await fetchWithAuth(`/api/threat/claim/${claimToDelete.id}`, {
                        method: "DELETE",
                      })
                      if (response.ok) {
                        setShowDeleteConfirm(false)
                        setClaimToDelete(null)
                        setSelectedClaim(null)
                        // Refresh data
                        fetchLandscapeData()
                      } else {
                        const errorData = await response.json()
                        alert(errorData.error || "Failed to delete claim")
                      }
                    } catch (err: any) {
                      alert(err.message || "Failed to delete claim")
                    } finally {
                      setSaving(false)
                    }
                  }}
                  disabled={saving}
                >
                  {saving ? "Deleting..." : "Delete"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* AI Report Modal */}
      {showAIReport && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[70]"
          onClick={() => {
            setShowAIReport(false)
            setAiReportData(null)
            setReportError(null)
          }}
        >
          <Card
            className="bg-card border-border w-full max-w-5xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-center justify-between border-b border-border">
              <div className="flex-1">
                <div className="flex flex-col items-center mb-4">
                  <h2 className="text-xl font-bold tracking-wider">THREAT INTELLIGENCE REPORT</h2>
                  {aiReportData && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Generated: {formatPublishedDate(aiReportData.generatedAt)}
                    </p>
                  )}
                </div>
              </div>
              <Button
                variant="ghost"
                onClick={() => {
                  setShowAIReport(false)
                  setAiReportData(null)
                  setReportError(null)
                }}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-6 p-6">
              {generatingReport ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
                  <p className="text-muted-foreground">Generating AI Report...</p>
                  <p className="text-xs text-muted-foreground mt-2">This may take a few moments</p>
                </div>
              ) : reportError ? (
                <div className="bg-destructive/10 border border-destructive rounded-lg p-4">
                  <p className="text-destructive text-sm">{reportError}</p>
                  <Button
                    variant="outline"
                    className="mt-4 border-destructive text-destructive hover:bg-destructive/10"
                    onClick={() => {
                      setReportError(null)
                      if (selectedClaim) {
                        handleAIReport(selectedClaim)
                      }
                    }}
                  >
                    Try Again
                  </Button>
                </div>
              ) : aiReportData ? (
                <>
                  {/* Claim Overview Section */}
                  <div>
                    <h3 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                      <span>📋</span> CLAIM OVERVIEW
                    </h3>
                    <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Title:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.title}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Category:</span>
                        <Badge className={getCategoryBadgeClass(aiReportData.claim.category)}>
                          {aiReportData.claim.category.toUpperCase()}
                        </Badge>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Threat Actor:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.threatActor}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Published:</span>
                        <p className="text-sm mt-1">{formatPublishedDate(aiReportData.claim.publishedDate)}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Source:</span>
                        <p className="text-sm mt-1">
                          {aiReportData.claim.source ? aiReportData.claim.source.charAt(0).toUpperCase() + aiReportData.claim.source.slice(1) : "N/A"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Victim Information Section */}
                  <div>
                    <h3 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                      <span>🎯</span> VICTIM INFORMATION
                    </h3>
                    <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Victim Name:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.victimName || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Victim Domain:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.victimDomain || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Industry:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.victimIndustry || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Region:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.victimRegion || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-muted-foreground tracking-wider">Country:</span>
                        <p className="text-sm mt-1">{aiReportData.claim.country || <span className="text-muted-foreground">N/A</span>}</p>
                      </div>
                      {aiReportData.claim.subregion && (
                        <div>
                          <span className="text-xs font-semibold text-muted-foreground tracking-wider">Subregion:</span>
                          <p className="text-sm mt-1">{aiReportData.claim.subregion}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Claim Content Section */}
                  <div>
                    <h3 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                      <span>📄</span> CLAIM CONTENT
                    </h3>
                    <div className="bg-muted/50 rounded-lg p-4">
                      <p className="text-sm whitespace-pre-wrap">{aiReportData.claim.content}</p>
                    </div>
                  </div>

                  {/* Divider */}
                  <div className="border-t border-border my-6"></div>

                  {/* AI-Powered Analysis Section */}
                  <div>
                    <h3 className="text-lg font-bold tracking-wider mb-4 flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-primary" />
                      AI-POWERED ANALYSIS
                    </h3>

                    {(() => {
                      const parsed = parseAIReport(aiReportData.report)
                      
                      return (
                        <div className="space-y-6">
                          {/* 1. Executive Summary */}
                          {parsed.executiveSummary ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>📊</span> EXECUTIVE SUMMARY
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.executiveSummary) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 2. Claim Details */}
                          {parsed.claimDetails ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>📋</span> CLAIM DETAILS
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.claimDetails) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 3. Victim Information */}
                          {parsed.victimInformation ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>🎯</span> VICTIM INFORMATION
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.victimInformation) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 4. Attack Type and Technical Highlights */}
                          {parsed.attackTypeAndTechnicalHighlights ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>⚙️</span> ATTACK TYPE AND TECHNICAL HIGHLIGHTS
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.attackTypeAndTechnicalHighlights) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 5. Assessment */}
                          {parsed.assessment ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>🔍</span> ASSESSMENT
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.assessment) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 6. Visibility */}
                          {parsed.visibility ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>👁️</span> VISIBILITY
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.visibility) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* 7. Notes and Limitations */}
                          {parsed.notesAndLimitations ? (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3 flex items-center gap-2">
                                <span>📝</span> NOTES AND LIMITATIONS
                              </h4>
                              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                                <p
                                  className="text-sm leading-relaxed whitespace-pre-wrap"
                                  dangerouslySetInnerHTML={{ __html: parseMarkdownBold(parsed.notesAndLimitations) }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {/* Fallback: If parsing fails, show raw report */}
                          {!parsed.executiveSummary && !parsed.claimDetails && !parsed.victimInformation && !parsed.attackTypeAndTechnicalHighlights && !parsed.assessment && !parsed.visibility && !parsed.notesAndLimitations && (
                            <div>
                              <h4 className="text-sm font-medium tracking-wider mb-3">AI ANALYSIS</h4>
                              <div className="bg-muted/50 rounded-lg p-4">
                                <p className="text-sm whitespace-pre-wrap leading-relaxed">{aiReportData.report}</p>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })()}
                  </div>
                </>
              ) : null}
            </CardContent>
          </Card>
        </div>
      )}

      <div className="print-only hidden">
        <Card className="border border-border">
          <CardHeader>
            <CardTitle>Threat Landscape Report</CardTitle>
            <CardDescription>Generated from filtered adversary claims.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>Total Claims: {safeStats.totalClaims}</p>
            <p>Total DDoS Attacks: {data.stats.totalDDoS}</p>
            <p>Most Targeted Country: {safeStats.mostTargetedCountry?.name || "N/A"}</p>
            <p>Most Targeted Industry: {safeStats.mostTargetedIndustry?.name || "N/A"}</p>
            <p>Top Category: {data.attackTypeDistribution.length > 0 ? data.attackTypeDistribution[0].category : "N/A"}</p>
            <p>Ransomware Share: {safeStats.totalClaims > 0 ? Math.round((safeStats.totalRansomware / safeStats.totalClaims) * 100) : 0}%</p>
            <p>DDoS Share: {safeStats.totalClaims > 0 ? Math.round((data.stats.totalDDoS / safeStats.totalClaims) * 100) : 0}%</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
