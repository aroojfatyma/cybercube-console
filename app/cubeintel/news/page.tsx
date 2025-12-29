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

const newsItems = [
  {
    id: "news-901",
    title: "Global phishing surge targets financial services",
    source: "ThreatWire",
    date: "2025-02-18",
  },
  {
    id: "news-902",
    title: "Ransomware crews shift to data theft extortion",
    source: "Security Daily",
    date: "2025-02-16",
  },
]

export default function NewsIntelligencePage() {
  return (
    <div className="space-y-6">
      <CubeIntelPageHeader title="News Intelligence" description="Curated CTI news, advisories, and analysis." />

      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {newsItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="max-w-[320px] whitespace-normal">{item.title}</TableCell>
                  <TableCell>{item.source}</TableCell>
                  <TableCell>{item.date}</TableCell>
                  <TableCell>
                    <Button asChild size="sm" variant="outline" className="bg-transparent">
                      <Link href={`/cubeintel/news/${item.id}`}>Read News</Link>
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
