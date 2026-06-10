"use client"

import Link from "next/link"
import { ArrowLeft, BookOpen, Lock } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { CubeIntelTaxiiUsageGuide } from "@/components/cubeintel-taxii-usage-guide"
import { CubeXWebhookUsageGuide } from "@/components/cubex-webhook-usage-guide"

export default function IntegrationsApiDocumentationPage() {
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

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="border border-border bg-card/70">
          <CardHeader>
            <CardTitle className="text-base">TAXII 2.1</CardTitle>
            <CardDescription>Discover collections, sync objects, and configure required request headers.</CardDescription>
          </CardHeader>
        </Card>
        <Card className="border border-border bg-card/70">
          <CardHeader>
            <CardTitle className="text-base">Webhooks</CardTitle>
            <CardDescription>Create destinations, validate test delivery, and monitor activity.</CardDescription>
          </CardHeader>
        </Card>
        <Card className="border border-border bg-card/70">
          <CardHeader>
            <CardTitle className="text-base">Google SecOps SOAR</CardTitle>
            <CardDescription>Use the webhook flow with the dedicated SOAR payload mapping.</CardDescription>
          </CardHeader>
        </Card>
        <Card className="border border-border bg-card/70">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-base">Locked Integrations</CardTitle>
            </div>
            <CardDescription>Understand how unavailable integrations will fit into the same workflow.</CardDescription>
          </CardHeader>
        </Card>
      </div>

      <CubeIntelTaxiiUsageGuide />

      <CubeXWebhookUsageGuide />

      <Card className="border border-border bg-card/70">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="bg-primary/15 text-primary">
              Google SecOps SOAR
            </Badge>
            <CardTitle>Dedicated SOAR Mapping</CardTitle>
          </div>
          <CardDescription>
            Google SecOps SOAR uses the webhook delivery flow with a dedicated payload format for SOAR ingestion.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            Select the Google SecOps destination type during setup to apply the dedicated SOAR payload format. The
            destination still uses the same URL, authentication, event selection, testing, and delivery log workflow as
            generic webhooks.
          </p>
          <div className="rounded-lg border border-border bg-background/40 p-3 text-xs">
            Payload format: <code className="rounded bg-muted px-1.5 py-0.5">GOOGLE_SECOPS_SOAR_V1</code>
          </div>
        </CardContent>
      </Card>

      <Card className="border border-border bg-card/70">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="border-muted-foreground/30 bg-muted/40 text-muted-foreground">
              Locked
            </Badge>
            <CardTitle>Locked Integration Patterns</CardTitle>
          </div>
          <CardDescription>
            Locked integrations are visible for planning but cannot be configured until support, entitlements, or backend
            mappings are available.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            ServiceNow, Splunk SOAR, and other locked destinations will follow the same integration lifecycle: configure
            a destination, select events or alerts, validate delivery, and monitor operational logs.
          </p>
          <p>
            Use Generic Webhook when you need to forward selected events or alerts before a dedicated integration is
            unlocked.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
