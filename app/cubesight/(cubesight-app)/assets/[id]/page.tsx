"use client"

import { useEffect, useState } from "react"
import { useParams, useSearchParams } from "next/navigation"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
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
import { useAssets } from "@/hooks/use-assets"
import { useRouter } from "next/navigation"

type AssetType =
  | "domains"
  | "hosts"
  | "ips"
  | "portsServices"
  | "certificates"
  | "webAssets"
  | "technologies"
  | "dns"
  | "bins"
  | "executives"
  | "thirdPartyWebsites"
  | "social"

export default function AssetDetailPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const router = useRouter()
  const assetId = params?.id as string
  const assetTypeFromQuery = searchParams.get("type") as AssetType | null
  const [assetType, setAssetType] = useState<AssetType>(assetTypeFromQuery || "domains")
  const [asset, setAsset] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Get the getOne method from useAssets hook
  const { getOne } = useAssets({
    assetType,
    enabled: false, // Don't auto-fetch, only use getOne method
  })

  // Fetch single asset by ID
  useEffect(() => {
    const fetchAsset = async () => {
      if (!assetId || !assetType) {
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setError(null)
      try {
        const assetData = await getOne(parseInt(assetId))
        if (assetData) {
          setAsset(assetData)
        } else {
          setError("Asset not found")
          setAsset(null)
        }
      } catch (err: any) {
        setError(err.message || "Failed to load asset")
        setAsset(null)
      } finally {
        setIsLoading(false)
      }
    }

    fetchAsset()
  }, [assetId, assetType, getOne])

  const formatDate = (dateString: string | null | undefined): string => {
    if (!dateString) return "-"
    try {
      const date = new Date(dateString)
      if (isNaN(date.getTime())) return dateString // Return original if invalid date
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    } catch {
      return dateString
    }
  }

  const getRiskColor = (score: number) => {
    if (score >= 80) return "text-chart-5"
    if (score >= 60) return "text-chart-4"
    if (score >= 40) return "text-chart-4"
    return "text-chart-3"
  }

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "critical":
        return (
          <Badge variant="outline" className="border-chart-5/40 bg-chart-5/15 text-chart-5">
            Critical
          </Badge>
        )
      case "high":
        return (
          <Badge variant="outline" className="border-chart-5/40 bg-chart-5/10 text-chart-5">
            High
          </Badge>
        )
      case "medium":
        return (
          <Badge variant="outline" className="border-chart-4/40 bg-chart-4/10 text-chart-4">
            Medium
          </Badge>
        )
      case "low":
        return (
          <Badge variant="outline" className="border-primary/40 bg-primary/10 text-primary">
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
      <Badge variant="outline" className="border-chart-4/40 text-chart-4">
        Unmanaged
      </Badge>
    )
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="flex min-h-screen">
        <NavSidebar />
        <div className="md:ml-64 flex-1 w-full">
          <TopHeader />
          <main className="p-4 sm:p-6">
            <Link href="/cubesight/assets">
              <Button variant="ghost" className="mb-4">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Assets
              </Button>
            </Link>
            <div className="space-y-4">
              <Skeleton className="h-12 w-64" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
          </main>
        </div>
      </div>
    )
  }

  // Error state
  if (error || !asset) {
    return (
      <div className="flex min-h-screen">
        <NavSidebar />
        <div className="md:ml-64 flex-1 w-full">
          <TopHeader />
          <main className="p-4 sm:p-6">
            <Link href="/cubesight/assets">
              <Button variant="ghost" className="mb-4">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Assets
              </Button>
            </Link>
            <Card>
              <CardContent className="p-6 text-center">
                <AlertTriangle className="h-12 w-12 text-chart-5 mx-auto mb-4" />
                <h2 className="text-2xl font-bold mb-2">Asset Not Found</h2>
                <p className="text-muted-foreground mb-4">{error || "The requested asset could not be found."}</p>
                <Button onClick={() => router.push("/cubesight/assets")}>Return to Assets</Button>
              </CardContent>
            </Card>
          </main>
        </div>
      </div>
    )
  }

  // Extract data from API response (handle different response structures)
  const assetData = {
    id: asset.id?.toString() || assetId,
    name: asset.name || asset.domain || asset.hostname || asset.ip || "Unknown Asset",
    domain: asset.domain || asset.name || "",
    ip: asset.ip || asset.ip_address || "",
    type: asset.type || assetType,
    technology: asset.technology || asset.stack || "",
    tags: Array.isArray(asset.tags) ? asset.tags : (asset.tags ? [asset.tags] : []),
    owner: asset.owner || asset.organization?.name || "",
    firstSeen: asset.firstSeen || asset.first_seen || asset.createdAt || "",
    lastSeen: asset.lastSeen || asset.last_seen || asset.updatedAt || "",
    lastScanned: asset.lastScanned || asset.last_scanned || asset.scanDate || "",
    riskScore: asset.riskScore || asset.risk_score || asset.risk || 0,
    status: asset.status || "unmanaged",
    criticality: asset.criticality || asset.risk || "medium",
    description: asset.description || asset.notes || "",
    ports: Array.isArray(asset.ports) ? asset.ports : (asset.port ? [{ port: asset.port, protocol: asset.protocol || "", status: asset.status || "open", service: asset.service || "" }] : []),
    ssl: asset.ssl || asset.certificate || {
      issuer: asset.issuer || "",
      validFrom: asset.validFrom || asset.valid_from || "",
      validTo: asset.validTo || asset.valid_to || "",
      algorithm: asset.algorithm || "",
      tlsVersion: asset.tlsVersion || asset.tls_version || "",
      status: asset.certificateStatus || "unknown",
    },
    technologies: Array.isArray(asset.technologies) ? asset.technologies : [],
    dns: Array.isArray(asset.dns) ? asset.dns : (asset.dnsRecords ? asset.dnsRecords : []),
    issues: Array.isArray(asset.issues) ? asset.issues : [],
    history: Array.isArray(asset.history) ? asset.history : [],
  }

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          {/* Back Button */}
          <Link href="/cubesight/assets">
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
              <Link href={`/assets/${assetId}/edit?type=${assetType}`}>
                <Button variant="outline" size="icon">
                  <Edit className="h-4 w-4" />
                </Button>
              </Link>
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
                <AlertTriangle className="h-8 w-8 text-chart-4" />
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
                        variant="outline"
                        className={
                          assetData.criticality === "critical" || assetData.criticality === "high"
                            ? "border-chart-5/40 bg-chart-5/15 text-chart-5"
                            : assetData.criticality === "medium"
                              ? "border-chart-4/40 bg-chart-4/15 text-chart-4"
                              : "border-primary/40 bg-primary/15 text-primary"
                        }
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
                      <span className="font-medium">{formatDate(assetData.firstSeen)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Last Seen</span>
                      <span className="font-medium">{formatDate(assetData.lastSeen)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Last Scanned</span>
                      <span className="font-medium">{formatDate(assetData.lastScanned)}</span>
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
                      {assetData.issues.length > 0 ? (
                        assetData.issues.map((issue: any, index: number) => (
                          <TableRow key={issue.id || `issue-${index}`}>
                            <TableCell className="font-mono text-sm">{issue.id || `ISS-${index + 1}`}</TableCell>
                            <TableCell className="font-medium">{issue.title || issue.name || "Unknown Issue"}</TableCell>
                            <TableCell>{getSeverityBadge(issue.severity || issue.level || "medium")}</TableCell>
                            <TableCell>
                              <span className={`font-semibold ${getRiskColor(issue.riskScore || issue.risk_score || 0)}`}>
                                {issue.riskScore || issue.risk_score || 0}
                              </span>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={issue.status === "in-progress" ? "default" : "outline"}
                                className={issue.status === "in-progress" ? "bg-primary" : ""}
                              >
                                {issue.status || "open"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm">{issue.dateFound || issue.date_found || issue.createdAt || ""}</TableCell>
                            <TableCell>
                              {issue.id && (
                                <Link href={`/issues/${issue.id}`}>
                                  <Button variant="ghost" size="sm">
                                    View Details
                                  </Button>
                                </Link>
                              )}
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                            No issues found
                          </TableCell>
                        </TableRow>
                      )}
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
                      {assetData.technologies.length > 0 ? (
                        assetData.technologies.map((tech: any, index: number) => (
                          <TableRow key={tech.name || `tech-${index}`}>
                            <TableCell className="font-medium">{tech.name || tech.technology || "Unknown"}</TableCell>
                            <TableCell className="font-mono text-sm">{tech.version || tech.tech_version || "-"}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{tech.category || tech.type || "Other"}</Badge>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                            No technologies detected
                          </TableCell>
                        </TableRow>
                      )}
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
                      {assetData.ports.length > 0 ? (
                        assetData.ports.map((port: any, index: number) => (
                          <TableRow key={port.port || `port-${index}`}>
                            <TableCell className="font-mono font-semibold">{port.port || port.port_number || "-"}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{port.protocol || port.protocol_type || "TCP"}</Badge>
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
                                {port.status || "unknown"}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-medium">{port.service || port.service_name || "-"}</TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                            No ports information available
                          </TableCell>
                        </TableRow>
                      )}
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
                      {assetData.dns.length > 0 ? (
                        assetData.dns.map((record: any, index: number) => (
                          <TableRow key={record.type ? `${record.type}-${index}` : `dns-${index}`}>
                            <TableCell>
                              <Badge variant="outline">{record.type || record.record_type || "A"}</Badge>
                            </TableCell>
                            <TableCell className="font-mono text-sm">{record.value || record.record_value || "-"}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{record.ttl ? `${record.ttl}s` : "-"}</TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                            No DNS records available
                          </TableCell>
                        </TableRow>
                      )}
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
                    {assetData.history.length > 0 ? (
                      assetData.history.map((entry: any, index: number) => (
                        <div key={entry.date ? `${entry.date}-${index}` : `history-${index}`} className="flex items-center gap-4 border-l-2 border-primary pl-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium">{entry.date || entry.createdAt || entry.timestamp || ""}</span>
                              <Badge
                                variant="outline"
                                className={
                                  (entry.riskScore || entry.risk_score || 0) >= 80
                                    ? "border-chart-5/40 text-chart-5"
                                    : (entry.riskScore || entry.risk_score || 0) >= 60
                                      ? "border-chart-4/40 text-chart-4"
                                      : (entry.riskScore || entry.risk_score || 0) >= 40
                                        ? "border-chart-4/40 text-chart-4"
                                        : "border-chart-3 text-chart-3"
                                }
                              >
                                Score: {entry.riskScore || entry.risk_score || 0}
                              </Badge>
                            </div>
                            <p className="mt-1 text-sm text-muted-foreground">{entry.event || entry.description || entry.message || "No description"}</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center text-muted-foreground py-8">
                        No history available
                      </div>
                    )}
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
