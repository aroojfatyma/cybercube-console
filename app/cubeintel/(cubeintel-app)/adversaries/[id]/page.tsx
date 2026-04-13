"use client"

import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CubeIntelPageHeader } from "@/components/cubeintel-page-header"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const adversaryProfiles = {
  crimsonlock: {
    name: "CrimsonLock",
    summary: "Ransomware group focused on financial services and healthcare.",
    claims: [
      { id: "claim-221", title: "Ransomware claim on Northbridge Bank", category: "Ransomware", date: "2025-02-18" },
      { id: "claim-219", title: "Data leak threat posted", category: "Extortion", date: "2025-02-12" },
    ],
  },
  silverfox: {
    name: "SilverFox",
    summary: "Phishing collective targeting fintech and customer support workflows.",
    claims: [
      { id: "claim-228", title: "Phishing kit advertised", category: "Phishing", date: "2025-02-17" },
      { id: "claim-224", title: "Clone login portal campaign", category: "Impersonation", date: "2025-02-10" },
    ],
  },
  ghostmarket: {
    name: "GhostMarket",
    summary: "Dark web marketplace for leaked credentials and stealer logs.",
    claims: [
      { id: "claim-233", title: "Credential drop listing", category: "Data Exposure", date: "2025-02-15" },
    ],
  },
} as const

export default function AdversaryProfilePage({ params }: { params: { id: string } }) {
  const profile = adversaryProfiles[params.id as keyof typeof adversaryProfiles]

  if (!profile) {
    return (
      <div className="space-y-6">
        <CubeIntelPageHeader title="Adversary Profile" description="Adversary record not found." />
        <Button asChild variant="outline" className="bg-transparent">
          <Link href="/cubeintel/adversaries">Back to Directory</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title={profile.name}
        description={profile.summary}
        actions={
          <Button asChild size="sm" variant="outline" className="bg-transparent">
            <Link href="/cubeintel/adversary-claims">View All Claims</Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-2">
            <Badge variant="secondary">Associated Claims</Badge>
          </div>
          <div className="mt-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Claim Title</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profile.claims.map((claim) => (
                  <TableRow key={claim.id}>
                    <TableCell className="max-w-[320px] whitespace-normal">{claim.title}</TableCell>
                    <TableCell>{claim.category}</TableCell>
                    <TableCell>{claim.date}</TableCell>
                    <TableCell>
                      <Button asChild size="sm" variant="outline" className="bg-transparent">
                        <Link href={`/cubeintel/adversary-claims/${claim.id}`}>View Claim</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
