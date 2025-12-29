"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Building2, Plus, Search } from "lucide-react"

const industries = [
  "Technology",
  "Finance",
  "Healthcare",
  "Retail",
  "Energy",
  "Telecom",
  "Manufacturing",
  "Government",
  "Education",
  "Hospitality",
]

const regionOptions = [
  "Global",
  "North America",
  "South America",
  "Europe",
  "Middle East",
  "Africa",
  "APAC",
  "ANZ",
  "South Asia",
  "Southeast Asia",
]

const organizations = [
  {
    id: "BRD-001",
    name: "Northwind Holdings",
    subscription: "Northwind Global",
    country: "United States",
    regions: ["North America", "Europe"],
    industry: "Finance",
    domains: ["northwind.com", "northwind.io"],
    status: "Active",
    updated: "2025-09-21 10:44",
  },
  {
    id: "BRD-014",
    name: "Blue Harbor Group",
    subscription: "Blue Harbor Annual",
    country: "United Kingdom",
    regions: ["Europe", "Middle East"],
    industry: "Technology",
    domains: ["blueharbor.io"],
    status: "Draft",
    updated: "2025-09-20 14:12",
  },
  {
    id: "BRD-033",
    name: "Sable Health",
    subscription: "Sable Health Enterprise",
    country: "UAE",
    regions: ["Middle East", "Africa"],
    industry: "Healthcare",
    domains: ["sablehealth.ae", "sablehealthcare.com"],
    status: "Active",
    updated: "2025-09-18 09:02",
  },
]

export default function GlobalOrganizationsPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("All")

  const filteredOrganizations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return organizations
    return organizations.filter(
      (org) => org.name.toLowerCase().includes(query) || org.id.toLowerCase().includes(query),
    )
  }, [searchQuery])

  const visibleOrganizations = useMemo(() => {
    if (statusFilter === "All") return filteredOrganizations
    return filteredOrganizations.filter((org) => org.status === statusFilter)
  }, [filteredOrganizations, statusFilter])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5" />
          <h1 className="text-3xl font-bold">Organization Management</h1>
        </div>
        <Badge variant="secondary">Applies across DRP + EASM immediately</Badge>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Organizations</CardTitle>
            <p className="text-sm text-muted-foreground">Central registry of organizations across all platforms.</p>
          </div>
          <Button asChild>
            <Link href="/global-settings/organizations/new">
              <Plus className="mr-2 h-4 w-4" />
              Create Organization
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search by brand ID or name..."
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-[160px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                {["All", "Active", "Draft"].map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="rounded-lg border border-border bg-card/60">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Brand ID</TableHead>
                  <TableHead>Brand Name</TableHead>
                  <TableHead>Subscription</TableHead>
                  <TableHead>Country</TableHead>
                  <TableHead>Regions</TableHead>
                  <TableHead>Industry</TableHead>
                  <TableHead>Domains</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Updated</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleOrganizations.map((org) => (
                  <TableRow key={org.id} className="text-sm">
                    <TableCell className="font-semibold text-foreground">{org.id}</TableCell>
                    <TableCell>{org.name}</TableCell>
                    <TableCell className="text-muted-foreground">{org.subscription}</TableCell>
                    <TableCell>{org.country}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {org.regions.map((region) => (
                          <Badge key={region} variant="outline">
                            {region}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>{org.industry}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {org.domains.map((domain) => (
                          <Badge key={domain} variant="secondary">
                            {domain}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={org.status === "Active" ? "default" : "secondary"}>{org.status}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{org.updated}</TableCell>
                    <TableCell>
                      <Button asChild size="sm" variant="outline" className="bg-transparent">
                        <Link href={`/global-settings/organizations/${org.id}`}>View</Link>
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
