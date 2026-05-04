"use client"

import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { AlertCircle, Calendar, ChevronDown, ChevronLeft, ChevronRight, Download, Eye, FileSearch, Loader2, Plus, Search, Trash2 } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { usePermissions } from "@/hooks/use-permissions"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import {
  fetchScans,
  setScansFromCache,
  setCurrentPage,
  setFilters,
  resetFilters,
  setAssetSearch as setAssetSearchAction,
  setIssueTypeFilter as setIssueTypeFilterAction,
  setSeverityFilter as setSeverityFilterAction,
  setStatusFilter as setStatusFilterAction,
  setAssetTypeFilter as setAssetTypeFilterAction,
  setDateFrom as setDateFromAction,
  setDateTo as setDateToAction,
  setShowAdvancedFilters as setShowAdvancedFiltersAction,
  setExposureVectorFilter as setExposureVectorFilterAction,
  setSelectedIds,
  toggleSelectId as toggleSelectIdAction,
  openDeleteModal,
  closeDeleteModal,
  setDeleteError,
  setDeleteLoading,
  setOrgKey,
  removeScansByIds,
  setScansAndTotal,
  updateScanSeverity,
  updateFindingSeverityByCve,
} from "@/store/slices/issuesSlice"
import { store } from "@/store"
import { cn } from "@/lib/utils"
import type { Scan } from "./types"
import { clearCachedScans, getCachedScansOrDeriveFromAll, setCachedScans } from "./scans-cache"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { toast } from "sonner"
import { getFindingsOrgQueryKey } from "@/lib/cubesight-findings-org"
import { buildCubeSightNumericOrgScope } from "@/lib/cubesight-org-scope"
import { extractCveLabelsFromFinding } from "@/lib/cubesight-finding-cve"

const SEVERITY_OPTIONS = ["All", "Critical", "High", "Medium", "Low", "Informational"] as const
const SEVERITY_DROPDOWN_OPTIONS = ["Critical", "High", "Medium", "Low", "Informational"] as const
const STATUS_OPTIONS = ["All", "Running", "Completed", "Failed"] as const

type FindingRow = {
  rowKey: string
  scan: Scan
  findingInfo: NonNullable<Scan["findings"]>[number]["info"] | undefined
  rawFinding: Record<string, unknown> | null
  cveLabels: string[]
}

function toSeverityLabel(severity: string | null | undefined): string {
  const raw = severity?.trim()
  if (!raw) return ""
  const normalized = raw.toLowerCase()
  if (normalized === "critical") return "Critical"
  if (normalized === "high") return "High"
  if (normalized === "medium") return "Medium"
  if (normalized === "low") return "Low"
  if (normalized === "info" || normalized === "informational") return "Informational"
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase()
}

function rowPrimaryCveId(row: FindingRow): string | null {
  if (row.cveLabels.length > 0) {
    const first = row.cveLabels[0]!.trim()
    return first !== "" ? first : null
  }
  const raw = row.rawFinding
  if (!raw) return null
  if (typeof raw.cve_id === "string" && raw.cve_id.trim() !== "") return raw.cve_id.trim()
  const disc = raw.disclosure
  if (disc && typeof disc === "object" && !Array.isArray(disc)) {
    const id = (disc as { cve_id?: unknown }).cve_id
    if (typeof id === "string" && id.trim() !== "") return id.trim()
  }
  return null
}

function getRowSeverity(row: FindingRow): string {
  if (rowPrimaryCveId(row)) {
    const topSev =
      row.rawFinding && typeof row.rawFinding["severity"] === "string"
        ? row.rawFinding["severity"]
        : undefined
    return toSeverityLabel(
      row.findingInfo?.severity ??
        topSev ??
        row.scan.issues_taxonomy?.severity ??
        row.scan.severity
    )
  }
  return toSeverityLabel(
    row.scan.issues_taxonomy?.severity ?? row.findingInfo?.severity ?? row.scan.severity
  )
}

function findingDetailHref(scanId: number, row: FindingRow): string {
  const params = new URLSearchParams()
  if (row.cveLabels.length > 0) params.set("cve_id", row.cveLabels[0]!)
  const q = params.toString()
  return `/cubesight/findings/${scanId}${q ? `?${q}` : ""}`
}

/** e.g. Potential CVE (CVE-2024-25117) Detected on Port (80) */
function formatPotentialCveDetectedTitle(raw: Record<string, unknown> | null): string | null {
  if (!raw) return null
  const topCve = typeof raw.cve_id === "string" ? raw.cve_id.trim() : ""
  const labels = extractCveLabelsFromFinding(raw)
  const cve = topCve || labels[0] || ""
  if (!cve) return null
  const portVal = raw.port
  const portStr =
    typeof portVal === "number" && Number.isFinite(portVal)
      ? String(portVal)
      : typeof portVal === "string" && portVal.trim() !== ""
        ? portVal.trim()
        : null
  if (portStr != null) {
    return `Potential CVE (${cve}) Detected on Port (${portStr})`
  }
  return `Potential CVE (${cve}) Detected`
}

/** Display label for asset_type in the filter dropdown (e.g. ip → IP, website → Website). */
function assetTypeLabel(value: string): string {
  const v = value.trim().toLowerCase()
  const labels: Record<string, string> = {
    domain: "Domain",
    hostname: "Hostname",
    ip: "IP",
    website: "Website",
    certificate: "Certificate",
    web_asset: "Website",
  }
  return labels[v] ?? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()
}

export default function IssuesPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { selectedOrganizations, hasHydratedSelectedOrganizations } = useCubeSightUI()
  const { organizations } = useOrganizations()

  useEffect(() => {
    document.documentElement.classList.add("asset-stable-scroll")
    return () => {
      document.documentElement.classList.remove("asset-stable-scroll")
    }
  }, [])

  const getSeverityBadge = (severity: string | undefined) => {
    if (!severity) return null
    const s = severity.toLowerCase()
    if (s === "critical") return <Badge variant="destructive">Critical</Badge>
    if (s === "high") return <Badge className="bg-orange-500 text-white hover:bg-orange-600">High</Badge>
    if (s === "medium") return <Badge className="bg-yellow-500 text-black hover:bg-yellow-600">Medium</Badge>
    if (s === "low") return <Badge variant="outline" className="border-chart-3 text-chart-3">Low</Badge>
    if (s === "info") return <Badge variant="secondary">Info</Badge>
    return <Badge variant="outline">{severity}</Badge>
  }
  /** Sorted comma-separated numeric org IDs for API + cache (assets / TPRM / dashboard BFF pattern); empty = all orgs. */
  const orgKey = useMemo(
    () => buildCubeSightNumericOrgScope(selectedOrganizations, organizations).orgKey,
    [selectedOrganizations, organizations],
  )

  const orgNameMap = useMemo(() => {
    const m = new Map<string, string>()
    organizations.forEach((o) => {
      const name = o.name ?? "—"
      if (o.id != null) m.set(String(o.id).trim(), name)
      if (o.numericId != null) m.set(String(o.numericId), name)
    })
    return m
  }, [organizations])

  // Allowed org IDs for filtering: selected orgs when one/many chosen, else all subscription orgs (id + numericId).
  // When org(s) selected, include both id and numericId for each so scans from jobs-server (orgId number) match.
  const allowedOrgIds = useMemo(() => {
    if (selectedOrganizations.length > 0) {
      const set = new Set<string>()
      for (const sel of selectedOrganizations) {
        set.add(String(sel).trim())
        const org = organizations.find(
          (o) => o.numericId === sel || String(o.id) === String(sel)
        )
        if (org?.id != null) set.add(String(org.id))
        if (org?.numericId != null) set.add(String(org.numericId))
      }
      return Array.from(set)
    }
    return organizations.flatMap((o) =>
      [o.id, o.numericId != null ? String(o.numericId) : null].filter(Boolean)
    ) as string[]
  }, [selectedOrganizations, organizations])

  const getOrgName = (orgId: number | string): string =>
    orgNameMap.get(String(orgId).trim()) ?? orgNameMap.get(String(Number(orgId))) ?? "—"

  /** Resolve organization display name for a scan, trying all possible org id fields and falling back to "Org {id}". */
  const getScanOrgDisplayName = useCallback(
    (scan: Scan): string => {
      const s = scan as Record<string, unknown>
      const possibleIds: (string | number)[] = [
        s.orgId,
        s.org_id,
        s.organization_id,
        s.organizationId,
        (s.organization as Record<string, unknown>)?.id,
        (s.organization as Record<string, unknown>)?.org_id,
        (s.organization as Record<string, unknown>)?.organization_id,
      ].filter((v): v is string | number => v != null && v !== "")
      for (const id of possibleIds) {
        const name = getOrgName(id)
        if (name !== "—") return name
      }
      const firstId = possibleIds[0]
      return firstId != null ? `Org ${firstId}` : "—"
    },
    [orgNameMap]
  )

  const organizationContextLabel = useMemo(() => {
    if (selectedOrganizations.length === 0) return "Findings · Your organizations"
    const ids = orgKey.split(",").filter(Boolean)
    if (ids.length === 1) {
      const name = orgNameMap.get(ids[0]) ?? orgNameMap.get(String(Number(ids[0]))) ?? "—"
      return name !== "—" ? `Findings for ${name}` : `Findings for organization ${ids[0]}`
    }
    return `Findings for ${ids.length} selected organizations`
  }, [orgKey, orgNameMap, selectedOrganizations.length])

  const dispatch = useAppDispatch()
  const scans = useAppSelector((s) => s.issues.scans)
  const scansApiTotal = useAppSelector((s) => s.issues.total)
  const loading = useAppSelector((s) => s.issues.loading)
  const error = useAppSelector((s) => s.issues.error)
  const currentPage = useAppSelector((s) => s.issues.currentPage)
  const itemsPerPage = useAppSelector((s) => s.issues.itemsPerPage)
  const filters = useAppSelector((s) => s.issues.filters)
  const {
    assetSearch,
    issueTypeFilter,
    exposureVectorFilter,
    severityFilter,
    statusFilter,
    assetTypeFilter,
    dateFrom,
    dateTo,
    showAdvancedFilters,
  } = filters
  const selectedIds = useAppSelector((s) => s.issues.selectedIds)
  const deleteModalOpen = useAppSelector((s) => s.issues.deleteModalOpen)
  const deleteTargetIds = useAppSelector((s) => s.issues.deleteTargetIds)
  const deleteLoading = useAppSelector((s) => s.issues.deleteLoading)
  const deleteError = useAppSelector((s) => s.issues.deleteError)

  const { isInternal: isInternalUser } = usePermissions()

  const organizationsRef = useRef(organizations)
  organizationsRef.current = organizations
  const allowedOrgIdsRef = useRef(allowedOrgIds)
  allowedOrgIdsRef.current = allowedOrgIds

  const uniqueIssueTypes = useMemo(() => {
    const set = new Set<string>()
    scans.forEach((s) => {
      const t = s.issues_taxonomy?.issue_type
      if (t && String(t).trim()) set.add(String(t).trim())
    })
    return Array.from(set).sort()
  }, [scans])

  const uniqueExposureVectors = useMemo(() => {
    const set = new Set<string>()
    scans.forEach((s) => {
      const v = s.issues_taxonomy?.exposure_vector ?? s.issues_taxonomy?.exposure_domain
      if (v && String(v).trim()) set.add(String(v).trim())
    })
    return Array.from(set).sort()
  }, [scans])

  const uniqueAssetTypes = useMemo(() => {
    const set = new Set<string>()
    scans.forEach((s) => {
      const t = s.asset_type
      if (t && String(t).trim()) set.add(String(t).trim())
    })
    return Array.from(set).sort()
  }, [scans])

  const findingRows = useMemo<FindingRow[]>(() => {
    return scans.flatMap<FindingRow>((scan) => {
      const findings = Array.isArray(scan.findings) ? scan.findings : []
      if (findings.length === 0) {
        return [
          {
            rowKey: `${scan.id}-fallback`,
            scan,
            findingInfo: undefined,
            rawFinding: null,
            cveLabels: [],
          },
        ]
      }
      return findings.map<FindingRow>((finding, idx) => {
        const raw = finding as Record<string, unknown>
        const cveLabels = extractCveLabelsFromFinding(raw)
        return {
          rowKey: `${scan.id}-${idx}`,
          scan,
          findingInfo: finding.info,
          rawFinding: raw,
          cveLabels,
        }
      })
    })
  }, [scans])

  const filteredFindingRows = useMemo(() => {
    const filtered = findingRows.filter((row) => {
      const { scan, findingInfo, cveLabels } = row
      const q = assetSearch.trim().toLowerCase()
      if (q) {
        const asset = (scan.asset_value ?? "").toLowerCase()
        const issueName = (findingInfo?.name ?? scan.issues_taxonomy?.issue_name ?? "").toLowerCase()
        const cveHaystack = cveLabels.join(" ").toLowerCase()
        const matchesAsset = asset.includes(q)
        const matchesIssueName = issueName.includes(q)
        const matchesCve = cveHaystack.includes(q)
        if (!matchesAsset && !matchesIssueName && !matchesCve) return false
      }
      if (issueTypeFilter.length > 0) {
        const type = (scan.issues_taxonomy?.issue_type ?? "").trim()
        if (!type || !issueTypeFilter.includes(type)) return false
      }
      if (exposureVectorFilter !== "All") {
        const v = scan.issues_taxonomy?.exposure_vector ?? scan.issues_taxonomy?.exposure_domain ?? ""
        if (v !== exposureVectorFilter) return false
      }
      if (severityFilter !== "All") {
        const s = getRowSeverity(row).toLowerCase()
        const want = severityFilter.toLowerCase()
        const norm = s === "info" ? "informational" : s
        const wantNorm = want === "info" ? "informational" : want
        if (norm !== wantNorm) return false
      }
      if (statusFilter !== "All") {
        const scanStatus = (scan.status ?? "").toLowerCase()
        const wantStatus = statusFilter.toLowerCase()
        if (scanStatus !== wantStatus) return false
      }
      if (assetTypeFilter !== "All") {
        const at = (scan.asset_type ?? "").trim().toLowerCase()
        const want = assetTypeFilter.trim().toLowerCase()
        if (at !== want) return false
      }
      const scanDate = scan.completedAt ?? scan.startedAt ?? ""
      if (dateFrom || dateTo) {
        if (!scanDate) return false
        const d = new Date(scanDate)
        if (isNaN(d.getTime())) return false
        if (dateFrom) {
          const from = new Date(dateFrom)
          from.setHours(0, 0, 0, 0)
          if (d < from) return false
        }
        if (dateTo) {
          const to = new Date(dateTo)
          to.setHours(23, 59, 59, 999)
          if (d > to) return false
        }
      }
      return true
    })
    return filtered
  }, [findingRows, assetSearch, issueTypeFilter, exposureVectorFilter, severityFilter, statusFilter, assetTypeFilter, dateFrom, dateTo])

  const totalForPagination = filteredFindingRows.length
  const totalPages = Math.ceil(totalForPagination / itemsPerPage) || 1
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedFindingRows = useMemo(
    () => filteredFindingRows.slice(startIndex, endIndex),
    [filteredFindingRows, startIndex, endIndex]
  )

  useEffect(() => {
    clearCachedScans()
    dispatch(setOrgKey(orgKey))
    dispatch(resetFilters())
  }, [orgKey, dispatch])

  // Sync initial filters from URL (e.g. /issues?severity=Critical or ?status=running)
  useEffect(() => {
    const severity = searchParams.get("severity")
    if (severity && SEVERITY_OPTIONS.includes(severity as (typeof SEVERITY_OPTIONS)[number])) {
      dispatch(setSeverityFilterAction(severity))
    }
    const status = searchParams.get("status")
    if (status) {
      const normalized =
        status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()
      if (STATUS_OPTIONS.includes(normalized as (typeof STATUS_OPTIONS)[number])) {
        dispatch(setStatusFilterAction(normalized))
      }
    }
  }, [searchParams, dispatch])

  const canCreateIssue = isInternalUser
  const canEditIssue = isInternalUser
  const canChangeSeverity = isInternalUser
  const canDeleteIssue = isInternalUser

  const [updatingSeverityScanId, setUpdatingSeverityScanId] = useState<number | null>(null)

  const handleSeverityChange = useCallback(
    async (scanId: number, newSeverity: string, cveId?: string | null) => {
      if (!isInternalUser) return
      setUpdatingSeverityScanId(scanId)
      try {
        const trimmedCve = cveId?.trim() ?? ""
        const useCveEndpoint = trimmedCve !== ""
        const res = await fetch(
          useCveEndpoint
            ? `/api/scans/${scanId}/findings/severity`
            : `/api/scans/${scanId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(
              useCveEndpoint
                ? { cve_id: trimmedCve, severity: newSeverity || null }
                : { severity: newSeverity || null }
            ),
          }
        )
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          toast.error(data?.error ?? "Failed to update severity")
          return
        }
        if (useCveEndpoint) {
          dispatch(
            updateFindingSeverityByCve({
              id: scanId,
              cveId: trimmedCve,
              severity: newSeverity || null,
            })
          )
        } else {
          dispatch(updateScanSeverity({ id: scanId, severity: newSeverity || null }))
        }
        toast.success("Severity updated")
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to update severity")
      } finally {
        setUpdatingSeverityScanId(null)
      }
    },
    [dispatch, isInternalUser]
  )

  const toggleSelectAll = () => {
    const pageScanIds = Array.from(new Set(paginatedFindingRows.map((row) => row.scan.id)))
    if (pageScanIds.length > 0 && pageScanIds.every((id) => selectedIds.includes(id))) {
      dispatch(setSelectedIds([]))
    } else {
      dispatch(setSelectedIds(pageScanIds))
    }
  }

  const toggleSelect = (id: number) => {
    dispatch(toggleSelectIdAction(id))
  }

  const openDeleteModalHandler = (ids: number[]) => {
    dispatch(openDeleteModal(ids))
  }

  const handleConfirmDelete = async () => {
    if (deleteTargetIds.length === 0) return
    dispatch(setDeleteLoading(true))
    dispatch(setDeleteError(null))
    try {
      const res = await fetch("/api/scans", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ids: deleteTargetIds }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const errMsg = data?.error ?? data?.message ?? `Delete failed (${res.status})`
        dispatch(setDeleteError(Array.isArray(errMsg) ? errMsg.join(" ") : String(errMsg)))
        return
      }
      const message = data?.message ?? (data?.deleted != null ? `Deleted ${data.deleted} scan(s).` : "Deleted.")
      const failed = typeof data?.failed === "number" ? data.failed : 0
      if (failed > 0) {
        toast.success(message, {
          description: `${data?.deleted ?? 0} deleted, ${failed} failed.`,
        })
      } else {
        toast.success(message)
      }
      dispatch(removeScansByIds(deleteTargetIds))
      const newScans = store.getState().issues.scans
      setCachedScans(orgKey, newScans)
      dispatch(closeDeleteModal())
    } finally {
      dispatch(setDeleteLoading(false))
    }
  }

  const forceRefresh = searchParams.get("refresh") === "1"

  useEffect(() => {
    if (!hasHydratedSelectedOrganizations) return
    if (allowedOrgIds.length === 0) {
      dispatch(setScansFromCache([]))
      return
    }
    const cached = getCachedScansOrDeriveFromAll(orgKey)
    if (!forceRefresh && !isInternalUser && cached != null && cached.length > 0) {
      dispatch(setScansFromCache(cached))
      return
    }
    dispatch(fetchScans({ orgKey, allowedOrgIds, includeInternalFields: isInternalUser }))
  }, [orgKey, allowedOrgIds, isInternalUser, dispatch, forceRefresh, hasHydratedSelectedOrganizations])

  useEffect(() => {
    if (scans.length > 0) setCachedScans(orgKey, scans)
  }, [orgKey, scans])

  // After arriving with ?refresh=1, refetch runs; then clean URL to /issues (once)
  const hasReplacedRefreshRef = useRef(false)
  useEffect(() => {
    if (forceRefresh && !loading && !hasReplacedRefreshRef.current) {
      hasReplacedRefreshRef.current = true
      router.replace("/cubesight/findings", { scroll: false })
    }
  }, [forceRefresh, loading, router])

  return (
    <div className="flex min-h-screen w-full min-w-0">
      <NavSidebar />
      <div className="flex-1 w-full min-w-0 md:ml-[var(--sidebar-offset,16rem)] transition-[margin] duration-200 ease-out">
        <TopHeader />
        <main className="p-4 sm:p-6">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-balance">Findings</h1>
              <p className="mt-1 text-muted-foreground">{organizationContextLabel}</p>
              {loading && <p className="mt-1 text-sm text-muted-foreground">Loading scans…</p>}
              {error && !loading && <p className="mt-1 text-sm text-destructive">{error}</p>}
            </div>
            <div className="flex gap-2">
              {canCreateIssue && (
                <Button asChild>
                  <Link href="/cubesight/findings/new">
                    <Plus className="mr-2 h-4 w-4" />
                    Create Issue
                  </Link>
                </Button>
              )}
              {canDeleteIssue && selectedIds.length > 0 && (
                <Button
                  variant="destructive"
                  onClick={() => openDeleteModalHandler(selectedIds)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete selected ({selectedIds.length})
                </Button>
              )}
              <Button variant="outline">
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-card/70 p-4 shadow-sm mb-4 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              <div className="relative flex-1 min-w-0">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by asset (domain, IP, hostname...)"
                  value={assetSearch}
                  onChange={(e) => dispatch(setAssetSearchAction(e.target.value))}
                  className="h-11 pl-9"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="h-9 min-w-[160px] justify-between">
                      <span className="truncate">
                        {issueTypeFilter.length === 0
                          ? "Issue type"
                          : `${issueTypeFilter.length} selected`}
                      </span>
                      <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[240px] p-2" align="start">
                    <div className="max-h-[280px] overflow-auto space-y-2">
                      {uniqueIssueTypes.length === 0 ? (
                        <p className="text-xs text-muted-foreground py-2">No types in data</p>
                      ) : (
                        uniqueIssueTypes.map((type) => (
                          <label
                            key={type}
                            className="flex items-center gap-2 cursor-pointer rounded-md px-2 py-1.5 hover:bg-muted/60"
                          >
                            <Checkbox
                              checked={issueTypeFilter.includes(type)}
                              onCheckedChange={(checked) => {
                                dispatch(
                                  setIssueTypeFilterAction(
                                    checked ? [...issueTypeFilter, type] : issueTypeFilter.filter((t) => t !== type)
                                  )
                                )
                              }}
                            />
                            <span className="text-sm truncate">{type}</span>
                          </label>
                        ))
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
                <Select value={assetTypeFilter} onValueChange={(v) => dispatch(setAssetTypeFilterAction(v))}>
                  <SelectTrigger className="h-9 w-[160px]">
                    {assetTypeFilter === "All" ? (
                      <span className="text-muted-foreground">Asset type</span>
                    ) : (
                      <SelectValue placeholder="Asset type" />
                    )}
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All</SelectItem>
                    {uniqueAssetTypes.map((t) => (
                      <SelectItem key={t} value={t}>
                        {assetTypeLabel(t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <Select value={exposureVectorFilter} onValueChange={(v) => dispatch(setExposureVectorFilterAction(v))}>
                  <SelectTrigger className="h-9 w-[180px]">
                    {exposureVectorFilter === "All" ? (
                      <span className="text-muted-foreground">Category</span>
                    ) : (
                      <SelectValue placeholder="Category" />
                    )}
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All</SelectItem>
                    {uniqueExposureVectors.map((v) => (
                      <SelectItem key={v} value={v}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={severityFilter} onValueChange={(v) => dispatch(setSeverityFilterAction(v))}>
                  <SelectTrigger className="h-9 w-[160px]">
                    {severityFilter === "All" ? (
                      <span className="text-muted-foreground">Severity</span>
                    ) : (
                      <SelectValue placeholder="Severity" />
                    )}
                  </SelectTrigger>
                  <SelectContent>
                    {SEVERITY_OPTIONS.map((opt) => (
                      <SelectItem key={opt} value={opt}>
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={(v) => dispatch(setStatusFilterAction(v))}>
                  <SelectTrigger className="h-9 w-[150px]">
                    {statusFilter === "All" ? (
                      <span className="text-muted-foreground">Status</span>
                    ) : (
                      <SelectValue placeholder="Status" />
                    )}
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((opt) => (
                      <SelectItem key={opt} value={opt}>
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <Input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => dispatch(setDateFromAction(e.target.value))}
                    className="h-9 w-[140px]"
                    placeholder="From"
                  />
                  <span className="text-muted-foreground text-xs">–</span>
                  <Input
                    type="date"
                    value={dateTo}
                    onChange={(e) => dispatch(setDateToAction(e.target.value))}
                    className="h-9 w-[140px]"
                    placeholder="To"
                  />
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 text-xs"
                  onClick={() => dispatch(resetFilters())}
                >
                  Reset
                </Button>
            </div>
          </div>

          <Card className="overflow-hidden border-border/70 bg-card/70 shadow-sm">
            <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 py-4">
              <div>
                <CardTitle className="text-lg">Findings</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {loading
                    ? "Loading…"
                    : scans.length === 0
                      ? "No findings"
                      : totalForPagination === 0
                        ? "No matching findings"
                        : `Showing ${startIndex + 1} to ${Math.min(endIndex, totalForPagination)} of ${totalForPagination.toLocaleString()} finding${totalForPagination === 1 ? "" : "s"}`}
                </p>
              </div>
              {error && !loading && (
                <p className="text-xs text-destructive">{error}</p>
              )}
            </CardHeader>
            <CardContent className="p-0">
              <div className="max-h-[620px] overflow-auto pl-5 pr-6">
                <TooltipProvider>
                  <Table className="border-separate border-spacing-y-2 w-full">
                    <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur">
                      <TableRow>
                        {canDeleteIssue && (
                          <TableHead className="w-12 pl-4 pr-2 rounded-l-2xl text-xs font-semibold uppercase tracking-wide text-muted-foreground bg-muted/20">
                            <Checkbox
                              checked={
                                paginatedFindingRows.length > 0 &&
                                Array.from(new Set(paginatedFindingRows.map((row) => row.scan.id))).every((id) =>
                                  selectedIds.includes(id)
                                )
                              }
                              onCheckedChange={toggleSelectAll}
                              onClick={(e) => e.stopPropagation()}
                              aria-label="Select all on page"
                            />
                          </TableHead>
                        )}
                        <TableHead className={cn("min-w-[180px] pl-6 text-xs font-semibold uppercase tracking-wide text-muted-foreground bg-muted/20", !canDeleteIssue && "rounded-l-2xl")}>
                          Name
                        </TableHead>
                        <TableHead className="w-24 pl-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground bg-muted/20">
                          Severity
                        </TableHead>
                        <TableHead className="min-w-[100px] pl-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground bg-muted/20">
                          Type
                        </TableHead>
                        <TableHead className="min-w-[140px] pl-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground bg-muted/20">
                          Exposure vector
                        </TableHead>
                        <TableHead className="min-w-[140px] pl-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground bg-muted/20">
                          Organization
                        </TableHead>
                        <TableHead className="min-w-[180px] pl-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground bg-muted/20">
                          Asset
                        </TableHead>
                        <TableHead className="text-right w-20 pl-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground bg-muted/20">
                          Score
                        </TableHead>
                        <TableHead className="min-w-[120px] pl-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground bg-muted/20">
                          Date
                        </TableHead>
                        <TableHead className="w-16 pl-5 pr-6 text-right rounded-r-2xl text-xs font-semibold uppercase tracking-wide text-muted-foreground bg-muted/20">
                          Actions
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading &&
                        Array.from({ length: 5 }).map((_, rowIndex) => (
                          <TableRow key={`skeleton-${rowIndex}`} className="group">
                            {canDeleteIssue && (
                              <TableCell className="bg-muted/20 pl-4 pr-2 py-4 group-hover:bg-muted/30">
                                <Skeleton className="h-4 w-4 rounded" />
                              </TableCell>
                            )}
                            <TableCell className="bg-muted/20 pl-6 pr-4 py-4 rounded-l-2xl group-hover:bg-muted/30">
                              <Skeleton className="h-4 w-full max-w-[120px]" />
                            </TableCell>
                            <TableCell className="bg-muted/20 pl-5 pr-4 py-4 group-hover:bg-muted/30">
                              <Skeleton className="h-4 w-full max-w-[80px]" />
                            </TableCell>
                            <TableCell className="bg-muted/20 pl-5 pr-4 py-4 group-hover:bg-muted/30">
                              <Skeleton className="h-4 w-full max-w-[100px]" />
                            </TableCell>
                            <TableCell className="bg-muted/20 pl-5 pr-4 py-4 group-hover:bg-muted/30">
                              <Skeleton className="h-4 w-full max-w-[100px]" />
                            </TableCell>
                            <TableCell className="bg-muted/20 pl-5 pr-4 py-4 group-hover:bg-muted/30">
                              <Skeleton className="h-4 w-full max-w-[140px]" />
                            </TableCell>
                            <TableCell className="bg-muted/20 pl-5 pr-4 py-4 text-right group-hover:bg-muted/30">
                              <Skeleton className="ml-auto h-4 w-8" />
                            </TableCell>
                            <TableCell className="bg-muted/20 pl-5 pr-4 py-4 group-hover:bg-muted/30">
                              <Skeleton className="h-4 w-20" />
                            </TableCell>
                            <TableCell className="bg-muted/20 pl-5 pr-6 py-4 text-right rounded-r-2xl group-hover:bg-muted/30">
                              <Skeleton className="ml-auto h-8 w-8 rounded-full" />
                            </TableCell>
                          </TableRow>
                        ))}
                      {!loading && error && scans.length === 0 && (
                        <TableRow>
                            <TableCell colSpan={canDeleteIssue ? 10 : 9} className="py-16 text-center">
                            <div className="flex flex-col items-center gap-3 text-muted-foreground">
                              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
                                <AlertCircle className="h-5 w-5 text-destructive" />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-foreground">Error loading scans</p>
                                <p className="text-xs text-muted-foreground">{error}</p>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                      {!loading && !error && scans.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={canDeleteIssue ? 10 : 9} className="py-16 text-center">
                            <div className="flex flex-col items-center gap-3 text-muted-foreground">
                              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted/40">
                                <FileSearch className="h-5 w-5" />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-foreground">No scans found</p>
                                <p className="text-xs text-muted-foreground">
                                  Run an initial scan from Global Settings → Organization to see findings here.
                                </p>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                      {!loading &&
                        paginatedFindingRows.map((row) => {
                          const scan = row.scan
                          const findingInfo = row.findingInfo
                          const displayTitle =
                            formatPotentialCveDetectedTitle(row.rawFinding) ??
                            findingInfo?.name ??
                            scan.issues_taxonomy?.issue_name ??
                            scan.issue_key.replace(/-/g, " ")
                          const detailHref = findingDetailHref(scan.id, row)
                          return (
                          <TableRow
                            key={row.rowKey}
                            className="group cursor-pointer transition"
                            onClick={() => router.push(detailHref)}
                          >
                            {canDeleteIssue && (
                              <TableCell
                                className="bg-muted/20 pl-4 pr-2 py-4 align-top transition group-hover:bg-muted/40 rounded-l-2xl"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <Checkbox
                                  checked={selectedIds.includes(scan.id)}
                                  onCheckedChange={() => toggleSelect(scan.id)}
                                  aria-label={`Select finding ${scan.id}`}
                                />
                              </TableCell>
                            )}
                            <TableCell className={cn("bg-muted/20 pl-6 pr-4 py-4 align-top text-sm transition group-hover:bg-muted/40 overflow-hidden", canDeleteIssue ? "" : "rounded-l-2xl")}>
                              <div className="min-w-0 overflow-hidden font-medium truncate" title={displayTitle}>
                                {displayTitle}
                              </div>
                            </TableCell>
                            <TableCell
                              className="bg-muted/20 pl-5 pr-4 py-4 align-top text-sm transition group-hover:bg-muted/40"
                              onClick={(e) => canChangeSeverity && e.stopPropagation()}
                            >
                              {canChangeSeverity ? (
                                <Select
                                  value={getRowSeverity(row)}
                                  onValueChange={(v) =>
                                    handleSeverityChange(scan.id, v, rowPrimaryCveId(row))
                                  }
                                  disabled={updatingSeverityScanId === scan.id}
                                >
                                  <SelectTrigger className="h-8 w-[120px] border-muted-foreground/30 bg-background">
                                    {updatingSeverityScanId === scan.id ? (
                                      <span className="flex items-center gap-1.5">
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        Updating…
                                      </span>
                                    ) : (
                                      <SelectValue placeholder="Severity" />
                                    )}
                                  </SelectTrigger>
                                  <SelectContent>
                                    {SEVERITY_DROPDOWN_OPTIONS.map((sev) => (
                                      <SelectItem key={sev} value={sev}>
                                        {sev}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                getSeverityBadge(getRowSeverity(row) || undefined) ?? (
                                  <Badge variant="outline">—</Badge>
                                )
                              )}
                            </TableCell>
                            <TableCell className="bg-muted/20 pl-5 pr-4 py-4 align-top text-sm transition group-hover:bg-muted/40 overflow-hidden">
                              <div className="min-w-0 overflow-hidden truncate max-w-[120px]" title={scan.issues_taxonomy?.issue_type}>
                                {scan.issues_taxonomy?.issue_type ?? "—"}
                              </div>
                            </TableCell>
                            <TableCell className="bg-muted/20 pl-5 pr-4 py-4 align-top text-sm transition group-hover:bg-muted/40 overflow-hidden">
                              <div className="min-w-0 overflow-hidden truncate max-w-[160px]" title={scan.issues_taxonomy?.exposure_vector ?? scan.issues_taxonomy?.exposure_domain}>
                                {scan.issues_taxonomy?.exposure_vector ?? scan.issues_taxonomy?.exposure_domain ?? "—"}
                              </div>
                            </TableCell>
                            <TableCell className="bg-muted/20 pl-5 pr-4 py-4 align-top text-sm transition group-hover:bg-muted/40 overflow-hidden">
                              <div className="min-w-0 overflow-hidden truncate" title={getScanOrgDisplayName(scan)}>
                                {getScanOrgDisplayName(scan)}
                              </div>
                            </TableCell>
                            <TableCell className="bg-muted/20 pl-5 pr-4 py-4 align-top text-sm transition group-hover:bg-muted/40 overflow-hidden">
                              <div className="min-w-0 overflow-hidden text-sm text-muted-foreground truncate max-w-[180px]" title={scan.asset_value}>
                                {scan.asset_value}
                              </div>
                            </TableCell>
                            <TableCell className="bg-muted/20 pl-5 pr-4 py-4 align-top text-right font-mono text-sm tabular-nums transition group-hover:bg-muted/40">
                              {scan.finding_score != null ? scan.finding_score : "—"}
                            </TableCell>
                            <TableCell className="bg-muted/20 pl-5 pr-4 py-4 align-top text-sm text-muted-foreground whitespace-nowrap transition group-hover:bg-muted/40">
                              {scan.completedAt
                                ? new Date(scan.completedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
                                : scan.startedAt
                                  ? new Date(scan.startedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })
                                  : "—"}
                            </TableCell>
                            <TableCell className="bg-muted/20 pl-5 pr-6 py-4 text-right rounded-r-2xl transition group-hover:bg-muted/40">
                              <div className="flex justify-end gap-1 opacity-0 transition group-hover:opacity-100">
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                      <Link href={detailHref} onClick={(e) => e.stopPropagation()}>
                                        <Eye className="h-4 w-4" />
                                      </Link>
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>View details</TooltipContent>
                                </Tooltip>
                                {canDeleteIssue && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          openDeleteModalHandler([scan.id])
                                        }}
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>Delete finding</TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                          )
                        })}
                    </TableBody>
                  </Table>
                </TooltipProvider>
              </div>
              <div className="flex items-center justify-between border-t border-border/70 pl-5 pr-6 py-3">
                <div className="text-xs text-muted-foreground">
                  {loading
                    ? "Loading…"
                    : scans.length === 0
                      ? "0 results"
                      : totalForPagination === 0
                        ? "0 results"
                        : `Showing ${startIndex + 1} to ${Math.min(endIndex, totalForPagination)} of ${totalForPagination.toLocaleString()} results`}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => dispatch(setCurrentPage(Math.max(1, currentPage - 1)))}
                    disabled={currentPage === 1 || totalPages === 0}
                    className="h-8"
                  >
                    <ChevronLeft className="mr-1 h-4 w-4" />
                    Previous
                  </Button>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, Math.max(1, totalPages)) }, (_, i) => {
                      const pagesToShow = Math.max(1, totalPages)
                      let pageNum: number
                      if (pagesToShow <= 5) {
                        pageNum = i + 1
                      } else if (currentPage <= 3) {
                        pageNum = i + 1
                      } else if (currentPage >= pagesToShow - 2) {
                        pageNum = pagesToShow - 4 + i
                      } else {
                        pageNum = currentPage - 2 + i
                      }
                      return (
                        <Button
                          key={pageNum}
                          variant={currentPage === pageNum ? "default" : "outline"}
                          size="sm"
                          onClick={() => dispatch(setCurrentPage(pageNum))}
                          disabled={totalPages === 0}
                          className="h-8 w-8 p-0"
                        >
                          {pageNum}
                        </Button>
                      )
                    })}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => dispatch(setCurrentPage(Math.min(Math.max(1, totalPages), currentPage + 1)))}
                    disabled={currentPage === totalPages || totalPages === 0}
                    className="h-8"
                  >
                    Next
                    <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <DeleteConfirmationModal
            isOpen={deleteModalOpen}
            onClose={() => {
              dispatch(closeDeleteModal())
              dispatch(setDeleteError(null))
            }}
            onConfirm={handleConfirmDelete}
            title={deleteTargetIds.length === 1 ? "Delete finding?" : `Delete ${deleteTargetIds.length} findings?`}
            description={
              deleteTargetIds.length === 1
                ? "This action cannot be undone. This will permanently delete this finding."
                : `This action cannot be undone. This will permanently delete ${deleteTargetIds.length} selected findings.`
            }
            isLoading={deleteLoading}
            error={deleteError}
          />
        </main>
      </div>
    </div>
  )
}
