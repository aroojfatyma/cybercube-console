"use client"

import { useEffect, useMemo, useState } from "react"
import { Check, Copy } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

type CopyTarget = "discovery" | "initial" | "incremental" | "headers" | null

const CODE_FONT_STACK =
  '"JetBrains Mono", "Fira Code", "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace'

function HighlightedCodeLine({ line }: { line: string }) {
  const parts = line.split(/(GET|Authorization:|Accept:|<[^>]+>|[?&][A-Za-z_]+=|=1000|=2026-05-07T10:00:00Z)/g)

  return (
    <span className="block py-0.5">
      {parts.map((part, index) => {
        if (!part) return null
        if (part === "GET") {
          return (
            <span key={index} className="mr-2 font-semibold text-emerald-400">
              {part}
            </span>
          )
        }
        if (part === "Authorization:" || part === "Accept:") {
          return (
            <span key={index} className="font-semibold text-sky-400">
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
        if (/^[?&][A-Za-z_]+=$/.test(part)) {
          return (
            <span key={index} className="text-violet-300">
              {part}
            </span>
          )
        }
        if (part === "=1000" || part === "=2026-05-07T10:00:00Z") {
          return (
            <span key={index} className="text-cyan-300">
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

export function CubeIntelTaxiiUsageGuide() {
  const [appOrigin, setAppOrigin] = useState("")
  const [copied, setCopied] = useState<CopyTarget>(null)

  useEffect(() => {
    // The displayed examples should use the browser origin once mounted.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAppOrigin(window.location.origin)
  }, [])

  const baseUrl = appOrigin || "https://<your-console-domain>"
  const examples = useMemo(
    () => ({
      discovery: `GET ${baseUrl}/taxii2/
GET ${baseUrl}/taxii2/collections/`,
      initial: `GET ${baseUrl}/taxii2/collections/<collection-id>/objects/?limit=1000`,
      incremental: `GET ${baseUrl}/taxii2/collections/<collection-id>/objects/?limit=1000&added_after=2026-05-07T10:00:00Z`,
      headers: `Authorization: Bearer <YOUR_TAXII_KEY>
Accept: application/taxii+json;version=2.1`,
    }),
    [baseUrl],
  )

  const copySnippet = async (target: Exclude<CopyTarget, null>, value: string) => {
    await navigator.clipboard.writeText(value)
    setCopied(target)
    setTimeout(() => setCopied(null), 2000)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>TAXII Usage</CardTitle>
        <CardDescription>
          Integrate CyberCube TAXII feeds with any TAXII 2.1 compatible CTI collector or SIEM.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3 rounded-xl border border-border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>1</Badge>
            <h3 className="text-sm font-semibold">Discover API Root and Collections</h3>
            <Badge variant="secondary" className="bg-primary/15 text-primary">
              Setup
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Start here to confirm the TAXII API root and see which collections your key can read.
          </p>
          <CodeSnippet value={examples.discovery} copyTarget="discovery" copied={copied} onCopy={copySnippet} />
        </div>

        <div className="space-y-3 rounded-xl border border-border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>2</Badge>
            <h3 className="text-sm font-semibold">Initial Sync</h3>
            <Badge variant="secondary" className="bg-primary/15 text-primary">
              One-time
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Retrieve all available indicators from a selected collection. Continue using the returned pagination cursor
            until the response says there are no more objects.
          </p>
          <CodeSnippet value={examples.initial} copyTarget="initial" copied={copied} onCopy={copySnippet} />
        </div>

        <div className="space-y-3 rounded-xl border border-primary/40 bg-primary/5 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>3</Badge>
            <h3 className="text-sm font-semibold">Incremental Sync</h3>
            <Badge variant="secondary" className="bg-primary/15 text-primary">
              Ongoing
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            After the initial sync, poll with <span className="font-mono text-foreground">added_after</span> to retrieve
            indicators added to the TAXII collection after your last successful sync timestamp.
          </p>
          <CodeSnippet value={examples.incremental} copyTarget="incremental" copied={copied} onCopy={copySnippet} />
          <div className="grid gap-3 text-xs text-muted-foreground md:grid-cols-3">
            <div className="rounded-lg border border-border bg-background/40 p-3">
              <p className="font-medium text-foreground">Polling</p>
              <p>Every 15, 30, or 60 minutes.</p>
            </div>
            <div className="rounded-lg border border-border bg-background/40 p-3">
              <p className="font-medium text-foreground">Timestamp</p>
              <p>Use UTC ISO 8601, for example 2026-05-07T10:00:00Z.</p>
            </div>
            <div className="rounded-lg border border-border bg-background/40 p-3">
              <p className="font-medium text-foreground">Limit</p>
              <p>Use limit=1000 and follow pagination for large feeds.</p>
            </div>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border text-xs text-muted-foreground">
              H
            </span>
            <h3 className="text-sm font-semibold">Required Request Headers</h3>
          </div>
          <CodeSnippet value={examples.headers} copyTarget="headers" copied={copied} onCopy={copySnippet} />
        </div>
      </CardContent>
    </Card>
  )
}
