"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { Calendar, MoreVertical, Plus } from "lucide-react"
import { toast } from "sonner"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeSightRbac } from "@/hooks/use-cubesight-rbac"
import { apiClient } from "@/lib/api-client"
import { extractCveLabelsFromFinding } from "@/lib/cubesight-finding-cve"

type WorkflowStatus = "backlog" | "in_progress" | "review" | "resolved"

type WorkflowCard = {
  id: number
  title: string
  status: WorkflowStatus
  priority: string
  dueDate?: string
  assigneeName: string
  assetValue?: string
  primaryIssueTitle?: string
  linkedIssueIds: string[]
}

type FindingOption = {
  issue_id: string
  issue_title: string
  severity: string
  asset_type: string
  asset_value: string
  issue_status: string
}

const STATUS_COLUMNS: Array<{ key: WorkflowStatus; label: string; badgeClass?: string }> = [
  { key: "backlog", label: "Backlog" },
  { key: "in_progress", label: "In Progress", badgeClass: "bg-primary text-primary-foreground" },
  { key: "review", label: "Review", badgeClass: "border-yellow-500 text-yellow-500" },
  { key: "resolved", label: "Resolved", badgeClass: "border-chart-3 text-chart-3" },
]

function toStatus(value: unknown): WorkflowStatus {
  const v = String(value ?? "").toLowerCase()
  if (v === "in_progress") return "in_progress"
  if (v === "review") return "review"
  if (v === "resolved") return "resolved"
  return "backlog"
}

function normalizeWorkflow(raw: Record<string, unknown>): WorkflowCard | null {
  const id = Number(raw.id)
  if (!Number.isInteger(id)) return null

  const linkedIssues = Array.isArray(raw.linked_issues)
    ? raw.linked_issues
    : Array.isArray(raw.linkedIssues)
      ? raw.linkedIssues
      : []
  const firstIssue = linkedIssues.find((item) => item && typeof item === "object") as Record<string, unknown> | undefined
  const assignedUser =
    (raw.assigned_user as Record<string, unknown> | undefined) ||
    (raw.assignee as Record<string, unknown> | undefined) ||
    (raw.assignedUser as Record<string, unknown> | undefined)
  const fullName = [assignedUser?.firstname, assignedUser?.lastname].filter(Boolean).join(" ").trim()

  return {
    id,
    title: String(raw.title ?? firstIssue?.issue_title ?? `Workflow ${id}`),
    status: toStatus(raw.status),
    priority: String(raw.priority ?? firstIssue?.severity ?? "medium"),
    dueDate: raw.due_date ? String(raw.due_date) : undefined,
    assigneeName: String(
      assignedUser?.name ??
        (fullName || undefined) ??
        assignedUser?.username ??
        raw.assigned_to_name ??
        raw.assigned_to ??
        "Unassigned"
    ),
    assetValue: String(firstIssue?.asset_value ?? raw.asset_value ?? "").trim() || undefined,
    primaryIssueTitle: String(firstIssue?.issue_title ?? "").trim() || undefined,
    linkedIssueIds: linkedIssues
      .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
      .map((item) => String(item.issue_id ?? "").trim())
      .filter(Boolean),
  }
}

function severityBadgeClass(priority: string): "destructive" | "outline" {
  const p = priority.toLowerCase()
  if (p === "critical") return "destructive"
  return "outline"
}

function severityColorClass(priority: string): string {
  const p = priority.toLowerCase()
  if (p === "high") return "border-orange-500 text-orange-500"
  if (p === "medium") return "border-yellow-500 text-yellow-500"
  if (p === "low") return "border-chart-3 text-chart-3"
  return ""
}

function extractScanIdFromIssueId(issueId: string): string {
  const trimmed = issueId.trim()
  if (!trimmed) return ""
  const idx = trimmed.indexOf("::")
  return idx >= 0 ? trimmed.slice(0, idx) : trimmed
}

function formatPotentialCveDetectedTitle(raw: Record<string, unknown>): string | null {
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
  if (portStr != null) return `Potential CVE (${cve}) Detected on Port (${portStr})`
  return `Potential CVE (${cve}) Detected`
}

function buildLinkedIssueId(scanId: string, raw: Record<string, unknown>, index: number): string {
  const topCve = typeof raw.cve_id === "string" ? raw.cve_id.trim().toUpperCase() : ""
  const cve = topCve || extractCveLabelsFromFinding(raw)[0] || ""
  const portVal = raw.port
  const port =
    typeof portVal === "number" && Number.isFinite(portVal)
      ? String(portVal)
      : typeof portVal === "string" && portVal.trim() !== ""
        ? portVal.trim()
        : ""
  if (cve && port) return `${scanId}::${cve}::${port}`
  if (cve) return `${scanId}::${cve}`
  return `${scanId}::f${index}`
}

function needsWorkflowHydration(workflow: WorkflowCard): boolean {
  if (workflow.linkedIssueIds.length === 0) return false
  return !workflow.assetValue || !workflow.primaryIssueTitle
}

function hydrateWorkflowsFromFindings(workflows: WorkflowCard[], findings: FindingOption[]): WorkflowCard[] {
  const byId = new Map<string, FindingOption>()
  const byScanId = new Map<string, FindingOption>()
  findings.forEach((finding) => {
    if (!finding.issue_id) return
    byId.set(finding.issue_id, finding)
    const scanId = extractScanIdFromIssueId(finding.issue_id)
    if (scanId && !byScanId.has(scanId)) byScanId.set(scanId, finding)
  })

  return workflows.map((workflow) => {
    if (!needsWorkflowHydration(workflow)) return workflow
    const firstMatch = workflow.linkedIssueIds
      .map((id) => byId.get(id) ?? byScanId.get(extractScanIdFromIssueId(id)))
      .find(Boolean)
    if (!firstMatch) return workflow
    return {
      ...workflow,
      primaryIssueTitle: workflow.primaryIssueTitle ?? firstMatch.issue_title,
      assetValue: workflow.assetValue ?? firstMatch.asset_value,
      priority: workflow.priority || firstMatch.severity || workflow.priority,
    }
  })
}

async function loadScanFindings(orgNumericId: string, isInternal: boolean): Promise<FindingOption[]> {
  const params = new URLSearchParams({
    has_findings: "true",
    page: "1",
    limit: "100",
    org_id: orgNumericId,
  })
  if (isInternal) params.set("internal", "1")
  const response = await fetch(`/api/scans?${params.toString()}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      ...(isInternal ? { "X-Internal-User": "true" } : {}),
    },
    cache: "no-store",
  })
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown> | unknown[]
  if (!response.ok) {
    const msg =
      typeof data === "object" && data && "error" in data ? String((data as Record<string, unknown>).error) : "Failed to load findings"
    throw new Error(msg)
  }
  const rows = Array.isArray(data)
    ? data
    : Array.isArray((data as Record<string, unknown>)?.data)
      ? ((data as Record<string, unknown>).data as unknown[])
      : []
  const flat = rows
    .filter((row): row is Record<string, unknown> => !!row && typeof row === "object")
    .flatMap((row) => {
      const scanId = String(row.id ?? "").trim()
      if (!scanId) return []
      const taxonomy = (row.issues_taxonomy as Record<string, unknown> | undefined) ?? {}
      const findingsList = Array.isArray(row.findings)
        ? row.findings.filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
        : []
      const list = findingsList.length > 0 ? findingsList : [null]
      return list.map((findingRaw, index) => {
        const findingInfo =
          findingRaw && findingRaw.info && typeof findingRaw.info === "object"
            ? (findingRaw.info as Record<string, unknown>)
            : {}
        const cveTitle = findingRaw ? formatPotentialCveDetectedTitle(findingRaw) : null
        return {
          issue_id: findingRaw ? buildLinkedIssueId(scanId, findingRaw, index) : scanId,
          issue_title: String(cveTitle ?? findingInfo.name ?? taxonomy.issue_name ?? row.issue_key ?? "Untitled finding"),
          severity: String(findingRaw?.severity ?? taxonomy.severity ?? findingInfo.severity ?? "Unknown"),
          asset_type: String(row.asset_type ?? "asset"),
          asset_value: String(row.asset_value ?? "N/A"),
          issue_status: String(row.status ?? "unknown"),
        }
      })
    })
    .filter((item) => item.issue_id)

  const deduped = new Map<string, FindingOption>()
  flat.forEach((item) => {
    if (!deduped.has(item.issue_id)) deduped.set(item.issue_id, item)
  })
  return Array.from(deduped.values())
}

export default function RemediationPage() {
  const { selectedOrganizations } = useCubeSightUI()
  const { organizations } = useOrganizations()
  const { isInternalActor, canCreateRemediation } = useCubeSightRbac()
  const [selectedOrgId, setSelectedOrgId] = useState("")
  const [loading, setLoading] = useState(false)
  const [workflows, setWorkflows] = useState<WorkflowCard[]>([])
  const loadSeqRef = useRef(0)

  useEffect(() => {
    document.documentElement.classList.add("asset-stable-scroll")
    return () => {
      document.documentElement.classList.remove("asset-stable-scroll")
    }
  }, [])

  const orgOptions = useMemo(() => {
    return organizations
      .map((org) => {
        const hashId = String(org.id ?? "").trim()
        const numericId = org.numericId != null ? String(org.numericId) : undefined
        return { id: hashId, name: org.name, numericId }
      })
      .filter((org) => org.id.length > 0)
  }, [organizations])

  const selectedOrgNumericId = useMemo(() => {
    const selected = orgOptions.find((org) => org.id === selectedOrgId)
    return selected?.numericId ?? null
  }, [orgOptions, selectedOrgId])

  useEffect(() => {
    if (selectedOrganizations.length !== 1) {
      setSelectedOrgId("")
      return
    }
    const selectedNumeric = String(selectedOrganizations[0])
    const matched = orgOptions.find((org) => org.numericId === selectedNumeric)
    setSelectedOrgId(matched?.id ?? "")
  }, [selectedOrganizations, orgOptions])

  const loadWorkflows = useCallback(async () => {
    const seq = ++loadSeqRef.current
    if (!selectedOrgId) {
      setWorkflows([])
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const response = await apiClient.get(
        `/workflows?org_id=${encodeURIComponent(selectedOrgId)}&include_counts=true&_=${Date.now()}`,
        undefined,
        true
      )
      if (seq !== loadSeqRef.current) return
      if (response.error) throw new Error(response.error)
      const raw = response.data
      const recordRaw = raw as Record<string, unknown>
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(recordRaw?.data)
          ? (recordRaw.data as unknown[])
          : Array.isArray(recordRaw?.workflows)
            ? (recordRaw.workflows as unknown[])
            : []

      const fromColumns =
        list.length === 0 && recordRaw && typeof recordRaw === "object"
          ? STATUS_COLUMNS.flatMap((column) => {
              const columnItems = Array.isArray(recordRaw[column.key]) ? (recordRaw[column.key] as unknown[]) : []
              return columnItems.map((item) =>
                item && typeof item === "object"
                  ? ({ ...(item as Record<string, unknown>), status: column.key } as Record<string, unknown>)
                  : null
              )
            }).filter((item): item is Record<string, unknown> => item != null)
          : []

      const normalized = (fromColumns.length > 0 ? fromColumns : list)
        .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
        .map(normalizeWorkflow)
        .filter((item): item is WorkflowCard => item != null)

      const shouldHydrate = normalized.some(needsWorkflowHydration)
      if (shouldHydrate && selectedOrgNumericId) {
        const findings = await loadScanFindings(selectedOrgNumericId, isInternalActor)
        if (seq !== loadSeqRef.current) return
        setWorkflows(hydrateWorkflowsFromFindings(normalized, findings))
        return
      }

      setWorkflows(normalized)
    } catch (error) {
      if (seq !== loadSeqRef.current) return
      const message = error instanceof Error ? error.message : "Failed to load workflows"
      toast.error(message)
    } finally {
      if (seq === loadSeqRef.current) setLoading(false)
    }
  }, [selectedOrgId, selectedOrgNumericId, isInternalActor])

  useEffect(() => {
    loadWorkflows()
  }, [loadWorkflows])

  useEffect(() => {
    if (!selectedOrgId) {
      setLoading(false)
      setWorkflows([])
      return
    }
    setLoading(true)
    setWorkflows([])
  }, [selectedOrgId])

  const updateStatus = useCallback(async (workflowId: number, status: WorkflowStatus) => {
    const previous = workflows
    setWorkflows((prev) => prev.map((workflow) => (workflow.id === workflowId ? { ...workflow, status } : workflow)))
    try {
      const response = await apiClient.patch(`/workflows/${workflowId}/status`, { status }, undefined, true)
      if (response.error) throw new Error(response.error)
      toast.success("Workflow updated")
    } catch (error) {
      setWorkflows(previous)
      const message = error instanceof Error ? error.message : "Failed to update workflow"
      toast.error(message)
    }
  }, [workflows])

  const grouped = useMemo(() => {
    const initial: Record<WorkflowStatus, WorkflowCard[]> = {
      backlog: [],
      in_progress: [],
      review: [],
      resolved: [],
    }
    workflows.forEach((workflow) => {
      initial[workflow.status].push(workflow)
    })
    return initial
  }, [workflows])

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-3xl font-bold text-balance">Remediation Workflow</h1>
              <p className="mt-1 text-muted-foreground">Track issue remediation progress</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canCreateRemediation &&
                (selectedOrgId ? (
                  <Link href={`/cubesight/remediation/new?org_id=${encodeURIComponent(selectedOrgId)}`}>
                    <Button>
                      <Plus className="mr-2 h-4 w-4" />
                      Create Workflow
                    </Button>
                  </Link>
                ) : (
                  <Button disabled>
                    <Plus className="mr-2 h-4 w-4" />
                    Create Workflow
                  </Button>
                ))}
            </div>
          </div>

          {loading ? (
            <div className="flex min-h-[320px] items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : (
          <div className="grid gap-4 lg:grid-cols-4">
            {STATUS_COLUMNS.map((column) => (
              <div key={column.key} className="flex flex-col">
                <Card className="mb-4">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center justify-between text-base">
                      <span>{column.label}</span>
                      <Badge variant="outline" className={column.badgeClass}>
                        {grouped[column.key].length}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                </Card>
                <div className="space-y-3">
                  {grouped[column.key].map((workflow) => (
                    <Card key={workflow.id} className="border-l-4 border-l-primary/60">
                      <CardContent className="p-4">
                        <div className="mb-3 flex items-start justify-between">
                          <span className="text-xs font-medium text-muted-foreground">#{workflow.id}</span>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-6 w-6">
                                <MoreVertical className="h-3 w-3" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <Link href={`/cubesight/remediation/${workflow.id}`}>
                                <DropdownMenuItem>View Details</DropdownMenuItem>
                              </Link>
                              <DropdownMenuItem onClick={() => updateStatus(workflow.id, "backlog")}>
                                Move to Backlog
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => updateStatus(workflow.id, "in_progress")}>
                                Move to In Progress
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => updateStatus(workflow.id, "review")}>
                                Move to Review
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => updateStatus(workflow.id, "resolved")}>
                                Move to Resolved
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        <h3 className="mb-2 font-medium leading-tight text-balance">{workflow.title}</h3>
                        <p className="mb-3 text-xs text-muted-foreground">
                          {workflow.assetValue ?? workflow.primaryIssueTitle ?? "No linked asset"}
                        </p>
                        <div className="mb-3 flex items-center gap-2">
                          <Badge
                            variant={severityBadgeClass(workflow.priority)}
                            className={`text-xs ${severityColorClass(workflow.priority)}`}
                          >
                            {workflow.priority}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
                            <Avatar className="h-6 w-6">
                              <AvatarFallback className="text-xs">
                                {workflow.assigneeName
                                  .split(" ")
                                  .map((part) => part[0] ?? "")
                                  .join("")
                                  .slice(0, 2)
                                  .toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <span>{workflow.assigneeName}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            <span>
                              {workflow.dueDate
                                ? new Date(workflow.dueDate).toLocaleDateString(undefined, {
                                    month: "short",
                                    day: "numeric",
                                  })
                                : "No due date"}
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  {!loading && grouped[column.key].length === 0 && (
                    <div className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
                      No workflows in this stage.
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
          )}
        </main>
      </div>
    </div>
  )
}
