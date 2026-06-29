"use client"

import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { StringMultiSelect } from "@/components/ui/string-multi-select"
import { cn } from "@/lib/utils"
import { Edit, Loader2, Trash2, X } from "lucide-react"
import { severityToApiMap, statusOptions } from "../utils/finding-helpers"
import { extractDomainFromUrl, normalizeUrl } from "../utils/finding-transformers"

type Finding = {
  id: string
  findingId?: string
  public_id?: string
  url?: string
  domain?: string
  severity?: string
  riskScore?: number
  status?: string
  firstSeen?: string
  lastSeen?: string
  created?: string
  modified?: string
  sourceCount?: number
  metadata?: { tags?: string[] }
  organization?: { name?: string }
}

type DomainWatchFindingTableProps = {
  findings: Finding[]
  selectedFindingId: string
  onFindingSelect: (findingId: string) => void
  statusOverrides: Record<string, string>
  onStatusChange: (findingId: string, status: string) => void
  isUpdatingStatus: string | null
  onEdit: (finding: Finding) => void
  onDelete: (finding: Finding) => void
  isDeletingFinding: string | null
  isLoading: boolean
  onBulkDelete?: (findingIds: string[]) => void
  onBulkSeverityChange?: (findingIds: string[], severity: string) => void
  onBulkStatusChange?: (findingIds: string[], status: string) => void
  onBulkTagChange?: (findingIds: string[], tagsToAdd: string[], tagsToRemove?: string[]) => Promise<void> | void
  bulkTagOptions?: string[]
  isLoadingBulkTagOptions?: boolean
  isBulkDeleting?: boolean
  isBulkUpdating?: boolean
  canEdit?: boolean
  canApproveReject?: boolean
  getFindingTags?: (finding: Finding) => string[]
  getTagColor?: (tag: string) => string | undefined
  paginationMode?: "client" | "server"
  currentPage?: number
  itemsPerPage?: number
  totalItems?: number
  onPageChange?: (page: number) => void
  onItemsPerPageChange?: (itemsPerPage: number) => void
}

function SeverityBadge({ severity }: { severity?: string }) {
  const label = severity || "Low"
  if (severity === "Critical") {
    return <Badge className="bg-[#DC2626] text-white border-transparent">{label}</Badge>
  }
  if (severity === "High") {
    return <Badge className="bg-[#EA580C] text-white border-transparent">{label}</Badge>
  }
  if (severity === "Medium") {
    return <Badge className="bg-[#CA8A04] text-white border-transparent">{label}</Badge>
  }
  return <Badge className="bg-[#374151] text-white border-transparent">{label}</Badge>
}

export function DomainWatchFindingTable({
  findings,
  selectedFindingId,
  onFindingSelect,
  statusOverrides,
  onStatusChange,
  isUpdatingStatus,
  onEdit,
  onDelete,
  isDeletingFinding,
  isLoading,
  onBulkDelete,
  onBulkSeverityChange,
  onBulkStatusChange,
  onBulkTagChange,
  bulkTagOptions = [],
  isLoadingBulkTagOptions = false,
  isBulkDeleting = false,
  isBulkUpdating = false,
  canEdit = true,
  canApproveReject = true,
  getFindingTags,
  getTagColor,
  paginationMode = "client",
  currentPage: controlledCurrentPage,
  itemsPerPage: controlledItemsPerPage,
  totalItems,
  onPageChange,
  onItemsPerPageChange,
}: DomainWatchFindingTableProps) {
  const canManageFindings = canEdit || canApproveReject
  const [selectedFindingIds, setSelectedFindingIds] = useState<Set<string>>(new Set())
  const [bulkSeverity, setBulkSeverity] = useState("")
  const [bulkStatus, setBulkStatus] = useState("")
  const [bulkTags, setBulkTags] = useState<string[]>([])
  const [bulkTagsToRemove, setBulkTagsToRemove] = useState<string[]>([])
  const [clientCurrentPage, setClientCurrentPage] = useState(1)
  const [clientItemsPerPage, setClientItemsPerPage] = useState(10)
  const currentPage = paginationMode === "server" ? (controlledCurrentPage ?? 1) : clientCurrentPage
  const itemsPerPage = paginationMode === "server" ? (controlledItemsPerPage ?? 10) : clientItemsPerPage

  const totalFindings = paginationMode === "server" ? (totalItems ?? findings.length) : findings.length
  const totalPages = Math.max(1, Math.ceil(totalFindings / itemsPerPage))
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage

  const paginatedFindings = useMemo(() => {
    if (paginationMode === "server") return findings
    return findings.slice(startIndex, endIndex)
  }, [findings, paginationMode, startIndex, endIndex])

  useEffect(() => {
    if (paginationMode === "client") setClientCurrentPage(1)
  }, [findings.length, itemsPerPage, paginationMode])

  useEffect(() => {
    const availableIds = new Set(findings.map((finding) => finding.id))
    setSelectedFindingIds((prev) => {
      const next = new Set(Array.from(prev).filter((id) => availableIds.has(id)))
      return next.size === prev.size ? prev : next
    })
  }, [findings])

  const handleCheckboxChange = (findingId: string, checked: boolean | "indeterminate") => {
    setSelectedFindingIds((prev) => {
      const next = new Set(prev)
      if (checked === true) next.add(findingId)
      else next.delete(findingId)
      return next
    })
  }

  const handleSelectAll = (checked: boolean | "indeterminate") => {
    if (checked === true) {
      setSelectedFindingIds(new Set(paginatedFindings.map((finding) => finding.id)))
    } else {
      setSelectedFindingIds(new Set())
    }
  }

  const allSelected =
    paginatedFindings.length > 0 && paginatedFindings.every((finding) => selectedFindingIds.has(finding.id))
  const someSelected =
    paginatedFindings.some((finding) => selectedFindingIds.has(finding.id)) && !allSelected

  const selectedFindings = useMemo(
    () => findings.filter((finding) => selectedFindingIds.has(finding.id)),
    [findings, selectedFindingIds],
  )

  const selectedAssignedTags = useMemo(() => {
    const tags = new Set<string>()
    selectedFindings.forEach((finding) => {
      const findingTags = getFindingTags?.(finding) ?? finding.metadata?.tags ?? []
      findingTags.forEach((tag) => {
        const normalized = String(tag || "").trim()
        if (normalized) tags.add(normalized)
      })
    })
    return Array.from(tags).sort((a, b) => a.localeCompare(b))
  }, [getFindingTags, selectedFindings])

  useEffect(() => {
    setBulkTagsToRemove((prev) =>
      prev.filter((tag) =>
        selectedAssignedTags.some((assigned) => assigned.toLowerCase() === tag.toLowerCase()),
      ),
    )
  }, [selectedAssignedTags])

  const canChangeStatus = useMemo(
    () =>
      selectedFindings.filter((finding) => {
        const currentStatus = statusOverrides[finding.id] ?? finding.status
        return currentStatus !== "Approved"
      }),
    [selectedFindings, statusOverrides],
  )

  const handleBulkDelete = () => {
    if (selectedFindingIds.size > 0 && onBulkDelete) {
      onBulkDelete(Array.from(selectedFindingIds))
      setSelectedFindingIds(new Set())
    }
  }

  const handleBulkSeverityChange = (severity: string) => {
    if (selectedFindingIds.size > 0 && severity && onBulkSeverityChange) {
      onBulkSeverityChange(Array.from(selectedFindingIds), severity)
      setBulkSeverity("")
      setSelectedFindingIds(new Set())
    }
  }

  const handleBulkStatusChange = (status: string) => {
    if (canChangeStatus.length > 0 && status && onBulkStatusChange) {
      onBulkStatusChange(
        canChangeStatus.map((finding) => finding.id),
        status,
      )
      setBulkStatus("")
      setSelectedFindingIds(new Set())
    }
  }

  const handleBulkTagApply = async () => {
    if (
      selectedFindingIds.size > 0 &&
      onBulkTagChange &&
      (bulkTags.length > 0 || bulkTagsToRemove.length > 0)
    ) {
      await onBulkTagChange(Array.from(selectedFindingIds), bulkTags, bulkTagsToRemove)
      setBulkTags([])
      setBulkTagsToRemove([])
      setSelectedFindingIds(new Set())
    }
  }

  const startItem = totalFindings === 0 ? 0 : startIndex + 1
  const endItem = Math.min(endIndex, totalFindings)

  if (isLoading) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Loading domains...</span>
        </div>
      </div>
    )
  }

  if (findings.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground">
        No domains yet. Run a hostname query or add a manual finding.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {canManageFindings && selectedFindingIds.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card/60 p-3">
          <Badge variant="secondary" className="h-8 rounded-full px-3 text-sm font-medium">
            {selectedFindingIds.size} selected
          </Badge>
          {canEdit && onBulkDelete && (
            <Button
              size="sm"
              variant="destructive"
              onClick={handleBulkDelete}
              disabled={isBulkDeleting || isBulkUpdating}
            >
              {isBulkDeleting ? "Deleting..." : "Delete Selected"}
            </Button>
          )}
          {canEdit && onBulkSeverityChange && (
            <Select
              value={bulkSeverity}
              onValueChange={handleBulkSeverityChange}
              disabled={isBulkDeleting || isBulkUpdating}
            >
              <SelectTrigger className="h-8 w-[160px] text-xs">
                <SelectValue placeholder="Change Severity" />
              </SelectTrigger>
              <SelectContent>
                {Object.keys(severityToApiMap).map((severity) => (
                  <SelectItem key={severity} value={severity}>
                    {severity}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {canApproveReject && onBulkStatusChange && (
            <Select
              value={bulkStatus}
              onValueChange={handleBulkStatusChange}
              disabled={isBulkDeleting || isBulkUpdating || canChangeStatus.length === 0}
            >
              <SelectTrigger className="h-8 w-[160px] text-xs">
                <SelectValue placeholder={canChangeStatus.length === 0 ? "All Approved" : "Change Status"} />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {canEdit && selectedAssignedTags.length > 0 && (
            <div className="flex max-w-[420px] flex-wrap items-center gap-1.5">
              {selectedAssignedTags.map((tag) => {
                const markedForRemoval = bulkTagsToRemove.some(
                  (value) => value.toLowerCase() === tag.toLowerCase(),
                )
                return (
                  <button
                    key={`domain-watch-selected-tag-${tag}`}
                    type="button"
                    onClick={() =>
                      setBulkTagsToRemove((prev) =>
                        prev.some((value) => value.toLowerCase() === tag.toLowerCase())
                          ? prev.filter((value) => value.toLowerCase() !== tag.toLowerCase())
                          : [...prev, tag],
                      )
                    }
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] transition",
                      markedForRemoval
                        ? "border-rose-500/60 bg-rose-500/15 text-rose-200"
                        : "border-border/70 bg-muted/30 text-foreground hover:bg-muted/50",
                    )}
                  >
                    <span
                      className={cn("h-2 w-2 rounded-full", markedForRemoval && "opacity-60")}
                      style={{ backgroundColor: getTagColor?.(tag) || "#ef4444" }}
                    />
                    <span className={markedForRemoval ? "line-through opacity-90" : ""}>{tag}</span>
                    <X className="h-3 w-3" />
                  </button>
                )
              })}
            </div>
          )}
          {canEdit && onBulkTagChange && (
            <div className="flex items-center gap-2">
              <div className="w-[220px]">
                <StringMultiSelect
                  selectedValues={bulkTags}
                  onChange={(values) => {
                    setBulkTags(values)
                    const selectedLookup = new Set(values.map((tag) => tag.toLowerCase()))
                    setBulkTagsToRemove((prev) => prev.filter((tag) => !selectedLookup.has(tag.toLowerCase())))
                  }}
                  options={bulkTagOptions}
                  getColor={getTagColor}
                  selectionDisplay="badges"
                  selectedCountLabel="selected"
                  placeholder="Tags"
                  searchPlaceholder="Search CubeX tags..."
                  emptyMessage="No active CubeX tags found."
                  loading={isLoadingBulkTagOptions}
                  loadingMessage="Loading CubeX tags..."
                  disabled={isBulkDeleting || isBulkUpdating}
                />
              </div>
              <Button
                size="sm"
                variant="default"
                onClick={() => void handleBulkTagApply()}
                disabled={
                  isBulkDeleting ||
                  isBulkUpdating ||
                  (bulkTags.length === 0 && bulkTagsToRemove.length === 0)
                }
              >
                Assign Tag
              </Button>
            </div>
          )}
          {canApproveReject && canChangeStatus.length > 0 && canChangeStatus.length < selectedFindingIds.size && (
            <span className="text-xs text-muted-foreground">
              ({canChangeStatus.length} can change status)
            </span>
          )}
        </div>
      )}

      <div className="rounded-lg border border-border bg-card/60">
        <Table>
          <TableHeader>
            <TableRow>
              {canManageFindings && (
                <TableHead className="w-[40px]">
                  <Checkbox
                    checked={allSelected ? true : someSelected ? "indeterminate" : false}
                    onCheckedChange={handleSelectAll}
                    aria-label="Select all domains on this page"
                  />
                </TableHead>
              )}
              <TableHead>Finding</TableHead>
              <TableHead>Tag</TableHead>
              <TableHead>Severity</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>First seen</TableHead>
              <TableHead>Last seen</TableHead>
              <TableHead className="text-center">Source count</TableHead>
              {canManageFindings && <TableHead className="text-center">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedFindings.map((finding) => {
              const isSelected = selectedFindingId === finding.id
              const currentStatus = statusOverrides[finding.id] ?? finding.status ?? "Pending"
              const domain =
                finding.domain ||
                (finding.url ? extractDomainFromUrl(normalizeUrl(finding.url)) : null) ||
                finding.url ||
                "—"
              const domainHref =
                finding.url && (finding.url.startsWith("http://") || finding.url.startsWith("https://"))
                  ? finding.url
                  : domain !== "—"
                    ? `https://${domain}`
                    : undefined
              const tags = getFindingTags
                ? getFindingTags(finding)
                : (finding.metadata?.tags ?? []).map(String).filter(Boolean)

              return (
                <TableRow
                  key={finding.id}
                  className={cn("cursor-pointer text-xs transition hover:bg-muted/30", isSelected && "bg-muted/20")}
                  onClick={() => onFindingSelect(finding.id)}
                >
                  {canManageFindings && (
                    <TableCell className="w-[40px]" onClick={(event) => event.stopPropagation()}>
                      <Checkbox
                        checked={selectedFindingIds.has(finding.id)}
                        onCheckedChange={(checked) => handleCheckboxChange(finding.id, checked)}
                        aria-label={`Select ${domain}`}
                      />
                    </TableCell>
                  )}
                  <TableCell className="min-w-[200px] max-w-[400px]">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-semibold text-foreground">
                          {finding.public_id || finding.findingId || finding.id}
                        </p>
                        {finding.organization?.name ? (
                          <Badge
                            variant="outline"
                            className="h-5 shrink-0 border-purple-500/50 bg-purple-500/20 px-2 py-0 text-xs text-purple-400"
                          >
                            {finding.organization.name}
                          </Badge>
                        ) : null}
                      </div>
                      {domain !== "—" && domainHref ? (
                        <a
                          href={domainHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="break-all text-sm text-blue-500 hover:text-blue-700 hover:underline"
                          onClick={(event) => event.stopPropagation()}
                        >
                          {domain}
                        </a>
                      ) : (
                        <p className="text-sm text-muted-foreground">—</p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {tags.length > 0 ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Badge
                            variant="secondary"
                            className={cn("max-w-[160px] gap-1", tags.length > 1 && "cursor-default")}
                            onClick={(event) => event.stopPropagation()}
                          >
                            <span
                              className="inline-block h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: getTagColor?.(tags[0]) || "currentColor" }}
                            />
                            <span className="truncate">{tags[0]}</span>
                            {tags.length > 1 ? ` +${tags.length - 1}` : ""}
                          </Badge>
                        </TooltipTrigger>
                        {tags.length > 1 && (
                          <TooltipContent
                            side="top"
                            showArrow={false}
                            className="max-w-[240px] border border-border/70 bg-zinc-950 px-3 py-2 text-foreground shadow-lg"
                          >
                            <div className="flex flex-col gap-1.5">
                              {tags.map((tag) => (
                                <div key={`${finding.id}-tag-${tag}`} className="flex items-center gap-1.5 text-xs">
                                  <span
                                    className="inline-block h-2 w-2 shrink-0 rounded-full"
                                    style={{ backgroundColor: getTagColor?.(tag) || "currentColor" }}
                                  />
                                  <span>{tag}</span>
                                </div>
                              ))}
                            </div>
                          </TooltipContent>
                        )}
                      </Tooltip>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <SeverityBadge severity={finding.severity} />
                  </TableCell>
                  <TableCell onClick={(event) => event.stopPropagation()}>
                    {currentStatus === "Approved" ? (
                      <Badge className="bg-green-500/20 text-green-400 border-green-500/50" variant="outline">
                        Approved
                      </Badge>
                    ) : canApproveReject ? (
                      <Select
                        value={currentStatus}
                        onValueChange={(value) => onStatusChange(finding.id, value)}
                        disabled={isUpdatingStatus === finding.id}
                      >
                        <SelectTrigger className="h-8 w-[140px] text-xs">
                          <SelectValue placeholder={isUpdatingStatus === finding.id ? "Updating..." : "Status"} />
                        </SelectTrigger>
                        <SelectContent>
                          {statusOptions.map((status) => (
                            <SelectItem key={status} value={status}>
                              {status}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Badge variant="secondary">{currentStatus}</Badge>
                    )}
                  </TableCell>
                  <TableCell>{finding.firstSeen ?? finding.created ?? "—"}</TableCell>
                  <TableCell>{finding.lastSeen ?? finding.modified ?? "—"}</TableCell>
                  <TableCell className="text-center">{finding.sourceCount ?? 0}</TableCell>
                  {canManageFindings && (
                    <TableCell className="text-center" onClick={(event) => event.stopPropagation()}>
                      <div className="flex flex-wrap justify-center gap-2">
                        {canApproveReject && (
                          <Button
                            size="sm"
                            variant="default"
                            disabled={isUpdatingStatus === finding.id || currentStatus === "Approved"}
                            onClick={() => onStatusChange(finding.id, "Approved")}
                          >
                            Escalate
                          </Button>
                        )}
                        {canEdit && (
                          <>
                            <Button size="sm" variant="ghost" onClick={() => onEdit(finding)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={isDeletingFinding === finding.id}
                              onClick={() => onDelete(finding)}
                            >
                              {isDeletingFinding === finding.id ? (
                                <X className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      {totalFindings > 0 && (
        <div className="flex flex-col items-center justify-between gap-4 border-t border-border pt-4 sm:flex-row">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Show</span>
            <Select
              value={String(itemsPerPage)}
              onValueChange={(value) => {
                const parsed = parseInt(value, 10)
                if (paginationMode === "server") onItemsPerPageChange?.(parsed)
                else setClientItemsPerPage(parsed)
              }}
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
            <span className="text-sm text-muted-foreground">per page</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              Showing {startItem}-{endItem} of {totalFindings.toLocaleString()}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={currentPage <= 1}
              onClick={() => {
                const next = Math.max(1, currentPage - 1)
                if (paginationMode === "server") onPageChange?.(next)
                else setClientCurrentPage(next)
              }}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={currentPage >= totalPages}
              onClick={() => {
                const next = Math.min(totalPages, currentPage + 1)
                if (paginationMode === "server") onPageChange?.(next)
                else setClientCurrentPage(next)
              }}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
