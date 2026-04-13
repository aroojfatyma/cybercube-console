"use client"

import { useMemo } from "react"
import { Network } from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"
import { cn } from "@/lib/utils"

const entityMatrix = [
  { name: "Al Rajhi Bank", country: "Saudi Arabia", cubesight: 79, cubex: 74, cubeintel: 82, composite: 80, risk: "High" },
  { name: "SABB", country: "Saudi Arabia", cubesight: 74, cubex: 68, cubeintel: 74, composite: 72, risk: "High" },
  { name: "First Abu Dhabi Bank", country: "UAE", cubesight: 63, cubex: 56, cubeintel: 68, composite: 64, risk: "High" },
  { name: "Emirates NBD", country: "UAE", cubesight: 56, cubex: 52, cubeintel: 61, composite: 58, risk: "Medium" },
  { name: "Qatar National Bank", country: "Qatar", cubesight: 52, cubex: 48, cubeintel: 49, composite: 50, risk: "Medium" },
  { name: "Saudi National Bank", country: "Saudi Arabia", cubesight: 55, cubex: 46, cubeintel: 58, composite: 54, risk: "Medium" },
]

const sharedThreats = [
  {
    type: "Threat Actor",
    indicator: "APT29 (Cozy Bear)",
    entities: ["SABB", "First Abu Dhabi Bank", "Riyad Bank"],
    platforms: ["CubeIntel"],
    severity: "Critical",
    details:
      "Spear-phishing activity is showing overlap across multiple monitored banks, with shared lure patterns and executive targeting behavior.",
  },
  {
    type: "C2 Infrastructure",
    indicator: "185.220.101.47",
    entities: ["Al Rajhi Bank", "First Abu Dhabi Bank"],
    platforms: ["CubeIntel", "CubeX"],
    severity: "Critical",
    details:
      "The same infrastructure appears in both phishing and actor-linked telemetry, increasing confidence in campaign linkage.",
  },
  {
    type: "Phishing Kit",
    indicator: "GCC Banking Phishing Kit v3",
    entities: ["Al Rajhi Bank", "SABB", "Emirates NBD"],
    platforms: ["CubeX"],
    severity: "High",
    details:
      "Template, code fingerprint, and reuse patterns indicate a shared operator or tooling family across multiple campaigns.",
  },
  {
    type: "CVE",
    indicator: "CVE-2024-3812",
    entities: ["Al Rajhi Bank", "SABB"],
    platforms: ["CubeSight"],
    severity: "Critical",
    details:
      "The same critical exposure persists on internet-facing assets across multiple entities with a similar remediation lag.",
  },
]

const correlatedFindings = [
  {
    title: "Phishing domain co-hosted with actor-linked infrastructure",
    description:
      "Signals from brand abuse and threat intel point to overlapping attacker infrastructure, supporting a single active campaign hypothesis.",
    entity: "Al Rajhi Bank",
    platforms: ["CubeX", "CubeIntel"],
    severity: "Critical",
  },
  {
    title: "Credential exposure plus active phishing increases account takeover risk",
    description:
      "Leaked employee or customer credentials combined with live phishing creates a more direct path to compromise and fraud escalation.",
    entity: "SABB",
    platforms: ["CubeX", "CubeIntel"],
    severity: "Critical",
  },
  {
    title: "Unpatched high-risk exposure overlaps with actor targeting",
    description:
      "Attack surface findings and actor targeting context together increase the probability of imminent exploitation.",
    entity: "First Abu Dhabi Bank",
    platforms: ["CubeSight", "CubeIntel"],
    severity: "Critical",
  },
]

const sectorData = [
  { sector: "Banking", avg: 58 },
  { sector: "Energy", avg: 71 },
  { sector: "Government", avg: 44 },
  { sector: "Healthcare", avg: 47 },
  { sector: "Telecom", avg: 42 },
  { sector: "Insurance", avg: 31 },
]

const geoData = [
  { name: "Al Rajhi Bank", x: 25, y: 58, risk: 82, country: "KSA" },
  { name: "SABB", x: 28, y: 55, risk: 71, country: "KSA" },
  { name: "Saudi National Bank", x: 22, y: 52, risk: 58, country: "KSA" },
  { name: "Riyad Bank", x: 31, y: 57, risk: 44, country: "KSA" },
  { name: "Gulf International Bank", x: 51, y: 63, risk: 61, country: "BH" },
  { name: "Qatar National Bank", x: 62, y: 55, risk: 55, country: "QA" },
  { name: "First Abu Dhabi Bank", x: 74, y: 47, risk: 67, country: "UAE" },
  { name: "Emirates NBD", x: 80, y: 43, risk: 59, country: "UAE" },
]

function scoreTone(score: number) {
  if (score >= 70) return "text-rose-500"
  if (score >= 50) return "text-orange-500"
  if (score >= 30) return "text-sky-500"
  return "text-emerald-500"
}

function riskBadge(level: string) {
  if (level === "High") return "border-rose-500/30 bg-rose-500/10 text-rose-500"
  if (level === "Medium") return "border-orange-500/30 bg-orange-500/10 text-orange-500"
  return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
}

function mapDotColor(score: number) {
  if (score >= 70) return "#f43f5e"
  if (score >= 50) return "#f97316"
  return "#3b82f6"
}

export default function CubeVisionCorrelationPage() {
  const { selectedOrganizations } = useCubeVisionUI()

  const selectedOrgLabel = useMemo(() => {
    if (selectedOrganizations.length === 0) return "All organizations"
    if (selectedOrganizations.length === 1) return "1 organization selected"
    return `${selectedOrganizations.length} organizations selected`
  }, [selectedOrganizations])

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="gap-1.5">
            <Network className="h-3.5 w-3.5" />
            Correlation
          </Badge>
          <Badge variant="outline">{selectedOrgLabel}</Badge>
        </div>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">Correlation View</h1>
          <p className="text-sm text-muted-foreground">
            Cross-entity and cross-platform signal overlap across attack surface, brand, and threat intelligence.
          </p>
        </div>
      </div>

      <Card className="border-border/70">
        <CardHeader>
          <CardTitle className="text-base">Entity Risk Correlation Matrix</CardTitle>
          <CardDescription>Risk overlap across the three signal layers</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Entity</TableHead>
                <TableHead>Country</TableHead>
                <TableHead>CubeSight</TableHead>
                <TableHead>CubeX</TableHead>
                <TableHead>CubeIntel</TableHead>
                <TableHead>Composite</TableHead>
                <TableHead>Risk</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entityMatrix.map((entity) => (
                <TableRow key={entity.name}>
                  <TableCell className="font-medium">{entity.name}</TableCell>
                  <TableCell className="text-muted-foreground">{entity.country}</TableCell>
                  <TableCell className={cn("font-semibold", scoreTone(entity.cubesight))}>{entity.cubesight}</TableCell>
                  <TableCell className={cn("font-semibold", scoreTone(entity.cubex))}>{entity.cubex}</TableCell>
                  <TableCell className={cn("font-semibold", scoreTone(entity.cubeintel))}>{entity.cubeintel}</TableCell>
                  <TableCell className={cn("font-semibold", scoreTone(entity.composite))}>{entity.composite}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={riskBadge(entity.risk)}>
                      {entity.risk}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <Card className="border-border/70">
          <CardHeader>
            <CardTitle className="text-base">Shared Threat Indicators</CardTitle>
            <CardDescription>{sharedThreats.length} signals appearing across multiple entities or platforms</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {sharedThreats.map((item) => (
              <div key={item.indicator} className="rounded-xl border bg-muted/20 p-4">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{item.type}</Badge>
                  <Badge
                    variant="outline"
                    className={
                      item.severity === "Critical"
                        ? "border-rose-500/30 bg-rose-500/10 text-rose-500"
                        : "border-orange-500/30 bg-orange-500/10 text-orange-500"
                    }
                  >
                    {item.severity}
                  </Badge>
                </div>
                <p className="font-mono text-sm text-foreground">{item.indicator}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {item.entities.map((entity) => (
                    <Badge key={entity} variant="secondary">
                      {entity}
                    </Badge>
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {item.platforms.map((platform) => (
                    <Badge key={platform} variant="outline">
                      {platform}
                    </Badge>
                  ))}
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{item.details}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Correlated Findings</CardTitle>
              <CardDescription>Cross-platform observations with elevated analyst value</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {correlatedFindings.map((finding) => (
                <div key={finding.title} className="rounded-xl border-l-4 border-rose-500 bg-muted/20 p-4">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    {finding.platforms.map((platform) => (
                      <Badge key={platform} variant="outline">
                        {platform}
                      </Badge>
                    ))}
                    <span className="text-sm text-muted-foreground">{finding.entity}</span>
                  </div>
                  <p className="text-sm font-semibold text-foreground">{finding.title}</p>
                  <p className="mt-2 text-sm text-muted-foreground">{finding.description}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Sector Risk Comparison</CardTitle>
              <CardDescription>Average sector-level risk comparison for context</CardDescription>
            </CardHeader>
            <CardContent className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sectorData} margin={{ left: -10, right: 10, top: 10 }}>
                  <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="sector" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 10,
                    }}
                  />
                  <Bar dataKey="avg" radius={[4, 4, 0, 0]}>
                    {sectorData.map((entry) => (
                      <Cell key={entry.sector} fill={mapDotColor(entry.avg)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="border-border/70">
        <CardHeader>
          <CardTitle className="text-base">Geographic Risk Distribution</CardTitle>
          <CardDescription>Regional map approximation of correlated risk concentration</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative h-[320px] overflow-hidden rounded-xl border bg-muted/10">
            <svg viewBox="0 0 100 80" className="absolute inset-0 h-full w-full opacity-20">
              <path d="M20,30 L45,25 L55,45 L50,65 L25,70 L15,55 Z" fill="none" stroke="currentColor" strokeWidth="0.4" />
              <path d="M68,40 L85,35 L90,50 L80,58 L68,55 Z" fill="none" stroke="currentColor" strokeWidth="0.4" />
              <path d="M44,30 L52,28 L54,38 L45,40 Z" fill="none" stroke="currentColor" strokeWidth="0.4" />
              <ellipse cx="52" cy="55" rx="2" ry="3" fill="none" stroke="currentColor" strokeWidth="0.4" />
              <path d="M60,48 L65,46 L66,57 L60,60 Z" fill="none" stroke="currentColor" strokeWidth="0.4" />
              <path d="M82,55 L92,48 L95,65 L88,72 L80,70 Z" fill="none" stroke="currentColor" strokeWidth="0.4" />
            </svg>

            {geoData.map((point) => (
              <div
                key={point.name}
                title={`${point.name} · ${point.risk}`}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: `${point.x}%`,
                  top: `${point.y}%`,
                  width: `${12 + point.risk / 10}px`,
                  height: `${12 + point.risk / 10}px`,
                  background: mapDotColor(point.risk),
                  boxShadow: `0 0 16px ${mapDotColor(point.risk)}`,
                  opacity: 0.85,
                }}
              />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
