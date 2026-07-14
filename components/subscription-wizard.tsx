"use client"

import { useMemo, useState, useEffect, useCallback } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { SearchableOrganizationSelect } from "@/components/searchable-organization-select"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { subscriptionProductCatalog } from "@/lib/subscription-product-catalog"
import { ShieldCheck, Loader2 } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { extractHostnameListFromOrganization } from "@/lib/global-settings-organization-domains"
import {
  getCubeVisionCollectionSelector,
  type CubeVisionCollectionSelectorItem,
} from "@/lib/cubevision/collections-api"
import {
  getCubeVisionCollectionsBySubscriptionId,
  type SubscriptionCubeVisionCollectionAssignment,
} from "@/lib/cubevision/subscription-collections-api"
import {
  DEFAULT_CUSTOMIZED_REPORT_TEMPLATES,
  getCustomizedReportTemplates,
  type CustomizedReportTemplate,
} from "@/lib/customized-reports-api"
import { toast } from "sonner"
import { formatSubscriptionShortDate } from "@/lib/subscription-term-display"
import { SUBSCRIPTION_EXPIRY_TIME_LABEL } from "@/lib/subscription-status"

const STEPS = [
  "Basics",
  "Organizations & Domains",
  "Products & Modules",
  "Credits Allocation",
  "Policy & SLA",
  "Review & Activate",
]

const existingSubscriptions = ["Northwind Global", "Blue Harbor Annual", "Sable Health Enterprise"]

const creditGroups = [
  {
    group: "CubeSight (EASM) Credits",
    credits: [
      { key: "cubesight_issues_rescan", label: "issues_rescan", unit: "credits" },
      { key: "cubesight_tprm_vendors", label: "tprm_vendors", unit: "credits" },
      { key: "cubesight_vvip_monitoring", label: "vvip_monitoring", unit: "credits" },
      { key: "cubesight_dns_monitors", label: "dns_monitors", unit: "credits" },
      { key: "cubesight_uptime_monitors", label: "uptime_monitors", unit: "credits" },
      { key: "cubesight_user_seats", label: "user_seats", unit: "seats" },
    ],
  },
  {
    group: "CubeX (DRP) Credits",
    credits: [
      { key: "cubex_takedown", label: "takedown", unit: "credits" },
      { key: "cubex_custom_analysis", label: "custom_analysis", unit: "credits" },
      { key: "cubex_keywords", label: "Sentiment keywords", unit: "keywords" },
    ],
  },
]

export type OrgEntry = {
  id: string
  name: string
  domains: string[]
  sharedApproved: boolean
}

export type ProductStateValue = {
  enabled: boolean
  expanded: boolean
  modules: Record<string, boolean>
}

/** Subscription status options users can choose manually. Expired is system-managed from endDate. */
export const SUBSCRIPTION_STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "active", label: "Active" },
  { value: "poc", label: "PoC" },
] as const

export type SubscriptionWizardState = {
  subscriptionName: string
  subscriptionStatus: string
  notes: string
  orgs: OrgEntry[]
  productState: Record<string, ProductStateValue>
  creditAllocations: Record<string, { value: number; reason: string }>
  termStart: string
  termEnd: string
  slaTier: string
  inviteClients: boolean
  availableOrganizations: any[]
  selectedCubeVisionCollectionIds: string[]
  selectedCustomizedReportTemplateId: string
}

/** All products disabled, sections collapsed, no modules enabled (subscription creation default). */
const defaultProductState = () =>
  Object.fromEntries(
    subscriptionProductCatalog.map((product) => [
      product.name,
      {
        enabled: false,
        expanded: false,
        modules: product.modules.reduce<Record<string, boolean>>((acc, m) => {
          acc[m.key] = false
          return acc
        }, {}),
      },
    ]),
  )

const defaultCreditAllocations = () =>
  creditGroups.reduce<Record<string, { value: number; reason: string }>>((acc, group) => {
    group.credits.forEach((credit) => {
      acc[credit.key] = { value: 0, reason: "initial_allocation" }
    })
    return acc
  }, {})

const parseCreditAllocationValue = (value: string) => {
  const withoutLeadingZeros = value.replace(/^0+(?=\d)/, "")
  return Number(withoutLeadingZeros || 0)
}

const formatCreditAllocationInput = (value: string) => value.replace(/^0+(?=\d)/, "")

export type SubscriptionWizardProps = {
  mode: "create" | "edit"
  subscriptionId?: string
  initialData?: Partial<SubscriptionWizardState>
  status?: string
  onCancel: () => void
  onSaveCreate?: (state: SubscriptionWizardState, activate: boolean) => Promise<void>
  onSaveUpdate?: (state: SubscriptionWizardState) => Promise<void>
}

export function SubscriptionWizard({
  mode,
  subscriptionId,
  initialData,
  status = "Draft",
  onCancel,
  onSaveCreate,
  onSaveUpdate,
}: SubscriptionWizardProps) {
  const [stepIndex, setStepIndex] = useState(0)
  const [subscriptionName, setSubscriptionName] = useState("")
  const [subscriptionStatus, setSubscriptionStatus] = useState("draft")
  const [notes, setNotes] = useState("")
  const [availableOrganizations, setAvailableOrganizations] = useState<any[]>([])
  const [isLoadingOrgs, setIsLoadingOrgs] = useState(false)
  const [orgs, setOrgs] = useState<OrgEntry[]>([])
  const [productState, setProductState] = useState(defaultProductState)
  const [creditAllocations, setCreditAllocations] = useState(defaultCreditAllocations)
  const [creditInputValues, setCreditInputValues] = useState<Record<string, string>>({})
  const [inviteClients, setInviteClients] = useState(false)
  const [termStart, setTermStart] = useState("")
  const [termEnd, setTermEnd] = useState("")
  const [slaTier, setSlaTier] = useState("Gold")
  const [isActivated, setIsActivated] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [prefillApplied, setPrefillApplied] = useState(false)
  const [cubeVisionCollectionOptions, setCubeVisionCollectionOptions] = useState<CubeVisionCollectionSelectorItem[]>([])
  const [cubeVisionAssignedCollections, setCubeVisionAssignedCollections] = useState<
    SubscriptionCubeVisionCollectionAssignment[]
  >([])
  const [selectedCubeVisionCollectionIds, setSelectedCubeVisionCollectionIds] = useState<string[]>([])
  const [selectedCustomizedReportTemplateId, setSelectedCustomizedReportTemplateId] = useState<string>(
    DEFAULT_CUSTOMIZED_REPORT_TEMPLATES[0].id,
  )
  const [customizedReportTemplates, setCustomizedReportTemplates] = useState<CustomizedReportTemplate[]>(
    DEFAULT_CUSTOMIZED_REPORT_TEMPLATES,
  )
  const [isLoadingCubeVisionCollections, setIsLoadingCubeVisionCollections] = useState(false)
  const [isLoadingCustomizedReportTemplates, setIsLoadingCustomizedReportTemplates] = useState(false)

  // Prefill from initialData (edit mode)
  useEffect(() => {
    if (mode !== "edit" || !initialData || prefillApplied) return
    if (initialData.subscriptionName != null) setSubscriptionName(initialData.subscriptionName)
    if (initialData.subscriptionStatus != null) setSubscriptionStatus(String(initialData.subscriptionStatus).toLowerCase())
    if (initialData.notes != null) setNotes(initialData.notes)
    if (initialData.orgs != null && initialData.orgs.length > 0) setOrgs(initialData.orgs)
    if (initialData.productState != null) setProductState(initialData.productState)
    if (initialData.creditAllocations != null) setCreditAllocations(initialData.creditAllocations)
    if (initialData.termStart != null) setTermStart(initialData.termStart)
    if (initialData.termEnd != null) setTermEnd(initialData.termEnd)
    if (initialData.slaTier != null) setSlaTier(initialData.slaTier)
    if (initialData.inviteClients != null) setInviteClients(initialData.inviteClients)
    if (initialData.availableOrganizations != null) setAvailableOrganizations(initialData.availableOrganizations)
    if (initialData.selectedCubeVisionCollectionIds != null) {
      setSelectedCubeVisionCollectionIds(initialData.selectedCubeVisionCollectionIds)
    }
    if (initialData.selectedCustomizedReportTemplateId != null) {
      setSelectedCustomizedReportTemplateId(initialData.selectedCustomizedReportTemplateId)
    }
    setPrefillApplied(true)
  }, [mode, initialData, prefillApplied])

  // Fetch available organizations
  useEffect(() => {
    const fetchOrganizations = async () => {
      setIsLoadingOrgs(true)
      try {
        const response = await apiClient.get("/organizations")
        if (!response.error && response.data) {
          const orgList = Array.isArray(response.data) ? response.data : []
          setAvailableOrganizations((prev) => (prev.length > 0 ? prev : orgList))
        }
      } catch (err: any) {
        console.error("Failed to fetch organizations:", err)
      } finally {
        setIsLoadingOrgs(false)
      }
    }
    fetchOrganizations()
  }, [])

  // Backfill domains for linked orgs that were added without hostnames (e.g. domains-table-only fetch).
  useEffect(() => {
    if (availableOrganizations.length === 0 || orgs.length === 0) return
    const needsBackfill = orgs.some((o) => o.domains.length === 0)
    if (!needsBackfill) return

    setOrgs((prev) => {
      let changed = false
      const next = prev.map((entry) => {
        if (entry.domains.length > 0) return entry
        const match = availableOrganizations.find(
          (o) =>
            String(o.id ?? o.organization_id ?? o.org_id ?? "") === entry.id,
        )
        const domains = extractHostnameListFromOrganization(match)
        if (domains.length === 0) return entry
        changed = true
        return { ...entry, domains }
      })
      return changed ? next : prev
    })
  }, [availableOrganizations, orgs])

  useEffect(() => {
    let cancelled = false

    const fetchCubeVisionCollections = async () => {
      setIsLoadingCubeVisionCollections(true)
      try {
        const [collections, assignments] = await Promise.all([
          getCubeVisionCollectionSelector(),
          mode === "edit" && subscriptionId
            ? getCubeVisionCollectionsBySubscriptionId(subscriptionId)
            : Promise.resolve([]),
        ])

        if (cancelled) return

        setCubeVisionCollectionOptions(collections)
        setCubeVisionAssignedCollections(assignments)

        if (mode === "edit") {
          setSelectedCubeVisionCollectionIds(assignments.map((assignment) => assignment.id))
        }
      } catch (err: any) {
        if (cancelled) return
        setCubeVisionCollectionOptions([])
        setCubeVisionAssignedCollections([])
        toast.error(err?.message || "Failed to load CubeVISION collections")
      } finally {
        if (!cancelled) {
          setIsLoadingCubeVisionCollections(false)
        }
      }
    }

    void fetchCubeVisionCollections()

    return () => {
      cancelled = true
    }
  }, [mode, subscriptionId])

  useEffect(() => {
    let cancelled = false

    const fetchCustomizedReportTemplates = async () => {
      setIsLoadingCustomizedReportTemplates(true)
      try {
        const templates = await getCustomizedReportTemplates()
        if (cancelled) return
        setCustomizedReportTemplates(templates)
        setSelectedCustomizedReportTemplateId((current) =>
          templates.some((template) => template.id === current) ? current : templates[0]?.id ?? current,
        )
      } catch (err: unknown) {
        if (!cancelled) {
          console.warn("Failed to load customized report templates", err)
          setCustomizedReportTemplates(DEFAULT_CUSTOMIZED_REPORT_TEMPLATES)
        }
      } finally {
        if (!cancelled) {
          setIsLoadingCustomizedReportTemplates(false)
        }
      }
    }

    void fetchCustomizedReportTemplates()

    return () => {
      cancelled = true
    }
  }, [])

  const nameError =
    subscriptionName.trim().length > 0 &&
    existingSubscriptions.some((name) => name.toLowerCase() === subscriptionName.trim().toLowerCase())
      ? "Subscription name already exists."
      : ""

  const domainCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    orgs.forEach((org) => {
      org.domains.forEach((domain) => {
        counts[domain] = (counts[domain] ?? 0) + 1
      })
    })
    return counts
  }, [orgs])

  const moduleSummary = useMemo(() => {
    const summary: string[] = []
    subscriptionProductCatalog.forEach((product) => {
      const state = productState[product.name]
      if (!state?.enabled) return
      Object.entries(state.modules).forEach(([key, enabled]) => {
        if (!enabled) return
        const mod = product.modules.find((m) => m.key === key)
        summary.push(`${product.name}: ${mod?.label ?? key}`)
      })
    })
    return summary
  }, [productState])

  const totalSeats = useMemo(() => creditAllocations["cubesight_user_seats"]?.value ?? 0, [creditAllocations])
  const isCubeVisionEnabled = productState.CubeVISION?.enabled ?? false

  const cubeVisionCollectionRows = useMemo(() => {
    const byId = new Map<string, SubscriptionCubeVisionCollectionAssignment>()

    cubeVisionCollectionOptions.forEach((collection) => {
      byId.set(collection.id, {
        id: collection.id,
        name: collection.name,
        platforms: collection.platforms,
      })
    })

    cubeVisionAssignedCollections.forEach((assignment) => {
      byId.set(assignment.id, assignment)
    })

    return Array.from(byId.values()).sort((left, right) => left.name.localeCompare(right.name))
  }, [cubeVisionAssignedCollections, cubeVisionCollectionOptions])

  const cubeVisionSelectedCollections = useMemo(
    () => cubeVisionCollectionRows.filter((collection) => selectedCubeVisionCollectionIds.includes(collection.id)),
    [cubeVisionCollectionRows, selectedCubeVisionCollectionIds],
  )

  const hasAtLeastOneOrg = orgs.length > 0
  const hasAtLeastOneDomain = orgs.some((org) => org.domains.length > 0)
  const hasEnabledProduct = Object.values(productState).some((product) => product.enabled)
  const hasModuleSelection = Object.values(productState).some(
    (product) => product.enabled && Object.values(product.modules).some(Boolean),
  )
  const isTermValid = termStart !== "" && termEnd !== "" && new Date(termStart) < new Date(termEnd)
  const seatsReady = !inviteClients || totalSeats > 0

  const activationChecks = [
    { label: "At least one organization and domain", ok: hasAtLeastOneOrg && hasAtLeastOneDomain },
    { label: "At least one product with modules enabled", ok: hasEnabledProduct && hasModuleSelection },
    { label: "Valid term dates", ok: isTermValid },
    { label: "Seat credits assigned (if inviting clients)", ok: seatsReady },
  ]

  const canActivate = activationChecks.every((check) => check.ok) && !nameError

  const getState = useCallback(
    (): SubscriptionWizardState => ({
      subscriptionName,
      subscriptionStatus,
      notes,
      orgs,
      productState,
      creditAllocations,
      termStart,
      termEnd,
      slaTier,
      inviteClients,
      availableOrganizations,
      selectedCubeVisionCollectionIds,
      selectedCustomizedReportTemplateId,
    }),
    [
      subscriptionName,
      subscriptionStatus,
      notes,
      orgs,
      productState,
      creditAllocations,
      termStart,
      termEnd,
      slaTier,
      inviteClients,
      availableOrganizations,
      selectedCubeVisionCollectionIds,
      selectedCustomizedReportTemplateId,
    ],
  )

  const handleAddOrg = async (orgId?: number, orgName?: string, organization?: unknown) => {
    if (!orgId || !orgName) return
    const isAlreadyAdded = orgs.some((org) => org.id === orgId.toString() || org.name === orgName)
    if (isAlreadyAdded) {
      toast.warning("Organization already added")
      return
    }
    // Prefer domains from the selected org payload (list merges legacy domain + domains table).
    // GET /organizations/:id/domains only returns domains-table rows and can be empty for legacy orgs.
    let domains = extractHostnameListFromOrganization(organization)
    if (domains.length === 0) {
      try {
        const orgResponse = await apiClient.get(`/organizations/${orgId}`)
        if (!orgResponse.error && orgResponse.data) {
          domains = extractHostnameListFromOrganization(orgResponse.data)
        }
      } catch (err: any) {
        console.error("Failed to fetch organization:", err)
      }
    }
    if (domains.length === 0) {
      try {
        const response = await apiClient.get(`/organizations/${orgId}/domains`)
        if (!response.error && response.data) {
          const fetchedDomains = Array.isArray(response.data) ? response.data : []
          domains = fetchedDomains
            .map((domain: any) => {
              if (typeof domain === "string") return domain
              if (typeof domain === "object" && domain !== null)
                return domain.name || domain.domain || domain.hostname || String(domain)
              return String(domain || "")
            })
            .filter((d: string) => d && d.trim() !== "")
        }
      } catch (err: any) {
        console.error("Failed to fetch domains:", err)
      }
    }
    setOrgs((prev) => [...prev, { id: orgId.toString(), name: orgName, domains, sharedApproved: false }])
    if (domains.length > 0) toast.success(`Added organization with ${domains.length} domain(s)`)
  }

  const handleRemoveOrg = (orgId: string) => {
    setOrgs((prev) => prev.filter((org) => org.id !== orgId))
  }

  const handleSaveCreate = async (activate: boolean) => {
    if (!onSaveCreate) return
    if (activate && !canActivate) {
      toast.error("Please complete all required fields before activating")
      return
    }
    setIsSubmitting(true)
    try {
      await onSaveCreate(getState(), activate)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSaveUpdate = async () => {
    if (!onSaveUpdate) return
    if (!subscriptionName.trim()) {
      toast.error("Subscription name is required")
      return
    }
    if (!termStart || !termEnd) {
      toast.error("Start date and end date are required")
      return
    }
    if (new Date(termStart) >= new Date(termEnd)) {
      toast.error("End date must be after start date")
      return
    }
    setIsSubmitting(true)
    try {
      await onSaveUpdate(getState())
    } finally {
      setIsSubmitting(false)
    }
  }

  const title = mode === "create" ? "Create Subscription" : "Edit Subscription"
  const subtitle =
    mode === "create"
      ? "Guide entitlements, credits, and policy settings."
      : "Update subscription details. Use Back/Next to edit all steps; save on the last step."

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <ShieldCheck className="h-5 w-5" />
        <div>
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <Badge variant={isActivated ? "default" : "secondary"}>{mode === "edit" ? (subscriptionStatus || status || "draft").toUpperCase() : (subscriptionStatus || (isActivated ? "active" : "draft")).toUpperCase()}</Badge>
      </div>

      <Card>
        <CardContent className="space-y-6 p-6">
          <div className="grid gap-3 md:grid-cols-6">
            {STEPS.map((step, index) => (
              <button
                key={step}
                type="button"
                className="space-y-2 text-left"
                onClick={() => setStepIndex(index)}
              >
                <div
                  className={cn(
                    "h-1 rounded-full",
                    index <= stepIndex ? "bg-foreground" : "bg-muted",
                  )}
                />
                <p
                  className={cn(
                    "text-xs font-semibold",
                    index === stepIndex ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {index + 1}. {step}
                </p>
              </button>
            ))}
          </div>

          <Separator />

          {stepIndex === 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Basics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Subscription Name
                  </p>
                  <Input
                    value={subscriptionName}
                    onChange={(e) => setSubscriptionName(e.target.value)}
                    placeholder="Northwind Global"
                  />
                  {nameError ? <p className="text-xs text-destructive">{nameError}</p> : null}
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</p>
                  <Select
                    value={subscriptionStatus}
                    onValueChange={(v) => setSubscriptionStatus(v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      {SUBSCRIPTION_STATUS_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notes</p>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add contract notes, billing context, or escalation policy."
                    rows={4}
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {stepIndex === 1 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-lg font-semibold text-foreground">Organizations & Domains</p>
                  <p className="text-sm text-muted-foreground">
                    Add organizations and attach domains to scope the subscription.
                  </p>
                </div>
                <div className="flex gap-2">
                  {availableOrganizations.length > 0 && (
                    <div className="w-[200px]">
                      <SearchableOrganizationSelect
                        value=""
                        onValueChange={async (value) => {
                          const org = availableOrganizations.find(
                            (o) =>
                              (o.id?.toString() || o.organization_id?.toString() || o.org_id?.toString()) === value,
                          )
                          if (org) {
                            const oid = org.id || org.organization_id || org.org_id
                            const oname = org.brandName || org.brand_name || org.name
                            if (oid && oname) await handleAddOrg(Number(oid), oname, org)
                          }
                        }}
                        organizations={availableOrganizations.map((o) => ({
                          id: o.id ?? o.organization_id ?? o.org_id,
                          name: o.brandName ?? o.brand_name ?? o.name ?? "Unnamed Organization",
                        }))}
                        placeholder="Select Organization"
                        valueBy="id"
                        triggerClassName="w-full"
                      />
                    </div>
                  )}
                </div>
              </div>
              <div className="grid gap-4">
                {orgs.map((org) => {
                  const sharedDetected = org.domains.some((d) => (domainCounts[d] ?? 0) > 1)
                  return (
                    <Card key={org.id} className="border border-border/80">
                      <CardContent className="space-y-4 p-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 space-y-4">
                            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-start">
                              <div className="space-y-1">
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                  Organization Name
                                </p>
                                <p className="text-sm font-medium text-foreground">{org.name || "Unnamed Organization"}</p>
                              </div>
                              <div className="space-y-1">
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                  Domains
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  {org.domains.length > 0 ? (
                                    org.domains.map((domain) => (
                                      <Badge key={domain} variant="outline">
                                        {domain}
                                      </Badge>
                                    ))
                                  ) : (
                                    <span className="text-sm text-muted-foreground">No domains for this organization</span>
                                  )}
                                </div>
                              </div>
                            </div>
                            {sharedDetected ? (
                              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                                shared_domain detected. Approve to continue.
                                <div className="mt-2 flex items-center justify-between">
                                  <span>Approve shared domain</span>
                                  <Switch
                                    checked={org.sharedApproved}
                                    onCheckedChange={(checked) =>
                                      setOrgs((prev) =>
                                        prev.map((item) => (item.id === org.id ? { ...item, sharedApproved: checked } : item)),
                                      )
                                    }
                                  />
                                </div>
                              </div>
                            ) : null}
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleRemoveOrg(org.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            Remove
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </div>
          )}

          {stepIndex === 2 && (
            <div className="space-y-4">
              <div>
                <p className="text-lg font-semibold text-foreground">Products & Modules</p>
                <p className="text-sm text-muted-foreground">
                  Enable products and select the allowed modules for this subscription.
                </p>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {subscriptionProductCatalog.map((product) => {
                  const current = productState[product.name]
                  const hasModule = Object.values(current?.modules ?? {}).some(Boolean)
                  const isCubeVisionProduct = product.name === "CubeVISION"
                  const isCubeXProduct = product.name === "CubeX"
                  const customizedReportsEnabled = Boolean(current?.enabled && current.modules.customized_reports)
                  return (
                    <Card key={product.name} className="border border-border/80">
                      <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="text-base">{product.label}</CardTitle>
                        <Switch
                          checked={current?.enabled ?? false}
                          onCheckedChange={(checked) => {
                            setProductState((prev) => {
                              const allModulesOn = product.modules.reduce<Record<string, boolean>>((acc, m) => {
                                acc[m.key] = checked && !(product.name === "CubeX" && m.key === "customized_reports")
                                return acc
                              }, {})
                              return {
                                ...prev,
                                [product.name]: {
                                  ...prev[product.name],
                                  enabled: checked,
                                  expanded: checked,
                                  modules: allModulesOn,
                                },
                              }
                            })
                          }}
                        />
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full bg-transparent"
                          onClick={() =>
                            setProductState((prev) => ({
                              ...prev,
                              [product.name]: { ...prev[product.name], expanded: !prev[product.name].expanded },
                            }))
                          }
                          disabled={!current?.enabled}
                        >
                          {current?.expanded ? "Hide Modules" : "Configure Modules"}
                        </Button>
                        {current?.expanded ? (
                          <div className="grid gap-2">
                            {product.modules.map((module) => (
                              <label
                                key={module.key}
                                className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-3 py-2 text-sm"
                              >
                                <span>{module.label}</span>
                                <Switch
                                  checked={current.modules[module.key]}
                                  onCheckedChange={(checked) =>
                                    setProductState((prev) => ({
                                      ...prev,
                                      [product.name]: {
                                        ...prev[product.name],
                                        modules: { ...prev[product.name].modules, [module.key]: checked },
                                      },
                                    }))
                                  }
                                  disabled={!current.enabled}
                                />
                              </label>
                            ))}
                          </div>
                        ) : null}
                        {current?.enabled && !hasModule ? (
                          <p className="text-xs text-amber-300">
                            Select at least one module to keep {product.label} enabled.
                          </p>
                        ) : null}
                        {isCubeXProduct && customizedReportsEnabled ? (
                          <div className="space-y-3 rounded-lg border border-border/70 bg-muted/10 p-3">
                            <div className="space-y-1">
                              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Customized Report Template
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Select the report template for this subscription.
                              </p>
                            </div>
                            <Select
                              value={selectedCustomizedReportTemplateId}
                              onValueChange={setSelectedCustomizedReportTemplateId}
                              disabled={isLoadingCustomizedReportTemplates}
                            >
                              <SelectTrigger>
                                <SelectValue
                                  placeholder={
                                    isLoadingCustomizedReportTemplates
                                      ? "Loading report templates..."
                                      : "Select report template"
                                  }
                                />
                              </SelectTrigger>
                              <SelectContent>
                                {customizedReportTemplates.map((template) => (
                                  <SelectItem key={template.id} value={template.id}>
                                    {template.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        ) : null}
                        {isCubeVisionProduct && current?.enabled ? (
                          <div className="space-y-3 rounded-lg border border-border/70 bg-muted/10 p-3">
                            <div className="space-y-1">
                              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Collection Access
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Optionally assign one or more CubeVISION collections during provisioning. You can still
                                adjust them later from the subscription details page.
                              </p>
                            </div>
                            {isLoadingCubeVisionCollections ? (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Loading CubeVISION collections...
                              </div>
                            ) : cubeVisionCollectionRows.length === 0 ? (
                              <div className="rounded-md border border-dashed border-border px-3 py-4 text-xs text-muted-foreground">
                                No CubeVISION collections are available yet.
                              </div>
                            ) : (
                              <div className="space-y-2">
                                {cubeVisionCollectionRows.map((collection) => {
                                  const isSelected = selectedCubeVisionCollectionIds.includes(collection.id)
                                  return (
                                    <label
                                      key={collection.id}
                                      className="flex cursor-pointer items-start gap-3 rounded-lg border border-border/70 bg-background/60 px-3 py-3"
                                    >
                                      <Checkbox
                                        checked={isSelected}
                                        onCheckedChange={(checked) => {
                                          setSelectedCubeVisionCollectionIds((currentIds) => {
                                            if (checked) {
                                              return currentIds.includes(collection.id)
                                                ? currentIds
                                                : [...currentIds, collection.id]
                                            }
                                            return currentIds.filter((id) => id !== collection.id)
                                          })
                                        }}
                                      />
                                      <div className="min-w-0 flex-1 space-y-2">
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                          <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-foreground">
                                              {collection.name}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                              Collection ID {collection.id}
                                            </p>
                                          </div>
                                          <Badge variant={isSelected ? "default" : "outline"}>
                                            {isSelected ? "Selected" : "Available"}
                                          </Badge>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                          {collection.platforms.length > 0 ? (
                                            collection.platforms.map((platform) => (
                                              <Badge key={`${collection.id}-${platform}`} variant="outline">
                                                {platform}
                                              </Badge>
                                            ))
                                          ) : (
                                            <span className="text-xs text-muted-foreground">
                                              No platform scope returned.
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </label>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                        ) : null}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  ModuleAccess Summary
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {moduleSummary.length ? (
                    moduleSummary.map((item) => (
                      <Badge key={item} variant="outline">
                        {item}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">No modules selected yet.</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {stepIndex === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-lg font-semibold text-foreground">Credits Allocation</p>
                  <p className="text-sm text-muted-foreground">
                    Allocate credits per type for this subscription.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Invite client users</span>
                  <Switch checked={inviteClients} onCheckedChange={setInviteClients} />
                </div>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {creditGroups.map((group) => (
                  <Card key={group.group}>
                    <CardHeader>
                      <CardTitle className="text-base">{group.group}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {group.credits.map((credit) => (
                        <div key={credit.key} className="grid gap-2 md:grid-cols-[1fr_120px_1fr]">
                          <div className="space-y-1">
                            <p className="text-sm font-semibold text-foreground">{credit.label}</p>
                            <p className="text-xs text-muted-foreground">Allocation for {credit.unit}.</p>
                          </div>
                          <Input
                            type="number"
                            value={creditInputValues[credit.key] ?? creditAllocations[credit.key]?.value ?? 0}
                            onFocus={() => {
                              if ((creditAllocations[credit.key]?.value ?? 0) === 0) {
                                setCreditInputValues((prev) => ({ ...prev, [credit.key]: "" }))
                              }
                            }}
                            onBlur={() =>
                              setCreditInputValues((prev) => {
                                const next = { ...prev }
                                delete next[credit.key]
                                return next
                              })
                            }
                            onChange={(e) => {
                              const inputValue = formatCreditAllocationInput(e.target.value)
                              setCreditInputValues((prev) => ({ ...prev, [credit.key]: inputValue }))
                              setCreditAllocations((prev) => ({
                                ...prev,
                                [credit.key]: { ...prev[credit.key], value: parseCreditAllocationValue(inputValue) },
                              }))
                            }}
                          />
                          <Input
                            value={creditAllocations[credit.key]?.reason ?? ""}
                            onChange={(e) =>
                              setCreditAllocations((prev) => ({
                                ...prev,
                                [credit.key]: { ...prev[credit.key], reason: e.target.value },
                              }))
                            }
                            placeholder="reason"
                          />
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                ))}
              </div>
              {!seatsReady ? (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                  Client users are enabled. Allocate at least 1 seat to proceed.
                </div>
              ) : null}
            </div>
          )}

          {stepIndex === 4 && (
            <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              <Card>
                <CardHeader>
                  <CardTitle>Policy & SLA</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Start Date</p>
                    <Input type="date" value={termStart} onChange={(e) => setTermStart(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">End Date</p>
                    <Input type="date" value={termEnd} onChange={(e) => setTermEnd(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">SLA Tier</p>
                    <Select value={slaTier} onValueChange={setSlaTier}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["Bronze", "Silver", "Gold", "Platinum"].map((tier) => (
                          <SelectItem key={tier} value={tier}>
                            {tier}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Timeline Preview</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-foreground">
                  <div className="rounded-lg border border-border bg-muted/20 p-3">
                    {termEnd
                      ? `Active until ${formatSubscriptionShortDate(termEnd)} at ${SUBSCRIPTION_EXPIRY_TIME_LABEL}`
                      : "Active until end date"}
                  </div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3">
                    At end date ({SUBSCRIPTION_EXPIRY_TIME_LABEL}) → Read-only
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {stepIndex === 5 && (
            <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Review Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Subscription Name
                      </p>
                      <p className="text-sm text-foreground">{subscriptionName || "Untitled Subscription"}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Organizations & Domains
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {orgs.map((org) => (
                          <Badge key={org.id} variant="outline">
                            {org.name || "Unnamed org"} ({org.domains.length} domains)
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Enabled Products & Modules
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {moduleSummary.length ? (
                          moduleSummary.map((item) => (
                            <Badge key={item} variant="outline">
                              {item}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-xs text-muted-foreground">No modules selected.</span>
                        )}
                      </div>
                    </div>
                    {isCubeVisionEnabled ? (
                      <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          CubeVISION Collections
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {cubeVisionSelectedCollections.length > 0 ? (
                            cubeVisionSelectedCollections.map((collection) => (
                              <Badge key={collection.id} variant="outline">
                                {collection.name}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              CubeVISION is enabled with no collection assignments yet.
                            </span>
                          )}
                        </div>
                      </div>
                    ) : null}
                    <div className="space-y-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Credits Allocation
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {Object.values(creditAllocations).reduce((sum, entry) => sum + entry.value, 0)} total credits
                        allocated, seats: {totalSeats}
                        {` · TPRM vendors: ${creditAllocations["cubesight_tprm_vendors"]?.value ?? 0}`}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Policy Summary
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {termStart || "Start date"} → {termEnd || "End date"} · {slaTier}
                      </p>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>{mode === "edit" ? "Validation" : "Activation Rules"}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {activationChecks.map((check) => (
                      <div key={check.label} className="flex items-center justify-between">
                        <span className="text-muted-foreground">{check.label}</span>
                        <span className={check.ok ? "text-emerald-500" : "text-amber-400"}>
                          {check.ok ? "OK" : "Required"}
                        </span>
                      </div>
                    ))}
                    {nameError ? <p className="text-xs text-destructive">{nameError}</p> : null}
                  </CardContent>
                </Card>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="outline" className="bg-transparent" onClick={onCancel}>
          Cancel
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className="bg-transparent"
            onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
            disabled={stepIndex === 0}
          >
            Back
          </Button>
          {stepIndex < STEPS.length - 1 ? (
            <Button onClick={() => setStepIndex((prev) => Math.min(STEPS.length - 1, prev + 1))}>Next</Button>
          ) : mode === "edit" ? (
            <Button onClick={handleSaveUpdate} disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                className="bg-transparent"
                onClick={() => handleSaveCreate(false)}
                disabled={isSubmitting}
              >
                {isSubmitting ? "Saving..." : "Save Draft"}
              </Button>
              <Button
                onClick={() => handleSaveCreate(true)}
                disabled={!canActivate || isSubmitting}
              >
                {isSubmitting ? "Activating..." : "Activate Subscription"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
