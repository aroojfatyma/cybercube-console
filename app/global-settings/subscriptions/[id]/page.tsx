"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { AuditLogTimeline } from "@/components/audit-log-timeline"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ShieldCheck, Users } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"

interface Subscription {
  id?: string | number
  name?: string
  subscriptionName?: string
  status?: string
  termStart?: string
  termEnd?: string
  startDate?: string
  endDate?: string
  sla?: string
  autoRenew?: boolean
  graceDays?: number | string
  rateLimit?: string
  orgs?: Array<{
    name?: string
    domains?: string[]
    country?: string
  }>
}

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
]

const ledger = [
  { id: "L-102", type: "Allocation", product: "CubeX", credit: "takedown", amount: "+500", time: "2025-09-01" },
  { id: "L-103", type: "Debit", product: "CubeX", credit: "takedown", amount: "-34", time: "2025-09-04" },
  { id: "L-104", type: "Adjustment", product: "CubeSight", credit: "issues_rescan", amount: "+120", time: "2025-09-10" },
]

const auditEntries = [
  {
    id: "AUD-401",
    actor: "Admin",
    action: "subscription.activated",
    time: "2025-09-01 09:12",
    status: "confirmed" as const,
  },
  {
    id: "AUD-402",
    actor: "Billing Ops",
    action: "credits.adjustment",
    time: "2025-09-10 11:04",
    requiresReason: true,
  },
  {
    id: "AUD-403",
    actor: "System",
    action: "auto_renew.enabled",
    time: "2025-09-15 08:30",
    status: "confirmed" as const,
  },
]

const subscriptionUsers = [
  {
    id: "USR-1",
    name: "T. Hamid",
    email: "thamid@northwind.com",
    role: "Admin",
    status: "Active",
    scope: "All orgs",
  },
  {
    id: "USR-2",
    name: "R. Diaz",
    email: "rdiaz@northwind.com",
    role: "View-Only",
    status: "Invited",
    scope: "Northwind Holdings",
  },
]

export default function SubscriptionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState("overview")
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [subscriptionId, setSubscriptionId] = useState<string | null>(null)
  const fetchingSubscriptionRef = useRef(false)
  const [productState, setProductState] = useState(() =>
    Object.fromEntries(
      productCatalog.map((product) => [
        product.name,
        {
          enabled: true,
          expanded: product.name === "CubeX",
          modules: product.modules.reduce<Record<string, boolean>>((acc, module) => {
            acc[module] = true
            return acc
          }, {}),
        },
      ]),
    ),
  )

  const fetchSubscription = useCallback(async (id: string) => {
    // Prevent duplicate calls
    if (fetchingSubscriptionRef.current) {
      return
    }
    
    fetchingSubscriptionRef.current = true
    setIsLoading(true)
    
    try {
      const response = await apiClient.get<Subscription>(`/subscriptions/${id}`)
      
      if (response.error) {
        toast.error(response.error)
        router.push('/global-settings/subscriptions')
      } else {
        const sub = response.data
        if (sub) {
          setSubscription({
            id: sub.id?.toString() || id,
            name: sub.subscriptionName || sub.name || 'Unnamed Subscription',
            status: sub.status || 'Active',
            termStart: sub.startDate || sub.termStart || '',
            termEnd: sub.endDate || sub.termEnd || '',
            sla: sub.sla || 'Gold',
            autoRenew: sub.autoRenew ?? true,
            graceDays: sub.graceDays || 14,
            rateLimit: sub.rateLimit || '120 req/min',
            orgs: sub.orgs || [],
          })
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to fetch subscription')
      router.push('/global-settings/subscriptions')
    } finally {
      setIsLoading(false)
      fetchingSubscriptionRef.current = false
    }
  }, [router])

  useEffect(() => {
    params.then(({ id }) => {
      setSubscriptionId(id)
      fetchSubscription(id)
    })
  }, [params, fetchSubscription])

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-5 w-5" />
          <div>
            <h1 className="text-3xl font-bold">Loading...</h1>
            <p className="text-sm text-muted-foreground">Fetching subscription details</p>
          </div>
        </div>
      </div>
    )
  }

  if (!subscription) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-5 w-5" />
          <div>
            <h1 className="text-3xl font-bold">Subscription Not Found</h1>
            <p className="text-sm text-muted-foreground">The subscription you're looking for doesn't exist</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <ShieldCheck className="h-5 w-5" />
        <div>
          <h1 className="text-3xl font-bold">{subscription.name || 'Unnamed Subscription'}</h1>
          <p className="text-sm text-muted-foreground">Subscription ID {subscription.id || subscriptionId || 'N/A'}</p>
        </div>
        <Badge variant={subscription.status === 'Active' ? 'default' : subscription.status === 'Draft' ? 'secondary' : 'destructive'}>
          {subscription.status || 'Active'}
        </Badge>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" className="bg-transparent">
            Edit Subscription
          </Button>
          <Button size="sm">Renew</Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="orgs">Organizations & Domains</TabsTrigger>
          <TabsTrigger value="modules">Products & Modules</TabsTrigger>
          <TabsTrigger value="credits">Credits & Usage</TabsTrigger>
          <TabsTrigger value="policy">Policies & Renewal</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="audit">Audit Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Subscription Summary</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Term</p>
                <p className="mt-2 text-sm text-foreground">
                  {subscription.termStart || 'N/A'} → {subscription.termEnd || 'N/A'}
                </p>
                <p className="text-xs text-muted-foreground">SLA Tier: {subscription.sla || 'N/A'}</p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Scope Hierarchy</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Subscription → Organization → Domain → Module
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Organizations</p>
                <p className="mt-2 text-lg font-semibold text-foreground">{subscription.orgs?.length || 0}</p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Domains</p>
                <p className="mt-2 text-lg font-semibold text-foreground">
                  {subscription.orgs?.reduce((sum, org) => sum + (org.domains?.length || 0), 0) || 0}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="orgs" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <CardTitle>Organizations & Domains</CardTitle>
              <Button size="sm">Add Organization</Button>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border bg-card/60">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Organization</TableHead>
                      <TableHead>Domains</TableHead>
                      <TableHead>Country</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subscription.orgs && subscription.orgs.length > 0 ? (
                      subscription.orgs.map((org, index) => (
                        <TableRow key={org.name || index} className="text-sm">
                          <TableCell className="font-semibold text-foreground">{org.name || 'Unnamed Organization'}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {(org.domains || []).length > 0 ? (
                                org.domains!.map((domain) => (
                                  <Badge key={domain} variant="outline">
                                    {domain}
                                  </Badge>
                                ))
                              ) : (
                                <span className="text-xs text-muted-foreground">No domains</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{org.country || 'N/A'}</TableCell>
                          <TableCell>
                            <Button size="sm" variant="outline" className="bg-transparent">
                              Manage Domains
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground">
                          No organizations found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="modules" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            {productCatalog.map((product) => {
              const current = productState[product.name]
              return (
                <Card key={product.name} className="border border-border bg-card/70">
                  <CardHeader>
                    <div className="flex items-center justify-between">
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
                    </div>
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
                      {current.expanded ? "Hide Configuration" : "Configure Modules"}
                    </Button>
                    {current.expanded ? (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Enabled Modules
                        </p>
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
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </TabsContent>

        <TabsContent value="credits" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Credit Balances</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-3">
              {[
                { label: "CubeX takedown", value: 320, threshold: "80%" },
                { label: "CubeSight rescan", value: 1400, threshold: "50%" },
                { label: "CubeX user seats", value: 28, threshold: "100%" },
                { label: "CubeSight monitoring", value: 90, threshold: "60%" },
                { label: "CubeSight VVIP", value: 45, threshold: "70%" },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-border bg-muted/20 p-3">
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                  <p className="mt-2 text-lg font-semibold text-foreground">{item.value}</p>
                  <p className="text-xs text-amber-300">Threshold alert {item.threshold}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <Card>
              <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <CardTitle>Usage Ledger</CardTitle>
                <div className="flex gap-2">
                  <Select defaultValue="All">
                    <SelectTrigger className="h-8 w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["All", "CubeSight", "CubeX", "CubeIntel"].map((value) => (
                        <SelectItem key={value} value={value}>
                          {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select defaultValue="All">
                    <SelectTrigger className="h-8 w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["All", "takedown", "issues_rescan", "user_seats"].map((value) => (
                        <SelectItem key={value} value={value}>
                          {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border border-border bg-card/60">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>ID</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Product</TableHead>
                        <TableHead>Credit</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {ledger.map((entry) => (
                        <TableRow key={entry.id} className="text-sm">
                          <TableCell className="font-semibold text-foreground">{entry.id}</TableCell>
                          <TableCell>{entry.type}</TableCell>
                          <TableCell>{entry.product}</TableCell>
                          <TableCell>{entry.credit}</TableCell>
                          <TableCell>{entry.amount}</TableCell>
                          <TableCell className="text-muted-foreground">{entry.time}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
            <AuditLogTimeline
              title="Credit Adjustments"
              entries={[
                {
                  id: "audit-credit-1",
                  actor: "Billing Ops",
                  action: "credits.adjustment",
                  time: "2025-09-10 11:04",
                  requiresReason: true,
                },
                {
                  id: "audit-credit-2",
                  actor: "System",
                  action: "credits.usage.logged",
                  time: "2025-09-12 15:20",
                  status: "confirmed",
                },
              ]}
            />
          </div>
        </TabsContent>

        <TabsContent value="policy" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Policies & Renewal</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Term Start</p>
                <Input defaultValue={subscription.termStart || ''} />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Term End</p>
                <Input defaultValue={subscription.termEnd || ''} />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">SLA Tier</p>
                <Select defaultValue={subscription.sla || 'Gold'}>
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
                <Input defaultValue={subscription.graceDays?.toString() || '14'} />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Rate Limits</p>
                <Input defaultValue={subscription.rateLimit || '120 req/min'} />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/20 p-3">
                <div>
                  <p className="text-sm font-semibold">Auto-Renew</p>
                  <p className="text-xs text-muted-foreground">Apply renewal at term end.</p>
                </div>
                <Switch defaultChecked={subscription.autoRenew ?? true} />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <CardTitle>Renewal Notices</CardTitle>
              <Button size="sm">Renew Subscription</Button>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <div className="rounded-lg border border-border bg-muted/20 p-3">T-30: Renewal reminder</div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">T-7: Escalation notice</div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">T-1: Final renewal alert</div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <CardTitle>Subscription Users</CardTitle>
              <Button size="sm">
                <Users className="mr-2 h-4 w-4" />
                Invite User
              </Button>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border bg-card/60">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Scope</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subscriptionUsers.map((user) => (
                      <TableRow key={user.id} className="text-sm">
                        <TableCell>
                          <div className="space-y-1">
                            <p className="font-semibold text-foreground">{user.name}</p>
                            <p className="text-xs text-muted-foreground">{user.email}</p>
                          </div>
                        </TableCell>
                        <TableCell>{user.role}</TableCell>
                        <TableCell>
                          <Badge variant={user.status === "Active" ? "default" : "secondary"}>{user.status}</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{user.scope}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-2">
                            <Button size="sm" variant="outline" className="bg-transparent">
                              Change Role
                            </Button>
                            <Button size="sm" variant="ghost">
                              Suspend
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Button size="sm" variant="outline" className="bg-transparent">
                  Access Review
                </Button>
                <span>Quarterly reviews recommended for subscription-scoped users.</span>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit" className="mt-4">
          <AuditLogTimeline title="Audit Log" entries={auditEntries} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
