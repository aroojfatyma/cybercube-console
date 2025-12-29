"use client"

import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { Bell, BellRing, Mail, MessageCircle, ShieldCheck, Webhook } from "lucide-react"

const rules = [
  {
    id: "NR-102",
    name: "CubeX Critical Incidents",
    product: "CubeX",
    events: ["New incident detected", "High severity incident detected"],
    orgs: "All organizations",
    channels: ["Email", "In-app"],
    enabled: true,
  },
  {
    id: "NR-118",
    name: "CubeSight Exposure Alerts",
    product: "CubeSight",
    events: ["New exposure detected", "Exposure secured"],
    orgs: "Northwind Holdings",
    channels: ["Email", "Webhook"],
    enabled: false,
  },
]

const cubeXModules = [
  { id: "threat-hub", label: "Threat Hub" },
  { id: "workspace", label: "Workspace" },
  { id: "takedown", label: "Takedown" },
  { id: "custom-analysis", label: "Custom Analysis" },
]

const cubeSightModules = [
  { id: "assets", label: "Assets" },
  { id: "issues", label: "Issues" },
  { id: "exposures", label: "Exposures" },
  { id: "third-party-risk", label: "Third-Party Risk" },
]

const eventsByProduct = {
  CubeX: {
    "Incident Lifecycle": [
      { id: "cx-new-incident", label: "New incident detected", description: "A new incident is created in Threat Hub." },
      { id: "cx-high-sev", label: "High severity incident detected", description: "A critical or high incident is logged." },
      { id: "cx-awaiting-feedback", label: "Incident awaiting feedback", description: "Incident waiting on analyst input." },
      { id: "cx-wip", label: "Incident moved to work in progress", description: "Incident status moved to WIP." },
      { id: "cx-takedown-complete", label: "Takedown completed", description: "Takedown request marked completed." },
      { id: "cx-closed", label: "Incident closed", description: "Incident is closed." },
    ],
    "Workspace & Actions": [
      { id: "cx-takedown-request", label: "New takedown request submitted", description: "A user submits a takedown request." },
      { id: "cx-custom-analysis", label: "New custom analysis request", description: "A new custom analysis is requested." },
      { id: "cx-comment", label: "New comment added", description: "A comment is added to a finding." },
    ],
  },
  CubeSight: {
    Assets: [
      { id: "cs-asset-new", label: "New asset discovered", description: "A new asset is detected." },
      { id: "cs-asset-removed", label: "Asset removed", description: "An asset is removed from inventory." },
      { id: "cs-asset-exposed", label: "Asset exposed publicly", description: "Exposure detected on an asset." },
    ],
    Issues: [
      { id: "cs-issue-new", label: "New issue identified", description: "A new issue is found." },
      { id: "cs-issue-high", label: "High severity issue identified", description: "A high severity issue is detected." },
      { id: "cs-issue-resolved", label: "Issue resolved", description: "Issue marked resolved." },
      { id: "cs-issue-reopened", label: "Issue re-opened", description: "Issue reopened after closure." },
    ],
    Exposures: [
      { id: "cs-exposure-new", label: "New exposure detected", description: "A new exposure is identified." },
      { id: "cs-exposure-secured", label: "Exposure secured", description: "Exposure has been secured." },
    ],
  },
}

const deliveryChannels = [
  { id: "Email", label: "Email", icon: Mail },
  { id: "In-app", label: "In-app", icon: BellRing },
  { id: "WhatsApp", label: "WhatsApp", icon: MessageCircle },
  { id: "Webhook", label: "Webhook", icon: Webhook },
]

export default function GlobalNotificationsPage() {
  const [activeTab, setActiveTab] = useState("rules")
  const [stepIndex, setStepIndex] = useState(0)
  const [product, setProduct] = useState<"CubeX" | "CubeSight">("CubeX")
  const [moduleId, setModuleId] = useState("threat-hub")
  const [selectedEvents, setSelectedEvents] = useState<Record<string, boolean>>({})
  const [selectedSeverities, setSelectedSeverities] = useState<string[]>([])
  const [selectedOrgs, setSelectedOrgs] = useState<string[]>([])
  const [selectedDomains, setSelectedDomains] = useState<string[]>([])
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([])
  const [selectedChannels, setSelectedChannels] = useState<Record<string, boolean>>({
    Email: true,
    "In-app": true,
    WhatsApp: false,
    Webhook: false,
  })

  const activeModules = product === "CubeX" ? cubeXModules : cubeSightModules
  const activeModuleLabel =
    activeModules.find((module) => module.id === moduleId)?.label ?? activeModules[0]?.label ?? "Module"
  const eventGroups = eventsByProduct[product]

  const selectedEventLabels = useMemo(
    () =>
      Object.values(eventGroups).flat().filter((event) => selectedEvents[event.id]).map((event) => event.label),
    [eventGroups, selectedEvents],
  )

  const previewText = useMemo(() => {
    const eventText = selectedEventLabels.length
      ? selectedEventLabels.join(", ")
      : "selected events"
    const severityText = selectedSeverities.length ? selectedSeverities.join(", ") : "any severity"
    const orgText = selectedOrgs.length ? selectedOrgs.join(", ") : "all organizations"
    return `You will be notified when ${eventText} occur in ${product} (${activeModuleLabel}). Severity: ${severityText}. Scope: ${orgText}.`
  }, [activeModuleLabel, product, selectedEventLabels, selectedOrgs, selectedSeverities])

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-6">
      <div className="flex items-center gap-3">
        <Bell className="h-5 w-5" />
        <h1 className="text-3xl font-bold">Notification Center</h1>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="rounded-full bg-muted/30 p-1">
          <TabsTrigger value="rules">Rules Engine</TabsTrigger>
          <TabsTrigger value="preferences">My Notifications</TabsTrigger>
        </TabsList>

        <TabsContent value="rules" className="mt-4 space-y-4">
          <div className="grid gap-6">
            <Card className="shadow-sm">
              <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <CardTitle>Rules Engine</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Event-driven rules mapped to product features and modules.
                  </p>
                </div>
                <Button onClick={() => setStepIndex(0)}>Create Notification Rule</Button>
              </CardHeader>
              <CardContent className="px-6 pb-6">
                <div className="rounded-xl border border-border bg-card/60 p-2">
                  <div className="overflow-x-auto">
                    <Table className="min-w-[960px] border-separate border-spacing-y-2">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Rule Name</TableHead>
                        <TableHead>Product</TableHead>
                        <TableHead>Events</TableHead>
                        <TableHead>Organizations</TableHead>
                        <TableHead>Delivery Channels</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rules.map((rule) => (
                        <TableRow key={rule.id} className="group text-sm">
                          <TableCell className="rounded-l-xl bg-muted/20 px-4 py-3 align-top">
                            <p className="font-semibold text-foreground">{rule.name}</p>
                            <p className="text-xs text-muted-foreground">{rule.id}</p>
                          </TableCell>
                          <TableCell className="bg-muted/20 px-4 py-3 align-top">{rule.product}</TableCell>
                          <TableCell className="bg-muted/20 px-4 py-3 align-top">
                            <div className="flex flex-wrap gap-1">
                              {rule.events.map((event) => (
                                <Badge key={event} variant="outline">
                                  {event}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="bg-muted/20 px-4 py-3 align-top">{rule.orgs}</TableCell>
                          <TableCell className="bg-muted/20 px-4 py-3 align-top">
                            <div className="flex flex-wrap gap-1">
                              {rule.channels.map((channel) => (
                                <Badge key={channel} variant="outline">
                                  {channel}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="rounded-r-xl bg-muted/20 px-4 py-3 align-top">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Switch defaultChecked={rule.enabled} />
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
                <p className="text-sm text-muted-foreground">Build notifications around product events.</p>
              </CardHeader>
              <CardContent className="space-y-6 px-6 pb-6">
                <div className="rounded-xl border border-border/70 bg-muted/20 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Build Steps</p>
                      <p className="text-sm text-foreground">Follow the guided flow to create a rule.</p>
                    </div>
                    <Badge variant="outline">Step {stepIndex + 1} of 6</Badge>
                  </div>
                  <div className="mt-4 grid gap-2">
                    {[
                      { label: "Select Product", desc: "Choose CubeX or CubeSight." },
                      { label: "Select Feature / Module", desc: "Define where events originate." },
                      { label: "Select Events", desc: "Pick the alerts you want." },
                      { label: "Conditions (Optional)", desc: "Refine by severity or scope." },
                      { label: "Delivery Channels", desc: "Choose where notifications go." },
                      { label: "Review & Save", desc: "Confirm settings and publish." },
                    ].map((step, index) => (
                      <button
                        key={step.label}
                        type="button"
                        onClick={() => setStepIndex(index)}
                        className={cn(
                          "flex items-center gap-3 rounded-xl border border-border/80 px-3 py-3 text-left text-sm transition",
                          stepIndex === index ? "border-foreground bg-muted/40" : "hover:border-foreground/60",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold",
                            stepIndex === index
                              ? "border-primary/60 bg-primary/15 text-primary"
                              : "border-border/70 text-muted-foreground",
                          )}
                        >
                          {index + 1}
                        </span>
                        <span className="flex-1">
                          <span className="block text-sm font-semibold text-foreground">{step.label}</span>
                          <span className="text-xs text-muted-foreground">{step.desc}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {stepIndex === 0 && (
                  <div className="rounded-xl border border-border/70 bg-card/60 p-5 space-y-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Select Product</p>
                    <div className="grid gap-3 md:grid-cols-2">
                      {([
                        { id: "CubeX", label: "CubeX", description: "Brand Protection / DRP" },
                        { id: "CubeSight", label: "CubeSight", description: "External Attack Surface Management" },
                      ] as const).map((item) => (
                        <button
                          key={item.id}
                          className={cn(
                            "rounded-lg border border-border/80 p-4 text-left",
                            product === item.id ? "border-foreground bg-muted/40" : "hover:border-foreground/60",
                          )}
                          onClick={() => {
                            setProduct(item.id)
                            setSelectedEvents({})
                            const nextModules = item.id === "CubeX" ? cubeXModules : cubeSightModules
                            setModuleId(nextModules[0]?.id ?? "")
                          }}
                        >
                          <p className="text-sm font-semibold text-foreground">{item.label}</p>
                          <p className="text-xs text-muted-foreground">{item.description}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {stepIndex === 1 && (
                  <div className="rounded-xl border border-border/70 bg-card/60 p-5 space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Select Feature / Module</p>
                    <div className="grid gap-2">
                      {activeModules.map((module) => (
                        <button
                          key={module.id}
                          className={cn(
                            "flex items-center justify-between rounded-lg border border-border/70 px-3 py-2 text-sm",
                            moduleId === module.id ? "border-foreground bg-muted/40" : "hover:border-foreground/60",
                          )}
                          onClick={() => setModuleId(module.id)}
                        >
                          <span>{module.label}</span>
                          {moduleId === module.id ? <Badge>Selected</Badge> : <Badge variant="outline">Select</Badge>}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {stepIndex === 2 && (
                  <div className="rounded-xl border border-border/70 bg-card/60 p-5 space-y-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Select Events</p>
                    {Object.entries(eventGroups).map(([groupName, events]) => (
                      <Card key={groupName} className="border border-border/80 bg-muted/10">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm">{groupName}</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {events.map((event) => (
                            <label key={event.id} className="flex items-start gap-3 text-sm">
                              <Checkbox
                                checked={selectedEvents[event.id] ?? false}
                                onCheckedChange={(checked) =>
                                  setSelectedEvents((prev) => ({
                                    ...prev,
                                    [event.id]: Boolean(checked),
                                  }))
                                }
                              />
                              <div>
                                <p className="font-medium text-foreground">{event.label}</p>
                                <p className="text-xs text-muted-foreground">{event.description}</p>
                              </div>
                            </label>
                          ))}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}

                {stepIndex === 3 && (
                  <div className="rounded-xl border border-border/70 bg-card/60 p-5 space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Conditions (Optional)</p>
                    <div className="grid gap-3 md:grid-cols-2">
                      <Select value={selectedSeverities[0] ?? ""} onValueChange={(value) => setSelectedSeverities([value])}>
                        <SelectTrigger>
                          <SelectValue placeholder="Severity" />
                        </SelectTrigger>
                        <SelectContent>
                          {["Low", "Medium", "High"].map((severity) => (
                            <SelectItem key={severity} value={severity}>
                              {severity}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select value={selectedStatuses[0] ?? ""} onValueChange={(value) => setSelectedStatuses([value])}>
                        <SelectTrigger>
                          <SelectValue placeholder="Status (if relevant)" />
                        </SelectTrigger>
                        <SelectContent>
                          {["New", "In-Review", "Monitoring", "Approved"].map((status) => (
                            <SelectItem key={status} value={status}>
                              {status}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Input
                      value={selectedOrgs[0] ?? ""}
                      onChange={(event) => setSelectedOrgs([event.target.value])}
                      placeholder="Organization (optional)"
                    />
                    <Input
                      value={selectedDomains[0] ?? ""}
                      onChange={(event) => setSelectedDomains([event.target.value])}
                      placeholder="Domain (optional)"
                    />
                  </div>
                )}

                {stepIndex === 4 && (
                  <div className="rounded-xl border border-border/70 bg-card/60 p-5 space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Delivery Channels</p>
                    <div className="grid gap-2 md:grid-cols-2">
                      {deliveryChannels.map((channel) => {
                        const Icon = channel.icon
                        return (
                          <button
                            key={channel.id}
                            type="button"
                            className={cn(
                              "flex items-center justify-between rounded-lg border border-border/70 px-3 py-2 text-sm",
                              selectedChannels[channel.id] ? "border-foreground bg-muted/40" : "hover:border-foreground/60",
                            )}
                            onClick={() =>
                              setSelectedChannels((prev) => ({ ...prev, [channel.id]: !prev[channel.id] }))
                            }
                          >
                            <span className="flex items-center gap-2">
                              <Icon className="h-4 w-4" />
                              {channel.label}
                            </span>
                            <Badge variant={selectedChannels[channel.id] ? "default" : "outline"}>
                              {selectedChannels[channel.id] ? "On" : "Off"}
                            </Badge>
                          </button>
                        )
                      })}
                    </div>
                    <Card className="border border-border bg-muted/20">
                      <CardContent className="p-3 text-xs text-muted-foreground">{previewText}</CardContent>
                    </Card>
                  </div>
                )}

                {stepIndex === 5 && (
                  <div className="rounded-xl border border-border/70 bg-card/60 p-5 space-y-3">
                    <Card className="border border-border bg-muted/20">
                      <CardContent className="space-y-2 p-4 text-sm text-muted-foreground">
                        <p>
                          <span className="font-semibold text-foreground">Product:</span> {product}
                        </p>
                        <p>
                          <span className="font-semibold text-foreground">Events:</span>{" "}
                          {selectedEventLabels.length ? selectedEventLabels.join(", ") : "None selected"}
                        </p>
                        <p>
                          <span className="font-semibold text-foreground">Scope:</span>{" "}
                          {selectedOrgs.length ? selectedOrgs.join(", ") : "All organizations"}
                        </p>
                        <p>
                          <span className="font-semibold text-foreground">Channels:</span>{" "}
                          {Object.entries(selectedChannels)
                            .filter(([, enabled]) => enabled)
                            .map(([channel]) => channel)
                            .join(", ")}
                        </p>
                      </CardContent>
                    </Card>
                    <div className="flex flex-wrap gap-2">
                      <Button>Save Rule</Button>
                      <Button variant="outline" className="bg-transparent">
                        Test Notification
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
                  <Button
                    onClick={() => setStepIndex((prev) => Math.min(5, prev + 1))}
                    disabled={stepIndex === 5}
                  >
                    Next
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="preferences" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>My Notifications</CardTitle>
              <p className="text-sm text-muted-foreground">Per-user preferences with simple overrides.</p>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <Card className="border border-border bg-muted/10">
                <CardHeader>
                  <CardTitle className="text-base">Mute Events</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-foreground">
                  {["Incident closed", "Exposure secured", "Issue resolved"].map((event) => (
                    <label key={event} className="flex items-center gap-2">
                      <Checkbox />
                      {event}
                    </label>
                  ))}
                </CardContent>
              </Card>
              <Card className="border border-border bg-muted/10">
                <CardHeader>
                  <CardTitle className="text-base">Channel Preferences</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-foreground">
                  {deliveryChannels.map((channel) => (
                    <div key={channel.id} className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/20 p-2">
                      <span>{channel.label}</span>
                      <Switch defaultChecked />
                    </div>
                  ))}
                  <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
                    Digest mode: weekly summary on Monday at 09:00.
                  </div>
                </CardContent>
              </Card>
              <Card className="border border-border bg-muted/10 md:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base">Quiet Hours</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-[1fr_1fr_1fr]">
                  <Select defaultValue="22:00">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["20:00", "21:00", "22:00", "23:00"].map((time) => (
                        <SelectItem key={time} value={time}>
                          {time}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select defaultValue="06:00">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["05:00", "06:00", "07:00", "08:00"].map((time) => (
                        <SelectItem key={time} value={time}>
                          {time}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select defaultValue="Instant">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["Instant", "Hourly Digest", "Daily Digest"].map((mode) => (
                        <SelectItem key={mode} value={mode}>
                          {mode}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
