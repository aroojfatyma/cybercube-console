"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

type CopyTarget = "events" | "headers" | "payload" | null

const CODE_FONT_STACK =
  '"JetBrains Mono", "Fira Code", "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace'

function HighlightedCodeLine({ line }: { line: string }) {
  const parts = line.split(
    /(WEBHOOK_TEST|NEW_INCIDENT_DETECTED|Authorization:|Content-Type:|"eventKey"|"platform"|"occurredAt"|"organization"|"data"|"incidentId"|"severity"|"threatHubUrl"|<[^>]+>)/g,
  )

  return (
    <span className="block py-0.5">
      {parts.map((part, index) => {
        if (!part) return null
        if (part === "WEBHOOK_TEST" || part === "NEW_INCIDENT_DETECTED") {
          return (
            <span key={index} className="font-semibold text-emerald-400">
              {part}
            </span>
          )
        }
        if (part === "Authorization:" || part === "Content-Type:") {
          return (
            <span key={index} className="font-semibold text-sky-400">
              {part}
            </span>
          )
        }
        if (part.startsWith('"') && part.endsWith('"')) {
          return (
            <span key={index} className="text-violet-300">
              {part}
            </span>
          )
        }
        if (/^<[^>]+>$/.test(part)) {
          return (
            <span key={index} className="font-semibold text-amber-300">
              {part}
            </span>
          )
        }
        return <span key={index}>{part}</span>
      })}
    </span>
  )
}

function CodeSnippet({
  value,
  copyTarget,
  copied,
  onCopy,
}: {
  value: string
  copyTarget: Exclude<CopyTarget, null>
  copied: CopyTarget
  onCopy: (target: Exclude<CopyTarget, null>, value: string) => void
}) {
  const isCopied = copied === copyTarget

  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-slate-950/40 p-4">
      <code
        className="min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap text-[13px] leading-6 text-slate-100"
        style={{ fontFamily: CODE_FONT_STACK }}
      >
        {value.split("\n").map((line, index) => (
          <HighlightedCodeLine key={`${copyTarget}-${index}`} line={line} />
        ))}
      </code>
      <Button size="sm" variant="outline" className="shrink-0" onClick={() => onCopy(copyTarget, value)}>
        {isCopied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
        {isCopied ? "Copied" : "Copy"}
      </Button>
    </div>
  )
}

export function CubeXWebhookUsageGuide() {
  const [copied, setCopied] = useState<CopyTarget>(null)

  const examples = {
    events: `WEBHOOK_TEST
NEW_INCIDENT_DETECTED`,
    headers: `Authorization: Bearer <YOUR_TOKEN>
Content-Type: application/json`,
    payload: `{
  "eventKey": "NEW_INCIDENT_DETECTED",
  "platform": "CYBERCUBE_CONSOLE",
  "occurredAt": "2026-05-24T10:00:00Z",
  "organization": {
    "id": 28,
    "name": "Example Organization"
  },
  "data": {
    "incidentId": "<incident-id>",
    "severity": "HIGH",
    "consoleUrl": "https://<console-domain>/integrations/webhook-test"
  }
}`,
  }

  const copySnippet = async (target: Exclude<CopyTarget, null>, value: string) => {
    await navigator.clipboard.writeText(value)
    setCopied(target)
    setTimeout(() => setCopied(null), 2000)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Webhook Usage</CardTitle>
        <CardDescription>
          Configure a webhook destination, validate it with a test event, then monitor delivery activity.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>1</Badge>
              <h3 className="text-sm font-semibold">Create Destination</h3>
              <Badge variant="secondary" className="bg-primary/15 text-primary">
                Setup
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Select an organization, choose a destination type, add the receiver URL, configure auth, and select events.
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>2</Badge>
              <h3 className="text-sm font-semibold">Send Test Event</h3>
              <Badge variant="secondary" className="bg-primary/15 text-primary">
                Validation
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Use Send Test Event to confirm the destination receives a POST request before relying on real events.
            </p>
            <CodeSnippet value={examples.events} copyTarget="events" copied={copied} onCopy={copySnippet} />
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-primary/40 bg-primary/5 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>3</Badge>
            <h3 className="text-sm font-semibold">Receive Real Events</h3>
            <Badge variant="secondary" className="bg-primary/15 text-primary">
              Production
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            When a subscribed event is created or approved, CyberCube Console sends an event payload to the configured
            destination.
          </p>
          <CodeSnippet value={examples.payload} copyTarget="payload" copied={copied} onCopy={copySnippet} />
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.7fr)]">
          <div className="space-y-3 rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>4</Badge>
              <h3 className="text-sm font-semibold">Monitor Activity</h3>
              <Badge variant="secondary" className="bg-primary/15 text-primary">
                Operations
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Delivery logs show webhook send status and errors. Audit logs show who created, updated, deleted, or
              tested destinations.
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border text-xs text-muted-foreground">
                H
              </span>
              <h3 className="text-sm font-semibold">Optional Auth Headers</h3>
            </div>
            <CodeSnippet value={examples.headers} copyTarget="headers" copied={copied} onCopy={copySnippet} />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
