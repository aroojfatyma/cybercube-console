"use client"

import { useMemo, useState } from "react"
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Search,
  Shield,
  Sparkles,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"
import { cn } from "@/lib/utils"

type IncidentStatus = "Awaiting Feedback" | "In Progress" | "Resolved"
type IncidentPriority = "High" | "Medium" | "Low"
type IncidentType =
  | "Domain Phishing"
  | "Typosquatting"
  | "Rogue App"
  | "Social Impersonation"
  | "Dark Web Mention"
  | "BEC / Email Fraud"
  | "Fake Advertisement"
  | "Fake Job Listing"
  | "Data Exposure"
  | "Malware Distribution"
  | "SMS Phishing"

type BrandCase = {
  id: string
  org: string
  type: IncidentType
  status: IncidentStatus
  platform: string
  detected: string
  priority: IncidentPriority
}

const cases: BrandCase[] = [
  { id: "c1", org: "Al Rajhi Bank", type: "Domain Phishing", status: "Awaiting Feedback", platform: "alrajhi-secure.com", detected: "Mar 16", priority: "High" },
  { id: "c2", org: "SABB", type: "Typosquatting", status: "Awaiting Feedback", platform: "sabb-online.com", detected: "Mar 15", priority: "High" },
  { id: "c3", org: "Al Rajhi Bank", type: "Rogue App", status: "In Progress", platform: "Google Play", detected: "Mar 14", priority: "High" },
  { id: "c4", org: "Qatar National Bank", type: "Social Impersonation", status: "Awaiting Feedback", platform: "Twitter / X", detected: "Mar 16", priority: "Medium" },
  { id: "c5", org: "Emirates NBD", type: "Domain Phishing", status: "Awaiting Feedback", platform: "emiratesnbd-auth.io", detected: "Mar 13", priority: "High" },
  { id: "c6", org: "SABB", type: "BEC / Email Fraud", status: "In Progress", platform: "Email (BEC)", detected: "Mar 11", priority: "High" },
  { id: "c7", org: "Riyad Bank", type: "Fake Advertisement", status: "Awaiting Feedback", platform: "Google Ads", detected: "Mar 16", priority: "Medium" },
  { id: "c8", org: "SNB", type: "Fake Job Listing", status: "Awaiting Feedback", platform: "LinkedIn", detected: "Mar 10", priority: "Medium" },
  { id: "c9", org: "First Abu Dhabi Bank", type: "Data Exposure", status: "Resolved", platform: "Dark Web Forum", detected: "Mar 8", priority: "High" },
  { id: "c10", org: "GIB", type: "Social Impersonation", status: "Resolved", platform: "Instagram", detected: "Mar 6", priority: "Low" },
  { id: "c11", org: "Al Rajhi Bank", type: "Fake Advertisement", status: "Awaiting Feedback", platform: "Meta Ads", detected: "Mar 16", priority: "Medium" },
  { id: "c12", org: "ANB", type: "Domain Phishing", status: "In Progress", platform: "anb-secure.net", detected: "Mar 9", priority: "High" },
  { id: "c13", org: "BSF", type: "BEC / Email Fraud", status: "Awaiting Feedback", platform: "Email (Spoofing)", detected: "Mar 16", priority: "Medium" },
  { id: "c14", org: "Qatar National Bank", type: "SMS Phishing", status: "In Progress", platform: "SMS Gateway", detected: "Mar 13", priority: "High" },
  { id: "c15", org: "Emirates NBD", type: "Typosquatting", status: "Resolved", platform: "emiratesnbd-app.com", detected: "Mar 5", priority: "Medium" },
  { id: "c16", org: "FAB", type: "Dark Web Mention", status: "In Progress", platform: "BreachForums", detected: "Mar 14", priority: "High" },
  { id: "c17", org: "Riyad Bank", type: "Rogue App", status: "Awaiting Feedback", platform: "Google Play", detected: "Mar 17", priority: "High" },
  { id: "c18", org: "SABB", type: "SMS Phishing", status: "Resolved", platform: "SMS Aggregator", detected: "Mar 2", priority: "Medium" },
]

const typeColors: Record<IncidentType, string> = {
  "Domain Phishing": "#f43f5e",
  Typosquatting: "#f97316",
  "Rogue App": "#ec4899",
  "Social Impersonation": "#8b5cf6",
  "Dark Web Mention": "#6366f1",
  "BEC / Email Fraud": "#ef4444",
  "Fake Advertisement": "#3b82f6",
  "Fake Job Listing": "#10b981",
  "Data Exposure": "#eab308",
  "Malware Distribution": "#dc2626",
  "SMS Phishing": "#fb923c",
}

const techniqueMap: Record<IncidentType, string> = {
  "Domain Phishing": "Credential Harvesting",
  Typosquatting: "Brand Confusion / Redirect",
  "Rogue App": "Malware / Cred Theft",
  "Social Impersonation": "Social Engineering",
  "Dark Web Mention": "Data Monetization",
  "BEC / Email Fraud": "Executive Impersonation",
  "Fake Advertisement": "Investment / Loan Scam",
  "Fake Job Listing": "Personal Info Harvesting",
  "Data Exposure": "Unauthorized Data Access",
  "Malware Distribution": "Trojan / Spyware Drop",
  "SMS Phishing": "OTP Harvesting",
}

function statusClass(status: IncidentStatus) {
  if (status === "Awaiting Feedback") return "border-rose-500/30 bg-rose-500/10 text-rose-500"
  if (status === "In Progress") return "border-orange-500/30 bg-orange-500/10 text-orange-500"
  return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
}

function priorityClass(priority: IncidentPriority) {
  if (priority === "High") return "text-rose-500"
  if (priority === "Medium") return "text-orange-500"
  return "text-muted-foreground"
}

function getIncidentDescription(type: IncidentType, platform: string) {
  const descriptions: Record<IncidentType, string> = {
    "Domain Phishing": `A phishing domain (${platform}) was detected mimicking the organization's web presence and attempting to harvest customer credentials.`,
    Typosquatting: `A typosquatted domain (${platform}) was registered to imitate the brand and redirect users into fraudulent journeys.`,
    "Rogue App": `A rogue mobile application on ${platform} is impersonating the official brand and may be used for credential theft or malware delivery.`,
    "Social Impersonation": `A fake social profile on ${platform} is impersonating the organization and pushing fraudulent offers or support messages.`,
    "Dark Web Mention": `The organization was referenced on ${platform} in a threat, sale, or exposure context that may warrant client notification and monitoring.`,
    "BEC / Email Fraud": `A business email compromise signal was detected through ${platform}, suggesting impersonation or spoofing of internal communications.`,
    "Fake Advertisement": `Fraudulent advertisements on ${platform} are using the brand to lure users into scams or fake acquisition funnels.`,
    "Fake Job Listing": `A fake job listing on ${platform} is using the organization's identity to harvest applicant data.`,
    "Data Exposure": `Potentially sensitive organizational information was found exposed on ${platform} and may indicate leakage or unauthorized sharing.`,
    "Malware Distribution": `Malicious content tied to ${platform} is using the brand as cover to distribute malware or trojanized software.`,
    "SMS Phishing": `A smishing campaign through ${platform} is using brand cues to collect OTPs, credentials, or other sensitive details.`,
  }

  return descriptions[type]
}

function parseDateOffset(detected: string) {
  const months: Record<string, number> = {
    Jan: 1,
    Feb: 2,
    Mar: 3,
    Apr: 4,
    May: 5,
    Jun: 6,
    Jul: 7,
    Aug: 8,
    Sep: 9,
    Oct: 10,
    Nov: 11,
    Dec: 12,
  }
  const [monthLabel, dayLabel] = detected.split(" ")
  const month = months[monthLabel] ?? 3
  const day = Number.parseInt(dayLabel, 10)
  return (3 - month) * 30 + (18 - day)
}

export default function CubeVisionBrandPage() {
  const { selectedOrganizations } = useCubeVisionUI()
  const [statusFilter, setStatusFilter] = useState<IncidentStatus | "All">("All")
  const [typeFilter, setTypeFilter] = useState<IncidentType | "All">("All")
  const [dateFilter, setDateFilter] = useState("All Time")
  const [search, setSearch] = useState("")
  const [selectedCase, setSelectedCase] = useState<BrandCase | null>(null)

  const selectedOrgLabel = useMemo(() => {
    if (selectedOrganizations.length === 0) return "All organizations"
    if (selectedOrganizations.length === 1) return "1 organization selected"
    return `${selectedOrganizations.length} organizations selected`
  }, [selectedOrganizations])

  const totals = useMemo(() => {
    const totalCases = cases.length
    const awaiting = cases.filter((item) => item.status === "Awaiting Feedback").length
    const inProgress = cases.filter((item) => item.status === "In Progress").length
    const resolved = cases.filter((item) => item.status === "Resolved").length
    const highPriority = cases.filter((item) => item.priority === "High").length
    const takedownRate = Math.round((resolved / totalCases) * 100)
    return { totalCases, awaiting, inProgress, resolved, highPriority, takedownRate }
  }, [])

  const typeBreakdown = useMemo(() => {
    return Object.entries(
      cases.reduce<Record<string, number>>((accumulator, item) => {
        accumulator[item.type] = (accumulator[item.type] ?? 0) + 1
        return accumulator
      }, {}),
    )
      .map(([name, value]) => ({
        name: name as IncidentType,
        value,
        color: typeColors[name as IncidentType],
      }))
      .sort((a, b) => b.value - a.value)
  }, [])

  const orgCounts = useMemo(() => {
    return Object.entries(
      cases.reduce<Record<string, number>>((accumulator, item) => {
        accumulator[item.org] = (accumulator[item.org] ?? 0) + 1
        return accumulator
      }, {}),
    )
      .map(([name, value]) => ({ name, shortName: name.split(" ").slice(0, 2).join(" "), value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6)
  }, [])

  const techniqueBreakdown = useMemo(() => {
    return Object.entries(
      cases.reduce<Record<string, number>>((accumulator, item) => {
        const technique = techniqueMap[item.type]
        accumulator[technique] = (accumulator[technique] ?? 0) + 1
        return accumulator
      }, {}),
    )
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
  }, [])

  const channelBreakdown = useMemo(() => {
    return Object.entries(
      cases.reduce<Record<string, number>>((accumulator, item) => {
        const channel =
          item.platform.includes(".com") || item.platform.includes(".io") || item.platform.includes(".net")
            ? "Phishing Domain"
            : item.platform
        accumulator[channel] = (accumulator[channel] ?? 0) + 1
        return accumulator
      }, {}),
    )
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
  }, [])

  const orgExposure = useMemo(() => {
    return orgCounts.map((org) => {
      const orgCases = cases.filter((item) => item.org === org.name)
      return {
        name: org.name,
        phishing: orgCases.filter((item) => item.type === "Domain Phishing" || item.type === "Typosquatting").length,
        apps: orgCases.filter((item) => item.type === "Rogue App").length,
        social: orgCases.filter((item) => item.type === "Social Impersonation").length,
        darkWeb: orgCases.filter((item) => item.type === "Dark Web Mention").length,
        bec: orgCases.filter((item) => item.type === "BEC / Email Fraud").length,
        total: orgCases.length,
      }
    })
  }, [orgCounts])

  const filteredCases = useMemo(() => {
    return cases.filter((item) => {
      if (statusFilter !== "All" && item.status !== statusFilter) return false
      if (typeFilter !== "All" && item.type !== typeFilter) return false

      if (dateFilter !== "All Time") {
        const maxAge = dateFilter === "Last 7 Days" ? 7 : dateFilter === "Last 14 Days" ? 14 : 30
        if (parseDateOffset(item.detected) > maxAge) return false
      }

      if (search.trim()) {
        const query = search.toLowerCase()
        return (
          item.org.toLowerCase().includes(query) ||
          item.type.toLowerCase().includes(query) ||
          item.platform.toLowerCase().includes(query)
        )
      }

      return true
    })
  }, [dateFilter, search, statusFilter, typeFilter])

  const recentCases = useMemo(() => {
    return [...cases]
      .sort((a, b) => parseDateOffset(a.detected) - parseDateOffset(b.detected))
      .slice(0, 8)
  }, [])

  const mostAbusedType = typeBreakdown[0]
  const topChannel = channelBreakdown[0]
  const topTechnique = techniqueBreakdown[0]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <Shield className="h-3.5 w-3.5" />
              Brand Protection
            </Badge>
            <Badge variant="outline">{selectedOrgLabel}</Badge>
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">Brand Protection</h1>
            <p className="text-sm text-muted-foreground">
              Monitor phishing, impersonation, rogue apps, fake ads, BEC, and abuse signals across the active portfolio.
            </p>
          </div>
        </div>
        <Card className="max-w-md border-primary/20 bg-primary/5">
          <CardContent className="flex items-start gap-3 p-4">
            <div className="mt-0.5 rounded-lg bg-primary/15 p-2 text-primary">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">CubeAI Brand Summary</p>
              <p className="text-xs leading-5 text-muted-foreground">
                Brand abuse is currently concentrated in phishing domains, impersonation-led social engineering, and
                customer-facing scam channels that warrant continued takedown and escalation workflows.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="incidents">Incidents</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Incidents</p>
                <p className="mt-2 text-3xl font-bold text-foreground">{totals.totalCases}</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Awaiting Feedback</p>
                <p className="mt-2 text-3xl font-bold text-rose-500">{totals.awaiting}</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">In Progress</p>
                <p className="mt-2 text-3xl font-bold text-orange-500">{totals.inProgress}</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Resolved</p>
                <p className="mt-2 text-3xl font-bold text-emerald-500">{totals.resolved}</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-4">
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Most Abused Type</p>
                <p className="mt-2 text-lg font-semibold text-foreground">{mostAbusedType?.name ?? "—"}</p>
                <p className="mt-1 text-sm text-muted-foreground">{mostAbusedType?.value ?? 0} active cases</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Top Channel</p>
                <p className="mt-2 text-lg font-semibold text-foreground">{topChannel?.[0] ?? "—"}</p>
                <p className="mt-1 text-sm text-muted-foreground">{topChannel?.[1] ?? 0} incidents</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Top Technique</p>
                <p className="mt-2 text-lg font-semibold text-foreground">{topTechnique?.[0] ?? "—"}</p>
                <p className="mt-1 text-sm text-muted-foreground">{topTechnique?.[1] ?? 0} mapped cases</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Takedown Rate</p>
                <p className="mt-2 text-3xl font-bold text-emerald-500">{totals.takedownRate}%</p>
                <p className="mt-1 text-sm text-muted-foreground">{totals.resolved} of {totals.totalCases} resolved</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Incident Type Breakdown</CardTitle>
                <CardDescription>Distribution across brand threat categories</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4 lg:flex-row lg:items-center">
                <div className="h-[220px] w-full max-w-[220px] shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={typeBreakdown} dataKey="value" innerRadius={52} outerRadius={84} paddingAngle={3}>
                        {typeBreakdown.map((item) => (
                          <Cell key={item.name} fill={item.color} />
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
                  {typeBreakdown.map((item) => (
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
                <CardTitle className="text-base">Most Targeted Organizations</CardTitle>
                <CardDescription>Organizations with the highest incident concentration</CardDescription>
              </CardHeader>
              <CardContent className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={orgCounts} layout="vertical" margin={{ left: 10, right: 20, top: 10 }}>
                    <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis
                      dataKey="shortName"
                      type="category"
                      width={110}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: 10,
                      }}
                    />
                    <Bar dataKey="value" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Attack Techniques Used</CardTitle>
                <CardDescription>Mapped tactics behind brand abuse cases</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {techniqueBreakdown.map(([technique, count], index) => {
                  const percentage = techniqueBreakdown[0]?.[1]
                    ? Math.round((count / techniqueBreakdown[0][1]) * 100)
                    : 0
                  const colors = ["bg-rose-500", "bg-orange-500", "bg-violet-500", "bg-sky-500", "bg-emerald-500"]
                  return (
                    <div key={technique} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm text-foreground">{technique}</span>
                        <span className="text-sm font-semibold text-foreground">{count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div className={cn("h-full rounded-full", colors[index % colors.length])} style={{ width: `${percentage}%` }} />
                      </div>
                    </div>
                  )
                })}
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Channel Distribution</CardTitle>
                <CardDescription>Where brand abuse is showing up most often</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {channelBreakdown.map(([channel, count]) => (
                  <div key={channel} className="rounded-full border bg-muted/30 px-3 py-1.5 text-sm">
                    <span className="text-foreground">{channel}</span>
                    <span className="ml-2 font-semibold text-primary">{count}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Organization Exposure</CardTitle>
                <CardDescription>Cross-organization view of brand abuse categories</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Organization</TableHead>
                      <TableHead>Phishing</TableHead>
                      <TableHead>Apps</TableHead>
                      <TableHead>Social</TableHead>
                      <TableHead>Dark Web</TableHead>
                      <TableHead>BEC</TableHead>
                      <TableHead>Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orgExposure.map((item) => (
                      <TableRow key={item.name}>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell className={item.phishing > 0 ? "font-semibold text-rose-500" : "text-muted-foreground"}>{item.phishing || "—"}</TableCell>
                        <TableCell className={item.apps > 0 ? "font-semibold text-orange-500" : "text-muted-foreground"}>{item.apps || "—"}</TableCell>
                        <TableCell className={item.social > 0 ? "font-semibold text-violet-500" : "text-muted-foreground"}>{item.social || "—"}</TableCell>
                        <TableCell className={item.darkWeb > 0 ? "font-semibold text-sky-500" : "text-muted-foreground"}>{item.darkWeb || "—"}</TableCell>
                        <TableCell className={item.bec > 0 ? "font-semibold text-rose-500" : "text-muted-foreground"}>{item.bec || "—"}</TableCell>
                        <TableCell className="font-semibold text-foreground">{item.total}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Recent Incidents</CardTitle>
                <CardDescription>Newest brand protection signals</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {recentCases.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedCase(item)}
                    className="w-full rounded-xl border bg-muted/20 p-3 text-left transition-colors hover:bg-muted/40"
                  >
                    <div className="mb-2 flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{item.org}</span>
                      <Badge variant="outline" className={statusClass(item.status)}>
                        {item.status}
                      </Badge>
                      <span className="ml-auto text-xs text-muted-foreground">{item.detected}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">{item.type}</p>
                    <p className="mt-1 font-mono text-xs text-foreground">{item.platform}</p>
                  </button>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="incidents" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Incidents</p>
                <p className="mt-2 text-3xl font-bold text-foreground">{totals.totalCases}</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Awaiting Feedback</p>
                <p className="mt-2 text-3xl font-bold text-rose-500">{totals.awaiting}</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">In Progress</p>
                <p className="mt-2 text-3xl font-bold text-orange-500">{totals.inProgress}</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">High Priority</p>
                <p className="mt-2 text-3xl font-bold text-rose-500">{totals.highPriority}</p>
              </CardContent>
            </Card>
          </div>

          <Card className="border-border/70">
            <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
              <div className="relative min-w-[260px] flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" placeholder="Search incidents..." />
              </div>
              <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as IncidentStatus | "All")}>
                <SelectTrigger className="w-full lg:w-[220px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Statuses</SelectItem>
                  <SelectItem value="Awaiting Feedback">Awaiting Feedback</SelectItem>
                  <SelectItem value="In Progress">In Progress</SelectItem>
                  <SelectItem value="Resolved">Resolved</SelectItem>
                </SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={(value) => setTypeFilter(value as IncidentType | "All")}>
                <SelectTrigger className="w-full lg:w-[240px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Types</SelectItem>
                  {Object.keys(typeColors).map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={dateFilter} onValueChange={setDateFilter}>
                <SelectTrigger className="w-full lg:w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All Time">All Time</SelectItem>
                  <SelectItem value="Last 7 Days">Last 7 Days</SelectItem>
                  <SelectItem value="Last 14 Days">Last 14 Days</SelectItem>
                  <SelectItem value="Last 30 Days">Last 30 Days</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Incident Queue</CardTitle>
              <CardDescription>{filteredCases.length} incidents currently match the active filters</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Organization</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Platform / Indicator</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Detected</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCases.map((item) => (
                    <TableRow
                      key={item.id}
                      className="cursor-pointer"
                      onClick={() => setSelectedCase(item)}
                    >
                      <TableCell className="font-medium">{item.org}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full" style={{ background: typeColors[item.type] }} />
                          <span className="text-sm text-foreground">{item.type}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{item.platform}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusClass(item.status)}>
                          {item.status}
                        </Badge>
                      </TableCell>
                      <TableCell className={cn("font-semibold", priorityClass(item.priority))}>{item.priority}</TableCell>
                      <TableCell className="text-muted-foreground">{item.detected}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Sheet open={!!selectedCase} onOpenChange={(open) => !open && setSelectedCase(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {selectedCase && (
            <>
              <SheetHeader>
                <SheetTitle>{selectedCase.type}</SheetTitle>
                <SheetDescription>{selectedCase.org}</SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className={statusClass(selectedCase.status)}>
                    {selectedCase.status}
                  </Badge>
                  <Badge variant="outline" className={priorityClass(selectedCase.priority)}>
                    {selectedCase.priority} Priority
                  </Badge>
                </div>

                <div className="rounded-xl border bg-muted/20 p-4">
                  <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Description</p>
                  <p className="text-sm leading-6 text-foreground">
                    {getIncidentDescription(selectedCase.type, selectedCase.platform)}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4 border-b pb-3">
                    <span className="text-sm text-muted-foreground">Organization</span>
                    <span className="text-sm font-medium text-foreground">{selectedCase.org}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-b pb-3">
                    <span className="text-sm text-muted-foreground">Platform / Indicator</span>
                    <span className="font-mono text-xs text-foreground">{selectedCase.platform}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-b pb-3">
                    <span className="text-sm text-muted-foreground">Detected</span>
                    <span className="text-sm font-medium text-foreground">{selectedCase.detected}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-b pb-3">
                    <span className="text-sm text-muted-foreground">Recommended Action</span>
                    <span className="text-sm font-medium text-foreground">
                      {selectedCase.status === "Resolved" ? "Monitor" : "Escalate / Takedown"}
                    </span>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border bg-muted/20 p-4">
                    <BellRing className="mb-2 h-4 w-4 text-primary" />
                    <p className="text-sm font-medium text-foreground">Notify</p>
                    <p className="mt-1 text-xs text-muted-foreground">Stakeholder or client notification workflow placeholder.</p>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-4">
                    <AlertTriangle className="mb-2 h-4 w-4 text-orange-500" />
                    <p className="text-sm font-medium text-foreground">Escalate</p>
                    <p className="mt-1 text-xs text-muted-foreground">Case escalation path for high-risk brand abuse.</p>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-4">
                    <CheckCircle2 className="mb-2 h-4 w-4 text-emerald-500" />
                    <p className="text-sm font-medium text-foreground">Track Resolution</p>
                    <p className="mt-1 text-xs text-muted-foreground">Follow takedown, investigation, and closure progress.</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
