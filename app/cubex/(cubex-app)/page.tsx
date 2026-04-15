"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { buildDashboardLink } from "@/lib/dashboard-links"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useThreats } from "@/hooks/use-threats"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
  Calendar,
  CheckCircle2,
  Database,
  Loader2,
  Rocket,
  Sparkles,
} from "lucide-react"
import {
  BrandThreatPulse,
  ThreatComposition,
  ActivityTracker,
  AIInsights,
  LatestIncidents,
  LeakBreakdown,
  DetectionBreakdown,
  IncidentTypesBySeverity,
} from "@/components/cubex-dashboard"
import { useLeakCounts } from "@/hooks/use-leak-counts"
import { useWorkspaceMonitoringCount } from "@/hooks/use-workspace-monitoring-count"
import { findOrganizationBySelectedId } from "@/lib/cubex-org-ids"
import { incidentTypeOptions } from "@/lib/pre-authorization"
// Type distribution chart colors (categories mapped from incident.type)
const typeDistributionColors: Record<string, string> = {
  "Social Media": "#8b5cf6",
  "Data Exposure": "#7c6ae6",
  "Malicious Sites": "#a855f7",
  "Other Incidents": "#94a3b8",
}

const incidentTypeColors = ["#8b5cf6", "#06b6d4", "#10b981", "#f59e0b", "#ec4899"]

type IncidentTypeDistributionItem = {
  rawType: string
  name: string
  value: number
  count: number
  color: string
}

function normalizeDetectionSourceLabel(value?: string | null): "CyberCube" | "Member Submitted" {
  return value === "Member" || value === "Member submitted" || value === "Member Submitted"
    ? "Member Submitted"
    : "CyberCube"
}

const incidentTypeDisplayLabels: Record<string, string> = {
  "brand-impersonation": "Brand Impersonation",
  "vvip-impersonation": "VVIP Impersonation",
  "google-ad": "Google Ads",
  "google-ads": "Google Ads",
  "social-media-ad": "Social Media Ads",
  "social-media-ads": "Social Media Ads",
  "exposed-doc": "Exposed Docs",
  "exposed-docs": "Exposed Docs",
  "exposed-email": "Exposed Emails",
  "exposed-emails": "Exposed Emails",
  "exposed-repository": "Exposed Repositories",
  "exposed-repositories": "Exposed Repositories",
  "exposed-bucket": "Exposed Buckets",
  "exposed-buckets": "Exposed Buckets",
  "exposed-paste": "Exposed Pastes",
  "exposed-pastes": "Exposed Pastes",
  phishing: "Phishing",
  "bogus-site": "Bogus Site",
  "clone-site": "Clone Site",
  "fake-survey": "Fake Survey",
  "malicious-redirect": "Malicious Redirect",
  "fake-hiring": "Fake Hiring",
  "rogue-app": "Rogue Apps",
  "rogue-apps": "Rogue Apps",
  "lead-generation": "Lead Generation",
  "email-fraud": "Email Fraud",
}

function formatIncidentTypeLabel(type: string) {
  const normalized = type.trim().toLowerCase()
  const mappedLabel = incidentTypeDisplayLabels[normalized]
  if (mappedLabel) {
    return mappedLabel
  }

  return normalized
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

type DateFilterMode = "last24" | "last7" | "last30" | "last90" | "last365" | "custom"

export default function CubeXDashboardPage() {
  const { toast } = useToast()
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const isAllOrganizationsMode = selectedOrganizations.length === 0
  const [mounted, setMounted] = useState(false)
  const [isAISummaryOpen, setIsAISummaryOpen] = useState(false)
  const [aiSummary, setAiSummary] = useState<string>("")
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false)
  const [currentStep, setCurrentStep] = useState(0)
  const [dateFilterMode, setDateFilterMode] = useState<DateFilterMode>("last365")
  const [customStartDate, setCustomStartDate] = useState("")
  const [customEndDate, setCustomEndDate] = useState("")

  // Track client-side mount to prevent hydration mismatches
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    document.documentElement.classList.add("asset-stable-scroll")
    return () => {
      document.documentElement.classList.remove("asset-stable-scroll")
    }
  }, [])

  // Calculate date range for links and all-org fetches based on date filter
  // Only calculate after mount to prevent hydration mismatches
  const { fromDate, toDate } = useMemo(() => {
    if (!mounted) {
      const defaultTo = new Date()
      const defaultFrom = new Date()
      defaultFrom.setDate(defaultTo.getDate() - 365)
      return {
        fromDate: defaultFrom.toISOString().slice(0, 10),
        toDate: defaultTo.toISOString().slice(0, 10),
      }
    }

    const now = new Date()
    const format = (date: Date) => date.toISOString().slice(0, 10)

    if (dateFilterMode === "custom") {
      return {
        fromDate: customStartDate || format(new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000)),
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
    } else if (dateFilterMode === "last30") {
      const from = new Date(now)
      from.setDate(now.getDate() - 30)
      return { fromDate: format(from), toDate: format(now) }
    } else if (dateFilterMode === "last90") {
      const from = new Date(now)
      from.setDate(now.getDate() - 90)
      return { fromDate: format(from), toDate: format(now) }
    } else {
      const from = new Date(now)
      from.setDate(now.getDate() - 365)
      return { fromDate: format(from), toDate: format(now) }
    }
  }, [mounted, dateFilterMode, customStartDate, customEndDate])

  const dashboardThreatHookOptions = useMemo(
    () =>
      isAllOrganizationsMode
        ? {
            enableUnscopedAllOrganizations: true,
            allOrganizationsQueryParams: {
              createdAtStart: fromDate,
              createdAtEnd: toDate,
            },
          }
        : undefined,
    [fromDate, isAllOrganizationsMode, toDate],
  )

  const { incidents, isLoading } = useThreats(dashboardThreatHookOptions)
  const leakCounts = useLeakCounts()

  // Filter incidents based on date filter
  const filteredIncidents = useMemo(() => {
    if (isAllOrganizationsMode) {
      return incidents
    }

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
    } else if (dateFilterMode === "last90") {
      const date = new Date(now)
      date.setDate(now.getDate() - 90)
      dateThreshold = startOfDay(date)
    } else if (dateFilterMode === "last365") {
      const date = new Date(now)
      date.setDate(now.getDate() - 365)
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
  }, [incidents, isAllOrganizationsMode, dateFilterMode, customStartDate, customEndDate])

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

  // Calculate categorized type distribution for the AI summary API contract.
  const typeDistribution = useMemo(() => {
    const typeCounts: Record<string, number> = {}
    filteredIncidents.forEach((incident) => {
      const type = incident.type || "Other"
      typeCounts[type] = (typeCounts[type] || 0) + 1
    })

    const total = filteredIncidents.length
    if (total === 0) {
      return [
        { name: "No Data", value: 100, count: 0, color: "#94a3b8", rawType: "No Data" },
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

  // Calculate the top incident types for the Incident Distribution card.
  const actualTypeDistribution = useMemo<IncidentTypeDistributionItem[]>(() => {
    const typeCounts: Record<string, number> = {}
    filteredIncidents.forEach((incident) => {
      const type = incident.type?.trim() || "Unknown"
      typeCounts[type] = (typeCounts[type] || 0) + 1
    })

    const total = filteredIncidents.length
    if (total === 0) {
      return [
        { rawType: "No Data", name: "No Data", value: 100, count: 0, color: "#94a3b8" },
      ]
    }

    return Object.entries(typeCounts)
      .map(([rawType, count], index) => ({
        rawType,
        name: formatIncidentTypeLabel(rawType),
        value: Math.round((count / total) * 100 * 10) / 10,
        count,
        color: incidentTypeColors[index % incidentTypeColors.length],
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 5)
      .map((item, index) => ({
        ...item,
        color: incidentTypeColors[index % incidentTypeColors.length],
      }))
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

  const incidentTypeDistribution = useMemo(() => {
    const normalizedTypeCounts: Record<string, number> = {}
    filteredIncidents.forEach((incident) => {
      const type = incident.type?.trim() || "Unknown"
      const label = formatIncidentTypeLabel(type)
      normalizedTypeCounts[label] = (normalizedTypeCounts[label] || 0) + 1
    })

    return Object.fromEntries(
      Object.entries(normalizedTypeCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    )
  }, [filteredIncidents])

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

  // Calculate active monitoring count (only incidents with "Awaiting Feedback" status)
  const monitoredIncidents = useMemo(() => {
    return filteredIncidents.filter((inc) => inc.status === "Awaiting Feedback").length
  }, [filteredIncidents])

  const takedownCompletedCount = statusCards.find((status) => status.label === "Takedown Completed")?.value ?? 0

  const detectionBreakdownData = useMemo(() => {
    const counts = filteredIncidents.reduce(
      (acc, incident) => {
        const source = normalizeDetectionSourceLabel(incident.source)
        if (source === "Member Submitted") {
          acc.memberSubmitted += 1
        } else {
          acc.cybercube += 1
        }
        return acc
      },
      { cybercube: 0, memberSubmitted: 0 },
    )

    const totalDetections = counts.cybercube + counts.memberSubmitted
    if (totalDetections === 0) {
      return {
        cybercubeCount: 0,
        memberCount: 0,
        cybercubePercent: 0,
        memberPercent: 0,
        totalDetections: 0,
      }
    }

    return {
      cybercubeCount: counts.cybercube,
      memberCount: counts.memberSubmitted,
      cybercubePercent: Math.round((counts.cybercube / totalDetections) * 100),
      memberPercent: Math.round((counts.memberSubmitted / totalDetections) * 100),
      totalDetections,
    }
  }, [filteredIncidents])

  const { count: workspaceMonitoringCount } = useWorkspaceMonitoringCount(fromDate, toDate)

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
        label: "Total Incidents",
        value: totalIncidents,
        angle: 0,
        radius: 310,
        glowColor: "#7C5BC8",
        href: threatHubBaseLink,
      },
      {
        label: "Awaiting Feedback",
        value: statusCards.find((s) => s.label === "Awaiting Feedback")?.value ?? 0,
        angle: 225,
        glowColor: "#0EA5E9",
        emphasize: true,
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, status: "Awaiting Feedback" }),
      },
      {
        label: "High Severity",
        value: highSeverityCount,
        angle: 135,
        glowColor: "#EA580C",
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, severity: "High" }),
      },
      {
        label: "Takedown Completed",
        value: takedownCompletedCount,
        angle: 180,
        glowColor: "#0F766E",
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, status: "Takedown Completed" }),
      },
      {
        label: "In Progress",
        value: statusCards.find((s) => s.label === "Work In Progress")?.value ?? 0,
        angle: 45,
        glowColor: "#F59E0B",
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, status: "Work In Progress" }),
      },
      {
        label: "Critical Severity",
        value: criticalSeverityCount,
        angle: 90,
        glowColor: "#DC2626",
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, severity: "Critical" }),
      },
      {
        label: "Closed Incidents",
        value: statusCards.find((s) => s.label === "Closed")?.value ?? 0,
        angle: 315,
        glowColor: "#EF4444",
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, status: "Closed" }),
      },
      {
        label: "Active Monitoring",
        value: workspaceMonitoringCount,
        angle: 270,
        glowColor: "#10B981",
        href: buildDashboardLink({ page: "workspace", ...baseLinkParams, status: "Monitoring" }),
      },
    ],
    [
      baseLinkParams,
      criticalSeverityCount,
      highSeverityCount,
      statusCards,
      takedownCompletedCount,
      threatHubBaseLink,
      totalIncidents,
      workspaceMonitoringCount,
    ],
  )

  const activityTrend = useMemo(() => {
    const start = new Date(`${fromDate}T00:00:00`)
    const end = new Date(`${toDate}T23:59:59.999`)
    const dayInMs = 24 * 60 * 60 * 1000
    const rangeDays = Math.max(1, Math.ceil((end.getTime() - start.getTime() + 1) / dayInMs))

    const granularity: "daily" | "weekly" | "monthly" = rangeDays <= 31 ? "daily" : rangeDays <= 180 ? "weekly" : "monthly"
    const points: { key: string; label: string; count: number }[] = []
    const incidentDates = filteredIncidents
      .map((incident) => new Date(incident.added))
      .filter((date) => !Number.isNaN(date.getTime()))

    const countForRange = (bucketStart: Date, bucketEnd: Date) =>
      incidentDates.filter((date) => date >= bucketStart && date <= bucketEnd).length

    if (granularity === "daily") {
      for (let cursor = new Date(start); cursor <= end; cursor = new Date(cursor.getTime() + dayInMs)) {
        const bucketStart = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), 0, 0, 0, 0)
        const bucketEnd = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), 23, 59, 59, 999)
        points.push({
          key: bucketStart.toISOString(),
          label: bucketStart.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          count: countForRange(bucketStart, bucketEnd),
        })
      }
    } else if (granularity === "weekly") {
      for (let cursor = new Date(start); cursor <= end; cursor = new Date(cursor.getTime() + 7 * dayInMs)) {
        const bucketStart = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), 0, 0, 0, 0)
        const bucketEnd = new Date(Math.min(bucketStart.getTime() + 6 * dayInMs, end.getTime()))
        points.push({
          key: bucketStart.toISOString(),
          label: bucketStart.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          count: countForRange(bucketStart, bucketEnd),
        })
      }
    } else {
      const monthCursor = new Date(start.getFullYear(), start.getMonth(), 1)
      const endMonth = new Date(end.getFullYear(), end.getMonth(), 1)
      while (monthCursor <= endMonth) {
        const monthStart = new Date(monthCursor.getFullYear(), monthCursor.getMonth(), 1, 0, 0, 0, 0)
        const monthEnd = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 0, 23, 59, 59, 999)
        points.push({
          key: monthStart.toISOString(),
          label: monthStart.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
          count: countForRange(monthStart, monthEnd > end ? end : monthEnd),
        })
        monthCursor.setMonth(monthCursor.getMonth() + 1)
      }
    }

    return { points, granularity }
  }, [filteredIncidents, fromDate, toDate])

  const activitySubtitle = useMemo(() => {
    const presetLabelByMode: Record<DateFilterMode, string> = {
      last24: "Last 24 hours",
      last7: "Last 7 days",
      last30: "Last 30 days",
      last90: "Last 90 days",
      last365: "Last year",
      custom: "Custom range",
    }
    const granularityLabelByMode = {
      daily: "daily",
      weekly: "weekly",
      monthly: "monthly",
    } as const
    return `${presetLabelByMode[dateFilterMode]} - ${granularityLabelByMode[activityTrend.granularity]} aggregation`
  }, [activityTrend.granularity, dateFilterMode])

  // Threat composition (horizontal bars) from the top actual incident types.
  const threatCompositionItems = useMemo(
    () =>
      actualTypeDistribution
        .filter((item) => item.name !== "No Data")
        .map((item) => ({
          name: item.name,
          value: item.count,
          color: item.color,
          glowColor: item.color,
          rawType: item.rawType,
        })),
    [actualTypeDistribution],
  )

  const incidentTypesBySeverity = useMemo(() => {
    const canonicalTypes = incidentTypeOptions.map((type) => type.trim()).filter(Boolean)
    const dynamicTypes = filteredIncidents
      .map((incident) => formatIncidentTypeLabel(incident.type?.trim() || "Unknown"))
      .filter(Boolean)
    const allTypes = Array.from(new Set([...canonicalTypes, ...dynamicTypes]))

    return allTypes.map((displayType) => {
      const severities = filteredIncidents.reduce(
        (acc, incident) => {
          const incidentType = incident.type?.trim() || "Unknown"
          if (formatIncidentTypeLabel(incidentType) !== displayType) {
            return acc
          }

          if (
            incident.severity === "Critical" ||
            incident.severity === "High" ||
            incident.severity === "Medium" ||
            incident.severity === "Low"
          ) {
            acc[incident.severity] += 1
          }
          return acc
        },
        { Critical: 0, High: 0, Medium: 0, Low: 0 },
      )

      return {
        type: displayType,
        severities,
      }
    })
  }, [filteredIncidents])

  // Get selected organization name
  const selectedOrgName = useMemo(() => {
    if (selectedOrganizations.length === 1) {
      const org = findOrganizationBySelectedId(organizations, selectedOrganizations[0])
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
        incidentTypeDistribution,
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
  }, [filteredIncidents, statusCards, platformDistribution, incidentTypeDistribution, monitoredIncidents, monitoredBreakdown, criticalSeverityCount, selectedOrgName, fromDate, toDate, toast])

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
              <h1 className="text-3xl font-bold text-balance">Dashboard</h1>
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
                  {dateFilterMode === "last90" && "Last 90 days"}
                  {dateFilterMode === "last365" && "Last year"}
                  {dateFilterMode === "custom" && "Custom range"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="last24">Last 24 hours</SelectItem>
                <SelectItem value="last7">Last 7 days</SelectItem>
                <SelectItem value="last30">Last 30 days</SelectItem>
                <SelectItem value="last90">Last 90 days</SelectItem>
                <SelectItem value="last365">Last year</SelectItem>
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
          </div>
        </div>

        {/* Three column layout: Left | Center (Pulse) | Right — percentage widths with min/max */}
        {/* Four corner cards share same size: equal width (from grid columns) and equal height (flex-1 split 50/50) */}
        <div className="grid grid-cols-1 gap-6 items-stretch lg:min-h-[72vh] lg:grid-cols-[minmax(320px,26%)_1fr_minmax(320px,26%)]">
          <div className="flex flex-col gap-5 order-2 lg:order-1 w-full min-w-0 lg:min-w-[320px] lg:min-h-0">
            <div className="w-full min-w-0 lg:min-w-[320px] max-w-full min-h-[260px] flex-1 min-h-0 rounded-lg overflow-hidden">
              <ThreatComposition items={threatCompositionItems} baseLinkParams={baseLinkParams} isLoading={isLoading} />
            </div>
            <div className="w-full min-w-0 lg:min-w-[320px] max-w-full min-h-[260px] flex-1 min-h-0 rounded-lg overflow-hidden">
              <ActivityTracker
                dataPoints={activityTrend.points}
                subtitle={activitySubtitle}
                isLoading={isLoading}
              />
            </div>
          </div>

          <div className="flex flex-col items-center justify-center min-h-[500px] sm:min-h-[540px] md:min-h-[580px] order-1 lg:order-2 w-full min-w-0 lg:min-h-[420px] lg:max-h-[80vh]">
            <div className="w-full h-full min-h-[480px] sm:min-h-[520px] md:min-h-[560px] flex items-center justify-center lg:min-h-[400px] lg:max-h-[70vh]">
              <BrandThreatPulse metrics={pulseMetrics} />
            </div>
          </div>

          <div className="flex flex-col gap-5 order-3 w-full min-w-0 lg:min-w-[320px] lg:min-h-0">
            <div className="w-full min-w-0 lg:min-w-[320px] max-w-full min-h-[260px] flex-1 min-h-0 rounded-lg overflow-hidden">
              <AIInsights
                insightText={
                  aiSummary ||
                  "Generate a full AI summary for detailed analysis."
                }
                sparklineData={activityTrend.points.map((point) => point.count)}
                onGenerateSummary={generateAISummary}
                isGenerating={isGeneratingSummary}
              />
            </div>
            <div className="w-full min-w-0 lg:min-w-[320px] max-w-full min-h-[260px] flex-1 min-h-0 rounded-lg overflow-hidden">
              <DetectionBreakdown data={detectionBreakdownData} />
            </div>
          </div>
        </div>

        {/* Bottom row: Leak Breakdown | MTTR | Latest Incidents */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 items-stretch">
          <LeakBreakdown data={leakCounts.data} isLoading={leakCounts.isLoading} />
          <IncidentTypesBySeverity data={incidentTypesBySeverity} isLoading={isLoading} />
          <LatestIncidents
            incidents={latestForList}
            viewAllHref={threatHubBaseLink}
            baseLinkParams={baseLinkParams}
            isLoading={isLoading}
          />
        </div>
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

