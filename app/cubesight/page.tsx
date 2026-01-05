// Next.js Server Components default; mark as client due to Recharts reliance
"use client"

import { useMemo } from "react"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { collectAssetRows, summarizeAssets } from "@/lib/asset-utils"
import {
  Server,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Shield,
  Globe,
  Activity,
  Clock,
  Target,
  MapPin,
} from "lucide-react"
import Link from "next/link"
import {
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  BarChart,
  Bar,
  LineChart,
  Line,
} from "@/components/charts/dynamic-charts"

const riskTrendData = [
  { date: "Jan", critical: 8, high: 24, medium: 45, low: 78 },
  { date: "Feb", critical: 12, high: 28, medium: 52, low: 85 },
  { date: "Mar", critical: 10, high: 22, medium: 48, low: 82 },
  { date: "Apr", critical: 6, high: 18, medium: 42, low: 75 },
  { date: "May", critical: 4, high: 15, medium: 38, low: 68 },
  { date: "Jun", critical: 3, high: 12, medium: 35, low: 62 },
]

const defaultAssetDistribution = [
  { name: "Web Apps", value: 45, color: "#6e6ad5", type: "web-app" },
  { name: "APIs", value: 32, color: "#4cc9f0", type: "api" },
  { name: "Domains", value: 28, color: "#7209b7", type: "domain" },
  { name: "Cloud", value: 18, color: "#f72585", type: "cloud" },
]

const vulnerabilityTypes = [
  { name: "SQL Injection", count: 8, severity: "critical", category: "sql-injection" },
  { name: "XSS", count: 15, severity: "high", category: "xss" },
  { name: "CSRF", count: 12, severity: "medium", category: "csrf" },
  { name: "Exposed Secrets", count: 6, severity: "critical", category: "secrets" },
  { name: "Weak SSL/TLS", count: 22, severity: "medium", category: "ssl-tls" },
  { name: "Outdated Software", count: 34, severity: "low", category: "outdated" },
  { name: "Misconfig", count: 18, severity: "high", category: "misconfiguration" },
  { name: "Open Ports", count: 25, severity: "low", category: "open-ports" },
]

const remediationPerformance = [
  { month: "Jan", mttr: 12, resolved: 45, opened: 52 },
  { month: "Feb", mttr: 10, resolved: 58, opened: 48 },
  { month: "Mar", mttr: 8, resolved: 62, opened: 45 },
  { month: "Apr", mttr: 9, resolved: 68, opened: 42 },
  { month: "May", mttr: 7, resolved: 72, opened: 38 },
  { month: "Jun", mttr: 6, resolved: 78, opened: 35 },
]

const assetDiscovery = [
  { date: "Week 1", discovered: 24, verified: 22 },
  { date: "Week 2", discovered: 18, verified: 16 },
  { date: "Week 3", discovered: 32, verified: 28 },
  { date: "Week 4", discovered: 28, verified: 25 },
]

const complianceStatus = [
  { name: "Compliant", value: 78, color: "#22c55e" },
  { name: "At Risk", value: 15, color: "#eab308" },
  { name: "Non-Compliant", value: 7, color: "#ef4444" },
]

const geographicData = [
  { region: "North America", assets: 485, issues: 42 },
  { region: "Europe", assets: 328, issues: 35 },
  { region: "Asia Pacific", assets: 256, issues: 28 },
  { region: "Latin America", assets: 95, issues: 18 },
  { region: "Middle East", assets: 70, issues: 12 },
]

const recentChanges = [
  { id: 1, asset: "api.company.com", type: "API", action: "Added", time: "2 hours ago", status: "new" },
  {
    id: 2,
    asset: "staging.app.com",
    type: "Web App",
    action: "Modified",
    time: "4 hours ago",
    status: "modified",
  },
  {
    id: 3,
    asset: "old-portal.com",
    type: "Domain",
    action: "Removed",
    time: "1 day ago",
    status: "removed",
  },
  {
    id: 4,
    asset: "dev.api.company.com",
    type: "API",
    action: "Added",
    time: "2 days ago",
    status: "new",
  },
]

export default function DashboardPage() {
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useCubeSightUI()
  
  const scopedOrganizations = useMemo(() => {
    if (selectedOrganizations.length === 0) {
      // If no organizations selected, show all
      return organizations
    }
    // Filter to only selected organizations
    return organizations.filter((org) => selectedOrganizations.includes(org.id))
  }, [organizations, selectedOrganizations])
  
  const assetRows = useMemo(
    () => collectAssetRows(scopedOrganizations),
    [scopedOrganizations],
  )
  
  const { categoryCounts } = useMemo(
    () => summarizeAssets(assetRows),
    [assetRows],
  )
  
  const totalAssets = useMemo(() => assetRows.length, [assetRows])
  
  const totalIssues = useMemo(
    () => scopedOrganizations.reduce(
      (sum, org) => sum + (org.lastIssueScanResult?.issues.length ?? 0),
      0,
    ),
    [scopedOrganizations],
  )
  
  const avgRisk = useMemo(
    () => assetRows.length
      ? Math.round(assetRows.reduce((sum, row) => sum + row.riskScore, 0) / assetRows.length)
      : 0,
    [assetRows],
  )
  
  const assetDistributionData = useMemo(
    () => assetRows.length > 0
      ? [
          { name: "Hosts", value: categoryCounts.host ?? 0, color: "#6e6ad5", type: "host" },
          { name: "IPs", value: categoryCounts.ip ?? 0, color: "#4cc9f0", type: "ip" },
          { name: "Services", value: categoryCounts.service ?? 0, color: "#7209b7", type: "service" },
          { name: "Technologies", value: categoryCounts.technology ?? 0, color: "#f72585", type: "technology" },
        ]
      : defaultAssetDistribution,
    [assetRows.length, categoryCounts],
  )
  
  const severitySummary = useMemo(
    () => scopedOrganizations.reduce(
      (acc, org) => {
        const issues = org.lastIssueScanResult?.issues ?? []
        issues.forEach((issue) => {
          const key = issue.severity.toLowerCase()
          if (key in acc) acc[key as keyof typeof acc] += 1
        })
        return acc
      },
      { critical: 0, high: 0, medium: 0, low: 0 },
    ),
    [scopedOrganizations],
  )

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          {/* Page Header */}
          <div className="mb-6">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold text-balance">Security Dashboard</h1>
              {selectedOrganizations.length > 0 && selectedOrganizations.length < organizations.length && (
                <div className="flex flex-wrap gap-2">
                  {selectedOrganizations.map((orgId) => {
                    const org = organizations.find((o) => o.id === orgId)
                    return org ? (
                      <Badge key={orgId} variant="secondary" className="text-sm font-medium">
                        {org.name}
                      </Badge>
                    ) : null
                  })}
                </div>
              )}
            </div>
            <p className="mt-1 text-muted-foreground">
              {selectedOrganizations.length === 0
                ? "Monitor all organizations in real-time"
                : selectedOrganizations.length === 1
                  ? `Real-time view scoped to ${organizations.find((o) => o.id === selectedOrganizations[0])?.name ?? "selected organization"}`
                  : `Real-time view scoped to ${selectedOrganizations.length} organizations`}
            </p>
          </div>

          {/* Stats Grid */}
          <div className="mb-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Link href="/assets">
              <Card className="cursor-pointer transition-all hover:border-primary/50 hover:shadow-lg">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">
                    {selectedOrganizations.length > 0 ? "Assets in scope" : "Total assets"}
                  </CardTitle>
                  <Server className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{totalAssets.toLocaleString()}</div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <TrendingUp className="h-3 w-3 text-chart-3" />
                    <span className="text-chart-3">{scopedOrganizations.length}</span>
                    <span>{scopedOrganizations.length > 1 ? "orgs selected" : "workspace in focus"}</span>
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/issues">
              <Card className="cursor-pointer transition-all hover:border-primary/50 hover:shadow-lg">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">
                    {selectedOrganizations.length > 0 ? "Critical issues" : "Open issues"}
                  </CardTitle>
                  <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{totalIssues.toLocaleString()}</div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <TrendingDown className="h-3 w-3 text-chart-3" />
                    <span className="text-chart-3">-8</span>
                    <span>{selectedOrganizations.length > 0 ? "vs last scan" : "vs last month"}</span>
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/issues?severity=medium">
              <Card className="cursor-pointer transition-all hover:border-primary/50 hover:shadow-lg">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">Risk Score</CardTitle>
                  <Shield className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{assetRows.length ? `${avgRisk}/100` : "N/A"}</div>
                  <div className="flex items-center gap-1 text-xs">
                    <Badge variant="outline" className="border-chart-4 text-chart-4">
                      {avgRisk >= 80 ? "Critical" : avgRisk >= 60 ? "High" : avgRisk >= 40 ? "Medium" : "Low"} Risk
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/issues?severity=critical">
              <Card className="cursor-pointer transition-all hover:border-primary/50 hover:shadow-lg">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">Critical Issues</CardTitle>
                  <Activity className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-destructive">3</div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <span>Requires immediate action</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </div>

          {/* Charts Row 1 */}
          <div className="mb-6 grid gap-4 lg:grid-cols-7">
            <Card className="lg:col-span-4">
              <CardHeader>
                <CardTitle>Risk Trend</CardTitle>
                <CardDescription>Issues by severity over the last 6 months</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={riskTrendData}>
                    <defs>
                      <linearGradient id="colorCritical" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorHigh" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="date" stroke="#888" />
                    <YAxis stroke="#888" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1f1f1f",
                        border: "1px solid #333",
                        borderRadius: "6px",
                      }}
                    />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="critical"
                      stackId="1"
                      stroke="#ef4444"
                      fill="url(#colorCritical)"
                      name="Critical"
                    />
                    <Area
                      type="monotone"
                      dataKey="high"
                      stackId="1"
                      stroke="#f97316"
                      fill="url(#colorHigh)"
                      name="High"
                    />
                    <Area
                      type="monotone"
                      dataKey="medium"
                      stackId="1"
                      stroke="#eab308"
                      fill="#eab30820"
                      name="Medium"
                    />
                    <Area type="monotone" dataKey="low" stackId="1" stroke="#22c55e" fill="#22c55e20" name="Low" />
                  </AreaChart>
                </ResponsiveContainer>
                <div className="mt-4 grid grid-cols-4 gap-2">
                  <Link href="/issues?severity=critical">
                    <div className="cursor-pointer rounded-lg border border-border bg-secondary/30 p-3 transition-all hover:border-destructive/50 hover:bg-destructive/10">
                      <div className="text-xs text-muted-foreground">Critical</div>
                      <div className="text-lg font-bold text-destructive">{severitySummary.critical}</div>
                    </div>
                  </Link>
                  <Link href="/issues?severity=high">
                    <div className="cursor-pointer rounded-lg border border-border bg-secondary/30 p-3 transition-all hover:border-orange-500/50 hover:bg-orange-500/10">
                      <div className="text-xs text-muted-foreground">High</div>
                      <div className="text-lg font-bold text-orange-500">{severitySummary.high}</div>
                    </div>
                  </Link>
                  <Link href="/issues?severity=medium">
                    <div className="cursor-pointer rounded-lg border border-border bg-secondary/30 p-3 transition-all hover:border-yellow-500/50 hover:bg-yellow-500/10">
                      <div className="text-xs text-muted-foreground">Medium</div>
                      <div className="text-lg font-bold text-yellow-500">{severitySummary.medium}</div>
                    </div>
                  </Link>
                  <Link href="/issues?severity=low">
                    <div className="cursor-pointer rounded-lg border border-border bg-secondary/30 p-3 transition-all hover:border-green-500/50 hover:bg-green-500/10">
                      <div className="text-xs text-muted-foreground">Low</div>
                      <div className="text-lg font-bold text-green-500">{severitySummary.low}</div>
                    </div>
                  </Link>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>Asset Distribution</CardTitle>
                <CardDescription>Assets by type</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={assetDistributionData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {assetDistributionData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1f1f1f",
                        border: "1px solid #333",
                        borderRadius: "6px",
                      }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {assetDistributionData.map((asset) => (
                    <Link key={asset.type} href={`/assets?type=${asset.type}`}>
                      <div
                        className="cursor-pointer rounded-lg border border-border bg-secondary/30 p-3 transition-all hover:border-primary/50 hover:shadow-md"
                        style={{ borderColor: `${asset.color}40` }}
                      >
                        <div className="text-xs text-muted-foreground">{asset.name}</div>
                        <div className="text-lg font-bold" style={{ color: asset.color }}>
                          {asset.value}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="mb-6 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5" />
                  Top Vulnerability Types
                </CardTitle>
                <CardDescription>Most common security issues detected</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={vulnerabilityTypes} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis type="number" stroke="#888" />
                    <YAxis dataKey="name" type="category" stroke="#888" width={120} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1f1f1f",
                        border: "1px solid #333",
                        borderRadius: "6px",
                      }}
                    />
                    <Bar dataKey="count" fill="#6e6ad5" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {vulnerabilityTypes.slice(0, 4).map((vuln) => (
                    <Link key={vuln.category} href={`/issues?category=${vuln.category}`}>
                      <div className="cursor-pointer rounded-lg border border-border bg-secondary/30 p-3 transition-all hover:border-primary/50 hover:shadow-md">
                        <div className="flex items-center justify-between">
                          <div className="text-xs text-muted-foreground">{vuln.name}</div>
                          <Badge
                            variant={
                              vuln.severity === "critical"
                                ? "destructive"
                                : vuln.severity === "high"
                                  ? "default"
                                  : "secondary"
                            }
                            className="text-xs"
                          >
                            {vuln.severity}
                          </Badge>
                        </div>
                        <div className="mt-1 text-lg font-bold text-primary">{vuln.count}</div>
                      </div>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Remediation Performance
                </CardTitle>
                <CardDescription>Mean Time to Resolve (days) & Issue Resolution</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={remediationPerformance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="month" stroke="#888" />
                    <YAxis stroke="#888" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1f1f1f",
                        border: "1px solid #333",
                        borderRadius: "6px",
                      }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="mttr" stroke="#6e6ad5" strokeWidth={2} name="MTTR (days)" />
                    <Line type="monotone" dataKey="resolved" stroke="#22c55e" strokeWidth={2} name="Resolved" />
                    <Line type="monotone" dataKey="opened" stroke="#f97316" strokeWidth={2} name="Opened" />
                  </LineChart>
                </ResponsiveContainer>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <Link href="/remediation?status=resolved">
                    <div className="cursor-pointer rounded-lg border border-border bg-secondary/30 p-3 transition-all hover:border-green-500/50 hover:bg-green-500/10">
                      <div className="text-xs text-muted-foreground">Avg MTTR</div>
                      <div className="text-lg font-bold text-green-500">6 days</div>
                    </div>
                  </Link>
                  <Link href="/remediation?status=in-progress">
                    <div className="cursor-pointer rounded-lg border border-border bg-secondary/30 p-3 transition-all hover:border-primary/50 hover:shadow-md">
                      <div className="text-xs text-muted-foreground">In Progress</div>
                      <div className="text-lg font-bold text-primary">24</div>
                    </div>
                  </Link>
                  <Link href="/remediation">
                    <div className="cursor-pointer rounded-lg border border-border bg-secondary/30 p-3 transition-all hover:border-primary/50 hover:shadow-md">
                      <div className="text-xs text-muted-foreground">Total Tasks</div>
                      <div className="text-lg font-bold">142</div>
                    </div>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="mb-6 grid gap-4 lg:grid-cols-7">
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>Asset Discovery Timeline</CardTitle>
                <CardDescription>New assets discovered vs verified (last 4 weeks)</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={assetDiscovery}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="date" stroke="#888" />
                    <YAxis stroke="#888" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1f1f1f",
                        border: "1px solid #333",
                        borderRadius: "6px",
                      }}
                    />
                    <Legend />
                    <Bar dataKey="discovered" fill="#6e6ad5" radius={[4, 4, 0, 0]} name="Discovered" />
                    <Bar dataKey="verified" fill="#22c55e" radius={[4, 4, 0, 0]} name="Verified" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Compliance Status</CardTitle>
                <CardDescription>Overall compliance health</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie
                      data={complianceStatus}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {complianceStatus.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1f1f1f",
                        border: "1px solid #333",
                        borderRadius: "6px",
                      }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-5 w-5" />
                  Geographic Distribution
                </CardTitle>
                <CardDescription>Assets by region</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {geographicData.map((geo) => (
                    <Link key={geo.region} href={`/assets?region=${geo.region.toLowerCase().replace(" ", "-")}`}>
                      <div className="cursor-pointer rounded-lg border border-border bg-secondary/30 p-3 transition-all hover:border-primary/50 hover:shadow-md">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-sm font-medium">{geo.region}</div>
                            <div className="text-xs text-muted-foreground">{geo.assets} assets</div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-bold text-primary">{geo.issues}</div>
                            <div className="text-xs text-muted-foreground">issues</div>
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Recent Changes */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Changes</CardTitle>
              <CardDescription>Latest updates to your asset inventory</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {recentChanges.map((change) => (
                  <Link key={change.id} href={`/assets/${change.id}`}>
                    <div className="flex cursor-pointer items-center justify-between rounded-lg border border-border bg-secondary/50 p-4 transition-all hover:border-primary/50 hover:bg-secondary/80">
                      <div className="flex items-center gap-4">
                        <Globe className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{change.asset}</p>
                          <p className="text-sm text-muted-foreground">{change.type}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <Badge
                          variant={
                            change.status === "new"
                              ? "default"
                              : change.status === "removed"
                                ? "destructive"
                                : "secondary"
                          }
                        >
                          {change.action}
                        </Badge>
                        <span className="text-sm text-muted-foreground">{change.time}</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
