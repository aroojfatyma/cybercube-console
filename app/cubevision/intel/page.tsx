"use client"

import { type ComponentType, useEffect, useMemo, useState } from "react"
import {
  Activity,
  ExternalLink,
  FileWarning,
  Globe2,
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
import { Button } from "@/components/ui/button"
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

type LeakRecord = {
  id: string
  entity: string
  affectedDomain: string
  credentials: number
  leakType: "Employee" | "Customer" | "Third-party"
  sourceType: "Stealer log" | "Breach" | "Combo list"
  source: string
  discoveredAt: string
  threatActor?: string
  stealerFamily?: string
}

type ChartThemeColors = {
  axisText: string
  tooltipBackground: string
  tooltipBorder: string
  grid: string
}

const TIME_RANGE_OPTIONS = [
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
  { key: "1y", label: "1 year" },
  { key: "custom", label: "Custom" },
] as const

const INTEL_COLORS = {
  purple: "#8b5cf6",
  rose: "#f43f5e",
  blue: "#3b82f6",
  pink: "#ec4899",
  orange: "#f97316",
  green: "#10b981",
  indigo: "#6366f1",
  yellow: "#eab308",
  cyan: "#06b6d4",
  red: "#dc2626",
}

function resolveCssVariableColor(variableName: string, fallback: string) {
  if (typeof window === "undefined") return fallback
  const rawValue = window.getComputedStyle(document.documentElement).getPropertyValue(variableName).trim()
  if (!rawValue) return fallback
  if (rawValue.startsWith("#") || rawValue.startsWith("rgb") || rawValue.startsWith("hsl")) return rawValue
  return `hsl(${rawValue})`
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
    color: INTEL_COLORS.purple,
  },
  {
    headline: "Credential stealer activity is increasing against MENA banking employees via LinkedIn lures.",
    source: "Hudson Rock",
    time: "4h ago",
    color: INTEL_COLORS.pink,
  },
  {
    headline: "ALPHV/BlackCat resurfaced with updated tooling affecting healthcare and government targets.",
    source: "Recorded Future",
    time: "6h ago",
    color: INTEL_COLORS.orange,
  },
  {
    headline: "Dark web marketplace listing advertises 2.1M regional banking records with unconfirmed origin.",
    source: "ThreatFox",
    time: "9h ago",
    color: INTEL_COLORS.yellow,
  },
  {
    headline: "New APT29 campaign uses OneDrive lures to target financial executives in MENA.",
    source: "CISA",
    time: "12h ago",
    color: INTEL_COLORS.blue,
  },
]

const industryFeed = [
  { name: "Banking", count: 2840, color: INTEL_COLORS.purple, pct: 100 },
  { name: "Telecom", count: 1920, color: INTEL_COLORS.pink, pct: 68 },
  { name: "Government", count: 1640, color: INTEL_COLORS.blue, pct: 58 },
  { name: "Energy", count: 980, color: INTEL_COLORS.orange, pct: 35 },
  { name: "Healthcare", count: 720, color: INTEL_COLORS.green, pct: 25 },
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

const leakRecords: LeakRecord[] = [
  {
    id: "leak-001",
    entity: "Al Rajhi Bank",
    affectedDomain: "alrajhibank.com.sa",
    credentials: 1240,
    leakType: "Employee",
    sourceType: "Stealer log",
    source: "Redline stealer dump",
    discoveredAt: "Mar 16",
    stealerFamily: "Redline",
  },
  {
    id: "leak-002",
    entity: "First Abu Dhabi Bank",
    affectedDomain: "bankfab.com",
    credentials: 342,
    leakType: "Third-party",
    sourceType: "Stealer log",
    source: "Vidar marketplace dump",
    discoveredAt: "Mar 16",
    stealerFamily: "Vidar",
  },
  {
    id: "leak-003",
    entity: "SABB",
    affectedDomain: "sabb.com",
    credentials: 420,
    leakType: "Customer",
    sourceType: "Breach",
    source: "Breach corpus",
    discoveredAt: "Mar 15",
    threatActor: "Unknown",
  },
  {
    id: "leak-004",
    entity: "Emirates NBD",
    affectedDomain: "emiratesnbd.com",
    credentials: 188,
    leakType: "Employee",
    sourceType: "Combo list",
    source: "Credential combo list",
    discoveredAt: "Mar 14",
  },
]

function scoreTone(score: number) {
  if (score >= 70) return "text-violet-500"
  if (score >= 50) return "text-fuchsia-500"
  if (score >= 30) return "text-blue-500"
  return "text-emerald-500"
}

function severityTone(risk: ThreatRow["risk"]) {
  if (risk === "Critical") return "border-violet-500/30 bg-violet-500/10 text-violet-500"
  if (risk === "High") return "border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-500"
  if (risk === "Medium") return "border-blue-500/30 bg-blue-500/10 text-blue-500"
  return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
}

function typeTone(type: ThreatRow["type"]) {
  if (type === "IOC") return "border-blue-500/30 bg-blue-500/10 text-blue-500"
  if (type === "Actor") return "border-orange-500/30 bg-orange-500/10 text-orange-500"
  if (type === "Credentials") return "border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-500"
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

function SummaryMetricCard({
  icon: Icon,
  label,
  value,
  globalValue,
  color,
  showGlobalComparison,
}: {
  icon: ComponentType<{ className?: string }>
  label: string
  value: string | number
  globalValue: string | number
  color: string
  showGlobalComparison: boolean
}) {
  return (
    <Card className="border-border/70">
      <CardContent className="p-5">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Icon className="h-4 w-4" />
          <p className="text-xs uppercase tracking-wide">{label}</p>
        </div>
        <p className="mt-2 text-3xl font-bold" style={{ color }}>
          {value}
        </p>
        {showGlobalComparison ? (
          <p className="mt-1 text-xs text-muted-foreground">
            In Collection · Global <span className="font-semibold text-foreground">{globalValue}</span>
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}

export default function CubeVisionThreatIntelPage() {
  const { activeCollection } = useCubeVisionUI()
  const [timeRange, setTimeRange] = useState("1y")
  const [showGlobalComparison, setShowGlobalComparison] = useState(false)
  const [generatedSummary, setGeneratedSummary] = useState<string | null>(null)
  const [typeFilter, setTypeFilter] = useState<string>("All")
  const [attackTypeFilter, setAttackTypeFilter] = useState<string>("All")
  const [severityFilter, setSeverityFilter] = useState<string>("All")
  const [orgFilter, setOrgFilter] = useState<string>("All")
  const [globalRegionFilter, setGlobalRegionFilter] = useState("All")
  const [leakEntityFilter, setLeakEntityFilter] = useState("All")
  const [leakTypeFilter, setLeakTypeFilter] = useState("All")
  const [leakSourceFilter, setLeakSourceFilter] = useState("All")
  const [leakSearch, setLeakSearch] = useState("")
  const [search, setSearch] = useState("")
  const [selectedThreat, setSelectedThreat] = useState<ThreatRow | null>(null)
  const [selectedLeak, setSelectedLeak] = useState<LeakRecord | null>(null)
  const [chartThemeColors, setChartThemeColors] = useState<ChartThemeColors>({
    axisText: "#94a3b8",
    tooltipBackground: "#111827",
    tooltipBorder: "#334155",
    grid: "#334155",
  })

  const collectionContextLabel = useMemo(
    () => (activeCollection ? `Collection: ${activeCollection.name}` : "Collection: not selected"),
    [activeCollection],
  )

  useEffect(() => {
    const updateChartThemeColors = () => {
      setChartThemeColors({
        axisText: resolveCssVariableColor("--muted-foreground", "#94a3b8"),
        tooltipBackground: resolveCssVariableColor("--card", "#111827"),
        tooltipBorder: resolveCssVariableColor("--border", "#334155"),
        grid: resolveCssVariableColor("--border", "#334155"),
      })
    }

    updateChartThemeColors()

    const observer = new MutationObserver(() => {
      updateChartThemeColors()
    })

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    })

    return () => observer.disconnect()
  }, [])

  const totals = useMemo(() => {
    const credentialLeaks = orgIntel.reduce((sum, row) => sum + row.credentialLeaks, 0)
    const threatActors = new Set(orgIntel.flatMap((row) => row.actors)).size
    const totalDdosAttacks = 2
    const ransomwareTargets = orgIntel.filter((row) => row.ransomwareSignals > 0).length
    const adversaryClaims = orgIntel.reduce((sum, row) => sum + row.adversaryClaims, 0)
    return { credentialLeaks, threatActors, totalDdosAttacks, ransomwareTargets, adversaryClaims }
  }, [])

  const attackTypeCards = useMemo(() => {
    const counts = [
      { label: "Ransomware", color: INTEL_COLORS.purple },
      { label: "APT", color: INTEL_COLORS.pink },
      { label: "BEC", color: INTEL_COLORS.blue },
      { label: "Phishing", color: INTEL_COLORS.orange },
      { label: "DDoS", color: INTEL_COLORS.indigo },
      { label: "Data Breach", color: INTEL_COLORS.rose },
      { label: "Malware", color: INTEL_COLORS.green },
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

  const stealerLogsByEntity = useMemo(
    () =>
      orgIntel.map((row) => ({
        entity: row.name,
        Employees: Math.round(row.credentialLeaks * 0.58),
        "Third-party": Math.round(row.credentialLeaks * 0.27),
        Customers: Math.round(row.credentialLeaks * 0.15),
      })),
    [],
  )

  const breachesByEntity = useMemo(
    () =>
      orgIntel
        .map((row) => ({
          entity: row.name,
          breaches: Math.max(row.adversaryClaims + row.darkWeb, row.adversaryClaims),
        }))
        .sort((left, right) => right.breaches - left.breaches),
    [],
  )

  const filteredGlobalThreats = useMemo(
    () =>
      allThreats.filter((threat) => {
        if (typeFilter !== "All" && threat.type !== typeFilter) return false
        if (attackTypeFilter !== "All" && threat.attackType !== attackTypeFilter) return false
        if (severityFilter !== "All" && threat.risk !== severityFilter) return false
        if (globalRegionFilter !== "All" && threat.org !== globalRegionFilter) return false
        return true
      }),
    [attackTypeFilter, globalRegionFilter, severityFilter, typeFilter],
  )

  const filteredLeakRecords = useMemo(
    () =>
      leakRecords.filter((record) => {
        if (leakEntityFilter !== "All" && record.entity !== leakEntityFilter) return false
        if (leakTypeFilter !== "All" && record.leakType !== leakTypeFilter) return false
        if (leakSourceFilter !== "All" && record.sourceType !== leakSourceFilter) return false
        if (leakSearch.trim()) {
          const query = leakSearch.trim().toLowerCase()
          return (
            record.entity.toLowerCase().includes(query) ||
            record.affectedDomain.toLowerCase().includes(query) ||
            record.source.toLowerCase().includes(query)
          )
        }
        return true
      }),
    [leakEntityFilter, leakSearch, leakSourceFilter, leakTypeFilter],
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <Zap className="h-3.5 w-3.5" />
              Threat Intelligence
            </Badge>
            <Badge variant="outline">{collectionContextLabel}</Badge>
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">Threat Intelligence</h1>
            <p className="text-sm text-muted-foreground">
              Live intelligence signals across credential leaks, tracked actors, ransomware activity, dark web chatter,
              and malicious indicators.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-[150px] bg-background/70">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIME_RANGE_OPTIONS.map((option) => (
                <SelectItem key={option.key} value={option.key}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant={showGlobalComparison ? "default" : "outline"}
            className={cn(!showGlobalComparison && "bg-transparent")}
            onClick={() => setShowGlobalComparison((value) => !value)}
          >
            <Globe2 className="mr-2 h-4 w-4" />
            Global Comparison
          </Button>
          <Button
            onClick={() =>
              setGeneratedSummary(
                "Credential exposure remains the strongest signal in the selected scope, with ransomware and DDoS activity requiring continued monitoring.",
              )
            }
          >
            <Sparkles className="mr-2 h-4 w-4" />
            Generate AI Summary
          </Button>
        </div>
      </div>

      {generatedSummary ? (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="flex items-start gap-3 p-4">
            <div className="mt-0.5 rounded-lg bg-primary/15 p-2 text-primary">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">CubeAI Intel Summary</p>
              <p className="text-xs leading-5 text-muted-foreground">{generatedSummary}</p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <SummaryMetricCard
          icon={KeyRound}
          label="Credential Leaks"
          value={totals.credentialLeaks.toLocaleString()}
          globalValue="12.4K"
          color={INTEL_COLORS.purple}
          showGlobalComparison={showGlobalComparison}
        />
        <SummaryMetricCard
          icon={Zap}
          label="Threat Actors"
          value={totals.threatActors}
          globalValue={42}
          color={INTEL_COLORS.pink}
          showGlobalComparison={showGlobalComparison}
        />
        <SummaryMetricCard
          icon={FileWarning}
          label="Total DDoS Attacks"
          value={totals.totalDdosAttacks}
          globalValue={38}
          color={INTEL_COLORS.blue}
          showGlobalComparison={showGlobalComparison}
        />
        <SummaryMetricCard
          icon={Radio}
          label="Ransomware Targets"
          value={totals.ransomwareTargets}
          globalValue={19}
          color={INTEL_COLORS.indigo}
          showGlobalComparison={showGlobalComparison}
        />
        <SummaryMetricCard
          icon={Activity}
          label="Adversary Claims"
          value={totals.adversaryClaims}
          globalValue={126}
          color={INTEL_COLORS.orange}
          showGlobalComparison={showGlobalComparison}
        />
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="flex h-auto flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="threats">Threats</TabsTrigger>
          <TabsTrigger value="global-threats">Global Threats</TabsTrigger>
          <TabsTrigger value="leaks">Leaks</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
            <div className="space-y-4">
              <Card className="border-border/70">
                <CardHeader>
                  <CardTitle className="text-base">Credential Leak Trend</CardTitle>
                  <CardDescription>Signal volume across monitored leak sources for the selected time range</CardDescription>
                </CardHeader>
                <CardContent className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={leakTrend} margin={{ left: -10, right: 10, top: 10 }}>
                      <defs>
                        <linearGradient id="intelLeakGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={INTEL_COLORS.purple} stopOpacity={0.28} />
                          <stop offset="95%" stopColor={INTEL_COLORS.purple} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke={chartThemeColors.grid} strokeDasharray="3 3" />
                      <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: chartThemeColors.axisText }} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: chartThemeColors.axisText }} />
                      <Tooltip
                        contentStyle={{
                          background: chartThemeColors.tooltipBackground,
                          border: `1px solid ${chartThemeColors.tooltipBorder}`,
                          borderRadius: 10,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="leaks"
                        stroke={INTEL_COLORS.purple}
                        strokeWidth={2}
                        fill="url(#intelLeakGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="border-border/70">
                <CardHeader>
                  <CardTitle className="text-base">Stealer Logs by Entity</CardTitle>
                  <CardDescription>Collection entities broken down by employee, third-party, and customer exposure</CardDescription>
                </CardHeader>
                <CardContent className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stealerLogsByEntity} margin={{ left: -10, right: 10, top: 10 }}>
                      <CartesianGrid stroke={chartThemeColors.grid} strokeDasharray="3 3" />
                      <XAxis
                        dataKey="entity"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fontSize: 10, fill: chartThemeColors.axisText }}
                        interval={0}
                        angle={-18}
                        textAnchor="end"
                        height={70}
                      />
                      <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: chartThemeColors.axisText }} />
                      <Tooltip
                        contentStyle={{
                          background: chartThemeColors.tooltipBackground,
                          border: `1px solid ${chartThemeColors.tooltipBorder}`,
                          borderRadius: 10,
                        }}
                      />
                      <Bar dataKey="Employees" stackId="leaks" fill={INTEL_COLORS.purple} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Third-party" stackId="leaks" fill={INTEL_COLORS.indigo} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Customers" stackId="leaks" fill={INTEL_COLORS.pink} radius={[4, 4, 0, 0]} />
                    </BarChart>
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
                          <TableCell className="font-semibold text-violet-500">{group.name}</TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                group.active
                                  ? "border-violet-500/30 bg-violet-500/10 text-violet-500"
                                  : "border-indigo-500/30 bg-indigo-500/10 text-indigo-500"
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
                        <span className="text-sm font-medium" style={{ color: item.color }}>
                          {item.source}
                        </span>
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
                  <CardTitle className="text-base">Claims by Attack Type</CardTitle>
                  <CardDescription>Threat landscape mix across the monitored intelligence feed</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {attackTypeCards.map((item) => {
                    const maxCount = Math.max(...attackTypeCards.map((card) => card.count), 1)
                    return (
                    <div key={item.label}>
                      <div className="mb-1.5 flex items-center gap-3">
                        <span className="flex-1 text-sm text-foreground">{item.label}</span>
                        <span className="text-sm font-semibold" style={{ color: item.color }}>
                          {item.count}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${(item.count / maxCount) * 100}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </div>
                    )
                  })}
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
                        <span className="text-sm font-semibold" style={{ color: industry.color }}>
                          {industry.count.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full" style={{ width: `${industry.pct}%`, backgroundColor: industry.color }} />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="border-border/70">
                <CardHeader>
                  <CardTitle className="text-base">Breaches by Entity</CardTitle>
                  <CardDescription>Ranked view of breach-related records by collection entity</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {breachesByEntity.map((item) => {
                    const maxCount = Math.max(...breachesByEntity.map((entry) => entry.breaches), 1)
                    return (
                      <div key={item.entity}>
                        <div className="mb-1.5 flex items-center gap-3">
                          <span className="min-w-0 flex-1 truncate text-sm text-foreground" title={item.entity}>
                            {item.entity}
                          </span>
                          <span className="text-sm font-semibold text-violet-500">{item.breaches}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${(item.breaches / maxCount) * 100}%`, backgroundColor: INTEL_COLORS.purple }}
                          />
                        </div>
                      </div>
                    )
                  })}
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
                      <TableCell className={row.credentialLeaks > 1000 ? "font-semibold text-violet-500" : row.credentialLeaks > 0 ? "font-semibold text-fuchsia-500" : "text-muted-foreground"}>
                        {row.credentialLeaks.toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            row.ransomwareSignals > 0
                              ? "border-violet-500/30 bg-violet-500/10 text-violet-500"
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
                            <Badge key={actor} variant="outline" className="border-blue-500/30 bg-blue-500/10 text-blue-500">
                              {actor}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className={row.adversaryClaims > 0 ? "font-semibold text-violet-500" : "text-muted-foreground"}>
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

        <TabsContent value="global-threats" className="space-y-6">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Global Threats</CardTitle>
              <CardDescription>Dedicated view for all threat claims with global filtering controls.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger>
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
                <Select value={globalRegionFilter} onValueChange={setGlobalRegionFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Regions</SelectItem>
                    {orgIntel.map((row) => (
                      <SelectItem key={row.name} value={row.name}>
                        {row.country}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={severityFilter} onValueChange={setSeverityFilter}>
                  <SelectTrigger>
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
                <Select value={attackTypeFilter} onValueChange={setAttackTypeFilter}>
                  <SelectTrigger>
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
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Threat Claims</CardTitle>
              <CardDescription>{filteredGlobalThreats.length} global claims match the current filters.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Claim</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Region / Entity</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Attack Type</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredGlobalThreats.map((threat) => (
                    <TableRow
                      key={`global-${threat.org}-${threat.type}-${threat.indicator}`}
                      className="cursor-pointer"
                      onClick={() => setSelectedThreat(threat)}
                    >
                      <TableCell className="font-medium text-foreground">{threat.indicator}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={typeTone(threat.type)}>
                          {threat.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{threat.org}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={severityTone(threat.risk)}>
                          {threat.risk}
                        </Badge>
                      </TableCell>
                      <TableCell>{threat.attackType}</TableCell>
                      <TableCell className="text-muted-foreground">{threat.date}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="leaks" className="space-y-6">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Leaks Intelligence</CardTitle>
              <CardDescription>Raw stealer log and breach records across the active collection.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                <Select value={leakEntityFilter} onValueChange={setLeakEntityFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Entities</SelectItem>
                    {orgIntel.map((row) => (
                      <SelectItem key={row.name} value={row.name}>
                        {row.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={timeRange} onValueChange={setTimeRange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIME_RANGE_OPTIONS.map((option) => (
                      <SelectItem key={option.key} value={option.key}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={leakTypeFilter} onValueChange={setLeakTypeFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Leak Types</SelectItem>
                    <SelectItem value="Employee">Employee</SelectItem>
                    <SelectItem value="Customer">Customer</SelectItem>
                    <SelectItem value="Third-party">Third-party</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={leakSourceFilter} onValueChange={setLeakSourceFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Sources</SelectItem>
                    <SelectItem value="Stealer log">Stealer log</SelectItem>
                    <SelectItem value="Breach">Breach</SelectItem>
                    <SelectItem value="Combo list">Combo list</SelectItem>
                  </SelectContent>
                </Select>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={leakSearch}
                    onChange={(event) => setLeakSearch(event.target.value)}
                    className="pl-9"
                    placeholder="Domain or hostname"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Leak Records</CardTitle>
              <CardDescription>{filteredLeakRecords.length} leak records match the current filters.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Entity</TableHead>
                    <TableHead>Domain / Hostname</TableHead>
                    <TableHead>Leak Type</TableHead>
                    <TableHead>Source Type</TableHead>
                    <TableHead>Credentials</TableHead>
                    <TableHead>Date Discovered</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLeakRecords.map((record) => (
                    <TableRow key={record.id} className="cursor-pointer" onClick={() => setSelectedLeak(record)}>
                      <TableCell className="font-medium text-foreground">{record.entity}</TableCell>
                      <TableCell className="font-mono text-xs text-foreground">{record.affectedDomain}</TableCell>
                      <TableCell>{record.leakType}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{record.sourceType}</Badge>
                      </TableCell>
                      <TableCell className="font-semibold text-violet-500">{record.credentials.toLocaleString()}</TableCell>
                      <TableCell className="text-muted-foreground">{record.discoveredAt}</TableCell>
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
                    <KeyRound className="mb-2 h-4 w-4 text-violet-500" />
                    <p className="text-sm font-medium text-foreground">Contain</p>
                    <p className="mt-1 text-xs text-muted-foreground">Coordinate blocking, reset, or mitigation actions.</p>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-4">
                    <ExternalLink className="mb-2 h-4 w-4 text-blue-500" />
                    <p className="text-sm font-medium text-foreground">Source Review</p>
                    <p className="mt-1 text-xs text-muted-foreground">Placeholder for source feed and evidence drill-down.</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={!!selectedLeak} onOpenChange={(open) => !open && setSelectedLeak(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {selectedLeak ? (
            <>
              <SheetHeader>
                <SheetTitle>{selectedLeak.affectedDomain}</SheetTitle>
                <SheetDescription>
                  {selectedLeak.sourceType} · {selectedLeak.entity}
                </SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{selectedLeak.leakType}</Badge>
                  <Badge variant="outline">{selectedLeak.sourceType}</Badge>
                  <Badge variant="outline">{selectedLeak.discoveredAt}</Badge>
                </div>

                <div className="rounded-xl border bg-muted/20 p-4">
                  <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Record Summary</p>
                  <p className="text-sm leading-6 text-foreground">
                    {selectedLeak.credentials.toLocaleString()} credentials were observed for {selectedLeak.affectedDomain} from{" "}
                    {selectedLeak.source}.
                  </p>
                </div>

                <div className="space-y-3">
                  {[
                    ["Affected domain", selectedLeak.affectedDomain],
                    ["Number of credentials", selectedLeak.credentials.toLocaleString()],
                    ["Source", selectedLeak.source],
                    ["Date discovered", selectedLeak.discoveredAt],
                    ["Linked threat actor", selectedLeak.threatActor ?? "Unknown"],
                    ["Stealer family", selectedLeak.stealerFamily ?? "Unknown"],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-4 border-b pb-3">
                      <span className="text-sm text-muted-foreground">{label}</span>
                      <span className="max-w-[60%] text-right text-sm font-medium text-foreground">{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  )
}
