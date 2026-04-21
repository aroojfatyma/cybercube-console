"use client"

import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useThreats, type Incident } from "@/hooks/use-threats"
import { useToast } from "@/components/ui/use-toast"
import { matchesSelectedOrganization } from "@/lib/cubex-org-ids"
import { apiClient } from "@/lib/api-client"
import { isSocialMediaDetailedIncidentType } from "@/lib/reports/social-media-detailed-types"
import { BarChart3, Building2, CalendarClock, FileText, Globe, Mail, Pencil, TimerReset, Trash2 } from "lucide-react"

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

function normalizeDetectionSourceLabel(value?: string | null): "CyberCube" | "Member Submitted" {
  return value === "Member" || value === "Member submitted" || value === "Member Submitted"
    ? "Member Submitted"
    : "CyberCube"
}

type ScheduleFrequency = "DAILY" | "WEEKLY" | "MONTHLY" | "QUARTERLY"
const FIXED_SCHEDULE_SUBJECT = "CubeX Scheduled Report"

type ReportConfiguration = {
  reportName: string
  sections: string[]
  timeRange?: string
  reportType?: "executive_summary" | "social_media" | "detailed_social_media"
  format?: "pdf" | "pptx"
  language: "en" | "ar"
  organizationId?: string
  organizationName?: string
  customRange?: {
    from: string
    to: string
  }
}

type ScheduledReport = {
  id: string | number
  organizationId?: string | number
  name?: string
  reportType?: "executive_summary" | "social_media" | "detailed_social_media"
  reportConfiguration?: ReportConfiguration
  recipientEmails?: string[]
  frequency: ScheduleFrequency
  timezone: string
  scheduleHour: number
  scheduleMinute: number
  dayOfWeek?: number | null
  dayOfMonth?: number | null
  enabled: boolean
  nextRunAt?: string | null
  lastRunAt?: string | null
  createdAt?: string
  updatedAt?: string
}

function normalizeScheduledReportsList(payload: unknown): ScheduledReport[] {
  if (Array.isArray(payload)) return payload as ScheduledReport[]
  if (!payload || typeof payload !== "object") return []
  const obj = payload as Record<string, unknown>
  if (Array.isArray(obj.data)) return obj.data as ScheduledReport[]
  if (Array.isArray(obj.items)) return obj.items as ScheduledReport[]
  if (Array.isArray(obj.schedules)) return obj.schedules as ScheduledReport[]
  return []
}

function mapUiLanguageToApi(value: string): "en" | "ar" {
  return value === "Arabic" ? "ar" : "en"
}

function mapApiLanguageToUi(value?: string): "English" | "Arabic" {
  return value === "ar" ? "Arabic" : "English"
}

function mapUiFormatToApi(value: string): "pdf" | "pptx" {
  return value === "PPTX Slide Deck" ? "pptx" : "pdf"
}

function mapApiFormatToUi(value?: string): "PDF Document" | "PPTX Slide Deck" {
  return value === "pptx" ? "PPTX Slide Deck" : "PDF Document"
}

function mapUiReportTypeToApi(value: "executive-summary" | "detailed-social-media"): "executive_summary" | "social_media" {
  return value === "detailed-social-media" ? "social_media" : "executive_summary"
}

function mapApiReportTypeToUi(value?: string): "executive-summary" | "detailed-social-media" {
  return value === "social_media" || value === "detailed_social_media" ? "detailed-social-media" : "executive-summary"
}

function formatScheduledReportTypeLabel(value?: string): string {
  if (value === "social_media" || value === "detailed_social_media") return "Detailed social media"
  return "Executive summary"
}

function formatScheduledLanguageLabel(value?: string): string {
  return value === "ar" ? "Arabic" : "English"
}

function formatScheduledFormatLabel(value?: string): string {
  return value === "pptx" ? "PPTX Document" : "PDF Document"
}

function parseRecipients(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/[,\n;]+/)
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),
  )
}

function parseScheduleTime(value: string): { hour: number; minute: number } | null {
  const [rawHour, rawMinute] = value.split(":")
  const hour = Number(rawHour)
  const minute = Number(rawMinute)
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null
  }
  return { hour, minute }
}

function toTimeValue(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
}

function formatApiDateTime(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleString()
}

function isSameJsonValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

export default function CubeXReportsPage() {
  const { selectedOrganizations } = useThreatHubUI()
  const { organizations } = useOrganizations()
  const { incidents, isLoading: threatsLoading } = useThreats()
  const { toast } = useToast()
  const [language, setLanguage] = useState("English")
  const [reportType, setReportType] = useState<"executive-summary" | "detailed-social-media">("executive-summary")
  const [format, setFormat] = useState("PDF Document")
  const [timeRange, setTimeRange] = useState("Last year")
  const [customRange, setCustomRange] = useState({ from: "", to: "" })
  const [selectedReportOrgId, setSelectedReportOrgId] = useState<string>("")
  const [isGenerating, setIsGenerating] = useState(false)
  const [scheduledEnabled, setScheduledEnabled] = useState(false)
  const [scheduleReportType, setScheduleReportType] = useState<"executive-summary" | "detailed-social-media">("executive-summary")
  const [scheduleLanguage, setScheduleLanguage] = useState<"English" | "Arabic">("English")
  const [scheduleFrequency, setScheduleFrequency] = useState<ScheduleFrequency>("WEEKLY")
  const [scheduleTime, setScheduleTime] = useState("09:00")
  const [scheduleTimezone, setScheduleTimezone] = useState("UTC")
  const [scheduleDayOfWeek, setScheduleDayOfWeek] = useState<number>(1)
  const [scheduleDayOfMonth, setScheduleDayOfMonth] = useState<number>(1)
  const [scheduleRecipients, setScheduleRecipients] = useState("")
  const [confirmScheduleOpen, setConfirmScheduleOpen] = useState(false)
  const [isSavingSchedule, setIsSavingSchedule] = useState(false)
  const [isLoadingSchedules, setIsLoadingSchedules] = useState(false)
  const [scheduledReports, setScheduledReports] = useState<ScheduledReport[]>([])
  const [activeScheduleId, setActiveScheduleId] = useState<string | null>(null)
  const activeSchedule = useMemo(
    () => (activeScheduleId ? scheduledReports.find((schedule) => String(schedule.id) === activeScheduleId) ?? null : null),
    [activeScheduleId, scheduledReports],
  )

  const reportOrgs = useMemo(
    () => organizations.filter((org) => matchesSelectedOrganization(org, selectedOrganizations)),
    [organizations, selectedOrganizations],
  )
  const timezoneOptions = useMemo(() => {
    const preferred = ["Asia/Riyadh", "UTC", "Asia/Dubai", "Europe/London"]
    const fallback = ["America/New_York", "America/Los_Angeles", "Asia/Kolkata", "Asia/Singapore"]
    const intlWithSupported = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] }
    const supported =
      typeof intlWithSupported.supportedValuesOf === "function"
        ? intlWithSupported.supportedValuesOf("timeZone")
        : []

    const merged = new Set<string>([...preferred, ...fallback, ...supported])
    if (scheduleTimezone) {
      merged.add(scheduleTimezone)
    }

    const remaining = Array.from(merged)
      .filter((value) => !preferred.includes(value))
      .sort((a, b) => a.localeCompare(b))
    return [...preferred.filter((value) => merged.has(value)), ...remaining]
  }, [scheduleTimezone])

  useEffect(() => {
    document.documentElement.classList.add("asset-stable-scroll")
    return () => {
      document.documentElement.classList.remove("asset-stable-scroll")
    }
  }, [])

  useEffect(() => {
    if (reportOrgs.length === 1 && !selectedReportOrgId) {
      setSelectedReportOrgId(reportOrgs[0].id)
    } else if (reportOrgs.length > 1 && selectedReportOrgId && !reportOrgs.some((o) => o.id === selectedReportOrgId)) {
      setSelectedReportOrgId(reportOrgs[0].id)
    } else if (reportOrgs.length === 0) {
      setSelectedReportOrgId("")
    }
  }, [reportOrgs, selectedReportOrgId])

  const selectedReportOrg = useMemo(
    () => reportOrgs.find((o) => o.id === selectedReportOrgId),
    [reportOrgs, selectedReportOrgId],
  )

  const dateRange = useMemo(() => {
    if (timeRange === "Custom Range") {
      return {
        from: customRange.from || "--",
        to: customRange.to || "--",
      }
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
    const formatDate = (date: Date) => date.toISOString().slice(0, 10)
    return { from: formatDate(from), to: formatDate(to) }
  }, [customRange.from, customRange.to, timeRange])

  const reportIncidents = useMemo(() => {
    if (!selectedReportOrgId) return []
    const fromStr = dateRange.from !== "--" ? dateRange.from : null
    const toStr = dateRange.to !== "--" ? dateRange.to : null
    return incidents.filter((inc: Incident) => {
      if (inc.organizationId !== selectedReportOrgId) return false
      if (!fromStr || !toStr) return true
      const incDate = (inc.added || inc.modified || "").slice(0, 10)
      return incDate >= fromStr && incDate <= toStr
    })
  }, [incidents, selectedReportOrgId, dateRange.from, dateRange.to])

  const socialMediaReportIncidents = useMemo(
    () => reportIncidents.filter((i) => isSocialMediaDetailedIncidentType(i.type)),
    [reportIncidents],
  )

  const reportDashboardData = useMemo(() => {
    const statusCards = [
      { label: "Takedown Completed", value: reportIncidents.filter((i) => i.status === "Takedown Completed").length },
      { label: "Work In Progress", value: reportIncidents.filter((i) => i.status === "Work In Progress").length },
      { label: "Awaiting Feedback", value: reportIncidents.filter((i) => i.status === "Awaiting Feedback").length },
      { label: "Closed", value: reportIncidents.filter((i) => i.status === "Closed").length },
    ]
    const typeCounts: Record<string, number> = {}
    reportIncidents.forEach((i) => {
      const t = i.type || "Other"
      typeCounts[t] = (typeCounts[t] || 0) + 1
    })
    const categorized: Record<string, number> = {
      "Social Media": 0,
      "Data Exposure": 0,
      "Malicious Sites": 0,
      "Other Incidents": 0,
    }
    Object.entries(typeCounts).forEach(([type, count]) => {
      const lower = type.toLowerCase()
      if (lower.includes("social") || lower.includes("brand") || lower.includes("google-ad") || lower.includes("social-media")) categorized["Social Media"] += count
      else if (lower.includes("exposed") || lower.includes("exposure") || lower.includes("leak") || lower.includes("data")) categorized["Data Exposure"] += count
      else if (lower.includes("phishing") || lower.includes("malicious") || lower.includes("clone") || lower.includes("redirect") || lower.includes("fraud")) categorized["Malicious Sites"] += count
      else categorized["Other Incidents"] += count
    })
    const normalizedTypeCounts: Record<string, number> = {}
    Object.entries(typeCounts).forEach(([type, count]) => {
      const label = formatIncidentTypeLabel(type)
      normalizedTypeCounts[label] = (normalizedTypeCounts[label] || 0) + count
    })
    const incidentTypeDistribution = Object.fromEntries(
      Object.entries(normalizedTypeCounts)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 4),
    )
    const awaiting = reportIncidents.filter((i) => i.status === "Awaiting Feedback")
    const monitoredBreakdown = [
      { label: "Phishing", value: awaiting.filter((i) => (i.type || "").toLowerCase().includes("phishing")).length },
      { label: "Impersonation", value: awaiting.filter((i) => (i.type || "").toLowerCase().includes("impersonation") || (i.type || "").includes("Brand")).length },
      { label: "Fake Apps", value: awaiting.filter((i) => (i.type || "").toLowerCase().includes("fake")).length },
      { label: "Rogue Ads", value: awaiting.filter((i) => (i.type || "").toLowerCase().includes("rogue")).length },
      { label: "Fraud Pages", value: awaiting.filter((i) => (i.type || "").toLowerCase().includes("fraud")).length },
      { label: "Leaked Docs", value: awaiting.filter((i) => (i.type || "").toLowerCase().includes("leak")).length },
    ]
    const detectionSourceDistribution = reportIncidents.reduce(
      (acc, incident) => {
        const source = normalizeDetectionSourceLabel(incident.source)
        if (source === "Member Submitted") {
          acc.member += 1
        } else {
          acc.cybercube += 1
        }
        return acc
      },
      { cybercube: 0, member: 0 },
    )
    return {
      totalIncidents: reportIncidents.length,
      statusBreakdown: Object.fromEntries(statusCards.map((s) => [s.label, s.value])),
      platformDistribution: categorized,
      incidentTypeDistribution,
      detectionSourceDistribution,
      monitoredIncidents: {
        total: awaiting.length,
        breakdown: Object.fromEntries(monitoredBreakdown.map((m) => [m.label, m.value])),
      },
      severityDistribution: {
        critical: reportIncidents.filter((i) => i.severity === "Critical").length,
        high: reportIncidents.filter((i) => i.severity === "High").length,
        medium: reportIncidents.filter((i) => i.severity === "Medium").length,
        low: reportIncidents.filter((i) => i.severity === "Low").length,
      },
    }
  }, [reportIncidents])

  useEffect(() => {
    if (typeof Intl !== "undefined") {
      const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone
      if (browserTimezone) {
        setScheduleTimezone(browserTimezone)
      }
    }
  }, [])

  const buildReportConfiguration = (): ReportConfiguration => {
    const reportConfiguration: ReportConfiguration = {
      reportName: FIXED_SCHEDULE_SUBJECT,
      sections: ["threats"],
      format: mapUiFormatToApi(format),
      language: mapUiLanguageToApi(scheduleLanguage),
      organizationName: selectedReportOrg?.name ?? "",
    }

    return reportConfiguration
  }

  const fetchScheduledReports = async (orgId: string, options?: { bustCache?: boolean }) => {
    setIsLoadingSchedules(true)
    try {
      const cacheBustSuffix = options?.bustCache ? `?_=${Date.now()}` : ""
      const endpoint = `/organizations/${encodeURIComponent(orgId)}/scheduled-reports${cacheBustSuffix}`
      const response = await apiClient.get<ScheduledReport[]>(endpoint, undefined, true)
      if (response.error) {
        throw new Error(response.error)
      }
      const list = normalizeScheduledReportsList(response.data)
      setScheduledReports(list)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to load scheduled reports"
      setScheduledReports([])
      toast({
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
    fetchScheduledReports(selectedReportOrgId, { bustCache: true })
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
    const configuration: Partial<ReportConfiguration> = schedule.reportConfiguration ?? {}
    setActiveScheduleId(String(schedule.id))
    // Always open the editor when clicking the pencil icon,
    // even if the saved schedule is currently paused.
    setScheduledEnabled(true)
    setScheduleFrequency(schedule.frequency)
    setScheduleTime(toTimeValue(schedule.scheduleHour ?? 9, schedule.scheduleMinute ?? 0))
    setScheduleTimezone(schedule.timezone || "UTC")
    setScheduleDayOfWeek(Number(schedule.dayOfWeek ?? 1))
    setScheduleDayOfMonth(Number(schedule.dayOfMonth ?? 1))
    setScheduleRecipients((schedule.recipientEmails ?? []).join(", "))
    setScheduleReportType(mapApiReportTypeToUi(schedule.reportType ?? configuration.reportType))
    setScheduleLanguage(mapApiLanguageToUi(configuration.language))
    setFormat(mapApiFormatToUi(configuration.format))
    const configOrgId = configuration.organizationId || (schedule.organizationId != null ? String(schedule.organizationId) : "")
    if (configOrgId && reportOrgs.some((org) => org.id === configOrgId)) {
      setSelectedReportOrgId(configOrgId)
    }
  }

  const validateScheduleInput = () => {
    if (!selectedReportOrgId) {
      toast({ title: "Select organization", description: "Choose an organization before scheduling.", variant: "destructive" })
      return null
    }
    const recipients = parseRecipients(scheduleRecipients)
    if (recipients.length === 0) {
      toast({ title: "Recipients required", description: "Add at least one recipient email.", variant: "destructive" })
      return null
    }
    const parsedTime = parseScheduleTime(scheduleTime)
    if (!parsedTime) {
      toast({ title: "Invalid time", description: "Please provide a valid schedule time.", variant: "destructive" })
      return null
    }
    if (scheduleFrequency === "WEEKLY" && (scheduleDayOfWeek < 0 || scheduleDayOfWeek > 6)) {
      toast({ title: "Invalid weekday", description: "Select a weekday value from 0 to 6.", variant: "destructive" })
      return null
    }
    if ((scheduleFrequency === "MONTHLY" || scheduleFrequency === "QUARTERLY") && (scheduleDayOfMonth < 1 || scheduleDayOfMonth > 31)) {
      toast({ title: "Invalid day of month", description: "Select a day value from 1 to 31.", variant: "destructive" })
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
      reportType: mapUiReportTypeToApi(scheduleReportType),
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
      const previousReportConfiguration: Partial<ReportConfiguration> = activeSchedule.reportConfiguration ?? {}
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
      if ((payload.frequency === "MONTHLY" || payload.frequency === "QUARTERLY") && payload.dayOfMonth !== activeSchedule.dayOfMonth) {
        patchPayload.dayOfMonth = payload.dayOfMonth
      }

      if (Object.keys(patchPayload).length === 0) {
        toast({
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
        ? await apiClient.patch<ScheduledReport>(`${base}/${encodeURIComponent(activeScheduleId)}`, patchPayload ?? payload, undefined, true)
        : await apiClient.post<ScheduledReport>(base, payload, undefined, true)

      if (response.error) {
        throw new Error(response.error)
      }

      toast({
        title: isEditing ? "Schedule updated" : "Schedule activated",
        description: "Scheduled report delivery has been saved.",
      })

      const savedRow = response.data && typeof response.data === "object" ? (response.data as ScheduledReport) : null
      if (savedRow?.id !== undefined && savedRow?.id !== null) {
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
      toast({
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
    if (!selectedReportOrgId) return
    try {
      const endpoint = `/organizations/${encodeURIComponent(selectedReportOrgId)}/scheduled-reports/${encodeURIComponent(String(scheduleId))}`
      const response = await apiClient.delete(endpoint, undefined, true)
      if (response.error) {
        throw new Error(response.error)
      }
      toast({ title: "Schedule deleted", description: "Scheduled report has been removed." })
      if (activeScheduleId === String(scheduleId)) {
        resetScheduleForm()
      }
      await fetchScheduledReports(selectedReportOrgId, { bustCache: true })
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to delete schedule"
      toast({ title: "Delete failed", description: message, variant: "destructive" })
    }
  }

  const handleToggleScheduledReport = async (schedule: ScheduledReport, enabled: boolean) => {
    if (!selectedReportOrgId) return
    // Optimistic update so the switch reflects immediately.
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
      toast({
        title: enabled ? "Schedule enabled" : "Schedule paused",
        description: enabled
          ? "Scheduled report delivery has been re-enabled."
          : "Scheduled report delivery has been paused.",
      })
      await fetchScheduledReports(selectedReportOrgId, { bustCache: true })
    } catch (error) {
      // Revert optimistic state on failure.
      setScheduledReports((prev) =>
        prev.map((row) => (String(row.id) === String(schedule.id) ? { ...row, enabled: !enabled } : row)),
      )
      if (activeScheduleId === String(schedule.id)) {
        setScheduledEnabled(!enabled)
      }
      const message = error instanceof Error ? error.message : "Failed to update schedule status"
      toast({ title: "Update failed", description: message, variant: "destructive" })
    }
  }

  const handleGenerateReport = async () => {
    if (!selectedReportOrgId || !selectedReportOrg) {
      toast({ title: "Select organization", description: "Please select an organization for the report.", variant: "destructive" })
      return
    }
    setIsGenerating(true)
    try {
      const periodStart = dateRange.from !== "--" ? dateRange.from : new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      const periodEnd = dateRange.to !== "--" ? dateRange.to : new Date().toISOString().slice(0, 10)

      const endpoint =
        reportType === "detailed-social-media"
          ? "/api/cubex/reports/social-media-detailed"
          : "/api/cubex/reports/executive-summary"

      const body =
        reportType === "detailed-social-media"
          ? {
              orgName: selectedReportOrg.name,
              periodStart,
              periodEnd,
              timeRangeLabel: timeRange,
              format: "pdf",
              language,
              incidents: socialMediaReportIncidents.map((i) => ({
                platformSource: i.platformSource,
                platformSourceLabel: i.platformSourceLabel,
                platformSourceIconUrl: i.platformSourceIconUrl,
                url: i.url,
                type: i.type,
                severity: i.severity,
                status: i.status,
                added: i.added,
              })),
            }
          : {
              dashboardData: reportDashboardData,
              orgName: selectedReportOrg.name,
              periodStart,
              periodEnd,
              timeRangeLabel: timeRange,
              format: "pdf",
              language,
            }

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || "Failed to generate report")
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      const defaultName =
        reportType === "detailed-social-media" ? "cubex-social-media-detailed.pdf" : "cubex-executive-summary.pdf"
      link.download = res.headers.get("Content-Disposition")?.match(/filename="?([^";]+)"?/)?.[1] ?? defaultName
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      toast({ title: "Report ready", description: "Your PDF has been downloaded." })
    } catch (e) {
      const message = e instanceof Error ? e.message : "Failed to generate report"
      toast({ title: "Error", description: message, variant: "destructive" })
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold text-balance">Generate Reports</h1>
        <Badge variant="secondary">CubeX</Badge>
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
              <Select
                value={reportType}
                onValueChange={(v) => setReportType(v as "executive-summary" | "detailed-social-media")}
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="executive-summary">Executive summary</SelectItem>
                  <SelectItem value="detailed-social-media">Detailed social media report</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Language</p>
              <Select value={language} onValueChange={setLanguage}>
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
                  <SelectItem value="PPTX Slide Deck" disabled>
                    PPTX Slide Deck
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Time Range</p>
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
            </div>
            {timeRange === "Custom Range" && (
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
                <div className="md:col-span-2 rounded-lg border border-border/70 bg-muted/10 px-3 py-2 text-xs text-muted-foreground">
                  Selected range: {customRange.from || "--"} → {customRange.to || "--"}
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
              disabled={isGenerating || threatsLoading || !selectedReportOrgId}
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
                      <Select value={scheduleReportType} onValueChange={(v) => setScheduleReportType(v as "executive-summary" | "detailed-social-media")}>
                        <SelectTrigger className="h-9 w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="executive-summary">Executive summary</SelectItem>
                          <SelectItem value="detailed-social-media">Detailed social media report</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Language</p>
                      <Select value={scheduleLanguage} onValueChange={(v) => setScheduleLanguage(v as "English" | "Arabic")}>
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
                      <Select value={scheduleFrequency} onValueChange={(value) => setScheduleFrequency(value as ScheduleFrequency)}>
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
                        <Select value={String(scheduleDayOfWeek)} onValueChange={(v) => setScheduleDayOfWeek(Number(v))}>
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
                    <Input
                      value={FIXED_SCHEDULE_SUBJECT}
                      readOnly
                      disabled
                      className="h-9"
                    />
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
                      {scheduledReports.map((schedule) => (
                        <div key={String(schedule.id)} className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                          {(() => {
                            const config: Partial<ReportConfiguration> = schedule.reportConfiguration ?? {}
                            const reportTypeLabel = formatScheduledReportTypeLabel(schedule.reportType ?? config.reportType)
                            const languageLabel = formatScheduledLanguageLabel(config.language)
                            const formatLabel = formatScheduledFormatLabel(config.format)
                            const orgLabel = config.organizationName || selectedReportOrg?.name || "—"
                            return (
                              <>
                                <p className="mb-1 text-[11px] text-muted-foreground">
                                  {reportTypeLabel} • {languageLabel} • {formatLabel} • {orgLabel}
                                </p>
                              </>
                            )
                          })()}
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
                            </div>
                            <div className="flex items-center gap-2">
                              <Switch checked={Boolean(schedule.enabled)} onCheckedChange={(checked) => handleToggleScheduledReport(schedule, checked)} />
                              <Button variant="ghost" size="icon" onClick={() => applyScheduleToForm(schedule)} aria-label="Edit schedule">
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDeleteSchedule(schedule.id)} aria-label="Delete schedule">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                          <p className="mt-2 text-xs text-muted-foreground">Next run: {formatApiDateTime(schedule.nextRunAt)}</p>
                          <p className="text-xs text-muted-foreground">Last run: {formatApiDateTime(schedule.lastRunAt)}</p>
                        </div>
                      ))}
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
              <span className="font-semibold text-foreground">
                {reportType === "detailed-social-media" ? "Detailed social media" : "Executive summary"}
              </span>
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
                <span className="text-xs uppercase tracking-wide text-muted-foreground">Time Range</span>
              </div>
              <span className="font-semibold text-foreground">{timeRange}</span>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Date Range</p>
              <p className="mt-1 font-semibold text-foreground">
                {dateRange.from} → {dateRange.to}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Included section</p>
              <p className="mt-1 font-semibold text-foreground">
                {reportType === "detailed-social-media"
                  ? "Brand impersonation & fake social ads (scoped)"
                  : "Dashboard summary"}
              </p>
            </div>
              {reportType === "detailed-social-media" && (
                <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Matching incidents</p>
                  <p className="mt-1 font-semibold text-foreground">{socialMediaReportIncidents.length}</p>
                </div>
              )}
              {scheduledEnabled && (
                <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Scheduled Delivery</p>
                  <p className="mt-1 flex items-center gap-2 font-semibold text-foreground">
                    <CalendarClock className="h-4 w-4 text-muted-foreground" />
                    {scheduleFrequency} at {scheduleTime}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Timezone: {scheduleTimezone || "UTC"}
                  </p>
                  <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                    <Mail className="h-3.5 w-3.5" />
                    {scheduleRecipients || "No recipients set"}
                  </p>
                </div>
              )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={confirmScheduleOpen} onOpenChange={setConfirmScheduleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{activeScheduleId ? "Update scheduled report?" : "Activate scheduled report?"}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This schedule will deliver reports to the selected recipients automatically.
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
    </div>
  )
}
