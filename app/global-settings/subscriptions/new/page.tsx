"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { AuditLogTimeline } from "@/components/audit-log-timeline"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { ShieldCheck } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"

const steps = [
  "Basics",
  "Organizations & Domains",
  "Products & Modules",
  "Credits Allocation",
  "Policy & SLA",
  "Review & Activate",
]

const existingSubscriptions = ["Northwind Global", "Blue Harbor Annual", "Sable Health Enterprise"]

const productCatalog = [
  {
    name: "CubeSight",
    label: "CubeSight (EASM)",
    modules: ["Threat Surface", "Monitoring", "Remediation", "Rescan Requests"],
  },
  {
    name: "CubeX",
    label: "CubeX (DRP)",
    modules: [
      "Workspace: Social Media",
      "Workspace: Phishing",
      "Workspace: Cloned Sites",
      "Threat Hub",
      "Takedown",
      "Custom Analysis",
      "Leaks",
      "Sentiment Analysis",
      "On-Demand Analysis",
    ],
  },
  {
    name: "CubeIntel",
    label: "CubeIntel",
    modules: ["Threat Landscape", "Adversaries", "IOC Intel"],
  },
  {
    name: "CubeVISION",
    label: "CubeVISION",
    modules: ["Vision Overview", "Asset Tracking", "Exposure Insights"],
  },
]

const creditGroups = [
  {
    group: "CubeSight (EASM) Credits",
    credits: [
      { key: "cubesight_issues_rescan", label: "issues_rescan", unit: "credits" },
      { key: "cubesight_third_party_monitoring", label: "third_party_monitoring", unit: "credits" },
      { key: "cubesight_vvip_monitoring", label: "vvip_monitoring", unit: "credits" },
      { key: "cubesight_user_seats", label: "user_seats", unit: "seats" },
    ],
  },
  {
    group: "CubeX (DRP) Credits",
    credits: [
      { key: "cubex_takedown", label: "takedown", unit: "credits" },
      { key: "cubex_custom_analysis", label: "custom_analysis", unit: "credits" },
      { key: "cubex_user_seats", label: "user_seats", unit: "seats" },
    ],
  },
]

type OrgEntry = {
  id: string
  name: string
  domains: string[]
  sharedApproved: boolean
}

export default function NewSubscriptionPage() {
  const router = useRouter()
  const [stepIndex, setStepIndex] = useState(0)
  const [subscriptionName, setSubscriptionName] = useState("")
  const [notes, setNotes] = useState("")
  const [orgs, setOrgs] = useState<OrgEntry[]>([
    { id: "org-1", name: "Northwind Holdings", domains: ["northwind.com"], sharedApproved: false },
  ])
  const [domainInputs, setDomainInputs] = useState<Record<string, string>>({})
  const [domainErrors, setDomainErrors] = useState<Record<string, string>>({})
  const [productState, setProductState] = useState(() =>
    Object.fromEntries(
      productCatalog.map((product) => [
        product.name,
        {
          enabled: product.name === "CubeX",
          expanded: product.name === "CubeX",
          modules: product.modules.reduce<Record<string, boolean>>((acc, module) => {
            acc[module] = product.name === "CubeX"
            return acc
          }, {}),
        },
      ]),
    ),
  )
  const [creditAllocations, setCreditAllocations] = useState<Record<string, { value: number; reason: string }>>(() =>
    creditGroups.reduce<Record<string, { value: number; reason: string }>>((acc, group) => {
      group.credits.forEach((credit) => {
        acc[credit.key] = { value: 0, reason: "initial_allocation" }
      })
      return acc
    }, {}),
  )
  const [inviteClients, setInviteClients] = useState(false)
  const [termStart, setTermStart] = useState("")
  const [termEnd, setTermEnd] = useState("")
  const [autoRenew, setAutoRenew] = useState(true)
  const [graceDays, setGraceDays] = useState("14")
  const [slaTier, setSlaTier] = useState("Gold")
  const [rateLimit, setRateLimit] = useState("120 req/min")
  const [isActivated, setIsActivated] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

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
    productCatalog.forEach((product) => {
      const state = productState[product.name]
      if (!state?.enabled) return
      const enabledModules = Object.entries(state.modules).filter(([, enabled]) => enabled)
      enabledModules.forEach(([module]) => {
        summary.push(`${product.name}: ${module}`)
      })
    })
    return summary
  }, [productState])

  const totalSeats = useMemo(() => {
    return ["cubesight_user_seats", "cubex_user_seats"].reduce((sum, key) => sum + (creditAllocations[key]?.value ?? 0), 0)
  }, [creditAllocations])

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

  const handleAddOrg = () => {
    setOrgs((prev) => [
      ...prev,
      { id: `org-${prev.length + 1}`, name: "", domains: [], sharedApproved: false },
    ])
  }

  const handleDomainAdd = (orgId: string) => {
    const raw = domainInputs[orgId] ?? ""
    const normalized = raw.trim().toLowerCase().replace(/^https?:\/\//, "")
    if (!normalized || !normalized.includes(".") || normalized.includes(" ")) {
      setDomainErrors((prev) => ({ ...prev, [orgId]: "Enter a valid domain (example.com)." }))
      return
    }
    setDomainErrors((prev) => ({ ...prev, [orgId]: "" }))
    setOrgs((prev) =>
      prev.map((org) => {
        if (org.id !== orgId) return org
        if (org.domains.includes(normalized)) return org
        return { ...org, domains: [...org.domains, normalized] }
      }),
    )
    setDomainInputs((prev) => ({ ...prev, [orgId]: "" }))
  }

  const handleCreateSubscription = async (activate: boolean) => {
    if (!canActivate && activate) {
      toast.error('Please complete all required fields before activating')
      return
    }

    setIsSubmitting(true)
    try {
      // Build the subscription payload
      const payload = {
        subscriptionName: subscriptionName.trim() || 'Untitled Subscription',
        status: activate ? 'Active' : 'Draft',
        startDate: termStart || null,
        endDate: termEnd || null,
        sla: slaTier,
        autoRenew: autoRenew,
        graceDays: parseInt(graceDays) || 14,
        rateLimit: rateLimit,
        notes: notes || null,
        // Add organizations, products, modules, and credits as needed
        // This structure may need to be adjusted based on your backend API
      }

      const response = await apiClient.post('/subscriptions', payload)

      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success(activate ? 'Subscription activated successfully' : 'Subscription saved as draft')
        // Redirect to the subscription detail page or list
        const subscriptionId = response.data?.id || response.data?.data?.id
        if (subscriptionId) {
          router.push(`/global-settings/subscriptions/${subscriptionId}`)
        } else {
          router.push('/global-settings/subscriptions')
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to create subscription')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <ShieldCheck className="h-5 w-5" />
        <div>
          <h1 className="text-3xl font-bold">Create Subscription</h1>
          <p className="text-sm text-muted-foreground">Guide entitlements, credits, and policy settings.</p>
        </div>
        <Badge variant={isActivated ? "default" : "secondary"}>{isActivated ? "ACTIVE" : "DRAFT"}</Badge>
      </div>

      <Card>
        <CardContent className="space-y-6 p-6">
          <div className="grid gap-3 md:grid-cols-6">
            {steps.map((step, index) => (
              <div key={step} className="space-y-2">
                <div
                  className={cn(
                    "h-1 rounded-full",
                    index <= stepIndex ? "bg-foreground" : "bg-muted",
                  )}
                />
                <p className={cn("text-xs font-semibold", index === stepIndex ? "text-foreground" : "text-muted-foreground")}>
                  {index + 1}. {step}
                </p>
              </div>
            ))}
          </div>

          <Separator />

          {stepIndex === 0 && (
            <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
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
                      onChange={(event) => setSubscriptionName(event.target.value)}
                      placeholder="Northwind Global"
                    />
                    {nameError ? <p className="text-xs text-destructive">{nameError}</p> : null}
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</p>
                    <Input value="Draft" disabled />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notes</p>
                    <Textarea
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      placeholder="Add contract notes, billing context, or escalation policy."
                      rows={4}
                    />
                  </div>
                </CardContent>
              </Card>
              <AuditLogTimeline
                title="Audit Preview"
                entries={[
                  {
                    id: "audit-1",
                    actor: "You",
                    action: "subscription.created (pending)",
                    time: "Just now",
                    status: "pending",
                  },
                ]}
              />
            </div>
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
                <Button size="sm" variant="outline" className="bg-transparent" onClick={handleAddOrg}>
                  Add Organization
                </Button>
              </div>
              <div className="grid gap-4">
                {orgs.map((org) => {
                  const sharedDetected = org.domains.some((domain) => (domainCounts[domain] ?? 0) > 1)
                  return (
                    <Card key={org.id} className="border border-border/80">
                      <CardContent className="space-y-4 p-4">
                        <div className="grid gap-3 md:grid-cols-[1.1fr_0.9fr]">
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Organization Name
                            </p>
                            <Input
                              value={org.name}
                              onChange={(event) =>
                                setOrgs((prev) =>
                                  prev.map((item) => (item.id === org.id ? { ...item, name: event.target.value } : item)),
                                )
                              }
                              placeholder="Northwind Holdings"
                            />
                          </div>
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Add Domain
                            </p>
                            <div className="flex gap-2">
                              <Input
                                value={domainInputs[org.id] ?? ""}
                                onChange={(event) =>
                                  setDomainInputs((prev) => ({ ...prev, [org.id]: event.target.value }))
                                }
                                placeholder="example.com"
                              />
                              <Button type="button" onClick={() => handleDomainAdd(org.id)}>
                                Add
                              </Button>
                            </div>
                            {domainErrors[org.id] ? (
                              <p className="text-xs text-destructive">{domainErrors[org.id]}</p>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {org.domains.map((domain) => (
                            <Badge key={domain} variant="outline">
                              {domain}
                            </Badge>
                          ))}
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
                {productCatalog.map((product) => {
                  const current = productState[product.name]
                  const hasModule = Object.values(current.modules).some(Boolean)
                  return (
                    <Card key={product.name} className="border border-border/80">
                      <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="text-base">{product.label}</CardTitle>
                        <Switch
                          checked={current.enabled}
                          onCheckedChange={(checked) =>
                            setProductState((prev) => ({
                              ...prev,
                              [product.name]: { ...prev[product.name], enabled: checked },
                            }))
                          }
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
                          disabled={!current.enabled}
                        >
                          {current.expanded ? "Hide Modules" : "Configure Modules"}
                        </Button>
                        {current.expanded ? (
                          <div className="grid gap-2">
                            {product.modules.map((module) => (
                              <label
                                key={module}
                                className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-3 py-2 text-sm"
                              >
                                <span>{module}</span>
                                <Switch
                                  checked={current.modules[module]}
                                  onCheckedChange={(checked) =>
                                    setProductState((prev) => ({
                                      ...prev,
                                      [product.name]: {
                                        ...prev[product.name],
                                        modules: { ...prev[product.name].modules, [module]: checked },
                                      },
                                    }))
                                  }
                                  disabled={!current.enabled}
                                />
                              </label>
                            ))}
                          </div>
                        ) : null}
                        {current.enabled && !hasModule ? (
                          <p className="text-xs text-amber-300">Select at least one module to keep {product.label} enabled.</p>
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
                    Allocate credits and preview the ledger entry that will be created.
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
                            value={creditAllocations[credit.key]?.value ?? 0}
                            onChange={(event) =>
                              setCreditAllocations((prev) => ({
                                ...prev,
                                [credit.key]: {
                                  ...prev[credit.key],
                                  value: Number(event.target.value),
                                },
                              }))
                            }
                          />
                          <Input
                            value={creditAllocations[credit.key]?.reason ?? ""}
                            onChange={(event) =>
                              setCreditAllocations((prev) => ({
                                ...prev,
                                [credit.key]: {
                                  ...prev[credit.key],
                                  reason: event.target.value,
                                },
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

              <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
                <Card>
                  <CardHeader>
                    <CardTitle>Ledger Preview</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="rounded-lg border border-border bg-card/60">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>credit_type</TableHead>
                            <TableHead>+delta</TableHead>
                            <TableHead>reason</TableHead>
                            <TableHead>timestamp</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {Object.entries(creditAllocations).map(([key, entry]) => (
                            <TableRow key={key} className="text-sm">
                              <TableCell className="font-semibold text-foreground">{key}</TableCell>
                              <TableCell>+{entry.value}</TableCell>
                              <TableCell>{entry.reason}</TableCell>
                              <TableCell className="text-muted-foreground">2025-10-01 09:00</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
                <AuditLogTimeline
                  title="Audit Preview"
                  entries={[
                    {
                      id: "audit-credits",
                      actor: "You",
                      action: "credits.adjustment (pending)",
                      time: "Just now",
                      requiresReason: true,
                      status: "pending",
                    },
                  ]}
                />
              </div>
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
                    <Input type="date" value={termStart} onChange={(event) => setTermStart(event.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">End Date</p>
                    <Input type="date" value={termEnd} onChange={(event) => setTermEnd(event.target.value)} />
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
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Grace Days</p>
                    <Input value={graceDays} onChange={(event) => setGraceDays(event.target.value)} />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Rate Limits</p>
                    <Input value={rateLimit} onChange={(event) => setRateLimit(event.target.value)} />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border bg-muted/20 p-3 md:col-span-2">
                    <div>
                      <p className="text-sm font-semibold">Auto Renew</p>
                      <p className="text-xs text-muted-foreground">Renew automatically at term end.</p>
                    </div>
                    <Switch checked={autoRenew} onCheckedChange={setAutoRenew} />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Timeline Preview</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-foreground">
                  <div className="rounded-lg border border-border bg-muted/20 p-3">
                    Active until {termEnd || "end date"}
                  </div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3">At end date → Read-only</div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3">
                    After {graceDays || "0"} days → Suspended
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {stepIndex === 5 && (
            <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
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
                    <div className="space-y-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Credits Allocation
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {Object.values(creditAllocations).reduce((sum, entry) => sum + entry.value, 0)} total credits
                        allocated, seats: {totalSeats}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Policy Summary
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {termStart || "Start date"} → {termEnd || "End date"} · {slaTier} · Auto renew{" "}
                        {autoRenew ? "enabled" : "disabled"}
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Activation Rules</CardTitle>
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
              <AuditLogTimeline
                title="Audit Log"
                entries={[
                  {
                    id: "audit-activate",
                    actor: "You",
                    action: isActivated ? "subscription.activated" : "subscription.activated (pending)",
                    time: "Just now",
                    status: isActivated ? "confirmed" : "pending",
                  },
                ]}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="outline" className="bg-transparent">
          <Link href="/global-settings/subscriptions">Cancel</Link>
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
          {stepIndex < steps.length - 1 ? (
            <Button onClick={() => setStepIndex((prev) => Math.min(steps.length - 1, prev + 1))}>Next</Button>
          ) : (
            <>
              <Button 
                variant="outline" 
                className="bg-transparent" 
                onClick={() => handleCreateSubscription(false)}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Saving...' : 'Save Draft'}
              </Button>
              <Button 
                onClick={() => handleCreateSubscription(true)} 
                disabled={!canActivate || isSubmitting}
              >
                {isSubmitting ? 'Activating...' : 'Activate Subscription'}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
