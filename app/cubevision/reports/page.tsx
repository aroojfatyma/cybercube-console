"use client"

import { useMemo, useState } from "react"
import { Calendar, Download, FileText, Plus } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"

type Platform = "CubeSight" | "CubeX" | "CubeIntel"
type Format = "PDF" | "Excel" | "Word"

type ReportEntry = {
  id: string
  name: string
  collection: string
  date: string
  format: Format
  platforms: Platform[]
  size: string
}

const reportHistory: ReportEntry[] = [
  {
    id: "r1",
    name: "GCC Banking Q1 2026 - Executive Risk Summary",
    collection: "GCC Banking Sector Q2 2026",
    date: "Mar 01, 2026",
    format: "PDF",
    platforms: ["CubeSight", "CubeX", "CubeIntel"],
    size: "2.4 MB",
  },
  {
    id: "r2",
    name: "GCC Banking - Attack Surface Report Feb 2026",
    collection: "GCC Banking Sector Q2 2026",
    date: "Feb 01, 2026",
    format: "PDF",
    platforms: ["CubeSight"],
    size: "1.1 MB",
  },
  {
    id: "r3",
    name: "MENA Telecom - Brand Threat Brief",
    collection: "MENA Telecom Providers",
    date: "Feb 15, 2026",
    format: "PDF",
    platforms: ["CubeX"],
    size: "0.9 MB",
  },
  {
    id: "r4",
    name: "Energy Sector - Threat Intelligence Q4 2025",
    collection: "KSA + Kuwait Energy Sector",
    date: "Jan 02, 2026",
    format: "PDF",
    platforms: ["CubeSight", "CubeIntel"],
    size: "1.8 MB",
  },
  {
    id: "r5",
    name: "GCC Banking - Weekly Alert Summary",
    collection: "GCC Banking Sector Q2 2026",
    date: "Mar 09, 2026",
    format: "Excel",
    platforms: ["CubeSight", "CubeX", "CubeIntel"],
    size: "0.3 MB",
  },
]

const templates = [
  {
    id: "exec",
    name: "Executive Risk Summary",
    description: "Board-level overview of cyber posture across the three intelligence layers.",
    platforms: ["CubeSight", "CubeX", "CubeIntel"] as Platform[],
    pages: "8-12 pages",
  },
  {
    id: "easm",
    name: "Attack Surface Report",
    description: "Detailed analysis of exposed assets, open CVEs, shadow IT, and external service exposure.",
    platforms: ["CubeSight"] as Platform[],
    pages: "15-20 pages",
  },
  {
    id: "brand",
    name: "Brand Threat Report",
    description: "Full inventory of phishing domains, rogue apps, impersonation, and fraud activity.",
    platforms: ["CubeX"] as Platform[],
    pages: "10-14 pages",
  },
  {
    id: "intel",
    name: "Threat Intelligence Brief",
    description: "Threat actor attribution, IOC analysis, credential leaks, and dark web activity.",
    platforms: ["CubeIntel"] as Platform[],
    pages: "12-18 pages",
  },
]

const scheduledReports = [
  {
    id: "s1",
    name: "GCC Banking - Monthly Executive Summary",
    collection: "GCC Banking Sector Q2 2026",
    nextRun: "Apr 01, 2026",
    frequency: "Monthly",
    format: "PDF",
    recipients: ["k.almansouri@sama.gov.sa", "governance@sama.gov.sa"],
  },
  {
    id: "s2",
    name: "Energy Sector - Weekly Alert Summary",
    collection: "KSA + Kuwait Energy Sector",
    nextRun: "Mar 23, 2026",
    frequency: "Weekly",
    format: "PDF",
    recipients: ["energy-oversight@gov.sa"],
  },
  {
    id: "s3",
    name: "Gov Entities - Weekly Digest",
    collection: "GCC Government Entities",
    nextRun: "Mar 23, 2026",
    frequency: "Weekly",
    format: "PDF",
    recipients: ["ncsc@gov.sa"],
  },
]

function GenerateReportDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [selectedTemplate, setSelectedTemplate] = useState("exec")
  const [collection, setCollection] = useState("GCC Banking Sector Q2 2026")
  const [format, setFormat] = useState<Format>("PDF")
  const [reportName, setReportName] = useState("CubeVision Report")

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Generate Report</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium text-foreground">Report template</p>
            <div className="grid gap-3 md:grid-cols-2">
              {templates.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => setSelectedTemplate(template.id)}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    selectedTemplate === template.id ? "border-primary bg-primary/5" : "border-border/70 bg-card"
                  }`}
                >
                  <p className="text-sm font-semibold text-foreground">{template.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{template.description}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {template.platforms.map((platform) => (
                      <Badge key={platform} variant="outline">
                        {platform}
                      </Badge>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{template.pages}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-medium text-foreground">Collection</p>
              <Select value={collection} onValueChange={setCollection}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="GCC Banking Sector Q2 2026">GCC Banking Sector Q2 2026</SelectItem>
                  <SelectItem value="MENA Telecom Providers">MENA Telecom Providers</SelectItem>
                  <SelectItem value="GCC Government Entities">GCC Government Entities</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-foreground">Format</p>
              <Select value={format} onValueChange={(value) => setFormat(value as Format)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PDF">PDF</SelectItem>
                  <SelectItem value="Excel">Excel</SelectItem>
                  <SelectItem value="Word">Word</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-foreground">Report name</p>
            <Input value={reportName} onChange={(event) => setReportName(event.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => onOpenChange(false)}>
            <FileText className="mr-2 h-4 w-4" />
            Generate Report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function CubeVisionReportsPage() {
  const { selectedOrganizations } = useCubeVisionUI()
  const [showDialog, setShowDialog] = useState(false)

  const selectedOrgLabel = useMemo(() => {
    if (selectedOrganizations.length === 0) return "All organizations"
    if (selectedOrganizations.length === 1) return "1 organization selected"
    return `${selectedOrganizations.length} organizations selected`
  }, [selectedOrganizations])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Reports</Badge>
            <Badge variant="outline">{selectedOrgLabel}</Badge>
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">Reports</h1>
            <p className="text-sm text-muted-foreground">
              Generate, review, and schedule regulatory intelligence reports for CubeVision collections.
            </p>
          </div>
        </div>
        <Button onClick={() => setShowDialog(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Generate Report
        </Button>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Recent Reports</CardTitle>
              <CardDescription>Previously generated reports and export artifacts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {reportHistory.map((report) => (
                <div key={report.id} className="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{report.format}</Badge>
                      <span className="text-xs text-muted-foreground">{report.date}</span>
                    </div>
                    <p className="truncate text-sm font-semibold text-foreground">{report.name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{report.collection}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {report.platforms.map((platform) => (
                        <Badge key={platform} variant="outline">
                          {platform}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">{report.size}</span>
                    <Button variant="outline" size="sm">
                      <Download className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Report Templates</CardTitle>
              <CardDescription>Starting points for the most common reporting workflows</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              {templates.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => setShowDialog(true)}
                  className="rounded-xl border bg-muted/20 p-4 text-left transition-colors hover:bg-muted/40"
                >
                  <div className="mb-2 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" />
                    <p className="text-sm font-semibold text-foreground">{template.name}</p>
                  </div>
                  <p className="text-sm text-muted-foreground">{template.description}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {template.platforms.map((platform) => (
                      <Badge key={platform} variant="outline">
                        {platform}
                      </Badge>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{template.pages}</p>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit border-border/70">
          <CardHeader>
            <CardTitle className="text-base">Scheduled Reports</CardTitle>
            <CardDescription>{scheduledReports.length} active scheduled deliveries</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {scheduledReports.map((schedule) => (
              <div key={schedule.id} className="rounded-xl border bg-muted/20 p-4">
                <div className="mb-2 flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-primary" />
                  <p className="text-sm font-semibold text-foreground">{schedule.name}</p>
                </div>
                <p className="text-sm text-muted-foreground">{schedule.collection}</p>
                <div className="mt-2 flex gap-2">
                  <Badge variant="outline">{schedule.frequency}</Badge>
                  <Badge variant="outline">{schedule.format}</Badge>
                </div>
                <p className="mt-3 text-sm text-foreground">
                  Next run: <span className="text-muted-foreground">{schedule.nextRun}</span>
                </p>
                <div className="mt-2 space-y-1">
                  {schedule.recipients.map((recipient) => (
                    <p key={recipient} className="text-xs text-muted-foreground">
                      {recipient}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <GenerateReportDialog open={showDialog} onOpenChange={setShowDialog} />
    </div>
  )
}
