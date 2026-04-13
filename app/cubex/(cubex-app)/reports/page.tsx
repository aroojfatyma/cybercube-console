"use client"

import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useThreats, type Incident } from "@/hooks/use-threats"
import { useToast } from "@/components/ui/use-toast"
import { matchesSelectedOrganization } from "@/lib/cubex-org-ids"
import { isSocialMediaDetailedIncidentType } from "@/lib/reports/social-media-detailed-types"
import { BarChart3, Building2, CalendarClock, FileText, Globe, Mail, TimerReset } from "lucide-react"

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
  const [scheduleFrequency, setScheduleFrequency] = useState("Weekly")
  const [scheduleTime, setScheduleTime] = useState("09:00")
  const [scheduleStart, setScheduleStart] = useState("")
  const [scheduleEnd, setScheduleEnd] = useState("")
  const [scheduleRecipients, setScheduleRecipients] = useState("security@cybercube.com")
  const [scheduleSubject, setScheduleSubject] = useState("CubeX Scheduled Report")
  const [includePdf, setIncludePdf] = useState(true)
  const [includeLink, setIncludeLink] = useState(true)
  const [confirmScheduleOpen, setConfirmScheduleOpen] = useState(false)

  const reportOrgs = useMemo(
    () => organizations.filter((org) => matchesSelectedOrganization(org, selectedOrganizations)),
    [organizations, selectedOrganizations],
  )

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
                  <Badge variant="secondary" className="shrink-0">Coming soon</Badge>
                </div>
                <Switch checked={false} disabled />
              </div>
              {!scheduledEnabled && (
                <p className="text-xs text-muted-foreground">One-time report will be generated on demand.</p>
              )}
              {scheduledEnabled && (
                <div className="space-y-4">
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Frequency</p>
                      <Select value={scheduleFrequency} onValueChange={setScheduleFrequency}>
                        <SelectTrigger className="h-9 w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Daily">Daily</SelectItem>
                          <SelectItem value="Weekly">Weekly</SelectItem>
                          <SelectItem value="Monthly">Monthly</SelectItem>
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
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Start Date</p>
                      <Input
                        type="date"
                        value={scheduleStart}
                        onChange={(event) => setScheduleStart(event.target.value)}
                        className="h-9"
                      />
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">End Date (optional)</p>
                      <Input
                        type="date"
                        value={scheduleEnd}
                        onChange={(event) => setScheduleEnd(event.target.value)}
                        className="h-9"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Email Recipients</p>
                    <Input
                      value={scheduleRecipients}
                      onChange={(event) => setScheduleRecipients(event.target.value)}
                      className="h-9"
                      placeholder="security@company.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Subject Line</p>
                    <Input
                      value={scheduleSubject}
                      onChange={(event) => setScheduleSubject(event.target.value)}
                      className="h-9"
                    />
                  </div>
                  <div className="grid gap-2 text-sm">
                    <label className="flex items-center gap-2">
                      <Switch checked={includePdf} onCheckedChange={setIncludePdf} />
                      Include PDF attachment
                    </label>
                    <label className="flex items-center gap-2">
                      <Switch checked={includeLink} onCheckedChange={setIncludeLink} />
                      Include download link
                    </label>
                  </div>
                  <Button className="w-full" onClick={() => setConfirmScheduleOpen(true)}>
                    Activate Schedule
                  </Button>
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
                  Starts {scheduleStart || "not set"} {scheduleEnd ? `→ Ends ${scheduleEnd}` : ""}
                </p>
                <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                  <Mail className="h-3.5 w-3.5" />
                  {scheduleRecipients}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={confirmScheduleOpen} onOpenChange={setConfirmScheduleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Activate scheduled report?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This schedule will deliver reports to the selected recipients automatically.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmScheduleOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setConfirmScheduleOpen(false)
              }}
            >
              Confirm
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
