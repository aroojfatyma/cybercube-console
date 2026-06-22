"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useToast } from "@/components/ui/use-toast"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { apiClient } from "@/lib/api-client"
import { getResolvedNumericOrgId, findOrganizationByEntityId, resolveOrganizationUuid } from "@/lib/cubex-org-ids"
import { store } from "@/store"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import {
  buildConditionsPreview,
  formatDiscoveryTimestamp,
  formatFrequencyMinutes,
  buildDomainDiscoveryRunToast,
  isDomainDiscoveryGatewayError,
  normalizeDomainDiscoveryQuery,
  normalizeDomainDiscoveryRun,
  pollForDomainDiscoveryRunCompletion,
  type CreateDomainDiscoveryQueryPayload,
  type DomainDiscoveryQuery,
  type DomainDiscoveryQueryStatus,
  type DomainDiscoveryRun,
} from "@/lib/domain-discovery-types"
import { Edit, History, Loader2, Play, Trash2 } from "lucide-react"
import { HostnameQueryFormDialog } from "./HostnameQueryFormDialog"

type OrgOption = {
  id: string
  name: string
  numericId?: number
}

type HostnameQueriesPanelProps = {
  organizations: OrgOption[]
  availableOrganizations: OrgOption[]
  canEdit?: boolean
}

function resolveOrgApiId(org: OrgOption | undefined): string | null {
  if (!org) return null
  const numericId = getResolvedNumericOrgId(org)
  return numericId != null ? String(numericId) : org.id
}

function extractDiscoveryQueries(response: { data?: unknown; error?: string }): Record<string, unknown>[] {
  if (response.error || response.data == null) return []

  const unwrapList = (value: unknown): Record<string, unknown>[] => {
    if (Array.isArray(value)) return value as Record<string, unknown>[]
    if (typeof value !== "object" || value === null) return []

    const obj = value as Record<string, unknown>
    for (const key of ["queries", "items", "results", "data"]) {
      const candidate = obj[key]
      if (Array.isArray(candidate)) return candidate as Record<string, unknown>[]
      if (candidate && typeof candidate === "object") {
        const nested = unwrapList(candidate)
        if (nested.length > 0) return nested
      }
    }

    if (obj.queryName || obj.query_name || obj.queryId || obj.query_id || obj.id) {
      return [obj]
    }

    return []
  }

  return unwrapList(response.data)
}

function mergeQueriesById(
  current: DomainDiscoveryQuery[],
  incoming: DomainDiscoveryQuery[],
): DomainDiscoveryQuery[] {
  const map = new Map<string, DomainDiscoveryQuery>()
  for (const query of current) {
    if (query.id) map.set(query.id, query)
  }
  for (const query of incoming) {
    if (query.id) map.set(query.id, query)
  }
  return Array.from(map.values()).sort((a, b) => {
    const aTime = a.updatedAt ?? a.createdAt ?? ""
    const bTime = b.updatedAt ?? b.createdAt ?? ""
    return bTime.localeCompare(aTime)
  })
}

function extractDiscoveryRuns(response: { data?: unknown; error?: string }): Record<string, unknown>[] {
  if (response.error || response.data == null) return []
  const data = response.data
  if (Array.isArray(data)) return data as Record<string, unknown>[]
  if (typeof data === "object" && data !== null) {
    const obj = data as Record<string, unknown>
    if (Array.isArray(obj.runs)) return obj.runs as Record<string, unknown>[]
    if (Array.isArray(obj.data)) return obj.data as Record<string, unknown>[]
  }
  return []
}

type QueryStatusFilter = "all" | DomainDiscoveryQueryStatus

function resolveDateRange(
  preset: string,
  customFrom: string,
  customTo: string,
  referenceDates: string[],
): { from: string; to: string } {
  if (preset === "Custom Range") {
    return {
      from: customFrom || "1970-01-01",
      to: customTo || new Date().toISOString().slice(0, 10),
    }
  }

  const parsed = referenceDates
    .map((value) => new Date(value))
    .filter((date) => !Number.isNaN(date.getTime()))
  const latest = parsed.length ? new Date(Math.max(...parsed.map((date) => date.getTime()))) : new Date()
  const format = (date: Date) => date.toISOString().slice(0, 10)

  if (preset === "Last 24 hours") {
    const from = new Date(latest)
    from.setHours(latest.getHours() - 24)
    return { from: format(from), to: format(latest) }
  }

  const days =
    preset === "Last 7 days"
      ? 7
      : preset === "Last 30 days"
        ? 30
        : preset === "Last 90 days"
          ? 90
          : 365
  const start = new Date(latest)
  start.setDate(latest.getDate() - days)
  return { from: format(start), to: format(latest) }
}

export function HostnameQueriesPanel({
  organizations,
  availableOrganizations,
  canEdit = true,
}: HostnameQueriesPanelProps) {
  const { toast } = useToast()
  const [queries, setQueries] = useState<DomainDiscoveryQuery[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [runningQueryId, setRunningQueryId] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingQuery, setEditingQuery] = useState<DomainDiscoveryQuery | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DomainDiscoveryQuery | null>(null)
  const [runsDialogQuery, setRunsDialogQuery] = useState<DomainDiscoveryQuery | null>(null)
  const [runs, setRuns] = useState<DomainDiscoveryRun[]>([])
  const [isLoadingRuns, setIsLoadingRuns] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<QueryStatusFilter>("all")
  const [organizationFilter, setOrganizationFilter] = useState<string>("all")
  const [dateRangePreset, setDateRangePreset] = useState("Last year")
  const [customDateRange, setCustomDateRange] = useState({ from: "", to: "" })
  const [selectedQueryIds, setSelectedQueryIds] = useState<Set<string>>(new Set())
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [isBulkDeleting, setIsBulkDeleting] = useState(false)

  const orgsForSelect = availableOrganizations.length > 0 ? availableOrganizations : organizations

  const orgByApiId = useMemo(() => {
    const map = new Map<string, OrgOption>()
    for (const org of organizations) {
      map.set(org.id, org)
      const numericId = getResolvedNumericOrgId(org)
      if (numericId != null) map.set(String(numericId), org)
    }
    return map
  }, [organizations])

  const fetchQueries = useCallback(async (options?: { force?: boolean; preserveExisting?: boolean }) => {
    if (orgsForSelect.length === 0) {
      setQueries([])
      return
    }

    if (options?.force) {
      store.dispatch(clearCacheByPattern({ pattern: "domain-discovery" }))
    }

    setIsLoading(true)
    try {
      const responses = await Promise.all(
        orgsForSelect.map(async (org) => {
          const orgApiId = resolveOrgApiId(org)
          if (!orgApiId) return [] as DomainDiscoveryQuery[]
          const cacheBust = options?.force ? `?_t=${Date.now()}` : ""
          const response = await apiClient.get(
            `/organizations/${orgApiId}/domain-discovery/queries${cacheBust}`,
            undefined,
            true,
          )
          if (response.error) return [] as DomainDiscoveryQuery[]
          const rows = extractDiscoveryQueries(response)
          return rows.map((row: Record<string, unknown>) => {
            const normalized = normalizeDomainDiscoveryQuery(row)
            const matchedOrg = findOrganizationByEntityId(organizations, normalized.entityId) ?? org
            return {
              ...normalized,
              entityId: matchedOrg.id,
            }
          })
        }),
      )
      const merged = responses.flat().sort((a, b) => {
        const aTime = a.updatedAt ?? a.createdAt ?? ""
        const bTime = b.updatedAt ?? b.createdAt ?? ""
        return bTime.localeCompare(aTime)
      })
      setQueries((prev) => {
        if (merged.length === 0 && options?.preserveExisting && prev.length > 0) {
          return prev
        }
        return merged
      })
    } catch (error) {
      toast({
        title: "Failed to load queries",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      })
      setQueries([])
    } finally {
      setIsLoading(false)
    }
  }, [orgsForSelect, organizations, toast])

  const resolveQueryOrg = useCallback(
    (query: DomainDiscoveryQuery): OrgOption | undefined => {
      if (!query.entityId) return orgsForSelect[0]
      return (
        findOrganizationByEntityId(organizations, query.entityId) ??
        findOrganizationByEntityId(orgsForSelect, query.entityId)
      )
    },
    [organizations, orgsForSelect],
  )

  useEffect(() => {
    void fetchQueries()
  }, [fetchQueries])

  useEffect(() => {
    const availableIds = new Set(queries.map((query) => query.id))
    setSelectedQueryIds((prev) => {
      const next = new Set(Array.from(prev).filter((id) => availableIds.has(id)))
      return next.size === prev.size ? prev : next
    })
  }, [queries])

  const dateRange = useMemo(
    () =>
      resolveDateRange(
        dateRangePreset,
        customDateRange.from,
        customDateRange.to,
        queries.map((query) => query.updatedAt ?? query.createdAt ?? query.lastRunAt ?? ""),
      ),
    [customDateRange.from, customDateRange.to, dateRangePreset, queries],
  )

  const filteredQueries = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase()
    return queries.filter((query) => {
      const org = resolveQueryOrg(query)
      const conditionsPreview = buildConditionsPreview(query.conditions, query.apexDomainsOnly).toLowerCase()

      const matchesSearch =
        !normalized ||
        query.queryName.toLowerCase().includes(normalized) ||
        conditionsPreview.includes(normalized) ||
        (org?.name ?? "").toLowerCase().includes(normalized)

      const matchesStatus = statusFilter === "all" || query.status === statusFilter

      const matchesOrganization =
        organizationFilter === "all" || query.entityId === organizationFilter || org?.id === organizationFilter

      const entryDateValue = query.updatedAt ?? query.createdAt ?? query.lastRunAt
      const entryDate = entryDateValue ? new Date(entryDateValue) : null
      const matchesDate =
        !entryDate ||
        (entryDate >= new Date(dateRange.from) && entryDate <= new Date(`${dateRange.to}T23:59:59`))

      return matchesSearch && matchesStatus && matchesOrganization && matchesDate
    })
  }, [dateRange.from, dateRange.to, organizationFilter, queries, resolveQueryOrg, searchQuery, statusFilter])

  const allPageSelected =
    filteredQueries.length > 0 && filteredQueries.every((query) => selectedQueryIds.has(query.id))
  const somePageSelected =
    filteredQueries.some((query) => selectedQueryIds.has(query.id)) && !allPageSelected

  const handleSaveQuery = async (payload: CreateDomainDiscoveryQueryPayload, organizationId: string) => {
    const org =
      findOrganizationByEntityId(organizations, organizationId) ??
      findOrganizationByEntityId(orgsForSelect, organizationId)
    const orgApiId = resolveOrgApiId(org)
    if (!orgApiId) {
      toast({ title: "Organization required", variant: "destructive" })
      return
    }

    setIsSaving(true)
    try {
      const response = editingQuery
        ? await apiClient.updateDomainDiscoveryQuery(orgApiId, editingQuery.id, payload)
        : await apiClient.createDomainDiscoveryQuery(orgApiId, payload)

      if (response.error) {
        throw new Error(response.error)
      }

      if (response.data && typeof response.data === "object") {
        const saved = normalizeDomainDiscoveryQuery(response.data as Record<string, unknown>)
        const savedWithOrg: DomainDiscoveryQuery = {
          ...saved,
          entityId: org?.id ?? resolveOrganizationUuid(organizations, saved.entityId) ?? saved.entityId,
        }
        if (savedWithOrg.id || savedWithOrg.queryName) {
          setQueries((prev) =>
            editingQuery
              ? prev.map((query) => (query.id === savedWithOrg.id ? savedWithOrg : query))
              : mergeQueriesById(prev, [savedWithOrg]),
          )
        }
      }

      toast({
        title: editingQuery ? "Query updated" : "Query created",
        description: payload.queryName,
      })
      setShowForm(false)
      setEditingQuery(null)
      store.dispatch(clearCacheByPattern({ pattern: "domain-discovery" }))
      await fetchQueries({ force: true, preserveExisting: true })
    } catch (error) {
      toast({
        title: "Save failed",
        description: error instanceof Error ? error.message : "Failed to save query",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleRunQuery = async (query: DomainDiscoveryQuery) => {
    const org = resolveQueryOrg(query)
    const orgApiId = resolveOrgApiId(org)
    if (!orgApiId) return

    const runStartedAtMs = Date.now()
    const previousLastRunAt = query.lastRunAt

    setRunningQueryId(query.id)
    try {
      const response = await apiClient.runDomainDiscoveryQuery(orgApiId, query.id)

      const showRunSuccess = (data: Record<string, unknown> | DomainDiscoveryRun) => {
        const { title, description } = buildDomainDiscoveryRunToast(query.queryName, data as DomainDiscoveryRun)
        toast({ title, description })
      }

      if (!response.error && (response.status == null || response.status < 400)) {
        showRunSuccess((response.data ?? {}) as Record<string, unknown>)
        store.dispatch(clearCacheByPattern({ pattern: "domain-discovery" }))
        await fetchQueries({ force: true })
        return
      }

      if (isDomainDiscoveryGatewayError(response)) {
        toast({
          title: "Run started",
          description: "Discovery can take a few minutes. Waiting for completion...",
        })

        const completedRun = await pollForDomainDiscoveryRunCompletion({
          startedAfterMs: runStartedAtMs,
          previousLastRunAt,
          listRuns: async () => {
            const runsResponse = await apiClient.listDomainDiscoveryQueryRuns(orgApiId, query.id)
            if (runsResponse.error) return []
            return extractDiscoveryRuns(runsResponse).map((row) => normalizeDomainDiscoveryRun(row))
          },
          getQueryLastRunAt: async () => {
            const queryResponse = await apiClient.getDomainDiscoveryQuery(orgApiId, query.id)
            if (queryResponse.error || !queryResponse.data || typeof queryResponse.data !== "object") {
              return previousLastRunAt
            }
            return normalizeDomainDiscoveryQuery(queryResponse.data as Record<string, unknown>).lastRunAt
          },
        })

        store.dispatch(clearCacheByPattern({ pattern: "domain-discovery" }))
        await fetchQueries({ force: true })

        if (completedRun) {
          if (completedRun.errorMessage) {
            toast({
              title: "Run finished with errors",
              description: completedRun.errorMessage,
              variant: "destructive",
            })
          } else {
            showRunSuccess(completedRun)
          }
          return
        }

        toast({
          title: "Still running",
          description: `"${query.queryName}" may still be processing. Open run history in a few minutes.`,
        })
        return
      }

      throw new Error(response.error || "Failed to run query")
    } catch (error) {
      toast({
        title: "Run failed",
        description: error instanceof Error ? error.message : "Failed to run query",
        variant: "destructive",
      })
    } finally {
      setRunningQueryId(null)
    }
  }

  const handleDeleteQuery = async () => {
    if (!deleteTarget) return
    const org = resolveQueryOrg(deleteTarget)
    const orgApiId = resolveOrgApiId(org)
    if (!orgApiId) return

    try {
      const response = await apiClient.deleteDomainDiscoveryQuery(orgApiId, deleteTarget.id)
      if (response.error) throw new Error(response.error)
      toast({ title: "Query deleted", description: deleteTarget.queryName })
      setDeleteTarget(null)
      store.dispatch(clearCacheByPattern({ pattern: "domain-discovery" }))
      await fetchQueries({ force: true })
    } catch (error) {
      toast({
        title: "Delete failed",
        description: error instanceof Error ? error.message : "Failed to delete query",
        variant: "destructive",
      })
    }
  }

  const handleBulkDelete = async () => {
    if (selectedQueryIds.size === 0) return

    setIsBulkDeleting(true)
    try {
      const targets = queries.filter((query) => selectedQueryIds.has(query.id))
      const results = await Promise.allSettled(
        targets.map(async (query) => {
          const org = resolveQueryOrg(query)
          const orgApiId = resolveOrgApiId(org)
          if (!orgApiId) throw new Error("Organization not found")
          const response = await apiClient.deleteDomainDiscoveryQuery(orgApiId, query.id)
          if (response.error) throw new Error(response.error)
          return query.id
        }),
      )

      const deletedIds = results
        .filter((result): result is PromiseFulfilledResult<string> => result.status === "fulfilled")
        .map((result) => result.value)
      const failedCount = results.length - deletedIds.length

      if (deletedIds.length > 0) {
        setQueries((prev) => prev.filter((query) => !deletedIds.includes(query.id)))
        store.dispatch(clearCacheByPattern({ pattern: "domain-discovery" }))
        await fetchQueries({ force: true, preserveExisting: true })
      }

      setSelectedQueryIds(new Set())
      setBulkDeleteOpen(false)

      if (failedCount === 0) {
        toast({
          title: "Queries deleted",
          description: `${deletedIds.length} hostname quer${deletedIds.length === 1 ? "y" : "ies"} removed.`,
        })
      } else {
        toast({
          title: "Partial delete",
          description: `${deletedIds.length} deleted, ${failedCount} failed.`,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Delete failed",
        description: error instanceof Error ? error.message : "Failed to delete selected queries",
        variant: "destructive",
      })
    } finally {
      setIsBulkDeleting(false)
    }
  }

  const openRunsDialog = async (query: DomainDiscoveryQuery) => {
    const org = resolveQueryOrg(query)
    const orgApiId = resolveOrgApiId(org)
    if (!orgApiId) return

    setRunsDialogQuery(query)
    setIsLoadingRuns(true)
    setRuns([])
    try {
      const response = await apiClient.listDomainDiscoveryQueryRuns(orgApiId, query.id)
      if (response.error) throw new Error(response.error)
      const rows = extractDiscoveryRuns(response).map((row) => normalizeDomainDiscoveryRun(row))
      setRuns(rows)
    } catch (error) {
      toast({
        title: "Failed to load run history",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      })
    } finally {
      setIsLoadingRuns(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search..."
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          className="h-9 w-48 max-w-full"
        />
        <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as QueryStatusFilter)}>
          <SelectTrigger className="h-9 w-[140px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="PAUSED">Paused</SelectItem>
          </SelectContent>
        </Select>
        {orgsForSelect.length > 1 && (
          <Select value={organizationFilter} onValueChange={setOrganizationFilter}>
            <SelectTrigger className="h-9 w-[160px]">
              <SelectValue placeholder="Organization" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All organizations</SelectItem>
              {orgsForSelect.map((org) => (
                <SelectItem key={org.id} value={org.id}>
                  {org.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select value={dateRangePreset} onValueChange={setDateRangePreset}>
          <SelectTrigger className="h-9 w-[140px]">
            <SelectValue placeholder="Date range" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Last 24 hours">Last 24 hours</SelectItem>
            <SelectItem value="Last 7 days">Last 7 days</SelectItem>
            <SelectItem value="Last 30 days">Last 30 days</SelectItem>
            <SelectItem value="Last 90 days">Last 90 days</SelectItem>
            <SelectItem value="Last year">Last year</SelectItem>
            <SelectItem value="Custom Range">Custom range</SelectItem>
          </SelectContent>
        </Select>
        {dateRangePreset === "Custom Range" && (
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={customDateRange.from}
              onChange={(event) => setCustomDateRange((prev) => ({ ...prev, from: event.target.value }))}
              className="h-9 w-36"
            />
            <Input
              type="date"
              value={customDateRange.to}
              onChange={(event) => setCustomDateRange((prev) => ({ ...prev, to: event.target.value }))}
              className="h-9 w-36"
            />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">Hostname Queries</p>
        <div className="flex items-center gap-2">
          {canEdit && selectedQueryIds.size > 0 && (
            <Button size="sm" variant="destructive" onClick={() => setBulkDeleteOpen(true)} disabled={isBulkDeleting}>
              {isBulkDeleting ? "Deleting..." : "Delete Selected"}
            </Button>
          )}
          {canEdit && (
            <Button
              size="sm"
              onClick={() => {
                setEditingQuery(null)
                setShowForm(true)
              }}
            >
              Add query
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex min-h-[320px] items-center justify-center">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading hostname queries...</span>
          </div>
        </div>
      ) : queries.length === 0 ? (
        <div className="py-6 text-center text-xs text-muted-foreground">
          No hostname queries yet. Add a query to start automated domain discovery.
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-auto">
          <Table className="w-full min-w-[960px]">
            <TableHeader>
              <TableRow className="text-xs text-muted-foreground">
                {canEdit && (
                  <TableHead className="w-[1.75rem] min-w-[1.75rem] px-1">
                    <Checkbox
                      checked={allPageSelected ? true : somePageSelected ? "indeterminate" : false}
                      onCheckedChange={(checked) => {
                        setSelectedQueryIds((prev) => {
                          const next = new Set(prev)
                          if (checked === true) {
                            filteredQueries.forEach((query) => next.add(query.id))
                          } else {
                            filteredQueries.forEach((query) => next.delete(query.id))
                          }
                          return next
                        })
                      }}
                      aria-label="Select all queries"
                    />
                  </TableHead>
                )}
                <TableHead className="min-w-[120px] max-w-[240px] whitespace-normal break-words">Query</TableHead>
                <TableHead className="min-w-[5.5rem] whitespace-normal break-words">Organization</TableHead>
                <TableHead className="min-w-[8rem] whitespace-normal break-words">Conditions</TableHead>
                <TableHead className="min-w-[5rem] whitespace-normal break-words">Scan Frequency</TableHead>
                <TableHead className="min-w-[4.5rem] whitespace-normal break-words">Status</TableHead>
                <TableHead className="min-w-[5rem] whitespace-normal break-words">Last run</TableHead>
                <TableHead className="min-w-[5rem] whitespace-normal break-words">Next run</TableHead>
                {canEdit && (
                  <TableHead className="min-w-[5rem] text-right whitespace-normal break-words">Actions</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredQueries.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={(canEdit ? 1 : 0) + 7 + (canEdit ? 1 : 0)}
                    className="py-6 text-center text-xs text-muted-foreground"
                  >
                    No queries match the current filters.
                  </TableCell>
                </TableRow>
              ) : (
                filteredQueries.map((query) => {
                  const org = resolveQueryOrg(query)
                  const isRunning = runningQueryId === query.id
                  const conditionsPreview = buildConditionsPreview(query.conditions, query.apexDomainsOnly)

                  return (
                    <TableRow key={query.id} className="text-sm">
                      {canEdit && (
                        <TableCell className="w-[1.75rem] min-w-[1.75rem] px-1 align-top">
                          <Checkbox
                            checked={selectedQueryIds.has(query.id)}
                            onCheckedChange={(checked) => {
                              setSelectedQueryIds((prev) => {
                                const next = new Set(prev)
                                if (checked === true) next.add(query.id)
                                else next.delete(query.id)
                                return next
                              })
                            }}
                            aria-label={`Select ${query.queryName}`}
                          />
                        </TableCell>
                      )}
                      <TableCell className="min-w-[120px] max-w-[240px] align-top font-mono text-xs text-foreground">
                        <div className="min-w-0 max-w-full break-words whitespace-normal">{query.queryName}</div>
                      </TableCell>
                      <TableCell className="min-w-[5.5rem] text-xs text-muted-foreground">
                        {org?.name ?? "—"}
                      </TableCell>
                      <TableCell className="min-w-[8rem] max-w-[240px] align-top font-mono text-xs text-muted-foreground">
                        <div className="min-w-0 max-w-full break-words whitespace-normal">{conditionsPreview}</div>
                      </TableCell>
                      <TableCell className="min-w-[5rem] text-xs text-muted-foreground">
                        {formatFrequencyMinutes(query.frequencyMinutes)}
                      </TableCell>
                      <TableCell className="min-w-[4.5rem] text-xs text-muted-foreground whitespace-nowrap">
                        {query.status === "ACTIVE" ? "Active" : "Paused"}
                      </TableCell>
                      <TableCell className="min-w-[5rem] text-xs text-muted-foreground">
                        {formatDiscoveryTimestamp(query.lastRunAt)}
                      </TableCell>
                      <TableCell className="min-w-[5rem] text-xs text-muted-foreground">
                        {query.frequencyMinutes == null ? "Manual only" : formatDiscoveryTimestamp(query.nextRunAt)}
                      </TableCell>
                      {canEdit && (
                        <TableCell className="min-w-[5rem] text-right">
                          <div className="flex justify-end gap-0">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7 p-0 text-emerald-600 hover:bg-transparent hover:text-emerald-800 dark:text-emerald-400 dark:hover:bg-transparent dark:hover:text-emerald-200"
                                  aria-label="Run now"
                                  disabled={isRunning}
                                  onClick={() => void handleRunQuery(query)}
                                >
                                  {isRunning ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Play className="h-4 w-4" />
                                  )}
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Run now</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7 p-0 text-muted-foreground hover:bg-transparent hover:text-foreground dark:hover:bg-transparent"
                                  aria-label="Run history"
                                  onClick={() => void openRunsDialog(query)}
                                >
                                  <History className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Run history</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7 p-0 text-blue-600 hover:bg-transparent hover:text-blue-800 dark:text-blue-400 dark:hover:bg-transparent dark:hover:text-blue-200"
                                  aria-label="Edit query"
                                  onClick={() => {
                                    setEditingQuery(query)
                                    setShowForm(true)
                                  }}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Edit</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7 p-0 text-red-600 hover:bg-transparent hover:text-red-800 dark:text-red-400 dark:hover:bg-transparent dark:hover:text-red-200"
                                  aria-label="Remove query"
                                  onClick={() => setDeleteTarget(query)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Remove</TooltipContent>
                            </Tooltip>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <HostnameQueryFormDialog
        open={showForm}
        onOpenChange={(open) => {
          setShowForm(open)
          if (!open) setEditingQuery(null)
        }}
        organizations={organizations.length > 0 ? organizations : orgsForSelect}
        defaultOrganizationId={orgsForSelect[0]?.id ?? null}
        editingQuery={editingQuery}
        onSubmit={handleSaveQuery}
        isSubmitting={isSaving}
      />

      <DeleteConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteQuery()}
        title="Delete hostname query"
        description={`Delete "${deleteTarget?.queryName ?? "this query"}"? This cannot be undone.`}
      />

      <DeleteConfirmationModal
        isOpen={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={() => void handleBulkDelete()}
        title="Delete selected queries?"
        description={`Delete ${selectedQueryIds.size} hostname quer${selectedQueryIds.size === 1 ? "y" : "ies"}? This cannot be undone.`}
      />

      <Dialog open={Boolean(runsDialogQuery)} onOpenChange={(open) => !open && setRunsDialogQuery(null)}>
        <DialogContent className="max-h-[85vh] w-auto min-w-[min(41rem,calc(100vw-2rem))] max-w-[calc(100%-2rem)] gap-3 overflow-y-auto p-5 sm:max-w-[calc(100%-2rem)]">
          <DialogHeader className="pr-8">
            <DialogTitle className="truncate">Run history — {runsDialogQuery?.queryName}</DialogTitle>
          </DialogHeader>
          {isLoadingRuns ? (
            <div className="flex min-h-[8rem] items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading runs...
            </div>
          ) : runs.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">No runs recorded yet.</p>
          ) : (
            <div className="[&_[data-slot=table-container]]:w-auto [&_[data-slot=table]]:w-auto">
              <Table className="text-xs [&_th]:px-3 [&_th]:py-2 [&_td]:px-3 [&_td]:py-1.5">
                <colgroup>
                  <col className="w-[11.5rem]" />
                  <col className="w-[5.25rem]" />
                  <col className="w-[3.75rem]" />
                  <col className="w-[3.75rem]" />
                  <col className="w-[4.25rem]" />
                  <col className="w-[5.25rem]" />
                  <col className="w-[4.5rem]" />
                </colgroup>
                <TableHeader>
                  <TableRow className="text-muted-foreground">
                    <TableHead>Started</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-center">Total</TableHead>
                    <TableHead className="text-center">New</TableHead>
                    <TableHead className="text-center">Pending</TableHead>
                    <TableHead className="text-center">Duplicates</TableHead>
                    <TableHead className="text-center">Error</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {runs.map((run) => (
                    <TableRow key={run.id}>
                      <TableCell className="whitespace-nowrap">{formatDiscoveryTimestamp(run.startedAt ?? run.createdAt)}</TableCell>
                      <TableCell className="capitalize">{run.status ?? "—"}</TableCell>
                      <TableCell className="text-center tabular-nums">{run.totalResults ?? 0}</TableCell>
                      <TableCell className="text-center tabular-nums">{run.newResults ?? 0}</TableCell>
                      <TableCell className="text-center tabular-nums">{run.pendingCreated ?? 0}</TableCell>
                      <TableCell className="text-center tabular-nums">{run.duplicates ?? 0}</TableCell>
                      <TableCell className="text-center text-destructive" title={run.errorMessage ?? undefined}>
                        {run.errorMessage ? "!" : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
