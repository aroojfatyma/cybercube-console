"use client"

import { useMemo, useState } from "react"
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  FileText,
  Globe,
  Radio,
  Shield,
  Sparkles,
  Zap,
} from "lucide-react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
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
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"
import { cn } from "@/lib/utils"

type TimePeriod = "7d" | "30d" | "90d" | "all"

const radarData = [
  { subject: "Asset Coverage", value: 72 },
  { subject: "CVE Density", value: 34 },
  { subject: "Exposure", value: 58 },
  { subject: "Response", value: 80 },
  { subject: "Depth", value: 65 },
]

const incidentsByType = [
  { name: "Phishing", count: 7, color: "#f43f5e" },
  { name: "Rogue App", count: 3, color: "#ec4899" },
  { name: "Social", count: 4, color: "#8b5cf6" },
  { name: "BEC", count: 2, color: "#3b82f6" },
  { name: "Dark Web", count: 2, color: "#6366f1" },
  { name: "SMS", count: 2, color: "#f97316" },
]

const incidentTrend = [
  { week: "W1", new: 3, resolved: 1 },
  { week: "W2", new: 5, resolved: 2 },
  { week: "W3", new: 7, resolved: 3 },
  { week: "W4", new: 5, resolved: 4 },
  { week: "W5", new: 8, resolved: 3 },
  { week: "W6", new: 6, resolved: 5 },
]

const cveByOrg = [
  { name: "Al Rajhi", critical: 12, high: 28 },
  { name: "SABB", critical: 8, high: 19 },
  { name: "FAB", critical: 7, high: 22 },
  { name: "ENBD", critical: 4, high: 16 },
  { name: "SNB", critical: 4, high: 14 },
  { name: "QNB", critical: 3, high: 13 },
]

const credByOrg = [
  { name: "Al Rajhi", creds: 1240, mentions: 4 },
  { name: "SABB", creds: 1240, mentions: 3 },
  { name: "FAB", creds: 342, mentions: 2 },
  { name: "SNB", creds: 342, mentions: 2 },
  { name: "ENBD", creds: 188, mentions: 2 },
  { name: "QNB", creds: 96, mentions: 1 },
]

const timeMultiplier: Record<TimePeriod, number> = {
  "7d": 0.25,
  "30d": 1,
  "90d": 2.8,
  all: 4.5,
}

function scoreTone(score: number) {
  if (score >= 70) return "text-rose-500"
  if (score >= 50) return "text-orange-500"
  if (score >= 30) return "text-sky-500"
  return "text-emerald-500"
}

function MetricCard({
  label,
  value,
  sub,
  color,
  icon,
}: {
  label: string
  value: string | number
  sub: string
  color: string
  icon: React.ReactNode
}) {
  return (
    <Card className="border-border/70">
      <CardContent className="p-4">
        <div className="mb-2 flex items-center gap-2 text-muted-foreground">
          {icon}
          <p className="text-xs uppercase tracking-wide">{label}</p>
        </div>
        <p className={cn("text-2xl font-bold", color)}>{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
      </CardContent>
    </Card>
  )
}

function ReportDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [name, setName] = useState("KPI Report - GCC Banking - Mar 2026")

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Generate KPI Report</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium text-foreground">Report name</p>
            <Input value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="rounded-xl border bg-muted/20 p-4 text-sm text-muted-foreground">
            This is currently a UI workflow scaffold. Report generation can later be wired to live CubeVision export endpoints.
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

export default function CubeVisionKpisPage() {
  const { selectedOrganizations } = useCubeVisionUI()
  const [timePeriod, setTimePeriod] = useState<TimePeriod>("30d")
  const [showReportDialog, setShowReportDialog] = useState(false)
  const [showSummary, setShowSummary] = useState(false)

  const selectedOrgLabel = useMemo(() => {
    if (selectedOrganizations.length === 0) return "All organizations"
    if (selectedOrganizations.length === 1) return "1 organization selected"
    return `${selectedOrganizations.length} organizations selected`
  }, [selectedOrganizations])

  const metrics = useMemo(() => {
    const scale = timeMultiplier[timePeriod]
    const sc = (value: number) => Math.round(value * scale)

    return {
      entities: 12,
      avgScore: 58,
      totalAssets: sc(17386),
      criticalCVEs: sc(38),
      highCVEs: sc(112),
      mediumCVEs: sc(313),
      shadowIT: sc(13),
      csAlerts: sc(150),
      livePhishing: sc(11),
      totalPhishing: sc(26),
      rogueApps: sc(6),
      socialImpers: sc(9),
      totalIncidents: sc(20),
      awaitingFB: sc(9),
      inProgress: sc(6),
      resolved: sc(5),
      cxAlerts: sc(9),
      credLeaks: sc(3448),
      totalActors: 5,
      darkWebMentions: sc(14),
      ransomTargets: 4,
      adversaryClaims: 4,
      highConfIOCs: sc(11),
      ciAlerts: sc(15),
    }
  }, [timePeriod])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <BarChart3 className="h-3.5 w-3.5" />
              KPIs
            </Badge>
            <Badge variant="outline">{selectedOrgLabel}</Badge>
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">KPIs</h1>
            <p className="text-sm text-muted-foreground">
              Cross-platform KPI workspace covering attack surface, brand protection, and threat intelligence.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["7d", "30d", "90d", "all"] as TimePeriod[]).map((period) => (
            <Button
              key={period}
              variant={timePeriod === period ? "default" : "outline"}
              onClick={() => setTimePeriod(period)}
            >
              {period}
            </Button>
          ))}
          <Button variant="outline" onClick={() => setShowSummary((value) => !value)}>
            <Sparkles className="mr-2 h-4 w-4" />
            {showSummary ? "Hide AI Summary" : "Generate Summary"}
          </Button>
          <Button onClick={() => setShowReportDialog(true)}>
            <FileText className="mr-2 h-4 w-4" />
            Generate KPI Report
          </Button>
        </div>
      </div>

      {showSummary && (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="flex items-start gap-3 p-4">
            <div className="rounded-lg bg-primary/15 p-2 text-primary">
              <Sparkles className="h-4 w-4" />
            </div>
            <p className="text-sm leading-6 text-foreground">
              The active collection shows elevated risk driven by critical CVE backlog, persistent brand abuse, and
              continued credential exposure. Ransomware-related intel remains relevant across multiple organizations.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Entities Monitored" value={metrics.entities} sub="Active collection scope" color="text-primary" icon={<Building2 className="h-4 w-4" />} />
        <MetricCard label="Avg Risk Score" value={`${metrics.avgScore}/100`} sub="Composite collection score" color={scoreTone(metrics.avgScore)} icon={<Activity className="h-4 w-4" />} />
        <MetricCard label="CubeSight Alerts" value={metrics.csAlerts} sub="Critical + high attack surface" color="text-sky-500" icon={<Globe className="h-4 w-4" />} />
        <MetricCard label="CubeIntel Alerts" value={metrics.ciAlerts} sub="Active IOC + actor pressure" color="text-amber-500" icon={<Zap className="h-4 w-4" />} />
      </div>

      <Card className="border-border/70">
        <CardHeader>
          <CardTitle className="text-base">Collection Overview</CardTitle>
          <CardDescription>High-level KPI snapshot across the three intelligence layers</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 xl:grid-cols-3">
          <div className="space-y-3 rounded-xl border border-sky-500/20 bg-sky-500/5 p-4">
            <div className="flex items-center gap-2 text-sky-500">
              <Globe className="h-4 w-4" />
              <p className="text-sm font-semibold">CubeSight</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <MetricCard label="Total Assets" value={metrics.totalAssets.toLocaleString()} sub="Domains, IPs, APIs" color="text-sky-500" icon={<Globe className="h-4 w-4" />} />
              <MetricCard label="Critical CVEs" value={metrics.criticalCVEs} sub="CVSS 9.0+" color="text-rose-500" icon={<AlertTriangle className="h-4 w-4" />} />
              <MetricCard label="High CVEs" value={metrics.highCVEs} sub="CVSS 7.0 - 8.9" color="text-orange-500" icon={<AlertTriangle className="h-4 w-4" />} />
              <MetricCard label="Shadow IT" value={metrics.shadowIT} sub="Unregistered assets" color="text-violet-500" icon={<Radio className="h-4 w-4" />} />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-violet-500/20 bg-violet-500/5 p-4">
            <div className="flex items-center gap-2 text-violet-500">
              <Shield className="h-4 w-4" />
              <p className="text-sm font-semibold">CubeX</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <MetricCard label="Total Incidents" value={metrics.totalIncidents} sub="Brand abuse cases" color="text-violet-500" icon={<Shield className="h-4 w-4" />} />
              <MetricCard label="Awaiting Feedback" value={metrics.awaitingFB} sub="Needs action" color="text-rose-500" icon={<AlertTriangle className="h-4 w-4" />} />
              <MetricCard label="Live Phishing" value={metrics.livePhishing} sub="Active domains" color="text-rose-500" icon={<Globe className="h-4 w-4" />} />
              <MetricCard label="Rogue Apps" value={metrics.rogueApps} sub="Mobile impersonation" color="text-orange-500" icon={<Shield className="h-4 w-4" />} />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
            <div className="flex items-center gap-2 text-amber-500">
              <Zap className="h-4 w-4" />
              <p className="text-sm font-semibold">CubeIntel</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <MetricCard label="Credential Exposure" value={metrics.credLeaks.toLocaleString()} sub="Leaked accounts" color="text-rose-500" icon={<Zap className="h-4 w-4" />} />
              <MetricCard label="Threat Actors" value={metrics.totalActors} sub="Known tracked groups" color="text-orange-500" icon={<Zap className="h-4 w-4" />} />
              <MetricCard label="Dark Web Mentions" value={metrics.darkWebMentions} sub="Forum + market mentions" color="text-violet-500" icon={<Radio className="h-4 w-4" />} />
              <MetricCard label="Ransomware Targets" value={metrics.ransomTargets} sub="Entities with signals" color="text-rose-500" icon={<Radio className="h-4 w-4" />} />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[300px_1fr]">
        <Card className="border-border/70">
          <CardHeader>
            <CardTitle className="text-base">Coverage Radar</CardTitle>
            <CardDescription>Collection-level attack surface maturity dimensions</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <Radar dataKey="value" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.18} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            {radarData.map((item) => (
              <div key={item.subject} className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">{item.subject}</span>
                <span className="text-sm font-semibold text-foreground">{item.value}%</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="grid gap-4">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">CVE Exposure by Organization</CardTitle>
              <CardDescription>Critical and high CVE concentration across entities</CardDescription>
            </CardHeader>
            <CardContent className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cveByOrg} margin={{ left: -10, right: 10, top: 10 }}>
                  <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 10,
                    }}
                  />
                  <Bar dataKey="critical" stackId="a" fill="#f43f5e" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="high" stackId="a" fill="#f97316" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Incidents by Type</CardTitle>
                <CardDescription>Brand protection case distribution</CardDescription>
              </CardHeader>
              <CardContent className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={incidentsByType} margin={{ left: -10, right: 10, top: 10 }}>
                    <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: 10,
                      }}
                    />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {incidentsByType.map((item) => (
                        <Cell key={item.name} fill={item.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Incident Trend</CardTitle>
                <CardDescription>Six-week comparison of new vs resolved brand incidents</CardDescription>
              </CardHeader>
              <CardContent className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={incidentTrend} margin={{ left: -10, right: 10, top: 10 }}>
                    <defs>
                      <linearGradient id="newIncidentsGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="resolvedIncidentsGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="week" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: 10,
                      }}
                    />
                    <Area type="monotone" dataKey="new" stroke="#f43f5e" fill="url(#newIncidentsGrad)" />
                    <Area type="monotone" dataKey="resolved" stroke="#10b981" fill="url(#resolvedIncidentsGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Credential Exposure by Organization</CardTitle>
              <CardDescription>Credential leak pressure paired with dark web mention volume</CardDescription>
            </CardHeader>
            <CardContent className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={credByOrg} layout="vertical" margin={{ left: 10, right: 20, top: 10 }}>
                  <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis dataKey="name" type="category" width={90} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 10,
                    }}
                  />
                  <Bar dataKey="creds" stackId="a" fill="#f43f5e" />
                  <Bar dataKey="mentions" stackId="a" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>

      <ReportDialog open={showReportDialog} onOpenChange={setShowReportDialog} />
    </div>
  )
}
