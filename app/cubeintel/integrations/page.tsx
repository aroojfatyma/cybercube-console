"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

const sampleCode = `POST https://taxii.cybercube.local/collections
Authorization: Bearer YOUR_TOKEN
Content-Type: application/taxii+json

{
  "type": "collection",
  "title": "Threat Intel Feed"
}`

export default function IntegrationsPage() {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    await navigator.clipboard.writeText(sampleCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Integrations (TAXII / STIX)"
        description="Use the code snippet below to connect external collectors."
      />

      <Card>
        <CardContent className="space-y-4 pt-6">
          <pre className="rounded-lg border border-border bg-muted/20 p-4 text-xs text-foreground">{sampleCode}</pre>
          <TooltipProvider>
            <Tooltip open={copied}>
              <TooltipTrigger asChild>
                <Button size="sm" onClick={handleCopy}>
                  Copy Code
                </Button>
              </TooltipTrigger>
              <TooltipContent>Copied</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardContent>
      </Card>
    </div>
  )
}
