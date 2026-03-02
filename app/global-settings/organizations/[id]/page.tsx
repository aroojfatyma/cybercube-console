"use client"

import { useMemo, useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Checkbox } from "@/components/ui/checkbox"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Building2, ChevronDown, Loader2, Scan } from "lucide-react"
import { usePermissions } from "@/hooks/use-permissions"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useOrganizations } from "@/hooks/use-organizations"
import { useAppDispatch } from "@/store/hooks"
import { clearDashboardCache } from "@/store/slices/dashboardSlice"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { Label } from "@/components/ui/label"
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
  updatedAt?: string
  createdAt?: string
  rawData?: {
    domains?: Array<{
      name?: {
        name?: string
        supplier?: number
      }
      supplier?: number
    }>
    [key: string]: any
  }
}

export default function OrganizationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const urlParams = useParams()
  const { canEditOrganization, isClient: isClientUser } = usePermissions()
  const { profile, isLoading: profileLoading } = useCurrentUserProfile()
  const { refetchOrganizations } = useOrganizations()
  const dispatch = useAppDispatch()
  const idFromRoute = (urlParams?.id as string) ?? null
  const [activeTab, setActiveTab] = useState("overview")
  const [organization, setOrganization] = useState<Organization | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [resolvedParams, setResolvedParams] = useState<{ id: string } | null>(null)
  const [refetchTrigger, setRefetchTrigger] = useState(0)
  const [domains, setDomains] = useState<any[]>([])
  const [isLoadingDomains, setIsLoadingDomains] = useState(false)
  const [isAddDomainDialogOpen, setIsAddDomainDialogOpen] = useState(false)
  const [newDomains, setNewDomains] = useState("")
  const [isAddingDomains, setIsAddingDomains] = useState(false)
  const [scanFrequency, setScanFrequency] = useState("daily")
  const [findingsScanFrequency, setFindingsScanFrequency] = useState("daily")
  const [findingsScanAssetInputs, setFindingsScanAssetInputs] = useState<string[]>(["Domain"])
  const [findingsScanStatus, setFindingsScanStatus] = useState<string | null>(null)
  const [isScanning, setIsScanning] = useState(false)
  const [isFindingsScanning, setIsFindingsScanning] = useState(false)
  const [scanAssets, setScanAssets] = useState<{
    domains: any[]
    certificates: any[]
    hostnames: any[]
    ips: any[]
  } | null>(null)
  const [domainToRemove, setDomainToRemove] = useState<{ id: number; name: string } | null>(null)
  const [isRemovingDomain, setIsRemovingDomain] = useState(false)
  const [assignedSubscriptions, setAssignedSubscriptions] = useState<Array<{ id: number; subscriptionName?: string; name?: string; status?: string }>>([])
  // CubeSight assets pagination (cs-domains, cs-hostnames)
  const [assetsDomains, setAssetsDomains] = useState<any[]>([])
  const [assetsDomainsTotal, setAssetsDomainsTotal] = useState(0)
  const [assetsDomainsPage, setAssetsDomainsPage] = useState(1)
  const [assetsDomainsLimit] = useState(100)
  const [assetsDomainsLoading, setAssetsDomainsLoading] = useState(false)
  const [assetsHostnames, setAssetsHostnames] = useState<any[]>([])
  const [assetsHostnamesTotal, setAssetsHostnamesTotal] = useState(0)
  const [assetsHostnamesPage, setAssetsHostnamesPage] = useState(1)
  const [assetsHostnamesLimit] = useState(100)
  const [assetsHostnamesLoading, setAssetsHostnamesLoading] = useState(false)
  const [assetsSubTab, setAssetsSubTab] = useState<"domains" | "hostnames">("domains")

  useEffect(() => {
    params.then(setResolvedParams)
  }, [params])

  // Client users: only allow viewing organizations in their accessible list
  useEffect(() => {
    if (!resolvedParams?.id || !isClientUser || profileLoading || !profile?.id) return
    const checkAccess = async () => {
      try {
        const res = await apiClient.get<Array<{ id?: number; org_id?: number | string; organization_id?: number | string }>>(
          `/organizations/user/${profile.id}/accessible`
        )
        const list = Array.isArray(res?.data) ? res.data : []
        const idStr = resolvedParams.id
        const isAccessible = list.some(
          (org) =>
            String(org.id) === idStr ||
            String(org.org_id) === idStr ||
            String(org.organization_id) === idStr
        )
        if (!isAccessible) {
          router.replace('/global-settings/organizations')
        }
      } catch {
        router.replace('/global-settings/organizations')
      }
    }
    checkAccess()
  }, [resolvedParams?.id, isClientUser, profileLoading, profile?.id, router])

  // Helper function to get org_id from organization response (prioritize org_id field)
  const getOrgIdFromOrganization = useCallback((org: Organization | null): string | number | null => {
    if (!org) return null
    // Prioritize org_id from the API response
    return org.org_id ?? org.organization_id ?? org.id ?? null
  }, [])

  const FINDINGS_SCAN_ASSET_TYPE_OPTIONS = ['Domain', 'Hostname', 'IP', 'Website']

  useEffect(() => {
    if (!resolvedParams) return
    
    const fetchOrganization = async () => {
      setIsLoading(true)
      try {
        const response = await apiClient.get<Organization>(`/organizations/${resolvedParams.id}`)
        
        if (response.error) {
          const isForbidden = response.status === 403 || /access|forbidden/i.test(response.error)
          const msg = isForbidden
            ? 'You do not have access to this organization.'
            : (response.error || 'Failed to fetch organization')
          toast.error(msg)
          router.push('/global-settings/organizations')
        } else if (response.data) {
          setOrganization(response.data)
          const orgId = response.data.id ?? resolvedParams.id
          if (orgId != null) {
            try {
              const subRes = await apiClient.get<Array<{ id: number; subscriptionName?: string; name?: string; status?: string }>>(
                `/subscriptions/by-organization/${orgId}`,
              )
              if (!subRes.error && Array.isArray(subRes.data)) {
                setAssignedSubscriptions(subRes.data)
              }
            } catch {
              setAssignedSubscriptions([])
            }
          }
        }
      } catch (err: any) {
        toast.error(err.message || 'Failed to fetch organization')
        router.push('/global-settings/organizations')
      } finally {
        setIsLoading(false)
      }
    }

    fetchOrganization()
  }, [resolvedParams, router, refetchTrigger])

  // Refetch when returning from edit so view shows latest data immediately
  useEffect(() => {
    if (searchParams.get("updated") !== "1" || !resolvedParams?.id) return
    // Invalidate API cache so refetch returns fresh data, not cached response
    dispatch(clearCacheByPattern({ pattern: `/api/organizations/${resolvedParams.id}` }))
    setRefetchTrigger((prev) => prev + 1)
    router.replace(pathname ?? `/global-settings/organizations/${resolvedParams.id}`)
  }, [searchParams, resolvedParams?.id, pathname, router, dispatch])

  const fetchDomains = useCallback(async (orgId: string | number, org?: Organization | null) => {
    setIsLoadingDomains(true)
    try {
      const response = await apiClient.get(`/organizations/${orgId}/domains`)
      let domainList: any[] = []
      
      if (!response.error && response.data) {
        domainList = Array.isArray(response.data) ? response.data : []
      }
      
      // If no domains from API, extract from rawData.domains
      if (domainList.length === 0 && org?.rawData?.domains) {
        domainList = org.rawData.domains.map((item: any) => {
          const domainName = item?.name?.name || item?.name || item?.domain
          if (!domainName) return null
          return {
            id: null, // No ID from rawData
            domain: domainName,
            name: domainName,
            status: 'active',
            isShared: false,
            fromRawData: true, // Flag to indicate this came from rawData
          }
        }).filter((item: any) => item !== null)
      }
      
      // If still no domains, use the top-level domain field
      if (domainList.length === 0 && org?.domain) {
        domainList = [{
          id: null,
          domain: org.domain,
          name: org.domain,
          status: 'active',
          isShared: false,
          fromRawData: true,
        }]
      }
      
      setDomains(domainList)
    } catch (err: any) {
      console.error('Failed to fetch domains:', err)
      // Even if API fails, try to get from rawData
      let domainList: any[] = []
      if (org?.rawData?.domains) {
        domainList = org.rawData.domains.map((item: any) => {
          const domainName = item?.name?.name || item?.name || item?.domain
          if (!domainName) return null
          return {
            id: null,
            domain: domainName,
            name: domainName,
            status: 'active',
            isShared: false,
            fromRawData: true,
          }
        }).filter((item: any) => item !== null)
      } else if (org?.domain) {
        domainList = [{
          id: null,
          domain: org.domain,
          name: org.domain,
          status: 'active',
          isShared: false,
          fromRawData: true,
        }]
      }
      setDomains(domainList)
    } finally {
      setIsLoadingDomains(false)
    }
  }, [])

  useEffect(() => {
    if (resolvedParams?.id) {
      const orgId = getOrgIdFromOrganization(organization) || resolvedParams.id
      if (orgId) {
        fetchDomains(orgId as string, organization)
      }
    }
  }, [resolvedParams, organization, fetchDomains, getOrgIdFromOrganization])

  // Fetch CubeSight assets (paginated) when Assets tab is active
  useEffect(() => {
    if (activeTab !== 'assets' || !resolvedParams?.id || !organization) return
    const orgId = getOrgIdFromOrganization(organization) ?? resolvedParams.id
    const orgIdStr = String(orgId)

    const loadDomains = async () => {
      setAssetsDomainsLoading(true)
      try {
        const res = await apiClient.getDomainsPaginated(orgIdStr, assetsDomainsPage, assetsDomainsLimit)
        if (res.error) {
          setAssetsDomains([])
          setAssetsDomainsTotal(0)
        } else if (res.data && typeof res.data === 'object' && 'data' in res.data) {
          const p = res.data as { data: any[]; total?: number; totalCount?: number; total_count?: number; page?: number; limit?: number }
          setAssetsDomains(Array.isArray(p.data) ? p.data : [])
          setAssetsDomainsTotal(p.total ?? p.totalCount ?? p.total_count ?? 0)
        } else {
          setAssetsDomains([])
          setAssetsDomainsTotal(0)
        }
      } catch {
        setAssetsDomains([])
        setAssetsDomainsTotal(0)
      } finally {
        setAssetsDomainsLoading(false)
      }
    }
    const loadHostnames = async () => {
      setAssetsHostnamesLoading(true)
      try {
        const res = await apiClient.getHostnamesPaginated(orgIdStr, assetsHostnamesPage, assetsHostnamesLimit)
        if (res.error) {
          setAssetsHostnames([])
          setAssetsHostnamesTotal(0)
        } else if (res.data && typeof res.data === 'object' && 'data' in res.data) {
          const p = res.data as { data: any[]; total?: number; totalCount?: number; total_count?: number; page?: number; limit?: number }
          setAssetsHostnames(Array.isArray(p.data) ? p.data : [])
          setAssetsHostnamesTotal(p.total ?? p.totalCount ?? p.total_count ?? 0)
        } else {
          setAssetsHostnames([])
          setAssetsHostnamesTotal(0)
        }
      } catch {
        setAssetsHostnames([])
        setAssetsHostnamesTotal(0)
      } finally {
        setAssetsHostnamesLoading(false)
      }
    }

    if (assetsSubTab === 'domains') loadDomains()
    else loadHostnames()
  }, [activeTab, resolvedParams?.id, organization, assetsSubTab, assetsDomainsPage, assetsHostnamesPage, assetsDomainsLimit, assetsHostnamesLimit, getOrgIdFromOrganization])

  const handleAddDomains = async () => {
    if (!resolvedParams?.id || !newDomains.trim()) {
      toast.error('Please enter at least one domain')
      return
    }
    const orgId = getOrgIdFromOrganization(organization) || resolvedParams.id
    if (!orgId) {
      toast.error('Organization ID not found')
      return
    }
    setIsAddingDomains(true)
    try {
      const domainList = newDomains.split(',').map(d => d.trim()).filter(d => d.length > 0)
      const response = await apiClient.post(`/organizations/${orgId}/domains`, {
        domains: domainList,
      })
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('Domains added successfully')
        setIsAddDomainDialogOpen(false)
        setNewDomains("")
        fetchDomains(orgId as string)
        refetchOrganizations()
        dispatch(clearDashboardCache())

        // Trigger scan for each added domain and poll status
        for (const domain of domainList) {
          try {
            // Get org_id as string for scan endpoint
            const orgIdString = typeof orgId === 'string' ? orgId : String(orgId)
            
            // Trigger domain scan
            const scanResponse = await apiClient.scanDomain(domain, orgIdString)
            
            if (scanResponse.error) {
              console.warn(`Failed to trigger scan for domain ${domain}:`, scanResponse.error)
              continue
            }

            const jobId = scanResponse.data?.jobId
            if (!jobId) {
              console.warn(`No job ID returned for domain ${domain} scan`)
              continue
            }

            // Show toast when scan is triggered
            toast.info(`Domain scan for "${domain}" has started. Checking status every 10 seconds...`)

            // Poll job status every 10 seconds
            let pollAttempts = 0
            const maxPollAttempts = 60 // 10 minutes max (60 * 10 seconds)
            let jobStatus = 'pending'
            let lastShownStatus: string | null = null

            while (pollAttempts < maxPollAttempts) {
              await new Promise(resolve => setTimeout(resolve, 10000)) // Wait 10 seconds

              try {
                // Use fetch directly with Cache-Control headers to bypass API client cache
                const apiUrl = `/api/proxy/cs-domains/scan/job/${jobId}`
                const token = localStorage.getItem('cybercube_token') || localStorage.getItem('cyber_cube_auth_token')

                const headers: Record<string, string> = {
                  'Content-Type': 'application/json',
                  'Accept': 'application/json',
                  'Cache-Control': 'no-cache, no-store, must-revalidate',
                  'Pragma': 'no-cache',
                  'Expires': '0',
                }

                if (token) {
                  headers['Authorization'] = `Bearer ${token}`
                }

                const pollResponse = await fetch(apiUrl, {
                  method: 'GET',
                  headers,
                  cache: 'no-store',
                })

                if (!pollResponse.ok) {
                  const errorData = await pollResponse.json().catch(() => ({}))
                  throw new Error(errorData.message || errorData.error || `HTTP ${pollResponse.status}`)
                }

                const pollData = await pollResponse.json()
                const jobStatusResponse = {
                  data: pollData,
                  error: undefined,
                  status: pollResponse.status,
                }

                // Extract status from response
                jobStatus = jobStatusResponse.data?.job?.status ||
                           jobStatusResponse.data?.status ||
                           jobStatusResponse.data?.state ||
                           'pending'

                pollAttempts++

                // Normalize status to lowercase for comparison
                const normalizedStatus = jobStatus?.toLowerCase() || 'pending'

                // Show toast when scan is running (or similar intermediate states)
                if (normalizedStatus === 'running' || normalizedStatus === 'inprogress' || normalizedStatus === 'processing') {
                  if (lastShownStatus !== normalizedStatus) {
                    toast.info(`Domain scan for "${domain}" is running. This may take a few minutes.`)
                    lastShownStatus = normalizedStatus
                  }
                }

                // If status is success or completed, break the loop
                if (normalizedStatus === 'success' || normalizedStatus === 'completed') {
                  const responseMessage = jobStatusResponse.data?.message ||
                                         jobStatusResponse.data?.job?.message ||
                                         `Domain scan for "${domain}" completed successfully.`
                  toast.success(responseMessage)
                  break
                }

                // If status is failed or error, also break to show error message
                if (normalizedStatus === 'failed' || normalizedStatus === 'error') {
                  const responseMessage = jobStatusResponse.data?.message ||
                                         jobStatusResponse.data?.job?.message ||
                                         `Scan failed for ${domain}`
                  toast.error(responseMessage)
                  break
                }
              } catch (err: any) {
                console.warn(`Error polling job status for domain ${domain}:`, err)
                pollAttempts++
                // Continue polling on error
              }
            }

            // If still pending after max attempts
            if (jobStatus === 'pending' && pollAttempts >= maxPollAttempts) {
              toast.warning(`Scan for ${domain} is still pending after ${maxPollAttempts * 10} seconds`)
            }
          } catch (err: any) {
            console.warn(`Failed to scan domain ${domain}:`, err)
            // Don't show error toast for scan failures, just log
          }
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to add domains')
    } finally {
      setIsAddingDomains(false)
    }
  }

  const openRemoveDomainModal = (domain: { id: number; domain?: string; name?: string }) => {
    setDomainToRemove({
      id: domain.id,
      name: domain.domain || domain.name || String(domain.id),
    })
  }

  const confirmRemoveDomain = async () => {
    if (!domainToRemove) return
    const domainId = domainToRemove.id
    setIsRemovingDomain(true)
    try {
      const response = await apiClient.delete(`/organizations/domains/${domainId}`)
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('Domain removed successfully')
        setDomainToRemove(null)
        const orgId = getOrgIdFromOrganization(organization) || resolvedParams?.id
        if (orgId) fetchDomains(orgId as string)
        refetchOrganizations()
        dispatch(clearDashboardCache())
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to remove domain')
    } finally {
      setIsRemovingDomain(false)
    }
  }

  if (isLoading || !organization) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const orgId = getOrgIdFromOrganization(organization) || resolvedParams?.id || 'N/A'
  const orgName = organization.brandName || organization.brand_name || organization.name || 'Unnamed Organization'
  const regions = organization.regions || (organization.region ? [organization.region] : [])
  const countries = Array.isArray(organization.country) 
    ? organization.country 
    : (organization.countries || (organization.country ? [organization.country] : []))
  const industries = Array.isArray(organization.industry)
    ? organization.industry
    : (organization.industries || (organization.industry ? [organization.industry] : []))
  const subRegions = organization.subRegions || []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Building2 className="h-5 w-5" />
        <div>
          <h1 className="text-3xl font-bold">{orgName}</h1>
          <p className="text-sm text-muted-foreground">Brand ID {orgId}</p>
        </div>
        <Badge variant="default">{organization.status || 'Active'}</Badge>
        {organization.subscription && (
          <Badge variant="outline">{organization.subscription}</Badge>
        )}
        {canEditOrganization && (
          <div className="ml-auto">
            <Button 
              size="sm" 
              variant="outline" 
              className="bg-transparent"
              asChild
            >
              <Link href={`/global-settings/organizations/${idFromRoute ?? resolvedParams?.id ?? organization?.id ?? orgId}/edit`}>
                Edit Organization
              </Link>
            </Button>
          </div>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="domains">Domains</TabsTrigger>
          <TabsTrigger value="whitelist">Whitelisted Profiles</TabsTrigger>
          <TabsTrigger value="policy">Policies</TabsTrigger>
          <TabsTrigger value="initial-scan">Initial Scan</TabsTrigger>
          <TabsTrigger value="assets">CubeSight Assets</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Organization Profile</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Countries</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {countries.length > 0 ? (
                    countries.map((country, idx) => (
                      <Badge key={idx} variant="outline">
                        {country}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">N/A</span>
                  )}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Industries</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {industries.length > 0 ? (
                    industries.map((industry, idx) => (
                      <Badge key={idx} variant="outline">
                        {industry}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">N/A</span>
                  )}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Regions</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {regions.length > 0 ? (
                    regions.map((region, idx) => (
                      <Badge key={idx} variant="outline">
                        {region}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">N/A</span>
                  )}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Sub-Regions</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {subRegions.length > 0 ? (
                    subRegions.map((subRegion, idx) => (
                      <Badge key={idx} variant="outline">
                        {subRegion}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">N/A</span>
                  )}
                </div>
              </div>
              {assignedSubscriptions.length > 0 && (
                <div className="rounded-lg border border-border bg-muted/20 p-3 md:col-span-2">
                  <p className="text-xs text-muted-foreground">Assigned subscriptions</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {assignedSubscriptions.map((sub) => (
                      <Link key={sub.id} href={`/global-settings/subscriptions/${sub.id}`}>
                        <Badge variant="secondary" className="cursor-pointer hover:bg-muted">
                          {sub.subscriptionName ?? sub.name ?? `Subscription ${sub.id}`}
                          {sub.status ? ` (${sub.status})` : ""}
                        </Badge>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="domains" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <CardTitle>Domains & Brand Names</CardTitle>
              {canEditOrganization && (
                <Button size="sm" onClick={() => setIsAddDomainDialogOpen(true)}>Add Domain</Button>
              )}
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border bg-card/60">
                {isLoadingDomains ? (
                  <div className="flex items-center justify-center p-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Domain</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {domains.length > 0 ? (
                        domains.map((domain: any) => (
                          <TableRow key={domain.id || domain.domain} className="text-sm">
                            <TableCell className="font-semibold text-foreground">{domain.domain || domain.name}</TableCell>
                            <TableCell>
                              <Badge variant={domain.status === 'approved' || domain.isShared === false ? "default" : "secondary"}>
                                {domain.status === 'pending' ? 'Pending' : domain.isShared ? 'Shared' : 'Active'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {domain.isShared ? 'Shared Domain' : 'Organization Domain'}
                            </TableCell>
                            <TableCell>
                              {domain.fromRawData ? (
                                <span className="text-xs text-muted-foreground">From Organization Data</span>
                              ) : canEditOrganization ? (
                                <Button 
                                  size="sm" 
                                  variant="ghost"
                                  onClick={() => openRemoveDomainModal(domain)}
                                >
                                  Remove
                                </Button>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center text-muted-foreground">
                            No domains configured
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="whitelist" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <CardTitle>Whitelisted Social Profiles</CardTitle>
              {canEditOrganization && <Button size="sm">Add Profile</Button>}
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">Whitelist functionality coming soon</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="policy" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Policy Controls</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">SLA Tier</p>
                {canEditOrganization ? (
                  <Select defaultValue="Gold">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["Bronze", "Silver", "Gold", "Platinum"].map((tier) => (
                        <SelectItem key={tier} value={tier}>
                          {tier}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-sm text-muted-foreground">Gold</p>
                )}
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Grace Days</p>
                {canEditOrganization ? <Input defaultValue="14" /> : <p className="text-sm text-muted-foreground">14</p>}
              </div>
              <div className="space-y-2 md:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notes</p>
                {canEditOrganization ? <Textarea rows={3} placeholder="Policy notes or SLA exceptions" /> : <p className="text-sm text-muted-foreground">—</p>}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="initial-scan" className="mt-4 space-y-4">
          {/* Assets initial scan */}
          <Card>
            <CardHeader>
              <CardTitle>Assets – Initial Scan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="scanFrequency">Frequency</Label>
                {canEditOrganization ? (
                  <Select value={scanFrequency} onValueChange={setScanFrequency}>
                    <SelectTrigger id="scanFrequency" className="w-full md:w-[300px]">
                      <SelectValue placeholder="Select frequency" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hourly">Hourly</SelectItem>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-sm text-muted-foreground capitalize">{scanFrequency}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Set how often the initial scan should run for assets (domains, hostnames, certificates, IPs) for this organization.
                </p>
              </div>
              {canEditOrganization && (
              <div className="pt-4">
                <Button
                  onClick={async () => {
                    if (!resolvedParams?.id) {
                      toast.error('Organization ID not found')
                      return
                    }
                    const orgId = getOrgIdFromOrganization(organization) || resolvedParams.id
                    if (!orgId) {
                      toast.error('Organization ID not found')
                      return
                    }
                    
                    setIsScanning(true)
                    try {
                      // Get organization domains for scanning
                      let domainList: any[] = []
                      
                      // First, try to get domains from the API endpoint
                      try {
                        const orgDomains = await apiClient.get(`/organizations/${orgId}/domains`)
                        if (orgDomains.data && Array.isArray(orgDomains.data) && orgDomains.data.length > 0) {
                          domainList = orgDomains.data
                        }
                      } catch (err) {
                        console.warn('Failed to fetch domains from API endpoint:', err)
                      }
                      
                      // If no domains from API, extract from rawData.domains
                      if (domainList.length === 0 && organization?.rawData?.domains) {
                        domainList = organization.rawData.domains.map((item: any) => {
                          const domainName = item?.name?.name || item?.name || item?.domain
                          return domainName ? { domain: domainName, name: domainName } : null
                        }).filter((item: any) => item !== null)
                      }
                      
                      // If still no domains, use the top-level domain field
                      if (domainList.length === 0 && organization?.domain) {
                        domainList = [{ domain: organization.domain, name: organization.domain }]
                      }
                      
                      if (domainList.length === 0) {
                        toast.error('No domains found for this organization. Please add domains first.')
                        setIsScanning(false)
                        return
                      }

                      // Get org_id as string for API calls
                      
                      // Step 1: Trigger scan for each domain
                      const errors: string[] = []
                      
                      for (const domain of domainList) {
                        const domainName = domain.domain || domain.name
                        if (!domainName) continue
                        
                        try {
                          await apiClient.post(`/cs-domains/scan/${encodeURIComponent(domainName)}`, {})
                        } catch (err: any) {
                          const errorMsg = err.message || err.error || String(err)
                          errors.push(`Domain ${domainName}: ${errorMsg}`)
                        }
                      }
                      
                      // Step 2: Trigger organization-level scan
                      let jobId: string | null = null
                      let orgScanMessage: string | null = null
                      try {
                        const orgScanResponse = await apiClient.post(`/cs-domains/scan/organization/${resolvedParams?.id}`, {
                          frequency: scanFrequency,
                        })
                        
                        if (orgScanResponse.error) {
                          // Show error message from response
                          const errorMsg = orgScanResponse.error || orgScanResponse.message || 'Failed to initiate organization scan'
                          toast.error(errorMsg)
                          setIsScanning(false)
                          return
                        }
                        
                        // Extract job ID from response
                        jobId = orgScanResponse.data?.jobId || 
                                orgScanResponse.data?.job_id || 
                                orgScanResponse.data?.id ||
                                orgScanResponse.data?.job?.id ||
                                null
                        
                        // Extract message from response
                        orgScanMessage = orgScanResponse.data?.message || 
                                        orgScanResponse.message || 
                                        orgScanResponse.data?.job?.message ||
                                        null
                        
                        // Show message from response if available
                        if (orgScanMessage) {
                          toast.success(orgScanMessage)
                        } else if (jobId) {
                          toast.success(`Scan initiated. Job ID: ${jobId}`)
                        }
                        
                        if (!jobId) {
                          console.warn('No job ID returned from organization scan:', orgScanResponse.data)
                        }
                      } catch (err: any) {
                        // Show error message from exception
                        const errorMsg = err.message || err.error || err.response?.data?.message || 'Failed to initiate organization scan'
                        toast.error(errorMsg)
                        setIsScanning(false)
                        return
                      }
                      
                      // Step 3: Poll job status every 10 seconds until success status is received
                      if (jobId) {
                        let jobStatus = 'pending'
                        let pollAttempts = 0
                        const maxPollAttempts = 60 // 10 minutes max (60 * 10 seconds)
                        let lastJobResponse: any = null
                        let lastShownStatus: string | null = null
                        
                        // Poll job status every 10 seconds until status is success or completed
                        // Continue polling for intermediate states: pending, running, inprogress, etc.
                        while (pollAttempts < maxPollAttempts) {
                          await new Promise(resolve => setTimeout(resolve, 10000)) // Wait 10 seconds
                          
                          try {
                            // Use fetch directly with Cache-Control headers to bypass API client cache
                            // This ensures each poll request gets fresh data without query parameters
                            const apiUrl = `/api/proxy/cs-domains/scan/job/${jobId}`
                            const token = localStorage.getItem('cybercube_token') || localStorage.getItem('cyber_cube_auth_token')
                            
                            const headers: Record<string, string> = {
                              'Content-Type': 'application/json',
                              'Accept': 'application/json',
                              'Cache-Control': 'no-cache, no-store, must-revalidate',
                              'Pragma': 'no-cache',
                              'Expires': '0',
                            }
                            
                            if (token) {
                              headers['Authorization'] = `Bearer ${token}`
                            }
                            
                            const response = await fetch(apiUrl, {
                              method: 'GET',
                              headers,
                              cache: 'no-store', // Browser-level cache bypass
                            })
                            
                            if (!response.ok) {
                              const errorData = await response.json().catch(() => ({}))
                              throw new Error(errorData.message || errorData.error || `HTTP ${response.status}`)
                            }
                            
                            const data = await response.json()
                            const jobStatusResponse = {
                              data: data,
                              error: undefined,
                              status: response.status,
                            }
                            
                            lastJobResponse = jobStatusResponse.data
                            
                            // Extract status from response (check multiple possible paths)
                            jobStatus = jobStatusResponse.data?.job?.status || 
                                       jobStatusResponse.data?.status || 
                                       jobStatusResponse.data?.state || 
                                       'pending'
                            
                            pollAttempts++
                            
                            // Normalize status to lowercase for comparison
                            const normalizedStatus = jobStatus?.toLowerCase() || 'pending'
                            
                            // Show toast message if status is running (or similar intermediate states)
                            if (normalizedStatus === 'running' || normalizedStatus === 'inprogress' || normalizedStatus === 'processing') {
                              // Only show toast if status changed to avoid spamming
                              if (lastShownStatus !== normalizedStatus) {
                                const statusMessage = jobStatusResponse.data?.message || 
                                                     jobStatusResponse.data?.job?.message ||
                                                     `Scan is ${jobStatus}...`
                                toast.info(statusMessage)
                                lastShownStatus = normalizedStatus
                              }
                            }
                            
                            // Log progress every 60 seconds (6 attempts)
                            if (pollAttempts % 6 === 0) {
                              console.log(`Job ${jobId} status: ${jobStatus} (polling attempt ${pollAttempts})`)
                            }
                            
                            // If status is success or completed, extract assets and break the loop
                            if (normalizedStatus === 'success' || normalizedStatus === 'completed') {
                              // Extract assets from the response (assets are at top level of response)
                              if (jobStatusResponse.data) {
                                const assets = {
                                  domains: Array.isArray(jobStatusResponse.data.domains) ? jobStatusResponse.data.domains : [],
                                  certificates: Array.isArray(jobStatusResponse.data.certificates) ? jobStatusResponse.data.certificates : [],
                                  hostnames: Array.isArray(jobStatusResponse.data.hostnames) ? jobStatusResponse.data.hostnames : [],
                                  ips: Array.isArray(jobStatusResponse.data.ips) ? jobStatusResponse.data.ips : [],
                                }
                                setScanAssets(assets)
                              }
                              break
                            }
                            
                            // If status is failed or error, also break to show error message
                            if (normalizedStatus === 'failed' || normalizedStatus === 'error') {
                              break
                            }
                            
                            // Continue polling for all other states: pending, running, inprogress, processing, etc.
                            // The loop will continue until success, completed, failed, error, or max attempts
                          } catch (err: any) {
                            console.warn('Error polling job status:', err)
                            pollAttempts++
                            // Continue polling on error
                          }
                        }
                        
                        // Show message from response
                        if (lastJobResponse) {
                          const responseMessage = lastJobResponse.message || 
                                                 lastJobResponse.job?.message ||
                                                 lastJobResponse.data?.message ||
                                                 null
                          
                          if (responseMessage) {
                            // Determine toast type based on status
                            if (jobStatus === 'completed' || jobStatus === 'success') {
                              toast.success(responseMessage)
                            } else if (jobStatus === 'failed' || jobStatus === 'error') {
                              toast.error(responseMessage)
                            } else if (jobStatus === 'pending' && pollAttempts >= maxPollAttempts) {
                              toast.warning(responseMessage || `Scan job ${jobId} is still pending after ${maxPollAttempts * 5} seconds`)
                            } else {
                              toast.success(responseMessage)
                            }
                          } else {
                            // Fallback if no message in response
                            if (jobStatus === 'pending' && pollAttempts >= maxPollAttempts) {
                              toast.warning(`Scan job ${jobId} is still pending after ${maxPollAttempts * 5} seconds`)
                            } else if (jobStatus === 'completed' || jobStatus === 'success') {
                              toast.success(`Scan completed. Status: ${jobStatus}`)
                            } else if (jobStatus === 'failed' || jobStatus === 'error') {
                              toast.error(`Scan failed. Status: ${jobStatus}`)
                            } else {
                              toast.success(`Scan job status: ${jobStatus}`)
                            }
                          }
                        }
                      } else {
                        // If no job ID, show messages from domain scan responses
                        if (errors.length === 0) {
                          // Try to show message from org scan response if available
                          if (orgScanMessage) {
                            toast.success(orgScanMessage)
                          } else {
                            toast.success('Initial scan initiated successfully')
                          }
                        } else if (errors.length < domainList.length) {
                          toast.warning(`Scan initiated with some issues: ${errors.slice(0, 2).join('; ')}`)
                        } else {
                          toast.error(`Scan failed: ${errors.slice(0, 2).join('; ')}`)
                        }
                      }
                    } catch (err: any) {
                      toast.error(err.message || 'Failed to initiate scan')
                    } finally {
                      setIsScanning(false)
                    }
                  }}
                  disabled={isScanning}
                  className="w-full sm:w-auto"
                >
                  {isScanning ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Initiating Scan...
                    </>
                  ) : (
                    <>
                      <Scan className="mr-2 h-4 w-4" />
                      Start Scan
                    </>
                  )}
                </Button>
              </div>
              )}
            </CardContent>
          </Card>

          {/* Findings initial scan */}
          <Card>
            <CardHeader>
              <CardTitle>Findings – Initial Scan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="findingsScanFrequency">Frequency</Label>
                {canEditOrganization ? (
                  <Select value={findingsScanFrequency} onValueChange={setFindingsScanFrequency}>
                    <SelectTrigger id="findingsScanFrequency" className="w-full md:w-[300px]">
                      <SelectValue placeholder="Select frequency" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hourly">Hourly</SelectItem>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-sm text-muted-foreground capitalize">{findingsScanFrequency}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Set how often the initial scan should run for findings (issues) for this organization.
                </p>
              </div>
              {canEditOrganization && (
                <div className="pt-4 flex flex-wrap items-center gap-3">
                  <div className="space-y-2">
                    <Label>Asset types</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full sm:w-[260px] justify-between" disabled={isFindingsScanning}>
                          <span className="truncate">
                            {findingsScanAssetInputs.length === 0
                              ? "Select types..."
                              : findingsScanAssetInputs.length <= 2
                                ? findingsScanAssetInputs.join(", ")
                                : `${findingsScanAssetInputs.length} types selected`}
                          </span>
                          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[260px] p-2" align="start">
                        <div className="max-h-[280px] overflow-y-auto space-y-2">
                          {FINDINGS_SCAN_ASSET_TYPE_OPTIONS.map((option) => (
                            <label
                              key={option}
                              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm cursor-pointer hover:bg-accent"
                            >
                              <Checkbox
                                checked={findingsScanAssetInputs.includes(option)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setFindingsScanAssetInputs((prev) => [...prev, option].sort())
                                  } else {
                                    setFindingsScanAssetInputs((prev) => prev.filter((t) => t !== option))
                                  }
                                }}
                              />
                              {option}
                            </label>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground mt-2 pt-2 border-t">Scan can run for multiple types at once.</p>
                      </PopoverContent>
                    </Popover>
                    <p className="text-xs text-muted-foreground">Types sent as asset_input; one scan job per type.</p>
                  </div>
                  <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-end">
                    <Button
                      onClick={async () => {
                        if (!resolvedParams?.id) {
                          toast.error('Organization ID not found')
                          return
                        }
                        const orgId = getOrgIdFromOrganization(organization) || resolvedParams.id
                        if (!orgId) {
                          toast.error('Organization ID not found')
                          return
                        }
                        const numericOrgId = typeof organization?.id === 'number' ? organization.id : Number(resolvedParams.id)
                        if (!numericOrgId || Number.isNaN(numericOrgId)) {
                          toast.error('Organization ID must be numeric for findings scan.')
                          return
                        }
                        if (findingsScanAssetInputs.length === 0) {
                          toast.error('Select at least one asset type.')
                          return
                        }
                        setIsFindingsScanning(true)
                        setFindingsScanStatus('Initiating...')
                        const orgIdStr = String(orgId)
                        let atLeastOneStarted = false
                        try {
                          // Process one asset type at a time: start scan → poll until complete → then next type
                          for (const assetInput of findingsScanAssetInputs) {
                            let targets: string[] = []
                            try {
                              if (assetInput === 'Domain') {
                                let domainList: any[] = []
                                try {
                                  const orgDomains = await apiClient.get(`/organizations/${orgIdStr}/domains`)
                                  if (orgDomains.data && Array.isArray(orgDomains.data)) domainList = orgDomains.data
                                } catch { /* fallback below */ }
                                if (domainList.length === 0 && organization?.rawData?.domains) {
                                  domainList = organization.rawData.domains.map((item: any) => ({
                                    domain: item?.name?.name || item?.name || item?.domain,
                                    name: item?.name?.name || item?.name || item?.domain,
                                  })).filter((d: any) => d.domain || d.name)
                                }
                                if (domainList.length === 0 && organization?.domain) {
                                  domainList = [{ domain: organization.domain, name: organization.domain }]
                                }
                                targets = domainList.map((d: any) => d.domain || d.name || d.domain_name).filter(Boolean)
                              } else if (assetInput === 'Hostname') {
                                const res = await apiClient.getHostnames(orgIdStr, { page: 1, limit: 5000 })
                                const raw = res?.data
                                const list = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' && Array.isArray((raw as any).data)) ? (raw as any).data : []
                                targets = list.map((h: any) => h.hostname || h.name).filter(Boolean)
                              } else if (assetInput === 'IP') {
                                const res = await apiClient.get(`/cs-ips?org_id=${encodeURIComponent(orgIdStr)}`, undefined, true)
                                const raw = res?.data
                                const list = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' && Array.isArray((raw as any).data)) ? (raw as any).data : (Array.isArray((res as any)?.data?.items) ? (res as any).data.items : [])
                                targets = list.map((i: any) => i.ip_address || i.ip || i.name).filter(Boolean)
                              } else if (assetInput === 'Website') {
                                const res = await apiClient.get(`/cs-websites?org_id=${encodeURIComponent(orgIdStr)}`, undefined, true)
                                const raw = res?.data
                                const list = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' && Array.isArray((raw as any).data)) ? (raw as any).data : []
                                targets = list.map((w: any) => w.url || w.hostname || w.name).filter(Boolean)
                              }
                            } catch (err: any) {
                              console.warn(`[Findings scan] Failed to fetch targets for ${assetInput}:`, err?.message ?? err)
                              toast.warning(`${assetInput}: could not load targets (${err?.message ?? 'request failed'}). Skipping.`)
                              continue
                            }
                            if (!targets || targets.length === 0) {
                              toast.warning(`${assetInput}: no targets found. Add assets for this type or it will be skipped.`)
                              continue
                            }
                            const res = await fetch('/api/scans/run-by-targets', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                asset_input: assetInput === 'Website' ? 'Web' : assetInput,
                                org_id: numericOrgId,
                                ...(targets.length > 0 ? { targets } : {}),
                              }),
                            })
                            const data = await res.json().catch(() => ({}))
                            if (!res.ok) {
                              toast.error(data?.error ?? data?.message ?? `Scan (${assetInput}) failed`)
                              continue
                            }
                            const jobId = data?.jobId ?? data?.job_id ?? data?.id
                            if (!jobId) {
                              toast.warning(`${assetInput}: no job ID returned. Skipping.`)
                              continue
                            }
                            atLeastOneStarted = true
                            setFindingsScanStatus(`${assetInput}: starting...`)
                            const scanToastId = toast.loading(
                              `${assetInput} scan running…`,
                              {
                                duration: Number.POSITIVE_INFINITY,
                                description: (
                                  <div className="mt-2 w-full">
                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                      <div
                                        className="h-full rounded-full bg-primary"
                                        style={{
                                          width: '40%',
                                          animation: 'scan-running-bar 1.5s ease-in-out infinite',
                                        }}
                                      />
                                    </div>
                                  </div>
                                ),
                              }
                            )
                            let pollAttempts = 0
                            const maxPollAttempts = 180
                            let jobFailed = false
                            while (pollAttempts < maxPollAttempts) {
                              await new Promise((r) => setTimeout(r, 10000))
                              try {
                                const jobRes = await fetch(`/api/scans/jobs/${encodeURIComponent(jobId)}?t=${Date.now()}`, {
                                  method: 'GET',
                                  headers: { Accept: 'application/json', 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
                                  cache: 'no-store',
                                })
                                if (!jobRes.ok) continue
                                const jobData = await jobRes.json()
                                const raw = jobData?.status ?? jobData?.state ?? jobData?.job?.status ?? 'pending'
                                const normalized = String(raw).toLowerCase()
                                if (normalized === 'completed' || normalized === 'complete' || normalized === 'success') {
                                  setFindingsScanStatus(`${assetInput}: complete`)
                                  toast.dismiss(scanToastId)
                                  toast.success(`${assetInput} scan completed.`)
                                  break
                                }
                                if (normalized === 'failed' || normalized === 'error') {
                                  toast.dismiss(scanToastId)
                                  toast.error(jobData?.message ?? jobData?.error ?? `${assetInput} scan failed: ${raw}`)
                                  jobFailed = true
                                  break
                                }
                                setFindingsScanStatus(`${assetInput}: ${raw}`)
                              } catch {
                                setFindingsScanStatus(`${assetInput}: checking...`)
                              }
                              pollAttempts++
                            }
                            if (pollAttempts >= maxPollAttempts && !jobFailed) {
                              toast.dismiss(scanToastId)
                              toast.warning(`${assetInput} scan still in progress. Moving to next type.`)
                            }
                          }
                          if (!atLeastOneStarted) {
                            toast.error('No scan jobs started. Add assets for the selected types or try other types.')
                          } else {
                            setFindingsScanStatus('All done')
                          }
                        } catch (err: any) {
                          toast.error(err?.message ?? 'Failed to initiate findings scan')
                        } finally {
                          setFindingsScanStatus(null)
                          setIsFindingsScanning(false)
                        }
                      }}
                      disabled={isFindingsScanning}
                      className="w-full sm:w-auto"
                    >
                      {isFindingsScanning ? (
                        'Scanning…'
                      ) : (
                        <>
                          <Scan className="mr-2 h-4 w-4" />
                          Start Findings Scan
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="assets" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>CubeSight Assets</CardTitle>
              <p className="text-sm text-muted-foreground">
                Paginated list of domains and hostnames discovered for this organization. Counts from API: Domains {assetsDomainsTotal}, Hostnames {assetsHostnamesTotal}.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <Tabs value={assetsSubTab} onValueChange={(v) => setAssetsSubTab(v as "domains" | "hostnames")}>
                <TabsList>
                  <TabsTrigger value="domains">Domains ({assetsDomainsTotal})</TabsTrigger>
                  <TabsTrigger value="hostnames">Hostnames ({assetsHostnamesTotal})</TabsTrigger>
                </TabsList>
                <TabsContent value="domains" className="mt-4 space-y-3">
                  <div className="rounded-lg border border-border bg-card/60">
                    {assetsDomainsLoading ? (
                      <div className="flex items-center justify-center p-8">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : (
                      <>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Domain</TableHead>
                              <TableHead>Organization</TableHead>
                              <TableHead>Created</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {assetsDomains.length > 0 ? (
                              assetsDomains.map((row: any) => (
                                <TableRow key={row.id ?? row.domain_name}>
                                  <TableCell className="font-medium">{row.domain_name ?? row.domain ?? row.name ?? "—"}</TableCell>
                                  <TableCell className="text-muted-foreground">{row.organization?.org_id ?? row.org_id ?? "—"}</TableCell>
                                  <TableCell className="text-muted-foreground text-sm">{row.createdAt ? new Date(row.createdAt).toLocaleDateString() : "—"}</TableCell>
                                </TableRow>
                              ))
                            ) : (
                              <TableRow>
                                <TableCell colSpan={3} className="text-center text-muted-foreground">
                                  No domains found
                                </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                        <div className="flex items-center justify-between border-t border-border px-4 py-2">
                          <span className="text-sm text-muted-foreground">
                            {assetsDomainsTotal > 0
                              ? `Page ${assetsDomainsPage} of ${Math.ceil(assetsDomainsTotal / assetsDomainsLimit)} (${assetsDomainsTotal} total)`
                              : "No results"}
                          </span>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={assetsDomainsPage <= 1 || assetsDomainsLoading}
                              onClick={() => setAssetsDomainsPage((p) => Math.max(1, p - 1))}
                            >
                              Previous
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={assetsDomainsPage >= Math.ceil(assetsDomainsTotal / assetsDomainsLimit) || assetsDomainsLoading}
                              onClick={() => setAssetsDomainsPage((p) => p + 1)}
                            >
                              Next
                            </Button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </TabsContent>
                <TabsContent value="hostnames" className="mt-4 space-y-3">
                  <div className="rounded-lg border border-border bg-card/60">
                    {assetsHostnamesLoading ? (
                      <div className="flex items-center justify-center p-8">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : (
                      <>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Hostname</TableHead>
                              <TableHead>Organization</TableHead>
                              <TableHead>Created</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {assetsHostnames.length > 0 ? (
                              assetsHostnames.map((row: any) => (
                                <TableRow key={row.id ?? row.hostname}>
                                  <TableCell className="font-medium">{row.hostname ?? row.name ?? "—"}</TableCell>
                                  <TableCell className="text-muted-foreground">{row.organization?.org_id ?? row.org_id ?? "—"}</TableCell>
                                  <TableCell className="text-muted-foreground text-sm">{row.createdAt ? new Date(row.createdAt).toLocaleDateString() : "—"}</TableCell>
                                </TableRow>
                              ))
                            ) : (
                              <TableRow>
                                <TableCell colSpan={3} className="text-center text-muted-foreground">
                                  No hostnames found
                                </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                        <div className="flex items-center justify-between border-t border-border px-4 py-2">
                          <span className="text-sm text-muted-foreground">
                            {assetsHostnamesTotal > 0
                              ? `Page ${assetsHostnamesPage} of ${Math.ceil(assetsHostnamesTotal / assetsHostnamesLimit)} (${assetsHostnamesTotal} total)`
                              : "No results"}
                          </span>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={assetsHostnamesPage <= 1 || assetsHostnamesLoading}
                              onClick={() => setAssetsHostnamesPage((p) => Math.max(1, p - 1))}
                            >
                              Previous
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={assetsHostnamesPage >= Math.ceil(assetsHostnamesTotal / assetsHostnamesLimit) || assetsHostnamesLoading}
                              onClick={() => setAssetsHostnamesPage((p) => p + 1)}
                            >
                              Next
                            </Button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Audit Log</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border bg-card/60">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ID</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Actor</TableHead>
                      <TableHead>Timestamp</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground">
                        Audit log functionality coming soon
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Domain Dialog */}
      <Dialog open={isAddDomainDialogOpen} onOpenChange={setIsAddDomainDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Domains</DialogTitle>
            <DialogDescription>
              Add one or more domains to this organization. Separate multiple domains with commas.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="newDomains">Domains *</Label>
              <Textarea
                id="newDomains"
                value={newDomains}
                onChange={(e) => setNewDomains(e.target.value)}
                placeholder="example.com, www.example.com, api.example.com"
                rows={4}
              />
              <p className="text-xs text-muted-foreground">
                Enter domains separated by commas. Each domain will be added to the organization.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddDomainDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddDomains} disabled={isAddingDomains || !newDomains.trim()}>
              {isAddingDomains ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Add Domains
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeleteConfirmationModal
        isOpen={domainToRemove !== null}
        onClose={() => setDomainToRemove(null)}
        onConfirm={confirmRemoveDomain}
        title="Remove domain"
        description={
          domainToRemove
            ? `Are you sure you want to remove "${domainToRemove.name}" from this organization? This action cannot be undone.`
            : ""
        }
        itemName={domainToRemove?.name}
        isLoading={isRemovingDomain}
      />
    </div>
  )
}
