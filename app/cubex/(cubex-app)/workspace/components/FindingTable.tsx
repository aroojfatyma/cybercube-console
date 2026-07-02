"use client"

import { useState, useMemo, useEffect } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { StringMultiSelect } from "@/components/ui/string-multi-select"
import { cn } from "@/lib/utils"
import { Edit, Trash2, X, ArrowUp, ArrowDown, ArrowUpDown, Loader2 } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { severityMap, statusOptions, severityToApiMap } from "../utils/finding-helpers"
import { extractDomainFromUrl, normalizeUrl } from "../utils/finding-transformers"

type Finding = any

type FindingTableProps = {
  findings: Finding[]
  selectedFindingId: string
  onFindingSelect: (findingId: string) => void
  statusOverrides: Record<string, string>
  onStatusChange: (findingId: string, status: string) => void
  isUpdatingStatus: string | null
  onEdit: (finding: Finding) => void
  onDelete: (finding: Finding) => void
  isDeletingFinding: string | null
  availableSubsections: string[]
  activeSubsection: string
  onSubsectionChange: (subsection: string) => void
  isLoading: boolean
  onBulkDelete: (findingIds: string[]) => void
  onBulkSeverityChange: (findingIds: string[], severity: string) => void
  onBulkStatusChange: (findingIds: string[], status: string) => void
  onBulkTagChange: (findingIds: string[], tagsToAdd: string[], tagsToRemove?: string[]) => Promise<void> | void
  bulkTagOptions: string[]
  isLoadingBulkTagOptions?: boolean
  getTagColor?: (tag: string) => string | undefined
  getFindingTags?: (finding: Finding) => string[]
  onTagClick?: (tag: string) => void
  isBulkDeleting: boolean
  isBulkUpdating: boolean
  sortColumn: "Finding" | "Severity" | "Status" | "Created" | "Last Modified"
  sortDirection: "asc" | "desc"
  onSortChange: (column: "Finding" | "Severity" | "Status" | "Created" | "Last Modified", direction: "asc" | "desc") => void
  /** When false, hide edit/delete and bulk edit actions (severity, tags, delete) */
  canEdit?: boolean
  /** When false, hide status dropdown, escalate, and bulk status change */
  canApproveReject?: boolean
  paginationMode?: "client" | "server"
  currentPage?: number
  itemsPerPage?: number
  totalItems?: number
  onPageChange?: (page: number) => void
  onItemsPerPageChange?: (itemsPerPage: number) => void
}

export function FindingTable({
  findings,
  selectedFindingId,
  onFindingSelect,
  statusOverrides,
  onStatusChange,
  isUpdatingStatus,
  onEdit,
  onDelete,
  isDeletingFinding,
  availableSubsections,
  activeSubsection,
  onSubsectionChange,
  isLoading,
  onBulkDelete,
  onBulkSeverityChange,
  onBulkStatusChange,
  onBulkTagChange,
  bulkTagOptions,
  isLoadingBulkTagOptions = false,
  getTagColor,
  getFindingTags,
  onTagClick,
  isBulkDeleting,
  isBulkUpdating,
  sortColumn,
  sortDirection,
  onSortChange,
  canEdit = true,
  canApproveReject = true,
  paginationMode = "client",
  currentPage: controlledCurrentPage,
  itemsPerPage: controlledItemsPerPage,
  totalItems,
  onPageChange,
  onItemsPerPageChange,
}: FindingTableProps) {
  const canManageFindings = canEdit || canApproveReject
  const [selectedFindingIds, setSelectedFindingIds] = useState<Set<string>>(new Set())
  const [bulkSeverity, setBulkSeverity] = useState<string>("")
  const [bulkStatus, setBulkStatus] = useState<string>("")
  const [bulkTags, setBulkTags] = useState<string[]>([])
  const [bulkTagsToRemove, setBulkTagsToRemove] = useState<string[]>([])
  const [clientCurrentPage, setClientCurrentPage] = useState<number>(1)
  const [clientItemsPerPage, setClientItemsPerPage] = useState<number>(10)
  const currentPage = paginationMode === "server" ? (controlledCurrentPage ?? 1) : clientCurrentPage
  const itemsPerPage = paginationMode === "server" ? (controlledItemsPerPage ?? 10) : clientItemsPerPage

  // Pagination calculations (must be before any code that uses paginatedFindings)
  const totalFindings = paginationMode === "server" ? (totalItems ?? findings.length) : findings.length
  const totalPages = Math.ceil(totalFindings / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedFindings = useMemo(() => {
    if (paginationMode === "server") {
      return findings
    }
    return findings.slice(startIndex, endIndex)
  }, [findings, paginationMode, startIndex, endIndex])

  // Keep selection consistent with current findings and pagination changes.
  useEffect(() => {
    if (paginationMode === "client") {
      setClientCurrentPage(1)
    }
  }, [findings.length, itemsPerPage, paginationMode])

  useEffect(() => {
    const availableIds = new Set(findings.map((finding) => finding.id))
    setSelectedFindingIds((prev) => {
      const next = new Set(Array.from(prev).filter((id) => availableIds.has(id)))
      return next.size === prev.size ? prev : next
    })
  }, [findings])

  const startItem = totalFindings === 0 ? 0 : startIndex + 1
  const endItem = Math.min(endIndex, totalFindings)

  const handleCheckboxChange = (findingId: string, checked: boolean | "indeterminate") => {
    setSelectedFindingIds((prev) => {
      const newSet = new Set(prev)
      if (checked === true) {
        newSet.add(findingId)
      } else {
        newSet.delete(findingId)
      }
      return newSet
    })
  }

  const handleSelectAll = (checked: boolean | "indeterminate") => {
    if (checked === true) {
      setSelectedFindingIds(new Set(paginatedFindings.map((f) => f.id)))
    } else {
      setSelectedFindingIds(new Set())
    }
  }

  const allSelected = paginatedFindings.length > 0 && paginatedFindings.every((f) => selectedFindingIds.has(f.id))
  const someSelected = paginatedFindings.some((f) => selectedFindingIds.has(f.id)) && !allSelected

  const selectedFindings = useMemo(() => {
    return findings.filter((f) => selectedFindingIds.has(f.id))
  }, [findings, selectedFindingIds])

  const selectedAssignedTags = useMemo(() => {
    const tags = new Set<string>()
    selectedFindings.forEach((finding) => {
      const findingTags = getFindingTags?.(finding) || []
      findingTags.forEach((tag) => {
        const normalizedTag = String(tag || "").trim()
        if (normalizedTag) tags.add(normalizedTag)
      })
    })
    return Array.from(tags).sort((a, b) => a.localeCompare(b))
  }, [getFindingTags, selectedFindings])

  useEffect(() => {
    setBulkTagsToRemove((prev) =>
      prev.filter((tag) => selectedAssignedTags.some((assignedTag) => assignedTag.toLowerCase() === tag.toLowerCase())),
    )
  }, [selectedAssignedTags])

  const canChangeStatus = useMemo(() => {
    return selectedFindings.filter((f) => {
      const currentStatus = statusOverrides[f.id] ?? f.status
      return currentStatus !== "Approved"
    })
  }, [selectedFindings, statusOverrides])

  const handleBulkDelete = () => {
    if (selectedFindingIds.size > 0) {
      onBulkDelete(Array.from(selectedFindingIds))
      setSelectedFindingIds(new Set())
    }
  }

  const handleBulkSeverityChange = (severity: string) => {
    if (selectedFindingIds.size > 0 && severity) {
      onBulkSeverityChange(Array.from(selectedFindingIds), severity)
      setBulkSeverity("")
      setSelectedFindingIds(new Set())
    }
  }

  const handleBulkStatusChange = (status: string) => {
    if (canChangeStatus.length > 0 && status) {
      const changeableIds = canChangeStatus.map((f) => f.id)
      onBulkStatusChange(changeableIds, status)
      setBulkStatus("")
      setSelectedFindingIds(new Set())
    }
  }

  const handleBulkTagApply = async () => {
    if (selectedFindingIds.size > 0 && (bulkTags.length > 0 || bulkTagsToRemove.length > 0)) {
      await onBulkTagChange(Array.from(selectedFindingIds), bulkTags, bulkTagsToRemove)
      setBulkTags([])
      setBulkTagsToRemove([])
      setSelectedFindingIds(new Set())
    }
  }

  const handleSort = (column: "Finding" | "Severity" | "Status" | "Created" | "Last Modified") => {
    if (sortColumn === column) {
      // Toggle direction if clicking the same column
      onSortChange(column, sortDirection === "asc" ? "desc" : "asc")
    } else {
      // Set new column with default descending direction
      onSortChange(column, "desc")
    }
  }

  const truncateText = (text: string, maxLength: number = 50): string => {
    if (text.length <= maxLength) return text
    return text.substring(0, maxLength - 3) + "..."
  }

  const makeUrlClickable = (url: string, domain?: string) => {
    const displayText = domain || url
    if (!displayText) return null
    
    let href = url
    if (domain && !url.startsWith("http://") && !url.startsWith("https://")) {
      href = `https://${domain}`
    } else if (!url.startsWith("http://") && !url.startsWith("https://")) {
      href = `https://${url}`
    }

    const truncatedText = truncateText(displayText, 50)
    const isTruncated = displayText.length > 50

    const linkElement = (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-500 hover:text-blue-700 hover:underline cursor-pointer"
        onClick={(e) => e.stopPropagation()}
      >
        {truncatedText}
      </a>
    )

    // Wrap with tooltip if text is truncated
    if (isTruncated) {
      return (
        <Tooltip>
          <TooltipTrigger asChild>
            {linkElement}
          </TooltipTrigger>
          <TooltipContent>
            <p className="max-w-md break-all">{displayText}</p>
          </TooltipContent>
        </Tooltip>
      )
    }

    return linkElement
  }

  if (isLoading) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Loading findings...</span>
        </div>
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
          {canEdit && (
            <Button
              size="sm"
              variant="destructive"
              onClick={handleBulkDelete}
              disabled={isBulkDeleting || isBulkUpdating}
            >
              {isBulkDeleting ? "Deleting..." : "Delete Selected"}
            </Button>
          )}
          {canEdit && (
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
          {canApproveReject && (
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
                const markedForRemoval = bulkTagsToRemove.some((value) => value.toLowerCase() === tag.toLowerCase())
                return (
                  <button
                    key={`workspace-selected-tag-${tag}`}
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
          {canEdit && (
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
              onClick={handleBulkTagApply}
              disabled={isBulkDeleting || isBulkUpdating || (bulkTags.length === 0 && bulkTagsToRemove.length === 0)}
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

      {findings.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-xs text-muted-foreground">
          No findings yet. Add a manual finding or wait for automated discovery.
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-lg border border-border bg-card/60">
            <Table>
              <TableHeader>
                <TableRow>
                  {canManageFindings && (
                    <TableHead className="w-[5%] min-w-[50px] max-w-[80px]">
                      <Checkbox
                        checked={allSelected ? true : someSelected ? "indeterminate" : false}
                        onCheckedChange={handleSelectAll}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </TableHead>
                  )}
                  <TableHead 
                    className="w-[28%] min-w-[200px] max-w-[400px] cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Finding")}
                  >
                    <div className="flex items-center gap-1">
                      Finding
                      {sortColumn === "Finding" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="w-[18%] min-w-[170px] max-w-[240px]"
                  >
                    Tags
                  </TableHead>
                  <TableHead 
                    className="w-[11%] min-w-[100px] max-w-[150px] cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Severity")}
                  >
                    <div className="flex items-center gap-1">
                      Severity
                      {sortColumn === "Severity" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="w-[13%] min-w-[120px] max-w-[180px] cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Status")}
                  >
                    <div className="flex items-center gap-1">
                      Status
                      {sortColumn === "Status" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="w-[15%] min-w-[140px] max-w-[200px] cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Created")}
                  >
                    <div className="flex items-center gap-1">
                      Created
                      {sortColumn === "Created" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="w-[15%] min-w-[140px] max-w-[200px] cursor-pointer hover:bg-muted/50 select-none"
                    onClick={() => handleSort("Last Modified")}
                  >
                    <div className="flex items-center gap-1">
                      Last Modified
                      {sortColumn === "Last Modified" ? (
                        sortDirection === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                      )}
                    </div>
                  </TableHead>
                    {canManageFindings && <TableHead className="w-[13%] min-w-[120px] max-w-[180px] text-center">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedFindings.map((finding) => {
                  const isSelected = selectedFindingId === finding.id
                  const currentStatus = statusOverrides[finding.id] ?? finding.status
                  const isEditable = [
                    "Domain Watch",
                    "Social Media",
                    "Data Exposure",
                    "Malicious Sites",
                    "Fake Ads",
                    "Fake Hiring",
                    "Rogue Apps",
                    "Lead Generation",
                    "Email Fraud",
                    "Fake Location",
                    "Malware",
                  ].includes(finding.section)

                  return (
                    <TableRow
                      key={finding.id}
                      className={cn(
                        "cursor-pointer text-xs transition hover:bg-muted/30",
                        isSelected && "bg-muted/20",
                      )}
                      onClick={() => onFindingSelect(finding.id)}
                    >
                      {canManageFindings && (
                        <TableCell className="w-[5%] min-w-[50px] max-w-[80px]" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={selectedFindingIds.has(finding.id)}
                            onCheckedChange={(checked) => handleCheckboxChange(finding.id, checked)}
                          />
                        </TableCell>
                      )}
                      <TableCell className="w-[28%] min-w-[200px] max-w-[400px]">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-xs font-semibold text-foreground">
                              {finding.public_id || finding.findingId || finding.id}
                            </p>
                            {finding.organization?.name ? (
                              <Badge
                                variant="outline"
                                className="bg-purple-500/20 text-purple-400 border-purple-500/50 text-xs py-0 px-2 h-5"
                              >
                                {finding.organization.name}
                              </Badge>
                            ) : null}
                          </div>
                          {(() => {
                            // For Domain Watch, show only domain (without protocol)
                            if (finding.section === "Domain Watch") {
                              const domain = finding.domain || (finding.url ? extractDomainFromUrl(normalizeUrl(finding.url)) : null)
                              return domain ? (
                                <p className="text-sm text-muted-foreground">
                                  {makeUrlClickable(finding.url || `https://${domain}`, domain) || domain}
                                </p>
                              ) : null
                            }
                            // For Clone Site, show URL with similarity percent (always show, N/A if missing)
                            if (finding.subsection === "Clone Site") {
                              return (
                                <div className="space-y-1">
                                  {finding.url ? (
                                    <p className="text-sm text-muted-foreground">
                                      {makeUrlClickable(finding.url) || finding.url}
                                    </p>
                                  ) : null}
                                  <p className="text-xs text-muted-foreground">
                                    Similarity: {finding.similarityPercent !== null && finding.similarityPercent !== undefined 
                                      ? `${finding.similarityPercent}%` 
                                      : "N/A"}
                                  </p>
                                </div>
                              )
                            }
                            // For Exposed Emails, show URL with email (always show, N/A if missing)
                            if (finding.subsection === "Exposed Emails") {
                              return (
                                <div className="space-y-1">
                                  {finding.url ? (
                                    <p className="text-sm text-muted-foreground">
                                      {makeUrlClickable(finding.url) || finding.url}
                                    </p>
                                  ) : null}
                                  <p className="text-xs text-muted-foreground">
                                    Email: {finding.email !== null && finding.email !== undefined && finding.email.trim()
                                      ? finding.email
                                      : "N/A"}
                                  </p>
                                </div>
                              )
                            }
                            // For other sections, show URL as normal
                            return finding.url ? (
                              <p className="text-sm text-muted-foreground">
                                {makeUrlClickable(finding.url) || finding.url}
                              </p>
                            ) : null
                          })()}
                        </div>
                      </TableCell>
                      <TableCell className="w-[18%] min-w-[170px] max-w-[240px]">
                        {(() => {
                          const tags = getFindingTags
                            ? getFindingTags(finding)
                            : (
                                Array.isArray(finding.metadata?.tags)
                                  ? finding.metadata.tags
                                  : []
                              )
                                .map((tag: unknown) => String(tag || "").trim())
                                .filter((tag: string) => tag.length > 0)

                          if (tags.length === 0) {
                            return <span className="text-xs text-muted-foreground">No tags</span>
                          }

                          const visibleTags = tags.slice(0, 3)
                          const remaining = tags.length - visibleTags.length
                          return (
                            <div className="flex flex-wrap gap-1">
                              {visibleTags.map((tag: string) => (
                                <Badge
                                  key={`${finding.id}-${tag}`}
                                  variant="secondary"
                                  className={cn(
                                    "max-w-[150px] gap-1 truncate",
                                    onTagClick && "cursor-pointer hover:bg-muted",
                                  )}
                                  onClick={(event) => {
                                    if (!onTagClick) return
                                    event.stopPropagation()
                                    onTagClick(tag)
                                  }}
                                >
                                  <span
                                    className="inline-block h-2 w-2 rounded-full"
                                    style={{ backgroundColor: getTagColor?.(tag) || "currentColor" }}
                                  />
                                  <span className="truncate">{tag}</span>
                                </Badge>
                              ))}
                              {remaining > 0 && (
                                <span className="text-xs text-muted-foreground">+{remaining} more</span>
                              )}
                            </div>
                          )
                        })()}
                      </TableCell>
                      <TableCell className="w-[11%] min-w-[100px] max-w-[150px]">
                        {(() => {
                          const severity = finding.severity
                          if (severity === "Critical") {
                            return (
                              <Badge className="bg-[#DC2626] text-white border-transparent">
                                {severity}
                              </Badge>
                            )
                          } else if (severity === "High") {
                            return (
                              <Badge className="bg-[#EA580C] text-white border-transparent">
                                {severity}
                              </Badge>
                            )
                          } else if (severity === "Medium") {
                            return (
                              <Badge className="bg-[#CA8A04] text-white border-transparent">
                                {severity}
                              </Badge>
                            )
                          } else {
                            // Low
                            return (
                              <Badge className="bg-[#374151] text-white border-transparent">
                                {severity}
                              </Badge>
                            )
                          }
                        })()}
                      </TableCell>
                      <TableCell className="w-[13%] min-w-[120px] max-w-[180px]">
                        {currentStatus === "Approved" ? (
                          <Badge
                            className="bg-green-500/20 text-green-400 border-green-500/50 shadow-[0_0_8px_rgba(34,197,94,0.3)] hover:shadow-[0_0_12px_rgba(34,197,94,0.4)] transition-shadow"
                            variant="outline"
                          >
                            Approved
                          </Badge>
                        ) : canApproveReject ? (
                          <Select
                            value={currentStatus}
                            onValueChange={(value) => onStatusChange(finding.id, value)}
                            disabled={isUpdatingStatus === finding.id}
                          >
                            <SelectTrigger className="h-8 w-[160px] text-xs">
                              <SelectValue
                                placeholder={isUpdatingStatus === finding.id ? "Updating..." : "Update status"}
                              />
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
                      <TableCell className="w-[15%] min-w-[140px] max-w-[200px]">{finding.created}</TableCell>
                      <TableCell className="w-[15%] min-w-[140px] max-w-[200px]">{finding.modified}</TableCell>
                      {canManageFindings && (
                        <TableCell className="w-[13%] min-w-[120px] max-w-[180px] text-center">
                          <div className="flex flex-wrap justify-center gap-2">
                            {canApproveReject && (
                              <Button
                                size="sm"
                                variant="default"
                                className="shadow-md hover:shadow-lg hover:!bg-primary/80 transition-shadow"
                                disabled={
                                  isUpdatingStatus === finding.id || currentStatus === "Approved"
                                }
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onStatusChange(finding.id, "Approved")
                                }}
                              >
                                Escalate
                              </Button>
                            )}
                            {canEdit && isEditable && (
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    onEdit(finding)
                                  }}
                                  disabled={isDeletingFinding === finding.id}
                                  className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    onDelete(finding)
                                  }}
                                  disabled={isDeletingFinding === finding.id}
                                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                >
                                  {isDeletingFinding === finding.id ? (
                                    <X className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-4 w-4" />
                                  )}
                                </Button>
                              </div>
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

          {/* Pagination */}
          {totalFindings > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4 pt-4 border-t border-border">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Show</span>
                <Select
                  value={itemsPerPage.toString()}
                  onValueChange={(value) => {
                    const parsed = parseInt(value, 10)
                    if (paginationMode === "server") {
                      onItemsPerPageChange?.(parsed)
                    } else {
                      setClientItemsPerPage(parsed)
                    }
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
                <span className="text-sm text-muted-foreground">findings per page</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">
                  Showing {startItem}-{endItem} of {totalFindings.toLocaleString()} Findings
                </span>
                <Button
                  onClick={() => {
                    const nextPage = Math.max(1, currentPage - 1)
                    if (paginationMode === "server") {
                      onPageChange?.(nextPage)
                    } else {
                      setClientCurrentPage(nextPage)
                    }
                  }}
                  disabled={currentPage === 1 || isLoading}
                  variant="outline"
                  className="text-sm px-3 sm:px-4 h-8"
                >
                  Previous
                </Button>
                <div className="flex items-center gap-1 sm:gap-2 px-2 sm:px-4">
                  <span className="text-sm text-muted-foreground">Page</span>
                  <span className="text-sm font-medium text-foreground">{currentPage}</span>
                  <span className="text-sm text-muted-foreground">of {totalPages}</span>
                </div>
                <Button
                  onClick={() => {
                    const nextPage = Math.min(totalPages, currentPage + 1)
                    if (paginationMode === "server") {
                      onPageChange?.(nextPage)
                    } else {
                      setClientCurrentPage(nextPage)
                    }
                  }}
                  disabled={currentPage === totalPages || isLoading}
                  className="text-sm px-3 sm:px-4 h-8"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
