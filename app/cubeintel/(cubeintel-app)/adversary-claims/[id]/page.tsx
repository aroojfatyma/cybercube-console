"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/components/ui/use-toast"

const claims = [
  {
    id: "claim-221",
    title: "Ransomware gang claims data leak from regional bank",
    category: "Ransomware",
    threatActor: "CrimsonLock",
    victim: "Northbridge Bank",
    date: "2025-02-18",
    summary:
      "Actor claims exfiltration of customer data and internal documents. Leak site lists 42GB of data.",
    attribution: "Moderate confidence based on infrastructure overlap.",
    screenshots: ["/placeholder.jpg"],
  },
]

const reportSections = [
  "Executive Summary",
  "Technical Details",
  "Impact Analysis",
  "Timeline",
  "Attribution (if exists)",
]

export default function ClaimDetailsPage({ params }: { params: { id: string } }) {
  const { toast } = useToast()
  const [showSummary, setShowSummary] = useState(false)
  const claim = useMemo(() => claims.find((item) => item.id === params.id) ?? claims[0], [params.id])

  const downloadReport = () => {
    const blob = new Blob([`AI Report for ${claim.title}`], { type: "application/pdf" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `${claim.id}-ai-report.pdf`
    anchor.click()
    URL.revokeObjectURL(url)
    toast({ title: "AI Report generated", description: "PDF downloaded and attached to claim history." })
  }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Claim Details"
        description="Single source of truth for adversary claim evidence."
        actions={
          <>
            <Dialog open={showSummary} onOpenChange={setShowSummary}>
              <DialogTrigger asChild>
                <Button size="sm">Generate AI Report</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Generate AI Report</DialogTitle>
                  <DialogDescription>Select the sections to include.</DialogDescription>
                </DialogHeader>
                <div className="space-y-2 text-sm text-muted-foreground">
                  {reportSections.map((section) => (
                    <div key={section} className="flex items-center justify-between rounded-md border border-border p-2">
                      <span>{section}</span>
                      <Badge variant="outline">Included</Badge>
                    </div>
                  ))}
                </div>
                <DialogFooter>
                  <Button onClick={downloadReport}>Generate PDF</Button>
                  <Button variant="outline" className="bg-transparent" onClick={() => setShowSummary(false)}>
                    Cancel
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Button asChild size="sm" variant="outline" className="bg-transparent">
              <Link href={`/cubeintel/adversary-claims/${claim.id}/edit`}>Edit Claim</Link>
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="outline" className="bg-transparent text-destructive">
                  Delete Claim
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Claim</AlertDialogTitle>
                  <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction>Confirm Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        }
      />

      <Card>
        <CardContent className="space-y-4 pt-6 text-sm text-muted-foreground">
          <div>
            <h2 className="text-lg font-semibold text-foreground">{claim.title}</h2>
            <p className="mt-1">{claim.summary}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{claim.category}</Badge>
            <Badge variant="outline">Actor: {claim.threatActor}</Badge>
            <Badge variant="outline">Victim: {claim.victim}</Badge>
            <Badge variant="outline">{claim.date}</Badge>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Attribution</p>
            <p>{claim.attribution}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <h3 className="text-sm font-semibold">Screenshots</h3>
          <div className="flex flex-wrap gap-3">
            {claim.screenshots.map((src, index) => (
              <Dialog key={`${claim.id}-shot-${index}`}>
                <DialogTrigger asChild>
                  <button type="button" className="overflow-hidden rounded-lg border border-border">
                    <img src={src} alt="Claim screenshot thumbnail" className="h-24 w-36 object-cover" />
                  </button>
                </DialogTrigger>
                <DialogContent className="max-w-3xl">
                  <DialogHeader>
                    <DialogTitle>Screenshot</DialogTitle>
                  </DialogHeader>
                  <img src={src} alt="Full size screenshot" className="w-full rounded-lg object-cover" />
                </DialogContent>
              </Dialog>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
