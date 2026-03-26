"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/components/ui/use-toast"

const sigmaRule = {
  id: "SIG-1021",
  title: "Suspicious PowerShell Encoded Command",
  status: "Active",
  mitre: ["T1059", "T1086"],
  description: "Detects encoded PowerShell command execution.",
  detection: "selection: CommandLine|contains: -enc",
  yaml: `title: Suspicious PowerShell Encoded Command
id: SIG-1021
status: stable
logsource:
  product: windows
  service: powershell
detection:
  selection:
    CommandLine|contains: '-enc'
  condition: selection`,
}

export default function SigmaRuleDetailPage() {
  const { toast } = useToast()
  const [copied, setCopied] = useState(false)

  const copyYaml = async () => {
    await navigator.clipboard.writeText(sigmaRule.yaml)
    setCopied(true)
    toast({ title: "Copied", description: "Sigma rule copied to clipboard." })
  }

  const downloadYaml = () => {
    const blob = new Blob([sigmaRule.yaml], { type: "text/yaml" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `${sigmaRule.id}.yml`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader title={sigmaRule.title} description={`Rule ${sigmaRule.id}`} />

      <Card>
        <CardContent className="space-y-4 pt-6 text-sm text-muted-foreground">
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{sigmaRule.status}</Badge>
            {sigmaRule.mitre.map((tag) => (
              <Badge key={tag} variant="outline">
                MITRE {tag}
              </Badge>
            ))}
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide">Description</p>
            <p>{sigmaRule.description}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide">Detection Logic</p>
            <p>{sigmaRule.detection}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide">Full YAML</p>
            <pre className="mt-2 rounded-lg border border-border bg-muted/20 p-4 text-xs text-foreground">
              {sigmaRule.yaml}
            </pre>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" className="bg-transparent" onClick={copyYaml}>
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button size="sm" variant="outline" className="bg-transparent" onClick={downloadYaml}>
                Download
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
