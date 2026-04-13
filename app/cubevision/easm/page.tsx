"use client"

import { useMemo, useState } from "react"
import {
  AlertTriangle,
  Eye,
  Globe,
  Search,
  ShieldAlert,
  Sparkles,
  Zap,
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"
import { cn } from "@/lib/utils"

type AssetRow = {
  org: string
  asset: string
  type: "Hostname" | "IP" | "API" | "Certificate" | "Shadow IT"
  asn: string
  cves: number
  openPorts: number
  riskScore: number
  status: "Active" | "Unregistered"
}

type IssueRow = {
  org: string
  cveId: string
  description: string
  cvss: number
  severity: "Critical" | "High" | "Medium" | "Low"
  age: number
  asset: string
}

const orgExposure = [
  { name: "Al Rajhi Bank", totalAssets: 3847, critical: 12, high: 28, medium: 67, shadowIT: 4, openPorts: 847, riskScore: 79 },
  { name: "First Abu Dhabi Bank", totalAssets: 4102, critical: 7, high: 22, medium: 58, shadowIT: 3, openPorts: 912, riskScore: 63 },
  { name: "SABB", totalAssets: 2103, critical: 8, high: 19, medium: 44, shadowIT: 2, openPorts: 521, riskScore: 74 },
  { name: "Saudi National Bank", totalAssets: 4821, critical: 4, high: 14, medium: 52, shadowIT: 1, openPorts: 1203, riskScore: 55 },
  { name: "Emirates NBD", totalAssets: 3411, critical: 4, high: 16, medium: 44, shadowIT: 2, openPorts: 788, riskScore: 56 },
  { name: "Qatar National Bank", totalAssets: 3102, critical: 3, high: 13, medium: 48, shadowIT: 1, openPorts: 734, riskScore: 52 },
]

const issueCategoryData = [
  { name: "CVE Exposure", value: 34, color: "#f43f5e" },
  { name: "Open Ports", value: 28, color: "#f97316" },
  { name: "Exposed Services", value: 22, color: "#fbbf24" },
  { name: "SSL / TLS", value: 10, color: "#3b82f6" },
  { name: "Shadow IT", value: 6, color: "#8b5cf6" },
]

const assetRows: AssetRow[] = [
  { org: "Al Rajhi Bank", asset: "tomcat.alrajhi.com", type: "Hostname", asn: "AS2341", cves: 3, openPorts: 7, riskScore: 79, status: "Active" },
  { org: "First Abu Dhabi Bank", asset: "vpn.fab.ae", type: "API", asn: "AS4410", cves: 2, openPorts: 5, riskScore: 63, status: "Active" },
  { org: "SABB", asset: "portal.sabb.com", type: "Hostname", asn: "AS2190", cves: 2, openPorts: 4, riskScore: 74, status: "Active" },
  { org: "Saudi National Bank", asset: "185.21.14.88", type: "IP", asn: "AS5521", cves: 1, openPorts: 6, riskScore: 55, status: "Active" },
  { org: "Emirates NBD", asset: "rdp.emiratesnbd.com", type: "Hostname", asn: "AS3902", cves: 1, openPorts: 9, riskScore: 56, status: "Active" },
  { org: "Qatar National Bank", asset: "api.qnb.com", type: "Certificate", asn: "AS1021", cves: 0, openPorts: 2, riskScore: 52, status: "Active" },
  { org: "Al Rajhi Bank", asset: "45.22.18.211", type: "Shadow IT", asn: "Unknown", cves: 0, openPorts: 8, riskScore: 79, status: "Unregistered" },
  { org: "SABB", asset: "198.41.77.99", type: "Shadow IT", asn: "Unknown", cves: 0, openPorts: 6, riskScore: 74, status: "Unregistered" },
]

const issueRows: IssueRow[] = [
  {
    org: "First Abu Dhabi Bank",
    cveId: "CVE-2024-3400",
    description: "PAN-OS GlobalProtect command injection with active exploitation in the wild.",
    cvss: 10,
    severity: "Critical",
    age: 9,
    asset: "gp.fab.ae",
  },
  {
    org: "Al Rajhi Bank",
    cveId: "CVE-2024-3812",
    description: "Remote Code Execution in Apache Tomcat via crafted HTTP/2 request.",
    cvss: 9.8,
    severity: "Critical",
    age: 14,
    asset: "tomcat.alrajhi.com",
  },
  {
    org: "SABB",
    cveId: "CVE-2024-1709",
    description: "ConnectWise ScreenConnect authentication bypass on exposed support portal.",
    cvss: 10,
    severity: "Critical",
    age: 8,
    asset: "support.sabb.com",
  },
  {
    org: "Saudi National Bank",
    cveId: "CVE-2023-20198",
    description: "Cisco IOS XE privilege escalation affecting core routing infrastructure.",
    cvss: 10,
    severity: "Critical",
    age: 120,
    asset: "core-router-01",
  },
  {
    org: "Emirates NBD",
    cveId: "CVE-2024-1709",
    description: "ScreenConnect auth bypass on internet-facing support service.",
    cvss: 10,
    severity: "Critical",
    age: 12,
    asset: "support.emiratesnbd.com",
  },
  {
    org: "Qatar National Bank",
    cveId: "CVE-2024-6387",
    description: "OpenSSH regreSSHion remote vulnerability on internet-reachable SSH gateway.",
    cvss: 8.1,
    severity: "High",
    age: 18,
    asset: "ssh-gw.qnb.com.qa",
  },
  {
    org: "Al Rajhi Bank",
    cveId: "CVE-2023-46805",
    description: "Ivanti Connect Secure authentication bypass on VPN infrastructure.",
    cvss: 8.2,
    severity: "High",
    age: 89,
    asset: "vpn.alrajhi.com",
  },
  {
    org: "SABB",
    cveId: "CVE-2023-4966",
    description: "Citrix Bleed information disclosure with session token exposure risk.",
    cvss: 9.4,
    severity: "Critical",
    age: 45,
    asset: "citrix.sabb.com",
  },
]

const recentAlerts = [
  {
    org: "Al Rajhi Bank",
    message: "CVE-2024-3812 remains unpatched on exposed Tomcat infrastructure.",
    time: "14m ago",
    tone: "text-rose-500",
  },
  {
    org: "First Abu Dhabi Bank",
    message: "PAN-OS GlobalProtect exposure remains internet reachable with active exploit pressure.",
    time: "1h ago",
    tone: "text-rose-500",
  },
  {
    org: "SABB",
    message: "Shadow IT assets discovered across unregistered ASN ranges.",
    time: "3h ago",
    tone: "text-orange-500",
  },
  {
    org: "Emirates NBD",
    message: "RDP remains publicly accessible on a monitored host without expected restrictions.",
    time: "5h ago",
    tone: "text-orange-500",
  },
]

function scoreTone(score: number) {
  if (score >= 70) return "text-rose-500"
  if (score >= 50) return "text-orange-500"
  if (score >= 30) return "text-sky-500"
  return "text-emerald-500"
}

function severityTone(severity: IssueRow["severity"]) {
  if (severity === "Critical") return "border-rose-500/30 bg-rose-500/10 text-rose-500"
  if (severity === "High") return "border-orange-500/30 bg-orange-500/10 text-orange-500"
  if (severity === "Medium") return "border-sky-500/30 bg-sky-500/10 text-sky-500"
  return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
}

export default function CubeVisionEasmPage() {
  const { selectedOrganizations } = useCubeVisionUI()
  const [assetSearch, setAssetSearch] = useState("")
  const [assetType, setAssetType] = useState<string>("All")
  const [assetOrg, setAssetOrg] = useState<string>("All")
  const [issueSearch, setIssueSearch] = useState("")
  const [issueSeverity, setIssueSeverity] = useState<string>("All")
  const [issueOrg, setIssueOrg] = useState<string>("All")
  const [issueAgeRange, setIssueAgeRange] = useState<string>("All Time")

  const selectedOrgLabel = useMemo(() => {
    if (selectedOrganizations.length === 0) return "All organizations"
    if (selectedOrganizations.length === 1) return "1 organization selected"
    return `${selectedOrganizations.length} organizations selected`
  }, [selectedOrganizations])

  const totals = useMemo(() => {
    const totalAssets = orgExposure.reduce((sum, row) => sum + row.totalAssets, 0)
    const critical = orgExposure.reduce((sum, row) => sum + row.critical, 0)
    const high = orgExposure.reduce((sum, row) => sum + row.high, 0)
    const medium = orgExposure.reduce((sum, row) => sum + row.medium, 0)
    const shadowIT = orgExposure.reduce((sum, row) => sum + row.shadowIT, 0)
    const openPorts = orgExposure.reduce((sum, row) => sum + row.openPorts, 0)
    return { totalAssets, critical, high, medium, shadowIT, openPorts }
  }, [])

  const severityChartData = useMemo(
    () =>
      orgExposure.map((row) => ({
        name: row.name.split(" ").slice(0, 2).join(" "),
        critical: row.critical,
        high: row.high,
        medium: row.medium,
      })),
    [],
  )

  const filteredAssets = useMemo(() => {
    return assetRows.filter((row) => {
      if (assetType !== "All" && row.type !== assetType) return false
      if (assetOrg !== "All" && row.org !== assetOrg) return false
      if (assetSearch.trim()) {
        const query = assetSearch.toLowerCase()
        return (
          row.org.toLowerCase().includes(query) ||
          row.asset.toLowerCase().includes(query) ||
          row.type.toLowerCase().includes(query)
        )
      }
      return true
    })
  }, [assetOrg, assetSearch, assetType])

  const filteredIssues = useMemo(() => {
    return issueRows.filter((row) => {
      if (issueSeverity !== "All" && row.severity !== issueSeverity) return false
      if (issueOrg !== "All" && row.org !== issueOrg) return false
      if (issueAgeRange !== "All Time") {
        const maxAge = issueAgeRange === "Last 7 Days" ? 7 : issueAgeRange === "Last 14 Days" ? 14 : 30
        if (row.age > maxAge) return false
      }
      if (issueSearch.trim()) {
        const query = issueSearch.toLowerCase()
        return (
          row.org.toLowerCase().includes(query) ||
          row.cveId.toLowerCase().includes(query) ||
          row.description.toLowerCase().includes(query)
        )
      }
      return true
    })
  }, [issueAgeRange, issueOrg, issueSearch, issueSeverity])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5">
              <Globe className="h-3.5 w-3.5" />
              Attack Surface
            </Badge>
            <Badge variant="outline">{selectedOrgLabel}</Badge>
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">Attack Surface</h1>
            <p className="text-sm text-muted-foreground">
              External asset inventory, exposure monitoring, vulnerabilities, and shadow IT across the active collection.
            </p>
          </div>
        </div>
        <Card className="max-w-md border-primary/20 bg-primary/5">
          <CardContent className="flex items-start gap-3 p-4">
            <div className="mt-0.5 rounded-lg bg-primary/15 p-2 text-primary">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">CubeAI Surface Summary</p>
              <p className="text-xs leading-5 text-muted-foreground">
                Critical CVE exposure and shadow IT remain the most urgent attack surface concerns in the active
                collection, with exposed remote services increasing the overall remediation priority.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="assets">Assets</TabsTrigger>
          <TabsTrigger value="issues">Issues &amp; CVEs</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Card className="border-border/70">
              <CardContent className="p-5">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-sky-500/10 p-2 text-sky-500">
                    <Globe className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Assets</p>
                    <p className="mt-1 text-3xl font-bold text-sky-500">{totals.totalAssets.toLocaleString()}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-rose-500/10 p-2 text-rose-500">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Critical Issues</p>
                    <p className="mt-1 text-3xl font-bold text-rose-500">{totals.critical}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-violet-500/10 p-2 text-violet-500">
                    <Eye className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Shadow IT</p>
                    <p className="mt-1 text-3xl font-bold text-violet-500">{totals.shadowIT}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-orange-500/10 p-2 text-orange-500">
                    <Zap className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Open Ports</p>
                    <p className="mt-1 text-3xl font-bold text-orange-500">{totals.openPorts.toLocaleString()}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Issue Categories</CardTitle>
                <CardDescription>Primary exposure sources across the active attack surface</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4 lg:flex-row lg:items-center">
                <div className="h-[220px] w-full max-w-[220px] shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={issueCategoryData} dataKey="value" innerRadius={52} outerRadius={84} paddingAngle={3}>
                        {issueCategoryData.map((item) => (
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
                  {issueCategoryData.map((item) => (
                    <div key={item.name} className="flex items-center gap-3">
                      <span className="h-3 w-3 rounded-sm" style={{ background: item.color }} />
                      <span className="flex-1 text-sm text-muted-foreground">{item.name}</span>
                      <span className="text-sm font-semibold text-foreground">{item.value}%</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">CVE Exposure by Organization</CardTitle>
                <CardDescription>Critical, high, and medium issues across the monitored set</CardDescription>
              </CardHeader>
              <CardContent className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={severityChartData} margin={{ left: -10, right: 10, top: 10 }}>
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
                    <Bar dataKey="medium" stackId="a" fill="#3b82f6" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Recent EASM Alerts</CardTitle>
                <CardDescription>Newest exposure and vulnerability signals from the collection</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {recentAlerts.map((alert) => (
                  <div key={`${alert.org}-${alert.time}`} className="rounded-xl border bg-muted/20 p-3">
                    <div className="mb-2 flex items-center gap-2">
                      <span className={`text-sm font-medium ${alert.tone}`}>{alert.org}</span>
                      <span className="ml-auto text-xs text-muted-foreground">{alert.time}</span>
                    </div>
                    <p className="text-sm text-foreground">{alert.message}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Organizations</CardTitle>
                <CardDescription>Attack surface exposure across monitored organizations</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {orgExposure.map((row) => (
                  <div key={row.name} className="rounded-xl border bg-muted/20 p-3">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{row.name}</p>
                        <p className="text-xs text-muted-foreground">{row.totalAssets.toLocaleString()} total assets</p>
                      </div>
                      <span className={`text-lg font-bold ${scoreTone(row.riskScore)}`}>{row.riskScore}</span>
                    </div>
                    <div className="mb-3 h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${row.riskScore}%` }} />
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-center">
                      <div className="rounded-md border bg-background/70 p-2">
                        <div className="text-sm font-semibold text-rose-500">{row.critical}</div>
                        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Critical</div>
                      </div>
                      <div className="rounded-md border bg-background/70 p-2">
                        <div className="text-sm font-semibold text-orange-500">{row.high}</div>
                        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">High</div>
                      </div>
                      <div className="rounded-md border bg-background/70 p-2">
                        <div className="text-sm font-semibold text-violet-500">{row.shadowIT}</div>
                        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Shadow IT</div>
                      </div>
                      <div className="rounded-md border bg-background/70 p-2">
                        <div className="text-sm font-semibold text-sky-500">{row.openPorts}</div>
                        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Ports</div>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="assets" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Asset Rows</p>
                <p className="mt-2 text-3xl font-bold text-foreground">{assetRows.length}</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Hostnames</p>
                <p className="mt-2 text-3xl font-bold text-sky-500">
                  {assetRows.filter((row) => row.type === "Hostname").length}
                </p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Open Ports</p>
                <p className="mt-2 text-3xl font-bold text-orange-500">{assetRows.reduce((sum, row) => sum + row.openPorts, 0)}</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Shadow IT</p>
                <p className="mt-2 text-3xl font-bold text-violet-500">
                  {assetRows.filter((row) => row.type === "Shadow IT").length}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="border-border/70">
            <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
              <div className="relative min-w-[260px] flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={assetSearch} onChange={(event) => setAssetSearch(event.target.value)} className="pl-9" placeholder="Search assets..." />
              </div>
              <Select value={assetOrg} onValueChange={setAssetOrg}>
                <SelectTrigger className="w-full lg:w-[220px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Orgs</SelectItem>
                  {orgExposure.map((row) => (
                    <SelectItem key={row.name} value={row.name}>
                      {row.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={assetType} onValueChange={setAssetType}>
                <SelectTrigger className="w-full lg:w-[220px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Types</SelectItem>
                  <SelectItem value="Hostname">Hostname</SelectItem>
                  <SelectItem value="IP">IP</SelectItem>
                  <SelectItem value="API">API</SelectItem>
                  <SelectItem value="Certificate">Certificate</SelectItem>
                  <SelectItem value="Shadow IT">Shadow IT</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Asset Inventory</CardTitle>
              <CardDescription>{filteredAssets.length} matching assets across the active collection</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Organization</TableHead>
                    <TableHead>Asset</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>ASN</TableHead>
                    <TableHead>CVEs</TableHead>
                    <TableHead>Open Ports</TableHead>
                    <TableHead>Risk Score</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAssets.map((row) => (
                    <TableRow key={`${row.org}-${row.asset}`}>
                      <TableCell className="font-medium">{row.org}</TableCell>
                      <TableCell className="font-mono text-xs">{row.asset}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={row.type === "Shadow IT" ? "border-violet-500/30 bg-violet-500/10 text-violet-500" : ""}>
                          {row.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{row.asn}</TableCell>
                      <TableCell className={row.cves > 0 ? "font-semibold text-rose-500" : "text-muted-foreground"}>{row.cves > 0 ? row.cves : "—"}</TableCell>
                      <TableCell className={row.openPorts > 5 ? "font-semibold text-orange-500" : ""}>{row.openPorts}</TableCell>
                      <TableCell className={cn("font-semibold", scoreTone(row.riskScore))}>{row.riskScore}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={row.status === "Active" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500" : "border-orange-500/30 bg-orange-500/10 text-orange-500"}>
                          {row.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="issues" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Total Issues</p>
                <p className="mt-2 text-3xl font-bold text-foreground">{issueRows.length}</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Critical</p>
                <p className="mt-2 text-3xl font-bold text-rose-500">{issueRows.filter((row) => row.severity === "Critical").length}</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">High</p>
                <p className="mt-2 text-3xl font-bold text-orange-500">{issueRows.filter((row) => row.severity === "High").length}</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Medium</p>
                <p className="mt-2 text-3xl font-bold text-sky-500">{issueRows.filter((row) => row.severity === "Medium").length}</p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardContent className="p-5">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Low</p>
                <p className="mt-2 text-3xl font-bold text-emerald-500">{issueRows.filter((row) => row.severity === "Low").length}</p>
              </CardContent>
            </Card>
          </div>

          <Card className="border-border/70">
            <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
              <div className="relative min-w-[260px] flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={issueSearch} onChange={(event) => setIssueSearch(event.target.value)} className="pl-9" placeholder="Search issues or CVEs..." />
              </div>
              <Select value={issueOrg} onValueChange={setIssueOrg}>
                <SelectTrigger className="w-full lg:w-[220px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Orgs</SelectItem>
                  {orgExposure.map((row) => (
                    <SelectItem key={row.name} value={row.name}>
                      {row.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={issueSeverity} onValueChange={setIssueSeverity}>
                <SelectTrigger className="w-full lg:w-[180px]">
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
              <Select value={issueAgeRange} onValueChange={setIssueAgeRange}>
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
              <CardTitle className="text-base">Issues &amp; CVEs</CardTitle>
              <CardDescription>{filteredIssues.length} issues currently match the active filters</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Organization</TableHead>
                    <TableHead>CVE ID</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>CVSS</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Age</TableHead>
                    <TableHead>Asset</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredIssues.map((row) => (
                    <TableRow key={`${row.org}-${row.cveId}-${row.asset}`}>
                      <TableCell className="font-medium">{row.org}</TableCell>
                      <TableCell className="font-mono text-xs text-sky-500">{row.cveId}</TableCell>
                      <TableCell className="max-w-[420px] whitespace-normal text-sm text-foreground">{row.description}</TableCell>
                      <TableCell className="font-semibold text-foreground">{row.cvss}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={severityTone(row.severity)}>
                          {row.severity}
                        </Badge>
                      </TableCell>
                      <TableCell className={row.age > 30 ? "font-semibold text-rose-500" : row.age > 14 ? "font-semibold text-orange-500" : "text-muted-foreground"}>
                        {row.age}d
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{row.asset}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-primary/5">
            <CardContent className="flex items-start gap-3 p-4">
              <div className="rounded-lg bg-primary/15 p-2 text-primary">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Recommended action</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  Prioritize the critical PAN-OS, Tomcat, and ScreenConnect exposures first, then address shadow IT and
                  persistent internet-facing remote services that keep the collection’s attack surface elevated.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
