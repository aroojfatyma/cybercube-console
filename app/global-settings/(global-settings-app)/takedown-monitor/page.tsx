"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useSettingsRbac } from "@/hooks/use-settings-rbac"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { AlertCircle, ChevronLeft, ChevronRight, Loader2, RefreshCw, Search, ShieldCheck } from "lucide-react"
import { toast } from "sonner"

const PAGE_SIZE_OPTIONS = [10, 25, 50, 75, 100, 125, 150] as const

type TakedownMonitorOrganization = {
  organizationNumericId: number
  organizationId?: string | null
  organizationName: string
  organizationDomain?: string | null
  enabled: boolean
}

type OrganizationEnabledFilter = "all" | "enabled" | "disabled"

function normalizeOrganization(value: Partial<TakedownMonitorOrganization>): TakedownMonitorOrganization {
  return {
    organizationNumericId: Number(value.organizationNumericId),
    organizationId: value.organizationId ?? null,
    organizationName: String(value.organizationName ?? "Unknown Organization"),
    organizationDomain: value.organizationDomain ?? null,
    enabled: Boolean(value.enabled),
  }
}

export default function TakedownMonitorSettingsPage() {
  const router = useRouter()
  const { canSeeTakedownMonitor, isLoading: settingsRbacLoading } = useSettingsRbac()
  const [organizations, setOrganizations] = useState<TakedownMonitorOrganization[]>([])
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [updatingOrgIds, setUpdatingOrgIds] = useState<Set<number>>(new Set())
  const [enabledFilter, setEnabledFilter] = useState<OrganizationEnabledFilter>("all")
  const [pageSize, setPageSize] = useState<(typeof PAGE_SIZE_OPTIONS)[number]>(25)
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
    }, 300)

    return () => window.clearTimeout(timer)
  }, [search])

  const enabledCount = useMemo(
    () => organizations.filter((organization) => organization.enabled).length,
    [organizations],
  )
  const filteredOrganizations = useMemo(() => {
    if (enabledFilter === "enabled") {
      return organizations.filter((organization) => organization.enabled)
    }
    if (enabledFilter === "disabled") {
      return organizations.filter((organization) => !organization.enabled)
    }
    return organizations
  }, [enabledFilter, organizations])

  const totalPages = Math.max(1, Math.ceil(filteredOrganizations.length / pageSize))
  const safeCurrentPage = Math.min(currentPage, totalPages)
  const startIndex = filteredOrganizations.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize
  const endIndex = filteredOrganizations.length === 0 ? 0 : Math.min(startIndex + pageSize, filteredOrganizations.length)
  const paginatedOrganizations = filteredOrganizations.slice(startIndex, endIndex)

  const fetchOrganizations = useCallback(async (options?: { minimumLoadingMs?: number }) => {
    if (!canSeeTakedownMonitor) return

    setIsLoading(true)
    setError(null)
    const startedAt = Date.now()

    try {
      const query = new URLSearchParams()
      if (debouncedSearch) {
        query.set("search", debouncedSearch)
      }
      query.set("_", String(Date.now()))

      const response = await apiClient.get<TakedownMonitorOrganization[]>(
        `/threat-hub/takedown-monitor/settings/organizations${query.toString() ? `?${query.toString()}` : ""}`,
        undefined,
        true,
      )

      if (response.error) {
        setOrganizations([])
        setError(response.error || "Failed to load takedown monitor settings.")
        return
      }

      const list = extractArrayData(response)
      setOrganizations(
        list
          .map((item) => normalizeOrganization(item as Partial<TakedownMonitorOrganization>))
          .filter((item) => Number.isFinite(item.organizationNumericId)),
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load takedown monitor settings."
      setOrganizations([])
      setError(message)
    } finally {
      const minimumLoadingMs = options?.minimumLoadingMs ?? 0
      const elapsedMs = Date.now() - startedAt
      if (minimumLoadingMs > elapsedMs) {
        await new Promise((resolve) => window.setTimeout(resolve, minimumLoadingMs - elapsedMs))
      }
      setIsLoading(false)
    }
  }, [debouncedSearch, canSeeTakedownMonitor])

  useEffect(() => {
    if (!settingsRbacLoading && !canSeeTakedownMonitor) {
      router.replace("/global-settings")
    }
  }, [canSeeTakedownMonitor, settingsRbacLoading, router])

  useEffect(() => {
    if (settingsRbacLoading || !canSeeTakedownMonitor) return

    const timer = window.setTimeout(() => {
      void fetchOrganizations()
    }, 0)

    return () => window.clearTimeout(timer)
  }, [fetchOrganizations, canSeeTakedownMonitor, settingsRbacLoading])

  const handleToggle = async (organizationNumericId: number, enabled: boolean) => {
    setUpdatingOrgIds((prev) => new Set(prev).add(organizationNumericId))
    setOrganizations((prev) =>
      prev.map((organization) =>
        organization.organizationNumericId === organizationNumericId
          ? { ...organization, enabled }
          : organization,
      ),
    )

    try {
      const response = await apiClient.patch(
        `/threat-hub/takedown-monitor/settings/organizations/${encodeURIComponent(String(organizationNumericId))}`,
        { enabled },
        undefined,
        true,
      )

      if (response.error) {
        throw new Error(response.error || "Failed to update takedown monitor setting.")
      }

      toast.success(enabled ? "Takedown Monitor enabled" : "Takedown Monitor disabled")
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to update takedown monitor setting."
      setOrganizations((prev) =>
        prev.map((organization) =>
          organization.organizationNumericId === organizationNumericId
            ? { ...organization, enabled: !enabled }
            : organization,
        ),
      )
      toast.error(message)
    } finally {
      setUpdatingOrgIds((prev) => {
        const next = new Set(prev)
        next.delete(organizationNumericId)
        return next
      })
    }
  }

  if (settingsRbacLoading || !canSeeTakedownMonitor) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <div className="flex items-center text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading...
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border/70 bg-gradient-to-br from-primary/[0.08] via-card to-violet-500/[0.07] px-4 py-5 shadow-sm sm:px-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <Badge variant="secondary" className="w-fit gap-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              Global Settings
            </Badge>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Takedown Monitor
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                Choose which organizations are included in the scheduled 24-hour takedown monitor.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{organizations.length} organizations</Badge>
            <Badge variant="outline">{enabledCount} enabled</Badge>
          </div>
        </div>
      </section>

      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Organizations</CardTitle>
            <p className="text-sm text-muted-foreground">
              Enabled organizations are checked automatically by the backend scheduler.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setCurrentPage(1)
                }}
                placeholder="Search organizations..."
                className="w-full pl-9 sm:w-72"
              />
            </div>
            <Select
              value={enabledFilter}
              onValueChange={(value) => {
                setEnabledFilter(value as OrganizationEnabledFilter)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-full sm:w-48">
                <SelectValue placeholder="Monitor status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All organizations</SelectItem>
                <SelectItem value="enabled">Enabled organizations</SelectItem>
                <SelectItem value="disabled">Disabled organizations</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={String(pageSize)}
              onValueChange={(value) => {
                setPageSize(Number(value) as (typeof PAGE_SIZE_OPTIONS)[number])
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-full sm:w-28">
                <SelectValue placeholder="Rows" />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZE_OPTIONS.map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {option} / page
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              className="bg-transparent active:scale-[0.98]"
              onClick={() => void fetchOrganizations({ minimumLoadingMs: 350 })}
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="overflow-hidden rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Organization Name</TableHead>
                  <TableHead>Organization Domain</TableHead>
                  <TableHead className="w-40 text-right">Monitor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={3} className="h-32 text-center">
                      <div className="flex items-center justify-center text-sm text-muted-foreground">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Loading organizations...
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filteredOrganizations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="h-32 text-center text-sm text-muted-foreground">
                      No organizations found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedOrganizations.map((organization) => {
                    const isUpdating = updatingOrgIds.has(organization.organizationNumericId)
                    return (
                      <TableRow key={organization.organizationNumericId}>
                        <TableCell className="font-medium">{organization.organizationName}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {organization.organizationDomain || "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-2">
                            {isUpdating ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : null}
                            <Switch
                              checked={organization.enabled}
                              disabled={isUpdating}
                              onCheckedChange={(checked) =>
                                void handleToggle(organization.organizationNumericId, checked)
                              }
                              aria-label={`${organization.enabled ? "Disable" : "Enable"} Takedown Monitor for ${organization.organizationName}`}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
          <div className="mt-4 flex flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <div>
              {filteredOrganizations.length === 0
                ? "Showing 0 organizations"
                : `Showing ${startIndex + 1}-${endIndex} of ${filteredOrganizations.length} organizations`}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="bg-transparent"
                disabled={isLoading || safeCurrentPage <= 1}
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <span className="min-w-20 text-center">
                Page {filteredOrganizations.length === 0 ? 0 : safeCurrentPage} of{" "}
                {filteredOrganizations.length === 0 ? 0 : totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="bg-transparent"
                disabled={isLoading || safeCurrentPage >= totalPages || filteredOrganizations.length === 0}
                onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
