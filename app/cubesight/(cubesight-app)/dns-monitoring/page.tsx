"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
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
import { Skeleton } from "@/components/ui/skeleton"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  AlertTriangle,
  Loader2,
  Search,
  ShieldAlert,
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
  lastResolverUsed?: string | null
  totalChecks: number
  lastCheckAt: string | null
  nextCheckAt?: string | null
  lastError?: string | null
  created_at?: string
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
  metadata?: Record<string, unknown> | null
  created_at: string
}

const RECORD_TYPES = ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA", "CAA", "SRV", "PTR"]
const LIVE_RECORD_LIMIT = 200
const MAX_RECORD_PAGES = 50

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

const intervalToMs = (value: number, unit: "seconds" | "minutes" | "hours") => {
  const normalizedValue = Math.max(1, Number(value) || 1)
  if (unit === "hours") return normalizedValue * 60 * 60 * 1000
  if (unit === "minutes") return normalizedValue * 60 * 1000
  return normalizedValue * 1000
}

const formatIntervalLabel = (value: number, unit: "seconds" | "minutes" | "hours") => {
  const normalizedValue = Math.max(1, Number(value) || 1)
  const label = normalizedValue === 1 ? unit.replace(/s$/, "") : unit
  return `${normalizedValue} ${label}`
}

const formatResolverChip = (resolver: string) => {
  const trimmed = resolver.trim()
  if (!trimmed) return "-"
  if (/^[a-z]+:\/\//i.test(trimmed)) return trimmed
  if (trimmed.includes(":")) return `udp://${trimmed}`
  return `udp://${trimmed}:53`
}

const safeStringArray = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [])

const mergeById = <T extends { id: number }>(existing: T[], incoming: T[]) => {
  const byId = new Map<number, T>()
  existing.forEach((item) => byId.set(item.id, item))
  incoming.forEach((item) => byId.set(item.id, item))
  return Array.from(byId.values()).sort((a, b) => b.id - a.id)
}

const formatDateTime = (value?: string | null) => {
  if (!value) return "n/a"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "n/a"
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
}

const formatAlertMetaLines = (alert: DnsAlert) => {
  const metadata = alert.metadata && typeof alert.metadata === "object" ? (alert.metadata as Record<string, unknown>) : null
  if (!metadata) return [] as string[]

  const lines: string[] = []
  if (typeof metadata.checkId === "number") {
    lines.push(`Check #${metadata.checkId}`)
  }

  const successful = metadata.successfulQueries
  const total = metadata.totalQueries
  if (typeof successful === "number" && typeof total === "number") {
    lines.push(`Queries: ${successful}/${total} successful`)
  }

  if (typeof metadata.errorMessage === "string" && metadata.errorMessage.trim()) {
    lines.push(`Error: ${metadata.errorMessage}`)
  }

  if (Array.isArray(metadata.changes) && metadata.changes.length > 0) {
    const compact = metadata.changes
      .slice(0, 3)
      .map((item) => {
        if (!item || typeof item !== "object") return ""
        const row = item as Record<string, unknown>
        const type = typeof row.type === "string" ? row.type : "CHANGE"
        const recordType = typeof row.recordType === "string" ? row.recordType : "DNS"
        return `${type} ${recordType}`
      })
      .filter(Boolean)
      .join(" · ")
    if (compact) lines.push(`Changes: ${compact}`)
  }

  return lines
}

const asRecord = (value: unknown): Record<string, unknown> | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

const getRecordSource = (value: Record<string, unknown> | null) => {
  if (!value) return null
  const source = value.source
  return typeof source === "string" && source.trim() ? source.trim() : null
}

const formatDnsRecord = (value: Record<string, unknown> | null) => {
  if (!value) return { primary: "n/a", secondary: "" }

  const display = typeof value.display === "string" ? value.display.trim() : ""
  const identity = typeof value.identity === "string" ? value.identity.trim() : ""
  const recordType = typeof value.recordType === "string" ? value.recordType.trim() : ""
  const source = typeof value.source === "string" ? value.source.trim() : ""
  const raw = asRecord(value.raw)

  const rawValue =
    typeof raw?.value === "string"
      ? raw.value
      : typeof raw?.address === "string"
        ? raw.address
        : typeof raw?.target === "string"
          ? raw.target
          : typeof raw?.exchange === "string"
            ? raw.exchange
            : typeof raw?.ns === "string"
              ? raw.ns
              : ""

  const primary = display || [identity, recordType, rawValue].filter(Boolean).join(" ") || JSON.stringify(value)

  const meta: string[] = []
  if (source) meta.push(source)
  if (typeof raw?.ttl === "number") meta.push(`ttl ${raw.ttl}`)
  if (typeof raw?.priority === "number") meta.push(`priority ${raw.priority}`)
  if (typeof raw?.port === "number") meta.push(`port ${raw.port}`)
  if (typeof raw?.weight === "number") meta.push(`weight ${raw.weight}`)

  return { primary, secondary: meta.join(" · ") }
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
  const [resolversText, setResolversText] = useState("")
  const [resolutionMode, setResolutionMode] = useState<"recursive" | "authoritative" | "both">("recursive")
  const [intervalValue, setIntervalValue] = useState("5")
  const [intervalUnit, setIntervalUnit] = useState<"seconds" | "minutes" | "hours">("seconds")
  const [timeoutSeconds, setTimeoutSeconds] = useState("5")
  const [search, setSearch] = useState("")
  const [selectedRecordTypes, setSelectedRecordTypes] = useState<string[]>([])
  const [editingMonitorId, setEditingMonitorId] = useState<number | null>(null)
  const [selectedMonitorId, setSelectedMonitorId] = useState<number | null>(null)
  const [isMonitorDialogOpen, setIsMonitorDialogOpen] = useState(false)
  const [monitors, setMonitors] = useState<DnsMonitor[]>([])
  const [stateMap, setStateMap] = useState<Record<number, DnsMonitor>>({})
  const [checksMap, setChecksMap] = useState<Record<number, DnsCheck[]>>({})
  const [changesMap, setChangesMap] = useState<Record<number, DnsChange[]>>({})
  const [alertsMap, setAlertsMap] = useState<Record<number, DnsAlert[]>>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [isSavingMonitor, setIsSavingMonitor] = useState(false)
  const [activeActionByMonitor, setActiveActionByMonitor] = useState<Record<number, "edit" | "pause" | "resume" | "delete" | null>>({})
  const autoRunTimerMapRef = useRef<Record<number, number>>({})
  const autoRunInFlightRef = useRef<Record<number, boolean>>({})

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
        Promise.all(
          rows.map(async (m) => [m.id, ((await apiClient.getDnsMonitorChecks(m.id, { page: 1, limit: LIVE_RECORD_LIMIT })).data?.data || []) as DnsCheck[]] as const),
        ),
        Promise.all(rows.map(async (m) => {
          const allChanges: DnsChange[] = []
          for (let page = 1; page <= MAX_RECORD_PAGES; page += 1) {
            const res = await apiClient.getDnsMonitorChanges(m.id, { page, limit: LIVE_RECORD_LIMIT })
            const data = (res.data?.data || []) as DnsChange[]
            if (data.length === 0) break
            allChanges.push(...data)
            if (data.length < LIVE_RECORD_LIMIT) break
          }
          return [m.id, allChanges] as const
        })),
        Promise.all(rows.map(async (m) => {
          const allAlerts: DnsAlert[] = []
          for (let page = 1; page <= MAX_RECORD_PAGES; page += 1) {
            const res = await apiClient.getDnsMonitorAlerts(m.id, { page, limit: LIVE_RECORD_LIMIT })
            const data = (res.data?.data || []) as DnsAlert[]
            if (data.length === 0) break
            allAlerts.push(...data)
            if (data.length < LIVE_RECORD_LIMIT) break
          }
          return [m.id, allAlerts] as const
        })),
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

  const fetchMonitorLiveData = useCallback(async (monitorId: number, forceFresh = false) => {
    if (!hasSingleOrganizationSelection) return
    const ts = Date.now()

    const fetchAllChanges = async () => {
      const allChanges: DnsChange[] = []
      for (let page = 1; page <= MAX_RECORD_PAGES; page += 1) {
        const res = forceFresh
          ? await apiClient.get(`/dns-monitoring/${monitorId}/changes?page=${page}&limit=${LIVE_RECORD_LIMIT}&_ts=${ts}`, undefined, true)
          : await apiClient.getDnsMonitorChanges(monitorId, { page, limit: LIVE_RECORD_LIMIT })
        const rows = (res.data?.data || []) as DnsChange[]
        if (rows.length === 0) break
        allChanges.push(...rows)
        if (rows.length < LIVE_RECORD_LIMIT) break
      }
      return allChanges
    }

    const fetchAllAlerts = async () => {
      const allAlerts: DnsAlert[] = []
      for (let page = 1; page <= MAX_RECORD_PAGES; page += 1) {
        const res = forceFresh
          ? await apiClient.get(`/dns-monitoring/${monitorId}/alerts?page=${page}&limit=${LIVE_RECORD_LIMIT}&_ts=${ts}`, undefined, true)
          : await apiClient.getDnsMonitorAlerts(monitorId, { page, limit: LIVE_RECORD_LIMIT })
        const rows = (res.data?.data || []) as DnsAlert[]
        if (rows.length === 0) break
        allAlerts.push(...rows)
        if (rows.length < LIVE_RECORD_LIMIT) break
      }
      return allAlerts
    }

    const [monitorRes, stateRes, checksRes, changesRes, alertsRes] = forceFresh
      ? await Promise.all([
          apiClient.get(`/dns-monitoring/${monitorId}?_ts=${ts}`, undefined, true),
          apiClient.get(`/dns-monitoring/${monitorId}/state?_ts=${ts}`, undefined, true),
          apiClient.get(`/dns-monitoring/${monitorId}/checks?page=1&limit=${LIVE_RECORD_LIMIT}&_ts=${ts}`, undefined, true),
          fetchAllChanges(),
          fetchAllAlerts(),
        ])
      : await Promise.all([
          apiClient.getDnsMonitor(monitorId),
          apiClient.getDnsMonitorState(monitorId),
          apiClient.getDnsMonitorChecks(monitorId, { page: 1, limit: LIVE_RECORD_LIMIT }),
          fetchAllChanges(),
          fetchAllAlerts(),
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
      setChecksMap((prev) => ({
        ...prev,
        [monitorId]: mergeById(prev[monitorId] || [], checksRes.data?.data as DnsCheck[]),
      }))
    }

    if (changesRes.length > 0) {
      setChangesMap((prev) => ({
        ...prev,
        [monitorId]: mergeById(prev[monitorId] || [], changesRes as DnsChange[]),
      }))
    }

    if (alertsRes.length > 0) {
      setAlertsMap((prev) => ({
        ...prev,
        [monitorId]: mergeById(prev[monitorId] || [], alertsRes as DnsAlert[]),
      }))
    }
  }, [hasSingleOrganizationSelection])

  const fetchMonitorStateOnly = useCallback(async (monitorId: number, forceFresh = false) => {
    if (!hasSingleOrganizationSelection) return
    const ts = Date.now()
    const stateRes = forceFresh
      ? await apiClient.get(`/dns-monitoring/${monitorId}/state?_ts=${ts}`, undefined, true)
      : await apiClient.getDnsMonitorState(monitorId)

    if (!stateRes.data) return
    const state = stateRes.data as DnsMonitor
    setStateMap((prev) => ({ ...prev, [monitorId]: state }))
    setMonitors((prev) => prev.map((item) => (item.id === monitorId ? { ...item, ...state } : item)))
  }, [hasSingleOrganizationSelection])

  useEffect(() => {
    Object.values(autoRunTimerMapRef.current).forEach((timerId) => {
      window.clearInterval(timerId)
    })
    autoRunTimerMapRef.current = {}

    if (!hasSingleOrganizationSelection || monitors.length === 0) {
      return
    }

    monitors.forEach((monitor) => {
      if (monitor.isPaused) return

      const everyMs = intervalToMs(monitor.intervalValue, monitor.intervalUnit)
      const timerId = window.setInterval(async () => {
        if (autoRunInFlightRef.current[monitor.id]) return
        autoRunInFlightRef.current[monitor.id] = true
        try {
          await fetchMonitorStateOnly(monitor.id, true)
        } finally {
          autoRunInFlightRef.current[monitor.id] = false
        }
      }, everyMs)

      autoRunTimerMapRef.current[monitor.id] = timerId
    })

    return () => {
      Object.values(autoRunTimerMapRef.current).forEach((timerId) => {
        window.clearInterval(timerId)
      })
      autoRunTimerMapRef.current = {}
    }
  }, [fetchMonitorStateOnly, hasSingleOrganizationSelection, monitors])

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
    return monitors.filter((m) => {
      const recordTypes = safeStringArray(m.recordTypes)
      const resolvers = safeStringArray(m.resolvers)
      return [m.domain, m.healthStatus, m.resolutionMode, recordTypes.join(" "), resolvers.join(" ")].join(" ").toLowerCase().includes(q)
    })
  }, [monitors, search])

  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedMonitorId(null)
      return
    }
    if (!selectedMonitorId || !filtered.some((item) => item.id === selectedMonitorId)) {
      setSelectedMonitorId(filtered[0]?.id ?? null)
    }
  }, [filtered, selectedMonitorId])

  const selectedMonitor = useMemo(() => {
    if (!selectedMonitorId) return null
    return filtered.find((item) => item.id === selectedMonitorId) ?? null
  }, [filtered, selectedMonitorId])

  const stats = useMemo(() => {
    const totalChecks = monitors.reduce((a, m) => a + (Number(m.totalChecks) || 0), 0)
    const avgSuccess = monitors.length ? (monitors.reduce((a, m) => a + (m.successRate || 0), 0) / monitors.length).toFixed(1) : "0.0"
    const latRows = monitors.filter((m) => typeof m.lastLatencyMs === "number")
    const avgLatency = latRows.length ? (latRows.reduce((a, m) => a + Number(m.lastLatencyMs || 0), 0) / latRows.length).toFixed(1) : "0.0"
    const latest = [...monitors].sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))[0]
    return [
      { label: "Total checks", value: totalChecks.toLocaleString("en-GB") },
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

  const onCreateOrUpdate = async () => {
    if (!hasSingleOrganizationSelection || !selectedOrgNumericId) {
      return setError("Select exactly one organization to manage DNS monitors")
    }
    if (!selectedOrgNumericId) return setError("Select an organization first")
    if (!domain.trim()) return setError("Domain is required")
    if (selectedRecordTypes.length === 0) return setError("Select at least one record type")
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
          const runRes = await apiClient.runDnsMonitorNow(createdMonitorId)
          if (runRes.error) {
            setError(runRes.error)
          }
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
      setSelectedRecordTypes(m.recordTypes?.length ? m.recordTypes : [])
      setIsMonitorDialogOpen(true)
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
    setResolversText("")
    setResolutionMode("recursive")
    setIntervalValue("5")
    setIntervalUnit("seconds")
    setTimeoutSeconds("5")
    setSelectedRecordTypes([])
    setIsMonitorDialogOpen(false)
  }

  const onOpenCreateMonitorDialog = () => {
    setEditingMonitorId(null)
    setDomain("")
    setResolversText("")
    setResolutionMode("recursive")
    setIntervalValue("5")
    setIntervalUnit("seconds")
    setTimeoutSeconds("5")
    setSelectedRecordTypes([])
    setIsMonitorDialogOpen(true)
  }

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-(--sidebar-offset,16rem) transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex min-h-0 flex-1 flex-col p-4 sm:p-6">
          <div className="w-full space-y-6">
            <section className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-3xl font-bold">DNS Monitoring</h1>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Create monitors, run checks, and review DNS drift or alert activity.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">
                    {hasSingleOrganizationSelection ? (selectedOrganizationName || `Org #${selectedOrgNumericId}`) : "Select one organization"}
                  </Badge>
                  <Button
                    type="button"
                    className="cursor-pointer"
                    disabled={!hasSingleOrganizationSelection}
                    onClick={onOpenCreateMonitorDialog}
                  >
                    {editingMonitorId ? "Create another monitor" : "Create monitor"}
                  </Button>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {loading
                  ? Array.from({ length: 4 }).map((_, index) => (
                      <Card key={`stats-loader-${index}`}>
                        <CardContent className="space-y-2 pt-5">
                          <Skeleton className="h-3 w-24" />
                          <Skeleton className="h-8 w-28" />
                        </CardContent>
                      </Card>
                    ))
                  : stats.map((item) => (
                      <Card key={item.label}>
                        <CardContent className="pt-4 pb-4">
                          <p className="text-xs uppercase tracking-wide text-muted-foreground">{item.label}</p>
                          <p className="mt-1 text-2xl font-semibold leading-none">{item.value}</p>
                        </CardContent>
                      </Card>
                    ))}
              </div>
            </section>

            {error ? (
              <Card className="border-rose-500/40">
                <CardContent className="flex items-center gap-2 pt-6 text-sm text-rose-400">
                  <AlertTriangle className="h-4 w-4" />
                  {error}
                </CardContent>
              </Card>
            ) : null}

            {!hasSingleOrganizationSelection ? (
              <Card className="border-amber-500/40">
                <CardContent className="flex items-center gap-2 pt-6 text-sm text-amber-300">
                  <ShieldAlert className="h-4 w-4" />
                  Select exactly one organization from the header to manage DNS monitors.
                </CardContent>
              </Card>
            ) : null}

            <section className="space-y-4">
              <Card>
                <CardContent className="grid gap-3 pt-6 lg:grid-cols-[1fr_auto] lg:items-center">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="search"
                      className="pl-9"
                      placeholder="Search domain, resolver, status, record type"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {summary.map((item) => (
                      <Badge key={item.label} variant="outline">
                        {item.label}: {item.value}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {loading ? (
                <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
                  <Card>
                    <CardHeader className="pb-3">
                      <Skeleton className="h-5 w-36" />
                      <Skeleton className="h-3 w-52" />
                    </CardHeader>
                    <CardContent className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
                      {Array.from({ length: 6 }).map((_, index) => (
                        <div key={`registry-loader-${index}`} className="rounded-lg border px-3 py-2">
                          <Skeleton className="h-4 w-40" />
                          <Skeleton className="mt-2 h-3 w-52" />
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="space-y-3 border-b">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-2">
                          <Skeleton className="h-6 w-48" />
                          <Skeleton className="h-3 w-64" />
                        </div>
                        <Skeleton className="h-6 w-20" />
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <div key={`meta-loader-${idx}`} className="rounded-md border px-3 py-2">
                            <Skeleton className="h-3 w-16" />
                            <Skeleton className="mt-2 h-4 w-20" />
                          </div>
                        ))}
                      </div>
                    </CardHeader>
                    <CardContent className="grid gap-3 pt-4 xl:grid-cols-3">
                      {Array.from({ length: 3 }).map((_, colIdx) => (
                        <div key={`panel-loader-${colIdx}`} className="space-y-2 rounded-md border p-3">
                          <Skeleton className="h-3 w-24" />
                          {Array.from({ length: 3 }).map((__, rowIdx) => (
                            <div key={`panel-loader-${colIdx}-${rowIdx}`} className="rounded-md border px-2 py-2">
                              <Skeleton className="h-3 w-28" />
                              <Skeleton className="mt-2 h-3 w-full" />
                            </div>
                          ))}
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </div>
              ) : null}

              {!loading && filtered.length === 0 ? (
                <Card>
                  <CardContent className="pt-6 text-sm text-muted-foreground">No DNS monitors found.</CardContent>
                </Card>
              ) : null}

              {!loading && filtered.length > 0 ? (
                <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">Monitor Registry</CardTitle>
                      <CardDescription>Select a monitor to inspect checks, changes, and alerts.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {filtered.map((m, idx) => {
                        const state = stateMap[m.id] || m
                        const isSelected = selectedMonitorId === m.id
                        const monitorRecordTypes = safeStringArray(m.recordTypes)
                        const monitorKey = `monitor-${m.id ?? "unknown"}-${m.domain ?? "domain"}-${idx}`
                        return (
                          <button
                            key={monitorKey}
                            type="button"
                            onClick={() => setSelectedMonitorId(m.id)}
                            className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                              isSelected ? "border-primary bg-primary/10" : "border-border hover:bg-muted/40"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-sm font-medium">{m.domain}</p>
                              <Badge variant="outline" className={statusBadgeClass(state.healthStatus)}>
                                {state.healthStatus}
                              </Badge>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {monitorRecordTypes.join(", ")} · next {relTime(state.nextCheckAt || null)}
                            </p>
                          </button>
                        )
                      })}
                    </CardContent>
                  </Card>

                  {selectedMonitor ? (
                    <Card>
                      <CardHeader className="space-y-3 border-b">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <CardTitle className="text-xl">{selectedMonitor.domain}</CardTitle>
                            <CardDescription>
                              Updated {relTime(selectedMonitor.updated_at)} · next {relTime((stateMap[selectedMonitor.id] || selectedMonitor).nextCheckAt || null)}
                            </CardDescription>
                          </div>
                          <Badge variant="outline" className={statusBadgeClass((stateMap[selectedMonitor.id] || selectedMonitor).healthStatus)}>
                            {(stateMap[selectedMonitor.id] || selectedMonitor).healthStatus}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap gap-2 text-xs">
                          <Badge variant="outline">{safeStringArray(selectedMonitor.recordTypes).join(", ")}</Badge>
                          <Badge variant="outline">{selectedMonitor.resolutionMode} mode</Badge>
                          <Badge variant="outline">{safeStringArray(selectedMonitor.resolvers).length} resolvers</Badge>
                          <Badge variant="outline">{selectedMonitor.successRate.toFixed(1)}% success</Badge>
                          <Badge variant="outline">
                            {typeof selectedMonitor.lastLatencyMs === "number" ? `${selectedMonitor.lastLatencyMs.toFixed(1)} ms` : "n/a latency"}
                          </Badge>
                          <Badge variant="outline">Check every {formatIntervalLabel(selectedMonitor.intervalValue, selectedMonitor.intervalUnit)}</Badge>
                          <Badge variant="outline">{Math.max(1, Number(selectedMonitor.timeoutSeconds) || 1)}s timeout</Badge>
                          <Badge variant="outline">{(Number(selectedMonitor.totalChecks) || 0).toLocaleString("en-GB")} checks</Badge>
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs">
                          {safeStringArray(selectedMonitor.resolvers).map((resolver, idx) => (
                            <Badge key={`${selectedMonitor.id}-resolver-${idx}`} variant="outline">
                              {formatResolverChip(resolver)}
                            </Badge>
                          ))}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="cursor-pointer"
                            disabled={Boolean(activeActionByMonitor[selectedMonitor.id])}
                            onClick={() => void onEdit(selectedMonitor.id)}
                          >
                            {activeActionByMonitor[selectedMonitor.id] === "edit" ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
                            Edit
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            className="cursor-pointer"
                            disabled={Boolean(activeActionByMonitor[selectedMonitor.id])}
                            onClick={() => void onTogglePause(selectedMonitor.id, selectedMonitor.isPaused)}
                          >
                            {activeActionByMonitor[selectedMonitor.id] === "pause" || activeActionByMonitor[selectedMonitor.id] === "resume" ? (
                              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                            ) : null}
                            {selectedMonitor.isPaused ? "Resume" : "Pause"}
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            className="cursor-pointer"
                            disabled={Boolean(activeActionByMonitor[selectedMonitor.id])}
                            onClick={() => void onDelete(selectedMonitor.id)}
                          >
                            {activeActionByMonitor[selectedMonitor.id] === "delete" ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
                            Delete
                          </Button>
                        </div>
                      </CardHeader>

                      <CardContent className="grid gap-3 pt-4 xl:grid-cols-3">
                        <div className="flex h-[420px] flex-col rounded-md border p-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Latest checks</p>
                          <div className="mt-2 flex-1 space-y-2 overflow-y-auto pr-1">
                            {(checksMap[selectedMonitor.id] || []).length === 0 ? (
                              <p className="text-xs text-muted-foreground">No checks available.</p>
                            ) : (
                              (checksMap[selectedMonitor.id] || []).map((c) => (
                                <div key={c.id} className="rounded-md border px-2 py-1.5 text-xs">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium">{c.resolverUsed || "-"}</span>
                                    <Badge variant="outline" className={statusBadgeClass(c.healthStatus)}>
                                      {c.healthStatus}
                                    </Badge>
                                  </div>
                                  <p className="mt-1 text-muted-foreground">
                                    {relTime(c.checkedAt)} · rcode {c.responseCode || "n/a"} · latency {typeof c.latencyMs === "number" ? `${c.latencyMs.toFixed(1)} ms` : "n/a"}
                                  </p>
                                </div>
                              ))
                            )}
                          </div>
                        </div>

                        <div className="flex h-[420px] flex-col rounded-md border p-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Record changes</p>
                          <div className="mt-2 flex-1 space-y-2 overflow-y-auto pr-1">
                            {(changesMap[selectedMonitor.id] || []).length === 0 ? (
                              <p className="text-xs text-muted-foreground">No changes detected.</p>
                            ) : (
                            (changesMap[selectedMonitor.id] || []).map((ch, index) => {
                              const oldRecord = asRecord(ch.oldRecord)
                              const newRecord = asRecord(ch.newRecord)
                              const oldFormatted = formatDnsRecord(oldRecord)
                              const newFormatted = formatDnsRecord(newRecord)
                              const source = getRecordSource(oldRecord) || getRecordSource(newRecord) || "-"
                              const monitorChecks = checksMap[selectedMonitor.id] || []
                              const lastSuccess = monitorChecks.find((check) => check.healthStatus === "healthy")?.checkedAt || null
                              const lastFailure = monitorChecks.find((check) => check.healthStatus === "error" || check.healthStatus === "warning")?.checkedAt || null

                              const changeKey = `${selectedMonitor.id}-${ch.id}-${ch.recordType}-${ch.created_at}-${index}`
                              return (
                                <div key={changeKey} className={`rounded-md border p-2 ${changeClass(ch.changeType)}`}>
                                  <p className="text-xs font-semibold">{ch.recordType} via {source}</p>
                                  <p className="mt-1 text-xs text-muted-foreground">
                                    {selectedMonitor.resolutionMode} · {source} · {relTime(ch.created_at)}
                                  </p>
                                  <p className="mt-1 text-xs text-muted-foreground">baseline {ch.changeType === "MODIFIED" ? "changed" : "stable"}</p>
                                  <p className="mt-1 break-all text-xs text-muted-foreground">
                                    {oldFormatted.primary} {"|"} {newFormatted.primary}
                                  </p>
                                  <p className="mt-1 text-xs text-muted-foreground">
                                    First seen: {formatDateTime(selectedMonitor.created_at || selectedMonitor.updated_at)} · Last status change: {formatDateTime(ch.created_at)}
                                  </p>
                                  <p className="mt-1 text-xs text-muted-foreground">
                                    Last success: {formatDateTime(lastSuccess)} · Last failure: {formatDateTime(lastFailure)}
                                  </p>
                                </div>
                              )
                            })
                            )}
                          </div>
                        </div>

                        <div className="flex h-[420px] flex-col rounded-md border p-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Alerts</p>
                          <div className="mt-2 flex-1 space-y-2 overflow-y-auto pr-1">
                            {(alertsMap[selectedMonitor.id] || []).length === 0 ? (
                              <p className="text-xs text-muted-foreground">No active alerts.</p>
                            ) : (
                              (alertsMap[selectedMonitor.id] || []).map((a) => {
                                const metadata = asRecord(a.metadata)
                                const resolver = typeof metadata?.sourceResolver === "string" ? metadata.sourceResolver : "-"
                                const metaLines = formatAlertMetaLines(a)
                                return (
                                  <div key={a.id} className={`rounded-md border p-2 ${alertClass(a.level)}`}>
                                    <p className="text-xs font-semibold">{a.level.toUpperCase()} alert</p>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                      {selectedMonitor.resolutionMode} · {resolver} · {relTime(a.created_at)}
                                    </p>
                                    <p className="mt-1 text-xs">{a.message}</p>
                                    {metaLines.map((line, index) => (
                                      <p key={`${a.id}-meta-${index}`} className="mt-1 text-xs text-muted-foreground">
                                        {line}
                                      </p>
                                    ))}
                                  </div>
                                )
                              })
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ) : null}
                </div>
              ) : null}
            </section>

            <Dialog
              open={isMonitorDialogOpen}
              onOpenChange={(open) => {
                if (!open) {
                  onCancelEdit()
                  return
                }
                setIsMonitorDialogOpen(true)
              }}
            >
              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                  <DialogTitle>{editingMonitorId ? "Edit DNS monitor" : "Create DNS monitor"}</DialogTitle>
                  <DialogDescription>
                    {hasSingleOrganizationSelection
                      ? `Organization: ${selectedOrganizationName || `#${selectedOrgNumericId}`}`
                      : "Select one organization from the header to continue."}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">Domain or IP</label>
                    <Input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="example.com" disabled={!hasSingleOrganizationSelection} />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground">Resolution mode</label>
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
                      <label className="text-xs font-medium text-muted-foreground">Timeout (seconds)</label>
                      <Input type="number" min={1} value={timeoutSeconds} onChange={(e) => setTimeoutSeconds(e.target.value)} disabled={!hasSingleOrganizationSelection} />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">Resolvers (one per line)</label>
                    <Textarea value={resolversText} onChange={(e) => setResolversText(e.target.value)} className="min-h-24" disabled={!hasSingleOrganizationSelection} />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground">Interval value</label>
                      <Input type="number" min={1} value={intervalValue} onChange={(e) => setIntervalValue(e.target.value)} disabled={!hasSingleOrganizationSelection} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground">Interval unit</label>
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

                  <p className="text-xs text-muted-foreground">{intervalPreview}</p>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-muted-foreground">Record types</label>
                      <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setSelectedRecordTypes(RECORD_TYPES)} disabled={!hasSingleOrganizationSelection}>
                        Select all
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {RECORD_TYPES.map((type) => {
                        const selected = selectedRecordTypes.includes(type)
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setSelectedRecordTypes((prev) => (prev.includes(type) ? prev.filter((x) => x !== type) : [...prev, type]))}
                            disabled={!hasSingleOrganizationSelection}
                            className={`rounded-md border px-3 py-2 text-left text-sm transition-colors ${
                              selected ? "border-primary bg-primary/10 text-foreground" : "border-border bg-background text-muted-foreground hover:bg-muted/40"
                            }`}
                          >
                            {type}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                <DialogFooter className="gap-2">
                  <Button type="button" variant="outline" onClick={onCancelEdit}>
                    Cancel
                  </Button>
                  <Button type="button" disabled={isSavingMonitor || !hasSingleOrganizationSelection} onClick={() => void onCreateOrUpdate()}>
                    {isSavingMonitor ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    {editingMonitorId ? "Save changes" : "Create monitor"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </main>
      </div>
    </div>
  )
}
