"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { UptimeDashboardSkeleton } from "@/components/uptime-monitoring/uptime-dashboard-skeleton"
import { UptimeEmptyState } from "@/components/uptime-monitoring/uptime-empty-state"
import { UptimeMonitorDetailPanel } from "@/components/uptime-monitoring/uptime-monitor-detail-panel"
import { UptimeMonitorFormDialog } from "@/components/uptime-monitoring/uptime-monitor-form-dialog"
import { UptimeHeroHeader } from "@/components/uptime-monitoring/uptime-hero-header"
import { UptimeStatsRow } from "@/components/uptime-monitoring/uptime-stats-row"
import { UptimeSelectMonitorEmpty } from "@/components/uptime-monitoring/uptime-select-monitor-empty"
import { UptimeTrackersSidebar } from "@/components/uptime-monitoring/uptime-trackers-sidebar"
import { Card, CardContent } from "@/components/ui/card"
import { apiClient } from "@/lib/api-client"
import { applyUptimeStreamMessage } from "@/lib/uptime-monitor-stream"
import { notifyCreditError } from "@/lib/credit-error-toast"
import { creditDisplayRemaining } from "@/lib/me-subscription-credits"
import {
  buildPartialCreateNotice,
  buildPausedMonitorNotice,
  buildUptimeCreatePayload,
  buildUptimeUpdatePayload,
  computeUptimeMonitorStats,
  createDefaultUptimeFormInput,
  findMonitorByTarget,
  findOrphanAfterFailedCreate,
  getDisplayStatus,
  getHeartbeatBucketLimit,
  getMonitorDisplayName,
  getMonitorIdFromResponse,
  isPartiallyProvisionedMonitor,
  mergeUptimeMonitorSocketUpdate,
  normalizeUptimeMonitor,
  normalizeUptimeMonitorStatus,
  normalizeUptimeTarget,
  parseUptimeConfigSchema,
  parseUptimeLogsResponse,
  parseUptimeWebsiteOptions,
  resolveUptimeMonitorSocketId,
  resolveUptimeMonitorSocketOrgId,
  parseUptimeApiError,
  uptimeMonitorToFormInput,
  UPTIME_LIST_REFRESH_MS,
  uptimeIntervalToMs,
  validateUptimeMonitorForm,
  type UptimeAnalytics,
  type UptimeAnalyticsPeriod,
  type UptimeConfigSchemaDefaults,
  type UptimeGroupedIncident,
  type UptimeMonitor,
  type UptimeMonitorFormInput,
  type UptimeStatusFilter,
  type UptimeUserError,
  type UptimeWebsiteOption,
} from "@/lib/uptime-monitoring"
import { cn } from "@/lib/utils"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useCubeSightRbac } from "@/hooks/use-cubesight-rbac"
import { useOrgScopedCredits } from "@/hooks/use-org-scoped-credits"
import { useUptimeMonitorSocket } from "@/hooks/use-uptime-monitor-socket"
import { useUptimeMonitorStream } from "@/hooks/use-uptime-monitor-stream"
import { uptimeType } from "@/components/uptime-monitoring/uptime-typography"
import type { UptimeMonitorUpdatedPayload } from "@/types/uptime-monitor-socket"
import { AlertTriangle, ShieldAlert } from "lucide-react"
import { toast } from "sonner"

type PaginatedUptimeMonitors = {
  data: UptimeMonitor[]
  total: number
  page: number
  limit: number
}

export default function UptimeMonitoringPage() {
  const searchParams = useSearchParams()
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useCubeSightUI()
  const { isInternalActor, isClientActor, canManageUptimeMonitors } = useCubeSightRbac()

  const [monitorForm, setMonitorForm] = useState<UptimeMonitorFormInput>(() => createDefaultUptimeFormInput())
  const [configSchema, setConfigSchema] = useState<UptimeConfigSchemaDefaults | null>(null)
  const [schemaLoading, setSchemaLoading] = useState(false)
  const [websites, setWebsites] = useState<UptimeWebsiteOption[]>([])
  const [websitesLoading, setWebsitesLoading] = useState(false)
  const [editingMonitorId, setEditingMonitorId] = useState<number | null>(null)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<UptimeStatusFilter>("all")
  const [analyticsPeriod, setAnalyticsPeriod] = useState<UptimeAnalyticsPeriod>("realtime")
  const [selectedMonitorId, setSelectedMonitorId] = useState<number | null>(null)
  const [isMonitorDialogOpen, setIsMonitorDialogOpen] = useState(false)
  const [monitors, setMonitors] = useState<UptimeMonitor[]>([])
  const [analyticsMap, setAnalyticsMap] = useState<Record<number, UptimeAnalytics>>({})
  const [groupedIncidentsMap, setGroupedIncidentsMap] = useState<Record<number, UptimeGroupedIncident[]>>({})
  const [analyticsLoadingMap, setAnalyticsLoadingMap] = useState<Record<number, boolean>>({})
  const [logsLoadingMap, setLogsLoadingMap] = useState<Record<number, boolean>>({})
  const [pageError, setPageError] = useState<UptimeUserError | null>(null)
  const [pageWarning, setPageWarning] = useState<UptimeUserError | null>(null)
  const [formError, setFormError] = useState<UptimeUserError | null>(null)
  const [loading, setLoading] = useState(true)
  const [isSavingMonitor, setIsSavingMonitor] = useState(false)
  const [activeActionByMonitor, setActiveActionByMonitor] = useState<
    Record<number, "edit" | "pause" | "resume" | "delete" | null>
  >({})
  const [deepLinkHandled, setDeepLinkHandled] = useState(false)
  const [incidentCountMap, setIncidentCountMap] = useState<Record<number, number>>({})
  const pollInFlightRef = useRef(false)
  const streamConnectedRef = useRef(false)
  const streamRefreshTimerRef = useRef<number | null>(null)
  const selectedPollTimerRef = useRef<number | null>(null)
  const listPollTimerRef = useRef<number | null>(null)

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

  const uptimeCredits = useOrgScopedCredits({
    isInternalUser: isInternalActor,
    enabled: hasSingleOrganizationSelection,
    selectedOrganizations,
    organizations,
    creditType: "uptime_monitors",
    platform: "EASM",
  })

  const uptimeMonitorSlotsRemaining = creditDisplayRemaining(uptimeCredits.creditSummary)
  const canAddUptimeMonitor =
    hasSingleOrganizationSelection &&
    (uptimeCredits.creditSummary == null ||
      uptimeCredits.creditSummary.unlimited ||
      uptimeCredits.creditSummary.remaining > 0)

  const refresh = useCallback(async (forceFresh = false) => {
    if (!hasSingleOrganizationSelection || !selectedOrgNumericId) {
      setLoading(false)
      setPageError(null)
      setMonitors([])
      return
    }
    setLoading(true)
    setPageError(null)
    try {
      const query = `organizationId=${selectedOrgNumericId}&page=1&limit=50${forceFresh ? "&refreshStatus=true" : ""}${forceFresh ? `&_ts=${Date.now()}` : ""}`
      const list = await apiClient.get(`/uptime-monitoring?${query}`, undefined, true)
      if (list.error || !list.data) {
        setMonitors([])
        setPageError(parseUptimeApiError(list.error || "Failed to load monitors", list.status))
        return
      }
      const payload = list.data as PaginatedUptimeMonitors
      setMonitors((Array.isArray(payload.data) ? payload.data : []).map(normalizeUptimeMonitor))
    } catch (e) {
      setMonitors([])
      setPageError(parseUptimeApiError(e instanceof Error ? e.message : "Failed to load monitors"))
    } finally {
      setLoading(false)
    }
  }, [hasSingleOrganizationSelection, selectedOrgNumericId])

  const refreshSilent = useCallback(async () => {
    if (!hasSingleOrganizationSelection || !selectedOrgNumericId) return
    try {
      const query = `organizationId=${selectedOrgNumericId}&page=1&limit=50&refreshStatus=true&_ts=${Date.now()}`
      const list = await apiClient.get(`/uptime-monitoring?${query}`, undefined, true)
      if (!list.error && list.data) {
        const payload = list.data as PaginatedUptimeMonitors
        setMonitors((Array.isArray(payload.data) ? payload.data : []).map(normalizeUptimeMonitor))
      }
    } catch {
      // Background refresh — no user-facing error.
    }
  }, [hasSingleOrganizationSelection, selectedOrgNumericId])

  const refreshSidebarMetrics = useCallback(async () => {
    if (!hasSingleOrganizationSelection || monitors.length === 0) return
    const entries = await Promise.all(
      monitors.map(async (m) => {
        const res = await apiClient.get(
          `/uptime-monitoring/${m.id}/analytics?period=24h&limit=30&_ts=${Date.now()}`,
          undefined,
          true,
        )
        const data = res.data as UptimeAnalytics | null
        const count = data?.summary?.incidents_count ?? data?.incidents?.length ?? 0
        const liveStatus = data?.monitor_details?.status
        return [m.id, { count, liveStatus }] as const
      }),
    )
    setIncidentCountMap(Object.fromEntries(entries.map(([id, entry]) => [id, entry.count])))
    setMonitors((prev) =>
      prev.map((monitor) => {
        const entry = entries.find(([id]) => id === monitor.id)?.[1]
        if (!entry?.liveStatus || monitor.isPaused) return monitor
        const nextStatus = normalizeUptimeMonitorStatus(entry.liveStatus)
        return nextStatus === monitor.status ? monitor : { ...monitor, status: nextStatus }
      }),
    )
  }, [hasSingleOrganizationSelection, monitors])

  const fetchMonitorDetail = useCallback(async (monitorId: number, period: UptimeAnalyticsPeriod, forceFresh = false) => {
    const ts = forceFresh ? `&_ts=${Date.now()}` : ""
    const heartbeatLimit = getHeartbeatBucketLimit(period)
    const [detailRes, analyticsRes, logsRes] = await Promise.all([
      apiClient.get(`/uptime-monitoring/${monitorId}?refresh=true${ts}`, undefined, true),
      apiClient.get(`/uptime-monitoring/${monitorId}/analytics?period=${period}&limit=${heartbeatLimit}${ts}`, undefined, true),
      apiClient.get(`/uptime-monitoring/${monitorId}/logs?period=${period}&limit=100${ts}`, undefined, true),
    ])

    if (detailRes.data) {
      const monitor = normalizeUptimeMonitor(detailRes.data as UptimeMonitor)
      const analytics = analyticsRes.data as UptimeAnalytics | undefined
      const liveStatus = analytics?.monitor_details?.status
      const merged = liveStatus && !monitor.isPaused
        ? normalizeUptimeMonitor({ ...monitor, status: normalizeUptimeMonitorStatus(liveStatus) })
        : monitor
      setMonitors((prev) => {
        const exists = prev.some((item) => item.id === monitorId)
        if (exists) return prev.map((item) => (item.id === monitorId ? merged : item))
        return [merged, ...prev]
      })
    }

    if (analyticsRes.data) {
      setAnalyticsMap((prev) => ({ ...prev, [monitorId]: analyticsRes.data as UptimeAnalytics }))
    }

    if (logsRes.data) {
      const incidents = parseUptimeLogsResponse(logsRes.data)
      setGroupedIncidentsMap((prev) => ({ ...prev, [monitorId]: incidents }))
    }
  }, [])

  const loadMonitorExtras = useCallback(
    async (monitorId: number, period: UptimeAnalyticsPeriod, forceFresh = false) => {
      setAnalyticsLoadingMap((prev) => ({ ...prev, [monitorId]: true }))
      setLogsLoadingMap((prev) => ({ ...prev, [monitorId]: true }))
      try {
        await fetchMonitorDetail(monitorId, period, forceFresh)
      } finally {
        setAnalyticsLoadingMap((prev) => ({ ...prev, [monitorId]: false }))
        setLogsLoadingMap((prev) => ({ ...prev, [monitorId]: false }))
      }
    },
    [fetchMonitorDetail],
  )

  const handleSocketMonitorUpdated = useCallback(
    (payload: UptimeMonitorUpdatedPayload) => {
      const monitorId = resolveUptimeMonitorSocketId(payload)
      if (!monitorId) return

      const orgId = resolveUptimeMonitorSocketOrgId(payload)
      if (orgId != null && selectedOrgNumericId != null && orgId !== selectedOrgNumericId) return

      setMonitors((prev) => {
        const idx = prev.findIndex((item) => item.id === monitorId)
        if (idx === -1) return prev
        const next = [...prev]
        next[idx] = mergeUptimeMonitorSocketUpdate(next[idx], payload)
        return next
      })

      if (selectedMonitorId === monitorId) {
        void fetchMonitorDetail(monitorId, analyticsPeriod, true)
      }
    },
    [analyticsPeriod, fetchMonitorDetail, selectedMonitorId, selectedOrgNumericId],
  )

  const handleStreamMessage = useCallback(
    (message: { eventName: string; data: string }) => {
      const monitorId = selectedMonitorId
      if (!monitorId) return

      const monitor = monitors.find((item) => item.id === monitorId) ?? null
      const analytics = analyticsMap[monitorId] ?? null
      const applied = applyUptimeStreamMessage({
        monitor,
        analytics,
        eventName: message.eventName,
        rawData: message.data,
      })
      if (!applied) return

      if (applied.monitor) {
        setMonitors((prev) => prev.map((item) => (item.id === monitorId ? applied.monitor! : item)))
      }
      if (applied.analytics) {
        setAnalyticsMap((prev) => ({ ...prev, [monitorId]: applied.analytics! }))
      }
      if (applied.refreshDetail) {
        if (streamRefreshTimerRef.current != null) {
          window.clearTimeout(streamRefreshTimerRef.current)
        }
        streamRefreshTimerRef.current = window.setTimeout(() => {
          void fetchMonitorDetail(monitorId, analyticsPeriod, true)
        }, 1500)
      }
    },
    [analyticsMap, analyticsPeriod, fetchMonitorDetail, monitors, selectedMonitorId],
  )

  useUptimeMonitorSocket({
    enabled: hasSingleOrganizationSelection,
    organizationId: selectedOrgNumericId,
    onMonitorUpdated: handleSocketMonitorUpdated,
    onFallbackRefresh: refreshSilent,
    pollIntervalMs: UPTIME_LIST_REFRESH_MS,
  })

  useEffect(() => {
    setMonitors([])
    setAnalyticsMap({})
    setGroupedIncidentsMap({})
    setDeepLinkHandled(false)
    setPageWarning(null)
    void refresh(true)
  }, [selectedOrganizations, refresh])

  useEffect(() => {
    if (!hasSingleOrganizationSelection || monitors.length === 0) {
      setIncidentCountMap({})
      return
    }
    let cancelled = false
    void (async () => {
      await refreshSidebarMetrics()
      if (cancelled) return
    })()
    return () => {
      cancelled = true
    }
  }, [hasSingleOrganizationSelection, monitors, refreshSidebarMetrics])

  useEffect(() => {
    if (selectedPollTimerRef.current != null) {
      window.clearInterval(selectedPollTimerRef.current)
      selectedPollTimerRef.current = null
    }
    if (!selectedMonitorId) return

    const monitor = monitors.find((item) => item.id === selectedMonitorId)
    if (!monitor || monitor.isPaused) return

    const everyMs = uptimeIntervalToMs(monitor.interval)
    selectedPollTimerRef.current = window.setInterval(() => {
      if (streamConnectedRef.current) return
      if (pollInFlightRef.current) return
      pollInFlightRef.current = true
      void fetchMonitorDetail(selectedMonitorId, analyticsPeriod, true).finally(() => {
        pollInFlightRef.current = false
      })
    }, everyMs)

    return () => {
      if (selectedPollTimerRef.current != null) {
        window.clearInterval(selectedPollTimerRef.current)
        selectedPollTimerRef.current = null
      }
    }
  }, [analyticsPeriod, fetchMonitorDetail, monitors, selectedMonitorId])

  useEffect(() => {
    if (!hasSingleOrganizationSelection) return

    listPollTimerRef.current = window.setInterval(() => {
      void refreshSilent()
      void refreshSidebarMetrics()
    }, UPTIME_LIST_REFRESH_MS)

    return () => {
      if (listPollTimerRef.current != null) {
        window.clearInterval(listPollTimerRef.current)
        listPollTimerRef.current = null
      }
    }
  }, [hasSingleOrganizationSelection, refreshSidebarMetrics, refreshSilent])

  const scheduleMonitorSync = useCallback(
    (monitorId: number) => {
      window.setTimeout(() => void loadMonitorExtras(monitorId, analyticsPeriod, true), 2000)
      window.setTimeout(() => void refresh(true), 2000)
    },
    [analyticsPeriod, loadMonitorExtras, refresh],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return monitors.filter((m) => {
      const displayStatus = getDisplayStatus(m)
      if (statusFilter !== "all" && displayStatus !== statusFilter) return false
      if (!q) return true
      return [getMonitorDisplayName(m), m.target, displayStatus, m.type].join(" ").toLowerCase().includes(q)
    })
  }, [monitors, search, statusFilter])

  const stats = useMemo(() => computeUptimeMonitorStats(monitors), [monitors])

  useEffect(() => {
    const monitorParam = searchParams.get("monitor")
    if (monitorParam && !deepLinkHandled && monitors.length > 0) {
      const id = Number(monitorParam)
      if (Number.isFinite(id) && monitors.some((m) => m.id === id)) {
        setSelectedMonitorId(id)
        setDeepLinkHandled(true)
      }
    }
  }, [deepLinkHandled, monitors, searchParams])

  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedMonitorId(null)
      return
    }
    if (selectedMonitorId != null && !filtered.some((item) => item.id === selectedMonitorId)) {
      setSelectedMonitorId(null)
    }
  }, [filtered, selectedMonitorId])

  useEffect(() => {
    if (!selectedMonitorId) return
    void loadMonitorExtras(selectedMonitorId, analyticsPeriod, true)
  }, [analyticsPeriod, loadMonitorExtras, selectedMonitorId])

  const selectedMonitor = useMemo(() => {
    if (!selectedMonitorId) return null
    return filtered.find((item) => item.id === selectedMonitorId) ?? monitors.find((m) => m.id === selectedMonitorId) ?? null
  }, [filtered, monitors, selectedMonitorId])

  useUptimeMonitorStream({
    monitorId: selectedMonitorId,
    enabled:
      hasSingleOrganizationSelection &&
      selectedMonitorId != null &&
      selectedMonitor != null &&
      !selectedMonitor.isPaused,
    onMessage: handleStreamMessage,
    onConnectedChange: (connected) => {
      streamConnectedRef.current = connected
    },
  })

  const handleSelectMonitor = useCallback((id: number) => {
    setSelectedMonitorId((prev) => (prev === id ? null : id))
  }, [])

  const showActionToast = (parsed: UptimeUserError, tone: "error" | "warning" = "error") => {
    if (tone === "warning") {
      toast.warning(parsed.title, { description: parsed.description })
      return
    }
    toast.error(parsed.title, { description: parsed.description })
  }

  const handleCreatedMonitorFollowUp = async (
    monitor: UptimeMonitor,
    label: string,
    tone: "orphan" | "paused",
  ) => {
    const notice =
      tone === "orphan"
        ? buildPartialCreateNotice(label)
        : buildPausedMonitorNotice(label)
    setPageError(null)
    setPageWarning(notice)
    setFormError(null)
    setSelectedMonitorId(monitor.id)
    setMonitors((prev) => {
      const exists = prev.some((item) => item.id === monitor.id)
      if (exists) return prev.map((item) => (item.id === monitor.id ? monitor : item))
      return [monitor, ...prev]
    })
    onCancelCreate()
    showActionToast(notice, "warning")
    await loadMonitorExtras(monitor.id, analyticsPeriod, true)
  }

  const resolveMonitorAfterFailedCreate = async (
    resData: unknown,
    trimmedName: string,
    normalizedTarget: string,
  ): Promise<UptimeMonitor | null> => {
    const idFromErrorBody = getMonitorIdFromResponse(resData)
    if (idFromErrorBody && selectedOrgNumericId) {
      const detail = await apiClient.get(`/uptime-monitoring/${idFromErrorBody}?refresh=true`, undefined, true)
      if (detail.data) return detail.data as UptimeMonitor
    }

    const list = await apiClient.get(
      `/uptime-monitoring?organizationId=${selectedOrgNumericId}&page=1&limit=50&_ts=${Date.now()}`,
      undefined,
      true,
    )
    if (list.error || !list.data) return null

    const rows = (list.data as PaginatedUptimeMonitors).data ?? []
    setMonitors(rows)
    return findOrphanAfterFailedCreate(rows, { name: trimmedName, target: normalizedTarget })
  }

  const loadConfigSchema = useCallback(async () => {
    setSchemaLoading(true)
    try {
      const res = await apiClient.get("/uptime-monitoring/schema/config", undefined, true)
      if (!res.error && res.data) {
        const parsed = parseUptimeConfigSchema(res.data)
        setConfigSchema(parsed)
        return parsed
      }
    } finally {
      setSchemaLoading(false)
    }
    const fallback = parseUptimeConfigSchema(null)
    setConfigSchema(fallback)
    return fallback
  }, [])

  const loadWebsites = useCallback(async (orgId: number) => {
    setWebsitesLoading(true)
    try {
      const res = await apiClient.getWebsites(String(orgId))
      if (!res.error && res.data) {
        setWebsites(parseUptimeWebsiteOptions(res.data))
      } else {
        setWebsites([])
      }
    } finally {
      setWebsitesLoading(false)
    }
  }, [])

  const onCreateOrUpdate = async () => {
    if (!canManageUptimeMonitors) return
    if (!hasSingleOrganizationSelection || !selectedOrgNumericId) {
      return showActionToast({
        kind: "validation",
        title: "Organization required",
        description: "Select exactly one organization to manage uptime monitors.",
        isBackendIssue: false,
      })
    }
    if (!editingMonitorId) {
      if (isInternalActor) {
        const billingOrg = await uptimeCredits.ensureBillingOrg()
        if (billingOrg == null) return
        const billingSub = await uptimeCredits.ensureBillingSubscription()
        if (billingSub == null && uptimeCredits.needsSubscriptionPick) return
      }
      const remaining = await uptimeCredits.getRemainingForPrecheck()
      if (remaining != null && remaining <= 0) {
        toast.error("No uptime monitor slots remaining", {
          description:
            "You have reached the uptime monitor limit for this subscription. Contact your administrator to request more.",
        })
        return
      }
    }
    const validationMessage = validateUptimeMonitorForm(monitorForm, { isCreate: !editingMonitorId })
    if (validationMessage) {
      setFormError({
        kind: "validation",
        title: "Check the form",
        description: validationMessage,
        isBackendIssue: false,
      })
      return
    }

    setIsSavingMonitor(true)
    setFormError(null)
    setPageWarning(null)
    const normalizedTarget = normalizeUptimeTarget(monitorForm.target)
    const trimmedName = monitorForm.name.trim()
    try {
      if (editingMonitorId) {
        const payload = buildUptimeUpdatePayload(monitorForm)
        const res = await apiClient.patch(`/uptime-monitoring/${editingMonitorId}`, payload, undefined, true)
        if (res.error) {
          setFormError(parseUptimeApiError(res.error, res.status))
          return
        }
        const detailRes = await apiClient.get(`/uptime-monitoring/${editingMonitorId}?refresh=true`, undefined, true)
        if (detailRes.data) {
          const updated = detailRes.data as UptimeMonitor
          setMonitors((prev) => prev.map((item) => (item.id === editingMonitorId ? updated : item)))
        }
        setSelectedMonitorId(editingMonitorId)
        await loadMonitorExtras(editingMonitorId, analyticsPeriod, true)
        scheduleMonitorSync(editingMonitorId)
        onCancelCreate()
        toast.success("Monitor updated")
        return
      }

      const payload = buildUptimeCreatePayload({
        organizationId: selectedOrgNumericId,
        form: monitorForm,
      })
      const res = await apiClient.post("/uptime-monitoring", payload, undefined, true)
      if (res.error) {
        if (notifyCreditError(res.error)) {
          void uptimeCredits.reloadCredits()
          return
        }

        const parsed = parseUptimeApiError(res.error, res.status)

        if (parsed.kind === "duplicate") {
          const list = await apiClient.get(
            `/uptime-monitoring?organizationId=${selectedOrgNumericId}&page=1&limit=50&_ts=${Date.now()}`,
            undefined,
            true,
          )
          const rows = !list.error && list.data ? (list.data as PaginatedUptimeMonitors).data ?? [] : monitors
          if (!list.error && list.data) setMonitors(rows)
          const existing = findMonitorByTarget(rows, normalizedTarget)
          if (existing) setSelectedMonitorId(existing.id)
          setFormError({
            ...parsed,
            description: existing
              ? `This URL is already monitored as "${getMonitorDisplayName(existing)}". Select it below and click Resume, or use a different URL.`
              : parsed.description,
          })
          return
        }

        if (parsed.kind === "cc_monitor_unavailable") {
          const orphan = await resolveMonitorAfterFailedCreate(res.data, trimmedName, normalizedTarget)
          if (orphan && isPartiallyProvisionedMonitor(orphan)) {
            await handleCreatedMonitorFollowUp(orphan, trimmedName || getMonitorDisplayName(orphan), "orphan")
            return
          }
        }

        setFormError(parsed)
        return
      }

      void uptimeCredits.reloadCredits({ silent: true })
      const createdId = getMonitorIdFromResponse(res.data)
      if (createdId) {
        const detailRes = await apiClient.get(`/uptime-monitoring/${createdId}?refresh=true`, undefined, true)
        const createdMonitor = (detailRes.data as UptimeMonitor | undefined) ?? null

        const resumeRes = await apiClient.patch(`/uptime-monitoring/${createdId}/resume`, {}, undefined, true)
        if (resumeRes.error) {
          if (createdMonitor) {
            await handleCreatedMonitorFollowUp(
              createdMonitor,
              trimmedName,
              isPartiallyProvisionedMonitor(createdMonitor) ? "orphan" : "paused",
            )
            return
          }
          showActionToast(parseUptimeApiError(resumeRes.error, resumeRes.status))
        }
        setSelectedMonitorId(createdId)
        await loadMonitorExtras(createdId, analyticsPeriod, true)
        scheduleMonitorSync(createdId)
      } else {
        await refresh(true)
      }
      onCancelCreate()
      toast.success("Monitor created", { description: "Checks will start shortly." })
    } finally {
      setIsSavingMonitor(false)
    }
  }

  const onEdit = async (id: number) => {
    if (!canManageUptimeMonitors || !hasSingleOrganizationSelection) return
    setActiveActionByMonitor((prev) => ({ ...prev, [id]: "edit" }))
    try {
      const response = await apiClient.get(`/uptime-monitoring/${id}?refresh=true`, undefined, true)
      if (response.error || !response.data) {
        showActionToast(parseUptimeApiError(response.error, response.status))
        return
      }
      const monitor = response.data as UptimeMonitor
      setEditingMonitorId(id)
      setMonitorForm(uptimeMonitorToFormInput(monitor))
      setFormError(null)
      setPageWarning(null)
      setIsMonitorDialogOpen(true)
      void loadConfigSchema()
    } finally {
      setActiveActionByMonitor((prev) => ({ ...prev, [id]: null }))
    }
  }

  const onTogglePause = async (id: number, isPaused: boolean) => {
    if (!canManageUptimeMonitors || !hasSingleOrganizationSelection) return
    const action = isPaused ? "resume" : "pause"
    setActiveActionByMonitor((prev) => ({ ...prev, [id]: action }))
    try {
      const res = isPaused
        ? await apiClient.patch(`/uptime-monitoring/${id}/resume`, {}, undefined, true)
        : await apiClient.patch(`/uptime-monitoring/${id}/pause`, {}, undefined, true)
      if (res.error) {
        showActionToast(parseUptimeApiError(res.error, res.status))
        return
      }
      await loadMonitorExtras(id, analyticsPeriod, true)
      scheduleMonitorSync(id)
    } finally {
      setActiveActionByMonitor((prev) => ({ ...prev, [id]: null }))
    }
  }

  const onDelete = async (id: number) => {
    if (!canManageUptimeMonitors || !hasSingleOrganizationSelection) return
    setActiveActionByMonitor((prev) => ({ ...prev, [id]: "delete" }))
    try {
      const res = await apiClient.delete(`/uptime-monitoring/${id}`, undefined, true)
      if (res.error) {
        showActionToast(parseUptimeApiError(res.error, res.status))
        return
      }
      setMonitors((prev) => prev.filter((item) => item.id !== id))
      setAnalyticsMap((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      setGroupedIncidentsMap((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      await refresh(true)
      toast.success("Monitor deleted")
    } finally {
      setActiveActionByMonitor((prev) => ({ ...prev, [id]: null }))
    }
  }

  const onCancelCreate = () => {
    setEditingMonitorId(null)
    setMonitorForm(createDefaultUptimeFormInput(configSchema))
    setWebsites([])
    setFormError(null)
    setIsMonitorDialogOpen(false)
    if (streamRefreshTimerRef.current != null) {
      window.clearTimeout(streamRefreshTimerRef.current)
      streamRefreshTimerRef.current = null
    }
  }

  const onOpenCreateMonitorDialog = async () => {
    if (!canManageUptimeMonitors) return
    if (isInternalActor) {
      const billingOrg = await uptimeCredits.ensureBillingOrg()
      if (billingOrg == null) return
      const billingSub = await uptimeCredits.ensureBillingSubscription()
      if (billingSub == null && uptimeCredits.needsSubscriptionPick) return
    }
    if (!canAddUptimeMonitor) {
      toast.error("No uptime monitor slots remaining", {
        description:
          "You have reached the uptime monitor limit for this subscription. Contact your administrator to request more.",
      })
      return
    }
    setEditingMonitorId(null)
    setFormError(null)
    setPageWarning(null)
    setIsMonitorDialogOpen(true)
    const schema = await loadConfigSchema()
    setMonitorForm(createDefaultUptimeFormInput(schema))
    if (selectedOrgNumericId) {
      void loadWebsites(selectedOrgNumericId)
    }
  }

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="flex min-w-0 w-full flex-col overflow-x-hidden px-3 py-3 pl-10 pr-3 sm:px-4 sm:pl-5 sm:pr-4 sm:py-4 md:px-4 md:py-5 lg:px-5 lg:py-6 xl:px-6 xl:py-7 2xl:px-8 2xl:py-8">
          <div className="mx-auto w-full min-w-0 max-w-full lg:max-w-[1400px] xl:max-w-[1600px] 2xl:max-w-[1800px]">
            {hasSingleOrganizationSelection ? (
              <UptimeHeroHeader
                organizationLabel={organizationLabel}
                monitorCount={monitors.length}
                runningCount={stats.running}
                canManage={hasSingleOrganizationSelection && canManageUptimeMonitors && canAddUptimeMonitor}
                onCreateMonitor={() => void onOpenCreateMonitorDialog()}
                showCredits={
                  (isInternalActor || isClientActor) &&
                  (uptimeCredits.creditLoading ||
                    uptimeCredits.creditSummary != null ||
                    uptimeCredits.needsHeaderOrgPick)
                }
                creditsLoading={uptimeCredits.creditLoading}
                creditsRemaining={
                  uptimeCredits.creditSummary != null && !uptimeCredits.creditSummary.unlimited
                    ? uptimeMonitorSlotsRemaining
                    : null
                }
                creditsOrgPickHint={
                  uptimeCredits.needsHeaderOrgPick && uptimeCredits.billingOrgNumericId == null
                    ? "Select one organization for uptime monitor slots"
                    : null
                }
              />
            ) : (
              <header className="mb-8">
                <h1 className={uptimeType.pageTitle}>Uptime Monitoring</h1>
                <p className={cn("mt-1", uptimeType.bodyMuted)}>{organizationLabel}</p>
              </header>
            )}

            {pageWarning ? (
              <Card className="mb-6 border-amber-500/40 bg-amber-500/5">
                <CardContent className="space-y-1 pt-6">
                  <div className="flex items-start gap-2 text-sm text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      <div>
                      <p className="font-medium text-amber-100">{pageWarning.title}</p>
                      <p className="mt-1 text-amber-200/90">{pageWarning.description}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
            ) : null}

            {pageError ? (
              <Card className="mb-6 border-destructive/40 bg-destructive/5">
                <CardContent className="space-y-1 pt-6">
                  <div className="flex items-start gap-2 text-sm text-destructive">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-medium">{pageError.title}</p>
                      <p className="mt-1 text-destructive/90">{pageError.description}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {!hasSingleOrganizationSelection ? (
              <Card className="border-dashed">
                <CardContent className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-amber-500" />
                  Select exactly one organization from the header to manage uptime monitors.
                </CardContent>
              </Card>
            ) : null}

            {hasSingleOrganizationSelection && loading ? <UptimeDashboardSkeleton /> : null}

            {hasSingleOrganizationSelection && !loading && monitors.length === 0 ? (
              <UptimeEmptyState
                canManage={hasSingleOrganizationSelection && canManageUptimeMonitors && canAddUptimeMonitor}
                onCreate={() => void onOpenCreateMonitorDialog()}
              />
            ) : null}

            {hasSingleOrganizationSelection && !loading && monitors.length > 0 ? (
              <div className="space-y-5">
                <UptimeStatsRow
                  total={stats.total}
                  operational={stats.operational}
                  warning={stats.warning}
                  down={stats.down}
                  paused={stats.paused}
                />

                <div className="grid items-start gap-5 xl:grid-cols-[320px_minmax(0,1fr)] 2xl:grid-cols-[360px_minmax(0,1fr)]">
                  <UptimeTrackersSidebar
                    monitors={filtered}
                    selectedId={selectedMonitorId}
                    search={search}
                    onSearchChange={setSearch}
                    statusFilter={statusFilter}
                    onStatusFilterChange={setStatusFilter}
                    onSelect={handleSelectMonitor}
                    incidentCounts={incidentCountMap}
                  />

                  {selectedMonitor ? (
                    <UptimeMonitorDetailPanel
                      monitor={selectedMonitor}
                      analytics={analyticsMap[selectedMonitor.id] ?? null}
                      groupedIncidents={groupedIncidentsMap[selectedMonitor.id] ?? []}
                      analyticsLoading={Boolean(analyticsLoadingMap[selectedMonitor.id])}
                      logsLoading={Boolean(logsLoadingMap[selectedMonitor.id])}
                      period={analyticsPeriod}
                      onPeriodChange={setAnalyticsPeriod}
                      activeAction={activeActionByMonitor[selectedMonitor.id] ?? null}
                      onEdit={() => void onEdit(selectedMonitor.id)}
                      onTogglePause={() => void onTogglePause(selectedMonitor.id, selectedMonitor.isPaused)}
                      onDelete={() => void onDelete(selectedMonitor.id)}
                    />
                  ) : (
                    <UptimeSelectMonitorEmpty />
                  )}
                    </div>
                  </div>
            ) : null}

            <UptimeMonitorFormDialog
              open={isMonitorDialogOpen}
              onOpenChange={setIsMonitorDialogOpen}
              editingId={editingMonitorId}
              canManage={
                hasSingleOrganizationSelection &&
                canManageUptimeMonitors &&
                (editingMonitorId != null || canAddUptimeMonitor)
              }
              creditsLoading={uptimeCredits.creditLoading}
              creditsRemaining={
                editingMonitorId == null &&
                uptimeCredits.creditSummary != null &&
                !uptimeCredits.creditSummary.unlimited
                  ? uptimeMonitorSlotsRemaining
                  : null
              }
              websites={websites}
              websitesLoading={websitesLoading}
              organizationLabel={organizationLabel}
              form={monitorForm}
              onFormChange={setMonitorForm}
              schemaLoading={schemaLoading}
              isSaving={isSavingMonitor}
              formError={formError ? { title: formError.title, description: formError.description } : null}
              onCancel={onCancelCreate}
              onSubmit={() => void onCreateOrUpdate()}
            />
            </div>
        </main>
      </div>
      {uptimeCredits.creditBillingOrgDialog}
      {uptimeCredits.creditBillingSubscriptionDialog}
    </div>
  )
}
