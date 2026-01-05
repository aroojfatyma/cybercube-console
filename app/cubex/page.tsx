"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import { buildDashboardLink } from "@/lib/dashboard-links"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import {
  Tooltip as UiTooltip,
  TooltipContent as UiTooltipContent,
  TooltipTrigger as UiTooltipTrigger,
} from "@/components/ui/tooltip"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Activity,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  Eye,
  Globe,
  Layers,
  Link2,
  PieChart as PieChartIcon,
  Shield,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UserRound,
  XCircle,
} from "lucide-react"
import {
  Area,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "@/components/charts/dynamic-charts"
import mockIncidents from "@/src/mock/incidents.json"

const totalIncidents = mockIncidents.length
const monitoredIncidents = 14

const platformDistribution = [
  { name: "Social Media", value: 40.9, count: 9, color: "#8b5cf6" },
  { name: "Data Exposure", value: 13.6, count: 3, color: "#7c6ae6" },
  { name: "Malicious Sites", value: 5.0, count: 1, color: "#a855f7" },
  { name: "Other Incidents", value: 40.5, count: 9, color: "#94a3b8" },
]

const monitoredBreakdown = [
  { label: "Phishing", value: 0 },
  { label: "Impersonation", value: 14 },
  { label: "Fake Apps", value: 0 },
  { label: "Rogue Ads", value: 0 },
  { label: "Fraud Pages", value: 0 },
  { label: "Leaked Docs", value: 0 },
]

const activityTracker = [
  { date: "Dec 9", resolved: 0, awaiting: 14, wip: 0, closed: 8 },
  { date: "Dec 13", resolved: 0, awaiting: 12, wip: 0, closed: 6 },
  { date: "Dec 16", resolved: 0, awaiting: 9, wip: 0, closed: 4 },
  { date: "Dec 19", resolved: 0, awaiting: 6, wip: 0, closed: 2 },
  { date: "Dec 22", resolved: 0, awaiting: 3, wip: 0, closed: 0 },
]

const latestIncidents = [
  {
    id: "03b21a0e-4ec2-431c-b849-b450a853381f",
    url: "https://www.linkedin.com/in/saud-ajabar-515948167/",
    date: "09/12/2025",
    type: "brand-impersonation",
    severity: "Medium",
    status: "Awaiting Feedback",
  },
  {
    id: "0c7421e1-3b88-4f14-86f6-91c5d5b61222",
    url: "https://facebook.com/brand.support.verify",
    date: "09/11/2025",
    type: "phishing",
    severity: "High",
    status: "To Check By Customer",
  },
  {
    id: "9c3baf07-ead1-4b1f-8b43-2a6c2b7f1180",
    url: "https://brand-secure-login.app",
    date: "09/10/2025",
    type: "fraud-page",
    severity: "Low",
    status: "Monitoring",
  },
]

const severityBadge = (severity: string) => {
  if (severity === "High") return "bg-rose-400"
  if (severity === "Medium") return "bg-amber-400"
  return "bg-emerald-400"
}

export default function CubeXDashboardPage() {
  const router = useRouter()
  const { theme } = useTheme()
  const { selectedOrganizations } = useThreatHubUI()
  const [platformActiveIndex, setPlatformActiveIndex] = useState<number | null>(null)
  const [mobileStatus, setMobileStatus] = useState("Awaiting Feedback")
  const [mobilePlatform, setMobilePlatform] = useState("Social Media")
  const [visibleSeries, setVisibleSeries] = useState({
    takedownCompleted: true,
    awaiting: true,
    wip: true,
    closed: true,
  })
  // Compute CSS variable values for tooltip to work correctly in portals (especially light theme)
  // Only needed for light theme; other themes work with CSS variables
  const tooltipStyles = useMemo(() => {
    if (theme !== "cyber-light" || typeof document === "undefined") {
      return { backgroundColor: "", color: "", borderColor: "" }
    }

    // For light theme, compute actual color values since CSS variables don't work in Recharts portals
    const tempEl = document.createElement("div")
    tempEl.className = "cyber-light"
    tempEl.style.cssText = 
      "position:absolute;visibility:hidden;pointer-events:none;width:1px;height:1px;" +
      "background-color:var(--foreground);color:var(--background);border-color:var(--border)"
    document.body.appendChild(tempEl)

    // Force reflow to ensure styles are computed
    void tempEl.offsetHeight

    const computedStyle = getComputedStyle(tempEl)
    const bgColor = computedStyle.backgroundColor
    const textColor = computedStyle.color
    const borderColor = computedStyle.borderColor

    document.body.removeChild(tempEl)

    // Return computed values if valid, otherwise fallback to white text
    if (bgColor && textColor && bgColor !== "rgba(0, 0, 0, 0)" && textColor !== "rgba(0, 0, 0, 0)") {
      return {
        backgroundColor: bgColor,
        color: textColor,
        borderColor: borderColor || "transparent",
      }
    }

    return {
      backgroundColor: "",
      color: "#ffffff",
      borderColor: "",
    }
  }, [theme])

  const animatedTotalIncidents = useCountUp(totalIncidents)
  const animatedMonitoredIncidents = useCountUp(monitoredIncidents)

  const statusCards = useMemo(
    () => [
      {
        label: "Takedown Completed",
        value: 0,
        tone: "text-emerald-300",
        trend: "up",
      },
      {
        label: "Awaiting Feedback",
        value: 14,
        tone: "text-amber-300",
        trend: "up",
        pulse: true,
      },
      {
        label: "Work In Progress",
        value: 0,
        tone: "text-blue-300",
        trend: "down",
      },
      {
        label: "Closed",
        value: 8,
        tone: "text-slate-200",
        trend: "down",
      },
    ],
    [],
  )

  const activityTrackerData = useMemo(
    () =>
      activityTracker.map((item) => ({
        ...item,
        takedownCompleted: item.resolved,
      })),
    [],
  )

  // Chart configuration constants
  const lineConfig = useMemo(
    () => [
      {
        dataKey: "takedownCompleted",
        name: "Takedown Completed",
        stroke: "#22c55e",
        gradientId: "gradientTakedownCompleted",
        status: "Takedown Completed",
      },
      {
        dataKey: "awaiting",
        name: "Awaiting Feedback",
        stroke: "#f59e0b",
        gradientId: "gradientAwaiting",
        status: "Awaiting Feedback",
      },
      {
        dataKey: "wip",
        name: "Work In Progress",
        stroke: "#3b82f6",
        gradientId: "gradientWip",
        status: "Work In Progress",
      },
      {
        dataKey: "closed",
        name: "Closed",
        stroke: "#94a3b8",
        gradientId: "gradientClosed",
        status: "Closed",
      },
    ],
    [],
  )

  const statusMap = useMemo(
    () => ({
      takedownCompleted: "Takedown Completed",
      awaiting: "Awaiting Feedback",
      wip: "Work In Progress",
      closed: "Closed",
    }),
    [],
  )

  const criticalSeverityCount = useMemo(
    () => mockIncidents.filter((incident) => incident.severity === "Critical").length,
    [],
  )

  const takedownCompletedCount = statusCards.find((status) => status.label === "Takedown Completed")?.value ?? 0

  const { fromDate, toDate } = useMemo(() => {
    const to = new Date()
    const from = new Date()
    from.setDate(to.getDate() - 30)
    const format = (date: Date) => date.toISOString().slice(0, 10)
    return { fromDate: format(from), toDate: format(to) }
  }, [])

  const baseLinkParams = useMemo(
    () => ({
      orgIds: selectedOrganizations,
      from: fromDate,
      to: toDate,
    }),
    [fromDate, selectedOrganizations, toDate],
  )

  const threatHubBaseLink = useMemo(
    () => buildDashboardLink({ page: "threat-hub", ...baseLinkParams }),
    [baseLinkParams],
  )

  const kpiCards = useMemo(
    () => [
      {
        label: "Total Incidents",
        value: animatedTotalIncidents,
        subtext: "Real-time load: Stable",
        chip: "Moderate",
        trend: "+6%",
        icon: AlertTriangle,
        href: threatHubBaseLink,
      },
      {
        label: "Active Monitoring",
        value: animatedMonitoredIncidents,
        subtext: "Across live categories",
        trend: "+3%",
        icon: Eye,
        href: threatHubBaseLink,
      },
      {
        label: "Critical Severity",
        value: criticalSeverityCount,
        subtext: "Critical attention",
        trend: "-2%",
        icon: ShieldAlert,
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, severity: "Critical" }),
      },
      {
        label: "Takedown Completed",
        value: takedownCompletedCount,
        subtext: "Resolved in last 30 days",
        trend: "+1%",
        icon: CheckCircle2,
        href: buildDashboardLink({ page: "threat-hub", ...baseLinkParams, status: "Takedown Completed" }),
      },
    ],
    [
      animatedMonitoredIncidents,
      animatedTotalIncidents,
      baseLinkParams,
      criticalSeverityCount,
      takedownCompletedCount,
      threatHubBaseLink,
    ],
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold text-balance">DRP Dashboard</h1>
            <Badge variant="secondary">Brand Protection</Badge>
          </div>
          <p className="mt-1 text-muted-foreground">
            Central overview of all brand-related threats identified across the internet.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" className="bg-transparent">
            <Calendar className="mr-2 h-4 w-4" />
            Last 30 days
          </Button>
          <Button size="sm">
            <Shield className="mr-2 h-4 w-4" />
            AI Summary
          </Button>
        </div>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon
          return (
            <Link
              key={card.label}
              href={card.href}
              className="group min-w-[220px] rounded-xl border border-border/70 bg-card/70 p-4 transition hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">{card.label}</p>
                  <p className="text-3xl font-semibold text-foreground">{card.value}</p>
                </div>
                {card.label === "Total Incidents" ? (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border-4 border-primary/70 border-t-muted/40">
                    <Icon className="h-4 w-4 text-muted-foreground" />
                  </div>
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-muted/30">
                    <Icon className="h-4.5 w-4.5 text-muted-foreground" />
                  </div>
                )}
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                <span>{card.subtext}</span>
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1 text-muted-foreground">
                    {card.trend?.startsWith("-") ? (
                      <TrendingDown className="h-3.5 w-3.5 text-amber-300" />
                    ) : (
                      <TrendingUp className="h-3.5 w-3.5 text-emerald-300" />
                    )}
                    {card.trend}
                  </span>
                  {card.chip ? <Badge variant="outline">{card.chip}</Badge> : null}
                  <ChevronRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
                </div>
              </div>
            </Link>
          )
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="border-b border-border/60">
            <CardTitle className="flex items-center gap-2">
              <PieChartIcon className="h-4 w-4 text-primary" />
              Platform Distribution
            </CardTitle>
            <CardDescription>Share of incidents by channel.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 pt-4 md:grid-cols-[1.1fr_0.9fr]">
            <div className="md:hidden">
              <Select
                value={mobilePlatform}
                onValueChange={(value) => {
                  setMobilePlatform(value)
                  router.push(
                    buildDashboardLink({
                      page: "threat-hub",
                      ...baseLinkParams,
                      platform: value,
                    }),
                  )
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select channel" />
                </SelectTrigger>
                <SelectContent>
                  {platformDistribution.map((item) => (
                    <SelectItem key={item.name} value={item.name}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-3 text-sm">
              {platformDistribution.map((item) => (
                <UiTooltip key={item.name}>
                  <UiTooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => {
                        router.push(
                          buildDashboardLink({
                            page: "threat-hub",
                            ...baseLinkParams,
                            platform: item.name,
                          }),
                        )
                      }}
                      className="hidden w-full items-center justify-between rounded-md px-1 py-1 text-left transition hover:bg-muted/20 md:flex"
                    >
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="flex items-center gap-2">
                          {item.name === "Social Media" && <UserRound className="h-3.5 w-3.5" />}
                          {item.name === "Data Exposure" && <Database className="h-3.5 w-3.5" />}
                          {item.name === "Malicious Sites" && <Globe className="h-3.5 w-3.5" />}
                          {item.name === "Other Incidents" && <Layers className="h-3.5 w-3.5" />}
                          {item.name}
                        </span>
                      </div>
                      <span className="ml-auto flex items-center gap-4 text-muted-foreground">
                        <span>{item.count}</span>
                        <span>{item.value}%</span>
                      </span>
                    </button>
                  </UiTooltipTrigger>
                  <UiTooltipContent side="left">View in Threat Hub</UiTooltipContent>
                </UiTooltip>
              ))}
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie
                  data={platformDistribution}
                  dataKey="value"
                  innerRadius={45}
                  outerRadius={70}
                  onMouseLeave={() => setPlatformActiveIndex(null)}
                  onMouseEnter={(_, index) => setPlatformActiveIndex(index)}
                  onClick={(_, index) => {
                    const entry = platformDistribution[index]
                    if (!entry) return
                    router.push(
                      buildDashboardLink({
                        page: "threat-hub",
                        ...baseLinkParams,
                        platform: entry.name,
                      }),
                    )
                  }}
                >
                  {platformDistribution.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={entry.color}
                      opacity={platformActiveIndex === null || platformActiveIndex === index ? 1 : 0.3}
                      stroke={platformActiveIndex === index ? "#8b5cf6" : "transparent"}
                      strokeWidth={platformActiveIndex === index ? 2 : 0}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipStyles.backgroundColor || "var(--foreground)",
                    color: tooltipStyles.color || "var(--background)",
                    border: tooltipStyles.borderColor 
                      ? `1px solid ${tooltipStyles.borderColor}` 
                      : "1px solid var(--border)",
                    borderRadius: "6px",
                    padding: "6px 12px",
                    fontSize: "12px",
                  }}
                  wrapperStyle={tooltipStyles.color ? { color: tooltipStyles.color } : undefined}
                  itemStyle={tooltipStyles.color ? { color: tooltipStyles.color } : undefined}
                  labelStyle={tooltipStyles.color ? { color: tooltipStyles.color } : undefined}
                  formatter={(value: number, _name, payload) => {
                    const count = payload?.payload?.count ?? 0
                    return [`${value}% (${count})`, "Share"]
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border/60">
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-primary" />
              Monitoring Overview
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <UiTooltip>
              <UiTooltipTrigger asChild>
                <Link
                  href={threatHubBaseLink}
                  className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-4 py-3 transition hover:border-border/90"
                >
                  <div>
                    <p className="text-xs text-muted-foreground">Active Monitoring</p>
                    <p className="text-2xl font-semibold text-foreground">{animatedMonitoredIncidents}</p>
                  </div>
                  <Shield className="h-5 w-5 text-muted-foreground" />
                </Link>
              </UiTooltipTrigger>
              <UiTooltipContent side="top">View in Threat Hub</UiTooltipContent>
            </UiTooltip>
            <div className="space-y-2 text-xs">
              {monitoredBreakdown.map((item) => (
                <UiTooltip key={item.label}>
                  <UiTooltipTrigger asChild>
                    <Link
                      href={buildDashboardLink({
                        page: "workspace",
                        ...baseLinkParams,
                        category: item.label,
                      })}
                      className="group flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-3 py-2 transition hover:border-border/90"
                    >
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <span className="h-2 w-2 rounded-full bg-primary/60" />
                        {item.label}
                      </span>
                      <span className="flex items-center gap-2 text-muted-foreground">
                        {item.value}
                        <ChevronRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
                      </span>
                    </Link>
                  </UiTooltipTrigger>
                  <UiTooltipContent side="right">View in Workspace</UiTooltipContent>
                </UiTooltip>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="border-b border-border/60">
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            Activity Tracker
          </CardTitle>
          <CardDescription>Status movement over the last 30 days.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="mb-3 flex md:hidden">
            <Select
              value={mobileStatus}
              onValueChange={(value) => {
                setMobileStatus(value)
                router.push(
                  buildDashboardLink({
                    page: "threat-hub",
                    ...baseLinkParams,
                    status: value,
                  }),
                )
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                {["Awaiting Feedback", "Work In Progress", "Takedown Completed", "Closed"].map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart
              data={activityTrackerData}
              margin={{ top: 5, right: 5, left: 5, bottom: 5 }}
            >
              <defs>
                <linearGradient id="gradientTakedownCompleted" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22c55e" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradientAwaiting" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradientWip" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradientClosed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#94a3b8" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#94a3b8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
              <XAxis dataKey="date" stroke="var(--muted-foreground)" />
              <YAxis stroke="var(--muted-foreground)" />
              <Tooltip
                contentStyle={{
                  backgroundColor: tooltipStyles.backgroundColor || "var(--foreground)",
                  color: tooltipStyles.color || "var(--background)",
                  border: tooltipStyles.borderColor 
                    ? `1px solid ${tooltipStyles.borderColor}` 
                    : "1px solid var(--border)",
                  borderRadius: "8px",
                }}
                wrapperStyle={tooltipStyles.color ? { color: tooltipStyles.color } : undefined}
                itemStyle={tooltipStyles.color ? { color: tooltipStyles.color } : undefined}
                labelStyle={tooltipStyles.color ? { color: tooltipStyles.color } : undefined}
              />
              <Legend
                className="hidden md:flex"
                verticalAlign="top"
                align="right"
                onClick={(payload) => {
                  const key = payload?.dataKey as keyof typeof statusMap
                  if (!key) return
                  const status = statusMap[key]
                  if (!status) return
                  router.push(
                    buildDashboardLink({
                      page: "threat-hub",
                      ...baseLinkParams,
                      status,
                    }),
                  )
                }}
              />
              {/* Shadow gradients under lines */}
              {lineConfig.map((config) => (
                <Area
                  key={`area-${config.dataKey}`}
                  type="monotone"
                  dataKey={config.dataKey}
                  stroke="none"
                  fill={`url(#${config.gradientId})`}
                  isAnimationActive={true}
                  animationDuration={800}
                  connectNulls={true}
                  hide={!visibleSeries[config.dataKey as keyof typeof visibleSeries]}
                />
              ))}
              {/* Lines on top */}
              {lineConfig.map((config) => (
                <Line
                  key={`line-${config.dataKey}`}
                  type="monotone"
                  dataKey={config.dataKey}
                  name={config.name}
                  stroke={config.stroke}
                  strokeWidth={2}
                  dot={(props) => (
                    <ChartDot
                      {...props}
                      status={config.status}
                      onClick={(date) =>
                        router.push(
                          buildDashboardLink({
                            page: "threat-hub",
                            ...baseLinkParams,
                            status: config.status,
                            from: date,
                            to: date,
                          }),
                        )
                      }
                    />
                  )}
                  activeDot={{ r: 6, strokeWidth: 2, stroke: config.stroke }}
                  isAnimationActive={true}
                  animationDuration={800}
                  animationEasing="ease-out"
                  connectNulls={true}
                  hide={!visibleSeries[config.dataKey as keyof typeof visibleSeries]}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-border/60">
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-primary" />
            Incident Status Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 pt-4 md:grid-cols-2 xl:grid-cols-4">
          {statusCards.map((status) => {
            const Icon =
              status.label === "Awaiting Feedback"
                ? Clock
                : status.label === "Work In Progress"
                  ? Activity
                  : status.label === "Takedown Completed"
                    ? CheckCircle2
                    : XCircle
            return (
              <UiTooltip key={status.label}>
                <UiTooltipTrigger asChild>
                  <Link
                    href={buildDashboardLink({
                      page: "threat-hub",
                      ...baseLinkParams,
                      status: status.label,
                    })}
                    className="group rounded-lg border border-border/70 bg-muted/10 p-3 transition hover:border-primary/60"
                  >
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full border border-border/70 bg-muted/30">
                          <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                        </div>
                        <span>{status.label}</span>
                      </div>
                      {status.trend === "up" ? (
                        <TrendingUp className="h-3.5 w-3.5 text-emerald-300" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3.5 text-amber-200" />
                      )}
                    </div>
                    <p className={`mt-2 text-xl font-semibold ${status.tone}`}>{status.value}</p>
                  </Link>
                </UiTooltipTrigger>
                <UiTooltipContent side="top">View in Threat Hub</UiTooltipContent>
              </UiTooltip>
            )
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-border/60">
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-primary" />
            Latest Incidents
          </CardTitle>
          <CardDescription>Most recent threats added to the hub.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="overflow-hidden rounded-lg border border-border/70">
            <table className="w-full text-sm">
              <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Incident</th>
                  <th className="px-4 py-3 text-left">Severity</th>
                  <th className="px-4 py-3 text-left">Module</th>
                  <th className="px-4 py-3 text-left">Date / Source</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {latestIncidents.map((incident) => {
                  const moduleLabel =
                    incident.type === "brand-impersonation"
                      ? "Impersonation"
                      : incident.type === "phishing"
                        ? "Phishing"
                        : "Fraud Pages"
                  const SourceIcon =
                    incident.url.includes("linkedin") || incident.url.includes("facebook")
                      ? UserRound
                      : incident.url.includes("http")
                        ? Link2
                        : ShieldAlert
                  return (
                    <tr
                      key={incident.id}
                      className="border-t border-border/60 hover:bg-muted/20"
                      onClick={() =>
                        router.push(
                          buildDashboardLink({
                            page: "threat-hub",
                            ...baseLinkParams,
                            incidentId: incident.id,
                          }),
                        )
                      }
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-foreground">INC {incident.id.slice(0, 6)}</div>
                        <div className="text-xs text-muted-foreground">{incident.url}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="gap-2">
                          <span className={`h-2 w-2 rounded-full ${severityBadge(incident.severity)}`} />
                          {incident.severity}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{moduleLabel}</Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <SourceIcon className="h-4 w-4" />
                          <span>{incident.date}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={(event) => {
                              event.stopPropagation()
                              router.push(
                                buildDashboardLink({
                                  page: "threat-hub",
                                  ...baseLinkParams,
                                  incidentId: incident.id,
                                }),
                              )
                            }}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={(event) => {
                              event.stopPropagation()
                              router.push(
                                buildDashboardLink({
                                  page: "threat-hub",
                                  ...baseLinkParams,
                                  incidentId: incident.id,
                                }),
                              )
                            }}
                          >
                            <Link2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border border-border/70 bg-card/70">
        <CardHeader className="relative border-b border-border/60 after:absolute after:inset-x-0 after:-bottom-px after:h-px after:bg-border/60">
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-300" />
            AI Insight
          </CardTitle>
          <CardDescription>Automated intelligence on emerging risk patterns.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="rounded-lg border border-border/70 bg-muted/10 p-4">
            <p className="text-sm text-foreground">
              Increase in impersonation activity detected <span className="text-amber-300">(+23%)</span> over the last
              7 days.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function useCountUp(value: number, duration = 800) {
  const [displayValue, setDisplayValue] = useState(0)

  useEffect(() => {
    let startTime: number | null = null
    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp
      const progress = Math.min((timestamp - startTime) / duration, 1)
      setDisplayValue(Math.round(progress * value))
      if (progress < 1) {
        requestAnimationFrame(step)
      }
    }
    requestAnimationFrame(step)
  }, [value, duration])

  return displayValue
}

function formatChartDate(label: string) {
  const [monthLabel, dayLabel] = label.split(" ")
  const monthIndexMap: Record<string, number> = {
    Jan: 0,
    Feb: 1,
    Mar: 2,
    Apr: 3,
    May: 4,
    Jun: 5,
    Jul: 6,
    Aug: 7,
    Sep: 8,
    Oct: 9,
    Nov: 10,
    Dec: 11,
  }
  const monthIndex = monthIndexMap[monthLabel] ?? 0
  const day = Number.parseInt(dayLabel ?? "1", 10)
  const year = new Date().getFullYear()
  const date = new Date(year, monthIndex, Number.isNaN(day) ? 1 : day)
  return date.toISOString().slice(0, 10)
}

function ChartDot({
  cx,
  cy,
  payload,
  status,
  onClick,
}: {
  cx?: number
  cy?: number
  payload?: { date?: string }
  status: string
  onClick: (date: string) => void
}) {
  if (cx === undefined || cy === undefined || !payload?.date) return null
  return (
    <circle
      cx={cx}
      cy={cy}
      r={3}
      className="cursor-pointer fill-current text-muted-foreground transition hover:text-foreground"
      onClick={(event) => {
        event.stopPropagation()
        onClick(formatChartDate(payload.date as string))
      }}
    >
      <title>{`View ${status} on ${payload.date}`}</title>
    </circle>
  )
}
