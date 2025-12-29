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

const cves = [
  {
    id: "CVE-2025-21901",
    title: "RCE in enterprise file transfer appliance",
    severity: "Critical",
    epss: "0.82",
    published: "2025-02-14",
  },
  {
    id: "CVE-2025-21888",
    title: "Privilege escalation in identity provider",
    severity: "High",
    epss: "0.64",
    published: "2025-02-12",
  },
]

export default function CveListPage() {
  return (
    <div className="space-y-6">
      <CubeIntelPageHeader title="CVE Intelligence" description="Prioritized vulnerabilities with exploitability scoring." />

      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>CVE</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>EPSS</TableHead>
                <TableHead>Published</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cves.map((cve) => (
                <TableRow key={cve.id}>
                  <TableCell className="font-mono text-xs">{cve.id}</TableCell>
                  <TableCell className="max-w-[320px] whitespace-normal">{cve.title}</TableCell>
                  <TableCell>{cve.severity}</TableCell>
                  <TableCell>{cve.epss}</TableCell>
                  <TableCell>{cve.published}</TableCell>
                  <TableCell>
                    <Button asChild size="sm" variant="outline" className="bg-transparent">
                      <Link href={`/cubeintel/cve/${cve.id}`}>View</Link>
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
