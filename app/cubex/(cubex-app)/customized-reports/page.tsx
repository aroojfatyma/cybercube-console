"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/components/ui/use-toast"
import { useOrganizations, type Organization } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import {
  downloadCustomizedReport,
  generateCustomizedReport,
  getCustomizedReportJobs,
  getSubscriptionCustomizedReportSettings,
  type CustomizedReportJob,
  type CustomizedReportJobStatus,
  type CustomizedReportType,
} from "@/lib/customized-reports-api"
import {
  fetchCoveringSubscriptionsForOrganization,
  filterSubscriptionsForPlatform,
  type OrgCoveringSubscription,
} from "@/lib/org-covering-subscriptions"
import { isPlaceholderSubscriptionName } from "@/lib/client-subscription-options"
import { cn } from "@/lib/utils"
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react"

function getOrganizationValue(org: Organization): string {
  return String(org.numericId ?? org.id)
}

function getOrganizationNumericId(org?: Organization): number | null {
  const numeric = org?.numericId ?? Number(org?.id)
  return Number.isInteger(numeric) && numeric >= 1 ? numeric : null
}

function getOrganizationDisplayDomain(org?: Organization): string {
  return org?.primaryDomain || org?.domains?.[0] || "Not available"
}

function formatReportType(value?: CustomizedReportType): string {
  const labels: Record<CustomizedReportType, string> = {
    weekly: "Weekly",
    "bi-weekly": "Bi-weekly",
    monthly: "Monthly",
    quarterly: "Quarterly",
  }
  return value ? labels[value] : "—"
}

function formatStatus(status: CustomizedReportJobStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

function statusBadgeClass(status: CustomizedReportJobStatus): string {
  if (status === "completed") return "border-emerald-500/30 bg-emerald-500/10 text-emerald-600"
  if (status === "processing") return "border-blue-500/30 bg-blue-500/10 text-blue-600"
  if (status === "failed") return "border-destructive/30 bg-destructive/10 text-destructive"
  return "border-amber-500/30 bg-amber-500/10 text-amber-600"
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

function formatDateRange(job: CustomizedReportJob): string {
  if (!job.startDate && !job.endDate) return "—"
  return `${job.startDate ?? "—"} - ${job.endDate ?? "—"}`
}

function parseDateInputValue(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [, year, month, day] = match
  const date = new Date(Number(year), Number(month) - 1, Number(day))
  return Number.isNaN(date.getTime()) ? null : date
}

function isValidDateRange(startDateValue: string, endDateValue: string): boolean {
  if (!startDateValue || !endDateValue) return false
  const start = parseDateInputValue(startDateValue)
  const end = parseDateInputValue(endDateValue)
  if (!start || !end) return false
  return end >= start
}

function formatDateInputValue(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function addMonthsClamped(date: Date, months: number): Date {
  const year = date.getFullYear()
  const month = date.getMonth()
  const day = date.getDate()
  const target = new Date(year, month + months + 1, 0)
  target.setDate(Math.min(day, target.getDate()))
  return target
}

function oneDayBefore(date: Date): Date {
  const result = new Date(date)
  result.setDate(result.getDate() - 1)
  return result
}

function calculateDefaultEndDate(startDateValue: string, reportType: CustomizedReportType): string {
  if (!startDateValue) return ""
  const start = parseDateInputValue(startDateValue)
  if (!start) return ""

  const end = new Date(start)
  if (reportType === "weekly") {
    end.setDate(start.getDate() + 6)
  } else if (reportType === "bi-weekly") {
    end.setDate(start.getDate() + 13)
  } else if (reportType === "monthly") {
    return formatDateInputValue(oneDayBefore(addMonthsClamped(start, 1)))
  } else {
    return formatDateInputValue(oneDayBefore(addMonthsClamped(start, 3)))
  }

  return formatDateInputValue(end)
}

function triggerDocxDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export default function CubeXCustomizedReportsPage() {
  const { toast } = useToast()
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const [selectedOrgValue, setSelectedOrgValue] = useState("")
  const [reportType, setReportType] = useState<CustomizedReportType>("bi-weekly")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [isEndDateManual, setIsEndDateManual] = useState(false)
  const [reports, setReports] = useState<CustomizedReportJob[]>([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [downloadingJobId, setDownloadingJobId] = useState<string | number | null>(null)
  const [coveringSubscription, setCoveringSubscription] = useState<OrgCoveringSubscription | null>(null)
  const [selectedTemplateName, setSelectedTemplateName] = useState<string>("Not configured")
  const [isLoadingTemplateContext, setIsLoadingTemplateContext] = useState(false)

  const availableOrganizations = useMemo(() => {
    if (selectedOrganizations.length === 0) return organizations
    const selected = new Set(selectedOrganizations.map(String))
    return organizations.filter((org) => org.numericId != null && selected.has(String(org.numericId)))
  }, [organizations, selectedOrganizations])

  const effectiveSelectedOrgValue =
    selectedOrgValue || (availableOrganizations.length === 1 ? getOrganizationValue(availableOrganizations[0]) : "")

  const selectedOrganization = useMemo(
    () => availableOrganizations.find((org) => getOrganizationValue(org) === effectiveSelectedOrgValue),
    [availableOrganizations, effectiveSelectedOrgValue],
  )

  const selectedOrganizationId = getOrganizationNumericId(selectedOrganization)
  const hasConfiguredTemplate = Boolean(coveringSubscription && selectedTemplateName !== "Not configured")
  const canSubmit = Boolean(
    selectedOrganizationId &&
    startDate &&
    endDate &&
    coveringSubscription &&
    hasConfiguredTemplate &&
    isValidDateRange(startDate, endDate),
  )

  const refreshHistory = useCallback(async () => {
    if (!selectedOrganizationId) {
      setReports([])
      return
    }

    setIsLoadingHistory(true)
    try {
      const jobs = await getCustomizedReportJobs(selectedOrganizationId, { forceRefresh: true })
      setReports(jobs)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load generated reports"
      toast({
        title: "Could not load report history",
        description: message,
        variant: "destructive",
      })
      setReports([])
    } finally {
      setIsLoadingHistory(false)
    }
  }, [selectedOrganizationId, toast])

  useEffect(() => {
    let cancelled = false

    const loadTemplateContext = async () => {
      setCoveringSubscription(null)
      setSelectedTemplateName("Not configured")
      if (!selectedOrganizationId) return

      setIsLoadingTemplateContext(true)
      try {
        const subscriptions = await fetchCoveringSubscriptionsForOrganization(selectedOrganizationId)
        if (cancelled) return

        const drpSubscriptions = filterSubscriptionsForPlatform(subscriptions, "DRP")
        const subscription = drpSubscriptions[0] ?? null
        setCoveringSubscription(subscription)

        if (!subscription) {
          setSelectedTemplateName("No DRP subscription found")
          return
        }

        const settings = await getSubscriptionCustomizedReportSettings(subscription.id).catch(() => null)
        if (cancelled) return

        setSelectedTemplateName(settings?.selectedTemplateName || settings?.selectedTemplateId || "Not configured")
      } finally {
        if (!cancelled) setIsLoadingTemplateContext(false)
      }
    }

    void loadTemplateContext()

    return () => {
      cancelled = true
    }
  }, [selectedOrganizationId])

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void refreshHistory()
    }, 0)

    return () => window.clearTimeout(timeout)
  }, [refreshHistory])

  useEffect(() => {
    const hasActiveJobs = reports.some((job) => job.status === "pending" || job.status === "processing")
    if (!hasActiveJobs || !selectedOrganizationId) return

    const interval = window.setInterval(() => {
      void refreshHistory()
    }, 10000)

    return () => window.clearInterval(interval)
  }, [refreshHistory, reports, selectedOrganizationId])

  const handleGenerateReport = async () => {
    if (!selectedOrganizationId) {
      toast({
        title: "Select an organization",
        description: "Choose an organization before generating a report.",
        variant: "destructive",
      })
      return
    }

    if (!startDate || !endDate) {
      toast({
        title: "Select a date range",
        description: "Start date and end date are required for all report types.",
        variant: "destructive",
      })
      return
    }

    if (!isValidDateRange(startDate, endDate)) {
      toast({
        title: "Invalid date range",
        description: "End date must be on or after start date.",
        variant: "destructive",
      })
      return
    }

    if (!coveringSubscription) {
      toast({
        title: "Template not configured",
        description: "No DRP subscription/template context was found for the selected organization.",
        variant: "destructive",
      })
      return
    }

    if (!hasConfiguredTemplate) {
      toast({
        title: "Template not configured",
        description: "Select a customized report template in the subscription settings before generating.",
        variant: "destructive",
      })
      return
    }

    setIsGenerating(true)
    try {
      await generateCustomizedReport({
        organizationId: selectedOrganizationId,
        reportType,
        startDate,
        endDate,
      })
      toast({
        title: "Report generation started",
        description: "The report job was created successfully.",
      })
      await refreshHistory()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to generate report"
      toast({
        title: "Report generation failed",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsGenerating(false)
    }
  }

  const handleReportTypeChange = (value: CustomizedReportType) => {
    setReportType(value)
    if (startDate && !isEndDateManual) {
      setEndDate(calculateDefaultEndDate(startDate, value))
    }
  }

  const handleStartDateChange = (value: string) => {
    setStartDate(value)
    if (!isEndDateManual) {
      setEndDate(calculateDefaultEndDate(value, reportType))
    }
  }

  const handleEndDateChange = (value: string) => {
    setIsEndDateManual(true)
    setEndDate(value)
  }

  const handleDownloadReport = async (jobId: string | number) => {
    setDownloadingJobId(jobId)
    try {
      const { blob, filename } = await downloadCustomizedReport(jobId)
      triggerDocxDownload(blob, filename)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to download report"
      toast({
        title: "Download failed",
        description: message,
        variant: "destructive",
      })
    } finally {
      setDownloadingJobId(null)
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-semibold tracking-tight">Customized Reports</h1>
          </div>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Generate MSSP-specific editable Word reports from CubeX platform data using the template selected for the subscription.
          </p>
        </div>
        <Badge variant="outline" className="w-fit gap-1">
          <ShieldCheck className="h-3.5 w-3.5" />
          Subscription controlled
        </Badge>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader>
            <CardTitle>Generate Report</CardTitle>
            <CardDescription>
              Select the organization, report type, and exact reporting period. The backend uses the subscription-level template.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Organization</label>
                <Select value={effectiveSelectedOrgValue} onValueChange={setSelectedOrgValue}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select organization" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableOrganizations.map((org) => (
                      <SelectItem key={getOrganizationValue(org)} value={getOrganizationValue(org)}>
                        {org.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Report Type</label>
                <Select value={reportType} onValueChange={(value) => handleReportTypeChange(value as CustomizedReportType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="bi-weekly">Bi-weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Start Date</label>
                <Input type="date" value={startDate} onChange={(event) => handleStartDateChange(event.target.value)} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">End Date</label>
                <Input type="date" value={endDate} onChange={(event) => handleEndDateChange(event.target.value)} />
              </div>
            </div>

            <div className="rounded-lg border bg-muted/30 p-4">
              <div className="flex items-start gap-3">
                <CalendarDays className="mt-0.5 h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm font-medium">Date range</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    The end date is suggested automatically based on the report type, but you can adjust it before generating.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div />
              <Button onClick={handleGenerateReport} disabled={!canSubmit || isGenerating}>
                {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Generate Report
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Report Context</CardTitle>
            <CardDescription>Current subscription/template context for the selected organization.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="space-y-1">
              <p className="text-muted-foreground">Organization</p>
              <p className="font-medium">{selectedOrganization?.name ?? "Not selected"}</p>
            </div>
            <div className="space-y-1">
              <p className="text-muted-foreground">Brand Domain</p>
              <p className="font-medium">{getOrganizationDisplayDomain(selectedOrganization)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-muted-foreground">Subscription</p>
              <p className="font-medium">
                {isLoadingTemplateContext ? (
                  <Skeleton className="h-4 w-36" />
                ) : coveringSubscription?.name &&
                  !isPlaceholderSubscriptionName(
                    coveringSubscription.name,
                    coveringSubscription.id,
                  ) ? (
                  coveringSubscription.name
                ) : coveringSubscription ? (
                  <Skeleton className="h-4 w-36" />
                ) : (
                  "Not found"
                )}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-muted-foreground">Template</p>
              <p className="font-medium">{isLoadingTemplateContext ? "Loading..." : selectedTemplateName}</p>
            </div>
            <div className="space-y-1">
              <p className="text-muted-foreground">Report Period</p>
              <p className="font-medium">
                {formatReportType(reportType)}{startDate && endDate ? ` - ${startDate} to ${endDate}` : ""}
              </p>
            </div>
            {!coveringSubscription && selectedOrganizationId && !isLoadingTemplateContext ? (
              <div className="flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-600">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="text-xs">
                  No DRP subscription/template context was found for this organization.
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Generated Reports</CardTitle>
            <CardDescription>
              Report generation history for the selected organization.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refreshHistory()}
          >
            <RefreshCw className={cn("mr-2 h-4 w-4", isLoadingHistory && "animate-spin")} />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Report ID</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Date Range</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Details</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reports.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                    {isLoadingHistory ? "Loading reports..." : "No generated reports found for this organization."}
                  </TableCell>
                </TableRow>
              ) : (
                reports.map((report) => (
                  <TableRow key={String(report.id)}>
                    <TableCell className="font-medium">{report.id}</TableCell>
                    <TableCell>{formatReportType(report.reportType)}</TableCell>
                    <TableCell>{formatDateRange(report)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn("gap-1", statusBadgeClass(report.status))}>
                        {report.status === "completed" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : report.status === "processing" || report.status === "pending" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : null}
                        {formatStatus(report.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[260px] truncate text-muted-foreground" title={report.errorMessage || undefined}>
                      {report.status === "failed" ? report.errorMessage || "Generation failed" : "—"}
                    </TableCell>
                    <TableCell>{formatDateTime(report.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={report.status !== "completed" || downloadingJobId === report.id}
                        onClick={() => void handleDownloadReport(report.id)}
                      >
                        {downloadingJobId === report.id ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Download className="mr-2 h-4 w-4" />
                        )}
                        Download
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
