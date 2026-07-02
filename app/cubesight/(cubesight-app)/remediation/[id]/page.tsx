"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, Calendar, CheckCircle2, Loader2, MessageSquare, Send, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { NavSidebar } from "@/components/nav-sidebar"
import { TopHeader } from "@/components/top-header"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { useCubeSightRbac } from "@/hooks/use-cubesight-rbac"
import { apiClient } from "@/lib/api-client"
import { extractCveLabelsFromFinding } from "@/lib/cubesight-finding-cve"

type WorkflowStatus = "backlog" | "in_progress" | "review" | "resolved"

type LinkedIssue = {
  issue_id: string
  issue_title: string
  severity: string
  asset_type: string
  asset_value: string
  issue_status: string
}

type WorkflowTask = {
  id: number
  task_text: string
  is_completed: boolean
}

type WorkflowComment = {
  id: number
  comment: string
  created_at: string
  user_name: string
  user_email?: string
}

type WorkflowDetails = {
  id: number
  org_id?: string
  organization_numeric_id?: string
  title: string
  description?: string
  status: WorkflowStatus
  priority: string
  progress: number
  due_date?: string
  assigned_to_name: string
  assigned_to_email?: string
  linked_issues: LinkedIssue[]
  tasks: WorkflowTask[]
  comments: WorkflowComment[]
}

type FindingOption = {
  issue_id: string
  issue_title: string
  severity: string
  asset_type: string
  asset_value: string
  issue_status: string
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

const STATUS_OPTIONS: WorkflowStatus[] = ["backlog", "in_progress", "review", "resolved"]

function asArray(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw
  if (raw && typeof raw === "object") {
    const record = raw as Record<string, unknown>
    if (Array.isArray(record.data)) return record.data
    if (Array.isArray(record.items)) return record.items
    if (Array.isArray(record.comments)) return record.comments
    if (Array.isArray(record.tasks)) return record.tasks
  }
  return []
}

function normalizeDetails(raw: Record<string, unknown>): WorkflowDetails {
  const assigned =
    (raw.assigned_user as Record<string, unknown> | undefined) ||
    (raw.assignee as Record<string, unknown> | undefined) ||
    (raw.assignedUser as Record<string, unknown> | undefined)
  const assignedFullName = [assigned?.firstname, assigned?.lastname].filter(Boolean).join(" ").trim()
  const linked = asArray(raw.linked_issues ?? raw.linkedIssues)
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({
      issue_id: String(item.issue_id ?? ""),
      issue_title: String(item.issue_title ?? "Untitled issue"),
      severity: String(item.severity ?? "Unknown"),
      asset_type: String(item.asset_type ?? "asset"),
      asset_value: String(item.asset_value ?? "N/A"),
      issue_status: String(item.issue_status ?? "active"),
    }))
  const tasks = asArray(raw.tasks)
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({
      id: Number(item.id),
      task_text: String(item.task_text ?? item.title ?? "Task"),
      is_completed:
        item.is_completed === true ||
        item.is_completed === 1 ||
        item.is_completed === "1" ||
        String(item.is_completed).toLowerCase() === "true",
    }))
    .filter((task) => Number.isInteger(task.id))
  const comments = asArray(raw.comments)
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({
      id: Number(item.id),
      comment: String(item.comment ?? ""),
      created_at: String(item.created_at ?? ""),
      user_name: String(
        item.user_name ??
          (item.user as Record<string, unknown> | undefined)?.name ??
          (item.user as Record<string, unknown> | undefined)?.username ??
          `User ${item.user_id ?? ""}`
      ),
      user_email: item.user_email
        ? String(item.user_email)
        : (item.user as Record<string, unknown> | undefined)?.email
          ? String((item.user as Record<string, unknown>).email)
          : undefined,
    }))
    .filter((comment) => Number.isInteger(comment.id))

  return {
    id: Number(raw.id),
    org_id: raw.org_id ? String(raw.org_id) : undefined,
    organization_numeric_id:
      raw.organizationId != null
        ? String(raw.organizationId)
        : raw.organization_id != null
          ? String(raw.organization_id)
          : undefined,
    title: String(raw.title ?? "Workflow"),
    description: raw.description ? String(raw.description) : undefined,
    status: (String(raw.status ?? "backlog").toLowerCase() as WorkflowStatus) ?? "backlog",
    priority: String(raw.priority ?? "medium"),
    progress: Number(raw.progress ?? 0),
    due_date: raw.due_date ? String(raw.due_date) : undefined,
    assigned_to_name: String(
      assigned?.name ??
        (assignedFullName || undefined) ??
        assigned?.username ??
        raw.assigned_to_name ??
        raw.assigned_to ??
        "Unassigned"
    ),
    assigned_to_email: assigned?.email ? String(assigned.email) : undefined,
    linked_issues: linked,
    tasks,
    comments,
  }
}

function needsLinkedIssueHydration(details: WorkflowDetails): boolean {
  return details.linked_issues.some(
    (issue) =>
      !issue.issue_title ||
      issue.issue_title.toLowerCase() === "untitled issue" ||
      !issue.severity ||
      issue.severity.toLowerCase() === "unknown" ||
      !issue.asset_value ||
      issue.asset_value.toLowerCase() === "n/a"
  )
}

function mergeLinkedIssueDetails(details: WorkflowDetails, findings: FindingOption[]): WorkflowDetails {
  const byId = new Map<string, FindingOption>()
  const byScanId = new Map<string, FindingOption>()
  findings.forEach((item) => {
    if (!item.issue_id) return
    byId.set(item.issue_id, item)
    const scanId = extractScanIdFromIssueId(item.issue_id)
    if (scanId && !byScanId.has(scanId)) byScanId.set(scanId, item)
  })

  const linked_issues = details.linked_issues.map((issue) => {
    const source = byId.get(issue.issue_id) ?? byScanId.get(extractScanIdFromIssueId(issue.issue_id))
    if (!source) return issue

    return {
      issue_id: issue.issue_id,
      issue_title:
        issue.issue_title && issue.issue_title.toLowerCase() !== "untitled issue"
          ? issue.issue_title
          : source.issue_title,
      severity:
        issue.severity && issue.severity.toLowerCase() !== "unknown" ? issue.severity : source.severity,
      asset_type:
        issue.asset_type && issue.asset_type.toLowerCase() !== "asset" ? issue.asset_type : source.asset_type,
      asset_value:
        issue.asset_value && issue.asset_value.toLowerCase() !== "n/a" ? issue.asset_value : source.asset_value,
      issue_status:
        issue.issue_status && issue.issue_status.toLowerCase() !== "active"
          ? issue.issue_status
          : source.issue_status,
    }
  })

  return { ...details, linked_issues }
}

function normalizeComment(raw: Record<string, unknown>): WorkflowComment | null {
  const id = Number(raw.id)
  if (!Number.isInteger(id)) return null
  return {
    id,
    comment: String(raw.comment ?? ""),
    created_at: String(raw.created_at ?? new Date().toISOString()),
    user_name: String(
      raw.user_name ??
        (raw.user as Record<string, unknown> | undefined)?.name ??
        (raw.user as Record<string, unknown> | undefined)?.username ??
        "You"
    ),
    user_email: raw.user_email
      ? String(raw.user_email)
      : (raw.user as Record<string, unknown> | undefined)?.email
        ? String((raw.user as Record<string, unknown>).email)
        : undefined,
  }
}

export default function RemediationDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const {
    isInternalActor,
    canEditRemediation,
    canUpdateRemediationStatus,
  } = useCubeSightRbac()
  const workflowId = Number(params?.id)
  const [details, setDetails] = useState<WorkflowDetails | null>(null)
  const [loading, setLoading] = useState(false)
  const [comment, setComment] = useState("")
  const [postingComment, setPostingComment] = useState(false)
  const [togglingTaskId, setTogglingTaskId] = useState<number | null>(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    document.documentElement.classList.add("asset-stable-scroll")
    return () => {
      document.documentElement.classList.remove("asset-stable-scroll")
    }
  }, [])

  const loadDetails = useCallback(async () => {
    if (!Number.isInteger(workflowId)) return
    setLoading(true)
    try {
      const response = await apiClient.get(`/workflows/${workflowId}?_=${Date.now()}`, undefined, true)
      if (response.error) throw new Error(response.error)
      const raw = response.data as Record<string, unknown>
      const payload =
        raw && typeof raw === "object" && raw.data && typeof raw.data === "object"
          ? (raw.data as Record<string, unknown>)
          : raw
      let normalized = normalizeDetails(payload)

      if (normalized.organization_numeric_id && needsLinkedIssueHydration(normalized)) {
        const findings = await loadScanFindings(normalized.organization_numeric_id, isInternalActor)
        normalized = mergeLinkedIssueDetails(normalized, findings)
      }

      setDetails(normalized)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to load workflow details"
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }, [workflowId, isInternalActor])

  useEffect(() => {
    loadDetails()
  }, [loadDetails])

  const updateStatus = async (status: WorkflowStatus) => {
    if (!canUpdateRemediationStatus) return
    if (!details || status === details.status) return
    const previous = details.status
    setDetails({ ...details, status })
    setUpdatingStatus(true)
    try {
      const response = await apiClient.patch(`/workflows/${workflowId}/status`, { status }, undefined, true)
      if (response.error) throw new Error(response.error)
      toast.success("Status updated")
    } catch (error) {
      setDetails((prev) => (prev ? { ...prev, status: previous } : prev))
      const message = error instanceof Error ? error.message : "Failed to update status"
      toast.error(message)
    } finally {
      setUpdatingStatus(false)
    }
  }

  const toggleTask = async (task: WorkflowTask) => {
    if (!canEditRemediation || !details) return
    const optimisticTasks = details.tasks.map((item) =>
      item.id === task.id ? { ...item, is_completed: !task.is_completed } : item
    )
    setDetails({ ...details, tasks: optimisticTasks })
    setTogglingTaskId(task.id)
    try {
      const response = await apiClient.patch(
        `/workflows/${workflowId}/tasks/${task.id}`,
        { is_completed: !task.is_completed },
        undefined,
        true
      )
      if (response.error) throw new Error(response.error)
      await loadDetails()
      toast.success("Task updated")
    } catch (error) {
      setDetails((prev) =>
        prev
          ? {
              ...prev,
              tasks: prev.tasks.map((item) =>
                item.id === task.id ? { ...item, is_completed: task.is_completed } : item
              ),
            }
          : prev
      )
      const message = error instanceof Error ? error.message : "Failed to update task"
      toast.error(message)
    } finally {
      setTogglingTaskId(null)
    }
  }

  const addComment = async () => {
    if (!canEditRemediation || !comment.trim()) return
    const nextCommentText = comment.trim()
    setPostingComment(true)
    try {
      const response = await apiClient.post(
        `/workflows/${workflowId}/comments`,
        { comment: nextCommentText },
        undefined,
        true
      )
      if (response.error) throw new Error(response.error)

      const raw = response.data as Record<string, unknown> | undefined
      const payload =
        raw && typeof raw === "object" && raw.data && typeof raw.data === "object"
          ? (raw.data as Record<string, unknown>)
          : raw
      const normalized = payload && typeof payload === "object" ? normalizeComment(payload) : null

      if (normalized) {
        setDetails((prev) =>
          prev
            ? {
                ...prev,
                comments: [normalized, ...prev.comments],
              }
            : prev
        )
      } else {
        // Fallback: show immediately even if API comment shape changes.
        setDetails((prev) =>
          prev
            ? {
                ...prev,
                comments: [
                  {
                    id: Date.now(),
                    comment: nextCommentText,
                    created_at: new Date().toISOString(),
                    user_name: "You",
                  },
                  ...prev.comments,
                ],
              }
            : prev
        )
      }

      setComment("")
      toast.success("Comment added")
      // Background sync to keep canonical backend order/fields.
      void loadDetails()
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to add comment"
      toast.error(message)
    } finally {
      setPostingComment(false)
    }
  }

  const backHref = details?.org_id
    ? `/cubesight/remediation?org_id=${encodeURIComponent(details.org_id)}`
    : "/cubesight/remediation"

  const deleteWorkflow = async () => {
    if (!details?.org_id) {
      toast.error("Workflow org_id is required for delete")
      return
    }

    setDeleting(true)
    setDeleteError(null)
    try {
      const response = await apiClient.delete(
        `/workflows/${workflowId}?org_id=${encodeURIComponent(details.org_id)}`,
        undefined,
        true
      )
      if (response.error) throw new Error(response.error)
      toast.success("Workflow deleted")
      setIsDeleteOpen(false)
      router.push(backHref)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to delete workflow"
      setDeleteError(message)
      toast.error(message)
    } finally {
      setDeleting(false)
    }
  }

  if (!Number.isInteger(workflowId)) {
    return <div className="p-8 text-sm text-destructive">Invalid workflow id.</div>
  }

  return (
    <div className="flex min-h-screen">
      <NavSidebar />
      <div className="md:ml-64 flex-1 w-full">
        <TopHeader />
        <main className="p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <Link href={backHref}>
              <Button variant="ghost">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Workflow
              </Button>
            </Link>
          </div>

          {loading && (
            <div className="flex min-h-[320px] items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          )}

          {!loading && details && (
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <Card>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <CardTitle className="text-2xl">{details.title}</CardTitle>
                        {details.description && <p className="mt-2 text-muted-foreground">{details.description}</p>}
                      </div>
                      <Badge variant={details.priority.toLowerCase() === "critical" ? "destructive" : "outline"}>
                        {details.priority}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-medium">Overall Progress</span>
                        <span className="text-sm text-muted-foreground">{details.progress}%</span>
                      </div>
                      <Progress value={details.progress} className="h-2" />
                    </div>

                    <Separator />

                    <div>
                      <h3 className="mb-4 font-semibold">Linked Issues</h3>
                      <div className="space-y-3">
                        {details.linked_issues.map((issue) => (
                          <div key={issue.issue_id} className="rounded-lg border border-border p-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">{issue.issue_title}</span>
                              <Badge variant={issue.severity.toLowerCase() === "critical" ? "destructive" : "outline"}>
                                {issue.severity}
                              </Badge>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {issue.asset_value} ({issue.asset_type}) - {issue.issue_status}
                            </p>
                          </div>
                        ))}
                        {details.linked_issues.length === 0 && (
                          <p className="text-sm text-muted-foreground">No linked issues.</p>
                        )}
                      </div>
                    </div>

                    <Separator />

                    <div>
                      <h3 className="mb-4 font-semibold">Remediation Tasks</h3>
                      <div className="space-y-3">
                        {details.tasks.map((task) => (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() => toggleTask(task)}
                            disabled={!canEditRemediation}
                            className="flex w-full items-center gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <CheckCircle2
                              className={`h-5 w-5 ${
                                task.is_completed ? "text-chart-3" : "text-muted-foreground"
                              } ${togglingTaskId === task.id ? "animate-pulse" : ""}`}
                            />
                            <span className={task.is_completed ? "line-through" : ""}>{task.task_text}</span>
                          </button>
                        ))}
                        {details.tasks.length === 0 && (
                          <p className="text-sm text-muted-foreground">No tasks added yet.</p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <MessageSquare className="h-5 w-5" />
                      Activity & Comments
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {details.comments.map((entry) => (
                      <div key={entry.id} className="flex gap-3">
                        <Avatar>
                          <AvatarFallback>
                            {entry.user_name
                              .split(" ")
                              .map((part) => part[0] ?? "")
                              .join("")
                              .slice(0, 2)
                              .toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{entry.user_name}</span>
                            <span className="text-sm text-muted-foreground">
                              {entry.created_at
                                ? new Date(entry.created_at).toLocaleString()
                                : "Just now"}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">{entry.comment}</p>
                        </div>
                      </div>
                    ))}
                    {details.comments.length === 0 && (
                      <p className="text-sm text-muted-foreground">No comments yet.</p>
                    )}
                    {canEditRemediation && (
                      <>
                        <Separator />
                        <div className="space-y-2">
                          <Textarea
                            placeholder="Add a comment..."
                            rows={3}
                            maxLength={4000}
                            value={comment}
                            onChange={(event) => setComment(event.target.value)}
                          />
                          <Button className="w-full" onClick={addComment} disabled={postingComment}>
                            {postingComment ? (
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                              <Send className="mr-2 h-4 w-4" />
                            )}
                            Post Comment
                          </Button>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">Details</CardTitle>
                      {canEditRemediation && (
                        <Button
                          variant="outline"
                          size="icon"
                          className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setIsDeleteOpen(true)}
                          disabled={deleting || loading}
                          aria-label="Delete workflow"
                        >
                          {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div>
                      <p className="text-sm text-muted-foreground">Workflow ID</p>
                      <p className="text-sm font-medium">#{details.id}</p>
                    </div>
                    <Separator />
                    <div>
                      <p className="text-sm text-muted-foreground">Assigned To</p>
                      <div className="mt-2 flex items-center gap-2">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-xs">
                            {details.assigned_to_name
                              .split(" ")
                              .map((part) => part[0] ?? "")
                              .join("")
                              .slice(0, 2)
                              .toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-medium">{details.assigned_to_name}</p>
                          {details.assigned_to_email && (
                            <p className="text-xs text-muted-foreground">{details.assigned_to_email}</p>
                          )}
                        </div>
                      </div>
                    </div>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Due Date</span>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        <span className="text-sm font-medium">
                          {details.due_date
                            ? new Date(details.due_date).toLocaleDateString()
                            : "No due date"}
                        </span>
                      </div>
                    </div>
                    <Separator />
                    <div className="space-y-2">
                      <span className="text-sm text-muted-foreground">Status</span>
                      <Select
                        value={details.status}
                        onValueChange={(value) => updateStatus(value as WorkflowStatus)}
                        disabled={updatingStatus || !canUpdateRemediationStatus}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUS_OPTIONS.map((option) => (
                            <SelectItem key={option} value={option}>
                              {option.replace("_", " ")}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          <DeleteConfirmationModal
            isOpen={isDeleteOpen}
            onClose={() => {
              if (!deleting) {
                setIsDeleteOpen(false)
                setDeleteError(null)
              }
            }}
            onConfirm={deleteWorkflow}
            title="Delete workflow?"
            description={`This action cannot be undone. Workflow #${details?.id ?? workflowId} will be permanently deleted.`}
            itemName={details?.title ?? `Workflow #${workflowId}`}
            isLoading={deleting}
            error={deleteError}
            confirmLabel="Delete workflow"
            loadingLabel="Deleting workflow..."
          />
        </main>
      </div>
    </div>
  )
}
