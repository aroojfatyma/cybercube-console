"use client"

import { useMemo, useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Building2, ShieldCheck, Loader2, Scan } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"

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
  const [activeTab, setActiveTab] = useState("overview")
  const [organization, setOrganization] = useState<Organization | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [resolvedParams, setResolvedParams] = useState<{ id: string } | null>(null)
  const [domains, setDomains] = useState<any[]>([])
  const [isLoadingDomains, setIsLoadingDomains] = useState(false)
  const [isAddDomainDialogOpen, setIsAddDomainDialogOpen] = useState(false)
  const [newDomains, setNewDomains] = useState("")
  const [isAddingDomains, setIsAddingDomains] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editBrandName, setEditBrandName] = useState("")
  const [editDomain, setEditDomain] = useState("")
  const [editCountry, setEditCountry] = useState("")
  const [editRegion, setEditRegion] = useState("")
  const [editIndustry, setEditIndustry] = useState("")
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const [scanFrequency, setScanFrequency] = useState("daily")
  const [isScanning, setIsScanning] = useState(false)
  const [scanAssets, setScanAssets] = useState<{
    domains: any[]
    certificates: any[]
    hostnames: any[]
    ips: any[]
  } | null>(null)

  useEffect(() => {
    params.then(setResolvedParams)
  }, [params])

  // Helper function to get org_id from organization response (prioritize org_id field)
  const getOrgIdFromOrganization = useCallback((org: Organization | null): string | number | null => {
    if (!org) return null
    // Prioritize org_id from the API response
    return org.org_id ?? org.organization_id ?? org.id ?? null
  }, [])

  useEffect(() => {
    if (!resolvedParams) return
    
    const fetchOrganization = async () => {
      setIsLoading(true)
      try {
        const response = await apiClient.get<Organization>(`/organizations/${resolvedParams.id}`)
        
        if (response.error) {
          toast.error(response.error || 'Failed to fetch organization')
          router.push('/global-settings/organizations')
        } else if (response.data) {
          setOrganization(response.data)
        }
      } catch (err: any) {
        toast.error(err.message || 'Failed to fetch organization')
        router.push('/global-settings/organizations')
      } finally {
        setIsLoading(false)
      }
    }

    fetchOrganization()
  }, [resolvedParams, router])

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
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to add domains')
    } finally {
      setIsAddingDomains(false)
    }
  }

  const handleRemoveDomain = async (domainId: number) => {
    if (!confirm('Are you sure you want to remove this domain?')) return
    try {
      const response = await apiClient.delete(`/organizations/domains/${domainId}`)
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('Domain removed successfully')
        const orgId = getOrgIdFromOrganization(organization) || resolvedParams?.id
        if (orgId) fetchDomains(orgId as string)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to remove domain')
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
        <div className="ml-auto">
          <Button 
            size="sm" 
            variant="outline" 
            className="bg-transparent"
            onClick={() => {
              if (organization) {
                setEditBrandName(organization.brandName || organization.brand_name || organization.name || "")
                setEditDomain(organization.domain || "")
                setEditCountry(organization.country || "")
                setEditRegion(organization.region || (organization.regions && organization.regions.length > 0 ? organization.regions[0] : ""))
                setEditIndustry(organization.industry || "")
                setIsEditDialogOpen(true)
              }
            }}
          >
            Edit Organization
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="domains">Domains</TabsTrigger>
          <TabsTrigger value="whitelist">Whitelisted Profiles</TabsTrigger>
          <TabsTrigger value="policy">Policies</TabsTrigger>
          <TabsTrigger value="initial-scan">Initial Scan</TabsTrigger>
          {scanAssets && (
            <TabsTrigger value="assets">Assets</TabsTrigger>
          )}
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Organization Profile</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Country</p>
                <p className="text-sm font-semibold text-foreground">{organization.country || 'N/A'}</p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <p className="text-xs text-muted-foreground">Industry</p>
                <p className="text-sm font-semibold text-foreground">{organization.industry || 'N/A'}</p>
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
                <p className="text-xs text-muted-foreground">Scope Hierarchy</p>
                <p className="text-sm text-muted-foreground">Subscription → Organization → Domain → Module</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="domains" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <CardTitle>Domains & Brand Names</CardTitle>
              <Button size="sm" onClick={() => setIsAddDomainDialogOpen(true)}>Add Domain</Button>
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
                              ) : (
                                <Button 
                                  size="sm" 
                                  variant="ghost"
                                  onClick={() => handleRemoveDomain(domain.id)}
                                >
                                  Remove
                                </Button>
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
              <Button size="sm">Add Profile</Button>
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
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Grace Days</p>
                <Input defaultValue="14" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notes</p>
                <Textarea rows={3} placeholder="Policy notes or SLA exceptions" />
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4" />
                Changes apply across CubeSight + CubeX + CubeIntel.
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="initial-scan" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Initial Scan Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="scanFrequency">Frequency</Label>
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
                <p className="text-xs text-muted-foreground">
                  Set how often the initial scan should run for this organization.
                </p>
              </div>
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
                                // Switch to assets tab if assets were found
                                if (assets.domains.length > 0 || assets.certificates.length > 0 || 
                                    assets.hostnames.length > 0 || assets.ips.length > 0) {
                                  setActiveTab('assets')
                                }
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
            </CardContent>
          </Card>
        </TabsContent>

        {scanAssets && (
          <TabsContent value="assets" className="mt-4 space-y-4">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">Domains</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{scanAssets.domains.length}</div>
                  <p className="text-xs text-muted-foreground">Total domains discovered</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">Certificates</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{scanAssets.certificates.length}</div>
                  <p className="text-xs text-muted-foreground">SSL/TLS certificates found</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">Hostnames</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{scanAssets.hostnames.length}</div>
                  <p className="text-xs text-muted-foreground">Hostnames discovered</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">IP Addresses</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{scanAssets.ips.length}</div>
                  <p className="text-xs text-muted-foreground">IP addresses found</p>
                </CardContent>
              </Card>
            </div>

            {/* Domains Table */}
            {scanAssets.domains.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Domains</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="rounded-lg border border-border bg-card/60">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Domain Name</TableHead>
                          <TableHead>Registrant</TableHead>
                          <TableHead>Nameservers</TableHead>
                          <TableHead>First Seen</TableHead>
                          <TableHead>Last Seen</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {scanAssets.domains.map((domain: any) => (
                          <TableRow key={domain.id} className="text-sm">
                            <TableCell className="font-semibold">{domain.domain_name}</TableCell>
                            <TableCell className="text-muted-foreground">{domain.registrant_name || 'N/A'}</TableCell>
                            <TableCell>
                              {domain.nameservers && domain.nameservers.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {domain.nameservers.slice(0, 2).map((ns: string, idx: number) => (
                                    <Badge key={idx} variant="outline" className="text-xs">
                                      {ns}
                                    </Badge>
                                  ))}
                                  {domain.nameservers.length > 2 && (
                                    <Badge variant="outline" className="text-xs">
                                      +{domain.nameservers.length - 2}
                                    </Badge>
                                  )}
                                </div>
                              ) : (
                                <span className="text-muted-foreground">N/A</span>
                              )}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {domain.first_seen ? new Date(domain.first_seen).toLocaleDateString() : 'N/A'}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {domain.last_seen ? new Date(domain.last_seen).toLocaleDateString() : 'N/A'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Certificates Table */}
            {scanAssets.certificates.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Certificates</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="rounded-lg border border-border bg-card/60">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Subject CN</TableHead>
                          <TableHead>Issuer</TableHead>
                          <TableHead>Valid From</TableHead>
                          <TableHead>Valid To</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {scanAssets.certificates.map((cert: any) => (
                          <TableRow key={cert.id} className="text-sm">
                            <TableCell className="font-semibold">{cert.subject_cn || 'N/A'}</TableCell>
                            <TableCell className="text-muted-foreground text-xs">
                              {cert.issuer_cn ? cert.issuer_cn.split(',')[0] : 'N/A'}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {cert.valid_from ? new Date(cert.valid_from).toLocaleDateString() : 'N/A'}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {cert.valid_to ? new Date(cert.valid_to).toLocaleDateString() : 'N/A'}
                            </TableCell>
                            <TableCell>
                              <Badge variant={cert.is_expired ? "destructive" : "default"}>
                                {cert.is_expired ? 'Expired' : 'Valid'}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Hostnames Table */}
            {scanAssets.hostnames.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Hostnames</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="rounded-lg border border-border bg-card/60">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Hostname</TableHead>
                          <TableHead>Resolved IP</TableHead>
                          <TableHead>Discovery Source</TableHead>
                          <TableHead>First Seen</TableHead>
                          <TableHead>Last Seen</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {scanAssets.hostnames.map((hostname: any) => (
                          <TableRow key={hostname.id} className="text-sm">
                            <TableCell className="font-semibold">{hostname.hostname}</TableCell>
                            <TableCell className="text-muted-foreground">{hostname.resolved_ip || 'N/A'}</TableCell>
                            <TableCell>
                              {hostname.discovery_source && hostname.discovery_source.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {hostname.discovery_source.map((source: string, idx: number) => (
                                    <Badge key={idx} variant="secondary" className="text-xs">
                                      {source}
                                    </Badge>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-muted-foreground">N/A</span>
                              )}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {hostname.first_seen ? new Date(hostname.first_seen).toLocaleDateString() : 'N/A'}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {hostname.last_seen ? new Date(hostname.last_seen).toLocaleDateString() : 'N/A'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* IPs Table */}
            {scanAssets.ips.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>IP Addresses</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="rounded-lg border border-border bg-card/60">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>IP Address</TableHead>
                          <TableHead>ASN</TableHead>
                          <TableHead>Country</TableHead>
                          <TableHead>Cloud Provider</TableHead>
                          <TableHead>First Seen</TableHead>
                          <TableHead>Last Seen</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {scanAssets.ips.map((ip: any) => (
                          <TableRow key={ip.id} className="text-sm">
                            <TableCell className="font-semibold">{ip.ip_address}</TableCell>
                            <TableCell className="text-muted-foreground">
                              {ip.asn_number ? `AS${ip.asn_number}` : 'N/A'}
                            </TableCell>
                            <TableCell className="text-muted-foreground">{ip.country || 'N/A'}</TableCell>
                            <TableCell className="text-muted-foreground">{ip.cloud_provider || 'N/A'}</TableCell>
                            <TableCell className="text-muted-foreground">
                              {ip.first_seen ? new Date(ip.first_seen).toLocaleDateString() : 'N/A'}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {ip.last_seen ? new Date(ip.last_seen).toLocaleDateString() : 'N/A'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            )}

            {scanAssets.domains.length === 0 && 
             scanAssets.certificates.length === 0 && 
             scanAssets.hostnames.length === 0 && 
             scanAssets.ips.length === 0 && (
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  No assets found in the scan results.
                </CardContent>
              </Card>
            )}
          </TabsContent>
        )}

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

      {/* Edit Organization Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Organization</DialogTitle>
            <DialogDescription>
              Update organization details.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="editBrandName">Brand Name *</Label>
              <Input
                id="editBrandName"
                value={editBrandName}
                onChange={(e) => setEditBrandName(e.target.value)}
                placeholder="Enter brand name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editDomain">Domain *</Label>
              <Input
                id="editDomain"
                value={editDomain}
                onChange={(e) => setEditDomain(e.target.value)}
                placeholder="example.com"
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="editCountry">Country</Label>
                <Input
                  id="editCountry"
                  value={editCountry}
                  onChange={(e) => setEditCountry(e.target.value)}
                  placeholder="Enter country"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="editRegion">Region</Label>
                <Input
                  id="editRegion"
                  value={editRegion}
                  onChange={(e) => setEditRegion(e.target.value)}
                  placeholder="Enter region"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="editIndustry">Industry</Label>
              <Input
                id="editIndustry"
                value={editIndustry}
                onChange={(e) => setEditIndustry(e.target.value)}
                placeholder="Enter industry"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!editBrandName.trim() || !editDomain.trim()) {
                  toast.error('Brand name and domain are required')
                  return
                }
                setIsSavingEdit(true)
                try {
                  const orgId = resolvedParams?.id
                  if (!orgId) {
                    toast.error('Organization ID not found')
                    setIsSavingEdit(false)
                    return
                  }
                  const response = await apiClient.patch(`/organizations/${orgId}`, {
                    brandName: editBrandName.trim(),
                    domain: editDomain.trim(),
                    country: editCountry.trim() || undefined,
                    region: editRegion.trim() || undefined,
                    industry: editIndustry.trim() || undefined,
                  })
                  if (response.error) {
                    toast.error(response.error)
                  } else {
                    toast.success('Organization updated successfully')
                    setIsEditDialogOpen(false)
                    // Refresh organization data
                    if (resolvedParams) {
                      const fetchResponse = await apiClient.get<Organization>(`/organizations/${resolvedParams.id}`)
                      if (!fetchResponse.error && fetchResponse.data) {
                        setOrganization(fetchResponse.data)
                      }
                    }
                  }
                } catch (err: any) {
                  const errorMsg = err?.response?.data?.message || err?.message || 'Failed to update organization'
                  const errorText = Array.isArray(errorMsg) ? errorMsg.join('. ') : errorMsg
                  toast.error(errorText)
                } finally {
                  setIsSavingEdit(false)
                }
              }}
              disabled={isSavingEdit}
            >
              {isSavingEdit ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
    </div>
  )
}
