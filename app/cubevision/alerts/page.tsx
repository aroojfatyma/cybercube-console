"use client"

import { useMemo, useState } from "react"
import { Check, ChevronDown, Eye, Filter, Search } from "lucide-react"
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
import { useCubeVisionUI } from "@/hooks/use-cubevision-ui"
import { cn } from "@/lib/utils"

type Platform = "CubeSight" | "CubeX" | "CubeIntel"
type Severity = "Critical" | "High" | "Medium" | "Low"
type AlertStatus = "New" | "Acknowledged" | "Resolved"

type AlertRecord = {
  id: string
  entityName: string
  collection: string
  platform: Platform
  severity: Severity
  description: string
  timestamp: string
  status: AlertStatus
  details: string
}

const initialAlerts: AlertRecord[] = [
  {
    id: "a1",
    entityName: "Al Rajhi Bank",
    collection: "GCC Banking Sector Q2 2026",
    platform: "CubeX",
    severity: "Critical",
    description: "Phishing domain alrajhi-secure.com remains active and harvesting credentials.",
    timestamp: "2026-03-16T10:42:00Z",
    status: "New",
    details: "A live phishing page continues to mimic the banking login flow and shows telemetry consistent with credential capture.",
  },
  {
    id: "a2",
    entityName: "SABB",
    collection: "GCC Banking Sector Q2 2026",
    platform: "CubeSight",
    severity: "Critical",
    description: "CVE-2024-3812 remains unpatched on exposed Apache Tomcat assets.",
    timestamp: "2026-03-16T10:39:00Z",
    status: "New",
    details: "Multiple internet-facing assets remain vulnerable with public exploit availability and prolonged exposure.",
  },
  {
    id: "a3",
    entityName: "First Abu Dhabi Bank",
    collection: "GCC Banking Sector Q2 2026",
    platform: "CubeIntel",
    severity: "Critical",
    description: "APT29 spear-phishing campaign targeting leadership persona set.",
    timestamp: "2026-03-16T10:40:00Z",
    status: "New",
    details: "Targeting overlaps with high-value executive lures and cloud document delivery patterns.",
  },
  {
    id: "a4",
    entityName: "SABB",
    collection: "GCC Banking Sector Q2 2026",
    platform: "CubeIntel",
    severity: "High",
    description: "1,240 employee credentials observed in a dark web dump.",
    timestamp: "2026-03-16T09:58:00Z",
    status: "New",
    details: "Credential exposure includes corporate accounts and likely increases account takeover and lateral access risk.",
  },
  {
    id: "a5",
    entityName: "Al Rajhi Bank",
    collection: "GCC Banking Sector Q2 2026",
    platform: "CubeSight",
    severity: "High",
    description: "Shadow IT assets detected across unregistered ASN ranges.",
    timestamp: "2026-03-16T09:44:00Z",
    status: "Acknowledged",
    details: "Assets appear to sit outside declared infrastructure and may not be covered by standard monitoring and patch workflows.",
  },
  {
    id: "a6",
    entityName: "Gulf International Bank",
    collection: "GCC Banking Sector Q2 2026",
    platform: "CubeX",
    severity: "High",
    description: "Social impersonation campaign active across multiple platforms.",
    timestamp: "2026-03-16T09:31:00Z",
    status: "Acknowledged",
    details: "Fraudulent support and promotion themes continue to target customers across social channels.",
  },
  {
    id: "a7",
    entityName: "Emirates NBD",
    collection: "GCC Banking Sector Q2 2026",
    platform: "CubeIntel",
    severity: "High",
    description: "Ransomware pre-positioning indicators overlap with SWIFT-adjacent infrastructure.",
    timestamp: "2026-03-16T08:55:00Z",
    status: "New",
    details: "Indicator overlap suggests the need for urgent validation and containment review.",
  },
  {
    id: "a8",
    entityName: "Qatar National Bank",
    collection: "GCC Banking Sector Q2 2026",
    platform: "CubeX",
    severity: "Medium",
    description: "Lookalike app cluster discovered on mobile distribution channels.",
    timestamp: "2026-03-16T07:44:00Z",
    status: "Resolved",
    details: "Two active applications and one removed listing indicate ongoing brand impersonation pressure.",
  },
]

function severityClass(severity: Severity) {
  if (severity === "Critical") return "border-rose-500/30 bg-rose-500/10 text-rose-500"
  if (severity === "High") return "border-orange-500/30 bg-orange-500/10 text-orange-500"
  if (severity === "Medium") return "border-sky-500/30 bg-sky-500/10 text-sky-500"
  return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
}

function statusClass(status: AlertStatus) {
  if (status === "New") return "border-sky-500/30 bg-sky-500/10 text-sky-500"
  if (status === "Acknowledged") return "border-orange-500/30 bg-orange-500/10 text-orange-500"
  return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
}

export default function CubeVisionAlertsPage() {
  const { selectedOrganizations } = useCubeVisionUI()
  const [platformFilter, setPlatformFilter] = useState<Platform | "All">("All")
  const [severityFilter, setSeverityFilter] = useState<Severity | "All">("All")
  const [statusFilter, setStatusFilter] = useState<AlertStatus | "All">("All")
  const [collectionFilter, setCollectionFilter] = useState<string>("All")
  const [search, setSearch] = useState("")
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [alertStatuses, setAlertStatuses] = useState<Record<string, AlertStatus>>({})

  const selectedOrgLabel = useMemo(() => {
    if (selectedOrganizations.length === 0) return "All organizations"
    if (selectedOrganizations.length === 1) return "1 organization selected"
    return `${selectedOrganizations.length} organizations selected`
  }, [selectedOrganizations])

  const getStatus = (alert: AlertRecord): AlertStatus => alertStatuses[alert.id] ?? alert.status

  const filteredAlerts = useMemo(() => {
    return initialAlerts
      .filter((alert) => {
        if (platformFilter !== "All" && alert.platform !== platformFilter) return false
        if (severityFilter !== "All" && alert.severity !== severityFilter) return false
        if (statusFilter !== "All" && getStatus(alert) !== statusFilter) return false
        if (collectionFilter !== "All" && alert.collection !== collectionFilter) return false
        if (search.trim()) {
          const query = search.toLowerCase()
          return (
            alert.description.toLowerCase().includes(query) ||
            alert.entityName.toLowerCase().includes(query)
          )
        }
        return true
      })
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  }, [collectionFilter, platformFilter, search, severityFilter, statusFilter, alertStatuses])

  const severityCounts = useMemo(
    () => ({
      Critical: initialAlerts.filter((alert) => alert.severity === "Critical").length,
      High: initialAlerts.filter((alert) => alert.severity === "High").length,
      Medium: initialAlerts.filter((alert) => alert.severity === "Medium").length,
      Low: initialAlerts.filter((alert) => alert.severity === "Low").length,
    }),
    [],
  )

  const collections = [...new Set(initialAlerts.map((alert) => alert.collection))]

  function updateStatus(id: string, status: AlertStatus) {
    setAlertStatuses((current) => ({ ...current, [id]: status }))
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">Alerts Center</Badge>
          <Badge variant="outline">{selectedOrgLabel}</Badge>
        </div>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">Alerts Center</h1>
          <p className="text-sm text-muted-foreground">
            Unified alert workflow across all CubeVision-supported intelligence sources.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {(["Critical", "High", "Medium", "Low"] as Severity[]).map((severity) => (
          <button
            key={severity}
            type="button"
            onClick={() => setSeverityFilter(severityFilter === severity ? "All" : severity)}
            className={cn(
              "rounded-xl border p-5 text-left transition-colors",
              severityFilter === severity ? severityClass(severity) : "border-border/70 bg-card",
            )}
          >
            <p className="text-3xl font-bold">{severityCounts[severity]}</p>
            <p className="mt-1 text-sm text-muted-foreground">{severity} alerts</p>
          </button>
        ))}
      </div>

      <Card className="border-border/70">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
            <div className="relative min-w-[260px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="pl-9"
                placeholder="Search alerts..."
              />
            </div>
            <Select value={collectionFilter} onValueChange={setCollectionFilter}>
              <SelectTrigger className="w-full xl:w-[220px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Collections</SelectItem>
                {collections.map((collection) => (
                  <SelectItem key={collection} value={collection}>
                    {collection}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={platformFilter} onValueChange={(value) => setPlatformFilter(value as Platform | "All")}>
              <SelectTrigger className="w-full xl:w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Platforms</SelectItem>
                <SelectItem value="CubeSight">CubeSight</SelectItem>
                <SelectItem value="CubeX">CubeX</SelectItem>
                <SelectItem value="CubeIntel">CubeIntel</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as AlertStatus | "All")}>
              <SelectTrigger className="w-full xl:w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Statuses</SelectItem>
                <SelectItem value="New">New</SelectItem>
                <SelectItem value="Acknowledged">Acknowledged</SelectItem>
                <SelectItem value="Resolved">Resolved</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Filter className="h-4 w-4" />
            {filteredAlerts.length} alerts match the active filters
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {filteredAlerts.map((alert) => {
          const isExpanded = expandedId === alert.id
          const status = getStatus(alert)
          const time = new Date(alert.timestamp).toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })

          return (
            <div key={alert.id} className="rounded-xl border border-border/70 bg-card">
              <button
                type="button"
                onClick={() => setExpandedId(isExpanded ? null : alert.id)}
                className="grid w-full grid-cols-1 gap-3 rounded-xl p-4 text-left transition-colors hover:bg-muted/30 xl:grid-cols-[120px_1fr_160px_120px_120px_32px]"
              >
                <div className="flex flex-col gap-2">
                  <Badge variant="outline">{alert.platform}</Badge>
                  <Badge variant="outline" className={severityClass(alert.severity)}>
                    {alert.severity}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{alert.entityName}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{alert.description}</p>
                </div>
                <div className="text-sm text-muted-foreground">{alert.collection}</div>
                <div className="text-sm text-muted-foreground">{time}</div>
                <div>
                  <Badge variant="outline" className={statusClass(status)}>
                    {status}
                  </Badge>
                </div>
                <div className="flex items-center justify-end">
                  <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", isExpanded && "rotate-180")} />
                </div>
              </button>

              {isExpanded && (
                <div className="border-t bg-muted/20 p-4">
                  <p className="text-sm leading-6 text-foreground">{alert.details}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {status === "New" && (
                      <Button variant="outline" size="sm" onClick={() => updateStatus(alert.id, "Acknowledged")}>
                        <Eye className="mr-2 h-4 w-4" />
                        Acknowledge
                      </Button>
                    )}
                    {status !== "Resolved" && (
                      <Button variant="outline" size="sm" onClick={() => updateStatus(alert.id, "Resolved")}>
                        <Check className="mr-2 h-4 w-4" />
                        Resolve
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
