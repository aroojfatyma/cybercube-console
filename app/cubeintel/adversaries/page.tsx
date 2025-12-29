"use client"

import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"

const adversaries = [
  {
    id: "crimsonlock",
    name: "CrimsonLock",
    focus: "Ransomware",
    region: "Eastern Europe",
    activity: "Active",
  },
  {
    id: "silverfox",
    name: "SilverFox",
    focus: "Phishing & Social Engineering",
    region: "Global",
    activity: "Active",
  },
  {
    id: "ghostmarket",
    name: "GhostMarket",
    focus: "Credential Markets",
    region: "Dark Web",
    activity: "Monitoring",
  },
]

export default function AdversaryDirectoryPage() {
  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Adversary Profiles"
        description="Directory of tracked threat actors with focus areas and activity status."
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {adversaries.map((actor) => (
          <Link key={actor.id} href={`/cubeintel/adversaries/${actor.id}`} className="block">
            <Card className="h-full transition hover:border-primary/40 hover:shadow-md">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{actor.name}</CardTitle>
                  <Badge variant="outline">{actor.activity}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p>Focus: {actor.focus}</p>
                <p>Primary Region: {actor.region}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
