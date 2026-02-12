"use client"

import { useEffect, useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { apiClient } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { Download, Eye, FileText, Link2, Mail, MessageSquareText, Upload, X } from "lucide-react"

const requestTypes = ["Email", "File", "URL", "Image", "Custom"]
const statusOptions = ["Requested", "In Progress", "Completed"]
const priorityOptions = ["Low", "Medium", "High"]

const classifyAttachment = (file: File) => {
  if (file.type.startsWith("image/")) return "Image"
  if (file.type.includes("pdf") || /\.(pdf|docx?|pptx?)$/i.test(file.name)) return "Document"
  return "File"
}

const initialRequests = [
  {
    id: "ANL-1204",
    type: "URL",
    organization: "CyberCube",
    orgId: "org-cybercube",
    priority: "High",
    status: "Requested",
    requestedBy: "analyst@cybercube.com",
    dateCreated: "2025-09-24",
    requestedAt: "2025-09-24",
    inProgressAt: "--",
    completedAt: "--",
    content: {
      url: "https://brand-support-login.io",
      context: "Suspicious landing page collecting credentials.",
      attachments: [] as Array<{ name: string; kind: string }>,
    },
    findings: {
      summary: "",
      observations: "",
      indicators: "",
      verdict: "",
      attachments: [] as Array<{ name: string; kind: string }>,
    },
  },
  {
    id: "ANL-1207",
    type: "Email",
    organization: "Nimbus Retail",
    orgId: "org-nimbus",
    priority: "Medium",
    status: "In Progress",
    requestedBy: "risk@nimbus.com",
    dateCreated: "2025-09-23",
    requestedAt: "2025-09-23",
    inProgressAt: "2025-09-24",
    completedAt: "--",
    content: {
      email: "Suspicious invoice with spoofed reply-to address.",
      attachments: [] as Array<{ name: string; kind: string }>,
    },
    findings: {
      summary: "Investigating SPF misalignment and domain spoofing.",
      observations: "",
      indicators: "",
      verdict: "",
      attachments: [] as Array<{ name: string; kind: string }>,
    },
  },
  {
    id: "ANL-1211",
    type: "Custom",
    organization: "CyberCube",
    orgId: "org-cybercube",
    priority: "Low",
    status: "Completed",
    requestedBy: "comms@cybercube.com",
    dateCreated: "2025-09-21",
    requestedAt: "2025-09-21",
    inProgressAt: "2025-09-22",
    completedAt: "2025-09-23",
    content: {
      description: "Investigate reputational risk from recent forum post.",
      attachments: [] as Array<{ name: string; kind: string }>,
    },
    findings: {
      summary: "Low impact chatter, no coordinated threat detected.",
      observations: "Mentions peaked for 8 hours, then faded.",
      indicators: "No new malicious domains.",
      verdict: "No further action required.",
      attachments: [] as Array<{ name: string; kind: string }>,
    },
  },
]

export default function OnDemandAnalysisPage() {
  const { toast } = useToast()
  const { selectedOrganizations } = useThreatHubUI()
  const [requests, setRequests] = useState(initialRequests)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [requestType, setRequestType] = useState("Email")
  const [statusFilter, setStatusFilter] = useState("All Status")
  const [typeFilter, setTypeFilter] = useState("All Types")
  const [priorityFilter, setPriorityFilter] = useState("All Priority")
  const [orgFilter, setOrgFilter] = useState("All Orgs")
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  const [profileUserType, setProfileUserType] = useState<string | null>(null)
  const [subscriptionId, setSubscriptionId] = useState<number | null>(null)
  const [customAnalysisBalance, setCustomAnalysisBalance] = useState<number | null>(null)
  useEffect(() => {
    let cancelled = false
    apiClient.get<{ userType?: string; subscriptionId?: number }>("/auth/profile").then((res) => {
      if (cancelled || res.error) return
      const data = res.data as { userType?: string; subscriptionId?: number }
      setProfileUserType(data?.userType ?? null)
      setSubscriptionId(data?.subscriptionId ?? null)
    })
    return () => { cancelled = true }
  }, [])
  useEffect(() => {
    if (profileUserType?.toLowerCase() !== "client" || subscriptionId == null) {
      setCustomAnalysisBalance(null)
      return
    }
    let cancelled = false
    apiClient.get<Array<{ creditType?: string; balance?: number; remaining?: number }>>(`/subscriptions/${subscriptionId}/credits/balances`).then((res) => {
      if (cancelled || res.error || !Array.isArray(res.data)) return
      const custom = res.data.find(
        (b) => (b.creditType ?? "").toLowerCase() === "custom_analysis"
      )
      const rem = custom?.remaining ?? custom?.balance
      setCustomAnalysisBalance(typeof rem === "number" ? rem : 0)
    })
    return () => { cancelled = true }
  }, [profileUserType, subscriptionId])

  const isInternalUser = profileUserType != null && String(profileUserType).toLowerCase() === "internal"
  const canRequestAnalysis = isInternalUser || (customAnalysisBalance != null && customAnalysisBalance > 0)
  const canEditAnalysis = isInternalUser

  const [formState, setFormState] = useState({
    email: "",
    url: "",
    urlContext: "",
    description: "",
    notes: "",
    priority: "Medium",
    requestedBy: "analyst@cybercube.com",
    organization: "",
    shareWith: "",
    attachments: [] as Array<{ name: string; kind: string }>,
  })

  const dateRange = useMemo(() => {
    const dates = requests.map((request) => new Date(request.dateCreated))
    const latest = new Date(Math.max(...dates.map((date) => date.getTime())))
    const start = new Date(latest)
    start.setDate(latest.getDate() - 30)
    const format = (date: Date) => date.toISOString().slice(0, 10)
    return { from: format(start), to: format(latest) }
  }, [requests])

  const filteredRequests = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase()
    return requests.filter((request) => {
      const matchesSelectedOrgs =
        selectedOrganizations.length === 0 || selectedOrganizations.includes(request.orgId)
      const matchesOrgFilter = orgFilter === "All Orgs" || request.organization === orgFilter
      const matchesOrg = matchesSelectedOrgs && matchesOrgFilter
      const matchesStatus = statusFilter === "All Status" || request.status === statusFilter
      const matchesType = typeFilter === "All Types" || request.type === typeFilter
      const matchesPriority = priorityFilter === "All Priority" || request.priority === priorityFilter
      const matchesSearch =
        !normalized ||
        request.id.toLowerCase().includes(normalized) ||
        JSON.stringify(request.content).toLowerCase().includes(normalized)
      const requestDate = new Date(request.dateCreated)
      const matchesDate =
        requestDate >= new Date(dateRange.from) && requestDate <= new Date(dateRange.to)
      return matchesOrg && matchesStatus && matchesType && matchesPriority && matchesSearch && matchesDate
    })
  }, [dateRange.from, dateRange.to, priorityFilter, requests, searchQuery, selectedOrganizations, statusFilter, typeFilter, orgFilter])

  const selectedRequest =
    filteredRequests.find((request) => request.id === selectedRequestId) ?? filteredRequests[0]

  const openDetails = (requestId: string) => {
    setSelectedRequestId(requestId)
    setIsDrawerOpen(true)
  }

  const handleSubmit = () => {
    const organization = formState.organization || "CyberCube"
    const orgId = organization === "Nimbus Retail" ? "org-nimbus" : "org-cybercube"
    const newRequest = {
      id: `ANL-${1200 + requests.length + 1}`,
      type: requestType,
      organization,
      orgId,
      priority: formState.priority,
      status: "Requested",
      requestedBy: formState.requestedBy || "analyst@cybercube.com",
      dateCreated: new Date().toISOString().slice(0, 10),
      requestedAt: new Date().toISOString().slice(0, 10),
      inProgressAt: "--",
      completedAt: "--",
      content: {
        email: formState.email,
        url: formState.url,
        context: formState.urlContext,
        description: formState.description,
        attachments: formState.attachments,
      },
      findings: {
        summary: "",
        observations: "",
        indicators: "",
        verdict: "",
        attachments: [],
      },
    }
    setRequests((prev) => [newRequest, ...prev])
    setIsModalOpen(false)
    setFormState({
      email: "",
      url: "",
      urlContext: "",
      description: "",
      notes: "",
      priority: "Medium",
      requestedBy: "analyst@cybercube.com",
      organization: "",
      shareWith: "",
      attachments: [],
    })
    toast({ title: "Request submitted", description: "Analysis request created successfully." })
  }

  const handleStatusUpdate = (requestId: string, status: string) => {
    const request = requests.find((item) => item.id === requestId)
    if (!request) return
    if (status === "Completed") {
      const { summary, observations, indicators, verdict } = request.findings
      if (!summary || !observations || !indicators || !verdict) {
        toast({ title: "Findings required", description: "Fill all findings before completing." })
        return
      }
    }
    setRequests((prev) =>
      prev.map((item) =>
        item.id === requestId
          ? {
              ...item,
              status,
              inProgressAt: status === "In Progress" ? new Date().toISOString().slice(0, 10) : item.inProgressAt,
              completedAt: status === "Completed" ? new Date().toISOString().slice(0, 10) : item.completedAt,
            }
          : item,
      ),
    )
    toast({ title: "Status updated", description: `Status set to ${status}.` })
  }

  const updateFindings = (field: "summary" | "observations" | "indicators" | "verdict", value: string) => {
    if (!selectedRequest) return
    setRequests((prev) =>
      prev.map((item) =>
        item.id === selectedRequest.id ? { ...item, findings: { ...item.findings, [field]: value } } : item,
      ),
    )
  }

  const addFindingsAttachments = (requestId: string, files: FileList | null) => {
    if (!files) return
    const attachments = Array.from(files).map((file) => ({
      name: file.name,
      kind: classifyAttachment(file),
    }))
    setRequests((prev) =>
      prev.map((item) =>
        item.id === requestId
          ? {
              ...item,
              findings: {
                ...item.findings,
                attachments: [...(item.findings.attachments ?? []), ...attachments],
              },
            }
          : item,
      ),
    )
  }

  const downloadAttachment = (attachment: { name: string; kind: string }) => {
    const blob = new Blob([`Mock attachment: ${attachment.name}`], { type: "text/plain" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = attachment.name
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-balance">On-Demand Analysis</h1>
          <p className="text-sm text-muted-foreground">
            Submit custom analysis requests and track analyst findings.
          </p>
        </div>
        <Button
          onClick={() => {
            if (!canRequestAnalysis) {
              toast({ title: "No credits", description: "You need analysis credits to request a new analysis.", variant: "destructive" })
              return
            }
            setIsModalOpen(true)
          }}
          disabled={!canRequestAnalysis}
        >
          Request Analysis
        </Button>
      </div>

      <Card className="border-border/70 bg-card/70">
        <CardHeader className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Analysis Requests</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                placeholder="Search by ID or keyword"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="h-9 w-48"
              />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 w-36">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  {["All Status", ...statusOptions].map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="h-9 w-32">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  {["All Types", ...requestTypes].map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                <SelectTrigger className="h-9 w-32">
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  {["All Priority", ...priorityOptions].map((priority) => (
                    <SelectItem key={priority} value={priority}>
                      {priority}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={orgFilter} onValueChange={setOrgFilter}>
                <SelectTrigger className="h-9 w-32">
                  <SelectValue placeholder="Organization" />
                </SelectTrigger>
                <SelectContent>
                  {["All Orgs", "CyberCube", "Nimbus Retail"].map((org) => (
                    <SelectItem key={org} value={org}>
                      {org}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request ID</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Organization</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Requested</TableHead>
                  <TableHead>In Progress</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Requested By</TableHead>
                  <TableHead>Date Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRequests.map((request) => (
                  <TableRow key={request.id} className="hover:bg-muted/30">
                    <TableCell className="font-medium">{request.id}</TableCell>
                    <TableCell>{request.type}</TableCell>
                    <TableCell>{request.organization}</TableCell>
                    <TableCell>{request.priority}</TableCell>
                    <TableCell>
                      <Badge variant={request.status === "Completed" ? "default" : "outline"}>{request.status}</Badge>
                    </TableCell>
                    <TableCell>{request.requestedAt}</TableCell>
                    <TableCell>{request.inProgressAt}</TableCell>
                    <TableCell>{request.completedAt}</TableCell>
                    <TableCell>{request.requestedBy}</TableCell>
                    <TableCell>{request.dateCreated}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        className="bg-transparent"
                        onClick={() => openDetails(request.id)}
                      >
                        <Eye className="mr-2 h-4 w-4" />
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Request Analysis</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Request Type</p>
                <Select value={requestType} onValueChange={setRequestType}>
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {requestTypes.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organization</p>
                <Select
                  value={formState.organization}
                  onValueChange={(value) => setFormState((prev) => ({ ...prev, organization: value }))}
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue placeholder="Select organization" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CyberCube">CyberCube</SelectItem>
                    <SelectItem value="Nimbus Retail">Nimbus Retail</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Priority</p>
                <Select
                  value={formState.priority}
                  onValueChange={(value) => setFormState((prev) => ({ ...prev, priority: value }))}
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {priorityOptions.map((priority) => (
                      <SelectItem key={priority} value={priority}>
                        {priority}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Requested By</p>
                <Input
                  value={formState.requestedBy}
                  onChange={(event) => setFormState((prev) => ({ ...prev, requestedBy: event.target.value }))}
                  className="h-9"
                />
              </div>
            </div>

            {requestType === "Email" && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Email Content</p>
                <Textarea
                  value={formState.email}
                  onChange={(event) => setFormState((prev) => ({ ...prev, email: event.target.value }))}
                  placeholder="Paste email content or headers..."
                  rows={4}
                />
              </div>
            )}
            {requestType === "URL" && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">URL</p>
                <Input
                  value={formState.url}
                  onChange={(event) => setFormState((prev) => ({ ...prev, url: event.target.value }))}
                  placeholder="https://"
                  className="h-9"
                />
                <Textarea
                  value={formState.urlContext}
                  onChange={(event) => setFormState((prev) => ({ ...prev, urlContext: event.target.value }))}
                  placeholder="Optional context for this URL..."
                  rows={3}
                />
              </div>
            )}
            {requestType === "Custom" && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Custom Request</p>
                <Textarea
                  value={formState.description}
                  onChange={(event) => setFormState((prev) => ({ ...prev, description: event.target.value }))}
                  placeholder="Describe the investigation request..."
                  rows={4}
                />
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Attachments</p>
              <Input
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.gif,.txt"
                onChange={(event) =>
                  setFormState((prev) => ({
                    ...prev,
                    attachments: Array.from(event.target.files || []).map((file) => ({
                      name: file.name,
                      kind: classifyAttachment(file),
                    })),
                  }))
                }
              />
              {formState.attachments.length > 0 && (
                <div className="space-y-1 text-xs text-muted-foreground">
                  {formState.attachments.map((attachment) => (
                    <div key={attachment.name} className="flex items-center justify-between rounded-md border border-border/70 bg-muted/20 px-2 py-1">
                      <span className="font-medium text-foreground">{attachment.name}</span>
                      <Badge variant="outline">{attachment.kind}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notes / Context</p>
              <Textarea
                value={formState.notes}
                onChange={(event) => setFormState((prev) => ({ ...prev, notes: event.target.value }))}
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Share With</p>
              <Input
                value={formState.shareWith}
                onChange={(event) => setFormState((prev) => ({ ...prev, shareWith: event.target.value }))}
                placeholder="analyst@company.com, security@company.com"
                className="h-9"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSubmit}>Submit Request</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <div
        className={cn(
          "fixed right-0 top-0 z-40 h-full w-full max-w-2xl border-l border-border bg-background/95 shadow-2xl backdrop-blur transition-transform duration-300",
          isDrawerOpen ? "translate-x-0" : "translate-x-full",
          isDrawerOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
        role="dialog"
        aria-modal="false"
      >
        {selectedRequest && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-border p-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Analysis Request</p>
                <p className="mt-2 text-lg font-semibold text-foreground">{selectedRequest.id}</p>
                <p className="text-xs text-muted-foreground">{selectedRequest.dateCreated}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsDrawerOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <div className="space-y-3">
                <p className="text-sm font-semibold text-foreground">Request Details</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { label: "Type", value: selectedRequest.type, icon: FileText },
                    { label: "Organization", value: selectedRequest.organization, icon: MessageSquareText },
                    { label: "Priority", value: selectedRequest.priority, icon: MessageSquareText },
                    { label: "Submitted By", value: selectedRequest.requestedBy, icon: Mail },
                  ].map((item) => {
                    const Icon = item.icon
                    return (
                      <div key={item.label} className="rounded-lg border border-border/70 bg-muted/10 p-3">
                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{item.label}</p>
                        <div className="mt-2 flex items-center gap-2 text-sm font-semibold text-foreground">
                          <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                          {item.value}
                        </div>
                      </div>
                    )
                  })}
                </div>
                <div className="rounded-lg border border-border/70 bg-muted/10 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Submitted Content</p>
                  <div className="mt-2 space-y-2 text-sm text-foreground">
                    {selectedRequest.content.email && (
                      <div className="flex items-start gap-2">
                        <Mail className="mt-1 h-4 w-4 text-muted-foreground" />
                        <span>{selectedRequest.content.email}</span>
                      </div>
                    )}
                    {selectedRequest.content.url && (
                      <div className="flex items-start gap-2">
                        <Link2 className="mt-1 h-4 w-4 text-muted-foreground" />
                        <span>{selectedRequest.content.url}</span>
                      </div>
                    )}
                    {selectedRequest.content.context && (
                      <div className="text-xs text-muted-foreground">{selectedRequest.content.context}</div>
                    )}
                    {selectedRequest.content.description && (
                      <div className="text-xs text-muted-foreground">{selectedRequest.content.description}</div>
                    )}
                    {selectedRequest.content.attachments?.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          <Upload className="h-3.5 w-3.5" />
                          Attachments
                        </div>
                        <div className="space-y-1">
                          {selectedRequest.content.attachments.map((attachment) => (
                            <div
                              key={attachment.name}
                              className="flex items-center justify-between rounded-md border border-border/70 bg-muted/20 px-2 py-1 text-xs"
                            >
                              <span className="font-medium text-foreground">{attachment.name}</span>
                              <Badge variant="outline">{attachment.kind}</Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-semibold text-foreground">Analyst Findings</p>
                {[
                  { label: "Findings", field: "summary", icon: FileText },
                  { label: "Observations", field: "observations", icon: MessageSquareText },
                  { label: "Indicators", field: "indicators", icon: MessageSquareText },
                  { label: "Verdict", field: "verdict", icon: MessageSquareText },
                ].map((item) => (
                  <div key={item.field} className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <item.icon className="h-3.5 w-3.5" />
                      {item.label}
                    </div>
                    <Textarea
                      value={selectedRequest.findings[item.field as keyof typeof selectedRequest.findings]}
                      onChange={(event) =>
                        updateFindings(item.field as keyof typeof selectedRequest.findings, event.target.value)
                      }
                      rows={3}
                      disabled={!canEditAnalysis || selectedRequest.status === "Completed"}
                    />
                  </div>
                ))}
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Evidence Attachments
                  </p>
                  <Input
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.gif,.txt"
                    onChange={(event) => addFindingsAttachments(selectedRequest.id, event.target.files)}
                    disabled={!canEditAnalysis || selectedRequest.status === "Completed"}
                  />
                  {selectedRequest.findings.attachments?.length > 0 ? (
                    <div className="space-y-2">
                      {selectedRequest.findings.attachments.map((attachment) => (
                        <div
                          key={attachment.name}
                          className="flex items-center justify-between rounded-md border border-border/70 bg-muted/20 px-2 py-1 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-foreground">{attachment.name}</span>
                            <Badge variant="outline">{attachment.kind}</Badge>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 bg-transparent px-2"
                            onClick={() => downloadAttachment(attachment)}
                          >
                            <Download className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No evidence files attached yet.</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-semibold text-foreground">Status Control</p>
                {canEditAnalysis ? (
                  <>
                    <Select
                      value={selectedRequest.status}
                      onValueChange={(value) => handleStatusUpdate(selectedRequest.id, value)}
                      disabled={selectedRequest.status === "Completed"}
                    >
                      <SelectTrigger className="h-9 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {statusOptions.map((status) => (
                          <SelectItem key={status} value={status}>
                            {status}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {selectedRequest.status === "Completed" && (
                      <p className="text-xs text-muted-foreground">Completed requests are read-only.</p>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">{selectedRequest.status}</p>
                )}
              </div>

              <div className="space-y-3">
                <p className="text-sm font-semibold text-foreground">Sharing</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-transparent"
                    onClick={() => toast({ title: "Share link generated", description: "Read-only link copied." })}
                  >
                    Generate Share Link
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-transparent"
                    onClick={() => toast({ title: "Results sent", description: "Shared with recipients." })}
                  >
                    Send Results
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Shareable views are read-only and exclude internal comments.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
