"use client"

import Link from "next/link"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { CubeIntelManageClaimsGuard } from "@/components/cubeintel/cubeintel-permission-guard"

export default function EditClaimPage({ params }: { params: { id: string } }) {
  const { toast } = useToast()
  const [title, setTitle] = useState("Ransomware gang claims data leak from regional bank")
  const [category, setCategory] = useState("Ransomware")
  const [actor, setActor] = useState("CrimsonLock")
  const [victim, setVictim] = useState("Northbridge Bank")
  const [summary, setSummary] = useState(
    "Actor claims exfiltration of customer data and internal documents. Leak site lists 42GB of data.",
  )

  const handleSave = () => {
    toast({ title: "Claim updated", description: "Changes saved successfully." })
  }

  return (
    <CubeIntelManageClaimsGuard>
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Edit Claim"
        description="All fields are editable."
        actions={
          <>
            <Button size="sm" onClick={handleSave}>
              Save
            </Button>
            <Button asChild size="sm" variant="outline" className="bg-transparent">
              <Link href={`/cubeintel/adversary-claims/${params.id}`}>Cancel</Link>
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground">Title</label>
              <Input value={title} onChange={(event) => setTitle(event.target.value)} />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground">Category</label>
              <Input value={category} onChange={(event) => setCategory(event.target.value)} />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground">Threat Actor</label>
              <Input value={actor} onChange={(event) => setActor(event.target.value)} />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground">Victim</label>
              <Input value={victim} onChange={(event) => setVictim(event.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold text-muted-foreground">Summary</label>
            <Textarea value={summary} onChange={(event) => setSummary(event.target.value)} rows={5} />
          </div>
        </CardContent>
      </Card>
    </div>
    </CubeIntelManageClaimsGuard>
  )
}
