"use client"

import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/components/ui/use-toast"
import { useOrganizations, type Organization } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { cn } from "@/lib/utils"
import { CalendarDays, CheckCircle2, Download, FileText, Loader2, ShieldCheck } from "lucide-react"

type ReportType = "weekly" | "biweekly" | "monthly" | "quarterly"
type ReportStatus = "Pending" | "Processing" | "Completed" | "Failed"

type GeneratedReport = {
  id: string
  organization: string
  template: string
  reportType: ReportType
  dateRange: string
  status: ReportStatus
  createdAt: string
}

const CUSTOMIZED_REPORT_TEMPLATES = [
  {
    id: "cipher_brand_protection",
    name: "Cipher Brand Protection Report",
    description: "Cipher-style editable Word report for brand protection MSSP reporting.",
  },
] as const

const MOCK_REPORTS: GeneratedReport[] = [
  {
    id: "CR-1007",
    organization: "Sample Organization",
    template: "Cipher Brand Protection Report",
    reportType: "biweekly",
    dateRange: "2026-06-09 - 2026-06-22",
    status: "Completed",
    createdAt: "2026-06-23 09:30",
  },
  {
    id: "CR-1008",
    organization: "Sample Organization",
    template: "Cipher Brand Protection Report",
    reportType: "monthly",
    dateRange: "2026-06-01 - 2026-06-30",
    status: "Processing",
    createdAt: "2026-07-01 08:15",
  },
]

function getOrganizationValue(org: Organization): string {
  return String(org.numericId ?? org.id)
}

function getOrganizationDisplayDomain(org?: Organization): string {
  return org?.primaryDomain || org?.domains?.[0] || "Brand domain will come from report settings"
}

function formatReportType(value: ReportType): string {
  const labels: Record<ReportType, string> = {
    weekly: "Weekly",
    biweekly: "Bi-weekly",
    monthly: "Monthly",
    quarterly: "Quarterly",
  }
  return labels[value]
}

function statusBadgeClass(status: ReportStatus): string {
  if (status === "Completed") return "border-emerald-500/30 bg-emerald-500/10 text-emerald-600"
  if (status === "Processing") return "border-blue-500/30 bg-blue-500/10 text-blue-600"
  if (status === "Failed") return "border-destructive/30 bg-destructive/10 text-destructive"
  return "border-amber-500/30 bg-amber-500/10 text-amber-600"
}

export default function CubeXCustomizedReportsPage() {
  const { toast } = useToast()
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const [selectedOrgValue, setSelectedOrgValue] = useState("")
  const [templateId, setTemplateId] = useState<(typeof CUSTOMIZED_REPORT_TEMPLATES)[number]["id"]>(
    CUSTOMIZED_REPORT_TEMPLATES[0].id,
  )
  const [reportType, setReportType] = useState<ReportType>("biweekly")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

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

  const selectedTemplate = CUSTOMIZED_REPORT_TEMPLATES.find((template) => template.id === templateId)
    ?? CUSTOMIZED_REPORT_TEMPLATES[0]

  const canSubmit = Boolean(effectiveSelectedOrgValue && startDate && endDate)

  const handleGenerateReport = () => {
    if (!canSubmit) {
      toast({
        title: "Missing report details",
        description: "Select an organization and date range before generating a report.",
        variant: "destructive",
      })
      return
    }

    toast({
      title: "Backend integration pending",
      description: "This UI is ready to create a report job once the backend API is available.",
    })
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
              Select the organization, template, report type, and exact reporting period.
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
                <label className="text-sm font-medium">Report Template</label>
                <Select value={templateId} onValueChange={(value) => setTemplateId(value as typeof templateId)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select template" />
                  </SelectTrigger>
                  <SelectContent>
                    {CUSTOMIZED_REPORT_TEMPLATES.map((template) => (
                      <SelectItem key={template.id} value={template.id}>
                        {template.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  In production this value will come from the selected subscription template.
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">Report Type</label>
                <Select value={reportType} onValueChange={(value) => setReportType(value as ReportType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="biweekly">Bi-weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Start Date</label>
                <Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">End Date</label>
                <Input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
              </div>
            </div>

            <div className="rounded-lg border bg-muted/30 p-4">
              <div className="flex items-start gap-3">
                <CalendarDays className="mt-0.5 h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm font-medium">Manual date range is required</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Weekly, bi-weekly, monthly, and quarterly reports still use the exact start and end dates selected here.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                The backend will create an async report job and return status/download details.
              </p>
              <Button onClick={handleGenerateReport} disabled={!canSubmit}>
                Generate Report
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Report Context</CardTitle>
            <CardDescription>Preview of the values that will be sent to the report API.</CardDescription>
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
              <p className="text-muted-foreground">Template</p>
              <p className="font-medium">{selectedTemplate.name}</p>
              <p className="text-xs text-muted-foreground">{selectedTemplate.description}</p>
            </div>
            <div className="space-y-1">
              <p className="text-muted-foreground">Report Period</p>
              <p className="font-medium">
                {formatReportType(reportType)}{startDate && endDate ? ` - ${startDate} to ${endDate}` : ""}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Generated Reports</CardTitle>
          <CardDescription>
            Placeholder history for the upcoming backend job/status integration.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Report ID</TableHead>
                <TableHead>Organization</TableHead>
                <TableHead>Template</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Date Range</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {MOCK_REPORTS.map((report) => (
                <TableRow key={report.id}>
                  <TableCell className="font-medium">{report.id}</TableCell>
                  <TableCell>{report.organization}</TableCell>
                  <TableCell>{report.template}</TableCell>
                  <TableCell>{formatReportType(report.reportType)}</TableCell>
                  <TableCell>{report.dateRange}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={cn("gap-1", statusBadgeClass(report.status))}>
                      {report.status === "Completed" ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : report.status === "Processing" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      {report.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{report.createdAt}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" disabled={report.status !== "Completed"}>
                      <Download className="mr-2 h-4 w-4" />
                      Download
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
