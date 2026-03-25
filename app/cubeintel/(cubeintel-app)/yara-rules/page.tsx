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

const yaraRules = [
  {
    id: "YARA-220",
    title: "Credential Stealer Artifact",
    status: "Active",
    updated: "2025-02-11",
  },
  {
    id: "YARA-228",
    title: "Ransomware Encryptor Variant",
    status: "Active",
    updated: "2025-02-02",
  },
]

export default function YaraRulesPage() {
  return (
    <div className="space-y-6">
      <CubeIntelPageHeader title="YARA Rules" description="Malware detection logic and signatures." />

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
              {yaraRules.map((rule) => (
                <TableRow key={rule.id}>
                  <TableCell className="font-mono text-xs">{rule.id}</TableCell>
                  <TableCell className="max-w-[320px] whitespace-normal">{rule.title}</TableCell>
                  <TableCell>{rule.status}</TableCell>
                  <TableCell>{rule.updated}</TableCell>
                  <TableCell>
                    <Button asChild size="sm" variant="outline" className="bg-transparent">
                      <Link href={`/cubeintel/yara-rules/${rule.id}`}>View</Link>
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
