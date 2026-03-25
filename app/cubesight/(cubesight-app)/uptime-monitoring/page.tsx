"use client"

import { useMemo, useState } from "react"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import {
  Activity,
  AlertTriangle,
  Clock,
  Globe2,
  HeartPulse,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Siren,
} from "lucide-react"

const uptimeAssets = [
  {
    id: "AS-220",
    name: "Login Portal",
    url: "login.apexfintech.com",
    status: "Up",
    latency: 186,
    avg24h: 214,
    sslDays: 87,
    statusCodes: [
      { code: 200, count: 862 },
      { code: 302, count: 91 },
      { code: 503, count: 3 },
    ],
    locations: { "US-East": 182, "EU-West": 242, "APAC": 318 },
    grid: ["ok", "ok", "ok", "warn", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "warn", "ok"],
    spark: [120, 180, 150, 220, 210, 190, 260, 200, 170, 210, 320, 190],
  },
  {
    id: "AS-311",
    name: "Public API",
    url: "api.apexfintech.com",
    status: "Degraded",
    latency: 2540,
    avg24h: 980,
    sslDays: 23,
    statusCodes: [
      { code: 200, count: 721 },
      { code: 429, count: 88 },
      { code: 504, count: 12 },
    ],
    locations: { "US-East": 2100, "EU-West": 2670, "APAC": 2940 },
    grid: ["ok", "warn", "warn", "warn", "ok", "ok", "warn", "warn", "warn", "ok", "ok", "ok", "ok", "warn", "warn", "warn", "ok", "ok", "ok", "ok", "warn", "warn", "warn", "warn"],
    spark: [380, 520, 760, 1200, 980, 840, 1900, 2100, 2400, 2800, 2100, 1500],
  },
  {
    id: "AS-451",
    name: "Corporate Site",
    url: "www.apexfintech.com",
    status: "Down",
    latency: 0,
    avg24h: 430,
    sslDays: 198,
    statusCodes: [
      { code: 200, count: 600 },
      { code: 503, count: 68 },
      { code: 521, count: 19 },
    ],
    locations: { "US-East": 0, "EU-West": 0, "APAC": 0 },
    grid: ["down", "down", "down", "down", "down", "down", "down", "down", "down", "down", "down", "down", "down", "down", "down", "down", "down", "down", "down", "down", "down", "down", "down", "down"],
    spark: [320, 340, 360, 410, 380, 0, 0, 0, 0, 0, 0, 0],
  },
]

const defacementAlerts = [
  {
    id: "DEF-901",
    asset: "www.apexfintech.com",
    severity: "High",
    match: 62,
    summary: "Homepage hero swapped with unauthorized banner",
    date: "2 hours ago",
  },
  {
    id: "DEF-902",
    asset: "login.apexfintech.com",
    severity: "Medium",
    match: 88,
    summary: "Injected script tag detected in header",
    date: "9 hours ago",
  },
  {
    id: "DEF-903",
    asset: "api.apexfintech.com",
    severity: "Low",
    match: 93,
    summary: "Meta description changed",
    date: "Yesterday",
  },
]

const diffLines = [
  { type: "removed", text: "<script src=\"/analytics/v2.js\"></script>" },
  { type: "added", text: "<script src=\"/analytics/v3.js\"></script>" },
  { type: "added", text: "<script src=\"https://cdn.evil.example/loader.js\"></script>" },
  { type: "removed", text: "<title>Apex Fintech | Secure Trading</title>" },
  { type: "added", text: "<title>Hacked By NightPulse</title>" },
]

const emergingRisks = [
  {
    id: "CVE-2024-5521",
    title: "Nginx request smuggling via chunked encoding",
    source: "NVD/CVE",
    priority: "Immediate Action",
    epss: 0.82,
    exploit: true,
    impacts: ["api.apexfintech.com", "payments.apexfintech.com"],
  },
  {
    id: "CVE-2024-4410",
    title: "WordPress plugin auth bypass",
    source: "GitHub Exploit",
    priority: "Watchlist",
    epss: 0.36,
    exploit: false,
    impacts: ["marketing.apexfintech.com"],
  },
  {
    id: "TREND-119",
    title: "Magecart resurgence targeting checkout flows",
    source: "Dark Web Forum",
    priority: "Informational",
    epss: 0.18,
    exploit: true,
    impacts: ["checkout.apexfintech.com"],
  },
]

const getStatusBadge = (status: string) => {
  if (status === "Up") return "default"
  if (status === "Degraded") return "secondary"
  return "destructive"
}

const getGridCell = (value: string) => {
  if (value === "ok") return "bg-emerald-500/60"
  if (value === "warn") return "bg-amber-500/60"
  return "bg-rose-500/70 animate-pulse"
}

const getPriorityRibbon = (priority: string) => {
  if (priority === "Immediate Action") return "bg-rose-500 text-white"
  if (priority === "Watchlist") return "bg-amber-500 text-white"
  return "bg-slate-500 text-white"
}

export default function MonitoringPage() {
  const [slider, setSlider] = useState(50)
  const sparkMax = useMemo(() => Math.max(...uptimeAssets.flatMap((asset) => asset.spark)), [])

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="space-y-6 sm:space-y-8 p-4 sm:p-6">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold text-balance">Monitoring & Intelligence Center</h1>
              <Badge variant="outline" className="gap-2 bg-transparent">
                <HeartPulse className="h-3.5 w-3.5 text-rose-500" />
                Live Heartbeat
              </Badge>
            </div>
            <p className="mt-1 text-muted-foreground">
              Live visibility into availability, integrity, and emerging threats across your critical assets.
            </p>
          </div>

          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Activity className="h-5 w-5 text-emerald-500" />
              <h2 className="text-xl font-semibold">Uptime Heartbeat</h2>
              <Badge variant="secondary" className="uppercase">
                Availability
              </Badge>
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              {uptimeAssets.map((asset) => (
                <Card key={asset.id} className="flex flex-col">
                  <CardHeader className="space-y-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg">{asset.name}</CardTitle>
                        <p className="text-xs text-muted-foreground">{asset.url}</p>
                      </div>
                      <Badge variant={getStatusBadge(asset.status)}>{asset.status}</Badge>
                    </div>
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        {asset.latency ? `${asset.latency} ms` : "No response"}
                      </div>
                      <span>24h avg {asset.avg24h} ms</span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-24 gap-1">
                      {asset.grid.map((cell, index) => (
                        <div key={`${asset.id}-grid-${index}`} className={`h-4 rounded-sm ${getGridCell(cell)}`} />
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      {asset.spark.map((value, index) => (
                        <div
                          key={`${asset.id}-spark-${index}`}
                          className="h-8 flex-1 rounded-sm bg-muted/40"
                          style={{ height: `${Math.max(6, (value / sparkMax) * 32)}px` }}
                        />
                      ))}
                    </div>
                    <Separator />
                    <div className="space-y-2 text-xs text-muted-foreground">
                      <div className="flex flex-wrap items-center gap-2">
                        {asset.statusCodes.map((status) => (
                          <Badge key={`${asset.id}-${status.code}`} variant="outline">
                            {status.code} · {status.count}
                          </Badge>
                        ))}
                      </div>
                      <div className="grid gap-2 text-sm md:grid-cols-3">
                        {Object.entries(asset.locations).map(([region, latency]) => (
                          <div key={`${asset.id}-${region}`} className="flex items-center justify-between">
                            <span>{region}</span>
                            <span className="text-foreground">{latency ? `${latency} ms` : "Timeout"}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2">
                          <ShieldCheck className="h-4 w-4 text-emerald-500" />
                          SSL health
                        </span>
                        <span className="text-foreground">{asset.sslDays} days remaining</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-amber-500" />
              <h2 className="text-xl font-semibold">Defacement Gallery</h2>
              <Badge variant="secondary" className="uppercase">
                Integrity
              </Badge>
            </div>
            <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Before vs. After</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Visual diff slider highlights the delta from the golden image.
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="relative h-56 overflow-hidden rounded-xl border border-border bg-gradient-to-br from-slate-950 via-slate-800 to-slate-900">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.35),_transparent_55%)]" />
                    <div
                      className="absolute inset-y-0 left-0 bg-gradient-to-br from-emerald-600/40 via-emerald-400/20 to-transparent"
                      style={{ width: `${slider}%` }}
                    />
                    <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-white/80">
                      Drag to compare
                    </div>
                    <div className="absolute inset-y-0" style={{ left: `${slider}%` }}>
                      <div className="h-full w-0.5 bg-white/80 shadow-[0_0_12px_rgba(255,255,255,0.6)]" />
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={slider}
                    onChange={(event) => setSlider(Number(event.target.value))}
                    className="w-full accent-emerald-500"
                  />
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Golden image</span>
                    <span>Live capture</span>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">DOM Code Diff</CardTitle>
                  <p className="text-xs text-muted-foreground">Added lines in green, removed in red.</p>
                </CardHeader>
                <CardContent>
                  <div className="rounded-lg border border-border bg-slate-950/80 p-4 font-mono text-xs text-slate-100">
                    {diffLines.map((line, index) => (
                      <div
                        key={`diff-${index}`}
                        className={
                          line.type === "added"
                            ? "bg-emerald-500/10 text-emerald-200"
                            : "bg-rose-500/10 text-rose-200"
                        }
                      >
                        <span className="pr-2 text-slate-500">{line.type === "added" ? "+" : "-"}</span>
                        {line.text}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Alert Snapshot (Last 30 Days)</CardTitle>
                <p className="text-xs text-muted-foreground">Visual changes grouped by severity.</p>
              </CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-3">
                {defacementAlerts.map((alert) => (
                  <div key={alert.id} className="rounded-lg border border-border p-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-medium">{alert.asset}</p>
                        <p className="text-xs text-muted-foreground">{alert.summary}</p>
                      </div>
                      <Badge variant={alert.severity === "High" ? "destructive" : "secondary"}>{alert.severity}</Badge>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                      <span>{alert.date}</span>
                      <span>{alert.match}% match</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </section>

          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Radar className="h-5 w-5 text-sky-500" />
              <h2 className="text-xl font-semibold">Emerging Risk Feed</h2>
              <Badge variant="secondary" className="uppercase">
                Intelligence
              </Badge>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {emergingRisks.map((risk) => (
                <Card key={risk.id} className="relative overflow-hidden">
                  <div className={`absolute right-0 top-0 rounded-bl-lg px-3 py-1 text-xs ${getPriorityRibbon(risk.priority)}`}>
                    {risk.priority}
                  </div>
                  <CardHeader className="space-y-2">
                    <CardTitle className="text-lg">{risk.title}</CardTitle>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Globe2 className="h-3.5 w-3.5" />
                        {risk.source}
                      </span>
                      <span className="flex items-center gap-1">
                        <Siren className="h-3.5 w-3.5" />
                        EPSS {risk.epss}
                      </span>
                      <span className="flex items-center gap-1">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Exploit {risk.exploit ? "Yes" : "No"}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Impacted assets</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {risk.impacts.map((asset) => (
                          <Badge key={`${risk.id}-${asset}`} variant="outline">
                            {asset}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <Progress value={Math.round(risk.epss * 100)} className="h-2" />
                    <Button className="w-full">
                      Trigger Re-Scan
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        </main>
      </div>
    </div>
  )
}
