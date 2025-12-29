"use client"

import Link from "next/link"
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

const claims = [
  {
    id: "claim-221",
    title: "Ransomware gang claims data leak from regional bank",
    category: "Ransomware",
    actor: "CrimsonLock",
    victim: "Northbridge Bank",
    date: "2025-02-18",
  },
  {
    id: "claim-228",
    title: "Phishing kit advertised targeting fintech customers",
    category: "Phishing",
    actor: "SilverFox",
    victim: "Apex Fintech",
    date: "2025-02-17",
  },
  {
    id: "claim-233",
    title: "Leaked credentials marketplace post",
    category: "Data Exposure",
    actor: "GhostMarket",
    victim: "Veridian SaaS",
    date: "2025-02-15",
  },
]

export default function AdversaryClaimsPage() {
  return (
    <div className="space-y-6">
      <CubeIntelPageHeader
        title="Adversary Claims"
        description="All adversary claims with attribution, victims, and timelines."
      />

      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Threat Actor</TableHead>
                <TableHead>Victim</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {claims.map((claim) => (
                <TableRow key={claim.id}>
                  <TableCell className="max-w-[320px] whitespace-normal">{claim.title}</TableCell>
                  <TableCell>{claim.category}</TableCell>
                  <TableCell>{claim.actor}</TableCell>
                  <TableCell>{claim.victim}</TableCell>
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
        </CardContent>
      </Card>
    </div>
  )
}
