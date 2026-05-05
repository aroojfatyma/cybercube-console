"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

export default function IntegrationsPage() {
  const [copied, setCopied] = useState(false)
  const [appOrigin, setAppOrigin] = useState("")

  useEffect(() => {
    setAppOrigin(window.location.origin)
  }, [])

  const sampleCode = useMemo(() => {
    const baseUrl = appOrigin || "https://<your-console-domain>"
    return `GET ${baseUrl}/taxii2/collections/
Authorization: Bearer YOUR_TAXII_KEY
Accept: application/taxii+json;version=2.1

GET ${baseUrl}/taxii2/collections/<collection-id>/objects/?limit=100
Authorization: Bearer YOUR_TAXII_KEY
Accept: application/taxii+json;version=2.1`
  }, [appOrigin])

  const handleCopy = async () => {
    await navigator.clipboard.writeText(sampleCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Integrations (TAXII / STIX)"
        description="Use a TAXII API key to connect external CTI collectors and SIEM tools."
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
