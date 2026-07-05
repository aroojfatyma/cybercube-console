"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { useRiskProfileData } from "@/hooks/use-risk-profile-data"
import { apiClient } from "@/lib/api-client"
import {
  buildAssetsInventoryReportRequest,
  buildTechnologyWatchReportRequest,
  technologyWatchPeriodLabel,
  type CubeSightReportLanguage,
} from "@/lib/reports/cubesight-report-requests"
import {
  CUBESIGHT_REPORT_TYPE_LABELS,
  CUBESIGHT_SCHEDULE_SUBJECT,
  cubeSightReportIncludedSectionLabel,
  cubeSightScheduleSectionId,
  filterCubeSightScheduledReports,
  formatCubeSightScheduledReportTypeLabel,
  isCubeSightScheduledReport,
  mapCubeSightApiReportTypeToUi,
  mapCubeSightUiReportTypeToApi,
  type CubeSightReportType,
  type CubeSightScheduleReportType,
} from "@/lib/reports/cubesight-scheduled-reports"
import {
  buildTimezoneOptions,
  formatApiDateTime,
  isSameJsonValue,
  mapApiFormatToUi,
  mapApiLanguageToUi,
  mapUiFormatToApi,
  mapUiLanguageToApi,
  normalizeScheduledReportsList,
  parseRecipients,
  parseScheduleTime,
  toTimeValue,
  type ScheduleFrequency,
  type ScheduledReport,
} from "@/lib/reports/scheduled-report-helpers"
import { fetchWithAuth } from "@/lib/utils"
import { BarChart3, Building2, CalendarClock, FileText, Globe, Mail, Pencil, TimerReset, Trash2 } from "lucide-react"

type ReportType = CubeSightReportType

type SeverityCounts = {
  critical: number
  high: number
  medium: number
  low: number
  info: number
}

type ReportMetrics = {
  securityScore: number
  riskLevel: string
  totalAssets: number
  totalFindings: number
  severity: SeverityCounts
  categories: {
    misconfiguration: number
    vulnerability: number
    shadowIt: number
    other: number
  }
  services: {
    total: number
    https: number
    ssh: number
    rdp: number
    other: number
  }
}

const defaultMetrics: ReportMetrics = {
  securityScore: 100,
  riskLevel: "Strong Security",
  totalAssets: 0,
  totalFindings: 0,
  severity: {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
  },
  categories: {
    misconfiguration: 0,
    vulnerability: 0,
    shadowIt: 0,
    other: 0,
  },
  services: {
    total: 0,
    https: 0,
    ssh: 0,
    rdp: 0,
    other: 0,
  },
}

function getRiskLabel(score: number): string {
  if (score <= 30) return "Critical Risk"
  if (score <= 60) return "High Risk"
  if (score <= 80) return "Moderate Security"
  return "Strong Security"
}

function highestSeverityFromCounts(severity: SeverityCounts): string | null {
  if (severity.critical > 0) return "critical"
  if (severity.high > 0) return "high"
  if (severity.medium > 0) return "medium"
  if (severity.low > 0) return "low"
  if (severity.info > 0) return "info"
  return null
}

function postureScoreFromCounts(severity: SeverityCounts, totalFindings: number): number {
  if (totalFindings === 0) return 100
  const penalty = severity.critical * 18 + severity.high * 12 + severity.medium * 6 + severity.low * 2
  return Math.max(0, Math.min(100, Math.round(100 - penalty)))
}

function getDisplayScoreAndLabel(score: number, criticalCount: number, highestSeverity: string | null): { score: number; label: string } {
  if (criticalCount > 0 || !highestSeverity) {
    return { score, label: getRiskLabel(score) }
  }
  if (highestSeverity === "high") return { score: 45, label: "High Risk" }
  if (highestSeverity === "medium") return { score: 70, label: "Moderate Security" }
  if (highestSeverity === "low" || highestSeverity === "info") return { score: 85, label: "Strong Security" }
  return { score, label: getRiskLabel(score) }
}

function classifyServiceName(value: string): "https" | "ssh" | "rdp" | "other" {
  const normalized = value.trim().toLowerCase()
  if (!normalized) return "other"
  if (normalized.includes("https")) return "https"
  if (normalized.includes("ssh")) return "ssh"
  if (normalized.includes("rdp") || normalized.includes("remote desktop")) return "rdp"
  return "other"
}

function toSafeNumber(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

function getTotalAssetsFromCounts(value: unknown): number {
  if (!value || typeof value !== "object") return 0
  const counts = value as Record<string, unknown>
  const explicitTotal = toSafeNumber(counts.total ?? counts.totalAssets ?? counts.total_assets)
  if (explicitTotal > 0) return explicitTotal

  const componentGroups = [
    ["domains"],
    ["hosts", "hostnames"],
    ["ips"],
    ["portsServices", "ports_services", "openPorts", "open_ports"],
    ["certificates"],
    ["webAssets", "web_assets", "websites"],
    ["technologies"],
    ["dns", "dnsRecords", "dns_records"],
    ["cardBins", "card_bins"],
    ["executives"],
    ["thirdPartyWebsites", "third_party_websites"],
    ["social", "socialMediaProfiles", "social_media_profiles"],
  ]

  const componentTotal = componentGroups.reduce((sum, keys) => {
    const firstValue = keys.map((key) => toSafeNumber(counts[key])).find((count) => count > 0) ?? 0
    return sum + firstValue
  }, 0)

  return Math.max(componentTotal, toSafeNumber(counts.totalFour ?? counts.total_four))
}

function getAssetCountFromResponse(response: { data?: unknown; total?: number }): number {
  if (typeof response.total === "number" && Number.isFinite(response.total)) {
    return response.total
  }
  const data = response.data
  if (Array.isArray(data)) return data.length
  if (data && typeof data === "object") {
    const nested = data as Record<string, unknown>
    const total = toSafeNumber(nested.total ?? nested.count)
    if (total > 0) return total
    if (Array.isArray(nested.data)) return nested.data.length
  }
  return 0
}

async function fetchOrganizationAssetMetrics(orgId: string) {
  const [
    domainsRes,
    hostsRes,
    ipsRes,
    openPortsRes,
    certificatesRes,
    websitesRes,
    technologiesRes,
    dnsRes,
    binsRes,
    executivesRes,
    thirdPartyWebsitesRes,
    socialRes,
  ] = await Promise.all([
    apiClient.getDomains(orgId),
    apiClient.getHostnames(orgId),
    apiClient.getIps(orgId),
    apiClient.getOpenPorts(orgId),
    apiClient.getCertificates(orgId),
    apiClient.getWebsites(orgId),
    apiClient.getTechnologies(orgId),
    apiClient.getDnsRecords(orgId),
    apiClient.getCardBins(orgId),
    apiClient.getExecutives(orgId),
    apiClient.getThirdPartyWebsites(orgId),
    apiClient.getSocialMediaProfiles(orgId),
  ])

  const assetResponses = [
    domainsRes,
    hostsRes,
    ipsRes,
    openPortsRes,
    certificatesRes,
    websitesRes,
    technologiesRes,
    dnsRes,
    binsRes,
    executivesRes,
    thirdPartyWebsitesRes,
    socialRes,
  ]
  const failedResponse = assetResponses.find((response) => response.error)
  if (failedResponse?.error) {
    throw new Error(failedResponse.error)
  }

  return {
    totalAssets: assetResponses.reduce((sum, response) => sum + getAssetCountFromResponse(response), 0),
    openPortsRes,
  }
}

export default function CubeSightReportingPage() {
  const { selectedOrganizations } = useCubeSightUI()
  const { organizations } = useOrganizations()
  const {
    postureScore: riskProfilePostureScore,
    criticalCount: riskProfileCriticalCount,
    highestSeverity: riskProfileHighestSeverity,
  } = useRiskProfileData()
  const { toast } = useToast()
  const toastRef = useRef(toast)
  toastRef.current = toast

  const [reportType, setReportType] = useState<ReportType>("executive-summary")
  const [language, setLanguage] = useState<CubeSightReportLanguage>("English")
  const [timeRange, setTimeRange] = useState("Last 30 days")
  const [customRange, setCustomRange] = useState({ from: "", to: "" })
  const [selectedReportOrgId, setSelectedReportOrgId] = useState<string>("")
  const [metrics, setMetrics] = useState<ReportMetrics>(defaultMetrics)
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [format, setFormat] = useState("PDF Document")
  const [scheduledEnabled, setScheduledEnabled] = useState(false)
  const [scheduleReportType, setScheduleReportType] = useState<CubeSightScheduleReportType>("executive-summary")
  const [scheduleLanguage, setScheduleLanguage] = useState<CubeSightReportLanguage>("English")
  const [scheduleFrequency, setScheduleFrequency] = useState<ScheduleFrequency>("WEEKLY")
  const [scheduleTime, setScheduleTime] = useState("09:00")
  const [scheduleTimezone, setScheduleTimezone] = useState("UTC")
  const [scheduleDayOfWeek, setScheduleDayOfWeek] = useState<number>(1)
  const [scheduleDayOfMonth, setScheduleDayOfMonth] = useState<number>(1)
  const [scheduleRecipients, setScheduleRecipients] = useState("")
  const [confirmScheduleOpen, setConfirmScheduleOpen] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [pendingDeleteScheduleId, setPendingDeleteScheduleId] = useState<string | null>(null)
  const [isDeletingSchedule, setIsDeletingSchedule] = useState(false)
  const [isSavingSchedule, setIsSavingSchedule] = useState(false)
  const [isLoadingSchedules, setIsLoadingSchedules] = useState(false)
  const [scheduledReports, setScheduledReports] = useState<ScheduledReport[]>([])
  const [activeScheduleId, setActiveScheduleId] = useState<string | null>(null)

  useEffect(() => {
    document.documentElement.classList.add("asset-stable-scroll")
    return () => {
      document.documentElement.classList.remove("asset-stable-scroll")
    }
  }, [])

  const reportOrgs = useMemo(() => {
    if (selectedOrganizations.length === 0) {
      return []
    }
    return organizations.filter(
      (org) => org.numericId != null && selectedOrganizations.includes(org.numericId),
    )
  }, [organizations, selectedOrganizations])

  useEffect(() => {
    if (reportOrgs.length === 1 && !selectedReportOrgId) {
      setSelectedReportOrgId(reportOrgs[0].id)
    } else if (reportOrgs.length > 1 && selectedReportOrgId && !reportOrgs.some((org) => org.id === selectedReportOrgId)) {
      setSelectedReportOrgId(reportOrgs[0].id)
    } else if (reportOrgs.length === 0) {
      setSelectedReportOrgId("")
    }
  }, [reportOrgs, selectedReportOrgId])

  const selectedReportOrg = useMemo(
    () => reportOrgs.find((org) => org.id === selectedReportOrgId),
    [reportOrgs, selectedReportOrgId],
  )

  const dateRange = useMemo(() => {
    if (timeRange === "Custom Range") {
      return { from: customRange.from || "--", to: customRange.to || "--" }
    }
    const to = new Date()
    const from = new Date()
    if (timeRange === "Last 24 hours") {
      from.setHours(to.getHours() - 24)
    } else if (timeRange === "Last 7 days") {
      from.setDate(to.getDate() - 7)
    } else if (timeRange === "Last 30 days") {
      from.setDate(to.getDate() - 30)
    } else if (timeRange === "Last 90 days") {
      from.setDate(to.getDate() - 90)
    } else if (timeRange === "Last year") {
      from.setDate(to.getDate() - 365)
    }
    const toIsoDate = (date: Date) => date.toISOString().slice(0, 10)
    return { from: toIsoDate(from), to: toIsoDate(to) }
  }, [customRange.from, customRange.to, timeRange])

  const riskProfileDisplay = useMemo(() => {
    if (riskProfilePostureScore == null) return null
    return getDisplayScoreAndLabel(
      riskProfilePostureScore,
      riskProfileCriticalCount,
      riskProfileHighestSeverity?.toLowerCase() ?? null,
    )
  }, [riskProfileCriticalCount, riskProfileHighestSeverity, riskProfilePostureScore])

  const activeSchedule = useMemo(
    () => (activeScheduleId ? scheduledReports.find((schedule) => String(schedule.id) === activeScheduleId) ?? null : null),
    [activeScheduleId, scheduledReports],
  )

  const timezoneOptions = useMemo(() => buildTimezoneOptions(scheduleTimezone), [scheduleTimezone])

  useEffect(() => {
    if (typeof Intl !== "undefined") {
      const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone
      if (browserTimezone) {
        setScheduleTimezone(browserTimezone)
      }
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const fetchMetrics = async () => {
      if (!selectedReportOrgId || !selectedReportOrg) {
        if (!cancelled) setMetrics(defaultMetrics)
        return
      }

      if (!cancelled) setIsLoadingMetrics(true)
      try {
        const token =
          typeof window !== "undefined"
            ? window.localStorage.getItem("cybercube_token") || window.localStorage.getItem("cyber_cube_auth_token")
            : null
        const headers: HeadersInit = {
          Accept: "application/json",
        }
        if (token) {
          headers["Authorization"] = `Bearer ${token}`
        }

        const orgIdForMetrics = String(selectedReportOrg.numericId)
        const issueParams = new URLSearchParams()
        issueParams.set("org_id", orgIdForMetrics)
        issueParams.set("org_id_numeric", orgIdForMetrics)

        const [issuesRes, assetsRes, assetMetrics] = await Promise.all([
          fetch(`/api/dashboard/issues?${issueParams.toString()}`, { method: "GET", headers }),
          fetch(`/api/dashboard/assets?${issueParams.toString()}`, { method: "GET", headers }),
          fetchOrganizationAssetMetrics(orgIdForMetrics),
        ])

        if (cancelled) return

        const issuesJson = await issuesRes.json().catch(() => ({}))
        const assetsJson = await assetsRes.json().catch(() => ({}))
        if (!issuesRes.ok) {
          throw new Error(issuesJson?.error || "Failed to load issue metrics")
        }
        if (!assetsRes.ok) {
          throw new Error(assetsJson?.error || "Failed to load asset metrics")
        }
        const openPortsRes = assetMetrics.openPortsRes

        const severityRaw = issuesJson?.severityCounts ?? {}
        const totalFindings = toSafeNumber(issuesJson?.totalIssues)
        const severity: SeverityCounts = {
          critical: toSafeNumber(severityRaw.critical),
          high: toSafeNumber(severityRaw.high),
          medium: toSafeNumber(severityRaw.medium),
          low: toSafeNumber(severityRaw.low),
          info: toSafeNumber(severityRaw.info ?? severityRaw.informational),
        }
        const severityTotal = severity.critical + severity.high + severity.medium + severity.low + severity.info
        if (totalFindings > severityTotal) {
          severity.info += totalFindings - severityTotal
        }

        const issueTypeCounts = issuesJson?.issueTypeCounts ?? {}
        let misconfiguration = 0
        let vulnerability = 0
        let shadowIt = 0
        let otherFindings = 0
        for (const [rawType, rawCount] of Object.entries(issueTypeCounts)) {
          const type = String(rawType).toLowerCase()
          const count = toSafeNumber(rawCount)
          if (type.includes("misconfig") || type.includes("misconfiguration") || type.includes("configuration")) {
            misconfiguration += count
          } else if (type.includes("vuln") || type.includes("vulnerability") || type.includes("cve")) {
            vulnerability += count
          } else if (type.includes("shadow")) {
            shadowIt += count
          } else {
            otherFindings += count
          }
        }
        const categorizedFindings = misconfiguration + vulnerability + shadowIt + otherFindings
        if (totalFindings > categorizedFindings) {
          otherFindings += totalFindings - categorizedFindings
        }

        const openPortsData = openPortsRes.data
        let openPortsList: unknown[] = []
        if (Array.isArray(openPortsData)) {
          openPortsList = openPortsData
        } else if (
          openPortsData &&
          typeof openPortsData === "object" &&
          Array.isArray((openPortsData as { data?: unknown[] }).data)
        ) {
          openPortsList = (openPortsData as { data: unknown[] }).data
        }
        let https = 0
        let ssh = 0
        let rdp = 0
        let other = 0
        for (const row of openPortsList as Record<string, unknown>[]) {
          const serviceValue =
            (typeof row.service_name === "string" && row.service_name) ||
            (typeof row.service === "string" && row.service) ||
            (typeof row.serviceName === "string" && row.serviceName) ||
            (typeof row.name === "string" && row.name) ||
            ""
          const bucket = classifyServiceName(String(serviceValue))
          if (bucket === "https") https += 1
          else if (bucket === "ssh") ssh += 1
          else if (bucket === "rdp") rdp += 1
          else other += 1
        }

        const computedScore = postureScoreFromCounts(severity, totalFindings)
        const highestSeverity = highestSeverityFromCounts(severity)
        const display = getDisplayScoreAndLabel(computedScore, severity.critical, highestSeverity)
        const riskDisplay =
          riskProfilePostureScore == null
            ? null
            : getDisplayScoreAndLabel(
                riskProfilePostureScore,
                riskProfileCriticalCount,
                riskProfileHighestSeverity?.toLowerCase() ?? null,
              )
        const securityScore = riskDisplay?.score ?? display.score

        if (!cancelled) {
          setMetrics({
            securityScore,
            riskLevel: riskDisplay?.label ?? display.label,
          totalAssets: assetMetrics.totalAssets || getTotalAssetsFromCounts(assetsJson?.assetCounts),
          totalFindings,
          severity,
          categories: {
            misconfiguration,
            vulnerability,
            shadowIt,
            other: otherFindings,
          },
          services: {
            total: openPortsList.length,
            https,
            ssh,
            rdp,
            other,
          },
        })
        }
      } catch (error) {
        if (cancelled) return
        const message = error instanceof Error ? error.message : "Failed to load report metrics"
        setMetrics(defaultMetrics)
        toastRef.current({
          title: "Metrics load failed",
          description: message,
          variant: "destructive",
        })
      } finally {
        if (!cancelled) setIsLoadingMetrics(false)
      }
    }

    void fetchMetrics()
    return () => {
      cancelled = true
    }
  }, [
    riskProfileCriticalCount,
    riskProfileHighestSeverity,
    riskProfilePostureScore,
    selectedReportOrg,
    selectedReportOrgId,
  ])

  const includedSectionLabel = useMemo(
    () => cubeSightReportIncludedSectionLabel(reportType),
    [reportType],
  )

  const reportPeriodLabel = useMemo(() => {
    if (reportType === "technology-watch-report") {
      return technologyWatchPeriodLabel()
    }
    return timeRange
  }, [reportType, timeRange])

  const buildReportConfiguration = () => ({
    reportName: CUBESIGHT_SCHEDULE_SUBJECT,
    platform: "cubesight",
    sections: [cubeSightScheduleSectionId(scheduleReportType)],
    format: mapUiFormatToApi(format),
    language: mapUiLanguageToApi(scheduleLanguage),
    organizationId: selectedReportOrg?.id,
    organizationName: selectedReportOrg?.name ?? "",
  })

  const fetchScheduledReports = async (orgId: string, options?: { bustCache?: boolean }) => {
    setIsLoadingSchedules(true)
    try {
      const cacheBustSuffix = options?.bustCache ? `?_=${Date.now()}` : ""
      const endpoint = `/organizations/${encodeURIComponent(orgId)}/scheduled-reports${cacheBustSuffix}`
      const response = await apiClient.get<ScheduledReport[]>(endpoint, undefined, true)
      if (response.error) {
        throw new Error(response.error)
      }
      const list = filterCubeSightScheduledReports(normalizeScheduledReportsList(response.data))
      setScheduledReports(list)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to load scheduled reports"
      setScheduledReports([])
      toastRef.current({
        title: "Failed to load schedules",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsLoadingSchedules(false)
    }
  }

  useEffect(() => {
    setScheduledReports([])
    setActiveScheduleId(null)
    if (!selectedReportOrgId) return
    void fetchScheduledReports(selectedReportOrgId, { bustCache: true })
  }, [selectedReportOrgId])

  const resetScheduleForm = () => {
    setActiveScheduleId(null)
    setScheduledEnabled(false)
    setScheduleReportType("executive-summary")
    setScheduleLanguage("English")
    setScheduleFrequency("WEEKLY")
    setScheduleTime("09:00")
    setScheduleDayOfWeek(1)
    setScheduleDayOfMonth(1)
    setScheduleRecipients("")
  }

  const applyScheduleToForm = (schedule: ScheduledReport) => {
    const configuration = schedule.reportConfiguration ?? {}
    setActiveScheduleId(String(schedule.id))
    setScheduledEnabled(true)
    setScheduleFrequency(schedule.frequency)
    setScheduleTime(toTimeValue(schedule.scheduleHour ?? 9, schedule.scheduleMinute ?? 0))
    setScheduleTimezone(schedule.timezone || "UTC")
    setScheduleDayOfWeek(Number(schedule.dayOfWeek ?? 1))
    setScheduleDayOfMonth(Number(schedule.dayOfMonth ?? 1))
    setScheduleRecipients((schedule.recipientEmails ?? []).join(", "))
    setScheduleReportType(mapCubeSightApiReportTypeToUi(schedule.reportType ?? configuration.reportType))
    setScheduleLanguage(mapApiLanguageToUi(configuration.language))
    setFormat(mapApiFormatToUi(configuration.format))
    const configOrgId = configuration.organizationId || (schedule.organizationId != null ? String(schedule.organizationId) : "")
    if (configOrgId && reportOrgs.some((org) => org.id === configOrgId)) {
      setSelectedReportOrgId(configOrgId)
    }
  }

  const validateScheduleInput = () => {
    if (!selectedReportOrgId) {
      toastRef.current({
        title: "Select organization",
        description: "Choose an organization before scheduling.",
        variant: "destructive",
      })
      return null
    }
    const recipients = parseRecipients(scheduleRecipients)
    if (recipients.length === 0) {
      toastRef.current({
        title: "Recipients required",
        description: "Add at least one recipient email.",
        variant: "destructive",
      })
      return null
    }
    const parsedTime = parseScheduleTime(scheduleTime)
    if (!parsedTime) {
      toastRef.current({
        title: "Invalid time",
        description: "Please provide a valid schedule time.",
        variant: "destructive",
      })
      return null
    }
    if (scheduleFrequency === "WEEKLY" && (scheduleDayOfWeek < 0 || scheduleDayOfWeek > 6)) {
      toastRef.current({
        title: "Invalid weekday",
        description: "Select a weekday value from 0 to 6.",
        variant: "destructive",
      })
      return null
    }
    if (
      (scheduleFrequency === "MONTHLY" || scheduleFrequency === "QUARTERLY") &&
      (scheduleDayOfMonth < 1 || scheduleDayOfMonth > 31)
    ) {
      toastRef.current({
        title: "Invalid day of month",
        description: "Select a day value from 1 to 31.",
        variant: "destructive",
      })
      return null
    }
    return { recipients, parsedTime }
  }

  const handleSaveSchedule = async () => {
    const validated = validateScheduleInput()
    if (!validated || !selectedReportOrgId) return false

    const isEditing = Boolean(activeScheduleId)
    const { recipients, parsedTime } = validated
    const payload: Record<string, unknown> = {
      reportConfiguration: buildReportConfiguration(),
      reportType: mapCubeSightUiReportTypeToApi(scheduleReportType),
      recipientEmails: recipients,
      frequency: scheduleFrequency,
      timezone: scheduleTimezone || "UTC",
      scheduleHour: parsedTime.hour,
      scheduleMinute: parsedTime.minute,
      enabled: scheduledEnabled,
    }

    if (scheduleFrequency === "WEEKLY") {
      payload.dayOfWeek = scheduleDayOfWeek
    }
    if (scheduleFrequency === "MONTHLY" || scheduleFrequency === "QUARTERLY") {
      payload.dayOfMonth = scheduleDayOfMonth
    }

    let patchPayload: Record<string, unknown> | null = null
    if (activeScheduleId && activeSchedule) {
      patchPayload = {}
      const previousReportConfiguration = activeSchedule.reportConfiguration ?? {}
      if (!isSameJsonValue(payload.reportConfiguration, previousReportConfiguration)) {
        patchPayload.reportConfiguration = payload.reportConfiguration
      }
      const previousReportType = activeSchedule.reportType ?? previousReportConfiguration.reportType
      if (payload.reportType !== previousReportType) {
        patchPayload.reportType = payload.reportType
      }
      if (!isSameJsonValue(payload.recipientEmails, activeSchedule.recipientEmails ?? [])) {
        patchPayload.recipientEmails = payload.recipientEmails
      }
      if (payload.frequency !== activeSchedule.frequency) {
        patchPayload.frequency = payload.frequency
      }
      if (payload.timezone !== (activeSchedule.timezone || "UTC")) {
        patchPayload.timezone = payload.timezone
      }
      if (payload.scheduleHour !== (activeSchedule.scheduleHour ?? 0)) {
        patchPayload.scheduleHour = payload.scheduleHour
      }
      if (payload.scheduleMinute !== (activeSchedule.scheduleMinute ?? 0)) {
        patchPayload.scheduleMinute = payload.scheduleMinute
      }
      if (payload.enabled !== Boolean(activeSchedule.enabled)) {
        patchPayload.enabled = payload.enabled
      }
      if (payload.frequency === "WEEKLY" && payload.dayOfWeek !== activeSchedule.dayOfWeek) {
        patchPayload.dayOfWeek = payload.dayOfWeek
      }
      if (
        (payload.frequency === "MONTHLY" || payload.frequency === "QUARTERLY") &&
        payload.dayOfMonth !== activeSchedule.dayOfMonth
      ) {
        patchPayload.dayOfMonth = payload.dayOfMonth
      }

      if (Object.keys(patchPayload).length === 0) {
        toastRef.current({
          title: "No changes detected",
          description: "Update at least one field before saving.",
        })
        return true
      }
    }

    setIsSavingSchedule(true)
    try {
      const base = `/organizations/${encodeURIComponent(selectedReportOrgId)}/scheduled-reports`
      const response = activeScheduleId
        ? await apiClient.patch<ScheduledReport>(
            `${base}/${encodeURIComponent(activeScheduleId)}`,
            patchPayload ?? payload,
            undefined,
            true,
          )
        : await apiClient.post<ScheduledReport>(base, payload, undefined, true)

      if (response.error) {
        throw new Error(response.error)
      }

      toastRef.current({
        title: isEditing ? "Schedule updated" : "Schedule activated",
        description: "Scheduled report delivery has been saved.",
      })

      const savedRow = response.data && typeof response.data === "object" ? (response.data as ScheduledReport) : null
      if (savedRow?.id !== undefined && savedRow?.id !== null && isCubeSightScheduledReport(savedRow)) {
        setScheduledReports((prev) => {
          const id = String(savedRow.id)
          const next = prev.filter((row) => String(row.id) !== id)
          return [savedRow, ...next]
        })
      } else {
        await fetchScheduledReports(selectedReportOrgId, { bustCache: true })
      }
      resetScheduleForm()
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to save schedule"
      toastRef.current({
        title: "Unable to save schedule",
        description: message,
        variant: "destructive",
      })
      return false
    } finally {
      setIsSavingSchedule(false)
    }
  }

  const handleDeleteSchedule = async (scheduleId: string | number) => {
    if (!selectedReportOrgId) return false
    setIsDeletingSchedule(true)
    try {
      const endpoint = `/organizations/${encodeURIComponent(selectedReportOrgId)}/scheduled-reports/${encodeURIComponent(String(scheduleId))}`
      const response = await apiClient.delete(endpoint, undefined, true)
      if (response.error) {
        throw new Error(response.error)
      }
      toastRef.current({ title: "Schedule deleted", description: "Scheduled report has been removed." })
      if (activeScheduleId === String(scheduleId)) {
        resetScheduleForm()
      }
      await fetchScheduledReports(selectedReportOrgId, { bustCache: true })
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to delete schedule"
      toastRef.current({ title: "Delete failed", description: message, variant: "destructive" })
      return false
    } finally {
      setIsDeletingSchedule(false)
    }
  }

  const openDeleteScheduleConfirm = (scheduleId: string | number) => {
    setPendingDeleteScheduleId(String(scheduleId))
    setConfirmDeleteOpen(true)
  }

  const handleToggleScheduledReport = async (schedule: ScheduledReport, enabled: boolean) => {
    if (!selectedReportOrgId) return
    setScheduledReports((prev) =>
      prev.map((row) => (String(row.id) === String(schedule.id) ? { ...row, enabled } : row)),
    )
    if (activeScheduleId === String(schedule.id)) {
      setScheduledEnabled(enabled)
    }
    try {
      const endpoint = `/organizations/${encodeURIComponent(selectedReportOrgId)}/scheduled-reports/${encodeURIComponent(String(schedule.id))}`
      const response = await apiClient.patch(endpoint, { enabled }, undefined, true)
      if (response.error) {
        throw new Error(response.error)
      }
      toastRef.current({
        title: enabled ? "Schedule enabled" : "Schedule paused",
        description: enabled
          ? "Scheduled report delivery has been re-enabled."
          : "Scheduled report delivery has been paused.",
      })
      await fetchScheduledReports(selectedReportOrgId, { bustCache: true })
    } catch (error) {
      setScheduledReports((prev) =>
        prev.map((row) => (String(row.id) === String(schedule.id) ? { ...row, enabled: !enabled } : row)),
      )
      if (activeScheduleId === String(schedule.id)) {
        setScheduledEnabled(!enabled)
      }
      const message = error instanceof Error ? error.message : "Failed to update schedule status"
      toastRef.current({ title: "Update failed", description: message, variant: "destructive" })
    }
  }

  const downloadPdfBlob = (response: Response, fallbackFilename: string) => {
    return response.blob().then((blob) => {
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download =
        response.headers.get("Content-Disposition")?.match(/filename="?([^";]+)"?/)?.[1] ?? fallbackFilename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    })
  }

  const handleGenerateReport = async () => {
    if (!selectedReportOrg) {
      toast({
        title: "Select organization",
        description: "Please select an organization before generating a report.",
        variant: "destructive",
      })
      return
    }

    setIsGenerating(true)
    try {
      if (reportType === "assets-inventory") {
        const organizationId = selectedReportOrg.numericId
        if (organizationId == null) {
          throw new Error("Organization numeric ID is required to generate the Assets Inventory report.")
        }
        const payload = buildAssetsInventoryReportRequest({
          organizationId,
          period: timeRange,
          language,
          format: "pdf",
        })
        const response = await fetchWithAuth("/api/cubex/reports/cubesight-assets-inventory", {
          method: "POST",
          body: JSON.stringify(payload),
        })
        if (!response.ok) {
          const err = await response.json().catch(() => ({}))
          throw new Error((err as { error?: string }).error || "Failed to generate report")
        }
        const safeOrg = selectedReportOrg.name.replace(/[^a-z0-9]/gi, "-").toLowerCase()
        const langSuffix = language === "Arabic" ? "-ar" : ""
        await downloadPdfBlob(response, `cubesight-assets-inventory-${safeOrg}${langSuffix}.pdf`)
        toast({
          title: "Report ready",
          description: "Your Assets Inventory report has been downloaded.",
        })
        return
      }

      if (reportType === "technology-watch-report") {
        const organizationId = selectedReportOrg.numericId
        if (organizationId == null) {
          throw new Error("Organization numeric ID is required to generate the Technology Watch report.")
        }
        const payload = buildTechnologyWatchReportRequest({
          organizationId,
          language,
          format: "pdf",
        })
        const response = await fetchWithAuth("/api/cubex/reports/cubesight-technology-watch", {
          method: "POST",
          body: JSON.stringify(payload),
        })
        if (!response.ok) {
          const err = await response.json().catch(() => ({}))
          throw new Error((err as { error?: string }).error || "Failed to generate report")
        }
        const safeOrg = selectedReportOrg.name.replace(/[^a-z0-9]/gi, "-").toLowerCase()
        const langSuffix = language === "Arabic" ? "-ar" : ""
        await downloadPdfBlob(response, `cubesight-technology-watch-${safeOrg}${langSuffix}.pdf`)
        toast({
          title: "Report ready",
          description: "Your Technology Watch report has been downloaded.",
        })
        return
      }

      const periodStart = dateRange.from !== "--" ? dateRange.from : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      const periodEnd = dateRange.to !== "--" ? dateRange.to : new Date().toISOString().slice(0, 10)
      if (!riskProfileDisplay) {
        toast({
          title: "Risk Profile score unavailable",
          description: "Risk Profile score must load before generating the report.",
          variant: "destructive",
        })
        return
      }
      const reportMetrics = {
        ...metrics,
        securityScore: riskProfileDisplay.score,
        riskLevel: riskProfileDisplay.label,
      }

      const response = await fetch("/api/cubesight/reports/executive-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgName: selectedReportOrg.name,
          periodStart,
          periodEnd,
          timeRangeLabel: timeRange,
          format: "pdf",
          language,
          reportData: reportMetrics,
        }),
      })
      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(err?.error || "Failed to generate report")
      }

      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download =
        response.headers.get("Content-Disposition")?.match(/filename="?([^";]+)"?/)?.[1] ?? "cubesight-easm-executive-summary.pdf"
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      toast({
        title: "Report ready",
        description: "Your report has been downloaded.",
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to generate report"
      toast({
        title: "Generation failed",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex flex-col min-w-0 w-full overflow-x-hidden p-4 sm:p-6">
          <div className="w-full max-w-full min-w-0 mx-auto lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px] space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold text-balance">Generate Reports</h1>
              <Badge variant="secondary">CubeSight</Badge>
            </div>

            <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
              <div className="space-y-4">
                <Card className="border border-border/70 bg-card/70">
                  <CardHeader>
                    <CardTitle>Report Configuration</CardTitle>
                    <CardDescription>Configure your report settings and content</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Report type</p>
                    <Select value={reportType} onValueChange={(value) => setReportType(value as ReportType)}>
                      <SelectTrigger className="h-9 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="executive-summary">{CUBESIGHT_REPORT_TYPE_LABELS["executive-summary"]}</SelectItem>
                        <SelectItem value="assets-inventory">{CUBESIGHT_REPORT_TYPE_LABELS["assets-inventory"]}</SelectItem>
                        <SelectItem value="technology-watch-report">
                          {CUBESIGHT_REPORT_TYPE_LABELS["technology-watch-report"]}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Language</p>
                    <Select value={language} onValueChange={(value) => setLanguage(value as CubeSightReportLanguage)}>
                      <SelectTrigger className="h-9 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="English">English</SelectItem>
                        <SelectItem value="Arabic">Arabic</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Format</p>
                    <Select value={format} onValueChange={setFormat}>
                      <SelectTrigger className="h-9 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PDF Document">PDF Document</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {reportType === "technology-watch-report" ? "Period" : "Time Range"}
                    </p>
                    {reportType === "technology-watch-report" ? (
                      <Input value={reportPeriodLabel} readOnly disabled className="h-9" />
                    ) : (
                      <Select value={timeRange} onValueChange={setTimeRange}>
                        <SelectTrigger className="h-9 w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Last 24 hours">Last 24 hours</SelectItem>
                          <SelectItem value="Last 7 days">Last 7 days</SelectItem>
                          <SelectItem value="Last 30 days">Last 30 days</SelectItem>
                          <SelectItem value="Last 90 days">Last 90 days</SelectItem>
                          <SelectItem value="Last year">Last year</SelectItem>
                          <SelectItem value="Custom Range">Custom range</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  {reportType !== "technology-watch-report" && timeRange === "Custom Range" && (
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">From</p>
                        <Input
                          type="date"
                          value={customRange.from}
                          onChange={(event) => setCustomRange((prev) => ({ ...prev, from: event.target.value }))}
                          className="h-9"
                        />
                      </div>
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">To</p>
                        <Input
                          type="date"
                          value={customRange.to}
                          onChange={(event) => setCustomRange((prev) => ({ ...prev, to: event.target.value }))}
                          className="h-9"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
                    <Select
                      value={selectedReportOrgId || (reportOrgs.length === 1 ? reportOrgs[0].id : "")}
                      onValueChange={setSelectedReportOrgId}
                      disabled={reportOrgs.length === 0}
                    >
                      <SelectTrigger className="h-9 w-full">
                        <SelectValue placeholder={reportOrgs.length === 0 ? "Select organizations from the header" : "Select organization"} />
                      </SelectTrigger>
                      <SelectContent>
                        {reportOrgs.map((org) => (
                          <SelectItem key={org.id} value={org.id}>
                            {org.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                    <Button
                      className="w-full"
                      onClick={handleGenerateReport}
                      disabled={
                        isGenerating ||
                        (reportType === "executive-summary" && (isLoadingMetrics || !riskProfileDisplay)) ||
                        !selectedReportOrg
                      }
                    >
                      {isGenerating ? "Generating..." : "Generate Report"}
                    </Button>
                  </CardContent>
                </Card>

                <Card className="border border-border/70 bg-card/70">
                  <CardHeader>
                    <CardTitle>Report Delivery</CardTitle>
                    <CardDescription>Configure one-time or scheduled delivery.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                      <div className="flex items-center gap-2">
                        <div>
                          <p className="text-sm font-semibold text-foreground">Scheduled report</p>
                          <p className="text-xs text-muted-foreground">Send this report automatically.</p>
                        </div>
                      </div>
                      <Switch checked={scheduledEnabled} onCheckedChange={setScheduledEnabled} />
                    </div>
                    {!scheduledEnabled && (
                      <p className="text-xs text-muted-foreground">One-time report will be generated on demand.</p>
                    )}
                    {scheduledEnabled && (
                      <div className="space-y-4">
                        <div className="grid gap-3 md:grid-cols-2">
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Report Type</p>
                            <Select
                              value={scheduleReportType}
                              onValueChange={(value) => setScheduleReportType(value as CubeSightScheduleReportType)}
                            >
                              <SelectTrigger className="h-9 w-full">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="executive-summary">{CUBESIGHT_REPORT_TYPE_LABELS["executive-summary"]}</SelectItem>
                                <SelectItem value="assets-inventory">{CUBESIGHT_REPORT_TYPE_LABELS["assets-inventory"]}</SelectItem>
                                <SelectItem value="technology-watch-report">
                                  {CUBESIGHT_REPORT_TYPE_LABELS["technology-watch-report"]}
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Language</p>
                            <Select
                              value={scheduleLanguage}
                              onValueChange={(value) => setScheduleLanguage(value as CubeSightReportLanguage)}
                            >
                              <SelectTrigger className="h-9 w-full">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="English">English</SelectItem>
                                <SelectItem value="Arabic">Arabic</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Frequency</p>
                            <Select
                              value={scheduleFrequency}
                              onValueChange={(value) => setScheduleFrequency(value as ScheduleFrequency)}
                            >
                              <SelectTrigger className="h-9 w-full">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="DAILY">Last 24 hours</SelectItem>
                                <SelectItem value="WEEKLY">Last 7 days</SelectItem>
                                <SelectItem value="MONTHLY">Last 30 days</SelectItem>
                                <SelectItem value="QUARTERLY">Quarterly</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Time</p>
                            <Input
                              type="time"
                              value={scheduleTime}
                              onChange={(event) => setScheduleTime(event.target.value)}
                              className="h-9"
                            />
                          </div>
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Timezone</p>
                            <Select value={scheduleTimezone} onValueChange={setScheduleTimezone}>
                              <SelectTrigger className="h-9 w-full">
                                <SelectValue placeholder="Select timezone" />
                              </SelectTrigger>
                              <SelectContent className="max-h-64">
                                {timezoneOptions.map((timezone) => (
                                  <SelectItem key={timezone} value={timezone}>
                                    {timezone}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          {scheduleFrequency === "WEEKLY" && (
                            <div className="space-y-2">
                              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Weekday</p>
                              <Select value={String(scheduleDayOfWeek)} onValueChange={(value) => setScheduleDayOfWeek(Number(value))}>
                                <SelectTrigger className="h-9 w-full">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="0">Sunday</SelectItem>
                                  <SelectItem value="1">Monday</SelectItem>
                                  <SelectItem value="2">Tuesday</SelectItem>
                                  <SelectItem value="3">Wednesday</SelectItem>
                                  <SelectItem value="4">Thursday</SelectItem>
                                  <SelectItem value="5">Friday</SelectItem>
                                  <SelectItem value="6">Saturday</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                          {(scheduleFrequency === "MONTHLY" || scheduleFrequency === "QUARTERLY") && (
                            <div className="space-y-2">
                              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Day of Month</p>
                              <Input
                                type="number"
                                min={1}
                                max={31}
                                value={scheduleDayOfMonth}
                                onChange={(event) => setScheduleDayOfMonth(Number(event.target.value))}
                                className="h-9"
                              />
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Email Recipients</p>
                          <Textarea
                            value={scheduleRecipients}
                            onChange={(event) => setScheduleRecipients(event.target.value)}
                            className="min-h-[84px]"
                            placeholder="security@company.com, soc@company.com"
                          />
                          <p className="text-[11px] text-muted-foreground">
                            Add multiple emails separated by comma, semicolon, or new line.
                          </p>
                        </div>
                        <div className="space-y-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Subject Line</p>
                          <Input value={CUBESIGHT_SCHEDULE_SUBJECT} readOnly disabled className="h-9" />
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <Button className="w-full" onClick={() => setConfirmScheduleOpen(true)} disabled={isSavingSchedule}>
                            {activeScheduleId ? "Update Schedule" : "Activate Schedule"}
                          </Button>
                          <Button className="w-full" variant="secondary" onClick={resetScheduleForm} disabled={isSavingSchedule}>
                            Reset
                          </Button>
                        </div>
                      </div>
                    )}

                    {selectedReportOrgId && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Saved Schedules</p>
                        {isLoadingSchedules ? (
                          <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2 text-xs text-muted-foreground">
                            Loading schedules...
                          </div>
                        ) : scheduledReports.length === 0 ? (
                          <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2 text-xs text-muted-foreground">
                            No saved schedules for this organization.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {scheduledReports.map((schedule) => {
                              const config = schedule.reportConfiguration ?? {}
                              const reportTypeLabel = formatCubeSightScheduledReportTypeLabel(
                                schedule.reportType ?? config.reportType,
                              )
                              const languageLabel = mapApiLanguageToUi(config.language) === "Arabic" ? "Arabic" : "English"
                              const formatLabel = mapApiFormatToUi(config.format)
                              const orgLabel = config.organizationName || selectedReportOrg?.name || "—"
                              return (
                                <div key={String(schedule.id)} className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                                  <p className="mb-1 text-[11px] text-muted-foreground">
                                    {reportTypeLabel} • {languageLabel} • {formatLabel} • {orgLabel}
                                  </p>
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                      <p className="text-sm font-semibold text-foreground">
                                        {schedule.reportConfiguration?.reportName || schedule.name || "Scheduled report"}
                                      </p>
                                      <p className="text-xs text-muted-foreground">
                                        {schedule.frequency} at {toTimeValue(schedule.scheduleHour, schedule.scheduleMinute)} ({schedule.timezone || "UTC"})
                                      </p>
                                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                        <Mail className="h-3.5 w-3.5" />
                                        <span>{(schedule.recipientEmails ?? []).join(", ") || "No recipients"}</span>
                                      </p>
                                      <p className="text-xs text-muted-foreground">Next run: {formatApiDateTime(schedule.nextRunAt)}</p>
                                      <p className="text-xs text-muted-foreground">Last run: {formatApiDateTime(schedule.lastRunAt)}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <Switch
                                        checked={Boolean(schedule.enabled)}
                                        onCheckedChange={(checked) => void handleToggleScheduledReport(schedule, checked)}
                                      />
                                      <Button variant="ghost" size="icon" onClick={() => applyScheduleToForm(schedule)} aria-label="Edit schedule">
                                        <Pencil className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => openDeleteScheduleConfirm(schedule.id)}
                                        aria-label="Delete schedule"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              <Card className="border border-border/70 bg-card/70">
                <CardHeader>
                  <CardTitle>Report Preview</CardTitle>
                  <CardDescription>Preview of your configured report settings</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs uppercase tracking-wide text-muted-foreground">Report type</span>
                    </div>
                    <span className="font-semibold text-foreground">{CUBESIGHT_REPORT_TYPE_LABELS[reportType]}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs uppercase tracking-wide text-muted-foreground">Language</span>
                    </div>
                    <span className="font-semibold text-foreground">{language}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs uppercase tracking-wide text-muted-foreground">Format</span>
                    </div>
                    <span className="font-semibold text-foreground">{format}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs uppercase tracking-wide text-muted-foreground">Organization</span>
                    </div>
                    <span className="font-semibold text-foreground">{selectedReportOrg?.name ?? "—"}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <TimerReset className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs uppercase tracking-wide text-muted-foreground">
                        {reportType === "technology-watch-report" ? "Period" : "Time Range"}
                      </span>
                    </div>
                    <span className="font-semibold text-foreground">{reportPeriodLabel}</span>
                  </div>
                  {reportType !== "technology-watch-report" && (
                  <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Date Range</p>
                    <p className="mt-1 font-semibold text-foreground">
                      {dateRange.from} → {dateRange.to}
                    </p>
                  </div>
                  )}
                  <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Included section</p>
                    <p className="mt-1 font-semibold text-foreground">{includedSectionLabel}</p>
                  </div>
                  {reportType === "executive-summary" && isLoadingMetrics && (
                    <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2 text-xs text-muted-foreground">
                      Loading organization metrics...
                    </div>
                  )}
                  {reportType === "assets-inventory" && !isLoadingMetrics && metrics.totalAssets > 0 && (
                    <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">Asset count</p>
                      <p className="mt-1 font-semibold text-foreground">{metrics.totalAssets}</p>
                    </div>
                  )}
                  {scheduledEnabled && (
                    <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">Scheduled Delivery</p>
                      <p className="mt-1 flex items-center gap-2 font-semibold text-foreground">
                        <CalendarClock className="h-4 w-4 text-muted-foreground" />
                        {scheduleFrequency} at {scheduleTime}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">Timezone: {scheduleTimezone || "UTC"}</p>
                      <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                        <Mail className="h-3.5 w-3.5" />
                        {scheduleRecipients || "No recipients set"}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>

      <Dialog open={confirmScheduleOpen} onOpenChange={setConfirmScheduleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{activeScheduleId ? "Update scheduled report?" : "Activate scheduled report?"}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This schedule will deliver CubeSight reports to the selected recipients automatically.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmScheduleOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={isSavingSchedule}
              onClick={async () => {
                const saved = await handleSaveSchedule()
                if (saved) {
                  setConfirmScheduleOpen(false)
                }
              }}
            >
              {isSavingSchedule ? "Saving..." : "Confirm"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={confirmDeleteOpen}
        onOpenChange={(open) => {
          setConfirmDeleteOpen(open)
          if (!open) setPendingDeleteScheduleId(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete scheduled report?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This will permanently remove the scheduled delivery and stop future report emails to the configured recipients.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setConfirmDeleteOpen(false)
                setPendingDeleteScheduleId(null)
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={isDeletingSchedule || !pendingDeleteScheduleId}
              onClick={async () => {
                if (!pendingDeleteScheduleId) return
                const deleted = await handleDeleteSchedule(pendingDeleteScheduleId)
                if (deleted) {
                  setConfirmDeleteOpen(false)
                  setPendingDeleteScheduleId(null)
                }
              }}
            >
              {isDeletingSchedule ? "Deleting..." : "Confirm"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
