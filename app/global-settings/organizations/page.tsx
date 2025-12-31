"use client"

import { useMemo, useState, useEffect, useCallback, useRef } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Building2, Plus, Search, Loader2 } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { toast } from "sonner"

interface Organization {
  id?: number
  org_id?: string | number
  organization_id?: string | number
  brandName?: string
  brand_name?: string
  name?: string
  domain?: string
  country?: string
  region?: string
  regions?: string[]
  industry?: string
  domains?: string[]
  status?: string
  subscription?: string
  updated?: string
  updatedAt?: string
  createdAt?: string
}

export default function GlobalOrganizationsPage() {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("All")
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const fetchingOrganizationsRef = useRef(false)

  const fetchOrganizations = useCallback(async () => {
    // Prevent duplicate calls
    if (fetchingOrganizationsRef.current) {
      return
    }
    
    fetchingOrganizationsRef.current = true
    setIsLoading(true)
    
    try {
      const response = await apiClient.get<Organization[]>('/organizations')
      
      if (response.error) {
        toast.error(response.error || 'Failed to fetch organizations')
        setOrganizations([])
      } else {
        const orgs = extractArrayData(response)
        setOrganizations(orgs)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to fetch organizations')
      setOrganizations([])
    } finally {
      setIsLoading(false)
      fetchingOrganizationsRef.current = false
    }
  }, [])

  useEffect(() => {
    fetchOrganizations()
  }, [fetchOrganizations])

  const filteredOrganizations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return organizations
    return organizations.filter((org) => {
      const name = (org.brandName || org.brand_name || org.name || '').toLowerCase()
      const id = String(org.id || org.org_id || org.organization_id || '').toLowerCase()
      return name.includes(query) || id.includes(query)
    })
  }, [searchQuery, organizations])

  const visibleOrganizations = useMemo(() => {
    if (statusFilter === "All") return filteredOrganizations
    return filteredOrganizations.filter((org) => (org.status || 'Active') === statusFilter)
  }, [filteredOrganizations, statusFilter])

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A'
    try {
      const date = new Date(dateString)
      return date.toLocaleString('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return dateString
    }
  }

  const getOrgId = (org: Organization) => {
    return org.organization_id || org.org_id || org.id || 'N/A'
  }

  const getOrgName = (org: Organization) => {
    return org.brandName || org.brand_name || org.name || 'Unnamed Organization'
  }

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
            {isLoading ? (
              <div className="flex items-center justify-center p-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : visibleOrganizations.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                {organizations.length === 0 ? 'No organizations found' : 'No organizations match your filters'}
              </div>
            ) : (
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
                  {visibleOrganizations.map((org) => {
                    const orgId = getOrgId(org)
                    const orgName = getOrgName(org)
                    const domains = org.domains || (org.domain ? [org.domain] : [])
                    const regions = org.regions || (org.region ? [org.region] : [])
                    const status = org.status || 'Active'
                    
                    return (
                      <TableRow key={orgId} className="text-sm">
                        <TableCell className="font-semibold text-foreground">{orgId}</TableCell>
                        <TableCell>{orgName}</TableCell>
                        <TableCell className="text-muted-foreground">{org.subscription || 'N/A'}</TableCell>
                        <TableCell>{org.country || 'N/A'}</TableCell>
                        <TableCell>
                          {regions.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {regions.map((region, idx) => (
                                <Badge key={idx} variant="outline">
                                  {region}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">N/A</span>
                          )}
                        </TableCell>
                        <TableCell>{org.industry || 'N/A'}</TableCell>
                        <TableCell>
                          {domains.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {domains.map((domain, idx) => (
                                <Badge key={idx} variant="secondary">
                                  {domain}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">N/A</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={status === "Active" ? "default" : "secondary"}>{status}</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(org.updatedAt || org.updated)}
                        </TableCell>
                        <TableCell>
                          <Button asChild size="sm" variant="outline" className="bg-transparent">
                            <Link href={`/global-settings/organizations/${orgId}`}>View</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </CardContent>
      </Card>

    </div>
  )
}
