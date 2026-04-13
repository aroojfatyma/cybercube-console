"use client"

import { useMemo } from "react"
import {
  Bell,
  Eye,
  Globe,
  Radio,
  Shield,
  Sparkles,
} from "lucide-react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"

const collectionSummary = {
  name: "GCC Banking Sector Q2 2026",
  sector: "Banking",
  organizations: 12,
  riskLevel: "High",
  totalAssets: 31884,
  openAlerts: 28,
  criticalIssues: 52,
  credentialLeaks: 5781,
}

const moduleCards = [
  {
    name: "CubeSight",
    subtitle: "Attack Surface",
    icon: Eye,
    accent: "#38bdf8",
    metrics: [
      { label: "Assets", value: "31.8K" },
      { label: "Critical CVEs", value: "52" },
      { label: "Shadow IT", value: "19" },
    ],
  },
  {
    name: "CubeX",
    subtitle: "Brand Protection",
    icon: Globe,
    accent: "#a78bfa",
    metrics: [
      { label: "Active Threats", value: "18" },
      { label: "Phishing", value: "11" },
      { label: "Impersonation", value: "7" },
    ],
  },
  {
    name: "CubeIntel",
    subtitle: "Threat Intelligence",
    icon: Radio,
    accent: "#fbbf24",
    metrics: [
      { label: "IOC Signals", value: "96" },
      { label: "Threat Actors", value: "4" },
      { label: "Cred Leaks", value: "5.8K" },
    ],
  },
]

const kpiCards = [
  { label: "Total Assets", value: "31,884", tone: "text-sky-500" },
  { label: "Critical CVEs", value: "52", tone: "text-rose-500" },
  { label: "Brand Cases", value: "18", tone: "text-violet-500" },
  { label: "IOC Signals", value: "96", tone: "text-amber-500" },
]

const trendData = [
  { name: "Mar 20", easm: 64, brand: 49, intel: 44 },
  { name: "Mar 22", easm: 68, brand: 52, intel: 47 },
  { name: "Mar 24", easm: 72, brand: 55, intel: 49 },
  { name: "Mar 26", easm: 69, brand: 53, intel: 48 },
  { name: "Mar 28", easm: 75, brand: 58, intel: 52 },
  { name: "Mar 30", easm: 73, brand: 57, intel: 54 },
  { name: "Apr 01", easm: 78, brand: 60, intel: 57 },
]

const radarData = [
  { subject: "Phishing", score: 82 },
  { subject: "CVEs", score: 76 },
  { subject: "Cred Leaks", score: 88 },
  { subject: "Dark Web", score: 64 },
  { subject: "Actors", score: 58 },
  { subject: "Exposure", score: 71 },
]

const distributionData = [
  { name: "Critical", value: 3, color: "#f43f5e" },
  { name: "High", value: 4, color: "#f97316" },
  { name: "Medium", value: 3, color: "#3b82f6" },
  { name: "Low", value: 2, color: "#22c55e" },
]

const alertBreakdown = [
  { label: "Critical", value: 7, color: "#f43f5e" },
  { label: "High", value: 11, color: "#f97316" },
  { label: "Medium", value: 6, color: "#3b82f6" },
  { label: "Low", value: 4, color: "#22c55e" },
]

const liveFeed = [
  {
    id: "1",
    type: "Credential Leak",
    entity: "Al Rajhi Bank",
    message: "487 employee credentials surfaced on a dark web marketplace.",
    time: "Just now",
    color: "bg-rose-500",
  },
  {
    id: "2",
    type: "Critical CVE",
    entity: "First Abu Dhabi Bank",
    message: "PAN-OS critical vulnerability remains unpatched on internet-facing infrastructure.",
    time: "2m ago",
    color: "bg-orange-500",
  },
  {
    id: "3",
    type: "Phishing",
    entity: "SABB",
    message: "Lookalike domain is active and presenting a live credential harvesting flow.",
    time: "6m ago",
    color: "bg-violet-500",
  },
  {
    id: "4",
    type: "Threat Actor",
    entity: "Emirates NBD",
    message: "LockBit-related signals indicate elevated ransomware targeting activity.",
    time: "11m ago",
    color: "bg-amber-500",
  },
  {
    id: "5",
    type: "Shadow IT",
    entity: "Saudi National Bank",
    message: "Previously unknown asset cluster detected outside approved inventory.",
    time: "18m ago",
    color: "bg-sky-500",
  },
]

const organizationMatrix = [
  { name: "Al Rajhi Bank", country: "KSA", score: 82, easm: 79, brand: 88, intel: 80, alerts: 7 },
  { name: "First Abu Dhabi Bank", country: "UAE", score: 67, easm: 63, brand: 70, intel: 68, alerts: 4 },
  { name: "SABB", country: "KSA", score: 71, easm: 74, brand: 68, intel: 71, alerts: 4 },
  { name: "Saudi National Bank", country: "KSA", score: 58, easm: 55, brand: 61, intel: 58, alerts: 3 },
  { name: "Emirates NBD", country: "UAE", score: 59, easm: 56, brand: 62, intel: 59, alerts: 3 },
  { name: "Qatar National Bank", country: "Qatar", score: 55, easm: 52, brand: 58, intel: 55, alerts: 3 },
]

function scoreTone(score: number) {
  if (score >= 70) return { text: "text-rose-500", bg: "bg-rose-500" }
  if (score >= 50) return { text: "text-orange-500", bg: "bg-orange-500" }
  if (score >= 30) return { text: "text-sky-500", bg: "bg-sky-500" }
  return { text: "text-emerald-500", bg: "bg-emerald-500" }
}

function ScorePill({ label, value }: { label: string; value: number }) {
  const tone = scoreTone(value)

  return (
    <div className="rounded-md border bg-muted/20 px-2.5 py-2 text-center">
      <div className={`text-sm font-bold ${tone.text}`}>{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
    </div>
  )
}

function OrganizationCard({
  name,
  country,
  score,
  easm,
  brand,
  intel,
  alerts,
}: (typeof organizationMatrix)[number]) {
  const tone = scoreTone(score)
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")

  return (
    <Card className="border-border/70 transition-colors hover:border-primary/40">
      <CardContent className="p-4">
        <div className="mb-3 flex items-start gap-3">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold ${tone.text}`}>
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{name}</p>
            <p className="text-xs text-muted-foreground">{country}</p>
          </div>
          <div className={`text-2xl font-bold ${tone.text}`}>{score}</div>
        </div>

        <div className="mb-3 h-2 overflow-hidden rounded-full bg-muted">
          <div className={`h-full ${tone.bg}`} style={{ width: `${score}%` }} />
        </div>

        <div className="grid grid-cols-4 gap-2">
          <ScorePill label="EASM" value={easm} />
          <ScorePill label="Brand" value={brand} />
          <ScorePill label="Intel" value={intel} />
          <div className="rounded-md border bg-muted/20 px-2.5 py-2 text-center">
            <div className={`text-sm font-bold ${alerts > 3 ? "text-rose-500" : "text-foreground"}`}>{alerts}</div>
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Alerts</div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function CubeVisionDashboardPage() {
  const { selectedOrganizations } = useCubeVisionUI()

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
            <Badge variant="secondary" className="gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              CubeVISION
            </Badge>
            <Badge variant="outline">{selectedOrgLabel}</Badge>
            <Badge variant="outline">Collection: {collectionSummary.name}</Badge>
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">Dashboard</h1>
            <p className="text-sm text-muted-foreground">
              Regulator-facing overview of collection risk, cross-platform signals, and live threat activity.
            </p>
          </div>
        </div>
        <Card className="max-w-md border-primary/20 bg-primary/5">
          <CardContent className="flex items-start gap-3 p-4">
            <div className="mt-0.5 rounded-lg bg-primary/15 p-2 text-primary">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">CyberCube AI Summary</p>
              <p className="text-xs leading-5 text-muted-foreground">
                Credential leakage and critical CVE exposure remain the two strongest contributors to the current
                composite risk posture across the active banking collection.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((kpi) => (
          <Card key={kpi.label} className="border-border/70">
            <CardContent className="p-5">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">{kpi.label}</p>
              <p className={`mt-3 text-3xl font-bold ${kpi.tone}`}>{kpi.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)_320px]">
        <Card className="border-border/70">
          <CardHeader>
            <CardTitle className="text-base">Active Collection</CardTitle>
            <CardDescription>{collectionSummary.sector} sector oversight workspace</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border bg-muted/20 p-4">
              <div>
                <p className="text-sm font-semibold text-foreground">{collectionSummary.name}</p>
                <p className="text-xs text-muted-foreground">{collectionSummary.organizations} organizations monitored</p>
              </div>
              <Badge variant={collectionSummary.riskLevel === "High" ? "destructive" : "secondary"}>
                {collectionSummary.riskLevel}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Total Assets</p>
                <p className="mt-1 text-xl font-semibold text-sky-500">{collectionSummary.totalAssets.toLocaleString()}</p>
              </div>
              <div className="rounded-lg border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Open Alerts</p>
                <p className="mt-1 text-xl font-semibold text-rose-500">{collectionSummary.openAlerts}</p>
              </div>
              <div className="rounded-lg border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Critical CVEs</p>
                <p className="mt-1 text-xl font-semibold text-orange-500">{collectionSummary.criticalIssues}</p>
              </div>
              <div className="rounded-lg border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Credential Leaks</p>
                <p className="mt-1 text-xl font-semibold text-amber-500">{collectionSummary.credentialLeaks.toLocaleString()}</p>
              </div>
            </div>

            <div className="rounded-xl border bg-muted/20 p-4">
              <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Risk Breakdown</p>
              <div className="mb-3 flex h-2 overflow-hidden rounded-full bg-muted">
                {distributionData.map((item) => (
                  <div key={item.name} style={{ width: `${(item.value / 12) * 100}%`, background: item.color }} />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {distributionData.map((item) => (
                  <div key={item.name} className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
                    <span>
                      {item.value} {item.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-border/70 bg-gradient-to-br from-primary/10 via-background to-background">
            <CardHeader>
              <CardTitle className="text-base">Signal Fusion Overview</CardTitle>
              <CardDescription>CubeSight, CubeX, and CubeIntel summarized for the active collection</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-3">
                {moduleCards.map((module) => {
                  const Icon = module.icon
                  return (
                    <div
                      key={module.name}
                      className="rounded-2xl border bg-card/70 p-4"
                      style={{ borderColor: `${module.accent}33` }}
                    >
                      <div className="mb-4 flex items-center gap-3">
                        <div
                          className="flex h-10 w-10 items-center justify-center rounded-xl"
                          style={{ background: `${module.accent}1a`, color: module.accent }}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-foreground" style={{ color: module.accent }}>
                            {module.name}
                          </p>
                          <p className="text-xs text-muted-foreground">{module.subtitle}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {module.metrics.map((metric) => (
                          <div key={metric.label} className="rounded-md border bg-muted/20 p-2">
                            <div className="text-sm font-bold text-foreground">{metric.value}</div>
                            <div className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                              {metric.label}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="rounded-2xl border bg-card/60 p-5">
                <div className="mb-3 flex items-center gap-2">
                  <div className="rounded-lg bg-primary/15 p-2 text-primary">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">CyberCube AI Insight</p>
                    <p className="text-xs text-muted-foreground">Live synthesized collection narrative</p>
                  </div>
                </div>
                <p className="text-sm leading-6 text-muted-foreground">
                  The strongest concentration of risk is being driven by exposed attack surface and credential leakage,
                  with Al Rajhi Bank and First Abu Dhabi Bank showing the highest combined signals across all three
                  platforms.
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Threats Overview</CardTitle>
                <CardDescription>Live trend across attack surface, brand, and intelligence signals</CardDescription>
              </CardHeader>
              <CardContent className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ left: -16, right: 8, top: 8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="cv-easm" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="cv-brand" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#a78bfa" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#a78bfa" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="cv-intel" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#fbbf24" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#fbbf24" stopOpacity={0} />
                      </linearGradient>
                    </defs>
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
                    <Area type="monotone" dataKey="easm" stroke="#38bdf8" fill="url(#cv-easm)" strokeWidth={2} />
                    <Area type="monotone" dataKey="brand" stroke="#a78bfa" fill="url(#cv-brand)" strokeWidth={2} />
                    <Area type="monotone" dataKey="intel" stroke="#fbbf24" fill="url(#cv-intel)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Threat Profile</CardTitle>
                <CardDescription>Six-dimension threat radar for the active collection</CardDescription>
              </CardHeader>
              <CardContent className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="hsl(var(--border))" />
                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <Radar dataKey="score" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.18} strokeWidth={2} />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: 10,
                      }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </div>

        <Card className="border-border/70">
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle className="text-base">Live Threat Feed</CardTitle>
                <CardDescription>Streaming cross-platform activity relevant to supervised entities</CardDescription>
              </div>
              <Badge variant="secondary" className="gap-1.5">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-70" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                </span>
                Live
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="max-h-[700px] space-y-3 overflow-auto">
            {liveFeed.map((item) => (
              <div key={item.id} className="rounded-xl border bg-muted/20 p-3">
                <div className="mb-2 flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                  <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
                    {item.type}
                  </Badge>
                  <span className="ml-auto text-xs text-muted-foreground">{item.time}</span>
                </div>
                <p className="text-sm font-medium text-foreground">{item.message}</p>
                <p className="mt-1 text-xs text-primary">{item.entity}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr] xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="border-border/70">
          <CardHeader>
            <CardTitle className="text-base">Organization Risk Matrix</CardTitle>
            <CardDescription>Top supervised entities ranked by composite score</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {organizationMatrix.map((org) => (
                <OrganizationCard key={org.name} {...org} />
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Risk Distribution</CardTitle>
              <CardDescription>Organization count by current composite risk tier</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center gap-4">
              <div className="h-[160px] w-[160px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={distributionData} dataKey="value" innerRadius={44} outerRadius={68} paddingAngle={3}>
                      {distributionData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: 10,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-3">
                {distributionData.map((item) => (
                  <div key={item.name} className="flex items-center gap-3">
                    <span className="h-3 w-3 rounded-sm" style={{ background: item.color }} />
                    <span className="flex-1 text-sm text-muted-foreground">{item.name}</span>
                    <span className="text-sm font-semibold text-foreground">{item.value}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Alert Breakdown</CardTitle>
              <CardDescription>Current severity distribution across the active collection</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {alertBreakdown.map((alert) => (
                <div key={alert.label} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: alert.color }} />
                      <span className="text-muted-foreground">{alert.label}</span>
                    </div>
                    <span className="font-semibold text-foreground">{alert.value}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${(alert.value / collectionSummary.openAlerts) * 100}%`, background: alert.color }}
                    />
                  </div>
                </div>
              ))}
              <div className="rounded-xl border bg-primary/5 p-3">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-primary/15 p-2 text-primary">
                    <Bell className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">Unified alerts posture</p>
                    <p className="text-xs leading-5 text-muted-foreground">
                      Critical and high alerts account for most open activity, with exposure and credential leakage
                      driving the sharpest concentration of regulatory concern.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

    </div>
  )
}
