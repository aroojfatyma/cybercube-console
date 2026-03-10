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
import { Bell, BellRing, Mail, Shield, Database, User, ListChecks } from "lucide-react"
import { usePermissions } from "@/hooks/use-permissions"
import { useOrganizations } from "@/hooks/use-organizations"
import {
  CUBEX_EVENTS,
  CUBESIGHT_EVENTS,
  DELIVERY_METHODS,
  ALL_ORGANIZATIONS_VALUE,
  type NotificationPlatform,
  type DeliveryMethod,
  type NotificationRuleDraft,
} from "@/types/notification-center"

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

  const [activeTab, setActiveTab] = useState("settings")
  const [stepIndex, setStepIndex] = useState(0)
  const [platform, setPlatform] = useState<NotificationPlatform>("CubeX")
  const [selectedEventIds, setSelectedEventIds] = useState<Record<string, boolean>>({})
  const [organizationScope, setOrganizationScope] = useState<string[]>(() => [])
  const [deliveryMethods, setDeliveryMethods] = useState<Record<DeliveryMethod, boolean>>({
    "In-App": true,
    Email: true,
  })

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

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-8">
      <header className="space-y-1">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Bell className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Notification Center</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Subscribe to CubeX & CubeSight events. Get notified in-app or by email.
            </p>
          </div>
        </div>
      </header>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="h-11 rounded-lg border bg-muted/30 p-1 gap-1 w-full sm:w-auto flex flex-wrap">
          <TabsTrigger
            value="settings"
            className="rounded-md px-4 data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-border data-[state=active]:font-semibold data-[state=active]:text-foreground"
          >
            Notification Settings
          </TabsTrigger>
          <TabsTrigger
            value="preferences"
            className="rounded-md px-4 data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-border data-[state=active]:font-semibold data-[state=active]:text-foreground"
          >
            My Notifications
          </TabsTrigger>
        </TabsList>

        <TabsContent value="settings" className="mt-0 space-y-6">
          <Card className="overflow-hidden border shadow-sm">
            <CardHeader className="border-b bg-muted/20 px-6 py-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <ListChecks className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">Your rules</CardTitle>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      Notification rules that trigger In-App or Email. Edit or add more below.
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  className="shrink-0"
                  onClick={() => {
                    resetRuleBuilder()
                    setStepIndex(0)
                  }}
                >
                  Create rule
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {MOCK_RULES.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted/50 text-muted-foreground mb-4">
                    <ListChecks className="h-6 w-6" />
                  </div>
                  <p className="font-medium text-foreground">No rules yet</p>
                  <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                    Create a rule to get notified when specific events happen in CubeX or CubeSight.
                  </p>
                  <Button
                    size="sm"
                    className="mt-4"
                    onClick={() => {
                      resetRuleBuilder()
                      setStepIndex(0)
                    }}
                  >
                    Create rule
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto px-6">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent border-b bg-muted/10">
                        <TableHead className="font-medium py-3.5">Rule</TableHead>
                        <TableHead className="font-medium w-[100px] py-3.5">Platform</TableHead>
                        <TableHead className="font-medium min-w-[200px] py-3.5">Events</TableHead>
                        <TableHead className="font-medium min-w-[140px] py-3.5">Organizations</TableHead>
                        <TableHead className="font-medium w-[120px] py-3.5">Delivery</TableHead>
                        <TableHead className="font-medium w-[110px] py-3.5 text-right">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {MOCK_RULES.map((rule) => (
                        <TableRow key={rule.id} className="group border-b transition-colors hover:bg-muted/20">
                          <TableCell className="py-4 align-top">
                            <p className="font-medium text-foreground">{rule.name}</p>
                            <p className="text-xs text-muted-foreground mt-0.5 font-mono">{rule.id}</p>
                          </TableCell>
                          <TableCell className="py-4 align-top">
                            <Badge variant={rule.platform === "CubeX" ? "default" : "secondary"} className="font-normal">
                              {rule.platform}
                            </Badge>
                          </TableCell>
                          <TableCell className="py-4 align-top">
                            <div className="flex flex-wrap gap-1.5">
                              {rule.eventIds.map((eid) => {
                                const ev =
                                  rule.platform === "CubeX"
                                    ? CUBEX_EVENTS.find((e) => e.id === eid)
                                    : CUBESIGHT_EVENTS.find((e) => e.id === eid)
                                return (
                                  <Badge key={eid} variant="outline" className="font-normal text-xs">
                                    {ev?.label ?? eid}
                                  </Badge>
                                )
                              })}
                            </div>
                          </TableCell>
                          <TableCell className="py-4 align-top text-muted-foreground text-sm max-w-[200px]">
                            <span className="truncate block" title={rule.organizationScope.includes(ALL_ORGANIZATIONS_VALUE) ? "All Organizations" : rule.organizationScope.map((id) => orgOptions.find((o) => o.id === id)?.name ?? id).join(", ")}>
                              {rule.organizationScope.includes(ALL_ORGANIZATIONS_VALUE)
                                ? "All Organizations"
                                : rule.organizationScope.length > 0
                                  ? rule.organizationScope
                                      .map((id) => orgOptions.find((o) => o.id === id)?.name ?? id)
                                      .join(", ")
                                  : "—"}
                            </span>
                          </TableCell>
                          <TableCell className="py-4 align-top">
                            <div className="flex flex-wrap gap-1">
                              {rule.deliveryMethods.map((ch) => (
                                <Badge key={ch} variant="outline" className="font-normal text-xs">
                                  {ch}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="py-4 align-top text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Switch defaultChecked={rule.enabled ?? true} />
                              <span className="text-xs text-muted-foreground tabular-nums">{rule.enabled ? "On" : "Off"}</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="overflow-hidden border shadow-sm">
            <CardHeader className="border-b bg-muted/10 px-6 py-4">
              <CardTitle className="text-lg">Rule builder</CardTitle>
              <p className="text-sm text-muted-foreground mt-0.5">
                Step {stepIndex + 1} of 5 — {STEPS[stepIndex]?.label}
              </p>
            </CardHeader>
            <CardContent className="p-6">
              <div className="flex items-center gap-1 mb-8 overflow-x-auto pb-2">
                {STEPS.map((step, index) => (
                  <button
                    key={step.label}
                    type="button"
                    onClick={() => setStepIndex(index)}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition",
                      stepIndex === index
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                        stepIndex === index ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                      )}
                    >
                      {index + 1}
                    </span>
                    <span className="hidden sm:inline">{step.label}</span>
                  </button>
                ))}
              </div>

              {/* Step 1 — Select Platform */}
              {stepIndex === 0 && (
                <div className="rounded-lg border bg-muted/5 p-5 space-y-4">
                  <p className="text-sm font-medium text-foreground">Select platform</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        { id: "CubeX" as const, label: "CubeX", description: "DRP / Threat Hub", Icon: Shield },
                        { id: "CubeSight" as const, label: "CubeSight", description: "EASM", Icon: Database },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={cn(
                          "rounded-lg border-2 p-4 text-left flex items-start gap-3 transition",
                          platform === item.id
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-muted-foreground/40 hover:bg-muted/20"
                        )}
                        onClick={() => {
                          setPlatform(item.id)
                          setSelectedEventIds({})
                        }}
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                          <item.Icon className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="font-medium text-foreground">{item.label}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 2 — Organization Scope */}
              {stepIndex === 1 && (
                <div className="rounded-lg border bg-muted/5 p-5 space-y-3">
                  <p className="text-sm font-medium text-foreground">Organization scope</p>
                  <p className="text-sm text-muted-foreground">
                    {isInternal
                      ? "Choose All Organizations or one or more specific organizations."
                      : "Select organizations you belong to."}
                  </p>
                  {orgOptions.length === 0 ? (
                    <div className="rounded-lg border border-dashed bg-muted/10 px-4 py-8 text-center text-sm text-muted-foreground">
                      You don&apos;t have access to any organizations.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {orgOptions.map((org) => (
                        <label
                          key={org.id}
                          className={cn(
                            "flex items-center gap-3 rounded-md border px-3 py-2.5 cursor-pointer hover:bg-muted/30 transition",
                            (org.id === ALL_ORGANIZATIONS_VALUE ? effectiveOrgScope.includes(ALL_ORGANIZATIONS_VALUE) : effectiveOrgScope.includes(org.id)) && "border-primary bg-primary/5"
                          )}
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
                <div className="rounded-lg border bg-muted/5 p-5 space-y-4">
                  <p className="text-sm font-medium text-foreground">Select events</p>
                  <p className="text-sm text-muted-foreground">
                    Events depend on platform. {!isInternal && "Only client-visible events are shown."}
                  </p>
                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                    {eventsForPlatform.map((event) => (
                      <label
                        key={event.id}
                        className={cn(
                        "flex items-start gap-3 rounded-md border px-3 py-2.5 cursor-pointer hover:bg-muted/30 transition",
                        selectedEventIds[event.id] && "border-primary bg-primary/5"
                      )}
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
                <div className="rounded-lg border bg-muted/5 p-5 space-y-3">
                  <p className="text-sm font-medium text-foreground">Delivery method</p>
                  <p className="text-sm text-muted-foreground">Choose one or both.</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className={cn(
                    "flex items-center justify-between rounded-lg border-2 px-4 py-3 cursor-pointer transition hover:bg-muted/20",
                    deliveryMethods["In-App"] && "border-primary bg-primary/5"
                  )}>
                      <span className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                          <BellRing className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <span className="font-medium">In-App</span>
                      </span>
                      <Checkbox
                        checked={deliveryMethods["In-App"]}
                        onCheckedChange={(c) =>
                          setDeliveryMethods((prev) => ({ ...prev, "In-App": Boolean(c) }))
                        }
                      />
                    </label>
                    <label className={cn(
                    "flex items-center justify-between rounded-lg border-2 px-4 py-3 cursor-pointer transition hover:bg-muted/20",
                    deliveryMethods.Email && "border-primary bg-primary/5"
                  )}>
                      <span className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                          <Mail className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <span className="font-medium">Email</span>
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
                    <p className="text-sm text-destructive">Select at least one delivery method.</p>
                  )}
                </div>
              )}

              {/* Step 5 — Review & Save */}
              {stepIndex === 4 && (
                <div className="rounded-lg border bg-muted/5 p-5 space-y-4">
                  <p className="text-sm font-medium text-foreground">Review and save</p>
                  <div className="rounded-lg border bg-background p-4 space-y-3 text-sm">
                    <div className="flex justify-between gap-4">
                      <span className="text-muted-foreground">Platform</span>
                      <span className="font-medium">{platform}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-muted-foreground">Organization scope</span>
                      <span className="font-medium text-right max-w-[200px] truncate" title={scopeLabel}>{scopeLabel}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-muted-foreground">Events</span>
                      <span className="font-medium text-right max-w-[240px]">
                        {selectedEventLabels.length ? selectedEventLabels.join("; ") : "None"}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-muted-foreground">Delivery</span>
                      <span className="font-medium">{deliveryLabel}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      onClick={handleSaveRule}
                      disabled={
                        selectedEventLabels.length === 0 ||
                        (!deliveryMethods["In-App"] && !deliveryMethods.Email) ||
                        effectiveOrgScope.length === 0
                      }
                    >
                      Save rule
                    </Button>
                    <Button variant="outline" onClick={resetRuleBuilder}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t mt-6">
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

        <TabsContent value="preferences" className="mt-0 space-y-6">
          <Card className="overflow-hidden border shadow-sm">
            <CardHeader className="border-b bg-muted/20 px-6 py-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-lg">My Notifications</CardTitle>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    Mute events, set channel preferences, and configure quiet hours.
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6 space-y-8">
              {/* Mute events */}
              <div className="rounded-lg border bg-muted/5 p-5 space-y-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Mute events</p>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    Don’t receive notifications for these events, even if a rule matches.
                  </p>
                </div>
                <div className="space-y-1.5">
                  {["Incident closed", "Exposure secured", "Issue resolved"].map((event) => (
                    <label
                      key={event}
                      className="flex items-center gap-3 rounded-md border px-3 py-2.5 cursor-pointer hover:bg-muted/30 transition"
                    >
                      <Checkbox defaultChecked={false} />
                      <span className="text-sm font-medium">{event}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Channel preferences */}
              <div className="rounded-lg border bg-muted/5 p-5 space-y-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Channel preferences</p>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    Turn channels on or off globally. Rules still choose which events to send; this only controls whether each channel is used.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex items-center justify-between rounded-lg border-2 px-4 py-3 bg-background">
                    <span className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                        <BellRing className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <span className="font-medium">In-App</span>
                    </span>
                    <Switch defaultChecked />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border-2 px-4 py-3 bg-background">
                    <span className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                        <Mail className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <span className="font-medium">Email</span>
                    </span>
                    <Switch defaultChecked />
                  </div>
                </div>
                <div className="rounded-md border border-dashed bg-muted/10 px-3 py-2.5 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Digest:</span> Weekly summary on Monday at 09:00 (when enabled).
                </div>
              </div>

              {/* Quiet hours */}
              <div className="rounded-lg border bg-muted/5 p-5 space-y-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Quiet hours</p>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    Optional window when non-urgent notifications can be batched or delayed.
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Start</label>
                    <Select defaultValue="22:00">
                      <SelectTrigger className="h-10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["20:00", "21:00", "22:00", "23:00"].map((t) => (
                          <SelectItem key={t} value={t}>{t}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">End</label>
                    <Select defaultValue="06:00">
                      <SelectTrigger className="h-10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["05:00", "06:00", "07:00", "08:00"].map((t) => (
                          <SelectItem key={t} value={t}>{t}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">During quiet hours</label>
                    <Select defaultValue="instant">
                      <SelectTrigger className="h-10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="instant">Instant</SelectItem>
                        <SelectItem value="hourly">Hourly digest</SelectItem>
                        <SelectItem value="daily">Daily digest</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t">
                <Button variant="outline">Cancel</Button>
                <Button>Save preferences</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
