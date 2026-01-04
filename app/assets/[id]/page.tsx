import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Separator } from "@/components/ui/separator"
import {
  ArrowLeft,
  Globe,
  Server,
  Shield,
  AlertTriangle,
  Clock,
  User,
  Edit,
  Trash,
  Download,
  ExternalLink,
  Lock,
  CheckCircle2,
} from "lucide-react"
import Link from "next/link"

// Mock data - in real app, fetch based on params.id
const assetData = {
  id: "1",
  name: "api.company.com",
  domain: "company.com",
  ip: "192.168.1.45",
  type: "API",
  technology: "Node.js, Express",
  tags: ["Production", "Critical"],
  owner: "Platform Team",
  firstSeen: "2024-01-15",
  lastSeen: "2 mins ago",
  lastScanned: "2024-06-05 14:30:00",
  riskScore: 85,
  status: "managed",
  criticality: "high",
  description: "Primary REST API endpoint for the company's main product platform",
  ports: [
    { port: 80, protocol: "HTTP", status: "open", service: "nginx" },
    { port: 443, protocol: "HTTPS", status: "open", service: "nginx" },
    { port: 22, protocol: "SSH", status: "filtered", service: "OpenSSH 8.2" },
  ],
  ssl: {
    issuer: "Let's Encrypt",
    validFrom: "2024-03-15",
    validTo: "2024-09-15",
    algorithm: "RSA 2048",
    tlsVersion: "TLS 1.3",
    status: "valid",
  },
  technologies: [
    { name: "Node.js", version: "18.16.0", category: "Runtime" },
    { name: "Express", version: "4.18.2", category: "Framework" },
    { name: "PostgreSQL", version: "15.2", category: "Database" },
    { name: "Redis", version: "7.0.8", category: "Cache" },
    { name: "nginx", version: "1.24.0", category: "Web Server" },
  ],
  dns: [
    { type: "A", value: "192.168.1.45", ttl: 3600 },
    { type: "AAAA", value: "2001:db8::1", ttl: 3600 },
    { type: "MX", value: "mail.company.com", ttl: 3600 },
  ],
  issues: [
    {
      id: "ISS-002",
      title: "SQL Injection Vulnerability",
      severity: "critical",
      riskScore: 92,
      status: "in-progress",
      dateFound: "2024-06-02",
    },
    {
      id: "ISS-004",
      title: "Weak TLS Configuration",
      severity: "high",
      riskScore: 78,
      status: "open",
      dateFound: "2024-05-20",
    },
  ],
  history: [
    { date: "2024-06-05", riskScore: 85, event: "Scan completed" },
    { date: "2024-06-02", riskScore: 92, event: "Critical vulnerability detected" },
    { date: "2024-05-20", riskScore: 78, event: "TLS configuration issue found" },
    { date: "2024-05-01", riskScore: 45, event: "Regular scan - no issues" },
    { date: "2024-04-15", riskScore: 42, event: "Technology stack updated" },
  ],
}

export default async function AssetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const getRiskColor = (score: number) => {
    if (score >= 80) return "text-destructive"
    if (score >= 60) return "text-orange-500"
    if (score >= 40) return "text-yellow-500"
    return "text-chart-3"
  }

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "critical":
        return <Badge variant="destructive">Critical</Badge>
      case "high":
        return <Badge className="bg-orange-500 text-white hover:bg-orange-600">High</Badge>
      case "medium":
        return <Badge className="bg-yellow-500 text-black hover:bg-yellow-600">Medium</Badge>
      case "low":
        return (
          <Badge variant="outline" className="border-chart-3 text-chart-3">
            Low
          </Badge>
        )
      default:
        return <Badge variant="outline">{severity}</Badge>
    }
  }

  const getStatusBadge = (status: string) => {
    return status === "managed" ? (
      <Badge variant="outline" className="border-chart-3 text-chart-3">
        Managed
      </Badge>
    ) : (
      <Badge variant="outline" className="border-orange-500 text-orange-500">
        Unmanaged
      </Badge>
    )
  }

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          {/* Back Button */}
          <Link href="/assets">
            <Button variant="ghost" className="mb-4">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Assets
            </Button>
          </Link>

          {/* Header */}
          <div className="mb-6 flex items-start justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <Server className="h-6 w-6 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-3xl font-bold">{assetData.name}</h1>
                  <ExternalLink className="h-5 w-5 text-muted-foreground" />
                </div>
                <p className="mt-1 text-muted-foreground">{assetData.description}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {assetData.tags.map((tag) => (
                    <Badge key={tag} variant="outline">
                      {tag}
                    </Badge>
                  ))}
                  {getStatusBadge(assetData.status)}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="icon">
                <Download className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon">
                <Edit className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon">
                <Trash className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Key Metrics */}
          <div className="mb-6 grid gap-4 md:grid-cols-4">
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Risk Score</p>
                  <p className={`text-2xl font-bold ${getRiskColor(assetData.riskScore)}`}>{assetData.riskScore}</p>
                </div>
                <Shield className={`h-8 w-8 ${getRiskColor(assetData.riskScore)}`} />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Open Issues</p>
                  <p className="text-2xl font-bold">{assetData.issues.length}</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-orange-500" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Last Scanned</p>
                  <p className="text-sm font-medium">{assetData.lastScanned}</p>
                </div>
                <Clock className="h-8 w-8 text-primary" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Owner</p>
                  <p className="text-sm font-medium">{assetData.owner}</p>
                </div>
                <User className="h-8 w-8 text-muted-foreground" />
              </CardContent>
            </Card>
          </div>

          {/* Detailed Information Tabs */}
          <Tabs defaultValue="overview" className="space-y-4">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="issues">Issues ({assetData.issues.length})</TabsTrigger>
              <TabsTrigger value="technologies">Technologies</TabsTrigger>
              <TabsTrigger value="network">Network & Ports</TabsTrigger>
              <TabsTrigger value="ssl">SSL/TLS</TabsTrigger>
              <TabsTrigger value="dns">DNS Records</TabsTrigger>
              <TabsTrigger value="history">Risk History</TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Globe className="h-5 w-5" />
                      Basic Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Domain</span>
                      <span className="font-medium">{assetData.domain}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">IP Address</span>
                      <span className="font-mono text-sm">{assetData.ip}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Type</span>
                      <span className="font-medium">{assetData.type}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Criticality</span>
                      <Badge
                        className={
                          assetData.criticality === "high"
                            ? "bg-orange-500 text-white"
                            : assetData.criticality === "critical"
                              ? ""
                              : "bg-yellow-500 text-black"
                        }
                        variant={assetData.criticality === "critical" ? "destructive" : "default"}
                      >
                        {assetData.criticality}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Clock className="h-5 w-5" />
                      Discovery Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">First Seen</span>
                      <span className="font-medium">{assetData.firstSeen}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Last Seen</span>
                      <span className="font-medium">{assetData.lastSeen}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Last Scanned</span>
                      <span className="font-medium">{assetData.lastScanned}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Owner</span>
                      <span className="font-medium">{assetData.owner}</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Issues Tab */}
            <TabsContent value="issues" className="space-y-4">
              <Card>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Issue ID</TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead>Severity</TableHead>
                        <TableHead>Risk Score</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Date Found</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {assetData.issues.map((issue) => (
                        <TableRow key={issue.id}>
                          <TableCell className="font-mono text-sm">{issue.id}</TableCell>
                          <TableCell className="font-medium">{issue.title}</TableCell>
                          <TableCell>{getSeverityBadge(issue.severity)}</TableCell>
                          <TableCell>
                            <span className={`font-semibold ${getRiskColor(issue.riskScore)}`}>{issue.riskScore}</span>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={issue.status === "in-progress" ? "default" : "outline"}
                              className={issue.status === "in-progress" ? "bg-primary" : ""}
                            >
                              {issue.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm">{issue.dateFound}</TableCell>
                          <TableCell>
                            <Link href={`/issues/${issue.id}`}>
                              <Button variant="ghost" size="sm">
                                View Details
                              </Button>
                            </Link>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Technologies Tab */}
            <TabsContent value="technologies" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Detected Technologies</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Technology</TableHead>
                        <TableHead>Version</TableHead>
                        <TableHead>Category</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {assetData.technologies.map((tech) => (
                        <TableRow key={tech.name}>
                          <TableCell className="font-medium">{tech.name}</TableCell>
                          <TableCell className="font-mono text-sm">{tech.version}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{tech.category}</Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Network & Ports Tab */}
            <TabsContent value="network" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Open Ports & Services</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Port</TableHead>
                        <TableHead>Protocol</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Service</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {assetData.ports.map((port) => (
                        <TableRow key={port.port}>
                          <TableCell className="font-mono font-semibold">{port.port}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{port.protocol}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={port.status === "open" ? "default" : "outline"}
                              className={
                                port.status === "open"
                                  ? "bg-chart-3 text-white"
                                  : "border-muted-foreground text-muted-foreground"
                              }
                            >
                              {port.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-medium">{port.service}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            {/* SSL/TLS Tab */}
            <TabsContent value="ssl" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Lock className="h-5 w-5" />
                    SSL/TLS Certificate Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between rounded-lg border border-chart-3 bg-chart-3/10 p-4">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-5 w-5 text-chart-3" />
                      <span className="font-medium">Certificate is Valid</span>
                    </div>
                    <Badge variant="outline" className="border-chart-3 text-chart-3">
                      {assetData.ssl.status}
                    </Badge>
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Issuer</span>
                    <span className="font-medium">{assetData.ssl.issuer}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Valid From</span>
                    <span className="font-medium">{assetData.ssl.validFrom}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Valid To</span>
                    <span className="font-medium">{assetData.ssl.validTo}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Algorithm</span>
                    <span className="font-mono text-sm">{assetData.ssl.algorithm}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">TLS Version</span>
                    <Badge variant="outline" className="border-chart-3 text-chart-3">
                      {assetData.ssl.tlsVersion}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* DNS Tab */}
            <TabsContent value="dns" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>DNS Records</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Type</TableHead>
                        <TableHead>Value</TableHead>
                        <TableHead>TTL</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {assetData.dns.map((record, index) => (
                        <TableRow key={index}>
                          <TableCell>
                            <Badge variant="outline">{record.type}</Badge>
                          </TableCell>
                          <TableCell className="font-mono text-sm">{record.value}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{record.ttl}s</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            {/* History Tab */}
            <TabsContent value="history" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Risk Score History</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {assetData.history.map((entry, index) => (
                      <div key={index} className="flex items-center gap-4 border-l-2 border-primary pl-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">{entry.date}</span>
                            <Badge
                              variant="outline"
                              className={
                                entry.riskScore >= 80
                                  ? "border-destructive text-destructive"
                                  : entry.riskScore >= 60
                                    ? "border-orange-500 text-orange-500"
                                    : entry.riskScore >= 40
                                      ? "border-yellow-500 text-yellow-500"
                                      : "border-chart-3 text-chart-3"
                              }
                            >
                              Score: {entry.riskScore}
                            </Badge>
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">{entry.event}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </main>
      </div>
    </div>
  )
}
