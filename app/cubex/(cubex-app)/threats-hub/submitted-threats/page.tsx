"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, Loader2, RefreshCw, Search } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useThreatsHubItemsPerPage } from "@/hooks/use-threats-hub-items-per-page"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/components/ui/use-toast"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeXRbac } from "@/hooks/use-cubex-rbac"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { getOrgIdsToFetch } from "@/lib/cubex-org-ids"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { isValidEmail } from "@/app/cubex/(cubex-app)/workspace/utils/finding-validators"

type SubmittedThreatRow = {
  apiId: string
  publicId?: string
  incidentId?: string
  url: string
  submittedAt: string
  status: string
  organizationId: string
  organizationName: string
  notes?: string
  reportedBy?: string
}

const statusChipStyles: Record<string, string> = {
  "awaiting feedback": "border-sky-500/40 bg-sky-500/15 text-sky-200",
  "work in progress": "border-amber-500/40 bg-amber-500/15 text-amber-200",
  "takedown completed": "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
  closed: "border-slate-500/40 bg-slate-500/15 text-slate-200",
  approved: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
  rejected: "border-rose-500/40 bg-rose-500/15 text-rose-200",
}

function safeIsoDate(raw: unknown): string {
  try {
    const date = new Date(String(raw ?? ""))
    if (!isNaN(date.getTime())) return date.toISOString()
  } catch {
    // ignore
  }
  return new Date(0).toISOString()
}

function statusKey(raw: string): string {
  return raw.trim().toLowerCase()
}

function resolveIndicatorHref(indicator: string): string | null {
  const trimmed = indicator.trim()
  if (!trimmed) return null
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed
  if (isValidEmail(trimmed)) return `mailto:${trimmed}`
  // likely a domain (or domain/path) stored without protocol
  return `https://${trimmed}`
}

export default function SubmittedThreatsPage() {
  const { toast } = useToast()
  const { canApproveRejectSubmittedThreats } = useCubeXRbac()
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()

  const [rows, setRows] = useState<SubmittedThreatRow[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageInput, setPageInput] = useState("1")
  const [itemsPerPage, setItemsPerPage] = useThreatsHubItemsPerPage()

  const [approveOpen, setApproveOpen] = useState(false)
  const [approveIncidentId, setApproveIncidentId] = useState("")
  const [approveTarget, setApproveTarget] = useState<SubmittedThreatRow | null>(null)
  const [isApproving, setIsApproving] = useState(false)

  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectTarget, setRejectTarget] = useState<SubmittedThreatRow | null>(null)
  const [isRejecting, setIsRejecting] = useState(false)

  const organizationNameById = useMemo(() => {
    const map = new Map<string, string>()
    organizations.forEach((org) => map.set(org.id, org.name))
    return map
  }, [organizations])

  // When none selected (header "All organizations"): fetch all orgs. Otherwise use selected.
  const orgIdsToFetch = useMemo(
    () => getOrgIdsToFetch(organizations, selectedOrganizations),
    [organizations, selectedOrganizations]
  )

  const selectedOrgNames = useMemo(() => {
    return orgIdsToFetch
      .map((id) => organizationNameById.get(id) ?? id)
      .filter(Boolean)
  }, [orgIdsToFetch, organizationNameById])

  const fetchSubmittedThreats = useCallback(async (opts?: { bustCache?: boolean }) => {
    if (orgIdsToFetch.length === 0) {
      setRows([])
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const cacheBust = opts?.bustCache ? `&_=${Date.now()}` : ""
      const settled = await Promise.allSettled(
        orgIdsToFetch.map(async (orgId) => {
          apiClient.setCurrentOrgId(orgId)
          const endpoint = `/submitted-threats?org_id=${encodeURIComponent(orgId)}${cacheBust}`
          const response = await apiClient.get<any[]>(endpoint, undefined, true) // skipOrgId = true

          if (response.error) {
            throw new Error(response.error)
          }

          const list = extractArrayData(response)
          return { orgId, list }
        }),
      )

      const nextRows: SubmittedThreatRow[] = []
      const failures: Array<{ orgId: string; reason: string }> = []

      settled.forEach((result, idx) => {
        const orgId = orgIdsToFetch[idx]
        if (result.status === "rejected") {
          failures.push({ orgId, reason: String(result.reason ?? "Failed to fetch") })
          return
        }

        const orgName = organizationNameById.get(result.value.orgId) ?? result.value.orgId
        result.value.list.forEach((item: any, itemIdx: number) => {
          const apiId = String(item?.id ?? "")
          const url = String(item?.url ?? item?.domain ?? "")
          const submittedAt = safeIsoDate(item?.submittedAt ?? item?.createdAt ?? item?.creationDate ?? item?.date)
          const status = String(item?.threatStatus ?? item?.status ?? "").trim() || "awaiting feedback"

          nextRows.push({
            apiId: apiId || `${result.value.orgId}-${itemIdx}`,
            publicId: item?.public_id ?? item?.publicId ?? undefined,
            incidentId: item?.incidentId ?? undefined,
            url,
            submittedAt,
            status,
            organizationId: String(
              item?.organizationId ?? item?.organization?.org_id ?? item?.organization?.id ?? result.value.orgId,
            ),
            organizationName: String(item?.organizationName ?? item?.organization?.name ?? orgName),
            notes: item?.description ?? item?.notes ?? undefined,
            reportedBy: item?.reportedBy ?? item?.reporter ?? undefined,
          })
        })
      })

      nextRows.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
      setRows(nextRows)

      if (failures.length > 0) {
        toast({
          title: "Some results missing",
          description: `Could not load submitted threats for ${failures.length} organization(s).`,
        })
      }
    } catch (err: any) {
      setRows([])
      setError(err?.message || "Failed to fetch submitted threats")
      toast({
        title: "Error",
        description: err?.message || "Failed to fetch submitted threats",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }, [orgIdsToFetch, organizationNameById, toast])

  useEffect(() => {
    // Cache-bust on initial load so newly submitted items appear immediately after navigation.
    void fetchSubmittedThreats({ bustCache: true })
  }, [fetchSubmittedThreats])

  const statusOptions = useMemo(() => {
    const unique = new Map<string, string>()
    rows.forEach((row) => {
      const key = statusKey(row.status)
      if (!unique.has(key)) unique.set(key, row.status)
    })

    const preferredOrder = [
      "awaiting feedback",
      "work in progress",
      "takedown completed",
      "closed",
      "approved",
      "rejected",
    ]

    const sorted = Array.from(unique.entries()).sort((a, b) => {
      const ai = preferredOrder.indexOf(a[0])
      const bi = preferredOrder.indexOf(b[0])
      if (ai !== -1 || bi !== -1) {
        if (ai === -1) return 1
        if (bi === -1) return -1
        return ai - bi
      }
      return a[1].localeCompare(b[1])
    })

    return ["all", ...sorted.map(([, label]) => label)]
  }, [rows])

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((row) => {
      const matchesStatus = statusFilter === "all" || row.status === statusFilter
      const matchesQuery =
        !q ||
        row.url.toLowerCase().includes(q) ||
        row.apiId.toLowerCase().includes(q) ||
        (row.publicId ? row.publicId.toLowerCase().includes(q) : false) ||
        (row.incidentId ? row.incidentId.toLowerCase().includes(q) : false) ||
        row.organizationName.toLowerCase().includes(q)
      return matchesStatus && matchesQuery
    })
  }, [query, rows, statusFilter])

  const totalRows = filteredRows.length
  const totalPages = Math.max(1, Math.ceil(totalRows / itemsPerPage))
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedRows = useMemo(
    () => filteredRows.slice(startIndex, endIndex),
    [filteredRows, startIndex, endIndex],
  )

  useEffect(() => {
    setCurrentPage(1)
    setPageInput("1")
  }, [filteredRows.length, itemsPerPage])

  useEffect(() => {
    setPageInput(String(currentPage))
  }, [currentPage])

  const startItem = totalRows === 0 ? 0 : startIndex + 1
  const endItem = Math.min(endIndex, totalRows)

  const handlePageInputChange = (value: string) => {
    setPageInput(value)
  }

  const handlePageInputSubmit = () => {
    const maxPages = Math.max(1, totalPages)
    const pageNum = parseInt(pageInput, 10)
    if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= maxPages) {
      setCurrentPage(pageNum)
    } else {
      setPageInput(String(currentPage))
    }
  }

  const handlePageInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handlePageInputSubmit()
  }

  const showOrgPill = orgIdsToFetch.length > 1

  const canTakeAction = (row: SubmittedThreatRow) => {
    const key = statusKey(row.status)
    return key !== "approved" && key !== "rejected"
  }

  const handleIncidentStatusUpdate = useCallback(
    async (incidentId: string, status: "APPROVED" | "REJECTED") => {
      const cleanIncidentId = incidentId.trim()
      if (!cleanIncidentId) return

      const showAlreadyLinkedToast = () =>
        toast({
          title: "Already Linked",
          description: `Incident ${cleanIncidentId} is already linked.`,
        })

      try {
        const response = await apiClient.patch(
          `/organizations/threat/${cleanIncidentId}`,
          { status },
          undefined,
          true,
        )

        if (response.error) {
          if (response.status === 500 || response.error?.includes("500")) {
            showAlreadyLinkedToast()
          } else {
            console.error("Error updating incident status:", response.error)
          }
        }
      } catch (err: any) {
        if (err?.message?.includes("500")) {
          showAlreadyLinkedToast()
        } else {
          console.error("Error updating incident status:", err)
        }
      }
    },
    [toast],
  )

  const openApprove = (row: SubmittedThreatRow) => {
    if (!canApproveRejectSubmittedThreats) return
    setApproveTarget(row)
    setApproveIncidentId("")
    setApproveOpen(true)
  }

  const handleApprove = async () => {
    if (!canApproveRejectSubmittedThreats || !approveTarget) return
    if (!approveIncidentId.trim()) {
      toast({ title: "Error", description: "Please enter an Incident ID", variant: "destructive" })
      return
    }

    setIsApproving(true)
    try {
      const response = await apiClient.patch(
        `/submitted-threats/${approveTarget.apiId}`,
        {
          threatStatus: "Approved",
          incidentId: approveIncidentId.trim(),
        },
        undefined,
        true,
      )

      if (response.error) {
        toast({
          title: "Error",
          description: response.error || "Failed to approve threat",
          variant: "destructive",
        })
        return
      }

      // Optimistic update: reflect success immediately (like reference)
      const normalizedIncidentId = approveIncidentId.trim()
      setRows((prev) =>
        prev.map((row) =>
          row.apiId === approveTarget.apiId
            ? { ...row, status: "Approved", incidentId: normalizedIncidentId }
            : row,
        ),
      )

      await handleIncidentStatusUpdate(approveIncidentId, "APPROVED")

      toast({ title: "Success", description: "Threat approved successfully" })
      setApproveOpen(false)
      setApproveTarget(null)
      setApproveIncidentId("")
      // Background refresh (cache-busted) to stay in sync without blocking UI
      void fetchSubmittedThreats({ bustCache: true })
    } catch (err: any) {
      console.error("Error approving threat:", err)
      toast({
        title: "Error",
        description: err?.message || "Failed to approve threat",
        variant: "destructive",
      })
    } finally {
      setIsApproving(false)
    }
  }

  const openReject = (row: SubmittedThreatRow) => {
    if (!canApproveRejectSubmittedThreats) return
    setRejectTarget(row)
    setRejectOpen(true)
  }

  const handleReject = async () => {
    if (!canApproveRejectSubmittedThreats || !rejectTarget) return

    setIsRejecting(true)
    try {
      const response = await apiClient.patch(
        `/submitted-threats/${rejectTarget.apiId}`,
        { threatStatus: "Rejected" },
        undefined,
        true,
      )

      if (response.error) {
        toast({
          title: "Error",
          description: response.error || "Failed to reject threat",
          variant: "destructive",
        })
        return
      }

      // Optimistic update: reflect success immediately (like reference)
      setRows((prev) =>
        prev.map((row) =>
          row.apiId === rejectTarget.apiId
            ? { ...row, status: "Rejected" }
            : row,
        ),
      )

      if (rejectTarget.incidentId) {
        await handleIncidentStatusUpdate(rejectTarget.incidentId, "REJECTED")
      }

      toast({ title: "Success", description: "Threat rejected successfully" })
      setRejectOpen(false)
      setRejectTarget(null)
      // Background refresh (cache-busted) to stay in sync without blocking UI
      void fetchSubmittedThreats({ bustCache: true })
    } catch (err: any) {
      console.error("Error rejecting threat:", err)
      toast({
        title: "Error",
        description: err?.message || "Failed to reject threat",
        variant: "destructive",
      })
    } finally {
      setIsRejecting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold text-balance">Submitted Threats</h1>
            <Badge variant="secondary">{filteredRows.length}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>Scope:</span>
            <Badge variant="outline">{selectedOrgNames.join(", ") || "No org selected"}</Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" className="bg-transparent" asChild>
            <Link href="/cubex/threats-hub">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Threat Hub
            </Link>
          </Button>
          <Button onClick={() => fetchSubmittedThreats({ bustCache: true })} disabled={isLoading}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Reload data
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Results</CardTitle>
            <p className="text-sm text-muted-foreground">Submitted threats for the selected organization scope.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[240px] flex-1 md:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by URL, org, or ID"
                className="h-9 pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 min-w-[160px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((status) => (
                  <SelectItem key={`status-${status}`} value={status}>
                    {status === "all" ? "All Statuses" : status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
              {error}
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
              {isLoading ? "Loading submitted threats..." : "No submitted threats found for this scope."}
            </div>
          ) : (
            <>
            <div className="rounded-xl border border-border/60">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>URL</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Status</TableHead>
                    {canApproveRejectSubmittedThreats ? (
                      <TableHead className="text-right">Actions</TableHead>
                    ) : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedRows.map((row) => (
                    <TableRow key={`${row.organizationId}-${row.apiId}`}>
                      <TableCell className="font-mono text-xs text-foreground">
                        {row.incidentId ?? row.publicId ?? row.apiId}
                      </TableCell>
                      <TableCell className="max-w-[520px] whitespace-normal text-sm text-foreground">
                        <div className="flex flex-wrap items-center gap-2">
                          {row.url ? (
                            <a
                              href={resolveIndicatorHref(row.url) ?? "#"}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 text-primary hover:underline"
                            >
                              {row.url}
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            </a>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                          {showOrgPill && (
                            <Badge
                              variant="outline"
                              className="shrink-0 border-[#5B21B6] bg-[#6A2FB4] text-[#C38FFF] text-xs font-normal"
                            >
                              {row.organizationName}
                            </Badge>
                          )}
                        </div>
                        {row.notes ? (
                          <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{row.notes}</p>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(row.submittedAt).getTime() === 0 ? "—" : new Date(row.submittedAt).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                            statusChipStyles[statusKey(row.status)] ?? "border-border bg-muted/30 text-foreground"
                          }`}
                        >
                          {row.status}
                        </span>
                      </TableCell>
                      {canApproveRejectSubmittedThreats ? (
                        <TableCell className="text-right">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              className="bg-transparent"
                              disabled={!canTakeAction(row) || (isRejecting && rejectTarget?.apiId === row.apiId)}
                              onClick={() => openReject(row)}
                            >
                              {isRejecting && rejectTarget?.apiId === row.apiId ? (
                                <>
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  Rejecting...
                                </>
                              ) : (
                                "Reject"
                              )}
                            </Button>
                            <Button
                              size="sm"
                              disabled={!canTakeAction(row) || (isApproving && approveTarget?.apiId === row.apiId)}
                              onClick={() => openApprove(row)}
                            >
                              {isApproving && approveTarget?.apiId === row.apiId ? (
                                <>
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  Approving...
                                </>
                              ) : (
                                "Approve"
                              )}
                            </Button>
                          </div>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {totalRows > 0 && (
              <div className="flex flex-col gap-3 rounded-lg border border-border bg-card/60 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <Select
                    value={itemsPerPage.toString()}
                    onValueChange={(value) => {
                      setItemsPerPage(parseInt(value, 10))
                      setCurrentPage(1)
                      setPageInput("1")
                    }}
                  >
                    <SelectTrigger className="w-20 h-8 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                  </Select>
                  <span className="text-sm text-muted-foreground">per page</span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    Showing {startItem}-{endItem} of {totalRows.toLocaleString()} threats
                  </span>

                  {totalPages > 1 && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        className="bg-transparent"
                        disabled={currentPage <= 1}
                        onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </Button>

                      <div className="flex items-center gap-1 sm:gap-2 px-2 sm:px-4">
                        <span className="text-sm text-muted-foreground">Page</span>
                        <Input
                          type="number"
                          min={1}
                          max={totalPages}
                          value={pageInput}
                          onChange={(e) => handlePageInputChange(e.target.value)}
                          onKeyDown={handlePageInputKeyDown}
                          onBlur={handlePageInputSubmit}
                          className="w-16 h-8 text-center text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]"
                        />
                        <span className="text-sm text-muted-foreground">of {totalPages}</span>
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        className="bg-transparent"
                        disabled={currentPage >= totalPages || totalRows === 0}
                        onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Approve Modal (requires Incident ID) */}
      <Dialog
        open={approveOpen}
        onOpenChange={(open) => {
          if (!open && !isApproving) {
            setApproveOpen(false)
            setApproveTarget(null)
            setApproveIncidentId("")
          } else {
            setApproveOpen(open)
          }
        }}
      >
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Approve Submitted Threat</DialogTitle>
            <DialogDescription>Please enter the Incident ID for this threat to approve it.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Incident ID</p>
              <Input
                value={approveIncidentId}
                onChange={(e) => setApproveIncidentId(e.target.value)}
                placeholder="Enter Incident ID"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && approveIncidentId.trim() && !isApproving) {
                    void handleApprove()
                  }
                }}
                autoFocus
              />
            </div>
            {approveTarget ? (
              <div className="rounded-lg border border-border/70 bg-muted/10 p-3 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">Threat Details</p>
                <p className="mt-1">Org: {approveTarget.organizationName}</p>
                <p className="mt-1">URL: {approveTarget.url || "—"}</p>
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              className="bg-transparent"
              onClick={() => {
                if (isApproving) return
                setApproveOpen(false)
                setApproveTarget(null)
                setApproveIncidentId("")
              }}
              disabled={isApproving}
            >
              Cancel
            </Button>
            <Button onClick={handleApprove} disabled={!approveIncidentId.trim() || isApproving}>
              {isApproving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Approving...
                </>
              ) : (
                "Approve"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Confirmation */}
      <AlertDialog
        open={rejectOpen}
        onOpenChange={(open) => {
          if (!open && !isRejecting) {
            setRejectOpen(false)
            setRejectTarget(null)
          } else {
            setRejectOpen(open)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject submitted threat?</AlertDialogTitle>
            <AlertDialogDescription>
              This will mark the submitted threat as Rejected. You can’t approve it afterwards.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {rejectTarget ? (
            <div className="rounded-lg border border-border/70 bg-muted/10 p-3 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">Threat Details</p>
              <p className="mt-1">Org: {rejectTarget.organizationName}</p>
              <p className="mt-1">URL: {rejectTarget.url || "—"}</p>
            </div>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRejecting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                void handleReject()
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={isRejecting}
            >
              {isRejecting ? (
                <span className="inline-flex items-center">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Rejecting...
                </span>
              ) : (
                "Reject"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

