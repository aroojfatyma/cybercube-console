"use client"

import { useMemo, useState, useEffect, useCallback, useRef } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Building2, Plus, Loader2, AlertCircle, Eye, MoreVertical, Trash2 } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/contexts/auth-context"
import { usePermissions } from "@/hooks/use-permissions"
import { useSettingsRbac } from "@/hooks/use-settings-rbac"
import { SettingsAccessGuard } from "@/components/global-settings/settings-access-guard"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useClientActiveSubscription } from "@/hooks/use-client-active-subscription"
import { useOrganizations } from "@/hooks/use-organizations"
import { withClientSubscriptionQuery } from "@/lib/client-subscription-query"
import { useAppDispatch } from "@/store/hooks"
import { clearDashboardCache } from "@/store/slices/dashboardSlice"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { TablePagination } from "@/components/shared/table-pagination"
import { useClientTablePagination } from "@/hooks/use-client-table-pagination"
import { OrganizationAvatar } from "@/components/organization/organization-avatar"
import { OrganizationCountryBadge } from "@/components/organization/organization-country-badge"
import { OrganizationFiltersBar } from "@/components/organization/organization-filters-bar"
import { OrganizationOverviewMetrics } from "@/components/organization/organization-overview-metrics"
import {
  getOrgCountries,
  getOrgIndustries,
  getOrgRegions,
  getOrgRegionsForDisplay,
  getOrgSubRegions,
  normalizeOrganizationTags,
} from "@/lib/organization-geo-filters"
import {
  countActiveSubscriptions,
  countOrganizationsWithActiveSubscription,
} from "@/lib/subscription-metrics"

interface Organization {
  id?: number
  org_id?: string | number
  organization_id?: string | number
  brandName?: string
  brand_name?: string
  name?: string
  logoUrl?: string | null
  logo_url?: string | null
  domain?: string
  country?: string | string[]
  countries?: string[]
  region?: string | string[]
  regions?: string[]
  subRegions?: string | string[]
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
  const { canSeeOrganizations, isLoading: settingsRbacLoading } = useSettingsRbac()
  const { profile: currentUserProfile, isLoading: profileLoading } = useCurrentUserProfile()
  const { activeSubscriptionId: clientActiveSubscriptionId } = useClientActiveSubscription()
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
  const [subscriptionsForMetrics, setSubscriptionsForMetrics] = useState<
    Array<{
      status?: string
      endDate?: string
      termEnd?: string
      organizations?: Organization[]
      organization?: Organization
      orgs?: unknown
      orgNames?: string[]
    }>
  >([])

  const fetchOrganizations = useCallback(async () => {
    // Prevent duplicate calls
    if (fetchingOrganizationsRef.current) {
      return
    }

    // Client users need an active subscription before org lists can be scoped.
    if (isClientByRole && clientActiveSubscriptionId == null) {
      setOrganizations([])
      setIsLoading(false)
      return
    }
    
    fetchingOrganizationsRef.current = true
    setIsLoading(true)
    
    try {
      const url = isClientByRole
        ? withClientSubscriptionQuery("/organizations", clientActiveSubscriptionId)
        : "/organizations"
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
  }, [isClientByRole, clientActiveSubscriptionId])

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

  const fetchSubscriptionMetrics = useCallback(async () => {
    try {
      const url = isClientByRole ? "/auth/me/subscriptions" : "/subscriptions"
      const response = await apiClient.get<
        Array<{
          id?: number | string
          status?: string
          endDate?: string
          termEnd?: string
          organizations?: Organization[]
          organization?: Organization
          orgs?: unknown
          orgNames?: string[]
        }>
      >(url)
      if (response.error) {
        setSubscriptionsForMetrics([])
        return
      }
      const rows = extractArrayData(response)
      if (isClientByRole && clientActiveSubscriptionId != null) {
        setSubscriptionsForMetrics(
          rows.filter((sub) => String(sub.id) === String(clientActiveSubscriptionId)),
        )
        return
      }
      setSubscriptionsForMetrics(rows)
    } catch {
      setSubscriptionsForMetrics([])
    }
  }, [isClientByRole, clientActiveSubscriptionId])

  const subscriptionOverviewMetrics = useMemo(() => {
    if (subscriptionsForMetrics.length === 0) {
      return { activeSubscriptions: null, organizationsWithActiveSubscription: null }
    }
    return {
      activeSubscriptions: countActiveSubscriptions(subscriptionsForMetrics),
      organizationsWithActiveSubscription: countOrganizationsWithActiveSubscription(
        subscriptionsForMetrics,
        organizations,
      ),
    }
  }, [subscriptionsForMetrics, organizations])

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
    if (isClientByRole && clientActiveSubscriptionId == null) {
      setOrganizations([])
      return
    }
    fetchOrganizations()
    fetchPendingSharedDomains()
    fetchSubscriptionMetrics()
  }, [
    fetchOrganizations,
    fetchPendingSharedDomains,
    fetchSubscriptionMetrics,
    isClientByRole,
    profileLoading,
    clientUserId,
    clientActiveSubscriptionId,
  ])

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
      filtered = filtered.filter((org) =>
        getOrgCountries(org).some((country) => countryFilter.includes(country)),
      )
    }

    if (regionFilter.length > 0) {
      filtered = filtered.filter((org) =>
        getOrgRegions(org).some((region) => regionFilter.includes(region)),
      )
    }

    if (subRegionFilter.length > 0) {
      filtered = filtered.filter((org) =>
        getOrgSubRegions(org).some((subRegion) => subRegionFilter.includes(subRegion)),
      )
    }

    if (industryFilter.length > 0) {
      filtered = filtered.filter((org) =>
        getOrgIndustries(org).some((industry) => industryFilter.includes(industry)),
      )
    }

    return filtered
  }, [searchQuery, organizations, statusFilter, countryFilter, regionFilter, subRegionFilter, industryFilter])

  const {
    paginatedItems: paginatedOrganizations,
    currentPage: tablePage,
    setCurrentPage: setTablePage,
    totalItems: filteredOrgTotal,
    totalPages: tableTotalPages,
    startItem: tableStartItem,
    endItem: tableEndItem,
  } = useClientTablePagination(filteredOrganizations, {
    resetDeps: [
      searchQuery,
      statusFilter,
      countryFilter,
      regionFilter,
      subRegionFilter,
      industryFilter,
    ],
  })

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
    <SettingsAccessGuard allowed={canSeeOrganizations} isLoading={settingsRbacLoading}>
    <div className="space-y-4 sm:space-y-6 min-w-0">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start gap-2.5 sm:gap-3">
            <Building2
              className="mt-0.5 h-5 w-5 shrink-0 text-primary sm:mt-1 sm:h-6 sm:w-6"
              strokeWidth={1.75}
              aria-hidden
            />
            <h1 className="min-w-0 text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">
              Organization Management
            </h1>
          </div>
          <p className="text-sm text-muted-foreground sm:text-base">
            Central registry of all organizations in the CyberCube platform.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
          {pendingSharedDomains.length > 0 && (
            <Button
              variant="outline"
              onClick={() => setIsPendingDomainsDialogOpen(true)}
              className="relative bg-transparent text-xs sm:text-sm h-9"
              size="sm"
            >
              <AlertCircle className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Pending Shared Domains</span>
              <span className="sm:hidden">Pending</span>
              <span className="ml-2 rounded-full bg-destructive px-2 py-0.5 text-[10px] text-destructive-foreground sm:text-xs">
                {pendingSharedDomains.length}
              </span>
            </Button>
          )}
          {canCreateOrganization && (
            <Button asChild size="default" className="h-9 shrink-0 px-4 sm:h-10 sm:px-5">
              <Link href="/global-settings/organizations/new">
                <Plus className="mr-2 h-4 w-4" />
                Create Organization
              </Link>
            </Button>
          )}
        </div>
      </div>

      <OrganizationOverviewMetrics
        organizations={organizations}
        activeSubscriptions={subscriptionOverviewMetrics.activeSubscriptions}
        organizationsWithActiveSubscription={
          subscriptionOverviewMetrics.organizationsWithActiveSubscription
        }
        isLoading={isLoading && organizations.length === 0}
      />

      <Card>
        <CardContent className="space-y-4 pt-6">
          <OrganizationFiltersBar
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            countryFilter={countryFilter}
            onCountryFilterChange={setCountryFilter}
            regionFilter={regionFilter}
            onRegionFilterChange={setRegionFilter}
            subRegionFilter={subRegionFilter}
            onSubRegionFilterChange={setSubRegionFilter}
            industryFilter={industryFilter}
            onIndustryFilterChange={setIndustryFilter}
          />
          <div className="overflow-x-auto rounded-lg border border-border bg-card/60">
            <div className="min-w-[1100px]">
              {isLoading ? (
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : filteredOrgTotal === 0 ? (
                <div className="p-8 text-center text-muted-foreground">
                  {organizations.length === 0 ? 'No organizations found' : 'No organizations match your filters'}
                </div>
              ) : (
                <Table className="w-full text-sm">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[200px]">Organization</TableHead>
                      <TableHead className="min-w-[160px]">Subscription</TableHead>
                      <TableHead className="min-w-[120px]">Country</TableHead>
                      <TableHead className="min-w-[160px]">Regions</TableHead>
                      <TableHead className="min-w-[120px]">Industry</TableHead>
                      <TableHead className="min-w-[180px]">Domains</TableHead>
                      <TableHead className="min-w-[90px]">Status</TableHead>
                      <TableHead className="min-w-[150px]">Last Updated</TableHead>
                      <TableHead className="min-w-[72px] text-center">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedOrganizations.map((org) => {
                      const orgId = getOrgId(org)
                      const orgIdForUrl = getOrgIdForUrl(org)
                      const orgName = getOrgName(org)
                      const rawDomains = org.domains || (org.domain ? [org.domain] : [])
                      const domains = rawDomains.map((d) =>
                        typeof d === 'string' ? d : (d && typeof d === 'object' && 'domain' in d ? (d as { domain: string }).domain : '')
                      )
                      const status = org.status || 'Active'
                      const subscriptionLabels = org.assignedSubscriptions?.length
                        ? normalizeOrganizationTags(org.assignedSubscriptions)
                        : org.subscription?.trim()
                          ? normalizeOrganizationTags([org.subscription])
                          : []
                      const countryLabels = normalizeOrganizationTags(getOrgCountries(org))
                      const regionLabels = normalizeOrganizationTags(getOrgRegionsForDisplay(org))
                      const industryLabels = normalizeOrganizationTags(getOrgIndustries(org))
                      const domainLabels = normalizeOrganizationTags(domains.filter(Boolean))
                      
                    return (
                      <TableRow key={orgId}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <OrganizationAvatar organization={org} size="md" />
                            <div>
                              <p className="font-medium text-foreground">{orgName}</p>
                              <p className="text-xs text-muted-foreground">Brand ID {orgId}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          {subscriptionLabels.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {subscriptionLabels.map((subscription, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs whitespace-normal">
                                  {subscription}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">N/A</span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          {countryLabels.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {countryLabels.map((country, idx) => (
                                <OrganizationCountryBadge key={idx} country={country} />
                              ))}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">N/A</span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          {regionLabels.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {regionLabels.map((region, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs whitespace-normal">
                                  {region}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">N/A</span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          {industryLabels.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {industryLabels.map((industry, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs whitespace-normal">
                                  {industry}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">N/A</span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          {domainLabels.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {domainLabels.map((domain, idx) => (
                                <Badge key={idx} variant="secondary" className="text-xs break-all whitespace-normal">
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
                        <TableCell className="text-muted-foreground whitespace-normal">
                          {formatDate(org.updatedAt || org.updated)}
                        </TableCell>
                        <TableCell className="text-center">
                          {orgIdForUrl ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                  aria-label={`Actions for ${orgName}`}
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="min-w-[8.5rem]">
                                <DropdownMenuItem asChild>
                                  <Link href={`/global-settings/organizations/${orgIdForUrl}`}>
                                    <Eye className="h-4 w-4" />
                                    View
                                  </Link>
                                </DropdownMenuItem>
                                {canDeleteOrganization && (() => {
                                  const n = Number(org.id ?? org.org_id ?? org.organization_id)
                                  if (Number.isNaN(n) || n <= 0) return null
                                  return (
                                    <DropdownMenuItem
                                      variant="destructive"
                                      onClick={() => handleDeleteOrganization(org)}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                      Delete
                                    </DropdownMenuItem>
                                  )
                                })()}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>

          <TablePagination
            currentPage={tablePage}
            totalPages={tableTotalPages}
            totalItems={filteredOrgTotal}
            startItem={tableStartItem}
            endItem={tableEndItem}
            onPageChange={setTablePage}
            itemLabel="records"
            loading={isLoading}
          />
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
    </SettingsAccessGuard>
  )
}
