"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"

export default function RulesLabPage() {
  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Rules Lab"
        description="Manage detection logic for Sigma and YARA rule sets."
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 pt-6">
            <h2 className="text-lg font-semibold">Sigma Rules</h2>
            <p className="text-sm text-muted-foreground">
              Investigative detection logic for SIEM pipelines with MITRE tagging and YAML source.
            </p>
            <Button asChild size="sm" variant="outline" className="bg-transparent">
              <Link href="/cubeintel/sigma-rules">View Sigma Rules</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-3 pt-6">
            <h2 className="text-lg font-semibold">YARA Rules</h2>
            <p className="text-sm text-muted-foreground">
              Malware detection logic with strings, conditions, and downloadable rule files.
            </p>
            <Button asChild size="sm" variant="outline" className="bg-transparent">
              <Link href="/cubeintel/yara-rules">View YARA Rules</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
