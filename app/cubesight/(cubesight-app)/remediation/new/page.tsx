"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, Loader2, Plus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeSightRbac } from "@/hooks/use-cubesight-rbac"
import { CubeSightCreateRemediationGuard } from "@/components/cubesight/cubesight-permission-guard"
import { apiClient } from "@/lib/api-client"
import { extractCveLabelsFromFinding } from "@/lib/cubesight-finding-cve"

type WorkflowStatus = "backlog" | "in_progress" | "review" | "resolved"
type WorkflowPriority = "low" | "medium" | "high" | "critical"

type FindingOption = {
  issue_id: string
  issue_title: string
  severity: string
  asset_type: string
  asset_value: string
  issue_status: string
  issue_type?: string
}

type AssigneeOption = {
  id: number
  name: string
  email?: string
}

function toArray(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw
  if (raw && typeof raw === "object") {
    const record = raw as Record<string, unknown>
    if (Array.isArray(record.data)) return record.data
    if (Array.isArray(record.findings)) return record.findings
    if (Array.isArray(record.users)) return record.users
  }
  return []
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

function NewRemediationForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const originOrgId = searchParams.get("org_id")
  const backHref = originOrgId
    ? `/cubesight/remediation?org_id=${encodeURIComponent(originOrgId)}`
    : "/cubesight/remediation"
  const { selectedOrganizations } = useCubeSightUI()
  const { organizations, selectedOrganization } = useOrganizations()
  const { isInternalActor } = useCubeSightRbac()

  const [orgId, setOrgId] = useState("")
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [status, setStatus] = useState<WorkflowStatus>("backlog")
  const [priority, setPriority] = useState<WorkflowPriority>("medium")
  const [assignedTo, setAssignedTo] = useState("")
  const [dueDate, setDueDate] = useState("")
  const [actionPlan, setActionPlan] = useState("")
  const [additionalNotes, setAdditionalNotes] = useState("")
  const [selectedIssues, setSelectedIssues] = useState<string[]>([])
  const [issueSearch, setIssueSearch] = useState("")
  const [findings, setFindings] = useState<FindingOption[]>([])
  const [assignees, setAssignees] = useState<AssigneeOption[]>([])
  const [loadingDependencies, setLoadingDependencies] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    document.documentElement.classList.add("asset-stable-scroll")
    return () => {
      document.documentElement.classList.remove("asset-stable-scroll")
    }
  }, [])

  const orgOptions = useMemo(() => {
    return organizations
      .map((org) => {
        const id = String(org.id ?? "").trim()
        const numericId = org.numericId != null ? String(org.numericId) : undefined
        return { id, name: org.name, numericId }
      })
      .filter((org) => org.id.length > 0)
  }, [organizations])

  const selectedOrgNumericId = useMemo(() => {
    const selected = orgOptions.find((org) => org.id === orgId)
    return selected?.numericId ?? null
  }, [orgOptions, orgId])

  const loadScanFindings = async (numericOrgId: string): Promise<FindingOption[]> => {
    const params = new URLSearchParams({
      has_findings: "true",
      page: "1",
      limit: "100",
      org_id: numericOrgId,
    })
    if (isInternalActor) params.set("internal", "1")
    const response = await fetch(`/api/scans?${params.toString()}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...(isInternalActor ? { "X-Internal-User": "true" } : {}),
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
            issue_type: taxonomy.issue_type ? String(taxonomy.issue_type) : undefined,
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

  useEffect(() => {
    if (orgId) return
    const orgFromQuery = searchParams.get("org_id")
    if (orgFromQuery) {
      const exactHashMatch = orgOptions.find((org) => org.id === orgFromQuery)
      if (exactHashMatch) {
        setOrgId(exactHashMatch.id)
        return
      }
      const numericMatch = orgOptions.find((org) => org.numericId === orgFromQuery)
      if (numericMatch) {
        setOrgId(numericMatch.id)
        return
      }
    }
    if (selectedOrganizations.length > 0) {
      const selectedNumeric = String(selectedOrganizations[0])
      const matched = orgOptions.find((org) => org.numericId === selectedNumeric)
      if (matched) {
        setOrgId(matched.id)
        return
      }
      return
    }
    if (selectedOrganization?.id) {
      setOrgId(String(selectedOrganization.id))
      return
    }
    if (orgOptions.length > 0) {
      setOrgId(orgOptions[0].id)
    }
  }, [selectedOrganizations, selectedOrganization, orgOptions, orgId, searchParams])

  useEffect(() => {
    const loadDependencies = async () => {
      if (!orgId || !selectedOrgNumericId) return
      setLoadingDependencies(true)
      try {
        const [findingsRes, usersRes] = await Promise.all([
          loadScanFindings(selectedOrgNumericId),
          apiClient.get(`/org-users?org_id=${encodeURIComponent(orgId)}`, undefined, true),
        ])

        if (usersRes.error) throw new Error(usersRes.error)

        const normalizedFindings = findingsRes

        const normalizedAssignees = toArray(usersRes.data)
          .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
          .map((item) => {
            const id = Number(item.id ?? item.user_id)
            return {
              id,
              name: String(item.name ?? item.username ?? item.email ?? `User ${id}`),
              email: item.email ? String(item.email) : undefined,
            }
          })
          .filter((item) => Number.isInteger(item.id))

        setFindings(normalizedFindings)
        setAssignees(normalizedAssignees)
        setSelectedIssues((prev) => prev.filter((issueId) => normalizedFindings.some((f) => f.issue_id === issueId)))
        setAssignedTo((prev) => (normalizedAssignees.some((user) => String(user.id) === prev) ? prev : ""))
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to load workflow dependencies"
        toast.error(message)
        setFindings([])
        setAssignees([])
      } finally {
        setLoadingDependencies(false)
      }
    }

    loadDependencies()
  }, [orgId, selectedOrgNumericId, isInternalActor])

  const toggleIssue = (issueId: string) => {
    setSelectedIssues((prev) => (prev.includes(issueId) ? prev.filter((id) => id !== issueId) : [...prev, issueId]))
  }

  const filteredFindings = useMemo(() => {
    const q = issueSearch.trim().toLowerCase()
    if (!q) return findings
    return findings.filter((finding) => {
      const haystack = [
        finding.issue_title,
        finding.asset_value,
        finding.asset_type,
        finding.severity,
        finding.issue_status,
        finding.issue_type ?? "",
      ]
        .join(" ")
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [findings, issueSearch])

  const handleSubmit = async () => {
    if (!orgId) {
      toast.error("Organization is required")
      return
    }
    if (!title.trim()) {
      toast.error("Workflow title is required")
      return
    }
    if (!assignedTo) {
      toast.error("Assignee is required")
      return
    }
    if (selectedIssues.length === 0) {
      toast.error("Please link at least one active finding")
      return
    }

    const taskLines = actionPlan
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)

    const payload: Record<string, unknown> = {
      org_id: orgId,
      title: title.trim(),
      assigned_to: Number(assignedTo),
      linked_issues: selectedIssues.map((issue_id) => ({ issue_id })),
      status,
      priority,
    }

    if (description.trim()) payload.description = description.trim()
    if (dueDate) payload.due_date = new Date(dueDate).toISOString()
    if (actionPlan.trim()) payload.action_plan = actionPlan.trim()
    if (additionalNotes.trim()) payload.additional_notes = additionalNotes.trim()
    if (taskLines.length > 0) payload.tasks = taskLines.map((task_text) => ({ task_text }))

    setSubmitting(true)
    try {
      const response = await apiClient.post("/workflows", payload, undefined, true)
      if (response.error) throw new Error(response.error)

      const raw = response.data as Record<string, unknown> | undefined
      const createdId = Number(raw?.id ?? (raw?.data as Record<string, unknown> | undefined)?.id)
      toast.success("Workflow created")
      if (Number.isInteger(createdId)) {
        router.push(`/cubesight/remediation/${createdId}`)
        return
      }
      router.push("/cubesight/remediation")
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create workflow"
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b border-border bg-card/50">
        <div className="flex items-center justify-between px-8 py-4">
          <div className="flex items-center gap-4">
            <Link href={backHref}>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-semibold text-foreground">Create Remediation Workflow</h1>
              <p className="text-sm text-muted-foreground">Track remediation progress for security issues</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-4xl p-8">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Workflow Details</CardTitle>
              <CardDescription>Basic information about this remediation workflow</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="org">Organization *</Label>
                <Select value={orgId} onValueChange={setOrgId}>
                  <SelectTrigger id="org">
                    <SelectValue placeholder="Select organization" />
                  </SelectTrigger>
                  <SelectContent>
                    {orgOptions.map((org) => (
                      <SelectItem key={org.id} value={org.id}>
                        {org.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="title">Workflow Title *</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={255}
                  placeholder="e.g., Fix SQL Injection Vulnerabilities"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Describe the remediation work to be done..."
                  rows={3}
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="status">Initial Status *</Label>
                  <Select value={status} onValueChange={(value) => setStatus(value as WorkflowStatus)}>
                    <SelectTrigger id="status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="backlog">Backlog</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="review">Review</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="priority">Priority *</Label>
                  <Select value={priority} onValueChange={(value) => setPriority(value as WorkflowPriority)}>
                    <SelectTrigger id="priority">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Linked Issues</CardTitle>
              <CardDescription>Select active findings for this organization</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Select Issues *</Label>
                <Input
                  value={issueSearch}
                  onChange={(event) => setIssueSearch(event.target.value)}
                  placeholder="Search issues by title, asset, severity..."
                />
                <p className="text-xs text-muted-foreground">
                  Showing {filteredFindings.length} of {findings.length} issues · Selected {selectedIssues.length}
                </p>
                <div className="space-y-2 max-h-72 overflow-y-auto rounded-lg border border-border p-3">
                  {loadingDependencies && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading active findings...
                    </div>
                  )}
                  {!loadingDependencies &&
                    filteredFindings.map((finding) => (
                      <label key={finding.issue_id} className="flex cursor-pointer items-start gap-3 rounded p-2 hover:bg-accent">
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4"
                          checked={selectedIssues.includes(finding.issue_id)}
                          onChange={() => toggleIssue(finding.issue_id)}
                        />
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium">{finding.issue_title}</span>
                            <span className="rounded bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">
                              {finding.severity}
                            </span>
                            {finding.issue_type && (
                              <span className="rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                                {finding.issue_type}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {finding.asset_value} ({finding.asset_type}) - {finding.issue_status}
                          </p>
                        </div>
                      </label>
                    ))}
                  {!loadingDependencies && findings.length === 0 && (
                    <p className="text-sm text-muted-foreground">No active findings available for the selected organization.</p>
                  )}
                  {!loadingDependencies && findings.length > 0 && filteredFindings.length === 0 && (
                    <p className="text-sm text-muted-foreground">No issues match your search.</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assignment & Timeline</CardTitle>
              <CardDescription>Who will work on this and when</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="assignee">Assign To *</Label>
                  <Select value={assignedTo} onValueChange={setAssignedTo}>
                    <SelectTrigger id="assignee">
                      <SelectValue placeholder="Select user..." />
                    </SelectTrigger>
                    <SelectContent>
                      {assignees.map((user) => (
                        <SelectItem key={user.id} value={String(user.id)}>
                          {user.name} {user.email ? `(${user.email})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="due-date">Due Date</Label>
                  <Input id="due-date" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Remediation Plan</CardTitle>
              <CardDescription>Action plan and optional checklist tasks (one task per line)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="plan">Action Plan</Label>
                <Textarea
                  id="plan"
                  value={actionPlan}
                  onChange={(event) => setActionPlan(event.target.value)}
                  placeholder={"1. Review affected code\n2. Implement fixes\n3. Test changes\n4. Deploy to production"}
                  rows={6}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Additional Notes</Label>
                <Textarea
                  id="notes"
                  value={additionalNotes}
                  onChange={(event) => setAdditionalNotes(event.target.value)}
                  placeholder="Any additional context or considerations..."
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Link href={backHref}>
              <Button variant="outline">Cancel</Button>
            </Link>
            <Button className="bg-primary hover:bg-primary/90" onClick={handleSubmit} disabled={submitting}>
              {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
              Create Workflow
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function NewRemediationPage() {
  return (
    <CubeSightCreateRemediationGuard>
      <NewRemediationForm />
    </CubeSightCreateRemediationGuard>
  )
}
