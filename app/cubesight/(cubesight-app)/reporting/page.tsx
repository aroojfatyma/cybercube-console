"use client"

import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/components/ui/use-toast"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { useRiskProfileData } from "@/hooks/use-risk-profile-data"
import { apiClient } from "@/lib/api-client"
import { BarChart3, Building2, Globe, TimerReset } from "lucide-react"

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

  const [language, setLanguage] = useState<"English" | "Arabic">("English")
  const [timeRange, setTimeRange] = useState("Last 30 days")
  const [customRange, setCustomRange] = useState({ from: "", to: "" })
  const [selectedReportOrgId, setSelectedReportOrgId] = useState<string>("")
  const [metrics, setMetrics] = useState<ReportMetrics>(defaultMetrics)
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)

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

  useEffect(() => {
    const fetchMetrics = async () => {
      if (!selectedReportOrgId || !selectedReportOrg) {
        setMetrics(defaultMetrics)
        return
      }

      setIsLoadingMetrics(true)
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
        const securityScore = riskProfileDisplay?.score ?? display.score

        setMetrics({
          securityScore,
          riskLevel: riskProfileDisplay?.label ?? display.label,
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
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to load report metrics"
        setMetrics(defaultMetrics)
        toast({
          title: "Metrics load failed",
          description: message,
          variant: "destructive",
        })
      } finally {
        setIsLoadingMetrics(false)
      }
    }

    void fetchMetrics()
  }, [riskProfileDisplay, selectedReportOrg, selectedReportOrgId, toast])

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
                    <CardDescription>Generate EASM Executive Summary report.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Report type</p>
                    <Input value="Executive Summary (EASM)" readOnly disabled className="h-9" />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Language</p>
                    <Select value={language} onValueChange={(value) => setLanguage(value as "English" | "Arabic")}>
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
                    <Input value="PDF Document" readOnly disabled className="h-9" />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Time range</p>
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

                    <Button className="w-full" onClick={handleGenerateReport} disabled={isGenerating || isLoadingMetrics || !selectedReportOrg}>
                      {isGenerating ? "Generating..." : "Generate Report"}
                    </Button>
                  </CardContent>
                </Card>

                <Card className="border border-border/70 bg-card/70">
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <CardTitle>Report Delivery</CardTitle>
                    </div>
                    <CardDescription>Configure one-time or scheduled delivery.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                      <div className="flex items-center gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-semibold text-foreground">Scheduled report</p>
                            <Badge variant="secondary" className="h-4 rounded-sm px-1 text-[9px] font-semibold uppercase tracking-wide leading-none">
                              soon
                            </Badge>
                          </div>
                        <p className="text-xs text-muted-foreground">Send this report automatically.</p>
                        </div>
                      </div>
                      <Switch checked={false} disabled />
                    </div>
                    <p className="text-xs text-muted-foreground">One-time report will be generated on demand.</p>
                  </CardContent>
                </Card>
              </div>

              <Card className="border border-border/70 bg-card/70">
                <CardHeader>
                  <CardTitle>Report Preview</CardTitle>
                  <CardDescription>Snapshot of data that will be included in the generated report.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs uppercase tracking-wide text-muted-foreground">Report type</span>
                    </div>
                    <span className="font-semibold text-foreground">Executive Summary (EASM)</span>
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
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs uppercase tracking-wide text-muted-foreground">Organization</span>
                    </div>
                    <span className="font-semibold text-foreground">{selectedReportOrg?.name ?? "—"}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <TimerReset className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs uppercase tracking-wide text-muted-foreground">Time range</span>
                    </div>
                    <span className="font-semibold text-foreground">{timeRange}</span>
                  </div>
                  <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Date range</p>
                    <p className="mt-1 font-semibold text-foreground">
                      {dateRange.from} → {dateRange.to}
                    </p>
                  </div>
                  {isLoadingMetrics && (
                    <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2 text-xs text-muted-foreground">
                      Loading organization metrics...
                    </div>
                  )}
                  {!isLoadingMetrics && (
                    <div className="rounded-lg border border-border/70 bg-muted/10 px-3 py-2 text-xs text-muted-foreground">
                      AI insights section will be generated using the approved EASM prompt.
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
