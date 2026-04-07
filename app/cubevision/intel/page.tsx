"use client"

import { useMemo, useState } from "react"
import {
  Activity,
  Eye,
  ExternalLink,
  KeyRound,
  Radio,
  Search,
  Sparkles,
  Zap,
} from "lucide-react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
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

type ThreatRow = {
  org: string
  orgRisk: number
  type: "IOC" | "Actor" | "Credentials" | "Dark Web"
  indicator: string
  detail: string
  risk: "Critical" | "High" | "Medium" | "Low"
  date: string
  attackType: "Ransomware" | "APT" | "BEC" | "Phishing" | "DDoS" | "Data Breach" | "Malware"
}

const leakTrend = [
  { day: "Mar 10", leaks: 820 },
  { day: "Mar 11", leaks: 940 },
  { day: "Mar 12", leaks: 1100 },
  { day: "Mar 13", leaks: 890 },
  { day: "Mar 14", leaks: 1240 },
  { day: "Mar 15", leaks: 1050 },
  { day: "Mar 16", leaks: 1480 },
]

const ransomwareGroups = [
  { name: "LockBit 3.0", active: true, sector: "Banking / Finance", lastClaim: "Mar 15, 2026" },
  { name: "ALPHV/BlackCat", active: true, sector: "Healthcare / Gov", lastClaim: "Mar 12, 2026" },
  { name: "Play", active: false, sector: "Manufacturing", lastClaim: "Feb 28, 2026" },
  { name: "Cl0p", active: true, sector: "Telecom / Energy", lastClaim: "Mar 16, 2026" },
]

const newsItems = [
  {
    headline: "LockBit 3.0 claims attack on GCC financial institution with alleged data theft.",
    source: "DarkOwl",
    time: "2h ago",
    tone: "text-rose-500",
  },
  {
    headline: "Credential stealer activity is increasing against MENA banking employees via LinkedIn lures.",
    source: "Hudson Rock",
    time: "4h ago",
    tone: "text-rose-500",
  },
  {
    headline: "ALPHV/BlackCat resurfaced with updated tooling affecting healthcare and government targets.",
    source: "Recorded Future",
    time: "6h ago",
    tone: "text-orange-500",
  },
  {
    headline: "Dark web marketplace listing advertises 2.1M regional banking records with unconfirmed origin.",
    source: "ThreatFox",
    time: "9h ago",
    tone: "text-amber-500",
  },
  {
    headline: "New APT29 campaign uses OneDrive lures to target financial executives in MENA.",
    source: "CISA",
    time: "12h ago",
    tone: "text-sky-500",
  },
]

const countryFeed = [
  { flag: "RU", name: "Russia", count: 4820, pct: 95 },
  { flag: "CN", name: "China", count: 3210, pct: 63 },
  { flag: "KP", name: "North Korea", count: 1840, pct: 36 },
  { flag: "IR", name: "Iran", count: 1260, pct: 25 },
  { flag: "BR", name: "Brazil", count: 720, pct: 14 },
]

const industryFeed = [
  { name: "Banking", count: 2840, color: "bg-rose-500", pct: 100, text: "text-rose-500" },
  { name: "Telecom", count: 1920, color: "bg-orange-500", pct: 68, text: "text-orange-500" },
  { name: "Government", count: 1640, color: "bg-amber-500", pct: 58, text: "text-amber-500" },
  { name: "Energy", count: 980, color: "bg-sky-500", pct: 35, text: "text-sky-500" },
  { name: "Healthcare", count: 720, color: "bg-emerald-500", pct: 25, text: "text-emerald-500" },
]

const orgIntel = [
  { name: "Al Rajhi Bank", country: "Saudi Arabia", credentialLeaks: 1240, ransomwareSignals: 2, darkWeb: 4, actors: ["APT34", "LockBit"], adversaryClaims: 2, riskScore: 82 },
  { name: "First Abu Dhabi Bank", country: "UAE", credentialLeaks: 342, ransomwareSignals: 1, darkWeb: 2, actors: ["APT29"], adversaryClaims: 1, riskScore: 68 },
  { name: "SABB", country: "Saudi Arabia", credentialLeaks: 1240, ransomwareSignals: 0, darkWeb: 3, actors: ["Lazarus", "Cl0p"], adversaryClaims: 0, riskScore: 74 },
  { name: "Emirates NBD", country: "UAE", credentialLeaks: 188, ransomwareSignals: 1, darkWeb: 2, actors: ["LockBit"], adversaryClaims: 1, riskScore: 61 },
  { name: "Qatar National Bank", country: "Qatar", credentialLeaks: 96, ransomwareSignals: 0, darkWeb: 1, actors: ["APT29"], adversaryClaims: 0, riskScore: 49 },
  { name: "Saudi National Bank", country: "Saudi Arabia", credentialLeaks: 342, ransomwareSignals: 1, darkWeb: 2, actors: ["Lazarus"], adversaryClaims: 1, riskScore: 58 },
]

const allThreats: ThreatRow[] = [
  {
    org: "Al Rajhi Bank",
    orgRisk: 82,
    type: "Credentials",
    indicator: "Redline stealer dump",
    detail: "1,240 employee credentials exposed with multiple corporate and VPN accounts included.",
    risk: "Critical",
    date: "Mar 16",
    attackType: "Data Breach",
  },
  {
    org: "First Abu Dhabi Bank",
    orgRisk: 68,
    type: "Actor",
    indicator: "APT29",
    detail: "Executive targeting pattern aligns with known spear-phishing and cloud lure activity.",
    risk: "High",
    date: "Mar 16",
    attackType: "APT",
  },
  {
    org: "SABB",
    orgRisk: 74,
    type: "Dark Web",
    indicator: "BreachForums",
    detail: "Dark web mention references internal bank access and credential monetization claims.",
    risk: "High",
    date: "Mar 15",
    attackType: "Data Breach",
  },
  {
    org: "Emirates NBD",
    orgRisk: 61,
    type: "IOC",
    indicator: "a9f2c1b8e7d6a5f4e3d2...",
    detail: "Hash overlap with LockBit affiliate tooling used in recent ransomware intrusions.",
    risk: "High",
    date: "Mar 15",
    attackType: "Ransomware",
  },
  {
    org: "Qatar National Bank",
    orgRisk: 49,
    type: "IOC",
    indicator: "185.220.101.47",
    detail: "IP indicator associated with known phishing and C2 infrastructure.",
    risk: "Medium",
    date: "Mar 14",
    attackType: "Phishing",
  },
  {
    org: "Saudi National Bank",
    orgRisk: 58,
    type: "Credentials",
    indicator: "Vidar marketplace dump",
    detail: "342 exposed employee records include mail and VPN access paths.",
    risk: "High",
    date: "Mar 16",
    attackType: "Data Breach",
  },
  {
    org: "Al Rajhi Bank",
    orgRisk: 82,
    type: "Actor",
    indicator: "APT34",
    detail: "Regional activity suggests credential harvesting and follow-on access attempts.",
    risk: "Critical",
    date: "Mar 16",
    attackType: "APT",
  },
  {
    org: "SABB",
    orgRisk: 74,
    type: "IOC",
    indicator: "login-sabb-support[.]com",
    detail: "Domain indicator overlaps with recent BEC and credential harvesting operations.",
    risk: "High",
    date: "Mar 13",
    attackType: "BEC",
  },
  {
    org: "First Abu Dhabi Bank",
    orgRisk: 68,
    type: "Dark Web",
    indicator: "Telegram leak channel",
    detail: "Credential sale post mentions finance-sector email accounts and session data.",
    risk: "High",
    date: "Mar 14",
    attackType: "Data Breach",
  },
  {
    org: "Emirates NBD",
    orgRisk: 61,
    type: "Actor",
    indicator: "LockBit",
    detail: "Ransomware group infrastructure and behavior overlap observed in adjacent sector targeting.",
    risk: "High",
    date: "Mar 15",
    attackType: "Ransomware",
  },
  {
    org: "Qatar National Bank",
    orgRisk: 49,
    type: "Dark Web",
    indicator: "Paste site mention",
    detail: "Unverified mention includes references to customer records and service credentials.",
    risk: "Medium",
    date: "Mar 12",
    attackType: "Data Breach",
  },
  {
    org: "Saudi National Bank",
    orgRisk: 58,
    type: "IOC",
    indicator: "c2-update-portal[.]xyz",
    detail: "Domain tied to malware staging and possible delivery infrastructure.",
    risk: "High",
    date: "Mar 16",
    attackType: "Malware",
  },
]

function scoreTone(score: number) {
  if (score >= 70) return "text-rose-500"
  if (score >= 50) return "text-orange-500"
  if (score >= 30) return "text-sky-500"
  return "text-emerald-500"
}

function severityTone(risk: ThreatRow["risk"]) {
  if (risk === "Critical") return "border-rose-500/30 bg-rose-500/10 text-rose-500"
  if (risk === "High") return "border-orange-500/30 bg-orange-500/10 text-orange-500"
  if (risk === "Medium") return "border-sky-500/30 bg-sky-500/10 text-sky-500"
  return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
}

function typeTone(type: ThreatRow["type"]) {
  if (type === "IOC") return "border-amber-500/30 bg-amber-500/10 text-amber-500"
  if (type === "Actor") return "border-orange-500/30 bg-orange-500/10 text-orange-500"
  if (type === "Credentials") return "border-rose-500/30 bg-rose-500/10 text-rose-500"
  return "border-violet-500/30 bg-violet-500/10 text-violet-500"
}

function getThreatContext(threat: ThreatRow) {
  if (threat.type === "Actor") {
    return `${threat.indicator} is being tracked as an active adversary relevant to this monitored set. The current signal suggests aligned targeting behavior, sector relevance, and a higher likelihood of follow-on social engineering or intrusion attempts.`
  }
  if (threat.type === "Credentials") {
    return `The exposed credential set tied to ${threat.indicator} likely originated from a stealer or secondary distribution channel. Immediate password resets, MFA review, and access-path validation should be prioritized for affected populations.`
  }
  if (threat.type === "Dark Web") {
    return `This dark web signal references the organization in a context that may indicate access brokerage, data exposure, or threat actor interest. The mention should be investigated for authenticity, scope, and potential linkage to other alerts.`
  }
  return `This indicator has been associated with malicious activity relevant to the monitored portfolio. It should be reviewed for perimeter blocking, historical matches, and any overlap with current incidents or compromised assets.`
}

export default function CubeVisionThreatIntelPage() {
  const { selectedOrganizations } = useCubeVisionUI()
  const [typeFilter, setTypeFilter] = useState<string>("All")
  const [attackTypeFilter, setAttackTypeFilter] = useState<string>("All")
  const [severityFilter, setSeverityFilter] = useState<string>("All")
  const [orgFilter, setOrgFilter] = useState<string>("All")
  const [search, setSearch] = useState("")
  const [selectedThreat, setSelectedThreat] = useState<ThreatRow | null>(null)

  const selectedOrgLabel = useMemo(() => {
    if (selectedOrganizations.length === 0) return "All organizations"
    if (selectedOrganizations.length === 1) return "1 organization selected"
    return `${selectedOrganizations.length} organizations selected`
  }, [selectedOrganizations])

  const totals = useMemo(() => {
    const credentialLeaks = orgIntel.reduce((sum, row) => sum + row.credentialLeaks, 0)
    const threatActors = new Set(orgIntel.flatMap((row) => row.actors)).size
    const darkWebMentions = orgIntel.reduce((sum, row) => sum + row.darkWeb, 0)
    const ransomwareTargets = orgIntel.filter((row) => row.ransomwareSignals > 0).length
    const adversaryClaims = orgIntel.reduce((sum, row) => sum + row.adversaryClaims, 0)
    return { credentialLeaks, threatActors, darkWebMentions, ransomwareTargets, adversaryClaims }
  }, [])

  const attackTypeCards = useMemo(() => {
    const counts = [
      { label: "Ransomware", color: "text-rose-500" },
      { label: "APT", color: "text-orange-500" },
      { label: "BEC", color: "text-amber-500" },
      { label: "Phishing", color: "text-sky-500" },
      { label: "DDoS", color: "text-violet-500" },
      { label: "Data Breach", color: "text-rose-500" },
      { label: "Malware", color: "text-orange-500" },
    ] as const

    return counts.map((item) => ({
      label: item.label,
      color: item.color,
      count:
        item.label === "DDoS"
          ? 2
          : allThreats.filter((threat) => threat.attackType === item.label).length,
    }))
  }, [])

  const filteredThreats = useMemo(() => {
    return allThreats.filter((threat) => {
      if (typeFilter !== "All" && threat.type !== typeFilter) return false
      if (attackTypeFilter !== "All" && threat.attackType !== attackTypeFilter) return false
      if (severityFilter !== "All" && threat.risk !== severityFilter) return false
      if (orgFilter !== "All" && threat.org !== orgFilter) return false

      if (search.trim()) {
        const query = search.toLowerCase()
        return (
          threat.org.toLowerCase().includes(query) ||
          threat.indicator.toLowerCase().includes(query) ||
          threat.detail.toLowerCase().includes(query)
        )
      }

      return true
    })
  }, [attackTypeFilter, orgFilter, search, severityFilter, typeFilter])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <Zap className="h-3.5 w-3.5" />
              Threat Intelligence
            </Badge>
            <Badge variant="outline">{selectedOrgLabel}</Badge>
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">Threat Intelligence</h1>
            <p className="text-sm text-muted-foreground">
              Live intelligence signals across credential leaks, tracked actors, ransomware activity, dark web chatter,
              and malicious indicators.
            </p>
          </div>
        </div>
        <Card className="max-w-md border-primary/20 bg-primary/5">
          <CardContent className="flex items-start gap-3 p-4">
            <div className="mt-0.5 rounded-lg bg-primary/15 p-2 text-primary">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">CubeAI Intel Summary</p>
              <p className="text-xs leading-5 text-muted-foreground">
                The current threat picture is driven by credential exposure, financially motivated ransomware pressure,
                and adversary activity relevant to regulated organizations in the active portfolio.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <Card className="border-border/70">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 text-muted-foreground">
              <KeyRound className="h-4 w-4" />
              <p className="text-xs uppercase tracking-wide">Credential Leaks</p>
            </div>
            <p className="mt-2 text-3xl font-bold text-rose-500">{totals.credentialLeaks.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Zap className="h-4 w-4" />
              <p className="text-xs uppercase tracking-wide">Threat Actors</p>
            </div>
            <p className="mt-2 text-3xl font-bold text-orange-500">{totals.threatActors}</p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Eye className="h-4 w-4" />
              <p className="text-xs uppercase tracking-wide">Dark Web Mentions</p>
            </div>
            <p className="mt-2 text-3xl font-bold text-violet-500">{totals.darkWebMentions}</p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Radio className="h-4 w-4" />
              <p className="text-xs uppercase tracking-wide">Ransomware Targets</p>
            </div>
            <p className="mt-2 text-3xl font-bold text-rose-500">{totals.ransomwareTargets}</p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Activity className="h-4 w-4" />
              <p className="text-xs uppercase tracking-wide">Adversary Claims</p>
            </div>
            <p className="mt-2 text-3xl font-bold text-orange-500">{totals.adversaryClaims}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="threats">Threats</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
            <div className="space-y-4">
              <Card className="border-border/70">
                <CardHeader>
                  <CardTitle className="text-base">Credential Leak Trend</CardTitle>
                  <CardDescription>Seven-day signal volume across monitored leak sources</CardDescription>
                </CardHeader>
                <CardContent className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={leakTrend} margin={{ left: -10, right: 10, top: 10 }}>
                      <defs>
                        <linearGradient id="intelLeakGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
                      <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                      <Tooltip
                        contentStyle={{
                          background: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: 10,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="leaks"
                        stroke="#f43f5e"
                        strokeWidth={2}
                        fill="url(#intelLeakGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="border-border/70">
                <CardHeader>
                  <CardTitle className="text-base">Top Active Ransomware Groups</CardTitle>
                  <CardDescription>Recent sector-relevant group activity and claim recency</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Group</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Targeted Sector</TableHead>
                        <TableHead>Last Claim</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {ransomwareGroups.map((group) => (
                        <TableRow key={group.name}>
                          <TableCell className="font-semibold text-rose-500">{group.name}</TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                group.active
                                  ? "border-rose-500/30 bg-rose-500/10 text-rose-500"
                                  : "border-orange-500/30 bg-orange-500/10 text-orange-500"
                              }
                            >
                              {group.active ? "Active" : "Dormant"}
                            </Badge>
                          </TableCell>
                          <TableCell>{group.sector}</TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">{group.lastClaim}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card className="border-border/70">
                <CardHeader>
                  <CardTitle className="text-base">Recent Threat Intel News</CardTitle>
                  <CardDescription>High-signal stories relevant to the monitored sectors</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {newsItems.map((item) => (
                    <div key={`${item.source}-${item.time}`} className="rounded-xl border bg-muted/20 p-3">
                      <div className="mb-2 flex items-center gap-2">
                        <span className={cn("text-sm font-medium", item.tone)}>{item.source}</span>
                        <span className="ml-auto text-xs text-muted-foreground">{item.time}</span>
                      </div>
                      <p className="text-sm text-foreground">{item.headline}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            <div className="space-y-4">
              <Card className="border-border/70">
                <CardHeader>
                  <CardTitle className="text-base">Threat Origin by Country</CardTitle>
                  <CardDescription>Approximate concentration of visible source attribution</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {countryFeed.map((country) => (
                    <div key={country.name}>
                      <div className="mb-1.5 flex items-center gap-3">
                        <span className="w-7 text-xs font-semibold text-muted-foreground">{country.flag}</span>
                        <span className="flex-1 text-sm text-foreground">{country.name}</span>
                        <span className="text-sm font-semibold text-foreground">{country.count.toLocaleString()}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-rose-500" style={{ width: `${country.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="border-border/70">
                <CardHeader>
                  <CardTitle className="text-base">Top Targeted Industries</CardTitle>
                  <CardDescription>Industry concentration across aggregated feeds</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {industryFeed.map((industry) => (
                    <div key={industry.name}>
                      <div className="mb-1.5 flex items-center gap-3">
                        <span className="flex-1 text-sm text-foreground">{industry.name}</span>
                        <span className={cn("text-sm font-semibold", industry.text)}>{industry.count.toLocaleString()}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div className={cn("h-full rounded-full", industry.color)} style={{ width: `${industry.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Organizations</CardTitle>
              <CardDescription>Cross-organization threat exposure across credential, ransomware, and actor signals</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Organization</TableHead>
                    <TableHead>Country</TableHead>
                    <TableHead>Credential Leaks</TableHead>
                    <TableHead>Ransomware Signals</TableHead>
                    <TableHead>Dark Web</TableHead>
                    <TableHead>Threat Actors</TableHead>
                    <TableHead>Adversary Claims</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orgIntel.map((row) => (
                    <TableRow key={row.name}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className={cn("text-sm font-semibold", scoreTone(row.riskScore))}>{row.riskScore}</span>
                          <span className="font-medium">{row.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{row.country}</TableCell>
                      <TableCell className={row.credentialLeaks > 1000 ? "font-semibold text-rose-500" : row.credentialLeaks > 0 ? "font-semibold text-orange-500" : "text-muted-foreground"}>
                        {row.credentialLeaks.toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            row.ransomwareSignals > 0
                              ? "border-rose-500/30 bg-rose-500/10 text-rose-500"
                              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                          }
                        >
                          {row.ransomwareSignals > 0 ? `Signal ${row.ransomwareSignals}` : "None"}
                        </Badge>
                      </TableCell>
                      <TableCell>{row.darkWeb}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          {row.actors.map((actor) => (
                            <Badge key={actor} variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-500">
                              {actor}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className={row.adversaryClaims > 0 ? "font-semibold text-rose-500" : "text-muted-foreground"}>
                        {row.adversaryClaims || "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="threats" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-7">
            {attackTypeCards.map((item) => (
              <Card key={item.label} className="border-border/70">
                <CardContent className="p-4">
                  <p className={cn("text-2xl font-bold", item.color)}>{item.count}</p>
                  <p className="mt-1 text-xs uppercase tracking-wide text-muted-foreground">{item.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="border-border/70">
            <CardContent className="flex flex-col gap-3 p-4">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                <div className="relative min-w-[260px] flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" placeholder="Search threats..." />
                </div>
                <Select value={orgFilter} onValueChange={setOrgFilter}>
                  <SelectTrigger className="w-full xl:w-[220px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Orgs</SelectItem>
                    {orgIntel.map((row) => (
                      <SelectItem key={row.name} value={row.name}>
                        {row.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="w-full xl:w-[180px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Types</SelectItem>
                    <SelectItem value="IOC">IOC</SelectItem>
                    <SelectItem value="Actor">Actor</SelectItem>
                    <SelectItem value="Credentials">Credentials</SelectItem>
                    <SelectItem value="Dark Web">Dark Web</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={severityFilter} onValueChange={setSeverityFilter}>
                  <SelectTrigger className="w-full xl:w-[180px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Severities</SelectItem>
                    <SelectItem value="Critical">Critical</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="Low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                <Select value={attackTypeFilter} onValueChange={setAttackTypeFilter}>
                  <SelectTrigger className="w-full xl:w-[220px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Attack Types</SelectItem>
                    <SelectItem value="Ransomware">Ransomware</SelectItem>
                    <SelectItem value="APT">APT</SelectItem>
                    <SelectItem value="BEC">BEC</SelectItem>
                    <SelectItem value="Phishing">Phishing</SelectItem>
                    <SelectItem value="DDoS">DDoS</SelectItem>
                    <SelectItem value="Data Breach">Data Breach</SelectItem>
                    <SelectItem value="Malware">Malware</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  {filteredThreats.length} threats currently match the active filters
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Threat Queue</CardTitle>
              <CardDescription>Unified intelligence queue across IOCs, actors, credentials, and dark web signals</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Organization</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Indicator / Source</TableHead>
                    <TableHead>Detail</TableHead>
                    <TableHead>Risk</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredThreats.map((threat) => (
                    <TableRow
                      key={`${threat.org}-${threat.type}-${threat.indicator}`}
                      className="cursor-pointer"
                      onClick={() => setSelectedThreat(threat)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className={cn("text-sm font-semibold", scoreTone(threat.orgRisk))}>{threat.orgRisk}</span>
                          <span className="font-medium">{threat.org}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={typeTone(threat.type)}>
                          {threat.type}
                        </Badge>
                      </TableCell>
                      <TableCell className={threat.type === "IOC" ? "font-mono text-xs text-foreground" : "text-foreground"}>
                        {threat.indicator}
                      </TableCell>
                      <TableCell className="max-w-[420px] whitespace-normal text-sm text-muted-foreground">{threat.detail}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={severityTone(threat.risk)}>
                          {threat.risk}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{threat.date}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Sheet open={!!selectedThreat} onOpenChange={(open) => !open && setSelectedThreat(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {selectedThreat && (
            <>
              <SheetHeader>
                <SheetTitle>{selectedThreat.indicator}</SheetTitle>
                <SheetDescription>
                  {selectedThreat.type} · {selectedThreat.org}
                </SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className={typeTone(selectedThreat.type)}>
                    {selectedThreat.type}
                  </Badge>
                  <Badge variant="outline" className={severityTone(selectedThreat.risk)}>
                    {selectedThreat.risk}
                  </Badge>
                  <Badge variant="outline">{selectedThreat.attackType}</Badge>
                </div>

                <div className="rounded-xl border bg-muted/20 p-4">
                  <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Context</p>
                  <p className="text-sm leading-6 text-foreground">{getThreatContext(selectedThreat)}</p>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4 border-b pb-3">
                    <span className="text-sm text-muted-foreground">Organization</span>
                    <span className="text-sm font-medium text-foreground">{selectedThreat.org}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-b pb-3">
                    <span className="text-sm text-muted-foreground">Detail</span>
                    <span className="max-w-[60%] text-right text-sm text-foreground">{selectedThreat.detail}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-b pb-3">
                    <span className="text-sm text-muted-foreground">Date</span>
                    <span className="text-sm font-medium text-foreground">{selectedThreat.date}</span>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border bg-muted/20 p-4">
                    <Zap className="mb-2 h-4 w-4 text-primary" />
                    <p className="text-sm font-medium text-foreground">Investigate</p>
                    <p className="mt-1 text-xs text-muted-foreground">Pivot from signal to full intelligence workflow.</p>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-4">
                    <KeyRound className="mb-2 h-4 w-4 text-rose-500" />
                    <p className="text-sm font-medium text-foreground">Contain</p>
                    <p className="mt-1 text-xs text-muted-foreground">Coordinate blocking, reset, or mitigation actions.</p>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-4">
                    <ExternalLink className="mb-2 h-4 w-4 text-sky-500" />
                    <p className="text-sm font-medium text-foreground">Source Review</p>
                    <p className="mt-1 text-xs text-muted-foreground">Placeholder for source feed and evidence drill-down.</p>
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
