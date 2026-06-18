"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { apiClient } from "@/lib/api-client"
import { isInternalStaffUserType } from "@/lib/internal-credit-billing"
import { useCubeXRbac } from "@/hooks/use-cubex-rbac"
import { useOrgScopedCredits } from "@/hooks/use-org-scoped-credits"
import { creditDisplayRemaining } from "@/lib/me-subscription-credits"
import { notifyCreditError } from "@/lib/credit-error-toast"
import { getResolvedNumericOrgId, matchesSelectedOrganization } from "@/lib/cubex-org-ids"
import { cn } from "@/lib/utils"
import { ChevronDown, ChevronRight, Download, Eye, FileText, Image as ImageIcon, Link2, Mail, MessageSquareText, Upload, X } from "lucide-react"

const requestTypes = ["Email", "File", "URL", "Image", "Custom"] as const
const statusOptions = ["Requested", "In Process", "Completed"] as const
const priorityOptions = ["Low", "Medium", "High"] as const
const verdictOptions = ["Malicious", "Suspicious", "Benign", "No further action required"] as const
const severityOptions = ["Low", "Medium", "High", "Critical"] as const

const classifyAttachment = (file: File) => {
  if (file.type.startsWith("image/")) return "Image"
  if (file.type.includes("pdf") || /\.(pdf|docx?|pptx?)$/i.test(file.name)) return "Document"
  return "File"
}

/** Structured IOCs for findings (client-visible tags) */
type IndicatorsStructured = {
  domains: string[]
  urls: string[]
  ips: string[]
  hashes: string[]
  emails: string[]
}

type FindingsShape = {
  summary?: string
  observations?: string
  indicators?: string
  attachments?: Array<{ name: string; kind: string }>
  executiveSummary?: string
  technicalObservations?: string
  indicatorsStructured?: IndicatorsStructured
  verdict?: string
  severity?: string
}

type AnalysisRequest = {
  id: string
  type: string
  organization: string
  orgId: string
  priority: string
  status: "Requested" | "In Process" | "Completed"
  requestedBy: string
  dateCreated: string
  requestedAt: string
  inProgressAt: string
  completedAt: string
  content: {
    email?: string
    url?: string
    context?: string
    description?: string
    attachments: Array<{ name: string; kind: string }>
  }
  findings: FindingsShape
  notes?: string
}

const emptyIndicators = (): IndicatorsStructured => ({
  domains: [],
  urls: [],
  ips: [],
  hashes: [],
  emails: [],
})

/** Normalize org id for comparison (dashes removed, lowercased). */
function normalizeOrgId(id: string): string {
  return String(id ?? "").replace(/-/g, "").toLowerCase()
}

/** Short id for table display (first 8 chars, no dashes). Full id remains in tooltip/copy. */
function shortRequestId(id: string): string {
  const compact = String(id ?? "").replace(/-/g, "")
  return compact.length >= 8 ? compact.slice(0, 8) : compact || id
}

const initialRequests: AnalysisRequest[] = [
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
      attachments: [],
    },
    findings: {
      summary: "",
      observations: "",
      indicators: "",
      verdict: "",
      attachments: [],
    },
  },
  {
    id: "ANL-1207",
    type: "Email",
    organization: "Nimbus Retail",
    orgId: "org-nimbus",
    priority: "Medium",
    status: "In Process",
    requestedBy: "risk@nimbus.com",
    dateCreated: "2025-09-23",
    requestedAt: "2025-09-23",
    inProgressAt: "2025-09-24",
    completedAt: "--",
    content: {
      email: "Suspicious invoice with spoofed reply-to address.",
      attachments: [],
    },
    findings: {
      summary: "Investigating SPF misalignment and domain spoofing.",
      observations: "",
      indicators: "",
      verdict: "",
      attachments: [],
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
      attachments: [],
    },
    findings: {
      summary: "Low impact chatter, no coordinated threat detected.",
      observations: "Mentions peaked for 8 hours, then faded.",
      indicators: "No new malicious domains.",
      verdict: "No further action required.",
      attachments: [],
    },
  },
]

export default function OnDemandAnalysisPage() {
  const { toast } = useToast()
  const searchParams = useSearchParams()
  const { organizations } = useOrganizations()
  const { selectedOrganizations } = useThreatHubUI()
  const [requests, setRequests] = useState<AnalysisRequest[]>([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [requestType, setRequestType] = useState("Email")
  const [statusFilter, setStatusFilter] = useState("All Status")
  const [typeFilter, setTypeFilter] = useState("All Types")
  const [priorityFilter, setPriorityFilter] = useState("All Priority")
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [observationsCollapsed, setObservationsCollapsed] = useState(false)
  const lastHandledDeepLink = useRef<string | null>(null)

  const [profileUserType, setProfileUserType] = useState<string | null>(null)
  const [profileSubscriptionId, setProfileSubscriptionId] = useState<number | null>(null)
  const [currentUserEmail, setCurrentUserEmail] = useState<string>("")
  const [isProfileResolved, setIsProfileResolved] = useState(false)
  useEffect(() => {
    let cancelled = false
    apiClient.get<{ userType?: string; subscriptionId?: number; email?: string }>("/auth/profile").then((res) => {
      if (cancelled || res.error) return
      const data = res.data as { userType?: string; subscriptionId?: number; email?: string }
      setProfileUserType(data?.userType ?? null)
      const subId = data?.subscriptionId
      setProfileSubscriptionId(
        subId != null && Number.isInteger(subId) && subId >= 1 ? subId : null,
      )
      setCurrentUserEmail((data?.email ?? "").trim() || "")
    }).finally(() => {
      if (!cancelled) setIsProfileResolved(true)
    })
    return () => { cancelled = true }
  }, [])

  const isInternalUser = isInternalStaffUserType(profileUserType)

  const availableOrganizations = useMemo(() => {
    if (selectedOrganizations.length > 0) {
      return organizations.filter((org) => matchesSelectedOrganization(org, selectedOrganizations))
    }
    return organizations
  }, [organizations, selectedOrganizations])

  const clientCreditOrgNumericId = useMemo(() => {
    if (isInternalUser) return null
    const org = availableOrganizations[0]
    return org ? getResolvedNumericOrgId(org) : null
  }, [availableOrganizations, isInternalUser])

  const customAnalysisCredits = useOrgScopedCredits({
    isInternalUser,
    enabled: isProfileResolved,
    selectedOrganizations,
    organizations,
    creditType: "custom_analysis",
    platform: "DRP",
    clientSubscriptionId: profileSubscriptionId,
    clientOrganizationNumericId: clientCreditOrgNumericId,
  })

  const customAnalysisCredit = customAnalysisCredits.creditSummary
  const customAnalysisCreditLoading = customAnalysisCredits.creditLoading
  const { canEditOnDemandAnalysis, canRequestOnDemandAnalysis } = useCubeXRbac()
  const canEditAnalysis = canEditOnDemandAnalysis

  const selectedOrgIds = useMemo(() => {
    if (selectedOrganizations.length === 0) return []
    return availableOrganizations.map((org) => org.id)
  }, [availableOrganizations, selectedOrganizations])

  const orgIdsToFetch = useMemo(() => {
    if (selectedOrgIds.length > 0) return selectedOrgIds
    if (isInternalUser) return []
    return availableOrganizations.map((org) => org.id)
  }, [availableOrganizations, isInternalUser, selectedOrgIds])

  const fetchAllOrgs = isInternalUser

  function withOrgName(r: AnalysisRequest, orgList: { id: string; name: string }[]): AnalysisRequest {
    const name =
      orgList.find((o) => normalizeOrgId(o.id) === normalizeOrgId(r.orgId))?.name ?? r.orgId ?? ""
    return { ...r, organization: name }
  }

  useEffect(() => {
    if (!isProfileResolved) return
    if (fetchAllOrgs) {
      let cancelled = false
      apiClient.get<{ requests?: AnalysisRequest[] }>("/cubex/on-demand").then((res) => {
        if (cancelled) return
        if (res.error || !res.data) {
          setRequests([])
          return
        }
        const list = (res.data as { requests?: unknown[] }).requests
        const raw = Array.isArray(list) ? (list as AnalysisRequest[]) : []
        setRequests(raw.map((r) => withOrgName(r, organizations)))
      }).catch(() => setRequests([]))
      return () => { cancelled = true }
    }
    if (orgIdsToFetch.length === 0) {
      setRequests([])
      return
    }
    let cancelled = false
    Promise.all(
      orgIdsToFetch.map((orgId) =>
        apiClient.get<{ requests?: AnalysisRequest[] }>(
          `/cubex/on-demand?${new URLSearchParams({ organizationId: orgId })}`
        )
      )
    ).then((responses) => {
      if (cancelled) return
      const merged = responses.reduce<AnalysisRequest[]>((acc, res) => {
        if (res.error || !res.data) return acc
        const list = (res.data as { requests?: unknown[] }).requests
        if (Array.isArray(list)) return [...acc, ...(list as AnalysisRequest[])]
        return acc
      }, [])
      const byId = new Map(merged.map((r) => [r.id, r]))
      const list = Array.from(byId.values())
      setRequests(list.map((r) => withOrgName(r, organizations)))
    }).catch(() => setRequests([]))
    return () => { cancelled = true }
  }, [fetchAllOrgs, isProfileResolved, orgIdsToFetch.join(","), organizations])

  useEffect(() => {
    if (!searchParams || requests.length === 0) return
    const requestId = searchParams.get("requestId")?.trim()
    if (!requestId) return
    if (lastHandledDeepLink.current === requestId) return
    if (!requests.some((request) => request.id === requestId)) return
    lastHandledDeepLink.current = requestId
    setStatusFilter("All Status")
    setTypeFilter("All Types")
    setPriorityFilter("All Priority")
    setSearchQuery("")
    setSelectedRequestId(requestId)
    setIsDrawerOpen(true)
  }, [searchParams, requests])

  const [formState, setFormState] = useState({
    email: "",
    url: "",
    urlContext: "",
    description: "",
    notes: "",
    priority: "Medium",
    organization: "",
    attachments: [] as Array<{ name: string; kind: string }>,
  })

  const orgOptionsForRequest = useMemo(() => availableOrganizations, [availableOrganizations])

  /** Session credits from `/auth/me/subscriptions` (same pattern as Threats Hub). */
  const hasCustomAnalysisCredits =
    customAnalysisCredit != null &&
    (customAnalysisCredit.unlimited === true || customAnalysisCredit.remaining > 0)

  const hasOnDemandPermission = canRequestOnDemandAnalysis || canEditOnDemandAnalysis

  const canOpenOnDemandModal =
    hasOnDemandPermission &&
    orgOptionsForRequest.length > 0 &&
    !customAnalysisCreditLoading &&
    (!customAnalysisCredits.needsHeaderOrgPick || customAnalysisCredits.billingOrgNumericId != null) &&
    hasCustomAnalysisCredits

  const selectedRequestOrg = useMemo(
    () => orgOptionsForRequest.find((x) => x.name === formState.organization),
    [orgOptionsForRequest, formState.organization],
  )

  /** DRP billing uses numeric org id; `id` may be UUID — prefer `numericId` (see `getResolvedNumericOrgId`). */
  const selectedRequestOrgNumericId = useMemo(
    () => (selectedRequestOrg ? getResolvedNumericOrgId(selectedRequestOrg) : null),
    [selectedRequestOrg],
  )

  const canSubmitOnDemandRequest = useMemo(() => {
    if (selectedRequestOrgNumericId == null) return false
    if (customAnalysisCreditLoading) return false
    return hasCustomAnalysisCredits
  }, [customAnalysisCreditLoading, hasCustomAnalysisCredits, selectedRequestOrgNumericId])

  const dateRange = useMemo(() => {
    const format = (date: Date) => date.toISOString().slice(0, 10)
    if (requests.length === 0) {
      const end = new Date()
      const start = new Date(end)
      start.setDate(start.getDate() - 30)
      return { from: format(start), to: format(end) }
    }
    const dates = requests.map((request) => new Date(request.dateCreated))
    const latest = new Date(Math.max(...dates.map((date) => date.getTime())))
    const start = new Date(latest)
    start.setDate(latest.getDate() - 30)
    return { from: format(start), to: format(latest) }
  }, [requests])

  const filteredRequests = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase()
    return requests.filter((request) => {
      const matchesOrg =
        selectedOrgIds.length === 0 ||
        selectedOrgIds.some((orgId) => normalizeOrgId(orgId) === normalizeOrgId(request.orgId))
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
  }, [dateRange.from, dateRange.to, priorityFilter, requests, searchQuery, selectedOrgIds, statusFilter, typeFilter])

  const selectedRequest =
    filteredRequests.find((request) => request.id === selectedRequestId) ?? filteredRequests[0]

  const openDetails = (requestId: string) => {
    setSelectedRequestId(requestId)
    setIsDrawerOpen(true)
  }

  const handleSubmit = async () => {
    if (isSubmitting) return
    try {
      setIsSubmitting(true)
      if (isInternalUser) {
        const billingOrg = await customAnalysisCredits.ensureBillingOrg()
        if (billingOrg == null) {
          setIsSubmitting(false)
          return
        }
        const billingSub = await customAnalysisCredits.ensureBillingSubscription()
        if (billingSub == null && customAnalysisCredits.needsSubscriptionPick) {
          setIsSubmitting(false)
          return
        }
      }
      if ((requestType === "File" || requestType === "Image") && formState.attachments.length === 0) {
        toast({
          title: "Attachments required",
          description: "Please add at least one attachment for File or Image requests.",
          variant: "destructive",
        })
        return
      }
      if (requestType === "Custom" && !formState.description.trim()) {
        toast({
          title: "Description required",
          description: "Please describe the investigation request for Custom type.",
          variant: "destructive",
        })
        return
      }
      const organization = formState.organization
        ? (orgOptionsForRequest.find((o) => o.name === formState.organization)?.name ?? formState.organization)
        : orgOptionsForRequest[0]?.name ?? ""
      const selectedOrg = orgOptionsForRequest.find((o) => o.name === organization)
      if (!selectedOrg) {
        toast({
          title: "Organization required",
          description: "Please select an organization from the list. If the list is empty, select at least one organization in the page header.",
          variant: "destructive",
        })
        return
      }
      const numericOrgId = getResolvedNumericOrgId(selectedOrg)
      if (numericOrgId == null) {
        toast({
          title: "Invalid organization",
          description: "On-demand analysis requires a numeric DRP organization id for the selected organization.",
          variant: "destructive",
        })
        return
      }
      const requestedBy = currentUserEmail || "analyst@cybercube.com"
      const body = {
        organizationId: String(numericOrgId),
        type: requestType,
        priority: formState.priority,
        requestedBy,
        content: {
          email: formState.email || undefined,
          url: formState.url || undefined,
          context: formState.urlContext || undefined,
          description: formState.description || undefined,
          attachments: formState.attachments,
        },
        notes: formState.notes || undefined,
      }
      const res = await apiClient.post<{ request?: AnalysisRequest }>("/cubex/on-demand", body)
      if (res.error || !res.data?.request) {
        const errMsg =
          (res.data as { error?: string })?.error ?? res.error ?? "Failed to create request."
        if (!notifyCreditError(errMsg)) {
          toast({
            title: "Request failed",
            description: errMsg,
            variant: "destructive",
          })
        }
        return
      }
      const newRequest = withOrgName(res.data.request as AnalysisRequest, orgOptionsForRequest)
      setRequests((prev) => [newRequest, ...prev])
      const priorRemaining =
        customAnalysisCredit != null && !customAnalysisCredit.unlimited
          ? customAnalysisCredit.remaining
          : null
      customAnalysisCredits.applyConsumption(1, priorRemaining)
      void customAnalysisCredits.reloadCredits({ silent: true })
      setIsModalOpen(false)
      setFormState({
        email: "",
        url: "",
        urlContext: "",
        description: "",
        notes: "",
        priority: "Medium",
        organization: "",
        attachments: [],
      })
      toast({ title: "Request submitted", description: "Analysis request created successfully." })
    } catch (err) {
      console.error("[on-demand] handleSubmit error:", err)
      toast({
        title: "Request failed",
        description: err instanceof Error ? err.message : "Something went wrong. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleStatusUpdate = async (requestId: string, status: "Requested" | "In Process" | "Completed") => {
    const request = requests.find((item) => item.id === requestId)
    if (!request) return
    if (status === "Completed") {
      const execSummary = request.findings.executiveSummary ?? request.findings.summary
      const verdict = request.findings.verdict
      const severity = request.findings.severity
      if (!execSummary?.trim() || !verdict?.trim() || !severity?.trim()) {
        toast({
          title: "Findings required",
          description: "Complete Executive Summary, Verdict, and Severity before marking complete.",
          variant: "destructive",
        })
        return
      }
    }
    const res = await apiClient.patch<{ request?: AnalysisRequest }>(
      `/cubex/on-demand/${requestId}`,
      { status },
    )
    if (res.error || !res.data?.request) {
      toast({
        title: "Update failed",
        description: (res.data as { error?: string })?.error ?? res.error ?? "Failed to update status.",
        variant: "destructive",
      })
      return
    }
    const updated = withOrgName(res.data.request as AnalysisRequest, organizations)
    setRequests((prev) => prev.map((item) => (item.id === requestId ? updated : item)))
    toast({ title: "Status updated", description: `Status set to ${status}.` })
  }

  const updateFindings = (
    field: keyof FindingsShape,
    value: string | IndicatorsStructured
  ) => {
    if (!selectedRequest) return
    setRequests((prev) =>
      prev.map((item) =>
        item.id === selectedRequest.id ? { ...item, findings: { ...item.findings, [field]: value } } : item,
      ),
    )
  }

  const handleFindingsUpdate = async () => {
    if (!selectedRequest) return
    const f = selectedRequest.findings
    const body = {
      executiveSummary: f.executiveSummary ?? f.summary ?? "",
      technicalObservations: f.technicalObservations ?? f.observations ?? "",
      verdict: f.verdict ?? "",
      severity: f.severity ?? "",
      indicatorsStructured: f.indicatorsStructured ?? emptyIndicators(),
      findings: { attachments: f.attachments ?? [] },
    }
    const res = await apiClient.patch<{ request?: AnalysisRequest }>(
      `/cubex/on-demand/${selectedRequest.id}`,
      body,
    )
    if (res.error || !res.data?.request) {
      toast({
        title: "Update failed",
        description: (res.data as { error?: string })?.error ?? res.error ?? "Failed to save findings.",
        variant: "destructive",
      })
      return
    }
    const updated = withOrgName(res.data.request as AnalysisRequest, organizations)
    setRequests((prev) => prev.map((item) => (item.id === selectedRequest.id ? updated : item)))
    toast({ title: "Saved", description: "Findings updated." })
  }

  const handleRemove = async (requestId: string) => {
    const res = await apiClient.delete<{ deleted?: boolean }>(`/cubex/on-demand/${requestId}`)
    if (res.error || !(res.data as { deleted?: boolean })?.deleted) {
      toast({
        title: "Delete failed",
        description: (res.data as { error?: string })?.error ?? res.error ?? "Failed to delete request.",
        variant: "destructive",
      })
      return
    }
    setRequests((prev) => prev.filter((r) => r.id !== requestId))
    if (selectedRequestId === requestId) {
      setSelectedRequestId("")
      setIsDrawerOpen(false)
    }
    toast({ title: "Request removed", description: "Analysis request deleted." })
  }

  const addIoc = (type: keyof IndicatorsStructured, value: string) => {
    if (!selectedRequest || !value.trim()) return
    const current = selectedRequest.findings.indicatorsStructured ?? emptyIndicators()
    const list = [...(current[type] ?? []), value.trim()]
    if (list.length === current[type].length) return
    updateFindings("indicatorsStructured", { ...current, [type]: list })
  }

  const removeIoc = (type: keyof IndicatorsStructured, value: string) => {
    if (!selectedRequest) return
    const current = selectedRequest.findings.indicatorsStructured ?? emptyIndicators()
    const list = (current[type] ?? []).filter((v) => v !== value)
    updateFindings("indicatorsStructured", { ...current, [type]: list })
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

  function renderDrawerContent() {
    if (!selectedRequest) return null
    const isCompleted = selectedRequest.status === "Completed"
    const isClientView = !canEditAnalysis && isCompleted
    const statusBadgeClass =
      selectedRequest.status === "Completed"
        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
        : selectedRequest.status === "In Process"
          ? "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30"
          : "bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30"
    const TypeIcon =
      selectedRequest.type === "URL"
        ? Link2
        : selectedRequest.type === "Email"
          ? Mail
          : selectedRequest.type === "Image"
            ? ImageIcon
            : FileText
    const indicators = selectedRequest.findings.indicatorsStructured ?? emptyIndicators()
    const allIocs = [
      ...indicators.domains.map((v) => ({ type: "domains" as const, value: v })),
      ...indicators.urls.map((v) => ({ type: "urls" as const, value: v })),
      ...indicators.ips.map((v) => ({ type: "ips" as const, value: v })),
      ...indicators.hashes.map((v) => ({ type: "hashes" as const, value: v })),
      ...indicators.emails.map((v) => ({ type: "emails" as const, value: v })),
    ]
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-border p-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Request Details</p>
            <p className="mt-2 text-lg font-semibold text-foreground">{selectedRequest.id}</p>
            <p className="text-xs text-muted-foreground">{selectedRequest.dateCreated}</p>
          </div>
          <div className="flex items-center gap-2">
            {canEditAnalysis && (
              <Button
                variant="outline"
                size="sm"
                className="text-destructive border-destructive/50 hover:bg-destructive/10"
                onClick={() => handleRemove(selectedRequest.id)}
              >
                Remove
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={() => setIsDrawerOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="flex flex-1 min-h-0">
          {/* Left: Request overview (sticky) */}
          <div className="w-72 shrink-0 border-r border-border flex flex-col overflow-hidden bg-muted/5">
            <div className="p-4 space-y-4 overflow-y-auto">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge className={cn("border", statusBadgeClass)}>{selectedRequest.status}</Badge>
                <TypeIcon className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="space-y-1 text-sm">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Organization</p>
                <p className="font-medium text-foreground">{selectedRequest.organization}</p>
              </div>
              <div className="space-y-1 text-sm">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Priority</p>
                <Badge variant="outline">{selectedRequest.priority}</Badge>
              </div>
              <div className="space-y-1 text-sm">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Submitted By</p>
                <p className="font-medium text-foreground">{selectedRequest.requestedBy}</p>
              </div>
              <div className="space-y-1 text-sm">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Date</p>
                <p className="text-foreground">{selectedRequest.dateCreated}</p>
              </div>
              <div className="rounded-lg border border-border bg-background p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Submitted Content</p>
                <div className="mt-2 space-y-2 text-sm text-foreground break-words">
                  {selectedRequest.content.email && <p>{selectedRequest.content.email}</p>}
                  {selectedRequest.content.url && (
                    <p className="truncate" title={selectedRequest.content.url}>{selectedRequest.content.url}</p>
                  )}
                  {selectedRequest.content.context && (
                    <p className="text-xs text-muted-foreground">{selectedRequest.content.context}</p>
                  )}
                  {selectedRequest.content.description && (
                    <p className="text-muted-foreground">{selectedRequest.content.description}</p>
                  )}
                  {selectedRequest.content.attachments?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {selectedRequest.content.attachments.map((a) => (
                        <Badge key={a.name} variant="secondary" className="text-xs">{a.name}</Badge>
                      ))}
                    </div>
                  )}
                  {!selectedRequest.content.email && !selectedRequest.content.url && !selectedRequest.content.description && selectedRequest.content.attachments?.length === 0 && (
                    <p className="text-muted-foreground">—</p>
                  )}
                </div>
              </div>
              {selectedRequest.notes && (
                <div className="space-y-1 text-sm">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Client Notes</p>
                  <p className="text-foreground">{selectedRequest.notes}</p>
                </div>
              )}
              {selectedRequest.content.attachments && selectedRequest.content.attachments.length > 0 && (
                <div className="space-y-1 text-sm">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Attachments</p>
                  <div className="space-y-1">
                    {selectedRequest.content.attachments.map((a) => (
                      <div key={a.name} className="flex items-center justify-between rounded border border-border/70 px-2 py-1 text-xs">
                        <span className="truncate">{a.name}</span>
                        <Badge variant="outline">{a.kind}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Analyst work area or client read-only view */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {canEditAnalysis && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-foreground">Status</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1">
                      <span className={cn("h-2 w-2 rounded-full", selectedRequest.status === "Requested" ? "bg-slate-500" : "bg-slate-300 dark:bg-slate-600")} />
                      <span className="text-sm">Requested</span>
                    </div>
                    <span className="text-muted-foreground">→</span>
                    <div className="flex items-center gap-1">
                      <span className={cn("h-2 w-2 rounded-full", selectedRequest.status === "In Process" ? "bg-violet-500" : selectedRequest.status === "Completed" ? "bg-violet-300 dark:bg-violet-600" : "bg-slate-300 dark:bg-slate-600")} />
                      <span className="text-sm">In Process</span>
                    </div>
                    <span className="text-muted-foreground">→</span>
                    <div className="flex items-center gap-1">
                      <span className={cn("h-2 w-2 rounded-full", selectedRequest.status === "Completed" ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600")} />
                      <span className="text-sm">Completed</span>
                    </div>
                    {selectedRequest.status === "Requested" && (
                      <Button size="sm" variant="secondary" onClick={() => handleStatusUpdate(selectedRequest.id, "In Process")}>
                        Start / Take Ownership
                      </Button>
                    )}
                    {selectedRequest.status === "In Process" && (
                      <Button size="sm" variant="default" onClick={() => handleStatusUpdate(selectedRequest.id, "Completed")}>
                        Mark Complete
                      </Button>
                    )}
                  </div>
                </div>
              )}
              {!canEditAnalysis && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Status:</span>
                  <Badge className={statusBadgeClass}>{selectedRequest.status}</Badge>
                </div>
              )}

              {!canEditAnalysis && !isCompleted ? (
                <div className="rounded-lg border border-border bg-muted/20 p-6 text-center">
                  <p className="text-sm font-medium text-foreground">Analysis in progress</p>
                  <p className="text-xs text-muted-foreground mt-1">Your analyst is working on this request. You will be able to view findings here once it is completed.</p>
                </div>
              ) : isClientView ? (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Executive Summary</p>
                    <p className="text-sm text-foreground">
                      {selectedRequest.findings.executiveSummary ?? selectedRequest.findings.summary ?? "—"}
                    </p>
                  </div>
                  {(selectedRequest.findings.verdict || selectedRequest.findings.severity) && (
                    <div className="rounded-xl border-2 border-primary/30 bg-primary/5 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Verdict & Severity</p>
                      <div className="flex flex-wrap gap-2 items-center">
                        {selectedRequest.findings.verdict && (
                          <Badge className="text-sm px-3 py-1">{selectedRequest.findings.verdict}</Badge>
                        )}
                        {selectedRequest.findings.severity && (
                          <Badge variant="secondary" className="text-sm px-3 py-1">{selectedRequest.findings.severity}</Badge>
                        )}
                      </div>
                    </div>
                  )}
                  {allIocs.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Indicators (IOCs)</p>
                      <div className="flex flex-wrap gap-2">
                        {allIocs.map((ioc, idx) => (
                          <Badge key={`${ioc.type}-${idx}`} variant="outline" className="font-mono text-xs">
                            {ioc.value}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Observations</p>
                    <p className="text-sm text-foreground">
                      {selectedRequest.findings.technicalObservations ?? selectedRequest.findings.observations ?? "—"}
                    </p>
                  </div>
                  {selectedRequest.findings.attachments && selectedRequest.findings.attachments.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Evidence</p>
                      <div className="space-y-1">
                        {selectedRequest.findings.attachments.map((a) => (
                          <Button key={a.name} size="sm" variant="outline" className="w-full justify-start" onClick={() => downloadAttachment(a)}>
                            <Download className="h-3.5 w-3.5 mr-2" /> {a.name}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                  <Button className="w-full" onClick={() => toast({ title: "Generate Report", description: "Report generation will be available soon." })}>
                    <FileText className="mr-2 h-4 w-4" />
                    Generate Report
                  </Button>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Executive Summary</p>
                    <Textarea
                      value={selectedRequest.findings.executiveSummary ?? selectedRequest.findings.summary ?? ""}
                      onChange={(e) => updateFindings("executiveSummary", e.target.value)}
                      placeholder="Client-friendly summary..."
                      rows={4}
                      disabled={isCompleted}
                      className="resize-none"
                    />
                  </div>
                  <Collapsible open={!observationsCollapsed} onOpenChange={setObservationsCollapsed}>
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" size="sm" className="w-full justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Technical Observations</span>
                        {observationsCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <Textarea
                        value={selectedRequest.findings.technicalObservations ?? selectedRequest.findings.observations ?? ""}
                        onChange={(e) => updateFindings("technicalObservations", e.target.value)}
                        placeholder="Structured bullet-style observations..."
                        rows={4}
                        disabled={isCompleted}
                        className="mt-2 resize-none"
                      />
                    </CollapsibleContent>
                  </Collapsible>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Indicators (IOCs)</p>
                    {canEditAnalysis && !isCompleted && (
                      <div className="flex flex-wrap gap-2 mb-2">
                        {(["domains", "urls", "ips", "hashes", "emails"] as const).map((t) => (
                          <Input
                            key={t}
                            placeholder={`Add ${t}...`}
                            className="h-8 w-36 text-xs"
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                addIoc(t, (e.target as HTMLInputElement).value)
                                ;(e.target as HTMLInputElement).value = ""
                              }
                            }}
                          />
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {allIocs.map((ioc, idx) => (
                        <Badge key={`${ioc.type}-${idx}`} variant="outline" className="font-mono text-xs gap-1">
                          {ioc.value}
                          {canEditAnalysis && !isCompleted && (
                            <button type="button" onClick={() => removeIoc(ioc.type, ioc.value)} className="hover:text-destructive" aria-label="Remove">
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl border-2 border-primary/30 bg-primary/5 p-4 space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Verdict & Severity</p>
                    <div className="flex flex-wrap gap-3 items-center">
                      <Select
                        value={selectedRequest.findings.verdict ?? ""}
                        onValueChange={(v) => updateFindings("verdict", v)}
                        disabled={isCompleted}
                      >
                        <SelectTrigger className="w-48 h-9">
                          <SelectValue placeholder="Verdict" />
                        </SelectTrigger>
                        <SelectContent>
                          {verdictOptions.map((v) => (
                            <SelectItem key={v} value={v}>{v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select
                        value={selectedRequest.findings.severity ?? ""}
                        onValueChange={(v) => updateFindings("severity", v)}
                        disabled={isCompleted}
                      >
                        <SelectTrigger className="w-40 h-9">
                          <SelectValue placeholder="Severity" />
                        </SelectTrigger>
                        <SelectContent>
                          {severityOptions.map((s) => (
                            <SelectItem key={s} value={s}>{s}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Evidence Attachments</p>
                    <Input
                      type="file"
                      multiple
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.gif,.txt"
                      onChange={(e) => addFindingsAttachments(selectedRequest.id, e.target.files)}
                      disabled={isCompleted}
                    />
                    {selectedRequest.findings.attachments && selectedRequest.findings.attachments.length > 0 ? (
                      <div className="space-y-1">
                        {selectedRequest.findings.attachments.map((a) => (
                          <div key={a.name} className="flex items-center justify-between rounded-md border border-border/70 bg-muted/20 px-2 py-1 text-xs">
                            <span className="font-medium">{a.name}</span>
                            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => downloadAttachment(a)}>
                              <Download className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">No evidence files attached yet.</p>
                    )}
                  </div>
                  {canEditAnalysis && !isCompleted && (
<Button onClick={handleFindingsUpdate}>
                            Update
                          </Button>
                  )}
                </>
              )}

              {canEditAnalysis && (
                <div className="space-y-2 pt-2 border-t border-border">
                  <p className="text-sm font-semibold text-foreground">Sharing</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => toast({ title: "Share link generated", description: "Read-only link copied." })}>
                      Generate Share Link
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => toast({ title: "Results sent", description: "Shared with recipients." })}>
                      Send Results
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    )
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
        <div className="flex flex-wrap items-center justify-end gap-3">
          {(customAnalysisCreditLoading || customAnalysisCredit != null) && (
            <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
              {customAnalysisCreditLoading ? (
                "Custom analysis credits…"
              ) : customAnalysisCredit == null ? null : (
                <>
                  Custom analysis credits remaining:{" "}
                  <span
                    className={
                      creditDisplayRemaining(customAnalysisCredit) <= 0
                        ? "font-medium text-destructive"
                        : "font-medium text-foreground"
                    }
                  >
                    {creditDisplayRemaining(customAnalysisCredit)}
                  </span>
                </>
              )}
            </span>
          )}
        <Button
          onClick={() => {
            if (!hasOnDemandPermission) {
              toast({
                title: "Permission required",
                description: "You do not have permission to request on-demand analysis.",
                variant: "destructive",
              })
              return
            }
            if (!canOpenOnDemandModal) {
              toast({
                title:
                  isInternalUser && orgOptionsForRequest.length === 0
                    ? "No organization selected"
                    : "No credits",
                description: isInternalUser
                  ? orgOptionsForRequest.length === 0
                    ? "Select at least one organization in the page header to request analysis."
                    : "You need custom analysis credits on your session subscription to request a new analysis."
                  : "You need analysis credits to request a new analysis.",
                variant: "destructive",
              })
              return
            }
            if (orgOptionsForRequest.length > 0) {
              setFormState((prev) => ({ ...prev, organization: orgOptionsForRequest[0].name }))
            }
            setIsModalOpen(true)
          }}
          disabled={!canOpenOnDemandModal}
        >
          Request Analysis
        </Button>
        </div>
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
                  <TableHead>In Process</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Requested By</TableHead>
                  <TableHead>Date Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRequests.map((request) => (
                  <TableRow key={request.id} className="hover:bg-muted/30">
                    <TableCell className="font-medium font-mono text-sm" title={request.id}>
                      {shortRequestId(request.id)}
                    </TableCell>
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
                    {orgOptionsForRequest.map((org) => (
                      <SelectItem key={org.id} value={org.name}>
                        {org.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 md:col-span-2">
                {customAnalysisCreditLoading ? (
                  <p className="text-xs text-muted-foreground">Loading custom analysis credits…</p>
                ) : selectedRequestOrgNumericId == null ? (
                  <p className="text-xs text-destructive">
                    This organization does not have a numeric DRP id; credits cannot be billed. Choose another organization.
                  </p>
                ) : customAnalysisCredit != null ? (
                  <p className="text-xs text-muted-foreground">
                    Custom analysis credits remaining:{" "}
                    <span
                      className={
                        creditDisplayRemaining(customAnalysisCredit) <= 0 &&
                        !customAnalysisCredit.unlimited
                          ? "font-medium text-destructive"
                          : "font-medium text-foreground"
                      }
                    >
                      {creditDisplayRemaining(customAnalysisCredit)}
                    </span>
                  </p>
                ) : (
                  <p className="text-xs text-destructive">
                    Could not load credits. Ensure your user is bound to a subscription that includes custom analysis.
                  </p>
                )}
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
                  value={currentUserEmail || "—"}
                  readOnly
                  disabled
                  className="h-9 bg-muted/50 cursor-not-allowed"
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

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting || !canSubmitOnDemandRequest}
              >
                {isSubmitting ? "Submitting…" : "Submit Request"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <div
        className={cn(
          "fixed right-0 top-0 z-40 h-full w-full max-w-4xl border-l border-border bg-background/95 shadow-2xl backdrop-blur transition-transform duration-300",
          isDrawerOpen ? "translate-x-0" : "translate-x-full",
          isDrawerOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
        role="dialog"
        aria-modal="false"
      >
        {renderDrawerContent()}
      </div>
      {customAnalysisCredits.creditBillingOrgDialog}
      {customAnalysisCredits.creditBillingSubscriptionDialog}
    </div>
  )
}

