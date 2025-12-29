"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const iocs = [
  {
    id: "ioc-221",
    value: "hxxp://malicious-login[.]com",
    type: "URL",
    firstSeen: "2025-02-15",
    lastSeen: "2025-02-18",
    actors: "SilverFox",
    confidence: "High",
    tags: ["phishing", "credential-harvest"],
  },
  {
    id: "ioc-228",
    value: "185.199.110.153",
    type: "IP",
    firstSeen: "2025-02-10",
    lastSeen: "2025-02-16",
    actors: "CrimsonLock",
    confidence: "Medium",
    tags: ["c2", "ransomware"],
  },
]

const downloadStix = (value: string) => {
  const blob = new Blob([`STIX bundle for ${value}`], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = "indicator.stix.json"
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function IndicatorsPage() {
  const [selected, setSelected] = useState(iocs[0])
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Indicators of Compromise"
        description="Curated indicators with context, confidence, and attribution."
      />

      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Indicator</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>First Seen</TableHead>
                <TableHead>Last Seen</TableHead>
                <TableHead>Confidence</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {iocs.map((ioc) => (
                <TableRow key={ioc.id}>
                  <TableCell className="max-w-[260px] whitespace-normal font-mono text-xs">{ioc.value}</TableCell>
                  <TableCell>{ioc.type}</TableCell>
                  <TableCell>{ioc.firstSeen}</TableCell>
                  <TableCell>{ioc.lastSeen}</TableCell>
                  <TableCell>{ioc.confidence}</TableCell>
                  <TableCell className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="bg-transparent"
                      onClick={() => {
                        setSelected(ioc)
                        setDrawerOpen(true)
                      }}
                    >
                      View
                    </Button>
                    <Button size="sm" variant="outline" className="bg-transparent" onClick={() => downloadStix(ioc.value)}>
                      Export (STIX)
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="w-full max-w-lg">
          <SheetHeader>
            <SheetTitle>Indicator Details</SheetTitle>
          </SheetHeader>
          <div className="mt-4 space-y-3 text-sm text-muted-foreground">
            <div>
              <p className="text-xs uppercase tracking-wide">Indicator Value</p>
              <p className="font-mono text-xs text-foreground">{selected.value}</p>
            </div>
            <div className="grid gap-2 md:grid-cols-2">
              <div>
                <p className="text-xs uppercase tracking-wide">Type</p>
                <p>{selected.type}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide">Confidence</p>
                <p>{selected.confidence}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide">First Seen</p>
                <p>{selected.firstSeen}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide">Last Seen</p>
                <p>{selected.lastSeen}</p>
              </div>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide">Threat Actors</p>
              <p>{selected.actors}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide">Tags</p>
              <p>{selected.tags.join(", ")}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide">STIX Preview</p>
              <pre className="mt-2 rounded-lg border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
{`{
  "type": "indicator",
  "pattern": "${selected.value}",
  "labels": ${JSON.stringify(selected.tags)}
}`}
              </pre>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
