"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import { buildDashboardLink } from "@/lib/dashboard-links"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useThreats, type Incident } from "@/hooks/use-threats"
import {
  Tooltip as UiTooltip,
  TooltipContent as UiTooltipContent,
  TooltipTrigger as UiTooltipTrigger,
} from "@/components/ui/tooltip"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useToast } from "@/components/ui/use-toast"
import { useOrganizations } from "@/hooks/use-organizations"
import {
  Activity,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  Eye,
  Globe,
  Layers,
  Link2,
  Loader2,
  PieChart as PieChartIcon,
  Rocket,
  Shield,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UserRound,
  XCircle,
} from "lucide-react"
import {
  BrandThreatPulse,
  ThreatComposition,
  ActivityTracker,
  AIInsights,
  LatestIncidents,
  LeakBreakdown,
  DetectionBreakdown,
  MTTRGauge,
} from "@/components/cubex-dashboard"
import { useLeakCounts } from "@/hooks/use-leak-counts"
import {
  Area,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "@/components/charts/dynamic-charts"
// Type distribution chart colors (categories mapped from incident.type)
const typeDistributionColors: Record<string, string> = {
  "Social Media": "#8b5cf6",
  "Data Exposure": "#7c6ae6",
  "Malicious Sites": "#a855f7",
  "Other Incidents": "#94a3b8",
}

const severityBadge = (severity: string) => {
  if (severity === "High") return "bg-rose-400"
  if (severity === "Medium") return "bg-amber-400"
  return "bg-emerald-400"
}

type DateFilterMode = "last24" | "last7" | "last30" | "custom"

export default function CubeXDashboardPage() {
  const router = useRouter()
  const { theme } = useTheme()
  const { toast } = useToast()
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const { incidents, isLoading } = useThreats()
  const leakCounts = useLeakCounts()
  const [mounted, setMounted] = useState(false)
  const [isAISummaryOpen, setIsAISummaryOpen] = useState(false)
  const [aiSummary, setAiSummary] = useState<string>("")
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false)
  const [currentStep, setCurrentStep] = useState(0)
  const [typeDistributionActiveIndex, setTypeDistributionActiveIndex] = useState<number | null>(null)
  const [mobileStatus, setMobileStatus] = useState("Awaiting Feedback")
  const [mobileTypeCategory, setMobileTypeCategory] = useState("Social Media")
  const [visibleSeries, setVisibleSeries] = useState({
    takedownCompleted: true,
    awaiting: true,
    wip: true,
    closed: true,
  })
  const [dateFilterMode, setDateFilterMode] = useState<DateFilterMode>("last30")
  const [customStartDate, setCustomStartDate] = useState("")
  const [customEndDate, setCustomEndDate] = useState("")

  // Track client-side mount to prevent hydration mismatches
  useEffect(() => {
    setMounted(true)
  }, [])
  // Compute CSS variable values for tooltip to work correctly in portals (especially light theme)
  // Only needed for light theme; other themes work with CSS variables
  const tooltipStyles = useMemo(() => {
    if (theme !== "cyber-light" || typeof document === "undefined") {
      return { backgroundColor: "", color: "", borderColor: "" }
    }

    // For light theme, compute actual color values since CSS variables don't work in Recharts portals
    const tempEl = document.createElement("div")
    tempEl.className = "cyber-light"
    tempEl.style.cssText = 
      "position:absolute;visibility:hidden;pointer-events:none;width:1px;height:1px;" +
      "background-color:var(--foreground);color:var(--background);border-color:var(--border)"
    document.body.appendChild(tempEl)

    // Force reflow to ensure styles are computed
    void tempEl.offsetHeight

    const computedStyle = getComputedStyle(tempEl)
    const bgColor = computedStyle.backgroundColor
    const textColor = computedStyle.color
    const borderColor = computedStyle.borderColor

    document.body.removeChild(tempEl)

    // Return computed values if valid, otherwise fallback to white text
    if (bgColor && textColor && bgColor !== "rgba(0, 0, 0, 0)" && textColor !== "rgba(0, 0, 0, 0)") {
      return {
        backgroundColor: bgColor,
        color: textColor,
        borderColor: borderColor || "transparent",
      }
    }

    return {
      backgroundColor: "",
      color: "#ffffff",
      borderColor: "",
    }
  }, [theme])

  // Filter incidents based on date filter
  const filteredIncidents = useMemo(() => {
    const now = new Date()
    const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
    const endOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999)

    let dateThreshold: Date | null = null
    let customStart: Date | null = null
    let customEnd: Date | null = null

    if (dateFilterMode === "last24") {
      const date = new Date(now)
      date.setHours(now.getHours() - 24)
      dateThreshold = date
    } else if (dateFilterMode === "last7") {
      const date = new Date(now)
      date.setDate(now.getDate() - 7)
      dateThreshold = startOfDay(date)
    } else if (dateFilterMode === "last30") {
      const date = new Date(now)
      date.setDate(now.getDate() - 30)
      dateThreshold = startOfDay(date)
    } else if (dateFilterMode === "custom") {
      if (customStartDate) {
        // Parse date string (YYYY-MM-DD) and create date in local timezone
        const [year, month, day] = customStartDate.split('-').map(Number)
        customStart = startOfDay(new Date(year, month - 1, day))
      }
      if (customEndDate) {
        // Parse date string (YYYY-MM-DD) and create date in local timezone
        const [year, month, day] = customEndDate.split('-').map(Number)
        customEnd = endOfDay(new Date(year, month - 1, day))
      }
    }

    return incidents.filter((incident) => {
      const incidentDate = new Date(incident.added)
      
      // Check if date is valid
      if (isNaN(incidentDate.getTime())) {
        return false
      }
      
      // Normalize incident date to start of day for consistent comparison
      const incidentDateStart = startOfDay(incidentDate)
      
      if (dateFilterMode === "custom") {
        // For custom range, require at least one date to be set
        // If both are set, filter between them (inclusive)
        // If only one is set, use that as the boundary
        if (customStart && customEnd) {
          return incidentDateStart >= customStart && incidentDateStart <= customEnd
        } else if (customStart) {
          return incidentDateStart >= customStart
        } else if (customEnd) {
          return incidentDateStart <= customEnd
        }
        // If neither date is set, don't filter (show all)
        return true
      } else if (dateThreshold) {
        return incidentDate >= dateThreshold
      }
      
      return true // No filter
    })
  }, [incidents, dateFilterMode, customStartDate, customEndDate])

  // Calculate stats from filtered incidents
  const totalIncidents = filteredIncidents.length
  const criticalSeverityCount = filteredIncidents.filter((incident) => incident.severity === "Critical").length
  
  // Calculate status breakdown
  const statusCards = useMemo(
    () => {
      const takedownCompleted = filteredIncidents.filter((inc) => inc.status === "Takedown Completed").length
      const awaitingFeedback = filteredIncidents.filter((inc) => inc.status === "Awaiting Feedback").length
      const workInProgress = filteredIncidents.filter((inc) => inc.status === "Work In Progress").length
      const closed = filteredIncidents.filter((inc) => inc.status === "Closed").length
      
      return [
        {
          label: "Takedown Completed",
          value: takedownCompleted,
          tone: "text-emerald-300",
          trend: "up",
        },
        {
          label: "Awaiting Feedback",
          value: awaitingFeedback,
          tone: "text-amber-300",
          trend: "up",
          pulse: awaitingFeedback > 0,
        },
        {
          label: "Work In Progress",
          value: workInProgress,
          tone: "text-blue-300",
          trend: "down",
        },
        {
          label: "Closed",
          value: closed,
          tone: "text-slate-200",
          trend: "down",
        },
      ]
    },
    [filteredIncidents],
  )

  // Calculate type distribution (group incident.type into categories)
  const typeDistribution = useMemo(() => {
    const typeCounts: Record<string, number> = {}
    filteredIncidents.forEach((incident) => {
      const type = incident.type || "Other"
      typeCounts[type] = (typeCounts[type] || 0) + 1
    })

    const total = filteredIncidents.length
    if (total === 0) {
      return [
        { name: "No Data", value: 100, count: 0, color: "#94a3b8" },
      ]
    }

    // Group incident types into categories
    const categorized: Record<string, number> = {
      "Social Media": 0,
      "Data Exposure": 0,
      "Malicious Sites": 0,
      "Other Incidents": 0,
    }

    Object.entries(typeCounts).forEach(([type, count]) => {
      const lowerType = type.toLowerCase()
      if (lowerType.includes("social") || lowerType.includes("brand") || lowerType.includes("vvip") ||
          lowerType.includes("google-ad") || lowerType.includes("social-media-ad")) {
        categorized["Social Media"] += count
      } else if (lowerType.includes("exposed") || lowerType.includes("exposure") || lowerType.includes("leak") ||
                 lowerType.includes("data")) {
        categorized["Data Exposure"] += count
      } else if (lowerType.includes("phishing") || lowerType.includes("malicious") || lowerType.includes("bogus") ||
                 lowerType.includes("clone") || lowerType.includes("redirect") || lowerType.includes("fraud")) {
        categorized["Malicious Sites"] += count
      } else {
        categorized["Other Incidents"] += count
      }
    })

    return Object.entries(categorized)
      .filter(([_, count]) => count > 0)
      .map(([name, count]) => ({
        name,
        value: Math.round((count / total) * 100 * 10) / 10,
        count,
        color: typeDistributionColors[name] || "#94a3b8",
      }))
      .sort((a, b) => b.count - a.count)
  }, [filteredIncidents])

  // Same data as typeDistribution but keyed for AI summary API (keeps existing API contract)
  const platformDistribution = useMemo(
    () =>
      typeDistribution.reduce((acc, item) => {
        acc[item.name] = item.count
        return acc
      }, {} as Record<string, number>),
    [typeDistribution],
  )

  // Calculate monitored breakdown by type (only for "Awaiting Feedback" status)
  const monitoredBreakdown = useMemo(() => {
    // Filter only incidents with "Awaiting Feedback" status
    const awaitingFeedbackIncidents = filteredIncidents.filter((inc) => inc.status === "Awaiting Feedback")
    
    const typeCounts: Record<string, number> = {}
    awaitingFeedbackIncidents.forEach((incident) => {
      const type = incident.type || "Other"
      typeCounts[type] = (typeCounts[type] || 0) + 1
    })

    return [
      { label: "Phishing", value: typeCounts["Phishing"] || typeCounts["phishing"] || 0 },
      { label: "Impersonation", value: typeCounts["Impersonation"] || typeCounts["impersonation"] || typeCounts["Brand Impersonation"] || 0 },
      { label: "Fake Apps", value: typeCounts["Fake Apps"] || typeCounts["fake-apps"] || 0 },
      { label: "Rogue Ads", value: typeCounts["Rogue Ads"] || typeCounts["rogue-ads"] || 0 },
      { label: "Fraud Pages", value: typeCounts["Fraud Pages"] || typeCounts["fraud-page"] || 0 },
      { label: "Leaked Docs", value: typeCounts["Leaked Docs"] || typeCounts["leaked-docs"] || 0 },
    ]
  }, [filteredIncidents])

  // Calculate activity tracker (based on date filter, grouped by date)
  // Only tracks the 4 statuses: "Awaiting Feedback", "Work In Progress", "Takedown Completed", "Closed"
  const activityTrackerData = useMemo(() => {
    // Filter incidents based on date filter and only include the 4 valid statuses
    const validStatuses = ["Awaiting Feedback", "Work In Progress", "Takedown Completed", "Closed"]
    const recentIncidents = filteredIncidents.filter((incident) => {
      return validStatuses.includes(incident.status)
    })

    // Group by date and status
    const dateGroups: Record<string, { awaiting: number; wip: number; takedownCompleted: number; closed: number }> = {}
    
    recentIncidents.forEach((incident) => {
      const date = new Date(incident.added)
      const dateKey = date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
      
      if (!dateGroups[dateKey]) {
        dateGroups[dateKey] = { awaiting: 0, wip: 0, takedownCompleted: 0, closed: 0 }
      }

      const status = incident.status
      if (status === "Takedown Completed") {
        dateGroups[dateKey].takedownCompleted++
      } else if (status === "Awaiting Feedback") {
        dateGroups[dateKey].awaiting++
      } else if (status === "Work In Progress") {
        dateGroups[dateKey].wip++
      } else if (status === "Closed") {
        dateGroups[dateKey].closed++
      }
    })

    // Convert to array and sort by date
    return Object.entries(dateGroups)
      .map(([date, counts]) => ({
        date,
        awaiting: counts.awaiting,
        wip: counts.wip,
        takedownCompleted: counts.takedownCompleted,
        closed: counts.closed,
      }))
      .sort((a, b) => {
        // Parse dates for proper sorting
        const dateA = new Date(a.date + " " + new Date().getFullYear())
        const dateB = new Date(b.date + " " + new Date().getFullYear())
        return dateA.getTime() - dateB.getTime()
      })
      .slice(-5) // Last 5 data points
  }, [filteredIncidents])

  // Calculate latest incidents (most recently modified)
  const latestIncidents = useMemo(() => {
    return filteredIncidents
      .sort((a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime())
      .slice(0, 3)
      .map((incident) => ({
        id: incident.id,
        url: incident.url,
        date: new Date(incident.added).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }),
        type: incident.type.toLowerCase().replace(/\s+/g, "-"),
        severity: incident.severity,
        status: incident.status,
      }))
  }, [filteredIncidents])

  // Calculate active monitoring count (only incidents with "Awaiting Feedback" status)
  const monitoredIncidents = useMemo(() => {
    return filteredIncidents.filter((inc) => inc.status === "Awaiting Feedback").length
  }, [filteredIncidents])

  const animatedTotalIncidents = useCountUp(totalIncidents)
  const animatedMonitoredIncidents = useCountUp(monitoredIncidents)

  // Chart configuration constants
  const lineConfig = useMemo(
    () => [
      {
        dataKey: "takedownCompleted",
        name: "Takedown Completed",
        stroke: "#22c55e",
        gradientId: "gradientTakedownCompleted",
        status: "Takedown Completed",
      },
      {
        dataKey: "awaiting",
        name: "Awaiting Feedback",
        stroke: "#f59e0b",
        gradientId: "gradientAwaiting",
        status: "Awaiting Feedback",
      },
      {
        dataKey: "wip",
        name: "Work In Progress",
        stroke: "#3b82f6",
        gradientId: "gradientWip",
        status: "Work In Progress",
      },
      {
        dataKey: "closed",
        name: "Closed",
        stroke: "#94a3b8",
        gradientId: "gradientClosed",
        status: "Closed",
      },
    ],
    [],
  )

  const statusMap = useMemo(
    () => ({
      takedownCompleted: "Takedown Completed",
      awaiting: "Awaiting Feedback",
      wip: "Work In Progress",
      closed: "Closed",
    }),
    [],
  )

  const takedownCompletedCount = statusCards.find((status) => status.label === "Takedown Completed")?.value ?? 0

  // Calculate date range for links based on date filter
  // Only calculate after mount to prevent hydration mismatches
  const { fromDate, toDate } = useMemo(() => {
    if (!mounted) {
      // Return stable default values during SSR
      const defaultTo = new Date()
      const defaultFrom = new Date()
      defaultFrom.setDate(defaultTo.getDate() - 30)
      return {
        fromDate: defaultFrom.toISOString().slice(0, 10),
        toDate: defaultTo.toISOString().slice(0, 10),
      }
    }

    const now = new Date()
    const format = (date: Date) => date.toISOString().slice(0, 10)
    
    if (dateFilterMode === "custom") {
      return {
        fromDate: customStartDate || format(new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)),
        toDate: customEndDate || format(now),
      }
    } else if (dateFilterMode === "last24") {
      const from = new Date(now)
      from.setHours(now.getHours() - 24)
      return { fromDate: format(from), toDate: format(now) }
    } else if (dateFilterMode === "last7") {
      const from = new Date(now)
      from.setDate(now.getDate() - 7)
      return { fromDate: format(from), toDate: format(now) }
    } else {
      // last30 (default)
      const from = new Date(now)
      from.setDate(now.getDate() - 30)
      return { fromDate: format(from), toDate: format(now) }
    }
  }, [mounted, dateFilterMode, customStartDate, customEndDate])

  const baseLinkParams = useMemo(
    () => ({
      // Only include orgIds after mount to prevent hydration mismatch
      orgIds: mounted ? selectedOrganizations : [],
      from: fromDate,
      to: toDate,
    }),
    [mounted, fromDate, selectedOrganizations, toDate],
  )

  const threatHubBaseLink = useMemo(
    () => buildDashboardLink({ page: "threat-hub", ...baseLinkParams }),
    [baseLinkParams],
  )

  // Pulse metrics for Brand Threat Pulse (orbiting pills)
  const highSeverityCount = filteredIncidents.filter((i) => i.severity === "High").length
  const pulseMetrics = useMemo(
    () => [
      {
        label: "Awaiting Feedback",
        value: statusCards.find((s) => s.label === "Awaiting Feedback")?.value ?? 0,
        angle: 0,
        glowColor: "oklch(0.7 0.15 45)",
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, status: "Awaiting Feedback" }),
      },
      {
        label: "High Severity",
        value: highSeverityCount,
        angle: 45,
        glowColor: "oklch(0.6 0.2 25)",
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, severity: "High" }),
      },
      {
        label: "Takedown Completed",
        value: takedownCompletedCount,
        angle: 90,
        glowColor: "oklch(0.65 0.15 150)",
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, status: "Takedown Completed" }),
      },
      {
        label: "Closed Incidents",
        value: statusCards.find((s) => s.label === "Closed")?.value ?? 0,
        angle: 135,
        glowColor: "oklch(0.7 0.08 285)",
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, status: "Closed" }),
      },
      {
        label: "In Progress",
        value: statusCards.find((s) => s.label === "Work In Progress")?.value ?? 0,
        angle: 180,
        glowColor: "oklch(0.65 0.2 200)",
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, status: "Work In Progress" }),
      },
      {
        label: "Critical Severity",
        value: criticalSeverityCount,
        angle: 225,
        glowColor: "oklch(0.55 0.18 15)",
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, severity: "Critical" }),
      },
      {
        label: "Total Incidents",
        value: totalIncidents,
        angle: 270,
        radius: 310,
        glowColor: "oklch(0.8 0.12 285)",
        href: threatHubBaseLink,
      },
      {
        label: "Active Monitoring",
        value: monitoredIncidents,
        angle: 315,
        glowColor: "oklch(0.85 0.2 85)",
        href: threatHubBaseLink,
      },
    ],
    [
      baseLinkParams,
      criticalSeverityCount,
      highSeverityCount,
      monitoredIncidents,
      statusCards,
      takedownCompletedCount,
      threatHubBaseLink,
      totalIncidents,
    ],
  )

  // Activity by month (last 3 months) for Activity Tracker bar chart
  const activityCountsByMonth = useMemo(() => {
    const now = new Date()
    const months: { month: string; count: number }[] = []
    for (let i = 2; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const monthKey = d.toLocaleDateString("en-US", { month: "short" })
      const nextMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0)
      const count = filteredIncidents.filter((inc) => {
        const added = new Date(inc.added)
        return added >= d && added <= nextMonth
      }).length
      months.push({ month: monthKey, count })
    }
    return months
  }, [filteredIncidents])

  // Threat composition (horizontal bars) from type distribution
  const threatCompositionItems = useMemo(
    () =>
      typeDistribution
        .filter((item) => item.name !== "No Data")
        .map((item) => ({
          name: item.name,
          value: item.count,
          color: item.color,
          glowColor: item.color,
        })),
    [typeDistribution],
  )

  // Get selected organization name
  const selectedOrgName = useMemo(() => {
    if (selectedOrganizations.length === 1) {
      const org = organizations.find((o) => o.id === selectedOrganizations[0])
      return org?.name || null
    }
    return null
  }, [selectedOrganizations, organizations])

  // Loading steps for AI summary generation
  const loadingSteps = [
    { icon: Database, text: "Analyzing dashboard data...", color: "text-blue-400" },
    { icon: Rocket, text: "Processing with AI...", color: "text-yellow-400" },
    { icon: Sparkles, text: "Generating summary...", color: "text-purple-400" },
    { icon: CheckCircle2, text: "Finalizing...", color: "text-green-400" },
  ]

  // Generate AI Summary function
  const generateAISummary = useCallback(async () => {
    if (!filteredIncidents || filteredIncidents.length === 0) {
      toast({
        title: "Error",
        description: "No dashboard data available to generate summary",
        variant: "destructive",
      })
      return
    }

    // Open modal immediately
    setIsAISummaryOpen(true)
    setIsGeneratingSummary(true)
    setAiSummary("")
    setCurrentStep(0)

    try {
      // Prepare dashboard data for API
      const dashboardData = {
        totalIncidents: filteredIncidents.length,
        statusBreakdown: {
          "Takedown Completed": statusCards.find((s) => s.label === "Takedown Completed")?.value || 0,
          "Work In Progress": statusCards.find((s) => s.label === "Work In Progress")?.value || 0,
          "Awaiting Feedback": statusCards.find((s) => s.label === "Awaiting Feedback")?.value || 0,
          "Closed": statusCards.find((s) => s.label === "Closed")?.value || 0,
        },
        platformDistribution,
        monitoredIncidents: {
          total: monitoredIncidents,
          breakdown: monitoredBreakdown.reduce((acc, item) => {
            acc[item.label] = item.value
            return acc
          }, {} as Record<string, number>),
        },
        severityDistribution: {
          critical: criticalSeverityCount,
          high: filteredIncidents.filter((inc) => inc.severity === "High").length,
          medium: filteredIncidents.filter((inc) => inc.severity === "Medium").length,
          low: filteredIncidents.filter((inc) => inc.severity === "Low").length,
        },
      }

      // Step 1: Analyzing dashboard data
      setCurrentStep(0)
      await new Promise((resolve) => setTimeout(resolve, 500))

      // Step 2: Processing with AI
      setCurrentStep(1)
      await new Promise((resolve) => setTimeout(resolve, 300))

      const response = await fetch("/api/dashboard/ai-summary", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          dashboardData,
          brandName: selectedOrgName || "Organization",
          periodStart: fromDate,
          periodEnd: toDate,
        }),
      })

      // Step 3: Generating summary
      setCurrentStep(2)
      await new Promise((resolve) => setTimeout(resolve, 200))

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Failed to generate summary" }))
        throw new Error(errorData.error || "Failed to generate summary")
      }

      const data = await response.json()

      // Step 4: Finalizing
      setCurrentStep(3)
      await new Promise((resolve) => setTimeout(resolve, 300))

      setAiSummary(data.summary || "No summary generated")
    } catch (err: any) {
      console.error("AI Summary generation error:", err)
      toast({
        title: "Error",
        description: err.message || "Failed to generate AI summary",
        variant: "destructive",
      })
      setIsAISummaryOpen(false)
    } finally {
      setIsGeneratingSummary(false)
      setCurrentStep(0)
    }
  }, [filteredIncidents, statusCards, platformDistribution, typeDistribution, monitoredIncidents, monitoredBreakdown, criticalSeverityCount, selectedOrgName, fromDate, toDate, toast])

  const kpiCards = useMemo(
    () => [
      {
        label: "Total Incidents",
        value: animatedTotalIncidents,
        subtext: "Real-time load: Stable",
        chip: "Moderate",
        trend: "+6%",
        icon: AlertTriangle,
        href: threatHubBaseLink,
      },
      {
        label: "Active Monitoring",
        value: animatedMonitoredIncidents,
        subtext: "Across live categories",
        trend: "+3%",
        icon: Eye,
        href: threatHubBaseLink,
      },
      {
        label: "Critical Severity",
        value: criticalSeverityCount,
        subtext: "Critical attention",
        trend: "-2%",
        icon: ShieldAlert,
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, severity: "Critical" }),
      },
      {
        label: "Takedown Completed",
        value: takedownCompletedCount,
        subtext: "Resolved in last 30 days",
        trend: "+1%",
        icon: CheckCircle2,
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, status: "Takedown Completed" }),
      },
    ],
    [
      animatedMonitoredIncidents,
      animatedTotalIncidents,
      baseLinkParams,
      criticalSeverityCount,
      takedownCompletedCount,
      threatHubBaseLink,
    ],
  )

  const latestForList = useMemo(
    () =>
      filteredIncidents
        .sort((a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime())
        .slice(0, 4)
        .map((inc) => ({ id: inc.id, url: inc.url, severity: inc.severity })),
    [filteredIncidents],
  )

  return (
    <div className="cubex-dashboard-content starfield min-h-screen">
      <div className="relative z-0 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold text-balance">DRP Dashboard</h1>
              <Badge variant="secondary">Brand Protection</Badge>
            </div>
            <p className="mt-1 text-muted-foreground">
              Central overview of all brand-related threats identified across the internet.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={dateFilterMode}
              onValueChange={(value) => setDateFilterMode(value as DateFilterMode)}
            >
              <SelectTrigger className="h-9 min-w-[160px] bg-transparent">
                <Calendar className="mr-2 h-4 w-4" />
                <SelectValue placeholder="Select date range">
                  {dateFilterMode === "last24" && "Last 24 hours"}
                  {dateFilterMode === "last7" && "Last 7 days"}
                  {dateFilterMode === "last30" && "Last 30 days"}
                  {dateFilterMode === "custom" && "Custom range"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="last24">Last 24 hours</SelectItem>
                <SelectItem value="last7">Last 7 days</SelectItem>
                <SelectItem value="last30">Last 30 days</SelectItem>
                <SelectItem value="custom">Custom range</SelectItem>
              </SelectContent>
            </Select>
            {dateFilterMode === "custom" && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">From</span>
                  <Input
                    type="date"
                    value={customStartDate}
                    onChange={(event) => setCustomStartDate(event.target.value)}
                    className="h-9 w-[160px]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">To</span>
                  <Input
                    type="date"
                    value={customEndDate}
                    onChange={(event) => setCustomEndDate(event.target.value)}
                    className="h-9 w-[160px]"
                  />
                </div>
              </div>
            )}
            <Button
              size="sm"
              onClick={generateAISummary}
              disabled={isGeneratingSummary || filteredIncidents.length === 0}
            >
              {isGeneratingSummary ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  AI Summary
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Three column layout: Left | Center (Pulse) | Right — percentage widths with min/max */}
        {/* Four corner cards share same size: equal width (from grid columns) and equal height (flex-1 split 50/50) */}
        <div className="grid grid-cols-1 gap-6 items-stretch lg:min-h-[72vh] lg:grid-cols-[minmax(320px,26%)_1fr_minmax(320px,26%)]">
          <div className="flex flex-col gap-5 order-2 lg:order-1 w-full min-w-0 lg:min-w-[320px] lg:min-h-0">
            <div className="w-full min-w-0 lg:min-w-[320px] max-w-full min-h-[260px] flex-1 min-h-0 rounded-lg overflow-hidden">
              <ThreatComposition items={threatCompositionItems} baseLinkParams={baseLinkParams} />
            </div>
            <div className="w-full min-w-0 lg:min-w-[320px] max-w-full min-h-[260px] flex-1 min-h-0 rounded-lg overflow-hidden">
              <ActivityTracker countsByMonth={activityCountsByMonth} />
            </div>
          </div>

          <div className="flex flex-col items-center justify-center min-h-[420px] max-h-[80vh] order-1 lg:order-2 w-full min-w-0">
            <div className="w-full h-full min-h-[400px] max-h-[70vh] flex items-center justify-center">
              <BrandThreatPulse metrics={pulseMetrics} />
            </div>
          </div>

          <div className="flex flex-col gap-5 order-3 w-full min-w-0 lg:min-w-[320px] lg:min-h-0">
            <div className="w-full min-w-0 lg:min-w-[320px] max-w-full min-h-[260px] flex-1 min-h-0 rounded-lg overflow-hidden">
              <AIInsights
                insightText={
                  aiSummary ||
                  "Increase in impersonation activity detected over the last 7 days. Generate a full AI summary for detailed analysis."
                }
                sparklineData={activityCountsByMonth.map((m) => m.count)}
                onGenerateSummary={generateAISummary}
                isGenerating={isGeneratingSummary}
              />
            </div>
            <div className="w-full min-w-0 lg:min-w-[320px] max-w-full min-h-[260px] flex-1 min-h-0 rounded-lg overflow-hidden">
              <DetectionBreakdown />
            </div>
          </div>
        </div>

        {/* Bottom row: Leak Breakdown | MTTR | Latest Incidents */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 items-stretch">
          <LeakBreakdown data={leakCounts.data} isLoading={leakCounts.isLoading} />
          <MTTRGauge />
          <LatestIncidents
            incidents={latestForList}
            viewAllHref={threatHubBaseLink}
            baseLinkParams={baseLinkParams}
          />
        </div>
      </div>

      <div className="hidden">
        <Card>
          <CardHeader className="border-b border-border/60">
            <CardTitle className="flex items-center gap-2">
              <PieChartIcon className="h-4 w-4 text-primary" />
              Type Distribution (legacy)
            </CardTitle>
            <CardDescription>Share of incidents by type.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 pt-4 md:grid-cols-[1.1fr_0.9fr]">
            <div className="md:hidden">
              <Select
                value={mobileTypeCategory}
                onValueChange={(value) => {
                  setMobileTypeCategory(value)
                  router.push(
                    buildDashboardLink({
                      page: "threat-hub",
                      ...baseLinkParams,
                      category: value,
                    }),
                  )
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {typeDistribution.map((item) => (
                    <SelectItem key={item.name} value={item.name}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-3 text-sm">
              {typeDistribution.map((item) => (
                <UiTooltip key={item.name}>
                  <UiTooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => {
                        router.push(
                          buildDashboardLink({
                            page: "threat-hub",
                            ...baseLinkParams,
                            category: item.name,
                          }),
                        )
                      }}
                      className="hidden w-full items-center justify-between rounded-md px-1 py-1 text-left transition hover:bg-muted/20 md:flex"
                    >
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="flex items-center gap-2">
                          {item.name === "Social Media" && <UserRound className="h-3.5 w-3.5" />}
                          {item.name === "Data Exposure" && <Database className="h-3.5 w-3.5" />}
                          {item.name === "Malicious Sites" && <Globe className="h-3.5 w-3.5" />}
                          {item.name === "Other Incidents" && <Layers className="h-3.5 w-3.5" />}
                          {item.name}
                        </span>
                      </div>
                      <span className="ml-auto flex items-center gap-4 text-muted-foreground">
                        <span>{item.count}</span>
                        <span>{item.value}%</span>
                      </span>
                    </button>
                  </UiTooltipTrigger>
                  <UiTooltipContent side="left">View in Threat Hub</UiTooltipContent>
                </UiTooltip>
              ))}
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie
                  data={typeDistribution}
                  dataKey="value"
                  innerRadius={45}
                  outerRadius={70}
                  onMouseLeave={() => setTypeDistributionActiveIndex(null)}
                  onMouseEnter={(_, index) => setTypeDistributionActiveIndex(index)}
                  onClick={(_, index) => {
                    const entry = typeDistribution[index]
                    if (!entry) return
                    router.push(
                      buildDashboardLink({
                        page: "threat-hub",
                        ...baseLinkParams,
                        category: entry.name,
                      }),
                    )
                  }}
                >
                  {typeDistribution.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={entry.color}
                      opacity={typeDistributionActiveIndex === null || typeDistributionActiveIndex === index ? 1 : 0.3}
                      stroke={typeDistributionActiveIndex === index ? "#8b5cf6" : "transparent"}
                      strokeWidth={typeDistributionActiveIndex === index ? 2 : 0}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipStyles.backgroundColor || "var(--foreground)",
                    color: tooltipStyles.color || "var(--background)",
                    border: tooltipStyles.borderColor 
                      ? `1px solid ${tooltipStyles.borderColor}` 
                      : "1px solid var(--border)",
                    borderRadius: "6px",
                    padding: "6px 12px",
                    fontSize: "12px",
                  }}
                  wrapperStyle={tooltipStyles.color ? { color: tooltipStyles.color } : undefined}
                  itemStyle={tooltipStyles.color ? { color: tooltipStyles.color } : undefined}
                  labelStyle={tooltipStyles.color ? { color: tooltipStyles.color } : undefined}
                  formatter={(value: number, _name, payload) => {
                    const count = payload?.payload?.count ?? 0
                    return [`${value}% (${count})`, "Share"]
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border/60">
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-primary" />
              Monitoring Overview
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <UiTooltip>
              <UiTooltipTrigger asChild>
                <Link
                  href={threatHubBaseLink}
                  className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-4 py-3 transition hover:border-border/90"
                >
                  <div>
                    <p className="text-xs text-muted-foreground">Active Monitoring</p>
                    <p className="text-2xl font-semibold text-foreground">{animatedMonitoredIncidents}</p>
                  </div>
                  <Shield className="h-5 w-5 text-muted-foreground" />
                </Link>
              </UiTooltipTrigger>
              <UiTooltipContent side="top">View in Threat Hub</UiTooltipContent>
            </UiTooltip>
            <div className="space-y-2 text-xs">
              {monitoredBreakdown.map((item) => (
                <UiTooltip key={item.label}>
                  <UiTooltipTrigger asChild>
                    <Link
                      href={buildDashboardLink({
                        page: "workspace",
                        ...baseLinkParams,
                        category: item.label,
                      })}
                      className="group flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-3 py-2 transition hover:border-border/90"
                    >
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <span className="h-2 w-2 rounded-full bg-primary/60" />
                        {item.label}
                      </span>
                      <span className="flex items-center gap-2 text-muted-foreground">
                        {item.value}
                        <ChevronRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
                      </span>
                    </Link>
                  </UiTooltipTrigger>
                  <UiTooltipContent side="right">View in Workspace</UiTooltipContent>
                </UiTooltip>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="hidden" aria-hidden="true">
      <Card>
        <CardHeader className="border-b border-border/60">
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            Activity Tracker (legacy)
          </CardTitle>
          <CardDescription>Status movement over the last 30 days.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="mb-3 flex md:hidden">
            <Select
              value={mobileStatus}
              onValueChange={(value) => {
                setMobileStatus(value)
                router.push(
                  buildDashboardLink({
                    page: "threat-hub",
                    ...baseLinkParams,
                    status: value,
                  }),
                )
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                {["Awaiting Feedback", "Work In Progress", "Takedown Completed", "Closed"].map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart
              data={activityTrackerData}
              margin={{ top: 5, right: 5, left: 5, bottom: 5 }}
            >
              <defs>
                <linearGradient id="gradientTakedownCompleted" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22c55e" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradientAwaiting" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradientWip" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradientClosed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#94a3b8" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#94a3b8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
              <XAxis dataKey="date" stroke="var(--muted-foreground)" />
              <YAxis stroke="var(--muted-foreground)" />
              <Tooltip
                contentStyle={{
                  backgroundColor: tooltipStyles.backgroundColor || "var(--foreground)",
                  color: tooltipStyles.color || "var(--background)",
                  border: tooltipStyles.borderColor 
                    ? `1px solid ${tooltipStyles.borderColor}` 
                    : "1px solid var(--border)",
                  borderRadius: "8px",
                }}
                wrapperStyle={tooltipStyles.color ? { color: tooltipStyles.color } : undefined}
                itemStyle={tooltipStyles.color ? { color: tooltipStyles.color } : undefined}
                labelStyle={tooltipStyles.color ? { color: tooltipStyles.color } : undefined}
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null
                  
                  // Filter payload to only show Line components (exclude Area components)
                  // Area components don't have a 'name' property, only Line components do
                  const filteredPayload = payload.filter((item) => {
                    // Only include items that have a name matching our lineConfig
                    return item.name && lineConfig.some((config) => config.name === item.name)
                  })
                  
                  if (filteredPayload.length === 0) return null
                  
                  return (
                    <div
                      style={{
                        backgroundColor: tooltipStyles.backgroundColor || "var(--foreground)",
                        color: tooltipStyles.color || "var(--background)",
                        border: tooltipStyles.borderColor 
                          ? `1px solid ${tooltipStyles.borderColor}` 
                          : "1px solid var(--border)",
                        borderRadius: "8px",
                        padding: "8px 12px",
                      }}
                    >
                      <p style={{ marginBottom: "8px", fontWeight: 600 }}>{label}</p>
                      {filteredPayload.map((entry, index) => {
                        const config = lineConfig.find((c) => c.name === entry.name)
                        return (
                          <div
                            key={index}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                              marginBottom: index < filteredPayload.length - 1 ? "4px" : "0",
                            }}
                          >
                            <div
                              style={{
                                width: "12px",
                                height: "12px",
                                borderRadius: "2px",
                                backgroundColor: config?.stroke || entry.color || "#000",
                              }}
                            />
                            <span style={{ color: tooltipStyles.color || "var(--background)" }}>
                              {entry.name}: {entry.value}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )
                }}
              />
              <Legend
                className="hidden md:flex"
                verticalAlign="top"
                align="right"
                onClick={(payload) => {
                  const key = payload?.dataKey as keyof typeof statusMap
                  if (!key) return
                  const status = statusMap[key]
                  if (!status) return
                  router.push(
                    buildDashboardLink({
                      page: "threat-hub",
                      ...baseLinkParams,
                      status,
                    }),
                  )
                }}
              />
              {/* Shadow gradients under lines */}
              {lineConfig.map((config) => (
                <Area
                  key={`area-${config.dataKey}`}
                  type="monotone"
                  dataKey={config.dataKey}
                  stroke="none"
                  fill={`url(#${config.gradientId})`}
                  isAnimationActive={true}
                  animationDuration={800}
                  connectNulls={true}
                  hide={!visibleSeries[config.dataKey as keyof typeof visibleSeries]}
                  legendType="none"
                />
              ))}
              {/* Lines on top */}
              {lineConfig.map((config) => (
                <Line
                  key={`line-${config.dataKey}`}
                  type="monotone"
                  dataKey={config.dataKey}
                  name={config.name}
                  stroke={config.stroke}
                  strokeWidth={2}
                  dot={(props) => (
                    <ChartDot
                      {...props}
                      status={config.status}
                      onClick={(date) =>
                        router.push(
                          buildDashboardLink({
                            page: "threat-hub",
                            ...baseLinkParams,
                            status: config.status,
                            from: date,
                            to: date,
                          }),
                        )
                      }
                    />
                  )}
                  activeDot={{ r: 6, strokeWidth: 2, stroke: config.stroke }}
                  isAnimationActive={true}
                  animationDuration={800}
                  animationEasing="ease-out"
                  connectNulls={true}
                  hide={!visibleSeries[config.dataKey as keyof typeof visibleSeries]}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-border/60">
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-primary" />
            Incident Status Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 pt-4 md:grid-cols-2 xl:grid-cols-4">
          {statusCards.map((status) => {
            const Icon =
              status.label === "Awaiting Feedback"
                ? Clock
                : status.label === "Work In Progress"
                  ? Activity
                  : status.label === "Takedown Completed"
                    ? CheckCircle2
                    : XCircle
            return (
              <UiTooltip key={status.label}>
                <UiTooltipTrigger asChild>
                  <Link
                    href={buildDashboardLink({
                      page: "threat-hub",
                      ...baseLinkParams,
                      status: status.label,
                    })}
                    className="group rounded-lg border border-border/70 bg-muted/10 p-3 transition hover:border-primary/60"
                  >
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full border border-border/70 bg-muted/30">
                          <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                        </div>
                        <span>{status.label}</span>
                      </div>
                      {status.trend === "up" ? (
                        <TrendingUp className="h-3.5 w-3.5 text-emerald-300" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3.5 text-amber-200" />
                      )}
                    </div>
                    <p className={`mt-2 text-xl font-semibold ${status.tone}`}>{status.value}</p>
                  </Link>
                </UiTooltipTrigger>
                <UiTooltipContent side="top">View in Threat Hub</UiTooltipContent>
              </UiTooltip>
            )
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-border/60">
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-primary" />
            Latest Incidents
          </CardTitle>
          <CardDescription>Most recent threats added to the hub.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="overflow-hidden rounded-lg border border-border/70">
            <table className="w-full text-sm">
              <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Incident</th>
                  <th className="px-4 py-3 text-left">Severity</th>
                  <th className="px-4 py-3 text-left">Module</th>
                  <th className="px-4 py-3 text-left">Date / Source</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {latestIncidents.map((incident) => {
                  const moduleLabel =
                    incident.type === "brand-impersonation"
                      ? "Impersonation"
                      : incident.type === "phishing"
                        ? "Phishing"
                        : "Fraud Pages"
                  const SourceIcon =
                    incident.url.includes("linkedin") || incident.url.includes("facebook")
                      ? UserRound
                      : incident.url.includes("http")
                        ? Link2
                        : ShieldAlert
                  return (
                    <tr
                      key={incident.id}
                      className="border-t border-border/60 hover:bg-muted/20"
                      onClick={() =>
                        router.push(
                          buildDashboardLink({
                            page: "threat-hub",
                            ...baseLinkParams,
                            incidentId: incident.id,
                          }),
                        )
                      }
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-foreground">INC {incident.id.slice(0, 6)}</div>
                        <div className="text-xs text-muted-foreground">{incident.url}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="gap-2">
                          <span className={`h-2 w-2 rounded-full ${severityBadge(incident.severity)}`} />
                          {incident.severity}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{moduleLabel}</Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <SourceIcon className="h-4 w-4" />
                          <span>{incident.date}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={(event) => {
                              event.stopPropagation()
                              router.push(
                                buildDashboardLink({
                                  page: "threat-hub",
                                  ...baseLinkParams,
                                  incidentId: incident.id,
                                }),
                              )
                            }}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={(event) => {
                              event.stopPropagation()
                              router.push(
                                buildDashboardLink({
                                  page: "threat-hub",
                                  ...baseLinkParams,
                                  incidentId: incident.id,
                                }),
                              )
                            }}
                          >
                            <Link2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border border-border/70 bg-card/70">
        <CardHeader className="relative border-b border-border/60 after:absolute after:inset-x-0 after:-bottom-px after:h-px after:bg-border/60">
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-300" />
            AI Insight
          </CardTitle>
          <CardDescription>Automated intelligence on emerging risk patterns.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="rounded-lg border border-border/70 bg-muted/10 p-4">
            <p className="text-sm text-foreground">
              Increase in impersonation activity detected <span className="text-amber-300">(+23%)</span> over the last
              7 days.
            </p>
          </div>
        </CardContent>
      </Card>
      </div>

      {/* AI Summary Modal */}
      <Dialog open={isAISummaryOpen} onOpenChange={(open) => {
        if (!isGeneratingSummary) {
          setIsAISummaryOpen(open)
        }
      }}>
        <DialogContent className="max-w-5xl w-[95vw] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold flex items-center gap-3">
              <Sparkles className="w-6 h-6 text-primary" />
              AI Summary
            </DialogTitle>
            <DialogDescription>
              {isGeneratingSummary 
                ? "Generating your brand protection summary..." 
                : "Brand Protection Summary generated by AI"}
            </DialogDescription>
          </DialogHeader>
          
          {isGeneratingSummary ? (
            <div className="py-6 space-y-6">
              {/* Animated Spinner */}
              <div className="flex justify-center">
                <div className="relative">
                  <Loader2 className="h-16 w-16 animate-spin text-primary" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="h-8 w-8 rounded-full bg-primary/20 animate-pulse" />
                  </div>
                </div>
              </div>

              {/* Loading Steps */}
              <div className="space-y-3">
                {loadingSteps.map((step, index) => {
                  const StepIcon = step.icon
                  const isActive = index === currentStep
                  const isCompleted = index < currentStep
                  
                  return (
                    <div
                      key={index}
                      className={`flex items-center gap-4 p-3 rounded-lg transition-all duration-500 ${
                        isActive
                          ? "bg-primary/10 border border-primary/30 scale-105"
                          : isCompleted
                          ? "bg-emerald-500/10 border border-emerald-500/20 opacity-70"
                          : "bg-muted/30 border border-border opacity-40"
                      }`}
                    >
                      <div className={`flex-shrink-0 ${
                        isActive ? "animate-pulse" : isCompleted ? "text-emerald-500" : "text-muted-foreground"
                      }`}>
                        {isCompleted ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : (
                          <StepIcon className={`h-5 w-5 ${isActive ? step.color : "text-muted-foreground"}`} />
                        )}
                      </div>
                      <span
                        className={`text-sm font-medium flex-1 ${
                          isActive ? "text-foreground" : isCompleted ? "text-emerald-500" : "text-muted-foreground"
                        }`}
                      >
                        {step.text}
                      </span>
                      {isActive && (
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                      )}
                    </div>
                  )
                })}
              </div>

              {/* Organization Info */}
              {selectedOrgName && (
                <div className="text-center space-y-1 pt-2 border-t border-border">
                  <p className="text-xs text-muted-foreground">Generating summary for</p>
                  <p className="text-sm font-semibold text-foreground">{selectedOrgName}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-4">
              <div className="bg-muted/30 p-6 rounded-lg border border-border">
                {aiSummary ? (
                  <div className="text-foreground/90 leading-relaxed">
                    {aiSummary.split("\n").map((line, index) => {
                      const trimmedLine = line.trim()
                      
                      // Skip empty lines
                      if (!trimmedLine) {
                        return null
                      }
                      
                      // Format headings with **text** pattern
                      const headingMatch = trimmedLine.match(/^\*\*(.+?)\*\*$/)
                      if (headingMatch) {
                        const headingText = headingMatch[1]
                        return (
                          <h3 key={index} className="text-foreground font-bold text-xl mb-3 mt-6 first:mt-0 flex items-center gap-3">
                            <span className="flex-1 border-b border-border pb-2">
                              {headingText}
                            </span>
                          </h3>
                        )
                      }
                      
                      // Format numbered headings
                      if (trimmedLine.match(/^\d+\.\s+/)) {
                        return (
                          <div key={index} className="mt-6 mb-3 first:mt-0">
                            <h3 className="text-foreground font-bold text-xl mb-3 flex items-center gap-3">
                              <span className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center text-sm font-bold text-primary">
                                {trimmedLine.match(/^\d+/)?.[0]}
                              </span>
                              <span className="flex-1 border-b border-border pb-2">
                                {trimmedLine.replace(/^\d+\.\s+/, "")}
                              </span>
                            </h3>
                          </div>
                        )
                      }
                      
                      // Format bullet points
                      if (trimmedLine.startsWith("-") || trimmedLine.startsWith("•")) {
                        return (
                          <div key={index} className="flex items-start gap-3 my-2 pl-2">
                            <div className="flex-shrink-0 mt-1.5">
                              <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                            </div>
                            <span className="flex-1 text-foreground/90 leading-relaxed">
                              {trimmedLine.replace(/^[-•]\s*/, "")}
                            </span>
                          </div>
                        )
                      }
                      
                      // Regular paragraphs
                      return (
                        <p key={index} className="my-3 text-foreground/90 leading-relaxed text-base">
                          {trimmedLine}
                        </p>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-muted-foreground">No summary available</p>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function useCountUp(value: number, duration = 800) {
  const [displayValue, setDisplayValue] = useState(0)

  useEffect(() => {
    let startTime: number | null = null
    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp
      const progress = Math.min((timestamp - startTime) / duration, 1)
      setDisplayValue(Math.round(progress * value))
      if (progress < 1) {
        requestAnimationFrame(step)
      }
    }
    requestAnimationFrame(step)
  }, [value, duration])

  return displayValue
}

function formatChartDate(label: string) {
  const [monthLabel, dayLabel] = label.split(" ")
  const monthIndexMap: Record<string, number> = {
    Jan: 0,
    Feb: 1,
    Mar: 2,
    Apr: 3,
    May: 4,
    Jun: 5,
    Jul: 6,
    Aug: 7,
    Sep: 8,
    Oct: 9,
    Nov: 10,
    Dec: 11,
  }
  const monthIndex = monthIndexMap[monthLabel] ?? 0
  const day = Number.parseInt(dayLabel ?? "1", 10)
  const year = new Date().getFullYear()
  const date = new Date(year, monthIndex, Number.isNaN(day) ? 1 : day)
  return date.toISOString().slice(0, 10)
}

function ChartDot({
  cx,
  cy,
  payload,
  status,
  onClick,
}: {
  cx?: number
  cy?: number
  payload?: { date?: string }
  status: string
  onClick: (date: string) => void
}) {
  if (cx === undefined || cy === undefined || !payload?.date) return null
  return (
    <circle
      cx={cx}
      cy={cy}
      r={3}
      className="cursor-pointer fill-current text-muted-foreground transition hover:text-foreground"
      onClick={(event) => {
        event.stopPropagation()
        onClick(formatChartDate(payload.date as string))
      }}
    >
      <title>{`View ${status} on ${payload.date}`}</title>
    </circle>
  )
}
