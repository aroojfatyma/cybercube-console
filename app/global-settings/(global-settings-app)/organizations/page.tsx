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
import { Building2, Plus, Search, Loader2, AlertCircle, Trash2 } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/contexts/auth-context"
import { usePermissions } from "@/hooks/use-permissions"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useOrganizations } from "@/hooks/use-organizations"
import { useAppDispatch } from "@/store/hooks"
import { clearDashboardCache } from "@/store/slices/dashboardSlice"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { CountryMultiSelect } from "@/components/organization/country-multi-select"
import { RegionMultiSelect } from "@/components/organization/region-multi-select"
import { SubRegionMultiSelect } from "@/components/organization/subregion-multi-select"
import { IndustryMultiSelect } from "@/components/organization/industry-multi-select"

interface Organization {
  id?: number
  org_id?: string | number
  organization_id?: string | number
  brandName?: string
  brand_name?: string
  name?: string
  domain?: string
  country?: string | string[]
  countries?: string[]
  region?: string
  regions?: string[]
  subRegions?: string[]
  industry?: string | string[]
  industries?: string[]
  domains?: string[]
  status?: string
  subscription?: string
  assignedSubscriptions?: string[]
  updated?: string
  updatedAt?: string
  createdAt?: string
}

export default function GlobalOrganizationsPage() {
  const router = useRouter()
  const { user: authUser } = useAuth()
  const { canCreateOrganization, canDeleteOrganization, isClient: isClientByRole } = usePermissions()
  const { profile: currentUserProfile, isLoading: profileLoading } = useCurrentUserProfile()
  const { refetchOrganizations } = useOrganizations()
  const dispatch = useAppDispatch()
  const clientUserId = currentUserProfile?.id ?? (authUser?.id != null ? Number(authUser.id) : undefined)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("All")
  const [countryFilter, setCountryFilter] = useState<string[]>([])
  const [regionFilter, setRegionFilter] = useState<string[]>([])
  const [subRegionFilter, setSubRegionFilter] = useState<string[]>([])
  const [industryFilter, setIndustryFilter] = useState<string[]>([])
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const fetchingOrganizationsRef = useRef(false)
  const [pendingSharedDomains, setPendingSharedDomains] = useState<any[]>([])
  const [isPendingDomainsDialogOpen, setIsPendingDomainsDialogOpen] = useState(false)
  const [isApproving, setIsApproving] = useState(false)
  const [approvingDomainId, setApprovingDomainId] = useState<number | null>(null)
  const [approveReason, setApproveReason] = useState("")
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [orgToDelete, setOrgToDelete] = useState<Organization | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const fetchOrganizations = useCallback(async () => {
    // Prevent duplicate calls
    if (fetchingOrganizationsRef.current) {
      return
    }
    
    fetchingOrganizationsRef.current = true
    setIsLoading(true)
    
    try {
      const url = isClientByRole && clientUserId != null
        ? `/organizations/user/${clientUserId}/accessible`
        : '/organizations'
      const response = await apiClient.get<Organization[]>(url)
      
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
  }, [isClientByRole, clientUserId])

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
    if (isClientByRole && (profileLoading || clientUserId == null)) return
    fetchOrganizations()
    fetchPendingSharedDomains()
  }, [fetchOrganizations, fetchPendingSharedDomains, isClientByRole, profileLoading, clientUserId])

  const filteredOrganizations = useMemo(() => {
    let filtered = organizations

    // Search filter
    const query = searchQuery.trim().toLowerCase()
    if (query) {
      filtered = filtered.filter((org) => {
        const name = (org.brandName || org.brand_name || org.name || '').toLowerCase()
        const id = String(org.id || org.org_id || org.organization_id || '').toLowerCase()
        return name.includes(query) || id.includes(query)
      })
    }

    // Status filter
    if (statusFilter !== "All") {
      filtered = filtered.filter((org) => (org.status || 'Active') === statusFilter)
    }

    // Country filter
    if (countryFilter.length > 0) {
      filtered = filtered.filter((org) => {
        const orgCountries = Array.isArray(org.country) 
          ? org.country 
          : (org.countries || (org.country ? [org.country] : []))
        return orgCountries.some(country => countryFilter.includes(country))
      })
    }

    // Region filter
    if (regionFilter.length > 0) {
      filtered = filtered.filter((org) => {
        const orgRegions = org.regions || (org.region ? [org.region] : [])
        return orgRegions.some(region => regionFilter.includes(region))
      })
    }

    // Sub-region filter (support both camelCase and snake_case from API)
    if (subRegionFilter.length > 0) {
      filtered = filtered.filter((org) => {
        const orgSubRegions = org.subRegions ?? (org as { sub_regions?: string[] }).sub_regions ?? []
        const list = Array.isArray(orgSubRegions) ? orgSubRegions : []
        return list.some((subRegion: string) => subRegionFilter.includes(subRegion))
      })
    }

    // Industry filter
    if (industryFilter.length > 0) {
      filtered = filtered.filter((org) => {
        const orgIndustries = Array.isArray(org.industry)
          ? org.industry
          : (org.industries || (org.industry ? [org.industry] : []))
        return orgIndustries.some(industry => industryFilter.includes(industry))
      })
    }

    return filtered
  }, [searchQuery, organizations, statusFilter, countryFilter, regionFilter, subRegionFilter, industryFilter])

  const visibleOrganizations = filteredOrganizations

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

  const getOrgId = (org: Organization): string => {
    // Prioritize numeric ID fields and convert to string
    const id = org.id || org.organization_id || org.org_id
    if (id == null) return 'N/A'
    // Convert to string and ensure it's numeric
    const idStr = String(id)
    // Return the string representation (backend expects numeric string)
    return idStr
  }

  const getOrgIdForUrl = (org: Organization): string | null => {
    // Use only numeric id for GET /organizations/:id (backend accepts id or org_id, but numeric is reliable)
    let numericId: number | null =
      org.id != null && typeof org.id === 'number'
        ? org.id
        : typeof org.organization_id === 'number'
          ? org.organization_id
          : null
    if (numericId == null && typeof org.organization_id === 'string' && /^\d+$/.test(org.organization_id)) {
      numericId = parseInt(org.organization_id, 10)
    }
    if (numericId == null || !Number.isInteger(numericId) || numericId <= 0) return null
    return String(numericId)
  }

  const getOrgName = (org: Organization) => {
    return org.brandName || org.brand_name || org.name || 'Unnamed Organization'
  }

  const handleDeleteOrganization = (org: Organization) => {
    setOrgToDelete(org)
    setDeleteModalOpen(true)
    setDeleteError(null)
  }

  const confirmDeleteOrganization = async () => {
    const rawId = orgToDelete?.id ?? orgToDelete?.org_id ?? orgToDelete?.organization_id
    if (!orgToDelete || rawId == null) return
    const orgId = typeof rawId === "number" ? rawId : Number(rawId)
    if (Number.isNaN(orgId) || orgId <= 0) {
      toast.error("Invalid organization")
      return
    }
    setIsDeleting(true)
    setDeleteError(null)
    try {
      const response = await apiClient.delete(`/organizations/${orgId}`)
      if (response.error) {
        toast.error(response.error)
        setDeleteError(response.error)
      } else {
        toast.success("Organization deleted successfully")
        setDeleteModalOpen(false)
        setOrgToDelete(null)
        setDeleteError(null)
        dispatch(clearCacheByPattern({ pattern: "/api/organizations" }))
        refetchOrganizations()
        dispatch(clearDashboardCache())
        await fetchOrganizations()
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete organization")
      setDeleteError(err?.message || "Failed to delete organization")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Building2 className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
          <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold truncate">Organization Management</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          {pendingSharedDomains.length > 0 && (
            <Button 
              variant="outline" 
              onClick={() => setIsPendingDomainsDialogOpen(true)}
              className="relative text-xs sm:text-sm h-8 sm:h-9"
              size="sm"
            >
              <AlertCircle className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Pending Shared Domains</span>
              <span className="sm:hidden">Pending</span>
              <span className="ml-1 sm:ml-2 rounded-full bg-destructive px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-xs text-destructive-foreground">
                {pendingSharedDomains.length}
              </span>
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <CardTitle className="text-base sm:text-lg">Organizations</CardTitle>
            <p className="text-xs sm:text-sm text-muted-foreground">Central registry of organizations.</p>
          </div>
          {canCreateOrganization && (
            <Button asChild size="sm" className="w-full sm:w-auto flex-shrink-0">
              <Link href="/global-settings/organizations/new">
                <Plus className="mr-2 h-4 w-4" />
                <span className="text-xs sm:text-sm">Create Organization</span>
              </Link>
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:max-w-md min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search by brand ID or name..."
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-full sm:w-[160px] flex-shrink-0">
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
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label className="text-xs">Filter by Countries</Label>
              <CountryMultiSelect
                selectedCountries={countryFilter}
                onChange={setCountryFilter}
                placeholder="All countries"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Filter by Regions</Label>
              <RegionMultiSelect
                selectedRegions={regionFilter}
                onChange={setRegionFilter}
                placeholder="All regions"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Filter by Sub-Regions</Label>
              <SubRegionMultiSelect
                selectedSubRegions={subRegionFilter}
                onChange={setSubRegionFilter}
                placeholder="All sub-regions"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Filter by Industries</Label>
              <IndustryMultiSelect
                selectedIndustries={industryFilter}
                onChange={setIndustryFilter}
                placeholder="All industries"
              />
            </div>
          </div>
          {(countryFilter.length > 0 || regionFilter.length > 0 || subRegionFilter.length > 0 || industryFilter.length > 0) && (
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCountryFilter([])
                  setRegionFilter([])
                  setSubRegionFilter([])
                  setIndustryFilter([])
                }}
                className="h-7 text-xs"
              >
                Clear all filters
              </Button>
            </div>
          )}
          <div className="rounded-lg border border-border bg-card/60 overflow-x-auto -mx-4 sm:mx-0">
            <div className="min-w-[800px] sm:min-w-0">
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
                      <TableHead className="min-w-[100px]">Brand ID</TableHead>
                      <TableHead className="min-w-[150px]">Brand Name</TableHead>
                      <TableHead className="min-w-[120px]">Subscription</TableHead>
                      <TableHead className="min-w-[80px]">Country</TableHead>
                      <TableHead className="min-w-[120px]">Regions</TableHead>
                      <TableHead className="min-w-[100px]">Industry</TableHead>
                      <TableHead className="min-w-[150px]">Domains</TableHead>
                      <TableHead className="min-w-[80px]">Status</TableHead>
                      <TableHead className="min-w-[140px]">Last Updated</TableHead>
                      <TableHead className="min-w-[80px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleOrganizations.map((org) => {
                      const orgId = getOrgId(org)
                      const orgIdForUrl = getOrgIdForUrl(org)
                      const orgName = getOrgName(org)
                      const rawDomains = org.domains || (org.domain ? [org.domain] : [])
                      const domains = rawDomains.map((d) =>
                        typeof d === 'string' ? d : (d && typeof d === 'object' && 'domain' in d ? (d as { domain: string }).domain : '')
                      )
                      const regions = org.regions || (org.region ? [org.region] : [])
                      const countries = Array.isArray(org.country) 
                        ? org.country 
                        : (org.countries || (org.country ? [org.country] : []))
                      const industries = Array.isArray(org.industry)
                        ? org.industry
                        : (org.industries || (org.industry ? [org.industry] : []))
                      const subRegions = org.subRegions || []
                      const status = org.status || 'Active'
                      
                    return (
                      <TableRow key={orgId} className="text-xs sm:text-sm">
                        <TableCell className="font-semibold text-foreground break-words">{orgId}</TableCell>
                        <TableCell className="break-words">{orgName}</TableCell>
                        <TableCell className="text-muted-foreground break-words">
                          {org.assignedSubscriptions?.length
                            ? org.assignedSubscriptions.join(', ')
                            : (org.subscription || 'N/A')}
                        </TableCell>
                        <TableCell>
                          {countries.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {countries.slice(0, 2).map((country, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs">
                                  {country}
                                </Badge>
                              ))}
                              {countries.length > 2 && (
                                <Badge variant="outline" className="text-xs">
                                  +{countries.length - 2}
                                </Badge>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">N/A</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {regions.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {regions.slice(0, 2).map((region, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs">
                                  {region}
                                </Badge>
                              ))}
                              {regions.length > 2 && (
                                <Badge variant="outline" className="text-xs">
                                  +{regions.length - 2}
                                </Badge>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">N/A</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {industries.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {industries.slice(0, 2).map((industry, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs">
                                  {industry}
                                </Badge>
                              ))}
                              {industries.length > 2 && (
                                <Badge variant="outline" className="text-xs">
                                  +{industries.length - 2}
                                </Badge>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">N/A</span>
                          )}
                        </TableCell>
                          <TableCell>
                            {domains.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {domains.filter(Boolean).map((domain, idx) => (
                                  <Badge key={idx} variant="secondary" className="text-xs break-all">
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
                          <TableCell className="text-muted-foreground text-xs break-words">
                            {formatDate(org.updatedAt || org.updated)}
                          </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {orgIdForUrl ? (
                              <Button asChild size="sm" variant="outline" className="bg-transparent whitespace-nowrap text-xs sm:text-sm h-7 sm:h-8">
                                <Link href={`/global-settings/organizations/${orgIdForUrl}`}>View</Link>
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">N/A</span>
                            )}
                            {orgIdForUrl && canDeleteOrganization && (() => {
                              const n = Number(org.id ?? org.org_id ?? org.organization_id)
                              if (Number.isNaN(n) || n <= 0) return null
                              return (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="bg-transparent whitespace-nowrap text-xs sm:text-sm h-7 sm:h-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                  onClick={() => handleDeleteOrganization(org)}
                                >
                                  <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
                                </Button>
                              )
                            })()}
                          </div>
                        </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </div>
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

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false)
          setOrgToDelete(null)
          setDeleteError(null)
        }}
        onConfirm={confirmDeleteOrganization}
        title="Delete Organization"
        description={`Are you sure you want to delete "${orgToDelete?.brandName || orgToDelete?.brand_name || orgToDelete?.name || orgToDelete?.domain || 'this organization'}"? This action cannot be undone and will remove all associated data.`}
        itemName={orgToDelete?.brandName || orgToDelete?.brand_name || orgToDelete?.name || orgToDelete?.domain || undefined}
        isLoading={isDeleting}
        error={deleteError}
      />
    </div>
  )
}
