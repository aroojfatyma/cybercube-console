"use client"

import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import {
  Bell,
  BellRing,
  Mail,
  CheckCheck,
  Trash2,
  Search,
  Shield,
  Database,
  FileText,
} from "lucide-react"
import { usePermissions } from "@/hooks/use-permissions"
import { useOrganizations } from "@/hooks/use-organizations"
import {
  CUBEX_EVENTS,
  CUBESIGHT_EVENTS,
  DELIVERY_METHODS,
  ALL_ORGANIZATIONS_VALUE,
  NOTIFICATION_MESSAGE_TEMPLATES,
  type NotificationPlatform,
  type DeliveryMethod,
  type NotificationRuleDraft,
} from "@/types/notification-center"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import {
  markAllRead,
  markAsRead,
  markAsUnread,
  removeNotification,
  type NotificationItem,
} from "@/store/slices/notificationsSlice"

// Mock rules (replace with API when backend is ready)
const MOCK_RULES: (NotificationRuleDraft & { id: string; name: string })[] = [
  {
    id: "NR-102",
    name: "CubeX Critical Incidents",
    platform: "CubeX",
    eventIds: ["cx-new-incident", "cx-high-severity"],
    organizationScope: [ALL_ORGANIZATIONS_VALUE],
    deliveryMethods: ["Email", "In-App"],
    enabled: true,
  },
  {
    id: "NR-118",
    name: "CubeSight Exposure Alerts",
    platform: "CubeSight",
    eventIds: ["cs-asset-new", "cs-issue-new"],
    organizationScope: [],
    deliveryMethods: ["In-App"],
    enabled: false,
  },
]

const STEPS = [
  { label: "Select Platform", desc: "Choose CubeX or CubeSight." },
  { label: "Select Organization Scope", desc: "All organizations or specific ones." },
  { label: "Select Events", desc: "Pick the alerts you want." },
  { label: "Select Delivery Method", desc: "In-App and/or Email." },
  { label: "Save Rule", desc: "Confirm and save." },
]

function getEventsForPlatform(
  platform: NotificationPlatform,
  isInternal: boolean
): typeof CUBEX_EVENTS | typeof CUBESIGHT_EVENTS {
  const list = platform === "CubeX" ? CUBEX_EVENTS : CUBESIGHT_EVENTS
  if (isInternal) return list
  return list.filter((e) => !("internalOnly" in e) || !e.internalOnly) as typeof list
}

export default function GlobalNotificationsPage() {
  const { isInternal } = usePermissions()
  const { organizations } = useOrganizations()
  const dispatch = useAppDispatch()
  const notificationItems = useAppSelector((s) => s.notifications?.items ?? [])
  const unreadCount = useAppSelector((s) => s.notifications?.unreadCount ?? 0)

  const [activeTab, setActiveTab] = useState("settings")
  const [stepIndex, setStepIndex] = useState(0)
  const [platform, setPlatform] = useState<NotificationPlatform>("CubeX")
  const [selectedEventIds, setSelectedEventIds] = useState<Record<string, boolean>>({})
  const [organizationScope, setOrganizationScope] = useState<string[]>(() => [])
  const [deliveryMethods, setDeliveryMethods] = useState<Record<DeliveryMethod, boolean>>({
    "In-App": true,
    Email: true,
  })

  // Inbox filters
  const [inboxPlatformFilter, setInboxPlatformFilter] = useState<string>("all")
  const [inboxReadFilter, setInboxReadFilter] = useState<string>("all")
  const [inboxSearch, setInboxSearch] = useState("")
  const [inboxDateFrom, setInboxDateFrom] = useState("")
  const [inboxDateTo, setInboxDateTo] = useState("")

  const eventsForPlatform = useMemo(
    () => getEventsForPlatform(platform, isInternal),
    [platform, isInternal]
  )
  const orgOptions = useMemo(() => {
    if (isInternal) {
      return [
        { id: ALL_ORGANIZATIONS_VALUE, name: "All Organizations" },
        ...organizations.map((o) => ({ id: o.id, name: o.name })),
      ]
    }
    return organizations.map((o) => ({ id: o.id, name: o.name }))
  }, [isInternal, organizations])

  const effectiveOrgScope =
    isInternal && organizationScope.length === 0 ? [ALL_ORGANIZATIONS_VALUE] : organizationScope

  const selectedEventLabels = useMemo(
    () =>
      eventsForPlatform
        .filter((e) => selectedEventIds[e.id])
        .map((e) => e.label),
    [eventsForPlatform, selectedEventIds]
  )

  const scopeLabel = useMemo(() => {
    const scope = effectiveOrgScope
    if (scope.includes(ALL_ORGANIZATIONS_VALUE)) return "All Organizations"
    const names = scope
      .map((id) => orgOptions.find((o) => o.id === id)?.name)
      .filter(Boolean)
    return names.length ? names.join(", ") : "—"
  }, [effectiveOrgScope, orgOptions])

  const deliveryLabel = useMemo(
    () =>
      (DELIVERY_METHODS.filter((d) => deliveryMethods[d.id])).map((d) => d.label).join(", ") ||
      "—",
    [deliveryMethods]
  )

  const resetRuleBuilder = () => {
    setStepIndex(0)
    setSelectedEventIds({})
    setOrganizationScope(isInternal ? [ALL_ORGANIZATIONS_VALUE] : [])
    setDeliveryMethods({ "In-App": true, Email: true })
  }

  const handleSaveRule = () => {
    // TODO: call API to save rule; for now just close builder
    resetRuleBuilder()
  }

  // Filtered inbox items
  const filteredInboxItems = useMemo(() => {
    let list = [...notificationItems]
    if (inboxPlatformFilter !== "all") {
      list = list.filter((i) => (i.platform ?? "") === inboxPlatformFilter)
    }
    if (inboxReadFilter === "read") list = list.filter((i) => i.read)
    if (inboxReadFilter === "unread") list = list.filter((i) => !i.read)
    if (inboxSearch.trim()) {
      const q = inboxSearch.trim().toLowerCase()
      list = list.filter(
        (i) =>
          (i.eventName ?? i.title ?? "").toLowerCase().includes(q) ||
          (i.organizationName ?? "").toLowerCase().includes(q) ||
          (i.subjectType ?? "").toLowerCase().includes(q) ||
          (i.subjectIdOrUrl ?? "").toLowerCase().includes(q)
      )
    }
    if (inboxDateFrom) {
      const startOfDay = new Date(inboxDateFrom)
      startOfDay.setHours(0, 0, 0, 0)
      list = list.filter((i) => i.receivedAt >= startOfDay.toISOString())
    }
    if (inboxDateTo) {
      const end = new Date(inboxDateTo)
      end.setHours(23, 59, 59, 999)
      list = list.filter((i) => i.receivedAt <= end.toISOString())
    }
    return list
  }, [
    notificationItems,
    inboxPlatformFilter,
    inboxReadFilter,
    inboxSearch,
    inboxDateFrom,
    inboxDateTo,
  ])

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-6">
      <div className="flex items-center gap-3">
        <Bell className="h-5 w-5" />
        <h1 className="text-3xl font-bold">Notification Center</h1>
      </div>
      <p className="text-muted-foreground">
        Subscribe to platform events (CubeX & CubeSight) and receive notifications via In-App or
        Email.
      </p>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="rounded-full bg-muted/30 p-1">
          <TabsTrigger value="settings">Notification Settings</TabsTrigger>
          <TabsTrigger value="inbox">Inbox</TabsTrigger>
          <TabsTrigger value="templates">Message Templates</TabsTrigger>
        </TabsList>

        <TabsContent value="settings" className="mt-4 space-y-4">
          <Card className="shadow-sm">
            <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <CardTitle>Notification Rules</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Create rules to subscribe to events and choose delivery methods.
                </p>
              </div>
              <Button
                onClick={() => {
                  resetRuleBuilder()
                  setStepIndex(0)
                }}
              >
                Create Notification Rule
              </Button>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              <div className="rounded-xl border border-border bg-card/60 p-2">
                <div className="overflow-x-auto">
                  <Table className="min-w-[960px] border-separate border-spacing-y-2">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Rule</TableHead>
                        <TableHead>Platform</TableHead>
                        <TableHead>Events</TableHead>
                        <TableHead>Organizations</TableHead>
                        <TableHead>Delivery</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {MOCK_RULES.map((rule) => (
                        <TableRow key={rule.id} className="group text-sm">
                          <TableCell className="rounded-l-xl bg-muted/20 px-4 py-3 align-top">
                            <p className="font-semibold text-foreground">{rule.name}</p>
                            <p className="text-xs text-muted-foreground">{rule.id}</p>
                          </TableCell>
                          <TableCell className="bg-muted/20 px-4 py-3 align-top">
                            {rule.platform}
                          </TableCell>
                          <TableCell className="bg-muted/20 px-4 py-3 align-top">
                            <div className="flex flex-wrap gap-1">
                              {rule.eventIds.map((eid) => {
                                const ev =
                                  rule.platform === "CubeX"
                                    ? CUBEX_EVENTS.find((e) => e.id === eid)
                                    : CUBESIGHT_EVENTS.find((e) => e.id === eid)
                                return (
                                  <Badge key={eid} variant="outline">
                                    {ev?.label ?? eid}
                                  </Badge>
                                )
                              })}
                            </div>
                          </TableCell>
                          <TableCell className="bg-muted/20 px-4 py-3 align-top">
                            {rule.organizationScope.includes(ALL_ORGANIZATIONS_VALUE)
                              ? "All Organizations"
                              : rule.organizationScope.length > 0
                                ? rule.organizationScope
                                    .map((id) => orgOptions.find((o) => o.id === id)?.name ?? id)
                                    .join(", ")
                                : "—"}
                          </TableCell>
                          <TableCell className="bg-muted/20 px-4 py-3 align-top">
                            <div className="flex flex-wrap gap-1">
                              {rule.deliveryMethods.map((ch) => (
                                <Badge key={ch} variant="outline">
                                  {ch}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="rounded-r-xl bg-muted/20 px-4 py-3 align-top">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Switch defaultChecked={rule.enabled ?? true} />
                              {rule.enabled ? "Enabled" : "Disabled"}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="h-full shadow-sm">
            <CardHeader className="space-y-2">
              <CardTitle>Rule Builder</CardTitle>
              <p className="text-sm text-muted-foreground">
                Follow the steps to create a new notification rule.
              </p>
            </CardHeader>
            <CardContent className="space-y-6 px-6 pb-6">
              <div className="rounded-xl border border-border/70 bg-muted/20 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Build Steps
                    </p>
                    <p className="text-sm text-foreground">Step {stepIndex + 1} of 5</p>
                  </div>
                  <Badge variant="outline">Step {stepIndex + 1} of 5</Badge>
                </div>
                <div className="mt-4 grid gap-2">
                  {STEPS.map((step, index) => (
                    <button
                      key={step.label}
                      type="button"
                      onClick={() => setStepIndex(index)}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border border-border/80 px-3 py-3 text-left text-sm transition",
                        stepIndex === index ? "border-foreground bg-muted/40" : "hover:border-foreground/60"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold",
                          stepIndex === index
                            ? "border-primary/60 bg-primary/15 text-primary"
                            : "border-border/70 text-muted-foreground"
                        )}
                      >
                        {index + 1}
                      </span>
                      <span className="flex-1">
                        <span className="block text-sm font-semibold text-foreground">
                          {step.label}
                        </span>
                        <span className="text-xs text-muted-foreground">{step.desc}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 1 — Select Platform */}
              {stepIndex === 0 && (
                <div className="rounded-xl border border-border/70 bg-card/60 p-5 space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Select Platform
                  </p>
                  <div className="grid gap-3 md:grid-cols-2">
                    {(
                      [
                        {
                          id: "CubeX" as const,
                          label: "CubeX",
                          description: "DRP / Threat Hub",
                          Icon: Shield,
                        },
                        {
                          id: "CubeSight" as const,
                          label: "CubeSight",
                          description: "EASM",
                          Icon: Database,
                        },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={cn(
                          "rounded-lg border border-border/80 p-4 text-left flex items-start gap-3",
                          platform === item.id ? "border-foreground bg-muted/40" : "hover:border-foreground/60"
                        )}
                        onClick={() => {
                          setPlatform(item.id)
                          setSelectedEventIds({})
                        }}
                      >
                        <item.Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-semibold text-foreground">{item.label}</p>
                          <p className="text-xs text-muted-foreground">{item.description}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 2 — Organization Scope */}
              {stepIndex === 1 && (
                <div className="rounded-xl border border-border/70 bg-card/60 p-5 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Select Organization Scope
                  </p>
                  {isInternal ? (
                    <p className="text-sm text-muted-foreground">
                      Choose All Organizations or one or more specific organizations.
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Select organizations you belong to.
                    </p>
                  )}
                  {orgOptions.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border/70 bg-muted/10 px-4 py-6 text-center text-sm text-muted-foreground">
                      You don&apos;t have access to any organizations.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {orgOptions.map((org) => (
                        <label
                          key={org.id}
                          className="flex items-center gap-3 rounded-lg border border-border/70 px-3 py-2 cursor-pointer hover:bg-muted/20"
                        >
                          <Checkbox
                            checked={
                              org.id === ALL_ORGANIZATIONS_VALUE
                                ? effectiveOrgScope.includes(ALL_ORGANIZATIONS_VALUE)
                                : effectiveOrgScope.includes(org.id)
                            }
                            onCheckedChange={(checked) => {
                              if (org.id === ALL_ORGANIZATIONS_VALUE) {
                                setOrganizationScope(checked ? [ALL_ORGANIZATIONS_VALUE] : [])
                              } else {
                                setOrganizationScope((prev) => {
                                  const withoutAll = prev.filter((v) => v !== ALL_ORGANIZATIONS_VALUE)
                                  if (checked) return [...withoutAll, org.id]
                                  return withoutAll.filter((id) => id !== org.id)
                                })
                              }
                            }}
                          />
                          <span className="text-sm">{org.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Step 3 — Select Events */}
              {stepIndex === 2 && (
                <div className="rounded-xl border border-border/70 bg-card/60 p-5 space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Select Events
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Events update based on platform. {!isInternal && "Only client-visible events are shown."}
                  </p>
                  <div className="space-y-3">
                    {eventsForPlatform.map((event) => (
                      <label
                        key={event.id}
                        className="flex items-start gap-3 rounded-lg border border-border/80 p-3 cursor-pointer hover:bg-muted/10"
                      >
                        <Checkbox
                          checked={selectedEventIds[event.id] ?? false}
                          onCheckedChange={(checked) =>
                            setSelectedEventIds((prev) => ({
                              ...prev,
                              [event.id]: Boolean(checked),
                            }))
                          }
                        />
                        <div>
                          <p className="font-medium text-foreground">{event.label}</p>
                          <p className="text-xs text-muted-foreground">{event.description}</p>
                        </div>
                        {event.internalOnly && (
                          <Badge variant="secondary" className="shrink-0">
                            Internal
                          </Badge>
                        )}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 4 — Delivery Method */}
              {stepIndex === 3 && (
                <div className="rounded-xl border border-border/70 bg-card/60 p-5 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Select Delivery Method
                  </p>
                  <p className="text-sm text-muted-foreground">
                    You may choose one or both.
                  </p>
                  <div className="grid gap-2 md:grid-cols-2">
                    <label className="flex items-center justify-between rounded-lg border border-border/70 px-4 py-3 cursor-pointer hover:bg-muted/20">
                      <span className="flex items-center gap-2">
                        <BellRing className="h-4 w-4" />
                        In-App
                      </span>
                      <Checkbox
                        checked={deliveryMethods["In-App"]}
                        onCheckedChange={(c) =>
                          setDeliveryMethods((prev) => ({ ...prev, "In-App": Boolean(c) }))
                        }
                      />
                    </label>
                    <label className="flex items-center justify-between rounded-lg border border-border/70 px-4 py-3 cursor-pointer hover:bg-muted/20">
                      <span className="flex items-center gap-2">
                        <Mail className="h-4 w-4" />
                        Email
                      </span>
                      <Checkbox
                        checked={deliveryMethods.Email}
                        onCheckedChange={(c) =>
                          setDeliveryMethods((prev) => ({ ...prev, Email: Boolean(c) }))
                        }
                      />
                    </label>
                  </div>
                  {!deliveryMethods["In-App"] && !deliveryMethods.Email && (
                    <p className="text-xs text-destructive">
                      Select at least one delivery method.
                    </p>
                  )}
                </div>
              )}

              {/* Step 5 — Review & Save */}
              {stepIndex === 4 && (
                <div className="rounded-xl border border-border/70 bg-card/60 p-5 space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Review & Save
                  </p>
                  <Card className="border border-border bg-muted/20">
                    <CardContent className="space-y-2 p-4 text-sm">
                      <p>
                        <span className="font-semibold text-foreground">Platform:</span> {platform}
                      </p>
                      <p>
                        <span className="font-semibold text-foreground">Organization scope:</span>{" "}
                        {scopeLabel}
                      </p>
                      <p>
                        <span className="font-semibold text-foreground">Events:</span>{" "}
                        {selectedEventLabels.length ? selectedEventLabels.join("; ") : "None selected"}
                      </p>
                      <p>
                        <span className="font-semibold text-foreground">Delivery:</span>{" "}
                        {deliveryLabel}
                      </p>
                    </CardContent>
                  </Card>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      onClick={handleSaveRule}
                      disabled={
                        selectedEventLabels.length === 0 ||
                        (!deliveryMethods["In-App"] && !deliveryMethods.Email) ||
                        effectiveOrgScope.length === 0
                      }
                    >
                      Save Rule
                    </Button>
                    <Button variant="outline" onClick={resetRuleBuilder}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                <Button
                  variant="outline"
                  className="bg-transparent"
                  onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                  disabled={stepIndex === 0}
                >
                  Back
                </Button>
                {stepIndex < 4 ? (
                  <Button
                    onClick={() => setStepIndex((prev) => prev + 1)}
                    disabled={
                      (stepIndex === 1 && effectiveOrgScope.length === 0) ||
                      (stepIndex === 2 && selectedEventLabels.length === 0) ||
                      (stepIndex === 3 && !deliveryMethods["In-App"] && !deliveryMethods.Email)
                    }
                  >
                    Next
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inbox" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Notification Inbox</CardTitle>
                <p className="text-sm text-muted-foreground">
                  All notifications triggered by your rules. Mark read, delete, or filter.
                </p>
              </div>
              {unreadCount > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => dispatch(markAllRead())}
                  className="shrink-0"
                >
                  <CheckCheck className="mr-2 h-4 w-4" />
                  Mark all as read
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Filters */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search by subject ID, title, domain..."
                    value={inboxSearch}
                    onChange={(e) => setInboxSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Select value={inboxPlatformFilter} onValueChange={setInboxPlatformFilter}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Platform" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All platforms</SelectItem>
                    <SelectItem value="CubeX">CubeX</SelectItem>
                    <SelectItem value="CubeSight">CubeSight</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={inboxReadFilter} onValueChange={setInboxReadFilter}>
                  <SelectTrigger className="w-[130px]">
                    <SelectValue placeholder="Read status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="read">Read</SelectItem>
                    <SelectItem value="unread">Unread</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  type="date"
                  placeholder="From"
                  value={inboxDateFrom}
                  onChange={(e) => setInboxDateFrom(e.target.value)}
                  className="w-[140px]"
                />
                <Input
                  type="date"
                  placeholder="To"
                  value={inboxDateTo}
                  onChange={(e) => setInboxDateTo(e.target.value)}
                  className="w-[140px]"
                />
              </div>

              {/* Table */}
              <div className="rounded-xl border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead className="w-[100px]">Platform</TableHead>
                      <TableHead>Event</TableHead>
                      <TableHead>Organization</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead className="w-[160px]">Timestamp</TableHead>
                      <TableHead className="w-[100px]">Status</TableHead>
                      <TableHead className="w-[120px] text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredInboxItems.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                          No notifications match your filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredInboxItems.map((item) => (
                        <InboxRow
                          key={item.id}
                          item={item}
                          onMarkRead={() => dispatch(markAsRead(item.id))}
                          onMarkUnread={() => dispatch(markAsUnread(item.id))}
                          onDelete={() => dispatch(removeNotification(item.id))}
                        />
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-muted-foreground" />
                <div>
                  <CardTitle>In-App Message Templates</CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Sample titles and messages for in-app notifications. Variables like {"{org_name}"}, {"{severity}"} are replaced when the notification is sent.
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-xl border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead className="w-[120px]">Product</TableHead>
                      <TableHead className="w-[180px]">Event</TableHead>
                      <TableHead className="w-[200px]">Notification Title</TableHead>
                      <TableHead>Message (Short Description with Variables)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {NOTIFICATION_MESSAGE_TEMPLATES.map((t, i) => (
                      <TableRow key={`${t.product}-${t.event}-${i}`}>
                        <TableCell>
                          <Badge
                            variant={
                              t.product === "CubeX"
                                ? "default"
                                : t.product === "CubeSight"
                                  ? "secondary"
                                  : "outline"
                            }
                          >
                            {t.product}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium">{t.event}</TableCell>
                        <TableCell>{t.notificationTitle}</TableCell>
                        <TableCell className="text-muted-foreground text-sm font-mono max-w-[480px]">
                          {t.message}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function InboxRow({
  item,
  onMarkRead,
  onMarkUnread,
  onDelete,
}: {
  item: NotificationItem
  onMarkRead: () => void
  onMarkUnread: () => void
  onDelete: () => void
}) {
  const platform = item.platform ?? "—"
  const eventName = item.eventName ?? item.title ?? "—"
  const org = item.organizationName ?? "—"
  const subjectType = item.subjectType ?? "—"
  const subjectId = item.subjectIdOrUrl ?? "—"
  const time = item.receivedAt
    ? new Date(item.receivedAt).toLocaleString(undefined, {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—"

  return (
    <TableRow className={cn(!item.read && "bg-primary/5")}>
      <TableCell>
        <Badge variant={platform === "CubeX" ? "default" : "secondary"} className="shrink-0">
          {platform}
        </Badge>
      </TableCell>
      <TableCell className="font-medium">{eventName}</TableCell>
      <TableCell className="text-muted-foreground">{org}</TableCell>
      <TableCell className="text-muted-foreground">
        <span className="font-medium text-foreground">{subjectType}</span>
        {subjectId !== "—" && (
          <span className="ml-1 text-xs text-muted-foreground truncate max-w-[120px] inline-block align-bottom" title={subjectId}>
            {subjectId}
          </span>
        )}
      </TableCell>
      <TableCell className="text-muted-foreground text-sm">{time}</TableCell>
      <TableCell>
        <Badge variant={item.read ? "outline" : "default"}>
          {item.read ? "Read" : "Unread"}
        </Badge>
      </TableCell>
      <TableCell className="text-right">
        <div className="flex items-center justify-end gap-1">
          {item.read ? (
            <Button variant="ghost" size="sm" onClick={onMarkUnread} className="h-8 text-xs">
              Unread
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={onMarkRead} className="h-8 text-xs">
              Read
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={onDelete}
            className="h-8 text-destructive hover:text-destructive"
            aria-label="Delete"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  )
}
