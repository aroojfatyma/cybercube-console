"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { apiClient } from "@/lib/api-client"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Loader2,
  PauseCircle,
  PlayCircle,
  RefreshCcw,
  Search,
  ShieldAlert,
  Timer,
  Zap,
} from "lucide-react"

type DnsMonitor = {
  id: number
  domain: string
  organizationId: number | null
  recordTypes: string[]
  resolutionMode: "recursive" | "authoritative" | "both"
  resolvers: string[]
  intervalValue: number
  intervalUnit: "seconds" | "minutes" | "hours"
  timeoutSeconds: number
  isPaused: boolean
  healthStatus: "healthy" | "warning" | "error" | "unknown"
  successRate: number
  lastLatencyMs: number | null
  totalChecks: number
  lastCheckAt: string | null
  nextCheckAt?: string | null
  lastError?: string | null
  updated_at: string
}

type DnsCheck = {
  id: number
  healthStatus: string
  latencyMs: number | null
  resolverUsed: string | null
  responseCode: string | null
  errorMessage: string | null
  records: Array<Record<string, unknown>>
  checkedAt: string
}

type DnsChange = {
  id: number
  changeType: "ADDED" | "MODIFIED" | "REMOVED"
  recordType: string
  oldRecord: Record<string, unknown> | null
  newRecord: Record<string, unknown> | null
  created_at: string
}

type DnsAlert = {
  id: number
  level: "info" | "warning" | "critical"
  message: string
  created_at: string
}

const RECORD_TYPES = ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA", "CAA", "SRV", "PTR"]

const relTime = (value?: string | null) => {
  if (!value) return "waiting"
  const ts = new Date(value).getTime()
  if (Number.isNaN(ts)) return "n/a"
  const deltaSeconds = Math.round((ts - Date.now()) / 1000)
  const isFuture = deltaSeconds > 0
  const sec = Math.max(1, Math.abs(deltaSeconds))

  const formatUnit = (n: number, unit: "s" | "m" | "h" | "d") => (isFuture ? `in ${n}${unit}` : `${n}${unit} ago`)

  if (sec < 60) return formatUnit(sec, "s")
  const min = Math.round(sec / 60)
  if (min < 60) return formatUnit(min, "m")
  const hr = Math.round(min / 60)
  if (hr < 24) return formatUnit(hr, "h")
  return formatUnit(Math.round(hr / 24), "d")
}

const statusBadgeClass = (status?: string) => {
  if (status === "healthy") return "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
  if (status === "warning") return "border-amber-500/40 bg-amber-500/10 text-amber-400"
  if (status === "error") return "border-rose-500/40 bg-rose-500/10 text-rose-400"
  return "border-slate-500/40 bg-slate-500/10 text-slate-300"
}

const alertClass = (level?: string) => {
  if (level === "critical" || level === "error") return "border-rose-500/30 bg-rose-500/10"
  if (level === "warning") return "border-amber-500/30 bg-amber-500/10"
  return "border-sky-500/30 bg-sky-500/10"
}

const changeClass = (type?: string) => {
  if (type === "ADDED") return "border-emerald-500/30 bg-emerald-500/10"
  if (type === "REMOVED") return "border-rose-500/30 bg-rose-500/10"
  return "border-amber-500/30 bg-amber-500/10"
}

export default function DNSMonitoringPage() {
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useCubeSightUI()
  const [domain, setDomain] = useState("")
  const [resolversText, setResolversText] = useState("1.1.1.1\n8.8.8.8")
  const [resolutionMode, setResolutionMode] = useState<"recursive" | "authoritative" | "both">("recursive")
  const [intervalValue, setIntervalValue] = useState("5")
  const [intervalUnit, setIntervalUnit] = useState<"seconds" | "minutes" | "hours">("seconds")
  const [timeoutSeconds, setTimeoutSeconds] = useState("5")
  const [search, setSearch] = useState("")
  const [selectedRecordTypes, setSelectedRecordTypes] = useState<string[]>(["A"])
  const [editingMonitorId, setEditingMonitorId] = useState<number | null>(null)
  const [monitors, setMonitors] = useState<DnsMonitor[]>([])
  const [stateMap, setStateMap] = useState<Record<number, DnsMonitor>>({})
  const [checksMap, setChecksMap] = useState<Record<number, DnsCheck[]>>({})
  const [changesMap, setChangesMap] = useState<Record<number, DnsChange[]>>({})
  const [alertsMap, setAlertsMap] = useState<Record<number, DnsAlert[]>>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [isSavingMonitor, setIsSavingMonitor] = useState(false)
  const [activeActionByMonitor, setActiveActionByMonitor] = useState<Record<number, "edit" | "run" | "pause" | "resume" | "delete" | null>>({})

  const selectedOrgNumericId = useMemo(() => {
    if (selectedOrganizations.length !== 1) return null
    const onlySelectedId = selectedOrganizations[0]
    return Number.isFinite(onlySelectedId) ? onlySelectedId : null
  }, [selectedOrganizations])

  const selectedOrganizationName = useMemo(() => {
    if (selectedOrganizations.length !== 1) return null
    const selectedId = selectedOrganizations[0]
    const matched = organizations.find((org) => {
      if (typeof org.numericId === "number" && org.numericId === selectedId) return true
      const fallbackNumericId = Number(org.id)
      return Number.isFinite(fallbackNumericId) && fallbackNumericId === selectedId
    })
    return matched?.name ?? null
  }, [organizations, selectedOrganizations])

  const hasSingleOrganizationSelection = useMemo(() => {
    return selectedOrganizations.length === 1 && typeof selectedOrgNumericId === "number" && Number.isFinite(selectedOrgNumericId)
  }, [selectedOrgNumericId, selectedOrganizations.length])

  const intervalPreview = useMemo(() => {
    const n = Math.max(1, Number(intervalValue) || 1)
    const label = n === 1 ? intervalUnit.replace(/s$/, "") : intervalUnit
    return `Check every ${n} ${label}`
  }, [intervalUnit, intervalValue])

  const refresh = useCallback(async (forceFresh = false) => {
    if (!hasSingleOrganizationSelection || !selectedOrgNumericId) {
      setLoading(false)
      setError(null)
      setMonitors([])
      setStateMap({})
      setChecksMap({})
      setChangesMap({})
      setAlertsMap({})
      return
    }
    setLoading(true)
    setError(null)
    try {
      const list = forceFresh
        ? await apiClient.get(
            `/dns-monitoring?page=1&limit=25${selectedOrgNumericId != null ? `&organizationId=${selectedOrgNumericId}` : ""}&_ts=${Date.now()}`,
            undefined,
            true,
          )
        : await apiClient.getDnsMonitors({ page: 1, limit: 25, organizationId: selectedOrgNumericId ?? undefined })
      if (list.error || !list.data?.data) {
        setMonitors([])
        setError(list.error || "Failed to load monitors")
        return
      }
      const rows = list.data.data as DnsMonitor[]
      setMonitors(rows)
      const [stateEntries, checksEntries, changesEntries, alertsEntries] = await Promise.all([
        Promise.all(rows.map(async (m) => [m.id, ((await apiClient.getDnsMonitorState(m.id)).data || m) as DnsMonitor] as const)),
        Promise.all(rows.map(async (m) => [m.id, ((await apiClient.getDnsMonitorChecks(m.id, { page: 1, limit: 3 })).data?.data || []) as DnsCheck[]] as const)),
        Promise.all(rows.map(async (m) => [m.id, ((await apiClient.getDnsMonitorChanges(m.id, { page: 1, limit: 6 })).data?.data || []) as DnsChange[]] as const)),
        Promise.all(rows.map(async (m) => [m.id, ((await apiClient.getDnsMonitorAlerts(m.id, { page: 1, limit: 4 })).data?.data || []) as DnsAlert[]] as const)),
      ])
      setStateMap(Object.fromEntries(stateEntries))
      setChecksMap(Object.fromEntries(checksEntries))
      setChangesMap(Object.fromEntries(changesEntries))
      setAlertsMap(Object.fromEntries(alertsEntries))
    } catch (e) {
      setMonitors([])
      setError(e instanceof Error ? e.message : "Failed to load monitors")
    } finally {
      setLoading(false)
    }
  }, [hasSingleOrganizationSelection, selectedOrgNumericId])

  useEffect(() => {
    // On organization switch, clear stale rows first and then refetch for the new scope.
    setMonitors([])
    setStateMap({})
    setChecksMap({})
    setChangesMap({})
    setAlertsMap({})
    void refresh(true)
  }, [selectedOrganizations, refresh])

  useEffect(() => {
    const timer = window.setInterval(() => {
      void refresh(true)
    }, 30000)
    return () => window.clearInterval(timer)
  }, [refresh])

  const fetchMonitorLiveData = useCallback(async (monitorId: number, forceFresh = false) => {
    if (!hasSingleOrganizationSelection) return
    const ts = Date.now()
    const [monitorRes, stateRes, checksRes, changesRes, alertsRes] = forceFresh
      ? await Promise.all([
          apiClient.get(`/dns-monitoring/${monitorId}?_ts=${ts}`, undefined, true),
          apiClient.get(`/dns-monitoring/${monitorId}/state?_ts=${ts}`, undefined, true),
          apiClient.get(`/dns-monitoring/${monitorId}/checks?page=1&limit=3&_ts=${ts}`, undefined, true),
          apiClient.get(`/dns-monitoring/${monitorId}/changes?page=1&limit=6&_ts=${ts}`, undefined, true),
          apiClient.get(`/dns-monitoring/${monitorId}/alerts?page=1&limit=4&_ts=${ts}`, undefined, true),
        ])
      : await Promise.all([
          apiClient.getDnsMonitor(monitorId),
          apiClient.getDnsMonitorState(monitorId),
          apiClient.getDnsMonitorChecks(monitorId, { page: 1, limit: 3 }),
          apiClient.getDnsMonitorChanges(monitorId, { page: 1, limit: 6 }),
          apiClient.getDnsMonitorAlerts(monitorId, { page: 1, limit: 4 }),
        ])

    if (monitorRes.data) {
      const monitor = monitorRes.data as DnsMonitor
      setMonitors((prev) => {
        const exists = prev.some((item) => item.id === monitorId)
        if (exists) {
          return prev.map((item) => (item.id === monitorId ? monitor : item))
        }
        return [monitor, ...prev]
      })
    }

    if (stateRes.data) {
      setStateMap((prev) => ({ ...prev, [monitorId]: stateRes.data as DnsMonitor }))
    }

    if (checksRes.data?.data) {
      setChecksMap((prev) => ({ ...prev, [monitorId]: checksRes.data?.data as DnsCheck[] }))
    }

    if (changesRes.data?.data) {
      setChangesMap((prev) => ({ ...prev, [monitorId]: changesRes.data?.data as DnsChange[] }))
    }

    if (alertsRes.data?.data) {
      setAlertsMap((prev) => ({ ...prev, [monitorId]: alertsRes.data?.data as DnsAlert[] }))
    }
  }, [hasSingleOrganizationSelection])

  const scheduleMonitorRealtimeSync = useCallback((monitorId: number) => {
    window.setTimeout(() => {
      void fetchMonitorLiveData(monitorId, true)
    }, 1000)
    window.setTimeout(() => {
      void fetchMonitorLiveData(monitorId, true)
    }, 2500)
  }, [fetchMonitorLiveData])

  const getMonitorIdFromResponse = (payload: unknown): number | null => {
    if (!payload || typeof payload !== "object") return null
    const candidate = payload as Record<string, unknown>
    const directId = Number(candidate.id)
    if (Number.isFinite(directId) && directId > 0) return directId
    const nested = candidate.data
    if (nested && typeof nested === "object") {
      const nestedId = Number((nested as Record<string, unknown>).id)
      if (Number.isFinite(nestedId) && nestedId > 0) return nestedId
    }
    return null
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return monitors
    return monitors.filter((m) =>
      [m.domain, m.healthStatus, m.resolutionMode, m.recordTypes.join(" "), m.resolvers.join(" ")].join(" ").toLowerCase().includes(q),
    )
  }, [monitors, search])

  const stats = useMemo(() => {
    const avgSuccess = monitors.length ? (monitors.reduce((a, m) => a + (m.successRate || 0), 0) / monitors.length).toFixed(1) : "0.0"
    const latRows = monitors.filter((m) => typeof m.lastLatencyMs === "number")
    const avgLatency = latRows.length ? (latRows.reduce((a, m) => a + Number(m.lastLatencyMs || 0), 0) / latRows.length).toFixed(1) : "0.0"
    const latest = [...monitors].sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))[0]
    return [
      { label: "Backend", value: "drp-be" },
      { label: "Success Rate", value: `${avgSuccess}%` },
      { label: "Average Latency", value: `${avgLatency} ms` },
      { label: "Updated", value: relTime(latest?.updated_at) },
    ]
  }, [monitors])

  const summary = useMemo(() => {
    const running = monitors.filter((m) => !m.isPaused).length
    const paused = monitors.filter((m) => m.isPaused).length
    const errors = monitors.filter((m) => m.healthStatus === "error").length
    return [
      { label: "Monitors", value: String(monitors.length) },
      { label: "Running", value: String(running) },
      { label: "Paused", value: String(paused) },
      { label: "Errors", value: String(errors) },
    ]
  }, [monitors])

  const alertCount = useMemo(() => {
    return Object.values(alertsMap).reduce((acc, monitorAlerts) => acc + monitorAlerts.length, 0)
  }, [alertsMap])

  const dashboardStats = useMemo(() => {
    return [
      { label: "Monitors", value: summary[0]?.value || "0", icon: Activity },
      { label: "Healthy", value: String(monitors.filter((m) => m.healthStatus === "healthy").length), icon: CheckCircle2 },
      { label: "Running", value: summary[1]?.value || "0", icon: PlayCircle },
      { label: "Paused", value: summary[2]?.value || "0", icon: PauseCircle },
      { label: "Open Alerts", value: String(alertCount), icon: ShieldAlert },
      { label: "Avg Latency", value: stats[2]?.value || "0.0 ms", icon: Timer },
    ]
  }, [alertCount, monitors, stats, summary])

  const onCreateOrUpdate = async () => {
    if (!hasSingleOrganizationSelection || !selectedOrgNumericId) {
      return setError("Select exactly one organization to manage DNS monitors")
    }
    if (!selectedOrgNumericId) return setError("Select an organization first")
    if (!domain.trim()) return setError("Domain is required")
    setIsSavingMonitor(true)
    setError(null)
    const resolvers = resolversText
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean)
      .map((x) => x.replace(/^[a-z]+:\/\//i, "").replace(/:\d+$/, ""))
    const payload = {
      organizationId: selectedOrgNumericId,
      domain: domain.trim().toLowerCase(),
      recordTypes: selectedRecordTypes,
      resolutionMode,
      resolvers,
      intervalValue: Math.max(1, Number(intervalValue) || 1),
      intervalUnit,
      timeoutSeconds: Math.max(1, Number(timeoutSeconds) || 1),
    }
    try {
      const res = editingMonitorId ? await apiClient.updateDnsMonitor(editingMonitorId, payload) : await apiClient.createDnsMonitor(payload)
      if (res.error) return setError(res.error)
      onCancelEdit()
      if (editingMonitorId) {
        await fetchMonitorLiveData(editingMonitorId, true)
        scheduleMonitorRealtimeSync(editingMonitorId)
      } else {
        const createdMonitorId = getMonitorIdFromResponse(res.data)
        if (createdMonitorId) {
          await fetchMonitorLiveData(createdMonitorId, true)
          scheduleMonitorRealtimeSync(createdMonitorId)
          window.setTimeout(() => {
            void refresh(true)
          }, 1800)
        } else {
          await refresh(true)
          // Fallback for APIs that don't return created ID.
          window.setTimeout(() => {
            void refresh(true)
          }, 1200)
        }
      }
    } finally {
      setIsSavingMonitor(false)
    }
  }

  const onEdit = async (id: number) => {
    if (!hasSingleOrganizationSelection) return
    setActiveActionByMonitor((prev) => ({ ...prev, [id]: "edit" }))
    try {
      const response = await apiClient.getDnsMonitor(id)
      if (response.error || !response.data) return setError(response.error || "Failed to load monitor")
      const m = response.data as DnsMonitor
      setEditingMonitorId(id)
      setDomain(m.domain || "")
      setResolversText((m.resolvers || []).join("\n"))
      setResolutionMode((m.resolutionMode || "recursive") as "recursive" | "authoritative" | "both")
      setIntervalValue(String(m.intervalValue || 1))
      setIntervalUnit((m.intervalUnit || "seconds") as "seconds" | "minutes" | "hours")
      setTimeoutSeconds(String(m.timeoutSeconds || 5))
      setSelectedRecordTypes(m.recordTypes?.length ? m.recordTypes : ["A"])
    } finally {
      setActiveActionByMonitor((prev) => ({ ...prev, [id]: null }))
    }
  }

  const onRun = async (id: number) => {
    if (!hasSingleOrganizationSelection) return
    setActiveActionByMonitor((prev) => ({ ...prev, [id]: "run" }))
    try {
      const res = await apiClient.runDnsMonitorNow(id)
      if (res.error) return setError(res.error)
      await fetchMonitorLiveData(id, true)
    } finally {
      setActiveActionByMonitor((prev) => ({ ...prev, [id]: null }))
    }
  }

  const onTogglePause = async (id: number, isPaused: boolean) => {
    if (!hasSingleOrganizationSelection) return
    const action = isPaused ? "resume" : "pause"
    setActiveActionByMonitor((prev) => ({ ...prev, [id]: action }))
    try {
      const res = isPaused ? await apiClient.resumeDnsMonitor(id) : await apiClient.pauseDnsMonitor(id)
      if (res.error) return setError(res.error)
      await fetchMonitorLiveData(id, true)
    } finally {
      setActiveActionByMonitor((prev) => ({ ...prev, [id]: null }))
    }
  }

  const onDelete = async (id: number) => {
    if (!hasSingleOrganizationSelection) return
    setActiveActionByMonitor((prev) => ({ ...prev, [id]: "delete" }))
    try {
      const res = await apiClient.deleteDnsMonitor(id)
      if (res.error) return setError(res.error)
      setMonitors((prev) => prev.filter((item) => item.id !== id))
      setStateMap((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      setChecksMap((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      setChangesMap((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      setAlertsMap((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      await refresh(true)
      window.setTimeout(() => {
        void refresh(true)
      }, 1200)
    } finally {
      setActiveActionByMonitor((prev) => ({ ...prev, [id]: null }))
    }
  }

  const onCancelEdit = () => {
    setEditingMonitorId(null)
    setDomain("")
    setResolversText("1.1.1.1\n8.8.8.8")
    setResolutionMode("recursive")
    setIntervalValue("5")
    setIntervalUnit("seconds")
    setTimeoutSeconds("5")
    setSelectedRecordTypes(["A"])
  }

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-(--sidebar-offset,16rem) transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex flex-col min-w-0 w-full overflow-x-hidden px-3 py-3 pl-10 pr-3 sm:px-4 sm:pl-5 sm:pr-4 sm:py-4 md:px-4 md:py-5 lg:px-5 lg:py-6 xl:px-6 xl:py-7 2xl:px-8 2xl:py-8">
          <div className="w-full max-w-full min-w-0 mx-auto lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px] space-y-5">
            <section className="rounded-2xl border border-border/60 bg-linear-to-br from-primary/15 via-background to-background p-5 shadow-sm md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="uppercase tracking-wide">CubeSight</Badge>
                    <Badge variant="outline" className="text-xs">{hasSingleOrganizationSelection ? (selectedOrganizationName || `Org #${selectedOrgNumericId}`) : "No organization selected"}</Badge>
                  </div>
                  <div>
                    <h1 className="text-3xl font-semibold tracking-tight">DNS Monitoring Control Center</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Track resolver health, DNS record drift, and alerting signals from one view.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="outline" className="cursor-pointer" onClick={() => void refresh(true)}>
                    <RefreshCcw className="mr-2 h-4 w-4" />
                    Force refresh
                  </Button>
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {stats.map((item) => (
                  <div key={item.label} className="rounded-xl border border-border/60 bg-background/70 p-3">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">{item.label}</p>
                    <p className="mt-1 text-lg font-semibold">{item.value}</p>
                  </div>
                ))}
              </div>
            </section>

            {error ? (
              <Card className="border-rose-500/50 bg-rose-500/5">
                <CardContent className="flex items-center gap-2 pt-6 text-sm text-rose-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </CardContent>
              </Card>
            ) : null}

            {!hasSingleOrganizationSelection ? (
              <Card className="border-amber-500/50 bg-amber-500/5">
                <CardContent className="flex items-center gap-2 pt-6 text-sm text-amber-200">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  Select exactly one organization from the header to view and manage DNS monitors.
                </CardContent>
              </Card>
            ) : null}

            <section className="grid gap-5 xl:grid-cols-[390px_minmax(0,1fr)]">
              <Card className="xl:sticky xl:top-20 xl:h-fit">
                <CardHeader className="space-y-2 border-b border-border/60">
                  <CardTitle>{editingMonitorId ? "Edit monitor" : "Create monitor"}</CardTitle>
                  <CardDescription>
                    {hasSingleOrganizationSelection
                      ? `Organization: ${selectedOrganizationName || `#${selectedOrgNumericId}`}`
                      : "Select one organization to enable monitor configuration."}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 pt-5">
                  <div className="space-y-2">
                    <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">Domain or IP</label>
                    <Input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="example.com" disabled={!hasSingleOrganizationSelection} />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">Resolution mode</label>
                    <Select value={resolutionMode} onValueChange={(value) => setResolutionMode(value as "recursive" | "authoritative" | "both")} disabled={!hasSingleOrganizationSelection}>
                      <SelectTrigger className="w-full cursor-pointer" aria-disabled={!hasSingleOrganizationSelection}>
                        <SelectValue placeholder="Select resolution mode" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="recursive">Recursive</SelectItem>
                        <SelectItem value="authoritative">Authoritative</SelectItem>
                        <SelectItem value="both">Both</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">Resolvers (one per line)</label>
                    <Textarea value={resolversText} onChange={(e) => setResolversText(e.target.value)} className="min-h-28" disabled={!hasSingleOrganizationSelection} />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">Interval value</label>
                      <Input type="number" min={1} value={intervalValue} onChange={(e) => setIntervalValue(e.target.value)} disabled={!hasSingleOrganizationSelection} />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">Interval unit</label>
                      <Select value={intervalUnit} onValueChange={(value) => setIntervalUnit(value as "seconds" | "minutes" | "hours")} disabled={!hasSingleOrganizationSelection}>
                        <SelectTrigger className="w-full cursor-pointer" aria-disabled={!hasSingleOrganizationSelection}>
                          <SelectValue placeholder="Select unit" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="seconds">Seconds</SelectItem>
                          <SelectItem value="minutes">Minutes</SelectItem>
                          <SelectItem value="hours">Hours</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">Timeout (seconds)</label>
                    <Input type="number" min={1} value={timeoutSeconds} onChange={(e) => setTimeoutSeconds(e.target.value)} disabled={!hasSingleOrganizationSelection} />
                    <p className="text-xs text-muted-foreground">{intervalPreview}</p>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-medium uppercase tracking-wide text-muted-foreground">Record types</label>
                    <div className="grid grid-cols-2 gap-2">
                      {RECORD_TYPES.map((type) => {
                        const selected = selectedRecordTypes.includes(type)
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setSelectedRecordTypes((prev) => (prev.includes(type) ? prev.filter((x) => x !== type) : [...prev, type]))}
                            disabled={!hasSingleOrganizationSelection}
                            className={`rounded-md border px-3 py-2 text-left text-sm transition-colors ${
                              selected
                                ? "border-primary/70 bg-primary/15 text-foreground"
                                : "border-border/70 bg-background text-muted-foreground hover:bg-accent"
                            }`}
                          >
                            {type}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button type="button" variant="outline" className="cursor-pointer" disabled={!hasSingleOrganizationSelection} onClick={() => setSelectedRecordTypes(RECORD_TYPES)}>
                      Select all
                    </Button>
                    <Button type="button" className="cursor-pointer" disabled={isSavingMonitor || !hasSingleOrganizationSelection} onClick={() => void onCreateOrUpdate()}>
                      {isSavingMonitor ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      {editingMonitorId ? "Save changes" : "Create monitor"}
                    </Button>
                    {editingMonitorId ? (
                      <Button type="button" variant="secondary" className="cursor-pointer" disabled={!hasSingleOrganizationSelection} onClick={onCancelEdit}>
                        Cancel
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-4">
                <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {dashboardStats.map((item) => (
                    <Card key={item.label}>
                      <CardContent className="flex items-center justify-between gap-3 pt-6">
                        <div>
                          <p className="text-xs uppercase tracking-wide text-muted-foreground">{item.label}</p>
                          <p className="mt-1 text-2xl font-semibold leading-none">{item.value}</p>
                        </div>
                        <item.icon className="h-5 w-5 text-muted-foreground" />
                      </CardContent>
                    </Card>
                  ))}
                </section>

                <Card>
                  <CardContent className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        type="search"
                        className="pl-9"
                        placeholder="Search host, resolver, record, status"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Zap className="h-4 w-4" />
                      Showing {filtered.length} of {monitors.length}
                    </div>
                  </CardContent>
                </Card>

                {loading ? (
                  <Card>
                    <CardContent className="flex items-center gap-2 pt-6 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading DNS monitors...
                    </CardContent>
                  </Card>
                ) : null}

                {!loading && filtered.length === 0 ? (
                  <Card>
                    <CardContent className="pt-6 text-sm text-muted-foreground">No DNS monitors found.</CardContent>
                  </Card>
                ) : null}

                {filtered.map((m) => {
                  const checks = checksMap[m.id] || []
                  const changes = changesMap[m.id] || []
                  const alerts = alertsMap[m.id] || []
                  const state = stateMap[m.id] || m

                  return (
                    <Card key={m.id} className="overflow-hidden border border-border/60 bg-muted/25">
                      <CardHeader className="space-y-4 border-b border-border/50 bg-muted/30 pb-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <CardTitle className="text-xl">{m.domain}</CardTitle>
                            <CardDescription className="mt-1">
                              org #{m.organizationId ?? "n/a"} · next {relTime(state.nextCheckAt || null)}
                              {state.lastError ? ` · ${state.lastError}` : ""}
                            </CardDescription>
                          </div>
                          <Badge variant="outline" className={statusBadgeClass(state.healthStatus)}>
                            {state.healthStatus}
                          </Badge>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                          <div className="rounded-lg border border-border/60 bg-background/70 px-3 py-2">
                            <p className="text-xs text-muted-foreground">Record Types</p>
                            <p className="mt-1 text-sm font-medium">{m.recordTypes.join(", ")}</p>
                          </div>
                          <div className="rounded-lg border border-border/60 bg-background/70 px-3 py-2">
                            <p className="text-xs text-muted-foreground">Resolvers</p>
                            <p className="mt-1 text-sm font-medium">{m.resolvers.length}</p>
                          </div>
                          <div className="rounded-lg border border-border/60 bg-background/70 px-3 py-2">
                            <p className="text-xs text-muted-foreground">Success Rate</p>
                            <p className="mt-1 text-sm font-medium">{m.successRate.toFixed(1)}%</p>
                          </div>
                          <div className="rounded-lg border border-border/60 bg-background/70 px-3 py-2">
                            <p className="text-xs text-muted-foreground">Latency</p>
                            <p className="mt-1 text-sm font-medium">{typeof m.lastLatencyMs === "number" ? `${m.lastLatencyMs.toFixed(1)} ms` : "n/a"}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Badge variant="secondary">{m.resolutionMode}</Badge>
                          <Badge variant="outline">{m.totalChecks} checks</Badge>
                          <Badge variant="outline">{m.isPaused ? "paused" : "running"}</Badge>
                          <Badge variant="outline">{relTime(m.updated_at)} update</Badge>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="cursor-pointer font-medium hover:bg-primary/10"
                            disabled={Boolean(activeActionByMonitor[m.id])}
                            onClick={() => void onEdit(m.id)}
                          >
                            {activeActionByMonitor[m.id] === "edit" ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
                            Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="cursor-pointer font-medium hover:bg-sky-500/10"
                            disabled={Boolean(activeActionByMonitor[m.id])}
                            onClick={() => void onRun(m.id)}
                          >
                            {activeActionByMonitor[m.id] === "run" ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
                            Run now
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            className="cursor-pointer font-medium hover:bg-amber-500/15"
                            disabled={Boolean(activeActionByMonitor[m.id])}
                            onClick={() => void onTogglePause(m.id, m.isPaused)}
                          >
                            {activeActionByMonitor[m.id] === "pause" || activeActionByMonitor[m.id] === "resume" ? (
                              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                            ) : null}
                            {m.isPaused ? "Resume" : "Pause"}
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            className="cursor-pointer font-medium"
                            disabled={Boolean(activeActionByMonitor[m.id])}
                            onClick={() => void onDelete(m.id)}
                          >
                            {activeActionByMonitor[m.id] === "delete" ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
                            Delete
                          </Button>
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-4 pt-4">
                        <div className="grid gap-3 xl:grid-cols-3">
                          <div className="rounded-xl border border-border/60 bg-background/70 p-3">
                            <p className="mb-2 flex items-center gap-2 text-sm font-medium">
                              <Clock3 className="h-4 w-4 text-muted-foreground" />
                              Latest checks
                            </p>
                            <div className="space-y-2">
                              {checks.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No checks available yet.</p>
                              ) : (
                                checks.map((c) => (
                                  <div key={c.id} className="rounded-md border border-border/60 bg-muted/20 p-2">
                                    <div className="flex items-start justify-between gap-2">
                                      <p className="text-xs font-medium">{c.resolverUsed || m.resolvers[0] || "-"}</p>
                                      <Badge variant="outline" className={statusBadgeClass(c.healthStatus)}>
                                        {c.healthStatus}
                                      </Badge>
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                      {m.resolutionMode} · {relTime(c.checkedAt)} · rcode {c.responseCode || "n/a"}
                                    </p>
                                    {typeof c.latencyMs === "number" ? (
                                      <p className="mt-1 text-xs text-muted-foreground">latency {c.latencyMs.toFixed(1)} ms</p>
                                    ) : null}
                                  </div>
                                ))
                              )}
                            </div>
                          </div>

                          <div className="rounded-xl border border-border/60 bg-background/70 p-3">
                            <p className="mb-2 flex items-center gap-2 text-sm font-medium">
                              <Activity className="h-4 w-4 text-muted-foreground" />
                              Record changes
                            </p>
                            <div className="space-y-2">
                              {changes.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No record changes detected.</p>
                              ) : (
                                changes.slice(0, 4).map((ch) => (
                                  <div key={ch.id} className={`rounded-md border p-2 ${changeClass(ch.changeType)}`}>
                                    <p className="text-xs font-semibold">{ch.changeType} · {ch.recordType}</p>
                                    <p className="mt-1 line-clamp-2 break-all text-xs text-muted-foreground">
                                      {JSON.stringify(ch.oldRecord || {})} {"->"} {JSON.stringify(ch.newRecord || {})}
                                    </p>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>

                          <div className="rounded-xl border border-border/60 bg-background/70 p-3">
                            <p className="mb-2 flex items-center gap-2 text-sm font-medium">
                              <ShieldAlert className="h-4 w-4 text-muted-foreground" />
                              Alerts
                            </p>
                            <div className="space-y-2">
                              {alerts.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No active alerts.</p>
                              ) : (
                                alerts.map((a) => (
                                  <div key={a.id} className={`rounded-md border p-2 ${alertClass(a.level)}`}>
                                    <p className="text-xs font-semibold">{a.level.toUpperCase()} · {relTime(a.created_at)}</p>
                                    <p className="mt-1 text-xs">{a.message}</p>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  )
}
