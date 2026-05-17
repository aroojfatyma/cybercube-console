"use client"

import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { Activity, AlertTriangle, CheckCircle2, Clock, ExternalLink, Lock, Plug, Send, Settings2, ShieldCheck, Webhook } from "lucide-react"

type DestinationType = "google-soar" | "generic-webhook"
type AuthType = "none" | "bearer" | "api-key" | "custom-headers"

const integrationCards = [
  {
    id: "google-soar" as DestinationType,
    name: "Google SecOps SOAR",
    description: "Forward CubeX incidents and leaks into the client's SOAR workflow.",
    enabled: true,
    icon: ShieldCheck,
  },
  {
    id: "generic-webhook" as DestinationType,
    name: "Generic Webhook",
    description: "Send selected CubeX events to any HTTPS endpoint that accepts JSON.",
    enabled: false,
    icon: Webhook,
  },
  {
    id: "servicenow",
    name: "ServiceNow",
    description: "Create tickets or incidents from CubeX events in a later phase.",
    enabled: false,
    icon: Settings2,
  },
  {
    id: "splunk-soar",
    name: "Splunk SOAR",
    description: "Dedicated SOAR mapping can be added after the generic webhook layer.",
    enabled: false,
    icon: Activity,
  },
]

const eventOptions = [
  {
    id: "incident.created",
    label: "New incident",
    description: "Forward when a CubeX incident is created.",
    phase: "Phase 1",
    enabled: true,
  },
  {
    id: "leak.created",
    label: "New leak",
    description: "Forward when a leak or exposure record is created.",
    phase: "Phase 1",
    enabled: true,
  },
  {
    id: "integration.test",
    label: "Test event",
    description: "Send a sample payload to validate the destination.",
    phase: "Phase 1",
    enabled: true,
  },
  {
    id: "incident.status_updated",
    label: "Incident status updated",
    description: "Forward operational status changes.",
    phase: "Phase 2",
    enabled: false,
  },
  {
    id: "takedown.requested",
    label: "Takedown requested",
    description: "Forward when a takedown request is initiated.",
    phase: "Phase 2",
    enabled: false,
  },
  {
    id: "comment.created",
    label: "Comment added",
    description: "Forward comments once lifecycle sync is supported.",
    phase: "Phase 2",
    enabled: false,
  },
]

const deliveryLogs = [
  {
    id: "DLV-1042",
    destination: "Google SecOps SOAR",
    event: "incident.created",
    status: "Delivered",
    responseCode: 202,
    attempts: 1,
    lastSent: "2026-05-17 16:42",
    error: "-",
  },
  {
    id: "DLV-1041",
    destination: "Generic Webhook",
    event: "leak.created",
    status: "Retrying",
    responseCode: 429,
    attempts: 2,
    lastSent: "2026-05-17 16:35",
    error: "Rate limited by destination",
  },
  {
    id: "DLV-1040",
    destination: "Google SecOps SOAR",
    event: "integration.test",
    status: "Delivered",
    responseCode: 200,
    attempts: 1,
    lastSent: "2026-05-17 15:58",
    error: "-",
  },
]

function getStatusBadgeClass(status: string) {
  if (status === "Delivered") return "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
  if (status === "Retrying") return "border-amber-500/30 bg-amber-500/10 text-amber-400"
  return "border-destructive/30 bg-destructive/10 text-destructive"
}

export default function GlobalIntegrationsPage() {
  const [selectedDestination, setSelectedDestination] = useState<DestinationType>("google-soar")
  const [enabled, setEnabled] = useState(true)
  const [destinationName, setDestinationName] = useState("Google SecOps SOAR - Production")
  const [webhookUrl, setWebhookUrl] = useState("https://soar.example.com/api/cubex/events")
  const [authType, setAuthType] = useState<AuthType>("bearer")
  const [secretValue, setSecretValue] = useState("")
  const [selectedEvents, setSelectedEvents] = useState<Record<string, boolean>>({
    "incident.created": true,
    "leak.created": true,
    "integration.test": true,
  })

  const activeIntegration = integrationCards.find((integration) => integration.id === selectedDestination)
  const selectedEventCount = useMemo(
    () => Object.values(selectedEvents).filter(Boolean).length,
    [selectedEvents],
  )

  const toggleEvent = (eventId: string, checked: boolean) => {
    setSelectedEvents((current) => ({ ...current, [eventId]: checked }))
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Plug className="h-5 w-5 text-primary" />
            <h1 className="text-3xl font-bold">System Integrations</h1>
          </div>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Configure outbound webhook destinations for CubeX events. Phase 1 focuses on forwarding new incidents,
            new leaks, and test events to Google SecOps SOAR or a generic webhook endpoint.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="bg-transparent">
            <ExternalLink className="mr-2 h-4 w-4" />
            View API Contract
          </Button>
          <Button>
            <Webhook className="mr-2 h-4 w-4" />
            New Destination
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {integrationCards.map((integration) => {
          const Icon = integration.icon
          const isSelected = integration.id === selectedDestination
          return (
            <Card
              key={integration.id}
              className={`border bg-card/70 transition ${
                isSelected ? "border-primary/60 shadow-sm shadow-primary/10" : "border-border"
              } ${integration.enabled ? "cursor-pointer hover:border-primary/40" : "opacity-70"}`}
              onClick={() => {
                if (integration.enabled) {
                  setSelectedDestination(integration.id as DestinationType)
                }
              }}
            >
              <CardHeader className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg border border-border bg-background/60 p-2">
                    <Icon className="h-5 w-5 text-primary" />
                  </div>
                  {!integration.enabled ? (
                    <div className="rounded-full border border-border bg-background/70 p-1.5 text-muted-foreground">
                      <Lock className="h-3.5 w-3.5" />
                    </div>
                  ) : null}
                </div>
                <div>
                  <CardTitle className="text-base">{integration.name}</CardTitle>
                  <CardDescription className="mt-1 text-xs leading-relaxed">{integration.description}</CardDescription>
                </div>
              </CardHeader>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]">
        <Card className="border border-border bg-card/70">
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="text-base">Webhook Destination</CardTitle>
                <CardDescription>
                  Mock-backed configuration for the selected destination. Backend save/test endpoints can plug in here.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="destination-enabled" className="text-xs text-muted-foreground">
                  Enabled
                </Label>
                <Switch id="destination-enabled" checked={enabled} onCheckedChange={setEnabled} />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="destination-name">Destination name</Label>
                <Input
                  id="destination-name"
                  value={destinationName}
                  onChange={(event) => setDestinationName(event.target.value)}
                  placeholder="Google SecOps SOAR - Production"
                />
              </div>
              <div className="space-y-2">
                <Label>Destination type</Label>
                <Select value={selectedDestination} onValueChange={(value) => setSelectedDestination(value as DestinationType)}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select destination" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="google-soar">Google SecOps SOAR</SelectItem>
                    <SelectItem value="generic-webhook" disabled>
                      Generic Webhook
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="webhook-url">Webhook URL</Label>
                <Input
                  id="webhook-url"
                  value={webhookUrl}
                  onChange={(event) => setWebhookUrl(event.target.value)}
                  placeholder="https://example.com/webhooks/cubex"
                />
                <p className="text-xs text-muted-foreground">Only HTTPS URLs should be accepted once backend validation is wired.</p>
              </div>
              <div className="space-y-2">
                <Label>Authentication</Label>
                <Select value={authType} onValueChange={(value) => setAuthType(value as AuthType)}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select auth type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No auth</SelectItem>
                    <SelectItem value="bearer">Bearer token</SelectItem>
                    <SelectItem value="api-key">API key</SelectItem>
                    <SelectItem value="custom-headers">Custom headers</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="secret-value">Token / secret</Label>
                <Input
                  id="secret-value"
                  type="password"
                  value={secretValue}
                  onChange={(event) => setSecretValue(event.target.value)}
                  placeholder="Stored encrypted by backend"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="custom-headers">Custom headers / notes</Label>
                <Textarea
                  id="custom-headers"
                  rows={3}
                  placeholder='Example: {"X-Client": "cubex", "X-Source": "global-settings"}'
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background/40 p-3">
              <div>
                <p className="text-sm font-medium">{activeIntegration?.name}</p>
                <p className="text-xs text-muted-foreground">
                  {selectedEventCount} event{selectedEventCount === 1 ? "" : "s"} selected for delivery.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" className="bg-transparent">
                  Save Draft
                </Button>
                <Button>
                  <Send className="mr-2 h-4 w-4" />
                  Send Test Event
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card/70">
          <CardHeader>
            <CardTitle className="text-base">Event Selection</CardTitle>
            <CardDescription>
              Phase 1 events are active. Later lifecycle events are shown as planned scope.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {eventOptions.map((eventOption) => (
              <div
                key={eventOption.id}
                className={`rounded-lg border p-3 ${
                  eventOption.enabled ? "border-border bg-background/40" : "border-border/70 bg-background/20 opacity-70"
                }`}
              >
                <div className="flex items-start gap-3">
                  <Checkbox
                    id={eventOption.id}
                    className="mt-0.5"
                    checked={Boolean(selectedEvents[eventOption.id])}
                    disabled={!eventOption.enabled}
                    onCheckedChange={(checked) => toggleEvent(eventOption.id, checked === true)}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Label htmlFor={eventOption.id} className="text-sm font-medium">
                        {eventOption.label}
                      </Label>
                      <Badge variant="outline" className="text-[10px]">
                        {eventOption.phase}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{eventOption.description}</p>
                    <code className="mt-2 inline-block rounded bg-muted px-2 py-1 text-[11px] text-muted-foreground">
                      {eventOption.id}
                    </code>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="border border-border bg-card/70">
            <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Phase 1 Scope
            </CardTitle>
            </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Forward new incidents, new leaks, and test events using JSON POST.</p>
            <p>Backend will own async delivery, retries, encrypted secrets, and delivery logging.</p>
          </CardContent>
        </Card>
        <Card className="border border-border bg-card/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4 text-primary" />
              Later Phases
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Add status updates, takedown updates, comments, timeline events, and evidence updates.</p>
            <p>Eventually allow SOAR to call CubeX APIs for bidirectional actions.</p>
          </CardContent>
        </Card>
        <Card className="border border-border bg-card/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              Client Inputs
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>We still need their webhook URL, auth headers, required payload format, filters, and validation contact.</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="text-base">Delivery Logs</CardTitle>
              <CardDescription>Mock delivery history for webhook attempts. This will come from backend logs later.</CardDescription>
            </div>
            <Button variant="outline" size="sm" className="bg-transparent">
              Manual Retry
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border bg-card/60">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Destination</TableHead>
                  <TableHead>Event</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Response</TableHead>
                  <TableHead>Attempts</TableHead>
                  <TableHead>Last Sent</TableHead>
                  <TableHead>Error</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deliveryLogs.map((log) => (
                  <TableRow key={log.id} className="text-sm">
                    <TableCell className="font-semibold text-foreground">{log.id}</TableCell>
                    <TableCell>{log.destination}</TableCell>
                    <TableCell>
                      <code className="rounded bg-muted px-2 py-1 text-xs text-muted-foreground">{log.event}</code>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={getStatusBadgeClass(log.status)}>
                        {log.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{log.responseCode}</TableCell>
                    <TableCell>{log.attempts}</TableCell>
                    <TableCell className="text-muted-foreground">{log.lastSent}</TableCell>
                    <TableCell className="max-w-[220px] truncate text-muted-foreground">{log.error}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
