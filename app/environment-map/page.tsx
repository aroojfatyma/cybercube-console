"use client"

import dynamic from "next/dynamic"
import { useEffect, useMemo, useRef, useState } from "react"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useOrganizations } from "@/hooks/use-organizations"
import { collectAssetRows } from "@/lib/asset-utils"
import type { AssetListRow } from "@/types/assets"
import type { ForceGraphMethods } from "react-force-graph-2d"
import { Activity, Layers, Map as MapIcon, Search, SlidersHorizontal } from "lucide-react"

const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), { ssr: false })

type NodeType = "asset" | "ip" | "service" | "technology" | "environment" | "cloud"
type EnvironmentType = "production" | "staging" | "testing" | "unknown"

type GraphNode = {
  id: string
  label: string
  type: NodeType
  color: string
  size: number
  severity?: string
  environment?: EnvironmentType
  riskScore?: number
  metadata?: Record<string, any>
}

type GraphLink = {
  source: string
  target: string
  type: string
  color: string
}

const severityPalette = {
  Critical: "#f87171",
  High: "#fb923c",
  Medium: "#fbbf24",
  Low: "#34d399",
}

const environmentColors: Record<EnvironmentType, string> = {
  production: "#fb7185",
  staging: "#facc15",
  testing: "#4ade80",
  unknown: "#94a3b8",
}

const layoutModes = [
  { value: "force", label: "Force Graph" },
  { value: "environment", label: "Environment Clusters" },
  { value: "technology", label: "Technology Clusters" },
]

export default function EnvironmentMapPage() {
  const graphRef = useRef<ForceGraphMethods | undefined>(undefined)
  const containerRef = useRef<HTMLDivElement>(null)
  const [graphSize, setGraphSize] = useState({ width: 0, height: 0 })
  const { organizations, selectedOrganization } = useOrganizations()
  const scopedOrganizations = selectedOrganization ? [selectedOrganization] : organizations
  const assetRows = useMemo(() => collectAssetRows(scopedOrganizations).filter((row) => row.category === "host"), [
    scopedOrganizations,
  ])

  const [severityFilter, setSeverityFilter] = useState<"all" | "Critical" | "High" | "Medium" | "Low">("all")
  const [environmentFilter, setEnvironmentFilter] = useState<EnvironmentType | "all">("all")
  const [cloudFilter, setCloudFilter] = useState<string>("all")
  const [techFilter, setTechFilter] = useState<string>("all")
  const [typeFilter, setTypeFilter] = useState<NodeType | "all">("all")
  const [layoutMode, setLayoutMode] = useState<typeof layoutModes[number]["value"]>("force")
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null)

  const { nodes, links, technologies, cloudProviders, environments, environmentCounts } = useMemo(() => {
    const graph = buildGraphData(assetRows)
    const counts: Record<EnvironmentType, number> = { production: 0, staging: 0, testing: 0, unknown: 0 }
    assetRows.forEach((row) => {
      const env = inferEnvironment(row.name)
      counts[env] = (counts[env] ?? 0) + 1
    })
    return { ...graph, environmentCounts: counts }
  }, [assetRows])

  const filteredGraph = useMemo(() => {
    const assetNodes = nodes.filter((node) => node.type === "asset")
    const severityActive = severityFilter !== "all"
    const environmentActive = environmentFilter !== "all"
    const typeActive = typeFilter !== "all"
    const cloudActive = cloudFilter !== "all"
    const techActive = techFilter !== "all"

    const matchesAssetFilters = (node: GraphNode) => {
      if (node.type !== "asset") return true
      if (severityActive && node.severity !== severityFilter) return false
      if (environmentActive && node.environment !== environmentFilter) return false
      if (cloudActive) {
        const clouds: string[] = node.metadata?.cloudProviders ?? []
        if (!clouds.includes(cloudFilter)) return false
      }
      if (techActive) {
        const techs: string[] = node.metadata?.technologies ?? []
        if (!techs.includes(techFilter)) return false
      }
      return true
    }

    const activeAssetIds = new Set(
      assetNodes.filter(matchesAssetFilters).map((node) => node.id),
    )
    if (activeAssetIds.size === 0) {
      assetNodes.forEach((node) => activeAssetIds.add(node.id))
    }

    const nodeById = new Map(nodes.map((node) => [node.id, { ...node }]))
    const filteredLinks = links.filter((link) => {
      const source = typeof link.source === "string" ? link.source : ""
      const target = typeof link.target === "string" ? link.target : ""
      return activeAssetIds.has(source) || activeAssetIds.has(target)
    })

    const allowedNodeIds = new Set<string>()
    filteredLinks.forEach((link) => {
      const source = link.source as string
      const target = link.target as string
      const sourceNode = nodeById.get(source)
      const targetNode = nodeById.get(target)
      if (sourceNode && (!typeActive || sourceNode.type === typeFilter || sourceNode.type === "asset")) {
        allowedNodeIds.add(source)
      }
      if (targetNode && (!typeActive || targetNode.type === typeFilter || targetNode.type === "asset")) {
        allowedNodeIds.add(target)
      }
    })

    const filteredNodes = [...nodeById.values()].filter((node) => allowedNodeIds.has(node.id))

    return { nodes: filteredNodes, links: filteredLinks }
  }, [nodes, links, severityFilter, environmentFilter, cloudFilter, techFilter, typeFilter])

  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    const updateSize = () => {
      const { width, height } = element.getBoundingClientRect()
      setGraphSize({ width, height })
    }
    updateSize()
    const observer = new ResizeObserver(() => updateSize())
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const graph = graphRef.current
    if (!graph || typeof (graph as any).d3AlphaTarget !== "function") return
    if (layoutMode === "force") {
      filteredGraph.nodes.forEach((node: any) => {
        delete node.fx
        delete node.fy
      })
      ;(graph as any).d3AlphaTarget(0.3)
      ;(graph as any).d3ReheatSimulation()
    } else {
      const clusters =
        layoutMode === "environment"
          ? ENVIRONMENT_POSITIONS
          : buildTechnologyClusters(filteredGraph.nodes as GraphNode[])
      filteredGraph.nodes.forEach((node: any) => {
        if (node.type === "environment" && clusters[node.id]) {
          node.fx = clusters[node.id].x
          node.fy = clusters[node.id].y
        } else if (node.type === "technology" && layoutMode === "technology" && clusters[node.label]) {
          node.fx = clusters[node.label].x
          node.fy = clusters[node.label].y
        } else if (node.type === "asset" && layoutMode === "environment") {
          const envKey = node.environment ?? "unknown"
          if (clusters[envKey]) {
            node.fx = clusters[envKey].x + Math.random() * 80 - 40
            node.fy = clusters[envKey].y + Math.random() * 80 - 40
          }
        } else {
          delete node.fx
          delete node.fy
        }
      })
      ;(graph as any).d3AlphaTarget(0.3)
      ;(graph as any).d3ReheatSimulation()
    }
  }, [layoutMode, filteredGraph])

  const handleSearch = () => {
    const term = searchTerm.trim().toLowerCase()
    if (!term) return
    const node = filteredGraph.nodes.find((n) => n.label.toLowerCase().includes(term))
    if (node && graphRef.current) {
      graphRef.current.centerAt((node as any).x ?? 0, (node as any).y ?? 0, 800)
      graphRef.current.zoom(3, 800)
      setSelectedNode(node as GraphNode)
    }
  }

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-balance">Environment &amp; Technology Map</h1>
              <p className="mt-1 text-muted-foreground">
                Interactive network of your assets, technologies, cloud providers, and environments.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Select value={layoutMode} onValueChange={(value) => setLayoutMode(value as typeof layoutMode)}>
                <SelectTrigger className="w-[220px]">
                  <MapIcon className="mr-2 h-4 w-4" />
                  <SelectValue placeholder="Layout mode" />
                </SelectTrigger>
                <SelectContent>
                  {layoutModes.map((mode) => (
                    <SelectItem key={mode.value} value={mode.value}>
                      {mode.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex items-center gap-2">
                <Input
                  placeholder="Search nodes..."
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  className="w-56"
                />
                <Button variant="outline" size="icon" onClick={handleSearch}>
                  <Search className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          <div className="mb-4 grid gap-4 xl:grid-cols-[1fr,320px]">
            <Card className="bg-background/60 border-border/80">
              <CardHeader className="flex flex-col gap-4">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <SlidersHorizontal className="h-4 w-4" />
                  Filters
                </CardTitle>
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                  <Select value={severityFilter} onValueChange={(value) => setSeverityFilter(value as typeof severityFilter)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Severity" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Severity: All</SelectItem>
                      <SelectItem value="Critical">Critical</SelectItem>
                      <SelectItem value="High">High</SelectItem>
                      <SelectItem value="Medium">Medium</SelectItem>
                      <SelectItem value="Low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={environmentFilter} onValueChange={(value) => setEnvironmentFilter(value as EnvironmentType | "all")}>
                    <SelectTrigger>
                      <SelectValue placeholder="Environment" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Environment: All</SelectItem>
                      {environments.map((env) => (
                        <SelectItem key={env} value={env}>
                          {env.charAt(0).toUpperCase() + env.slice(1)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={cloudFilter} onValueChange={setCloudFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder="Cloud Provider" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Cloud: All</SelectItem>
                      {cloudProviders.map((provider) => (
                        <SelectItem key={provider} value={provider}>
                          {provider}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={techFilter} onValueChange={setTechFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder="Technology" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Technology: All</SelectItem>
                      {technologies.map((tech) => (
                        <SelectItem key={tech} value={tech}>
                          {tech}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={typeFilter} onValueChange={(value) => setTypeFilter(value as NodeType | "all")}>
                    <SelectTrigger>
                      <SelectValue placeholder="Node Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Node Type: All</SelectItem>
                      <SelectItem value="asset">Asset</SelectItem>
                      <SelectItem value="ip">IP</SelectItem>
                      <SelectItem value="service">Service</SelectItem>
                      <SelectItem value="technology">Technology</SelectItem>
                      <SelectItem value="environment">Environment</SelectItem>
                      <SelectItem value="cloud">Cloud</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
            </Card>

            <Card className="bg-card/60 border-border/70">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Layers className="h-4 w-4" />
                  Environment Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm">
                  {environments.map((env) => (
                    <div key={env} className="flex items-center justify-between rounded-md border border-border/70 px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: environmentColors[env] }} />
                        <span className="capitalize text-muted-foreground">{env}</span>
                      </div>
                      <span className="font-semibold">{environmentCounts[env as EnvironmentType] ?? 0}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1fr,340px]">
            <Card className="relative h-[720px] overflow-hidden border-border/60 bg-background">
              <CardContent ref={containerRef} className="h-full w-full p-0">
                {filteredGraph.nodes.length === 0 ? (
                  <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
                    No nodes match the current filters. Run an asset scan or adjust filters to see the graph.
                  </div>
                ) : (
                  <ForceGraph2D
                    ref={graphRef as any}
                    width={graphSize.width}
                    height={graphSize.height}
                    graphData={filteredGraph as any}
                    nodeRelSize={6}
                    backgroundColor="#030712"
                    linkColor={(link: any) => link.color}
                    linkWidth={(link: any) => (link.type === "risky" ? 2 : 1)}
                    linkDirectionalParticles={(link: any) => (link.type === "risky" ? 2 : 0)}
                    linkDirectionalParticleSpeed={0.004}
                    nodeColor={(node: any) => node.color}
                    nodeLabel={(node: any) => `${node.label} (${node.type})`}
                    onNodeClick={(node: any) => setSelectedNode(node)}
                    onNodeDragEnd={(node: any) => {
                      node.fx = node.x
                      node.fy = node.y
                    }}
                    nodeCanvasObject={(node: any, ctx, globalScale) => {
                      const label = node.label
                      const fontSize = 12 / globalScale
                      ctx.beginPath()
                      ctx.arc(node.x, node.y, node.size || 4, 0, 2 * Math.PI, false)
                      ctx.fillStyle = node.color
                      ctx.fill()
                      if (node.severity) {
                        ctx.strokeStyle = severityPalette[node.severity as keyof typeof severityPalette] || "#6e6ad5"
                        ctx.lineWidth = 2
                        ctx.stroke()
                      }
                      ctx.font = `${fontSize}px Sans-Serif`
                      ctx.textAlign = "center"
                      ctx.fillStyle = "#fff"
                      ctx.fillText(label, node.x, node.y + (node.size || 4) + fontSize)
                    }}
                  />
                )}
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/70">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-4 w-4" />
                  Node Details
                </CardTitle>
              </CardHeader>
              <CardContent>
                {selectedNode ? (
                  <ScrollArea className="h-[660px] pr-4">
                    <NodeDetails node={selectedNode} />
                  </ScrollArea>
                ) : (
                  <p className="text-sm text-muted-foreground">Click a node to view detailed metadata.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  )
}

function buildGraphData(assetRows: AssetListRow[]) {
  const nodes = new Map<string, GraphNode>()
  const links: GraphLink[] = []
  const technologies = new Set<string>()
  const cloudProviders = new Set<string>()
  const environments = new Set<EnvironmentType>(["production", "staging", "testing", "unknown"])

  assetRows.forEach((row) => {
    const env = inferEnvironment(row.name)
    const severity = getSeverity(row.riskScore)
    const assetId = `asset-${row.id}`
    const assetNode: GraphNode = {
      id: assetId,
      label: row.name,
      type: "asset",
      color: "#6e6ad5",
      size: 8,
      severity,
      environment: env,
      riskScore: row.riskScore,
      metadata: {
        ...row.detail,
        technologies: extractTechnologies(row),
        riskScore: row.riskScore,
        cloudProviders: collectCloudProviders(row),
        tags: row.tags,
        status: row.status,
        owner: row.owner,
        lastSeen: row.lastSeen,
      },
    }
    nodes.set(assetId, assetNode)

    const environmentId = `env-${env}`
    if (!nodes.has(environmentId)) {
      nodes.set(environmentId, {
        id: environmentId,
        label: env.charAt(0).toUpperCase() + env.slice(1),
        type: "environment",
        color: environmentColors[env],
        size: 10,
        environment: env,
      })
    }
    links.push({
      source: assetId,
      target: environmentId,
      type: "environment",
      color: environmentColors[env],
    })

    const subdomain = row.detail.subdomain
    subdomain.ips.forEach((ip, idx) => {
      const ipId = `ip-${row.id}-${idx}`
      if (!nodes.has(ipId)) {
        nodes.set(ipId, {
          id: ipId,
          label: ip,
          type: "ip",
          color: "#4cc9f0",
          size: 6,
          metadata: { ip, services: subdomain.services.length },
        })
      }
      links.push({ source: assetId, target: ipId, type: "ip", color: "#4cc9f0" })
    })

    subdomain.services.forEach((service, index) => {
      const svcId = `svc-${row.id}-${service.port}-${index}`
      if (!nodes.has(svcId)) {
        nodes.set(svcId, {
          id: svcId,
          label: `${service.service ?? "Service"}:${service.port}`,
          type: "service",
          color: "#f97316",
          size: 5,
          metadata: service,
        })
      }
      links.push({
        source: assetId,
        target: svcId,
        type: "service",
        color: service.port === 22 || service.port === 3389 ? "#f87171" : "#f97316",
      })
    })

    extractTechnologies(row).forEach((tech) => {
      const techId = `tech-${tech}`
      technologies.add(tech)
      if (!nodes.has(techId)) {
        nodes.set(techId, {
          id: techId,
          label: tech,
          type: "technology",
          color: "#38bdf8",
          size: 5,
        })
      }
      links.push({ source: assetId, target: techId, type: "technology", color: "#38bdf8" })
    })

    collectCloudProviders(row).forEach((provider) => {
      cloudProviders.add(provider)
      const providerId = `cloud-${provider}`
      if (!nodes.has(providerId)) {
        nodes.set(providerId, {
          id: providerId,
          label: provider,
          type: "cloud",
          color: CLOUD_COLORS[provider] ?? "#f97316",
          size: 7,
        })
      }
      links.push({ source: assetId, target: providerId, type: "cloud", color: CLOUD_COLORS[provider] ?? "#f97316" })
    })

    subdomain.issues.forEach((issue) => {
      links.push({
        source: assetId,
        target: environmentId,
        type: "risky",
        color: severityPalette[issue.severity as keyof typeof severityPalette] ?? "#f87171",
      })
    })
  })

  return {
    nodes: [...nodes.values()],
    links,
    technologies: [...technologies],
    cloudProviders: [...cloudProviders],
    environments: Array.from(new Set([...environments])),
  }
}

function extractTechnologies(row: AssetListRow) {
  const list = new Set<string>()
  if (row.detail?.subdomain?.services) {
    row.detail.subdomain.services.forEach((svc: any) => {
      svc.http?.technologies?.forEach((tech: string) => list.add(tech))
      if (svc.service) list.add(svc.service.toUpperCase())
      if (svc.http?.framework) list.add(svc.http.framework)
    })
  }
  return [...list]
}

function mapCloudProvider(type: string): string {
  const lower = type.toLowerCase()
  if (lower.includes("aws") || lower.includes("amazon")) return "AWS"
  if (lower.includes("azure") || lower.includes("microsoft")) return "Azure"
  if (lower.includes("gcp") || lower.includes("google")) return "GCP"
  if (lower.includes("cloudflare")) return "Cloudflare"
  if (lower.includes("digitalocean")) return "DigitalOcean"
  if (lower.includes("linode")) return "Linode"
  if (lower.includes("vultr")) return "Vultr"
  return type
}

function collectCloudProviders(row: AssetListRow) {
  const providers = new Set<string>()
  row.detail?.subdomain?.cloudExposures?.forEach((exposure: any) => {
    providers.add(mapCloudProvider(exposure.type))
  })
  if (row.technology.toLowerCase().includes("cloudflare")) providers.add("Cloudflare")
  if (row.technology.toLowerCase().includes("aws")) providers.add("AWS")
  if (row.technology.toLowerCase().includes("azure")) providers.add("Azure")
  if (row.technology.toLowerCase().includes("gcp")) providers.add("GCP")
  return [...providers]
}

const CLOUD_COLORS: Record<string, string> = {
  Cloudflare: "#f97316",
  AWS: "#fbbf24",
  Azure: "#3b82f6",
  GCP: "#f87171",
}

function inferEnvironment(name: string): EnvironmentType {
  const lower = name.toLowerCase()
  if (lower.includes("prod")) return "production"
  if (lower.includes("staging") || lower.includes("stage")) return "staging"
  if (lower.includes("test") || lower.includes("dev")) return "testing"
  return "unknown"
}

function getSeverity(riskScore?: number) {
  if (riskScore === undefined) return "Medium"
  if (riskScore >= 80) return "Critical"
  if (riskScore >= 60) return "High"
  if (riskScore >= 40) return "Medium"
  return "Low"
}

const ENVIRONMENT_POSITIONS: Record<string, { x: number; y: number }> = {
  "env-production": { x: -200, y: -150 },
  "env-staging": { x: 0, y: 150 },
  "env-testing": { x: 200, y: -150 },
  "env-unknown": { x: 0, y: 0 },
}

function buildTechnologyClusters(nodes: GraphNode[]) {
  const clusters: Record<string, { x: number; y: number }> = {}
  let idx = 0
  nodes
    .filter((node) => node.type === "technology")
    .forEach((node) => {
      clusters[node.label] = {
        x: Math.cos(idx) * 200,
        y: Math.sin(idx) * 200,
      }
      idx += Math.PI / 4
    })
  return clusters
}

function NodeDetails({ node }: { node: GraphNode }) {
  return (
    <div className="space-y-4 text-sm">
      <div>
        <p className="text-xs uppercase text-muted-foreground">Node</p>
        <h3 className="text-xl font-semibold">{node.label}</h3>
        <Badge variant="outline" className="mt-1 capitalize">
          {node.type}
        </Badge>
      </div>
      {node.severity && (
        <div className="rounded-md border border-border/70 p-3">
          <p className="text-xs uppercase text-muted-foreground">Severity</p>
          <p className="text-lg font-semibold" style={{ color: severityPalette[node.severity as keyof typeof severityPalette] }}>
            {node.severity}
          </p>
        </div>
      )}
      {node.environment && (
        <div className="rounded-md border border-border/70 p-3">
          <p className="text-xs uppercase text-muted-foreground">Environment</p>
          <p className="text-lg font-semibold capitalize">{node.environment}</p>
        </div>
      )}
      {node.metadata && (
        <div className="space-y-3">
          {Object.entries(node.metadata).map(([key, value]) => {
            if (value === undefined || value === null || value.length === 0) return null
            return (
              <div key={key} className="rounded-md border border-border/50 p-3">
                <p className="text-xs uppercase text-muted-foreground">{key}</p>
                <p className="text-sm text-foreground">{formatValue(value)}</p>
              </div>
            )
          })}
        </div>
      )}
      {node.type === "asset" && (
        <Button asChild className="w-full">
          <a href={`/assets/${encodeURIComponent(node.label)}`} target="_blank" rel="noreferrer">
            View Asset Details
          </a>
        </Button>
      )}
    </div>
  )
}

function formatValue(value: any) {
  if (Array.isArray(value)) {
    return value.length ? value.join(", ") : "—"
  }
  if (typeof value === "object") {
    return JSON.stringify(value, null, 2)
  }
  return value?.toString() ?? "—"
}
