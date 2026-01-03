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
import { Building2, Plus, Search, Loader2, AlertCircle } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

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
  const [pendingSharedDomains, setPendingSharedDomains] = useState<any[]>([])
  const [isPendingDomainsDialogOpen, setIsPendingDomainsDialogOpen] = useState(false)
  const [isApproving, setIsApproving] = useState(false)
  const [approvingDomainId, setApprovingDomainId] = useState<number | null>(null)
  const [approveReason, setApproveReason] = useState("")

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

  const fetchPendingSharedDomains = useCallback(async () => {
    try {
      const response = await apiClient.get('/organizations/domains/shared/pending')
      if (!response.error && response.data) {
        setPendingSharedDomains(Array.isArray(response.data) ? response.data : [])
      }
    } catch (err: any) {
      console.error('Failed to fetch pending shared domains:', err)
      setPendingSharedDomains([])
    }
  }, [])

  const handleApproveSharedDomain = async (domainId: number) => {
    if (!approveReason.trim()) {
      toast.error('Please provide a reason for approval')
      return
    }
    setIsApproving(true)
    setApprovingDomainId(domainId)
    try {
      const response = await apiClient.post(`/organizations/domains/${domainId}/approve`, {
        reason: approveReason,
        approvedBy: 1, // Should come from authenticated user
      })
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('Shared domain approved successfully')
        setApproveReason("")
        setApprovingDomainId(null)
        fetchPendingSharedDomains()
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to approve shared domain')
    } finally {
      setIsApproving(false)
      setApprovingDomainId(null)
    }
  }

  useEffect(() => {
    fetchOrganizations()
    fetchPendingSharedDomains()
  }, [fetchOrganizations, fetchPendingSharedDomains])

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5" />
          <h1 className="text-3xl font-bold">Organization Management</h1>
        </div>
        <div className="flex items-center gap-2">
          {pendingSharedDomains.length > 0 && (
            <Button 
              variant="outline" 
              onClick={() => setIsPendingDomainsDialogOpen(true)}
              className="relative"
            >
              <AlertCircle className="mr-2 h-4 w-4" />
              Pending Shared Domains
              <span className="ml-2 rounded-full bg-destructive px-2 py-0.5 text-xs text-destructive-foreground">
                {pendingSharedDomains.length}
              </span>
            </Button>
          )}
          <Badge variant="secondary">Applies across DRP + EASM immediately</Badge>
        </div>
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

      {/* Pending Shared Domains Dialog */}
      <Dialog open={isPendingDomainsDialogOpen} onOpenChange={setIsPendingDomainsDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pending Shared Domains</DialogTitle>
            <DialogDescription>
              Review and approve shared domains that require approval.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {pendingSharedDomains.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No pending shared domains</p>
            ) : (
              <div className="space-y-4">
                {pendingSharedDomains.map((domain: any) => (
                  <Card key={domain.id} className="border border-border">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold text-foreground">{domain.domain || domain.name}</p>
                          {domain.organization && (
                            <p className="text-sm text-muted-foreground">
                              Organization: {domain.organization.name || domain.organization.brandName || 'N/A'}
                            </p>
                          )}
                        </div>
                        <Badge variant="secondary">Pending Approval</Badge>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`reason-${domain.id}`}>Approval Reason *</Label>
                        <Textarea
                          id={`reason-${domain.id}`}
                          value={approvingDomainId === domain.id ? approveReason : ""}
                          onChange={(e) => setApproveReason(e.target.value)}
                          placeholder="Reason for approving this shared domain"
                          rows={2}
                        />
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleApproveSharedDomain(domain.id)}
                        disabled={isApproving && approvingDomainId === domain.id}
                      >
                        {isApproving && approvingDomainId === domain.id ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Approving...
                          </>
                        ) : (
                          'Approve'
                        )}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsPendingDomainsDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
