"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/components/ui/use-toast"

const yaraRule = {
  id: "YARA-220",
  title: "Credential Stealer Artifact",
  status: "Active",
  description: "Detects stealer malware artifacts and credential harvesting strings.",
  strings: ["$s1 = \"passwords\" ascii", "$s2 = \"cookies\" ascii", "$s3 = \"wallet\" ascii"],
  condition: "any of them",
  rule: `rule Credential_Stealer_Artifact {
  meta:
    author = "CyberCube CTI"
  strings:
    $s1 = "passwords" ascii
    $s2 = "cookies" ascii
    $s3 = "wallet" ascii
  condition:
    any of them
}`,
}

export default function YaraRuleDetailPage() {
  const { toast } = useToast()
  const [copied, setCopied] = useState(false)

  const copyRule = async () => {
    await navigator.clipboard.writeText(yaraRule.rule)
    setCopied(true)
    toast({ title: "Copied", description: "YARA rule copied to clipboard." })
  }

  const downloadRule = () => {
    const blob = new Blob([yaraRule.rule], { type: "text/plain" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `${yaraRule.id}.yar`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader title={yaraRule.title} description={`Rule ${yaraRule.id}`} />

      <Card>
        <CardContent className="space-y-4 pt-6 text-sm text-muted-foreground">
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{yaraRule.status}</Badge>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide">Description</p>
            <p>{yaraRule.description}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide">Strings</p>
            <ul className="list-disc pl-5">
              {yaraRule.strings.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide">Condition</p>
            <p>{yaraRule.condition}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide">Full Rule</p>
            <pre className="mt-2 rounded-lg border border-border bg-muted/20 p-4 text-xs text-foreground">
              {yaraRule.rule}
            </pre>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" className="bg-transparent" onClick={copyRule}>
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button size="sm" variant="outline" className="bg-transparent" onClick={downloadRule}>
                Download
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
