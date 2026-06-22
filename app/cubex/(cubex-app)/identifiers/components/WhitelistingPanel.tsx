"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import type { Organization } from "@/hooks/use-organizations"
import { matchesSelectedOrganization } from "@/lib/cubex-org-ids"
import { apiClient } from "@/lib/api-client"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useToast } from "@/components/ui/use-toast"
import { Edit, Loader2, RefreshCw, Trash2 } from "lucide-react"
import { store } from "@/store"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import {
  WHITELIST_CATEGORIES,
  type WhitelistAddedBy,
  type WhitelistEntry,
  type WhitelistFormState,
  type WhitelistStatus,
} from "../types/whitelist"
import { validateWhitelistValue } from "../utils/whitelist-validation"
import { WhitelistModal } from "./WhitelistModal"

type WhitelistingPanelProps = {
  organizations: Organization[]
  availableOrganizations: Organization[]
  selectedOrganizations: number[]
  isInternalUser: boolean
  isProfileResolved: boolean
}

type WhitelistListResponse = {
  entries?: WhitelistEntry[]
}

type WhitelistMutationResponse = {
  entry?: WhitelistEntry
  error?: unknown
  message?: unknown
}

type WhitelistBulkCreateResponse = {
  created?: WhitelistEntry[]
  duplicates?: string[]
  failed?: Array<{ value?: string; error?: string }>
  error?: unknown
  message?: unknown
}

type LoadWhitelistsResult = {
  entries: WhitelistEntry[]
  error?: string
}

function normalizeOrgId(id: string | undefined): string {
  if (!id || typeof id !== "string") return ""
  return id.replace(/-/g, "").toLowerCase()
}

function resolveOrgName(
  orgId: string | undefined,
  existingName: string | undefined,
  orgs: Organization[],
): string {
  if (existingName?.trim()) return existingName.trim()
  if (!orgId) return ""
  const norm = normalizeOrgId(orgId)
  return orgs.find((o) => normalizeOrgId(o.id) === norm)?.name ?? ""
}

const defaultForm = (organizationName = ""): WhitelistFormState => ({
  value: "",
  category: "Domains",
  organization: organizationName,
  status: "Active",
  addedBy: "System",
})

function stringifyApiError(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value
  if (Array.isArray(value) && value.length > 0) return value.map(String).join(". ")
  if (value && typeof value === "object") {
    const obj = value as { error?: unknown; message?: unknown }
    return stringifyApiError(obj.error) ?? stringifyApiError(obj.message) ?? JSON.stringify(value)
  }
  return null
}

function getApiError(res: { error?: unknown; message?: unknown }): string {
  return stringifyApiError(res.error) ?? stringifyApiError(res.message) ?? "Something went wrong"
}

function summarizeList(values: string[], limit = 5): string {
  if (values.length <= limit) return values.join(", ")
  return `${values.slice(0, limit).join(", ")} and ${values.length - limit} more`
}

export function WhitelistingPanel({
  organizations,
  availableOrganizations,
  selectedOrganizations,
  isInternalUser,
  isProfileResolved,
}: WhitelistingPanelProps) {
  const { toast } = useToast()
  const [entries, setEntries] = useState<WhitelistEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<WhitelistStatus | "all">("all")
  const [addedByFilter, setAddedByFilter] = useState<WhitelistAddedBy | "all">("all")
  const [categoryFilter, setCategoryFilter] = useState<(typeof WHITELIST_CATEGORIES)[number] | "all">("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(10)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<WhitelistFormState>(defaultForm())
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [isSaving, setIsSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<WhitelistEntry | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [statusUpdatingIds, setStatusUpdatingIds] = useState<Set<string>>(new Set())

  const scopedOrganizations = useMemo(() => {
    if (selectedOrganizations.length > 0) {
      return availableOrganizations.filter((org) => matchesSelectedOrganization(org, selectedOrganizations))
    }
    return availableOrganizations
  }, [availableOrganizations, selectedOrganizations])

  const loadEntries = useCallback(
    async (skipCache = false) => {
      const buildPath = (organizationId?: string) => {
        const params = new URLSearchParams()
        if (organizationId) params.set("organizationId", organizationId)
        if (skipCache) params.set("_t", String(Date.now()))
        const query = params.toString()
        return `/cubex/whitelists${query ? `?${query}` : ""}`
      }

      if (selectedOrganizations.length > 0) {
        if (scopedOrganizations.length === 0) {
          return { entries: [] }
        }

        const responses = await Promise.all(
          scopedOrganizations.map((org) =>
            apiClient.get<WhitelistListResponse>(buildPath(org.id), undefined, true),
          ),
        )
        const failedCount = responses.filter((res) => res.error || !res.data).length
        const rows = responses.flatMap((res) => {
          if (res.error || !res.data) return []
          return Array.isArray(res.data.entries) ? res.data.entries : []
        })
        return {
          entries: rows,
          error:
            failedCount > 0
              ? `Failed to load whitelists for ${failedCount} selected organization${failedCount === 1 ? "" : "s"}.`
              : undefined,
        }
      }

      const res = await apiClient.get<WhitelistListResponse>(buildPath(), undefined, true)
      if (res.error || !res.data) {
        return { entries: [], error: getApiError(res) }
      }
      return { entries: Array.isArray(res.data.entries) ? res.data.entries : [] }
    },
    [scopedOrganizations, selectedOrganizations.length],
  )

  useEffect(() => {
    if (!isProfileResolved) return
    let cancelled = false
    const run = async () => {
      setIsLoading(true)
      try {
        const result = await loadEntries()
        if (!cancelled) {
          setEntries(result.entries)
          if (result.error) {
            toast({
              title: "Failed to load whitelists",
              description: result.error,
              variant: "destructive",
            })
          }
        }
      } catch (error) {
        if (!cancelled) {
          setEntries([])
          toast({
            title: "Failed to load whitelists",
            description: error instanceof Error ? error.message : "Something went wrong",
            variant: "destructive",
          })
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [isProfileResolved, loadEntries])

  const filteredEntries = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    return entries.filter((entry) => {
      const matchesSearch =
        !normalizedSearch ||
        entry.value.toLowerCase().includes(normalizedSearch) ||
        resolveOrgName(entry.organizationId, entry.organization, organizations)
          .toLowerCase()
          .includes(normalizedSearch)
      const matchesStatus = statusFilter === "all" || entry.status === statusFilter
      const matchesAddedBy = addedByFilter === "all" || entry.addedBy === addedByFilter
      const matchesCategory = categoryFilter === "all" || entry.category === categoryFilter
      return matchesSearch && matchesStatus && matchesAddedBy && matchesCategory
    })
  }, [addedByFilter, categoryFilter, entries, organizations, search, statusFilter])

  const totalItems = filteredEntries.length
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage))
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedEntries = filteredEntries.slice(startIndex, endIndex)
  const startItem = totalItems === 0 ? 0 : startIndex + 1
  const endItem = Math.min(endIndex, totalItems)

  useEffect(() => {
    setCurrentPage(1)
  }, [search, statusFilter, addedByFilter, categoryFilter, itemsPerPage, scopedOrganizations])

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages)
  }, [currentPage, totalPages])

  const canEdit = isInternalUser

  const openCreateModal = () => {
    setFormErrors({})
    setEditingId(null)
    const defaultOrg = scopedOrganizations[0]?.name ?? availableOrganizations[0]?.name ?? ""
    setForm(defaultForm(defaultOrg))
    setModalOpen(true)
  }

  const openEditModal = (entry: WhitelistEntry) => {
    setFormErrors({})
    setEditingId(entry.id)
    setForm({
      value: entry.value,
      category: entry.category,
      organization: resolveOrgName(entry.organizationId, entry.organization, organizations),
      status: entry.status,
      addedBy: entry.addedBy,
    })
    setModalOpen(true)
  }

  const handleRefresh = async () => {
    setIsRefreshing(true)
    store.dispatch(clearCacheByPattern({ pattern: "cubex/whitelists" }))
    try {
      const result = await loadEntries(true)
      setEntries(result.entries)
      if (result.error) {
        toast({
          title: "Failed to load whitelists",
          description: result.error,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Failed to load whitelists",
        description: error instanceof Error ? error.message : "Something went wrong",
        variant: "destructive",
      })
    } finally {
      setIsRefreshing(false)
    }
  }

  const handleSave = async () => {
    setFormErrors({})
    const values = editingId
      ? [form.value.trim()]
      : form.value
          .split(/\r?\n+/)
          .map((value) => value.trim())
          .filter(Boolean)

    if (values.length === 0) {
      const message = editingId ? "Enter a whitelisted value." : "Enter at least one whitelisted value."
      setFormErrors({ value: message })
      toast({ title: "Required field", description: message, variant: "destructive" })
      return
    }

    const invalidValues = values
      .map((value) => ({ value, validation: validateWhitelistValue(value, form.category) }))
      .filter((item) => !item.validation.valid)
    if (invalidValues.length > 0) {
      const first = invalidValues[0]
      const message =
        invalidValues.length === 1
          ? `${first.value}: ${first.validation.error ?? "Invalid value."}`
          : `${invalidValues.length} values are invalid. First: ${first.value} - ${first.validation.error ?? "Invalid value."}`
      setFormErrors({ value: message })
      toast({ title: "Invalid value", description: message, variant: "destructive" })
      return
    }

    const org = scopedOrganizations.find((o) => o.name === form.organization) ??
      availableOrganizations.find((o) => o.name === form.organization)
    if (!editingId && !org) {
      setFormErrors({ organization: "Select an organization for this entry." })
      toast({
        title: "Organization required",
        description: "Select an organization for this entry.",
        variant: "destructive",
      })
      return
    }

    setIsSaving(true)
    try {
      if (editingId) {
        const result = await apiClient.patch<WhitelistMutationResponse>(
          `/cubex/whitelists/${editingId}`,
          {
            value: values[0],
            category: form.category,
            status: form.status,
          },
          undefined,
          true,
        )

        if (result.error) {
          const message = getApiError(result)
          toast({ title: "Save failed", description: message, variant: "destructive" })
          if (message.toLowerCase().includes("already exists")) {
            setFormErrors({ value: message })
          }
          return
        }

        store.dispatch(clearCacheByPattern({ pattern: "cubex/whitelists" }))
        const loadResult = await loadEntries(true)
        setEntries(loadResult.entries)
        if (loadResult.error) {
          toast({
            title: "Whitelist saved, refresh incomplete",
            description: loadResult.error,
            variant: "destructive",
          })
        }
        setModalOpen(false)
        toast({ title: "Whitelist updated", description: "Entry updated successfully." })
        return
      }

      const result = await apiClient.post<WhitelistBulkCreateResponse>(
        "/cubex/whitelists/bulk",
        {
          organizationId: org!.id,
          category: form.category,
          status: form.status,
          addedByType: form.addedBy,
          values,
        },
        undefined,
        true,
      )

      if (result.error) {
        const message = getApiError(result)
        toast({ title: "Bulk add failed", description: message, variant: "destructive" })
        return
      }

      const created = Array.isArray(result.data?.created) ? result.data.created : []
      const duplicates = Array.isArray(result.data?.duplicates) ? result.data.duplicates : []
      const failed = Array.isArray(result.data?.failed) ? result.data.failed : []

      store.dispatch(clearCacheByPattern({ pattern: "cubex/whitelists" }))
      const loadResult = await loadEntries(true)
      setEntries(loadResult.entries)
      if (loadResult.error) {
        toast({
          title: "Whitelist saved, refresh incomplete",
          description: loadResult.error,
          variant: "destructive",
        })
      }
      if (created.length > 0) {
        setModalOpen(false)
      }

      const details: string[] = [`Created ${created.length}`]
      if (duplicates.length > 0) details.push(`Skipped ${duplicates.length} duplicate${duplicates.length === 1 ? "" : "s"}`)
      if (failed.length > 0) details.push(`Failed ${failed.length}`)
      const examples: string[] = []
      if (duplicates.length > 0) examples.push(`Duplicates: ${summarizeList(duplicates)}`)
      if (failed.length > 0) {
        examples.push(
          `Failed: ${summarizeList(
            failed.map((item) => `${item.value ?? "value"} (${item.error ?? "Invalid"})`),
            3,
          )}`,
        )
      }

      toast({
        title: created.length > 0 ? "Whitelists processed" : "No whitelists added",
        description: [details.join(", "), ...examples].join(". "),
        variant: created.length === 0 && (duplicates.length > 0 || failed.length > 0) ? "destructive" : undefined,
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleStatusToggle = async (entry: WhitelistEntry, checked: boolean) => {
    if (statusUpdatingIds.has(entry.id)) return
    const nextStatus: WhitelistStatus = checked ? "Active" : "Disabled"
    const previous = entry.status
    setStatusUpdatingIds((prev) => {
      const next = new Set(prev)
      next.add(entry.id)
      return next
    })
    setEntries((prev) =>
      prev.map((row) => (row.id === entry.id ? { ...row, status: nextStatus } : row)),
    )
    try {
      const res = await apiClient.patch<WhitelistMutationResponse>(
        `/cubex/whitelists/${entry.id}`,
        { status: nextStatus },
        undefined,
        true,
      )
      if (res.error) {
        setEntries((prev) =>
          prev.map((row) => (row.id === entry.id ? { ...row, status: previous } : row)),
        )
        toast({ title: "Update failed", description: getApiError(res), variant: "destructive" })
        return
      }
      store.dispatch(clearCacheByPattern({ pattern: "cubex/whitelists" }))
    } finally {
      setStatusUpdatingIds((prev) => {
        const next = new Set(prev)
        next.delete(entry.id)
        return next
      })
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)
    setDeleteError(null)
    try {
      const res = await apiClient.delete<{ deleted?: boolean }>(`/cubex/whitelists/${deleteTarget.id}`, undefined, true)
      if (res.error) {
        setDeleteError(getApiError(res))
        return
      }
      store.dispatch(clearCacheByPattern({ pattern: "cubex/whitelists" }))
      const loadResult = await loadEntries(true)
      setEntries(loadResult.entries)
      if (loadResult.error) {
        toast({
          title: "Whitelist removed, refresh incomplete",
          description: loadResult.error,
          variant: "destructive",
        })
      }
      setDeleteTarget(null)
      toast({ title: "Whitelist removed", description: "Entry permanently deleted." })
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      <Card className="border-border/70 bg-card/70 h-full flex flex-col">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-2xl">Whitelisting</CardTitle>
              <p className="text-sm text-muted-foreground">
                Trusted profiles, domains, and keywords excluded from detection to reduce false positives.
              </p>
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  aria-label="Refresh whitelists"
                >
                  {isRefreshing ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <RefreshCw className="h-4 w-4" aria-hidden />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Refresh whitelists</TooltipContent>
            </Tooltip>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 flex-1 min-h-0 flex flex-col">
          <div className="flex flex-wrap items-center gap-3">
            <Input
              placeholder="Search..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-9 w-48 max-w-full"
            />
            <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as WhitelistStatus | "all")}>
              <SelectTrigger className="h-9 w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Disabled">Disabled</SelectItem>
              </SelectContent>
            </Select>
            <Select value={addedByFilter} onValueChange={(value) => setAddedByFilter(value as WhitelistAddedBy | "all")}>
              <SelectTrigger className="h-9 w-[120px]">
                <SelectValue placeholder="Added By" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="System">System</SelectItem>
                <SelectItem value="Member">Member</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={categoryFilter}
              onValueChange={(value) =>
                setCategoryFilter(value as (typeof WHITELIST_CATEGORIES)[number] | "all")
              }
            >
              <SelectTrigger className="h-9 w-[160px]">
                <SelectValue placeholder="Identifier Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                {WHITELIST_CATEGORIES.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">Whitelisted entries</p>
              {canEdit ? (
                <Button size="sm" onClick={openCreateModal}>
                  Add Whitelist
                </Button>
              ) : null}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overflow-x-auto">
              <Table className="w-full min-w-[900px]">
                <TableHeader>
                  <TableRow className="text-xs text-muted-foreground">
                    <TableHead className="min-w-[180px]">Whitelisted Value</TableHead>
                    <TableHead className="min-w-[120px]">Identifier Type</TableHead>
                    <TableHead className="min-w-[120px]">Organization</TableHead>
                    <TableHead className="min-w-[90px]">Added By</TableHead>
                    <TableHead className="min-w-[90px]">Status</TableHead>
                    <TableHead className="min-w-[100px]">Date Added</TableHead>
                    {canEdit ? <TableHead className="min-w-[100px] text-right">Actions</TableHead> : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={canEdit ? 7 : 6} className="py-10 text-center text-xs text-muted-foreground">
                        <div className="flex items-center justify-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Loading whitelists...</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : paginatedEntries.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={canEdit ? 7 : 6} className="py-6 text-center text-xs text-muted-foreground">
                        No whitelist entries configured yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedEntries.map((entry) => (
                      <TableRow key={entry.id} className="text-sm">
                        <TableCell className="font-mono text-xs max-w-[280px]">
                          <div className="break-words whitespace-normal">{entry.value}</div>
                        </TableCell>
                        <TableCell className="text-xs">{entry.category}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {resolveOrgName(entry.organizationId, entry.organization, organizations) || "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{entry.addedBy}</TableCell>
                        <TableCell className="text-xs">
                          <div className="flex items-center gap-2">
                            <span className="text-muted-foreground">{entry.status}</span>
                            {canEdit ? (
                              <Switch
                                checked={entry.status === "Active"}
                                onCheckedChange={(checked) => handleStatusToggle(entry, checked)}
                                disabled={statusUpdatingIds.has(entry.id)}
                                aria-label={`Toggle status for ${entry.value}`}
                              />
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{entry.addedAt}</TableCell>
                        {canEdit ? (
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-0">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7 p-0 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-200 hover:bg-transparent dark:hover:bg-transparent"
                                    onClick={() => openEditModal(entry)}
                                    aria-label="Edit"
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
                                    className="h-7 w-7 p-0 text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-200 hover:bg-transparent dark:hover:bg-transparent"
                                    onClick={() => {
                                      setDeleteError(null)
                                      setDeleteTarget(entry)
                                    }}
                                    aria-label="Remove"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Remove</TooltipContent>
                              </Tooltip>
                            </div>
                          </TableCell>
                        ) : null}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {totalItems > 0 ? (
              <div className="flex flex-col items-center justify-between gap-4 border-t border-border pt-4 sm:flex-row">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Show</span>
                  <Select
                    value={itemsPerPage.toString()}
                    onValueChange={(value) => setItemsPerPage(parseInt(value, 10))}
                  >
                    <SelectTrigger className="h-8 w-20 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                  </Select>
                  <span className="text-sm text-muted-foreground">entries per page</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    Showing {startItem}-{endItem} of {totalItems.toLocaleString()} Entries
                  </span>
                  <Button
                    onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    variant="outline"
                    className="h-8 px-3 text-sm sm:px-4"
                  >
                    Previous
                  </Button>
                  <div className="flex items-center gap-1 px-2 sm:gap-2 sm:px-4">
                    <span className="text-sm text-muted-foreground">Page</span>
                    <span className="text-sm font-medium text-foreground">{currentPage}</span>
                    <span className="text-sm text-muted-foreground">of {totalPages}</span>
                  </div>
                  <Button
                    onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    className="h-8 px-3 text-sm sm:px-4"
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <WhitelistModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        editingId={editingId}
        form={form}
        formErrors={formErrors}
        organizations={scopedOrganizations.length > 0 ? scopedOrganizations : availableOrganizations}
        isInternalUser={isInternalUser}
        isSaving={isSaving}
        onFormChange={(changes) => setForm((prev) => ({ ...prev, ...changes }))}
        onClearError={(field) =>
          setFormErrors((prev) => {
            if (!prev[field]) return prev
            const next = { ...prev }
            delete next[field]
            return next
          })
        }
        onSave={handleSave}
      />

      <DeleteConfirmationModal
        isOpen={!!deleteTarget}
        onClose={() => {
          if (!isDeleting) {
            setDeleteTarget(null)
            setDeleteError(null)
          }
        }}
        onConfirm={handleConfirmDelete}
        title="Delete whitelist entry?"
        description="This cannot be undone."
        itemName={deleteTarget?.value}
        isLoading={isDeleting}
        error={deleteError}
      />
    </>
  )
}
