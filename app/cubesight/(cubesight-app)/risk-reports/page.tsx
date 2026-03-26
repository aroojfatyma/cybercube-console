"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Download, FileText, TrendingDown, TrendingUp } from "lucide-react"
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "@/components/charts/dynamic-charts"

const vulnerabilityTrendData = [
  { month: "Jan", new: 42, resolved: 28, net: 14 },
  { month: "Feb", new: 38, resolved: 35, net: 3 },
  { month: "Mar", new: 45, resolved: 32, net: 13 },
  { month: "Apr", new: 35, resolved: 42, net: -7 },
  { month: "May", new: 28, resolved: 48, net: -20 },
  { month: "Jun", new: 22, resolved: 52, net: -30 },
]

const assetTypeData = [
  { name: "Web Applications", value: 45, color: "#6e6ad5" },
  { name: "APIs", value: 32, color: "#4cc9f0" },
  { name: "Domains", value: 28, color: "#7209b7" },
  { name: "Cloud Services", value: 18, color: "#f72585" },
  { name: "CDNs", value: 12, color: "#4361ee" },
]

const technologyBreakdownData = [
  { tech: "Node.js", count: 42 },
  { tech: "React", count: 38 },
  { tech: "PostgreSQL", count: 28 },
  { tech: "Nginx", count: 35 },
  { tech: "Docker", count: 32 },
  { tech: "Redis", count: 25 },
]

const complianceData = [
  { framework: "SOC 2", status: "compliant", score: 95, lastAudit: "2024-05-15" },
  { framework: "ISO 27001", status: "compliant", score: 92, lastAudit: "2024-04-20" },
  { framework: "PCI DSS", status: "needs-work", score: 78, lastAudit: "2024-06-01" },
  { framework: "GDPR", status: "compliant", score: 88, lastAudit: "2024-05-10" },
]

export default function ReportsPage() {
  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          {/* Page Header */}
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-balance">Reports & Analytics</h1>
              <p className="mt-1 text-muted-foreground">Comprehensive security metrics and insights</p>
            </div>
            <div className="flex gap-2">
              <Select defaultValue="30d">
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Time Range" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7d">Last 7 Days</SelectItem>
                  <SelectItem value="30d">Last 30 Days</SelectItem>
                  <SelectItem value="90d">Last 90 Days</SelectItem>
                  <SelectItem value="1y">Last Year</SelectItem>
                </SelectContent>
              </Select>
              <Button>
                <Download className="mr-2 h-4 w-4" />
                Export PDF
              </Button>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="mb-6 grid gap-4 md:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Issues Resolved</p>
                    <p className="text-2xl font-bold">156</p>
                    <div className="mt-1 flex items-center gap-1 text-xs">
                      <TrendingUp className="h-3 w-3 text-chart-3" />
                      <span className="text-chart-3">+24%</span>
                      <span className="text-muted-foreground">vs last month</span>
                    </div>
                  </div>
                  <FileText className="h-8 w-8 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Avg Resolution Time</p>
                    <p className="text-2xl font-bold">4.2d</p>
                    <div className="mt-1 flex items-center gap-1 text-xs">
                      <TrendingDown className="h-3 w-3 text-chart-3" />
                      <span className="text-chart-3">-18%</span>
                      <span className="text-muted-foreground">vs last month</span>
                    </div>
                  </div>
                  <FileText className="h-8 w-8 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">New Assets</p>
                    <p className="text-2xl font-bold">23</p>
                    <div className="mt-1 flex items-center gap-1 text-xs">
                      <TrendingUp className="h-3 w-3 text-chart-3" />
                      <span className="text-chart-3">+12</span>
                      <span className="text-muted-foreground">this month</span>
                    </div>
                  </div>
                  <FileText className="h-8 w-8 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Coverage Rate</p>
                    <p className="text-2xl font-bold">94%</p>
                    <div className="mt-1 flex items-center gap-1 text-xs">
                      <TrendingUp className="h-3 w-3 text-chart-3" />
                      <span className="text-chart-3">+3%</span>
                      <span className="text-muted-foreground">vs last month</span>
                    </div>
                  </div>
                  <FileText className="h-8 w-8 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Charts Row 1 */}
          <div className="mb-6 grid gap-4 lg:grid-cols-7">
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Vulnerability Trend & Remediation</CardTitle>
                <CardDescription>New vs resolved issues over time</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={vulnerabilityTrendData}>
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
                    <Line type="monotone" dataKey="new" stroke="#ef4444" strokeWidth={2} name="New Issues" />
                    <Line type="monotone" dataKey="resolved" stroke="#22c55e" strokeWidth={2} name="Resolved" />
                    <Line type="monotone" dataKey="net" stroke="#6e6ad5" strokeWidth={2} name="Net Change" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Asset Distribution</CardTitle>
                <CardDescription>By asset type</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={assetTypeData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {assetTypeData.map((entry, index) => (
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
          </div>

          {/* Charts Row 2 */}
          <div className="mb-6 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Technology Stack Distribution</CardTitle>
                <CardDescription>Most common technologies across assets</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={technologyBreakdownData} layout="horizontal">
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis type="number" stroke="#888" />
                    <YAxis dataKey="tech" type="category" stroke="#888" width={100} />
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
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Compliance Status</CardTitle>
                <CardDescription>Framework compliance scores and audit dates</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {complianceData.map((item) => (
                    <div
                      key={item.framework}
                      className="flex items-center justify-between rounded-lg border border-border p-4"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <h4 className="font-semibold">{item.framework}</h4>
                          <Badge
                            variant={item.status === "compliant" ? "outline" : "destructive"}
                            className={item.status === "compliant" ? "border-chart-3 text-chart-3" : ""}
                          >
                            {item.status === "compliant" ? "Compliant" : "Needs Work"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">Last audit: {item.lastAudit}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-primary">{item.score}%</div>
                        <p className="text-xs text-muted-foreground">Compliance</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Export Options */}
          <Card>
            <CardHeader>
              <CardTitle>Export Reports</CardTitle>
              <CardDescription>Generate and download custom reports</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <Button variant="outline" className="h-auto flex-col items-start gap-2 p-4 bg-transparent">
                  <FileText className="h-5 w-5" />
                  <div className="text-left">
                    <p className="font-semibold">Executive Summary</p>
                    <p className="text-xs text-muted-foreground">High-level overview for leadership</p>
                  </div>
                </Button>
                <Button variant="outline" className="h-auto flex-col items-start gap-2 p-4 bg-transparent">
                  <FileText className="h-5 w-5" />
                  <div className="text-left">
                    <p className="font-semibold">Technical Report</p>
                    <p className="text-xs text-muted-foreground">Detailed findings and remediation</p>
                  </div>
                </Button>
                <Button variant="outline" className="h-auto flex-col items-start gap-2 p-4 bg-transparent">
                  <FileText className="h-5 w-5" />
                  <div className="text-left">
                    <p className="font-semibold">Compliance Report</p>
                    <p className="text-xs text-muted-foreground">Framework adherence status</p>
                  </div>
                </Button>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
