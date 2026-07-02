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

const sigmaRules = [
  {
    id: "SIG-1021",
    title: "Suspicious PowerShell Encoded Command",
    status: "Active",
    updated: "2025-02-10",
  },
  {
    id: "SIG-1044",
    title: "Credential Dumping via LSASS Access",
    status: "Active",
    updated: "2025-02-05",
  },
]

export default function SigmaRulesPage() {
  return (
    <div className="space-y-6">
      <CubeIntelPageHeader title="Sigma Rules" description="Detection rules for SIEM ingestion and response." />

      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rule ID</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Updated</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sigmaRules.map((rule) => (
                <TableRow key={rule.id}>
                  <TableCell className="font-mono text-xs">{rule.id}</TableCell>
                  <TableCell className="max-w-[320px] whitespace-normal">{rule.title}</TableCell>
                  <TableCell>{rule.status}</TableCell>
                  <TableCell>{rule.updated}</TableCell>
                  <TableCell>
                    <Button asChild size="sm" variant="outline" className="bg-transparent">
                      <Link href={`/cubeintel/sigma-rules/${rule.id}`}>View</Link>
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
