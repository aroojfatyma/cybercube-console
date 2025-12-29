"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Clock, Download, ShieldCheck } from "lucide-react"

const providers = [
  { name: "GoDaddy", active: 45, rate: "89%", response: "12h" },
  { name: "Cloudflare", active: 28, rate: "93%", response: "8h" },
  { name: "Namecheap", active: 19, rate: "84%", response: "16h" },
]

const requests = [
  {
    id: "REQ-2201",
    url: "https://fake-support-login.com",
    provider: "GoDaddy",
    status: "In Review",
    submitted: "2025-09-21",
    response: "2025-09-22",
    sla: "On Track",
  },
  {
    id: "REQ-2208",
    url: "https://brand-verify-help.net",
    provider: "Cloudflare",
    status: "Acknowledged",
    submitted: "2025-09-20",
    response: "Pending",
    sla: "At Risk",
  },
  {
    id: "REQ-2214",
    url: "https://secure-brand-portal.io",
    provider: "Namecheap",
    status: "Submitted",
    submitted: "2025-09-20",
    response: "Pending",
    sla: "On Track",
  },
]

export default function MitigationHubPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold text-balance">Mitigation Hub</h1>
        <Badge variant="secondary">Takedown Requests</Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        {[
          { label: "Total Requests", value: "92" },
          { label: "In Progress", value: "47" },
          { label: "Completed", value: "38" },
          { label: "Response Rate", value: "88%" },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="space-y-1">
              <CardTitle className="text-sm text-muted-foreground">{stat.label}</CardTitle>
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {providers.map((provider) => (
          <Card key={provider.name}>
            <CardHeader>
              <CardTitle>{provider.name}</CardTitle>
              <CardDescription>Response rate {provider.rate}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>{provider.active} Active Requests</p>
              <p>Avg Response: {provider.response}</p>
              <Button size="sm" variant="outline" className="w-full bg-transparent">
                View Requests
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Open Requests</CardTitle>
            <CardDescription>Track takedowns across hosting providers.</CardDescription>
          </div>
          <Button size="sm">
            <ShieldCheck className="mr-2 h-4 w-4" />
            New Request
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Incident URL</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead>Response</TableHead>
                <TableHead>SLA</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((request) => (
                <TableRow key={request.id}>
                  <TableCell className="font-mono text-xs">{request.id}</TableCell>
                  <TableCell className="max-w-[220px] truncate">{request.url}</TableCell>
                  <TableCell>{request.provider}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{request.status}</Badge>
                  </TableCell>
                  <TableCell>{request.submitted}</TableCell>
                  <TableCell>{request.response}</TableCell>
                  <TableCell>
                    <Badge variant={request.sla === "At Risk" ? "destructive" : "secondary"}>{request.sla}</Badge>
                  </TableCell>
                  <TableCell className="flex items-center gap-2">
                    <Button size="sm" variant="outline" className="bg-transparent">
                      <Clock className="mr-2 h-4 w-4" />
                      Remind
                    </Button>
                    <Button size="sm" variant="ghost">
                      <Download className="h-4 w-4" />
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
