"use client"

import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { CalendarClock, FileText, Globe, Mail, TimerReset } from "lucide-react"

export default function CubeXReportsPage() {
  const { selectedOrganizations } = useThreatHubUI()
  const [language, setLanguage] = useState("English")
  const [format, setFormat] = useState("PDF Document")
  const [timeRange, setTimeRange] = useState("Last 30 days")
  const [customRange, setCustomRange] = useState({ from: "", to: "" })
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

  const dateRange = useMemo(() => {
    if (timeRange === "Custom Range") {
      return {
        from: customRange.from || "--",
        to: customRange.to || "--",
      }
    }
    const to = new Date()
    const from = new Date()
    if (timeRange === "Last 7 days") from.setDate(to.getDate() - 7)
    if (timeRange === "Last 30 days") from.setDate(to.getDate() - 30)
    if (timeRange === "Last 90 days") from.setDate(to.getDate() - 90)
    const formatDate = (date: Date) => date.toISOString().slice(0, 10)
    return { from: formatDate(from), to: formatDate(to) }
  }, [customRange.from, customRange.to, timeRange])

  const handleGenerateReport = () => {
    setIsGenerating(true)
    const payload = {
      language,
      format,
      timeRange,
      dateRange,
      orgIds: selectedOrganizations,
    }
    void payload

    window.setTimeout(() => {
      const blob = new Blob(
        [
          `CubeX Report\nLanguage: ${language}\nFormat: ${format}\nTime Range: ${timeRange}\nFrom: ${dateRange.from}\nTo: ${dateRange.to}\nOrganizations: ${selectedOrganizations.join(", ") || "All"}`,
        ],
        { type: "application/pdf" },
      )
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = "cubex-report.pdf"
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      setIsGenerating(false)
    }, 800)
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
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Language</p>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="English">English</SelectItem>
                  <SelectItem value="Arabic">Arabic</SelectItem>
                  <SelectItem value="French">French</SelectItem>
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
                  <SelectItem value="PPTX Slide Deck">PPTX Slide Deck</SelectItem>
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
                  <SelectItem value="Last 7 days">Last 7 days</SelectItem>
                  <SelectItem value="Last 30 days">Last 30 days</SelectItem>
                  <SelectItem value="Last 90 days">Last 90 days</SelectItem>
                  <SelectItem value="Custom Range">Custom Range</SelectItem>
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
            <Button className="w-full" onClick={handleGenerateReport} disabled={isGenerating}>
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
                <div>
                  <p className="text-sm font-semibold text-foreground">Scheduled report</p>
                  <p className="text-xs text-muted-foreground">Send this report automatically.</p>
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
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Included Section</p>
              <p className="mt-1 font-semibold text-foreground">Dashboard Summary</p>
            </div>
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

      <Card className="border border-border/70 bg-card/70">
        <CardHeader>
          <CardTitle>Scheduled Reports</CardTitle>
          <CardDescription>Manage automated report deliveries.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border/70 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="py-2">Name</th>
                  <th className="py-2">Frequency</th>
                  <th className="py-2">Next Run</th>
                  <th className="py-2">Recipients</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border/60">
                  <td className="py-3 font-medium text-foreground">Executive Monthly Snapshot</td>
                  <td className="py-3">Monthly</td>
                  <td className="py-3">2025-10-01 09:00</td>
                  <td className="py-3">exec@cybercube.com</td>
                  <td className="py-3">
                    <Badge variant="outline">Active</Badge>
                  </td>
                  <td className="py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" className="bg-transparent">
                        Edit
                      </Button>
                      <Button size="sm" variant="outline" className="bg-transparent">
                        Pause
                      </Button>
                      <Button size="sm" variant="destructive">
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td className="py-3 font-medium text-foreground">Weekly SOC Brief</td>
                  <td className="py-3">Weekly</td>
                  <td className="py-3">2025-09-29 09:00</td>
                  <td className="py-3">soc@cybercube.com</td>
                  <td className="py-3">
                    <Badge variant="outline">Paused</Badge>
                  </td>
                  <td className="py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" className="bg-transparent">
                        Edit
                      </Button>
                      <Button size="sm" variant="outline" className="bg-transparent">
                        Activate
                      </Button>
                      <Button size="sm" variant="destructive">
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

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
