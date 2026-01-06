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
import { Building2, ShieldCheck, Loader2 } from "lucide-react"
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

  const fetchDomains = useCallback(async (orgId: string | number) => {
    setIsLoadingDomains(true)
    try {
      const response = await apiClient.get(`/organizations/domains?org_id=${orgId}`)
      if (!response.error && response.data) {
        setDomains(Array.isArray(response.data) ? response.data : [])
      }
    } catch (err: any) {
      console.error('Failed to fetch domains:', err)
      setDomains([])
    } finally {
      setIsLoadingDomains(false)
    }
  }, [])

  useEffect(() => {
    if (resolvedParams?.id) {
      const orgId = getOrgIdFromOrganization(organization) || resolvedParams.id
      if (orgId) {
        fetchDomains(orgId as string)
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
      const response = await apiClient.post(`/organizations/domains?org_id=${orgId}`, {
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
                              <Button 
                                size="sm" 
                                variant="ghost"
                                onClick={() => handleRemoveDomain(domain.id)}
                              >
                                Remove
                              </Button>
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
                  const orgId = getOrgIdFromOrganization(organization) || resolvedParams?.id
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
