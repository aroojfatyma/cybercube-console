"use client"

import Link from "next/link"
import { useCallback, useMemo, useState } from "react"
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Trash2,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SearchableOrganizationSelect } from "@/components/searchable-organization-select"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { StringMultiSelect } from "@/components/ui/string-multi-select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useCubeXRbac } from "@/hooks/use-cubex-rbac"
import { useOrganizations } from "@/hooks/use-organizations"
import { useOrgScopedCredits } from "@/hooks/use-org-scoped-credits"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"

type BulkSearchFoundIncident = {
  inputLink: string
  incidentId: string | null
  subject: string
  severity: string
  status: string
  organizationName: string
  organizationId: string
  timeCreated: string
  type?: string
  id?: string | number | null
}

type BulkSearchResponse = {
  totalSubmitted: number
  foundCount: number
  notFoundCount: number
  found: BulkSearchFoundIncident[]
  notFound: string[]
}

type TagInventoryItem = {
  name: string
  color?: string | null
}

type BulkAction =
  | "reopen"
  | "bulkTag"
  | "takedownMonitor"
  | "changeSource"
  | "changeStatus"
  | "changeSeverity"
  | "requestTakedown"
  | "delete"

const ALL_ORGANIZATIONS_VALUE = "__all__"
const DETECTION_SOURCE_OPTIONS = ["CyberCube", "Member Submitted"] as const
const STATUS_OPTIONS = ["Awaiting Feedback", "Takedown Completed", "Work In Progress", "Closed"] as const
const SEVERITY_OPTIONS = ["Critical", "High", "Medium", "Low"] as const
const FALLBACK_TAG_COLORS = ["#f43f5e", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#06b6d4"]

function parseLinks(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}

function formatLocalDateTime(value: string | null | undefined): string {
  if (!value) return "-"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const pad2 = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

function getExternalHref(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return "#"
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return trimmed
  if (trimmed.startsWith("//")) return `https:${trimmed}`
  return `https://${trimmed}`
}

function getIncidentActionId(row: BulkSearchFoundIncident): string {
  return String(row.incidentId ?? row.id ?? "").trim()
}

function getRowKey(row: BulkSearchFoundIncident, index: number): string {
  return `${row.inputLink}|${getIncidentActionId(row)}|${index}`
}

function statusToApiFormat(status: string): string {
  const normalized = status.trim().toLowerCase()
  const map: Record<string, string> = {
    "awaiting feedback": "awaiting feedback",
    "work in progress": "work in progress",
    "takedown completed": "takedown completed",
    closed: "closed",
  }
  return map[normalized] ?? status
}

function severityToApiFormat(severity: string): string {
  return severity.trim().toUpperCase()
}

function reportedByToApiFormat(source: string): string {
  return source === "Member Submitted" ? "Member submitted" : "CyberCube"
}

function ResultChip({ value, kind }: { value: string; kind: "severity" | "status" | "workspace" }) {
  const normalized = value.trim().toLowerCase()
  const className =
    kind === "workspace"
      ? normalized === "yes"
        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
        : "border-slate-500/40 bg-slate-500/15 text-slate-200"
      : kind === "severity"
        ? normalized === "critical"
          ? "border-transparent bg-[#DC2626] text-white"
          : normalized === "high"
            ? "border-transparent bg-[#EA580C] text-white"
            : normalized === "medium"
              ? "border-transparent bg-[#CA8A04] text-white"
              : "border-transparent bg-[#374151] text-white"
        : normalized.includes("progress")
          ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
          : normalized.includes("closed")
            ? "border-red-500/50 bg-red-500/20 text-red-200"
            : normalized.includes("completed") || normalized.includes("approved")
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
              : "border-sky-500/40 bg-sky-500/15 text-sky-200"

  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${className}`}>{value}</span>
}

export default function ThreatHubBulkSearchPage() {
  const { toast } = useToast()
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const { isInternalUser, isLoading: isProfileLoading } = useCurrentUserProfile()
  const {
    canBulkSearchIncidents,
    canChangeIncidentStatus,
    canChangeIncidentSeverity,
    canManageIncidentTags,
    canChangeDetectionSource,
    canRunTakedownMonitor,
    canRequestTakedown,
    canDeleteIncident,
    isLoading: rbacLoading,
  } = useCubeXRbac()

  const [scopeOrgId, setScopeOrgId] = useState(ALL_ORGANIZATIONS_VALUE)
  const [inputValue, setInputValue] = useState("")
  const [result, setResult] = useState<BulkSearchResponse | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([])

  const [activeAction, setActiveAction] = useState<BulkAction | null>(null)
  const [isActionSubmitting, setIsActionSubmitting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [bulkTags, setBulkTags] = useState<string[]>([])
  const [tagInventory, setTagInventory] = useState<TagInventoryItem[]>([])
  const [isLoadingTags, setIsLoadingTags] = useState(false)
  const [bulkSource, setBulkSource] = useState("")
  const [bulkStatus, setBulkStatus] = useState("")
  const [bulkSeverity, setBulkSeverity] = useState("")

  const takedownCredits = useOrgScopedCredits({
    isInternalUser,
    enabled: !isProfileLoading,
    selectedOrganizations,
    organizations,
    creditType: "takedown",
    platform: "DRP",
  })

  const organizationOptions = useMemo(
    () => organizations.map((org) => ({ id: org.id, name: org.name })),
    [organizations],
  )

  const submittedLinks = useMemo(() => parseLinks(inputValue), [inputValue])
  const foundRows = useMemo(() => result?.found ?? [], [result])
  const notFoundLinks = useMemo(() => result?.notFound ?? [], [result])

  const selectableRows = useMemo(
    () =>
      foundRows
        .map((row, index) => ({ row, index, key: getRowKey(row, index), actionId: getIncidentActionId(row) }))
        .filter((item) => item.actionId.length > 0),
    [foundRows],
  )

  const selectedActionIds = useMemo(() => {
    const selected = selectableRows
      .filter((item) => selectedRowKeys.includes(item.key))
      .map((item) => item.actionId)
    return Array.from(new Set(selected))
  }, [selectableRows, selectedRowKeys])

  const allRowsSelected =
    selectableRows.length > 0 && selectableRows.every((item) => selectedRowKeys.includes(item.key))
  const someRowsSelected = selectableRows.some((item) => selectedRowKeys.includes(item.key))
  const headerCheckboxState = allRowsSelected ? true : someRowsSelected ? "indeterminate" : false

  const inventoryTagOptions = useMemo(
    () =>
      Array.from(
        new Set(tagInventory.map((tag) => String(tag.name || "").trim()).filter((name) => name.length > 0)),
      ).sort((a, b) => a.localeCompare(b)),
    [tagInventory],
  )

  const tagColorByName = useMemo(() => {
    const map = new Map<string, string>()
    tagInventory.forEach((tag, index) => {
      const name = String(tag.name || "").trim()
      if (name) map.set(name, tag.color || FALLBACK_TAG_COLORS[index % FALLBACK_TAG_COLORS.length])
    })
    return map
  }, [tagInventory])

  const resetActionState = () => {
    setActiveAction(null)
    setActionError(null)
    setBulkTags([])
    setBulkSource("")
    setBulkStatus("")
    setBulkSeverity("")
  }

  const fetchTagInventory = useCallback(async () => {
    setIsLoadingTags(true)
    try {
      const response = await apiClient.get<TagInventoryItem[]>("/tag-inventory/platform/CUBEX", undefined, true)
      if (response.error) {
        setTagInventory([])
        return
      }
      setTagInventory(extractArrayData(response))
    } catch {
      setTagInventory([])
    } finally {
      setIsLoadingTags(false)
    }
  }, [])

  const handleSearch = useCallback(async () => {
    const links = parseLinks(inputValue)
    if (links.length === 0) {
      setSearchError("Paste at least one link to search.")
      setResult(null)
      return
    }

    setIsSearching(true)
    setSearchError(null)
    setSelectedRowKeys([])
    try {
      const payload: { links: string[]; org_id?: string } = { links }
      if (scopeOrgId !== ALL_ORGANIZATIONS_VALUE) {
        payload.org_id = scopeOrgId
      }

      const response = await apiClient.post<BulkSearchResponse>(
        "/organizations/threats/bulk-search",
        payload,
        undefined,
        true,
      )

      if (response.error) {
        throw new Error(response.error)
      }

      setResult({
        totalSubmitted: Number(response.data?.totalSubmitted ?? links.length),
        foundCount: Number(response.data?.foundCount ?? 0),
        notFoundCount: Number(response.data?.notFoundCount ?? 0),
        found: Array.isArray(response.data?.found) ? response.data.found : [],
        notFound: Array.isArray(response.data?.notFound) ? response.data.notFound : [],
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : "Bulk search failed."
      setSearchError(message)
      setResult(null)
      toast({ title: "Search failed", description: message, variant: "destructive" })
    } finally {
      setIsSearching(false)
    }
  }, [inputValue, scopeOrgId, toast])

  const toggleRow = (key: string) => {
    setSelectedRowKeys((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]))
  }

  const toggleAllRows = () => {
    if (allRowsSelected) {
      setSelectedRowKeys([])
      return
    }
    setSelectedRowKeys(selectableRows.map((item) => item.key))
  }

  const handleCopyNotFound = async () => {
    if (notFoundLinks.length === 0) return
    try {
      await navigator.clipboard.writeText(notFoundLinks.join("\n"))
      toast({ title: "Copied", description: "Not found links copied to clipboard." })
    } catch {
      toast({ title: "Copy failed", description: "Unable to copy links.", variant: "destructive" })
    }
  }

  const openAction = (action: BulkAction) => {
    setActionError(null)
    setActiveAction(action)
    if (action === "bulkTag") {
      void fetchTagInventory()
    }
  }

  const runPatchForEach = async (incidentIds: string[], body: Record<string, unknown>) => {
    const results = await Promise.allSettled(
      incidentIds.map((incidentId) =>
        apiClient.patch(`/organizations/threat/${encodeURIComponent(incidentId)}`, body, undefined, true),
      ),
    )
    const failures = results.filter((result) => result.status === "rejected" || result.value.error)
    if (failures.length > 0) {
      throw new Error(`Updated ${incidentIds.length - failures.length}, ${failures.length} failed.`)
    }
  }

  const handleConfirmAction = async () => {
    if (!activeAction || isActionSubmitting) return
    if (selectedActionIds.length === 0) {
      setActionError("Select at least one found incident.")
      return
    }
    if (activeAction === "bulkTag" && bulkTags.length === 0) {
      setActionError("Select at least one tag.")
      return
    }
    if (activeAction === "changeSource" && !bulkSource) {
      setActionError("Select a detection source.")
      return
    }
    if (activeAction === "changeStatus" && !bulkStatus) {
      setActionError("Select a status.")
      return
    }
    if (activeAction === "changeSeverity" && !bulkSeverity) {
      setActionError("Select a severity.")
      return
    }

    setIsActionSubmitting(true)
    setActionError(null)
    try {
      const willRequestTakedown =
        activeAction === "requestTakedown" ||
        (activeAction === "changeStatus" && statusToApiFormat(bulkStatus).trim().toLowerCase() === "work in progress")
      let takedownBalance: number | null = null

      if (willRequestTakedown) {
        const billingOrg = await takedownCredits.ensureBillingOrg()
        if (billingOrg == null) return

        const billingSub = await takedownCredits.ensureBillingSubscription()
        if (billingSub == null && takedownCredits.needsSubscriptionPick) return

        takedownBalance = await takedownCredits.getRemainingForPrecheck()
        if (takedownBalance !== null && takedownBalance < selectedActionIds.length) {
          throw new Error("You do not have enough takedown credits for all selected incidents.")
        }
      }

      if (activeAction === "reopen") {
        await runPatchForEach(selectedActionIds, { threatStatus: "awaiting feedback" })
      } else if (activeAction === "bulkTag") {
        const response = await apiClient.post(
          "/tags/bulk",
          {
            entityType: "incident",
            entityIds: selectedActionIds,
            operation: "add",
            tags: bulkTags,
          },
          undefined,
          true,
        )
        if (response.error) throw new Error(response.error)
      } else if (activeAction === "takedownMonitor") {
        const response = await apiClient.post(
          "/threat-hub/takedown-monitor/run",
          { incidentIds: selectedActionIds, dryRun: false },
          undefined,
          true,
        )
        if (response.error) throw new Error(response.error)
      } else if (activeAction === "changeSource") {
        const response = await apiClient.post(
          "/organizations/threat/bulk-update",
          { incidentIds: selectedActionIds, reportedBy: reportedByToApiFormat(bulkSource) },
          undefined,
          true,
        )
        if (response.error) throw new Error(response.error)
      } else if (activeAction === "changeStatus") {
        const response = await apiClient.post(
          "/organizations/threat/bulk-update",
          { incidentIds: selectedActionIds, threatStatus: statusToApiFormat(bulkStatus) },
          willRequestTakedown ? takedownCredits.getCreditRequestInit() : undefined,
          true,
        )
        if (response.error) throw new Error(response.error)
      } else if (activeAction === "changeSeverity") {
        const response = await apiClient.post(
          "/organizations/threat/bulk-update",
          { incidentIds: selectedActionIds, severity: severityToApiFormat(bulkSeverity) },
          undefined,
          true,
        )
        if (response.error) throw new Error(response.error)
      } else if (activeAction === "requestTakedown") {
        const response = await apiClient.post(
          "/organizations/threat/bulk-update",
          { incidentIds: selectedActionIds, threatStatus: "work in progress" },
          takedownCredits.getCreditRequestInit(),
          true,
        )
        if (response.error) throw new Error(response.error)
      } else if (activeAction === "delete") {
        const results = await Promise.allSettled(
          selectedActionIds.map((incidentId) =>
            apiClient.delete(`/organizations/threat/${encodeURIComponent(incidentId)}`, undefined, true),
          ),
        )
        const failures = results.filter((result) => result.status === "rejected" || result.value.error)
        if (failures.length > 0) {
          throw new Error(`Deleted ${selectedActionIds.length - failures.length}, ${failures.length} failed.`)
        }
      }

      if (willRequestTakedown) {
        takedownCredits.applyConsumption(selectedActionIds.length, takedownBalance)
        void takedownCredits.reloadCredits({ silent: true })
      }

      toast({
        title: "Action completed",
        description: `Updated ${selectedActionIds.length} incident${selectedActionIds.length === 1 ? "" : "s"}.`,
      })
      resetActionState()
      setSelectedRowKeys([])
      await handleSearch()
    } catch (error) {
      const message = error instanceof Error ? error.message : "Action failed."
      setActionError(message)
      toast({ title: "Action failed", description: message, variant: "destructive" })
    } finally {
      setIsActionSubmitting(false)
    }
  }

  if (isProfileLoading || rbacLoading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-muted-foreground" />
        <span className="text-sm text-muted-foreground">Checking access...</span>
      </div>
    )
  }

  if (!canBulkSearchIncidents) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" asChild className="px-0">
          <Link href="/cubex/threats-hub">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Threats Hub
          </Link>
        </Button>
        <Card>
          <CardContent className="py-10 text-center">
            <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
            <h1 className="text-xl font-semibold">Access restricted</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Bulk Search requires incident edit permissions.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Button variant="ghost" asChild className="mb-2 px-0">
            <Link href="/cubex/threats-hub">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Threats Hub
            </Link>
          </Button>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Bulk Search</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Paste links or domains to check whether they already exist in Threat Hub.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Search Input</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_280px]">
            <div className="space-y-2">
              <Textarea
                value={inputValue}
                onChange={(event) => {
                  setInputValue(event.target.value)
                  if (searchError) setSearchError(null)
                }}
                placeholder={"https://example.com\nexample.org\nhttps://another-domain.com/path"}
                rows={10}
                className="min-h-[220px] resize-y"
              />
              <p className="text-xs text-muted-foreground">Paste one link per line. Empty lines are ignored.</p>
            </div>
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organization Scope</p>
                <SearchableOrganizationSelect
                  value={scopeOrgId}
                  onValueChange={setScopeOrgId}
                  organizations={organizationOptions}
                  valueBy="id"
                  leadingOption={{ value: ALL_ORGANIZATIONS_VALUE, label: "All Organizations" }}
                  placeholder="Select organization"
                />
              </div>
              <div className="rounded-lg border border-border/70 bg-muted/10 p-3 text-sm text-muted-foreground">
                {submittedLinks.length.toLocaleString()} link{submittedLinks.length === 1 ? "" : "s"} ready to search.
              </div>
              {searchError && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                  {searchError}
                </div>
              )}
              <Button className="w-full" onClick={handleSearch} disabled={isSearching}>
                {isSearching ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Searching...
                  </>
                ) : (
                  <>
                    <Search className="mr-2 h-4 w-4" />
                    Search
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-2 md:grid-cols-3">
        <Card className="py-1">
          <CardContent className="px-3 py-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Total Submitted</p>
            <p className="mt-0.5 text-2xl font-bold">{(result?.totalSubmitted ?? submittedLinks.length).toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card className="py-1">
          <CardContent className="px-3 py-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Found</p>
            <p className="mt-0.5 text-2xl font-bold text-emerald-500">{(result?.foundCount ?? 0).toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card className="py-1">
          <CardContent className="px-3 py-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Not Found</p>
            <p className="mt-0.5 text-2xl font-bold text-amber-500">{(result?.notFoundCount ?? 0).toLocaleString()}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Found Incidents</CardTitle>
            <p className="text-sm text-muted-foreground">
              {foundRows.length.toLocaleString()} incident row{foundRows.length === 1 ? "" : "s"} matched.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedActionIds.length > 0 && <Badge variant="secondary">{selectedActionIds.length} selected</Badge>}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button disabled={selectedActionIds.length === 0}>
                  Actions{selectedActionIds.length > 0 ? ` (${selectedActionIds.length})` : ""}
                  <ChevronDown className="ml-2 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canChangeIncidentStatus ? (
                  <DropdownMenuItem onSelect={() => openAction("reopen")}>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Reopen Incident
                  </DropdownMenuItem>
                ) : null}
                {canManageIncidentTags ? (
                  <DropdownMenuItem onSelect={() => openAction("bulkTag")}>
                    <Tag className="mr-2 h-4 w-4" />
                    Bulk Tag
                  </DropdownMenuItem>
                ) : null}
                {canRunTakedownMonitor ? (
                  <DropdownMenuItem onSelect={() => openAction("takedownMonitor")}>
                    <ShieldCheck className="mr-2 h-4 w-4" />
                    Takedown Monitor
                  </DropdownMenuItem>
                ) : null}
                {canChangeDetectionSource ? (
                  <DropdownMenuItem onSelect={() => openAction("changeSource")}>
                    <ShieldAlert className="mr-2 h-4 w-4" />
                    Change Detection Source
                  </DropdownMenuItem>
                ) : null}
                {canChangeIncidentStatus ? (
                  <DropdownMenuItem onSelect={() => openAction("changeStatus")}>
                    <ShieldAlert className="mr-2 h-4 w-4" />
                    Change Status
                  </DropdownMenuItem>
                ) : null}
                {canChangeIncidentSeverity ? (
                  <DropdownMenuItem onSelect={() => openAction("changeSeverity")}>
                    <ShieldAlert className="mr-2 h-4 w-4" />
                    Change Severity
                  </DropdownMenuItem>
                ) : null}
                {canRequestTakedown || canChangeIncidentStatus ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => openAction("requestTakedown")}>
                      <ShieldCheck className="mr-2 h-4 w-4" />
                      Request Takedown
                    </DropdownMenuItem>
                  </>
                ) : null}
                {canDeleteIncident ? (
                  <DropdownMenuItem onSelect={() => openAction("delete")} className="text-destructive focus:text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete Threat
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>
        <CardContent>
          {isSearching ? (
            <div className="flex items-center justify-center rounded-lg border border-dashed border-border py-10">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Searching incidents...</span>
            </div>
          ) : !result ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/20 py-10 text-center text-sm text-muted-foreground">
              Search results will appear here.
            </div>
          ) : foundRows.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/20 py-10 text-center text-sm text-muted-foreground">
              No incidents were found for the submitted links.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border/60">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox checked={headerCheckboxState} onCheckedChange={toggleAllRows} />
                    </TableHead>
                    <TableHead>Input Link</TableHead>
                    <TableHead>Incident ID</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Organization Name</TableHead>
                    <TableHead>Time Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {foundRows.map((row, index) => {
                    const rowKey = getRowKey(row, index)
                    const actionId = getIncidentActionId(row)
                    return (
                      <TableRow key={rowKey}>
                        <TableCell>
                          <Checkbox
                            checked={selectedRowKeys.includes(rowKey)}
                            disabled={!actionId}
                            onCheckedChange={() => toggleRow(rowKey)}
                          />
                        </TableCell>
                        <TableCell className="max-w-[260px]">
                          <a
                            href={getExternalHref(row.inputLink)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex max-w-full items-center gap-1 text-sm font-medium text-primary hover:underline"
                          >
                            <span className="truncate">{row.inputLink}</span>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          </a>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{row.incidentId ?? row.id ?? "-"}</TableCell>
                        <TableCell className="max-w-[260px] truncate" title={row.subject}>
                          {row.subject || "-"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{row.type || "-"}</TableCell>
                        <TableCell>
                          <ResultChip value={row.severity || "-"} kind="severity" />
                        </TableCell>
                        <TableCell>
                          <ResultChip value={row.status || "-"} kind="status" />
                        </TableCell>
                        <TableCell>{row.organizationName || "-"}</TableCell>
                        <TableCell>{formatLocalDateTime(row.timeCreated)}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Not Found</CardTitle>
            <p className="text-sm text-muted-foreground">
              {notFoundLinks.length.toLocaleString()} submitted link{notFoundLinks.length === 1 ? "" : "s"} did not match.
            </p>
          </div>
          <Button variant="outline" disabled={notFoundLinks.length === 0} onClick={handleCopyNotFound}>
            <Copy className="mr-2 h-4 w-4" />
            Copy Not Found
          </Button>
        </CardHeader>
        <CardContent>
          {!result ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/20 py-8 text-center text-sm text-muted-foreground">
              Not found links will appear after searching.
            </div>
          ) : notFoundLinks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/20 py-8 text-center text-sm text-muted-foreground">
              No not-found links.
            </div>
          ) : (
            <div className="space-y-2">
              {notFoundLinks.map((link) => (
                <div key={link} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/10 px-3 py-2">
                  <span className="min-w-0 truncate text-sm">{link}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={async () => {
                      await navigator.clipboard.writeText(link)
                      toast({ title: "Copied", description: link })
                    }}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(activeAction)}
        onOpenChange={(open) => {
          if (isActionSubmitting) return
          if (!open) resetActionState()
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {activeAction === "reopen" && "Reopen Incident"}
              {activeAction === "bulkTag" && "Bulk Tag"}
              {activeAction === "takedownMonitor" && "Takedown Monitor"}
              {activeAction === "changeSource" && "Change Detection Source"}
              {activeAction === "changeStatus" && "Change Status"}
              {activeAction === "changeSeverity" && "Change Severity"}
              {activeAction === "requestTakedown" && "Request Takedown"}
              {activeAction === "delete" && "Delete Threat"}
            </DialogTitle>
            <DialogDescription>
              Apply this action to {selectedActionIds.length} selected incident
              {selectedActionIds.length === 1 ? "" : "s"}.
            </DialogDescription>
          </DialogHeader>

          {activeAction === "reopen" && (
            <p className="text-sm text-muted-foreground">Selected incidents will be set to Awaiting Feedback.</p>
          )}
          {activeAction === "takedownMonitor" && (
            <p className="text-sm text-muted-foreground">Takedown Monitor will check selected incidents and update matched rows.</p>
          )}
          {activeAction === "requestTakedown" && (
            <p className="text-sm text-muted-foreground">Selected incidents will be moved to Work In Progress.</p>
          )}
          {activeAction === "delete" && (
            <p className="text-sm text-destructive">This will delete selected threats. This action cannot be undone.</p>
          )}

          {activeAction === "bulkTag" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tags</p>
              <StringMultiSelect
                selectedValues={bulkTags}
                onChange={(values) => {
                  setBulkTags(values)
                  setActionError(null)
                }}
                options={inventoryTagOptions}
                getColor={(value) => tagColorByName.get(value) || FALLBACK_TAG_COLORS[0]}
                placeholder="Select one or more tags"
                searchPlaceholder="Search CubeX tags..."
                emptyMessage="No active CubeX tags found."
                loading={isLoadingTags}
                loadingMessage="Loading CubeX tags..."
              />
            </div>
          )}

          {activeAction === "changeSource" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Detection Source</p>
              <Select value={bulkSource} onValueChange={(value) => { setBulkSource(value); setActionError(null) }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select source" />
                </SelectTrigger>
                <SelectContent>
                  {DETECTION_SOURCE_OPTIONS.map((source) => (
                    <SelectItem key={source} value={source}>
                      {source}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {activeAction === "changeStatus" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</p>
              <Select value={bulkStatus} onValueChange={(value) => { setBulkStatus(value); setActionError(null) }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {activeAction === "changeSeverity" && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Severity</p>
              <Select value={bulkSeverity} onValueChange={(value) => { setBulkSeverity(value); setActionError(null) }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select severity" />
                </SelectTrigger>
                <SelectContent>
                  {SEVERITY_OPTIONS.map((severity) => (
                    <SelectItem key={severity} value={severity}>
                      {severity}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {actionError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {actionError}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={resetActionState} disabled={isActionSubmitting}>
              Cancel
            </Button>
            <Button
              onClick={handleConfirmAction}
              disabled={isActionSubmitting}
              className={activeAction === "delete" ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined}
            >
              {isActionSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Working...
                </>
              ) : activeAction === "delete" ? (
                "Delete"
              ) : (
                "Confirm"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {takedownCredits.creditBillingOrgDialog}
      {takedownCredits.creditBillingSubscriptionDialog}
    </div>
  )
}
