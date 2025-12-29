"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, ShieldCheck } from "lucide-react"

const subscriptions = [
  {
    id: "SUB-1009",
    name: "Northwind Global",
    status: "Active",
    termStart: "2025-01-01",
    termEnd: "2025-12-31",
    orgs: 3,
    domains: 14,
    products: ["CubeSight", "CubeX", "CubeIntel"],
    seatUsed: 18,
    seatTotal: 25,
    creditsHealth: 86,
    orgNames: ["Northwind Holdings", "Northwind Health", "Northwind APAC"],
    domainList: ["northwind.com", "northwind.io", "northwindhealth.com"],
  },
  {
    id: "SUB-1004",
    name: "Blue Harbor Annual",
    status: "Draft",
    termStart: "2025-03-01",
    termEnd: "2026-02-28",
    orgs: 1,
    domains: 4,
    products: ["CubeSight", "CubeX"],
    seatUsed: 0,
    seatTotal: 12,
    creditsHealth: 62,
    orgNames: ["Blue Harbor Group"],
    domainList: ["blueharbor.io", "blueharborcare.com"],
  },
  {
    id: "SUB-0991",
    name: "Sable Health Enterprise",
    status: "Suspended",
    termStart: "2024-06-01",
    termEnd: "2025-05-31",
    orgs: 2,
    domains: 9,
    products: ["CubeX", "CubeIntel"],
    seatUsed: 7,
    seatTotal: 10,
    creditsHealth: 28,
    orgNames: ["Sable Health", "Sable Labs"],
    domainList: ["sablehealth.org", "sablelabs.com"],
  },
]

const statusVariant = (status: string) => {
  if (status === "Active") return "default"
  if (status === "Draft") return "secondary"
  if (status === "Suspended") return "destructive"
  if (status === "Expired" || status === "Closed") return "outline"
  return "outline"
}

const healthLabel = (value: number) => {
  if (value >= 75) return "Healthy"
  if (value >= 45) return "Watch"
  return "Critical"
}

const healthClass = (value: number) => {
  if (value >= 75) return "text-emerald-500"
  if (value >= 45) return "text-amber-400"
  return "text-destructive"
}

export default function GlobalSubscriptionsPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("All")

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return subscriptions.filter((sub) => {
      const matchesQuery =
        !query ||
        sub.name.toLowerCase().includes(query) ||
        sub.id.toLowerCase().includes(query) ||
        sub.orgNames.some((org) => org.toLowerCase().includes(query)) ||
        sub.domainList.some((domain) => domain.toLowerCase().includes(query))
      const matchesStatus = statusFilter === "All" || sub.status === statusFilter
      return matchesQuery && matchesStatus
    })
  }, [searchQuery, statusFilter])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-5 w-5" />
          <div>
            <h1 className="text-3xl font-bold">Subscriptions</h1>
            <p className="text-sm text-muted-foreground">Commercial scope, entitlements, and credit coverage.</p>
          </div>
        </div>
        <Button asChild>
          <Link href="/global-settings/subscriptions/new">Create Subscription</Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Subscription Registry</CardTitle>
            <p className="text-sm text-muted-foreground">
              Search active contracts, draft builds, and suspended agreements.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search by subscription name, org, domain"
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-[180px]">
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                {["All", "Draft", "Active", "Expired", "Suspended", "Closed"].map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border bg-card/60">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subscription Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Term</TableHead>
                  <TableHead>Orgs</TableHead>
                  <TableHead>Domains</TableHead>
                  <TableHead>Enabled Products</TableHead>
                  <TableHead>Seat Usage</TableHead>
                  <TableHead>Credits Health</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((sub) => (
                  <TableRow key={sub.id} className="text-sm">
                    <TableCell>
                      <div className="space-y-1">
                        <p className="font-semibold text-foreground">{sub.name}</p>
                        <p className="text-xs text-muted-foreground">{sub.id}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(sub.status)}>{sub.status}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {sub.termStart} → {sub.termEnd}
                    </TableCell>
                    <TableCell>{sub.orgs}</TableCell>
                    <TableCell>{sub.domains}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {sub.products.map((product) => (
                          <Badge key={product} variant="outline">
                            {product}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {sub.seatUsed} / {sub.seatTotal}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-2">
                        <Progress value={sub.creditsHealth} className="h-2" />
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{sub.creditsHealth}%</span>
                          <span className={healthClass(sub.creditsHealth)}>{healthLabel(sub.creditsHealth)}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button asChild size="sm" variant="outline" className="bg-transparent">
                          <Link href={`/global-settings/subscriptions/${sub.id}`}>View</Link>
                        </Button>
                        <Button size="sm" variant="ghost">
                          Edit
                        </Button>
                        <Button size="sm" variant="ghost">
                          Close
                        </Button>
                      </div>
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
