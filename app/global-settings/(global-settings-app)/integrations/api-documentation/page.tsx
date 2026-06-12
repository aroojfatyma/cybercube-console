"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, BookOpen, Check, Copy } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { CubeIntelTaxiiUsageGuide } from "@/components/cubeintel-taxii-usage-guide"
import { CubeXWebhookUsageGuide } from "@/components/cubex-webhook-usage-guide"
import { cn } from "@/lib/utils"

type DocumentationTabId = "taxii" | "webhooks" | "google-soar"

const CODE_FONT_STACK =
  '"JetBrains Mono", "Fira Code", "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace'

const documentationTabs = [
  {
    id: "taxii" as DocumentationTabId,
    title: "TAXII 2.1",
    description: "Discover collections, sync objects, and configure required request headers.",
  },
  {
    id: "webhooks" as DocumentationTabId,
    title: "Webhooks",
    description: "Create destinations, validate test delivery, and monitor activity.",
  },
  {
    id: "google-soar" as DocumentationTabId,
    title: "Google SecOps SOAR",
    description: "Use the webhook flow with the dedicated SOAR payload mapping.",
  },
]

function HighlightedDocumentationCodeLine({ line }: { line: string }) {
  const parts = line.split(
    /(WEBHOOK_TEST|GOOGLE_SECOPS_SOAR_V1|CyberCube Console|UNKNOWN|TEST|null|true|Authorization:|Content-Type:|Accept:|X-Custom-Source:|"source"|"event_type"|"event_id"|"timestamp"|"organization_id"|"organization_code"|"organization_name"|"incident_id"|"incident_type"|"severity"|"title"|"status"|"threat_status"|"console_url"|"raw"|"schemaVersion"|"eventKey"|"data"|<[^>]+>)/g,
  )

  return (
    <span className="block py-0.5">
      {parts.map((part, index) => {
        if (!part) return null
        if (part === "WEBHOOK_TEST" || part === "GOOGLE_SECOPS_SOAR_V1") {
          return (
            <span key={index} className="font-semibold text-emerald-400">
              {part}
            </span>
          )
        }
        if (part === "Authorization:" || part === "Content-Type:" || part === "Accept:" || part === "X-Custom-Source:") {
          return (
            <span key={index} className="font-semibold text-sky-400">
              {part}
            </span>
          )
        }
        if (part === "CyberCube Console") {
          return (
            <span key={index} className="text-cyan-300">
              {part}
            </span>
          )
        }
        if (part === "UNKNOWN" || part === "TEST" || part === "true") {
          return (
            <span key={index} className="text-emerald-300">
              {part}
            </span>
          )
        }
        if (part === "null") {
          return (
            <span key={index} className="text-slate-400">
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

function DocumentationCodeSnippet({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)

  const copySnippet = async () => {
    await navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-slate-950/40 p-4">
      <code
        className="min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap text-[13px] leading-6 text-slate-100"
        style={{ fontFamily: CODE_FONT_STACK }}
      >
        {value.split("\n").map((line, index) => (
          <HighlightedDocumentationCodeLine key={`google-soar-${index}`} line={line} />
        ))}
      </code>
      <Button size="sm" variant="outline" className="shrink-0" onClick={copySnippet}>
        {copied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  )
}

function GoogleSecOpsSoarDocumentation() {
  const headersExample = `Content-Type: application/json
Accept: application/json
Authorization: Bearer <YOUR_TOKEN>
X-Custom-Source: <SOURCE>`

  const validationExample = `WEBHOOK_TEST
GOOGLE_SECOPS_SOAR_V1`

  const payloadExample = `{
  "source": "CyberCube Console",
  "event_type": "WEBHOOK_TEST",
  "event_id": "<event-id>",
  "timestamp": "2026-05-24T10:00:00Z",
  "organization_id": "<organization-id>",
  "organization_code": "<organization-code>",
  "organization_name": "Example Organization",
  "incident_id": "webhook-test",
  "incident_type": "TEST",
  "severity": "UNKNOWN",
  "title": "webhook-test",
  "status": null,
  "threat_status": null,
  "console_url": "/integrations/webhook-test",
  "raw": {
    "schemaVersion": "1.0",
    "eventKey": "WEBHOOK_TEST",
    "data": {
      "test": true
    }
  }
}`

  return (
    <Card className="border border-border bg-card/70">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="bg-primary/15 text-primary">
            Google SecOps SOAR
          </Badge>
          <CardTitle>Dedicated SOAR Mapping</CardTitle>
        </div>
        <CardDescription>
          Configure a Google SecOps SOAR HTTP ingestion endpoint and validate that CyberCube Console can deliver
          supported events to it.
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
              Select the organization, choose Google SecOps SOAR, paste the HTTPS ingestion URL from Google SecOps, and
              keep the destination enabled when it is ready to receive events.
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>2</Badge>
              <h3 className="text-sm font-semibold">Configure Auth and Headers</h3>
              <Badge variant="secondary" className="bg-primary/15 text-primary">
                Security
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              If the Google endpoint requires a token or custom header, add it during setup. CyberCube Console sends
              JSON requests and applies configured bearer tokens or custom headers during delivery.
            </p>
            <DocumentationCodeSnippet value={headersExample} />
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-primary/40 bg-primary/5 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>3</Badge>
            <h3 className="text-sm font-semibold">Validate With Test Event</h3>
            <Badge variant="secondary" className="bg-primary/15 text-primary">
              Test
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            After saving the destination, send a test event to confirm that the Google SecOps endpoint accepts the URL,
            authentication, headers, and payload shape. Test delivery creates a webhook delivery job and records the HTTP
            result in delivery logs.
          </p>
          <DocumentationCodeSnippet value={validationExample} />
        </div>

        <div className="space-y-3 rounded-xl border border-border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>4</Badge>
            <h3 className="text-sm font-semibold">SOAR Payload Shape</h3>
            <Badge variant="secondary" className="bg-primary/15 text-primary">
              Mapping
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Google SecOps SOAR receives a flattened event object for ingestion, with the original CyberCube event kept
            under <code className="rounded bg-muted px-1.5 py-0.5">raw</code> for troubleshooting and enrichment.
          </p>
          <DocumentationCodeSnippet value={payloadExample} />
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-xl border border-border p-4">
            <p className="text-sm font-semibold">Events</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Subscribe to the event types Google SecOps should ingest, such as test, incident, or leak events.
            </p>
          </div>
          <div className="rounded-xl border border-border p-4">
            <p className="text-sm font-semibold">Retries</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Failed deliveries are recorded with HTTP status and error details, then retried when the backend marks the
              response as retryable.
            </p>
          </div>
          <div className="rounded-xl border border-border p-4">
            <p className="text-sm font-semibold">Monitoring</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Use delivery logs and internal delivery logs to review status, attempt count, response snippets, and last
              failure timestamps.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function IntegrationsApiDocumentationPage() {
  const [activeTab, setActiveTab] = useState<DocumentationTabId>("taxii")

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            <h1 className="text-3xl font-bold">API Documentation</h1>
          </div>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Reference material for configuring available integrations, validating delivery, and planning locked
            integration workflows.
          </p>
        </div>
        <Button variant="outline" className="bg-transparent" asChild>
          <Link href="/global-settings/integrations">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Integrations
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3" role="tablist" aria-label="API documentation sections">
        {documentationTabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={cn(
                "rounded-xl border border-border bg-card/70 py-6 text-left text-card-foreground shadow-sm transition-colors hover:border-primary/40 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                isActive && "border-primary/50 bg-primary/5",
              )}
              onClick={() => setActiveTab(tab.id)}
            >
              <CardHeader>
                <div className="flex items-center gap-2">
                  {Icon ? <Icon className="h-4 w-4 text-muted-foreground" /> : null}
                  <CardTitle className="text-base">{tab.title}</CardTitle>
                </div>
                <CardDescription>{tab.description}</CardDescription>
              </CardHeader>
            </button>
          )
        })}
      </div>

      {activeTab === "taxii" ? <CubeIntelTaxiiUsageGuide /> : null}

      {activeTab === "webhooks" ? <CubeXWebhookUsageGuide /> : null}

      {activeTab === "google-soar" ? <GoogleSecOpsSoarDocumentation /> : null}

    </div>
  )
}
