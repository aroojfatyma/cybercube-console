"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { DnsDashboardSkeleton } from "@/components/dns-monitoring/dns-dashboard-skeleton"
import { DnsEmptyState } from "@/components/dns-monitoring/dns-empty-state"
import { DnsHeroHeader } from "@/components/dns-monitoring/dns-hero-header"
import { DnsMonitorFormDialog } from "@/components/dns-monitoring/dns-monitor-form-dialog"
import { DnsMonitorInspector } from "@/components/dns-monitoring/dns-monitor-inspector"
import {
  DnsMonitorsDirectory,
  type DnsStatusFilter,
} from "@/components/dns-monitoring/dns-monitors-directory"
import { DnsOverviewPanel } from "@/components/dns-monitoring/dns-overview-panel"
import { Card, CardContent } from "@/components/ui/card"
import { apiClient } from "@/lib/api-client"
import {
  buildDnsMonitorApiPayload,
  buildMonitorTargets,
  buildWarningErrorLogs,
  formatNotificationEmailForDisplay,
  formatResolversForForm,
  intervalToMs,
  validateDnsMonitorForm,
  LIVE_RECORD_LIMIT,
  MAX_RECORD_PAGES,
  mergeById,
  type DnsAlert,
  type DnsChange,
  type DnsCheck,
  type DnsMonitor,
} from "@/lib/dns-monitoring"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useCubeSightRbac } from "@/hooks/use-cubesight-rbac"
import { useOrgScopedCredits } from "@/hooks/use-org-scoped-credits"
import { creditDisplayRemaining } from "@/lib/me-subscription-credits"
import { notifyCreditError } from "@/lib/credit-error-toast"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { dnsType } from "@/components/dns-monitoring/dns-typography"
import { AlertTriangle, ShieldAlert } from "lucide-react"

export default function DNSMonitoringPage() {
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useCubeSightUI()
  const { isInternalActor, isClientActor, canManageDnsMonitors } = useCubeSightRbac()
  const [monitorName, setMonitorName] = useState("")
  const [domain, setDomain] = useState("")
  const [resolversText, setResolversText] = useState("")
  const [resolutionMode, setResolutionMode] = useState<"recursive" | "authoritative" | "both">("recursive")
  const [intervalValue, setIntervalValue] = useState("5")
  const [intervalUnit, setIntervalUnit] = useState<"seconds" | "minutes" | "hours">("seconds")
  const [timeoutSeconds, setTimeoutSeconds] = useState("5")
  const [notificationEmail, setNotificationEmail] = useState("")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<DnsStatusFilter>("all")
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

  const organizationLabel = hasSingleOrganizationSelection
    ? selectedOrganizationName || `Org #${selectedOrgNumericId}`
    : "Select one organization"

  const dnsCredits = useOrgScopedCredits({
    isInternalUser: isInternalActor,
    enabled: hasSingleOrganizationSelection,
    selectedOrganizations,
    organizations,
    creditType: "dns_monitors",
    platform: "EASM",
  })

  const dnsMonitorSlotsRemaining = creditDisplayRemaining(dnsCredits.creditSummary)
  const canAddDnsMonitor =
    hasSingleOrganizationSelection &&
    (dnsCredits.creditSummary == null ||
      dnsCredits.creditSummary.unlimited ||
      dnsCredits.creditSummary.remaining > 0)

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
        if (exists) return prev.map((item) => (item.id === monitorId ? monitor : item))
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

    setChangesMap((prev) => ({ ...prev, [monitorId]: mergeById(prev[monitorId] || [], changesRes as DnsChange[]) }))
    setAlertsMap((prev) => ({ ...prev, [monitorId]: mergeById(prev[monitorId] || [], alertsRes as DnsAlert[]) }))
  }, [hasSingleOrganizationSelection])

  useEffect(() => {
    Object.values(autoRunTimerMapRef.current).forEach((timerId) => window.clearInterval(timerId))
    autoRunTimerMapRef.current = {}

    if (!hasSingleOrganizationSelection || monitors.length === 0) return

    monitors.forEach((monitor) => {
      if (monitor.isPaused) return
      const everyMs = intervalToMs(monitor.intervalValue, monitor.intervalUnit)
      const timerId = window.setInterval(async () => {
        if (autoRunInFlightRef.current[monitor.id]) return
        autoRunInFlightRef.current[monitor.id] = true
        try {
          await fetchMonitorLiveData(monitor.id, true)
        } finally {
          autoRunInFlightRef.current[monitor.id] = false
        }
      }, everyMs)
      autoRunTimerMapRef.current[monitor.id] = timerId
    })

    return () => {
      Object.values(autoRunTimerMapRef.current).forEach((timerId) => window.clearInterval(timerId))
      autoRunTimerMapRef.current = {}
    }
  }, [fetchMonitorLiveData, hasSingleOrganizationSelection, monitors])

  const scheduleMonitorRealtimeSync = useCallback((monitorId: number) => {
    window.setTimeout(() => void fetchMonitorLiveData(monitorId, true), 1000)
    window.setTimeout(() => void fetchMonitorLiveData(monitorId, true), 2500)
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
    return monitors.filter((m) => {
      const state = stateMap[m.id] || m
      const displayStatus = m.isPaused ? "paused" : state.healthStatus
      if (statusFilter !== "all" && displayStatus !== statusFilter) return false
      if (!q) return true
      const recordTypes = Array.isArray(m.recordTypes) ? m.recordTypes : []
      const resolvers = Array.isArray(m.resolvers) ? m.resolvers : []
      const notifyEmail = formatNotificationEmailForDisplay(m.notificationEmail)
      return [m.name, m.domain, displayStatus, m.resolutionMode, recordTypes.join(" "), resolvers.join(" "), notifyEmail]
        .join(" ")
        .toLowerCase()
        .includes(q)
    })
  }, [monitors, search, stateMap, statusFilter])

  const overview = useMemo(() => {
    const running = monitors.filter((m) => !m.isPaused)
    const fleetScore = running.length
      ? running.reduce((a, m) => a + (m.successRate || 0), 0) / running.length
      : null
    const latRows = monitors.filter((m) => typeof m.lastLatencyMs === "number")
    const avgLatencyMs = latRows.length
      ? latRows.reduce((a, m) => a + Number(m.lastLatencyMs || 0), 0) / latRows.length
      : null
    const totalChecks = monitors.reduce((a, m) => a + (Number(m.totalChecks) || 0), 0)
    const healthy = monitors.filter((m) => !m.isPaused && (stateMap[m.id] || m).healthStatus === "healthy").length
    const warning = monitors.filter((m) => !m.isPaused && (stateMap[m.id] || m).healthStatus === "warning").length
    const error = monitors.filter((m) => !m.isPaused && (stateMap[m.id] || m).healthStatus === "error").length
    const paused = monitors.filter((m) => m.isPaused).length
    return {
      fleetScore,
      totalChecks,
      avgLatencyMs,
      errorCount: error,
      runningCount: running.length,
      segments: [
        { key: "healthy", label: "Healthy", count: healthy, color: "bg-emerald-500" },
        { key: "warning", label: "Warning", count: warning, color: "bg-amber-500" },
        { key: "error", label: "Error", count: error, color: "bg-rose-500" },
        { key: "paused", label: "Paused", count: paused, color: "bg-slate-500" },
      ],
    }
  }, [monitors, stateMap])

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

  const selectedMonitorTargets = useMemo(() => {
    if (!selectedMonitor) return []
    return buildMonitorTargets(selectedMonitor, checksMap[selectedMonitor.id] || [], changesMap[selectedMonitor.id] || [])
  }, [changesMap, checksMap, selectedMonitor])

  const selectedMonitorEventLogs = useMemo(() => {
    if (!selectedMonitor) return []
    return buildWarningErrorLogs(selectedMonitor, changesMap[selectedMonitor.id] || [], checksMap[selectedMonitor.id] || [])
  }, [changesMap, checksMap, selectedMonitor])

  const selectedMonitorState = useMemo(() => {
    if (!selectedMonitor) return null
    return stateMap[selectedMonitor.id] || selectedMonitor
  }, [selectedMonitor, stateMap])

  const onCreateOrUpdate = async () => {
    if (!canManageDnsMonitors) return
    if (!hasSingleOrganizationSelection || !selectedOrgNumericId) {
      return setError("Select exactly one organization to manage DNS monitors")
    }
    if (!editingMonitorId) {
      if (isInternalActor) {
        const billingOrg = await dnsCredits.ensureBillingOrg()
        if (billingOrg == null) return
        const billingSub = await dnsCredits.ensureBillingSubscription()
        if (billingSub == null && dnsCredits.needsSubscriptionPick) return
      }
      const remaining = await dnsCredits.getRemainingForPrecheck()
      if (remaining != null && remaining <= 0) {
        toast.error("No DNS monitor slots remaining", {
          description:
            "You have reached the DNS monitor limit for this subscription. Contact your administrator to request more.",
        })
        return
      }
    }
    const formError = validateDnsMonitorForm({
      domain,
      resolversText,
      resolutionMode,
      intervalValue,
      intervalUnit,
      timeoutSeconds,
      selectedRecordTypes,
      notificationEmail,
    })
    if (formError) return setError(formError)
    setIsSavingMonitor(true)
    setError(null)
    const payload = buildDnsMonitorApiPayload(selectedOrgNumericId, {
      monitorName,
      domain,
      resolversText,
      resolutionMode,
      intervalValue,
      intervalUnit,
      timeoutSeconds,
      selectedRecordTypes,
      notificationEmail,
    })
    try {
      const res = editingMonitorId
        ? await apiClient.updateDnsMonitor(editingMonitorId, payload)
        : await apiClient.createDnsMonitor(payload, dnsCredits.getCreditRequestInit())
      if (res.error) {
        if (notifyCreditError(res.error)) {
          void dnsCredits.reloadCredits()
        } else {
          setError(res.error)
        }
        return
      }
      if (!editingMonitorId) {
        void dnsCredits.reloadCredits({ silent: true })
      }
      onCancelEdit()
      if (editingMonitorId) {
        await fetchMonitorLiveData(editingMonitorId, true)
        scheduleMonitorRealtimeSync(editingMonitorId)
      } else {
        const createdMonitorId = getMonitorIdFromResponse(res.data)
        if (createdMonitorId) {
          const runRes = await apiClient.runDnsMonitorNow(createdMonitorId)
          if (runRes.error) setError(runRes.error)
          await fetchMonitorLiveData(createdMonitorId, true)
          scheduleMonitorRealtimeSync(createdMonitorId)
          window.setTimeout(() => void refresh(true), 1800)
        } else {
          await refresh(true)
          window.setTimeout(() => void refresh(true), 1200)
        }
      }
    } finally {
      setIsSavingMonitor(false)
    }
  }

  const onEdit = async (id: number) => {
    if (!canManageDnsMonitors || !hasSingleOrganizationSelection) return
    setActiveActionByMonitor((prev) => ({ ...prev, [id]: "edit" }))
    try {
      const response = await apiClient.getDnsMonitor(id)
      if (response.error || !response.data) return setError(response.error || "Failed to load monitor")
      const m = response.data as DnsMonitor
      setEditingMonitorId(id)
      setMonitorName(m.name?.trim() || "")
      setDomain(m.domain || "")
      setResolversText(formatResolversForForm(m.resolvers))
      setResolutionMode((m.resolutionMode || "recursive") as "recursive" | "authoritative" | "both")
      setIntervalValue(String(m.intervalValue || 1))
      setIntervalUnit((m.intervalUnit || "seconds") as "seconds" | "minutes" | "hours")
      setTimeoutSeconds(String(m.timeoutSeconds || 5))
      setSelectedRecordTypes(m.recordTypes?.length ? m.recordTypes : [])
      setNotificationEmail(formatNotificationEmailForDisplay(m.notificationEmail))
      setIsMonitorDialogOpen(true)
    } finally {
      setActiveActionByMonitor((prev) => ({ ...prev, [id]: null }))
    }
  }

  const onTogglePause = async (id: number, isPaused: boolean) => {
    if (!canManageDnsMonitors || !hasSingleOrganizationSelection) return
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
    if (!canManageDnsMonitors || !hasSingleOrganizationSelection) return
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
      window.setTimeout(() => void refresh(true), 1200)
    } finally {
      setActiveActionByMonitor((prev) => ({ ...prev, [id]: null }))
    }
  }

  const onCancelEdit = () => {
    setEditingMonitorId(null)
    setMonitorName("")
    setDomain("")
    setResolversText("")
    setResolutionMode("recursive")
    setIntervalValue("5")
    setIntervalUnit("seconds")
    setTimeoutSeconds("5")
    setSelectedRecordTypes([])
    setNotificationEmail("")
    setIsMonitorDialogOpen(false)
  }

  const onOpenCreateMonitorDialog = async () => {
    if (!canManageDnsMonitors) return
    if (isInternalActor) {
      const billingOrg = await dnsCredits.ensureBillingOrg()
      if (billingOrg == null) return
      const billingSub = await dnsCredits.ensureBillingSubscription()
      if (billingSub == null && dnsCredits.needsSubscriptionPick) return
    }
    if (!canAddDnsMonitor) {
      toast.error("No DNS monitor slots remaining", {
        description:
          "You have reached the DNS monitor limit for this subscription. Contact your administrator to request more.",
      })
      return
    }
    setEditingMonitorId(null)
    setMonitorName("")
    setDomain("")
    setResolversText("")
    setResolutionMode("recursive")
    setIntervalValue("5")
    setIntervalUnit("seconds")
    setTimeoutSeconds("5")
    setSelectedRecordTypes([])
    setNotificationEmail("")
    setIsMonitorDialogOpen(true)
  }

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex min-w-0 w-full flex-col overflow-x-hidden px-3 py-3 pl-10 pr-3 sm:px-4 sm:pl-5 sm:pr-4 sm:py-4 md:px-4 md:py-5 lg:px-5 lg:py-6 xl:px-6 xl:py-7 2xl:px-8 2xl:py-8">
          <div className="mx-auto w-full min-w-0 max-w-full lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
            {hasSingleOrganizationSelection ? (
              <DnsHeroHeader
                organizationLabel={organizationLabel}
                monitorCount={monitors.length}
                runningCount={overview.runningCount}
                canManage={hasSingleOrganizationSelection && canManageDnsMonitors && canAddDnsMonitor}
                onCreateMonitor={() => void onOpenCreateMonitorDialog()}
                showCredits={
                  (isInternalActor || isClientActor) &&
                  (dnsCredits.creditLoading ||
                    dnsCredits.creditSummary != null ||
                    dnsCredits.needsHeaderOrgPick)
                }
                creditsLoading={dnsCredits.creditLoading}
                creditsRemaining={
                  dnsCredits.creditSummary != null && !dnsCredits.creditSummary.unlimited
                    ? dnsMonitorSlotsRemaining
                    : null
                }
                creditsOrgPickHint={
                  dnsCredits.needsHeaderOrgPick && dnsCredits.billingOrgNumericId == null
                    ? "Select one organization for DNS monitor slots"
                    : null
                }
              />
            ) : (
              <header className="mb-8">
                <h1 className={dnsType.pageTitle}>DNS Monitoring</h1>
                <p className={cn("mt-1", dnsType.bodyMuted)}>{organizationLabel}</p>
              </header>
            )}

            {error ? (
              <Card className="mb-6 border-destructive/40">
                <CardContent className="flex items-center gap-2 pt-6 text-sm text-destructive">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {error}
                </CardContent>
              </Card>
            ) : null}

            {!hasSingleOrganizationSelection ? (
              <Card className="border-dashed">
                <CardContent className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-amber-500" />
                  Select exactly one organization from the header to manage DNS monitors.
                </CardContent>
              </Card>
            ) : null}

            {hasSingleOrganizationSelection && loading ? <DnsDashboardSkeleton /> : null}

            {hasSingleOrganizationSelection && !loading && monitors.length === 0 ? (
              <DnsEmptyState
                canManage={hasSingleOrganizationSelection && canManageDnsMonitors && canAddDnsMonitor}
                onCreate={() => void onOpenCreateMonitorDialog()}
              />
            ) : null}

            {hasSingleOrganizationSelection && !loading && monitors.length > 0 ? (
              <div className="space-y-8">
                <DnsOverviewPanel
                  fleetScore={overview.fleetScore}
                  segments={overview.segments}
                  totalChecks={overview.totalChecks}
                  avgLatencyMs={overview.avgLatencyMs}
                  errorCount={overview.errorCount}
                />

                <DnsMonitorsDirectory
                  monitors={filtered}
                  stateMap={stateMap}
                  selectedId={selectedMonitorId}
                  search={search}
                  onSearchChange={setSearch}
                  statusFilter={statusFilter}
                  onStatusFilterChange={setStatusFilter}
                  onSelect={setSelectedMonitorId}
                />

                {selectedMonitor && selectedMonitorState ? (
                  <DnsMonitorInspector
                    monitor={selectedMonitor}
                    state={selectedMonitorState}
                    targets={selectedMonitorTargets}
                    eventLogs={selectedMonitorEventLogs}
                    activeAction={activeActionByMonitor[selectedMonitor.id] ?? null}
                    onEdit={() => void onEdit(selectedMonitor.id)}
                    onTogglePause={() => void onTogglePause(selectedMonitor.id, selectedMonitor.isPaused)}
                    onDelete={() => void onDelete(selectedMonitor.id)}
                  />
                ) : null}
              </div>
            ) : null}

            <DnsMonitorFormDialog
              open={isMonitorDialogOpen}
              onOpenChange={setIsMonitorDialogOpen}
              editingId={editingMonitorId}
              canManage={
                hasSingleOrganizationSelection &&
                canManageDnsMonitors &&
                (editingMonitorId != null || canAddDnsMonitor)
              }
              creditsLoading={dnsCredits.creditLoading}
              creditsRemaining={
                editingMonitorId == null &&
                dnsCredits.creditSummary != null &&
                !dnsCredits.creditSummary.unlimited
                  ? dnsMonitorSlotsRemaining
                  : null
              }
              organizationLabel={organizationLabel}
              monitorName={monitorName}
              setMonitorName={setMonitorName}
              domain={domain}
              setDomain={setDomain}
              resolversText={resolversText}
              setResolversText={setResolversText}
              resolutionMode={resolutionMode}
              setResolutionMode={setResolutionMode}
              intervalValue={intervalValue}
              setIntervalValue={setIntervalValue}
              intervalUnit={intervalUnit}
              setIntervalUnit={setIntervalUnit}
              timeoutSeconds={timeoutSeconds}
              setTimeoutSeconds={setTimeoutSeconds}
              selectedRecordTypes={selectedRecordTypes}
              setSelectedRecordTypes={setSelectedRecordTypes}
              notificationEmail={notificationEmail}
              setNotificationEmail={setNotificationEmail}
              intervalPreview={intervalPreview}
              isSaving={isSavingMonitor}
              onCancel={onCancelEdit}
              onSubmit={() => void onCreateOrUpdate()}
            />
          </div>
        </main>
      </div>
      {dnsCredits.creditBillingOrgDialog}
      {dnsCredits.creditBillingSubscriptionDialog}
    </div>
  )
}
