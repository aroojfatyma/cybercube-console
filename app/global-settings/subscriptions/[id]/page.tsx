"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { AuditLogTimeline } from "@/components/audit-log-timeline"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { ShieldCheck, Users, Loader2 } from "lucide-react"
import { usePermissions } from "@/hooks/use-permissions"
import { apiClient } from "@/lib/api-client"
import { extractDomainsFromRawData } from "@/lib/api-utils"
import { subscriptionProductCatalog } from "@/lib/subscription-product-catalog"
import { toast } from "sonner"

interface Subscription {
  id?: string | number
  name?: string
  subscriptionName?: string
  status?: string
  termStart?: string
  termEnd?: string
  startDate?: string
  endDate?: string
  sla?: string
  slaTier?: string
  autoRenew?: boolean
  graceDays?: number | string
  rateLimit?: string
  numberOfUsers?: number
  organization?: {
    id?: number
    name?: string
    brandName?: string
    brand_name?: string
    org_id?: string
    organization_id?: string
    country?: string
    rawData?: any
  }
  orgs?: Array<{
    id?: number
    name?: string
    domains?: string[]
    country?: string | string[]
    rawData?: any
  }>
  moduleAccesses?: Array<{
    id?: number
    product?: string
    subModules?: string[]
  }>
  platformAccess?: string[]
}

const ledger = [
  { id: "L-102", type: "Allocation", product: "CubeX", credit: "takedown", amount: "+500", time: "2025-09-01" },
  { id: "L-103", type: "Debit", product: "CubeX", credit: "takedown", amount: "-34", time: "2025-09-04" },
  { id: "L-104", type: "Adjustment", product: "CubeSight", credit: "issues_rescan", amount: "+120", time: "2025-09-10" },
]

const auditEntries = [
  {
    id: "AUD-401",
    actor: "Admin",
    action: "subscription.activated",
    time: "2025-09-01 09:12",
    status: "confirmed" as const,
  },
  {
    id: "AUD-402",
    actor: "Billing Ops",
    action: "credits.adjustment",
    time: "2025-09-10 11:04",
    requiresReason: true,
  },
  {
    id: "AUD-403",
    actor: "System",
    action: "auto_renew.enabled",
    time: "2025-09-15 08:30",
    status: "confirmed" as const,
  },
]

const subscriptionUsers = [
  {
    id: "USR-1",
    name: "T. Hamid",
    email: "thamid@northwind.com",
    role: "Admin",
    status: "Active",
    scope: "All orgs",
  },
  {
    id: "USR-2",
    name: "R. Diaz",
    email: "rdiaz@northwind.com",
    role: "View-Only",
    status: "Invited",
    scope: "Northwind Holdings",
  },
]

export default function SubscriptionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter()
  const urlParams = useParams()
  const { canEditSubscription } = usePermissions()
  const idFromRoute = urlParams?.id as string | undefined
  const [activeTab, setActiveTab] = useState("overview")
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [subscriptionId, setSubscriptionId] = useState<string | null>(null)
  const fetchingSubscriptionRef = useRef(false)
  const [creditBalances, setCreditBalances] = useState<any[]>([])
  const [subscriptionUsers, setSubscriptionUsers] = useState<any[]>([])
  const [moduleAccesses, setModuleAccesses] = useState<any[]>([])
  const [organizationDomains, setOrganizationDomains] = useState<any[]>([])
  const [isRenewDialogOpen, setIsRenewDialogOpen] = useState(false)
  const [isCloseDialogOpen, setIsCloseDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [renewEndDate, setRenewEndDate] = useState("")
  const [isSavingModules, setIsSavingModules] = useState(false)
  const [isSavingPolicy, setIsSavingPolicy] = useState(false)
  const [isActivating, setIsActivating] = useState(false)
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false)
  const [inviteEmail, setInviteEmail] = useState("")
  const [invitePhone, setInvitePhone] = useState("")
  const [inviteRole, setInviteRole] = useState("client_admin")
  const [isInviting, setIsInviting] = useState(false)
  const [editingUserRole, setEditingUserRole] = useState<{ userId: number; currentRole: string } | null>(null)
  const [isAttachOrgDialogOpen, setIsAttachOrgDialogOpen] = useState(false)
  const [availableOrganizations, setAvailableOrganizations] = useState<any[]>([])
  const [attachOrgSearch, setAttachOrgSearch] = useState("")
  const [selectedOrgIds, setSelectedOrgIds] = useState<number[]>([])
  const [isAttachingOrgs, setIsAttachingOrgs] = useState(false)
  const [isAllocateCreditsDialogOpen, setIsAllocateCreditsDialogOpen] = useState(false)
  const [isAdjustCreditsDialogOpen, setIsAdjustCreditsDialogOpen] = useState(false)
  const [adjustCreditProduct, setAdjustCreditProduct] = useState("")
  const [adjustCreditType, setAdjustCreditType] = useState("")
  const [adjustDelta, setAdjustDelta] = useState("")
  const [adjustUnit, setAdjustUnit] = useState("")
  const [adjustReason, setAdjustReason] = useState("")
  const [isAdjusting, setIsAdjusting] = useState(false)
  const [isEditMode, setIsEditMode] = useState(false)
  const [productState, setProductState] = useState(() =>
    Object.fromEntries(
      subscriptionProductCatalog.map((product) => [
        product.name,
        {
          enabled: true,
          expanded: product.name === "CubeX",
          modules: product.modules.reduce<Record<string, boolean>>((acc, m) => {
            acc[m.key] = true
            return acc
          }, {}),
        },
      ]),
    ),
  )

  const attachDialogOrganizationsFiltered = useMemo(() => {
    if (!attachOrgSearch.trim()) return availableOrganizations
    const q = attachOrgSearch.trim().toLowerCase()
    return availableOrganizations.filter((org: any) => {
      const name = (org.brandName || org.brand_name || org.name || "").toLowerCase()
      const country = (org.country || "").toLowerCase()
      return name.includes(q) || country.includes(q)
    })
  }, [availableOrganizations, attachOrgSearch])

  const fetchOrganizationDomains = useCallback(async (orgId: number) => {
    try {
      const response = await apiClient.get(`/organizations/${orgId}/domains`)
      if (!response.error && response.data) {
        setOrganizationDomains(Array.isArray(response.data) ? response.data : [])
      }
    } catch (err: any) {
      console.error('Failed to fetch organization domains:', err)
    }
  }, [])

  const fetchSubscription = useCallback(async (id: string) => {
    // Prevent duplicate calls
    if (fetchingSubscriptionRef.current) {
      return
    }
    
    fetchingSubscriptionRef.current = true
    setIsLoading(true)
    
    try {
      const response = await apiClient.get<Subscription>(`/subscriptions/${id}`)
      
      if (response.error) {
        toast.error(response.error)
        router.push('/global-settings/subscriptions')
      } else {
        const sub = response.data
        if (sub) {
          let orgs: Array<{ id?: number; name?: string; country?: string | string[]; domains?: string[]; rawData?: any }> = sub.orgs || []
          if (orgs.length === 0 && sub.organization) {
            const domainsFromRawData = sub.organization.rawData 
              ? extractDomainsFromRawData(sub.organization.rawData)
              : []
            orgs = [{
              id: sub.organization.id,
              name: sub.organization.brandName || sub.organization.brand_name || sub.organization.name,
              country: sub.organization.country,
              domains: domainsFromRawData,
            }]
          }
          try {
            const orgsResponse = await apiClient.get<unknown[]>(`/subscriptions/${id}/organizations`)
            if (!orgsResponse.error && Array.isArray(orgsResponse.data) && orgsResponse.data.length > 0) {
              orgs = orgsResponse.data.map((o: any) => ({
                id: o.id,
                name: o.brandName || o.brand_name || o.name,
                country: o.country,
                domains: o.rawData ? extractDomainsFromRawData(o.rawData) : [],
                rawData: o.rawData,
              }))
            }
          } catch (_) {
            // keep orgs from subscription response
          }
          
          setSubscription({
            id: sub.id?.toString() || id,
            name: sub.subscriptionName || sub.name || 'Unnamed Subscription',
            status: sub.status || 'Active',
            termStart: sub.startDate || sub.termStart || '',
            termEnd: sub.endDate || sub.termEnd || '',
            sla: sub.slaTier || sub.sla || 'Gold',
            autoRenew: sub.autoRenew ?? true,
            graceDays: sub.graceDays ?? 14,
            rateLimit: sub.rateLimit || '120 req/min',
            orgs: orgs,
            organization: sub.organization,
            moduleAccesses: sub.moduleAccesses || [],
          })
          
          // Fetch domains for all organizations so view matches created data
          const orgIds = orgs.map((o) => (o as any).id).filter((id): id is number => typeof id === 'number')
          if (orgIds.length > 0) {
            try {
              const domainResponses = await Promise.all(
                orgIds.map((orgId) => apiClient.get<unknown[]>(`/organizations/${orgId}/domains`))
              )
              const merged: Array<{ domain?: string; name?: string; id?: number; organizationId?: number; organization?: { id?: number } }> = []
              domainResponses.forEach((res, i) => {
                const list = Array.isArray(res?.data) ? res.data : []
                const orgId = orgIds[i]
                list.forEach((d: any) => {
                  merged.push({
                    ...d,
                    organizationId: d.organizationId ?? orgId,
                    organization: d.organization ?? { id: orgId },
                  })
                })
              })
              setOrganizationDomains(merged)
            } catch (_) {
              const fromRaw = orgs.flatMap((o) => {
                const list = (o as any).domains
                if (!Array.isArray(list)) return []
                return list.map((domain: string) => ({
                  domain,
                  organizationId: (o as any).id,
                  organization: (o as any).id != null ? { id: (o as any).id } : undefined,
                }))
              })
              if (fromRaw.length > 0) setOrganizationDomains(fromRaw)
              else if (orgIds[0]) fetchOrganizationDomains(orgIds[0])
            }
          } else if (sub.organization?.id) {
            fetchOrganizationDomains(sub.organization.id)
          }
          
          // Set module state from API response
          if (sub.moduleAccesses && Array.isArray(sub.moduleAccesses) && sub.moduleAccesses.length > 0) {
            setModuleAccesses(sub.moduleAccesses)
            // Build product state from catalog and apply API moduleAccesses
            const newProductState = Object.fromEntries(
              subscriptionProductCatalog.map((product) => [
                product.name,
                {
                  enabled: false,
                  expanded: product.name === "CubeX",
                  modules: product.modules.reduce<Record<string, boolean>>((acc, m) => {
                    acc[m.key] = false
                    return acc
                  }, {}),
                },
              ]),
            )
            sub.moduleAccesses.forEach((ma: any) => {
              const productName =
                ma.product === "EASM" ? "CubeSight" : ma.product === "DRP" ? "CubeX" : ma.product === "CUBEINTEL" ? "CubeIntel" : "CubeIntel"
              if (newProductState[productName]) {
                newProductState[productName].enabled = true
                if (ma.subModules && Array.isArray(ma.subModules)) {
                  ma.subModules.forEach((subModule: string) => {
                    if (newProductState[productName].modules.hasOwnProperty(subModule)) {
                      newProductState[productName].modules[subModule] = true
                    }
                  })
                }
              }
            })
            setProductState(newProductState)
          } else {
            // If no moduleAccesses in response, keep default state
            setModuleAccesses([])
          }
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to fetch subscription')
      router.push('/global-settings/subscriptions')
    } finally {
      setIsLoading(false)
      fetchingSubscriptionRef.current = false
    }
  }, [router, fetchOrganizationDomains])

  const fetchCreditBalances = useCallback(async (id: string) => {
    try {
      const response = await apiClient.get(`/subscriptions/${id}/credits/balances`)
      if (!response.error && response.data) {
        setCreditBalances(Array.isArray(response.data) ? response.data : [])
      }
    } catch (err: any) {
      console.error('Failed to fetch credit balances:', err)
    }
  }, [])

  const fetchSubscriptionUsers = useCallback(async (id: string) => {
    try {
      const response = await apiClient.get(`/subscriptions/${id}/access-review`)
      if (!response.error && response.data) {
        setSubscriptionUsers(Array.isArray(response.data) ? response.data : [])
      }
    } catch (err: any) {
      console.error('Failed to fetch subscription users:', err)
    }
  }, [])

  const handleActivate = async () => {
    if (!subscriptionId) return
    setIsActivating(true)
    try {
      const response = await apiClient.post(`/subscriptions/${subscriptionId}/activate`)
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('Subscription activated successfully')
        fetchSubscription(subscriptionId)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to activate subscription')
    } finally {
      setIsActivating(false)
    }
  }

  const handleRenew = async () => {
    if (!subscriptionId || !renewEndDate) {
      toast.error('Please provide an end date')
      return
    }
    try {
      const response = await apiClient.post(`/subscriptions/${subscriptionId}/renew`, {
        endDate: renewEndDate,
      })
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('Subscription renewed successfully')
        setIsRenewDialogOpen(false)
        setRenewEndDate("")
        fetchSubscription(subscriptionId)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to renew subscription')
    }
  }

  const handleClose = async () => {
    if (!subscriptionId) return
    try {
      const response = await apiClient.post(`/subscriptions/${subscriptionId}/close`)
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('Subscription closed successfully')
        setIsCloseDialogOpen(false)
        fetchSubscription(subscriptionId)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to close subscription')
    }
  }

  const handleDelete = async () => {
    if (!subscriptionId) return
    setIsDeleting(true)
    try {
      const response = await apiClient.delete(`/subscriptions/${subscriptionId}`)
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('Subscription deleted successfully')
        setIsDeleteDialogOpen(false)
        router.push('/global-settings/subscriptions')
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete subscription')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleSaveModules = async () => {
    if (!subscriptionId) return
    setIsSavingModules(true)
    try {
      const modules = Object.entries(productState)
        .filter(([_, state]) => state.enabled)
        .map(([productName, state]) => {
          const productConfig = subscriptionProductCatalog.find((p) => p.name === productName)
          return {
            product: productConfig?.product ?? "EASM",
            subModules: Object.entries(state.modules)
              .filter(([_, enabled]) => enabled)
              .map(([key]) => key),
          }
        })

      const response = await apiClient.put(`/subscriptions/${subscriptionId}/modules`, { modules })
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('Modules updated successfully')
        // Refresh subscription to get updated moduleAccesses
        await fetchSubscription(subscriptionId)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to save modules')
    } finally {
      setIsSavingModules(false)
    }
  }

  const handleSavePolicy = async () => {
    if (!subscriptionId || !subscription) return
    setIsSavingPolicy(true)
    try {
      const policyData: any = {}
      if (subscription.termStart) policyData.startDate = subscription.termStart
      if (subscription.termEnd) policyData.endDate = subscription.termEnd
      if (subscription.autoRenew !== undefined) policyData.autoRenew = subscription.autoRenew
      if (subscription.graceDays) policyData.graceDays = Number(subscription.graceDays)
      if (subscription.sla) policyData.slaTier = subscription.sla

      const response = await apiClient.put(`/subscriptions/${subscriptionId}/policy`, policyData)
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('Policy updated successfully')
        fetchSubscription(subscriptionId)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to save policy')
    } finally {
      setIsSavingPolicy(false)
    }
  }

  const handleInviteUser = async () => {
    if (!subscriptionId || !inviteEmail || !invitePhone) {
      toast.error('Email and phone are required')
      return
    }
    setIsInviting(true)
    try {
      const response = await apiClient.post(`/subscriptions/${subscriptionId}/users/invite`, {
        email: inviteEmail,
        phone: invitePhone,
        role: inviteRole,
        scopeBindings: [
          {
            scopeType: 'subscription',
            scopeId: Number(subscriptionId),
          },
        ],
      })
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('User invited successfully')
        setIsInviteDialogOpen(false)
        setInviteEmail("")
        setInvitePhone("")
        setInviteRole("client_admin")
        fetchSubscriptionUsers(subscriptionId)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to invite user')
    } finally {
      setIsInviting(false)
    }
  }

  const handleUpdateUserRole = async (userId: number, newRole: string) => {
    if (!subscriptionId) return
    try {
      const response = await apiClient.put(`/subscriptions/${subscriptionId}/users/${userId}/role`, {
        role: newRole,
      })
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('User role updated successfully')
        setEditingUserRole(null)
        fetchSubscriptionUsers(subscriptionId)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update user role')
    }
  }

  const handleRemoveUser = async (userId: number) => {
    if (!subscriptionId) return
    if (!confirm('Are you sure you want to remove this user from the subscription?')) return
    try {
      const response = await apiClient.delete(`/subscriptions/${subscriptionId}/users/${userId}`)
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('User removed successfully')
        fetchSubscriptionUsers(subscriptionId)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to remove user')
    }
  }

  const fetchAvailableOrganizations = useCallback(async () => {
    try {
      const response = await apiClient.get('/organizations')
      if (!response.error && response.data) {
        const orgs = Array.isArray(response.data) ? response.data : []
        setAvailableOrganizations(orgs)
      }
    } catch (err: any) {
      console.error('Failed to fetch organizations:', err)
    }
  }, [])

  const handleAttachOrganizations = async () => {
    if (!subscriptionId || selectedOrgIds.length === 0) {
      toast.error('Please select at least one organization')
      return
    }
    setIsAttachingOrgs(true)
    try {
      const response = await apiClient.post(`/subscriptions/${subscriptionId}/organizations`, {
        organizationIds: selectedOrgIds,
      })
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('Organizations attached successfully')
        setIsAttachOrgDialogOpen(false)
        setSelectedOrgIds([])
        // Refresh subscription data after attaching organizations
        await fetchSubscription(subscriptionId)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to attach organizations')
    } finally {
      setIsAttachingOrgs(false)
    }
  }

  const handleAdjustCredits = async () => {
    if (!subscriptionId || !adjustCreditProduct || !adjustCreditType || !adjustDelta || !adjustUnit || !adjustReason) {
      toast.error('Please fill all fields')
      return
    }
    setIsAdjusting(true)
    try {
      const response = await apiClient.post(`/subscriptions/${subscriptionId}/credits/adjust`, {
        product: adjustCreditProduct,
        creditType: adjustCreditType,
        delta: Number(adjustDelta),
        unit: adjustUnit,
        reason: adjustReason,
      })
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('Credits adjusted successfully')
        setIsAdjustCreditsDialogOpen(false)
        setAdjustCreditProduct("")
        setAdjustCreditType("")
        setAdjustDelta("")
        setAdjustUnit("")
        setAdjustReason("")
        // Refresh credit balances after adjustment
        await fetchCreditBalances(subscriptionId)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to adjust credits')
    } finally {
      setIsAdjusting(false)
    }
  }

  useEffect(() => {
    params.then(({ id }) => {
      setSubscriptionId(id)
      fetchSubscription(id)
      fetchCreditBalances(id)
      fetchSubscriptionUsers(id)
    })
  }, [params, fetchSubscription, fetchCreditBalances, fetchSubscriptionUsers])
  
  // Refresh organization domains when subscription orgs change
  useEffect(() => {
    if (subscription?.organization?.id) {
      fetchOrganizationDomains(subscription.organization.id)
    } else if (subscription?.orgs && subscription.orgs.length > 0 && (subscription.orgs[0] as any).id) {
      fetchOrganizationDomains((subscription.orgs[0] as any).id)
    }
  }, [subscription?.organization?.id, subscription?.orgs, fetchOrganizationDomains])

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-5 w-5" />
          <div>
            <h1 className="text-3xl font-bold">Loading...</h1>
            <p className="text-sm text-muted-foreground">Fetching subscription details</p>
          </div>
        </div>
      </div>
    )
  }

  if (!subscription) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-5 w-5" />
          <div>
            <h1 className="text-3xl font-bold">Subscription Not Found</h1>
            <p className="text-sm text-muted-foreground">The subscription you're looking for doesn't exist</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <ShieldCheck className="h-5 w-5" />
        <div>
          <h1 className="text-3xl font-bold">{subscription.name || 'Unnamed Subscription'}</h1>
          <p className="text-sm text-muted-foreground">Subscription ID {subscription.id || subscriptionId || 'N/A'}</p>
        </div>
        <Badge variant={subscription.status === 'Active' ? 'default' : subscription.status === 'Draft' ? 'secondary' : 'destructive'}>
          {subscription.status || 'Active'}
        </Badge>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {canEditSubscription && (
            isEditMode ? (
              <Button
                size="sm"
                variant="outline"
                className="bg-transparent"
                onClick={() => setIsEditMode(false)}
              >
                Done (View mode)
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="bg-transparent"
                onClick={() => setIsEditMode(true)}
              >
                Edit mode
              </Button>
            )
          )}
          {canEditSubscription && (
            <Button
              size="sm"
              variant="ghost"
              className="text-muted-foreground"
              onClick={() => {
                const id = idFromRoute ?? subscriptionId ?? subscription?.id
                if (id != null && String(id).trim() !== "") {
                  router.push(`/global-settings/subscriptions/${id}/edit`)
                } else {
                  toast.error("Cannot open edit: subscription ID not available")
                }
              }}
            >
              Edit in wizard
            </Button>
          )}
          {canEditSubscription && isEditMode && subscription?.status === 'Draft' && (
            <Button size="sm" onClick={handleActivate} disabled={isActivating}>
              {isActivating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Activate
            </Button>
          )}
          {canEditSubscription && isEditMode && subscription?.status === 'Active' && (
            <>
              <Button size="sm" onClick={() => setIsRenewDialogOpen(true)}>Renew</Button>
              <Button size="sm" variant="destructive" onClick={() => setIsCloseDialogOpen(true)}>Close</Button>
            </>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="orgs">Organizations & Domains</TabsTrigger>
          <TabsTrigger value="modules">Products & Modules</TabsTrigger>
          <TabsTrigger value="credits">Credits & Usage</TabsTrigger>
          <TabsTrigger value="policy">Policies & Renewal</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="audit">Audit Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Subscription Summary</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Term</p>
                <p className="mt-2 text-sm text-foreground">
                  {subscription.termStart || 'N/A'} → {subscription.termEnd || 'N/A'}
                </p>
                <p className="text-xs text-muted-foreground">SLA Tier: {subscription.sla || 'N/A'}</p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Scope Hierarchy</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Subscription → Organization → Domain → Module
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Organizations</p>
                <p className="mt-2 text-lg font-semibold text-foreground">{subscription.orgs?.length || (subscription.organization ? 1 : 0)}</p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Domains</p>
                <p className="mt-2 text-lg font-semibold text-foreground">
                  {organizationDomains.length > 0
                    ? organizationDomains.length
                    : (subscription?.orgs?.reduce((s, o) => s + ((o as any).domains?.length ?? 0), 0) ?? 0)}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="orgs" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <CardTitle>Organizations & Domains</CardTitle>
              {canEditSubscription && isEditMode && (
                <Button size="sm" onClick={() => {
                  setIsAttachOrgDialogOpen(true)
                  fetchAvailableOrganizations()
                }}>Add Organization</Button>
              )}
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border bg-card/60">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Organization</TableHead>
                      <TableHead>Domains</TableHead>
                      <TableHead>Country</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subscription.orgs && subscription.orgs.length > 0 ? (
                      subscription.orgs.map((org, index) => {
                        // Get domains for this organization
                        const orgId = (org as any).id || subscription.organization?.id
                        const orgDomains = orgId ? organizationDomains.filter(d => d.organizationId === orgId || d.organization?.id === orgId) : []
                        
                        return (
                          <TableRow key={org.name || orgId || index} className="text-sm">
                            <TableCell className="font-semibold text-foreground">{org.name || 'Unnamed Organization'}</TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {orgDomains.length > 0 ? (
                                  orgDomains.map((domain: any) => (
                                    <Badge key={domain.id || domain.domain} variant="outline">
                                      {domain.domain || domain.name}
                                    </Badge>
                                  ))
                                ) : (org as any).domains && (org as any).domains.length > 0 ? (
                                  (org as any).domains.map((domain: string) => (
                                    <Badge key={domain} variant="outline">
                                      {domain}
                                    </Badge>
                                  ))
                                ) : (
                                  <span className="text-xs text-muted-foreground">No domains</span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>{org.country || 'N/A'}</TableCell>
                            <TableCell>
                              {orgId && (
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  className="bg-transparent"
                                  onClick={() => router.push(`/global-settings/organizations/${orgId}`)}
                                >
                                  Manage Domains
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        )
                      })
                    ) : subscription.organization ? (
                      <TableRow className="text-sm">
                        <TableCell className="font-semibold text-foreground">
                          {subscription.organization.brandName || subscription.organization.brand_name || subscription.organization.name || 'Unnamed Organization'}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {organizationDomains.length > 0 ? (
                              organizationDomains.map((domain: any) => (
                                <Badge key={domain.id || domain.domain} variant="outline">
                                  {domain.domain || domain.name}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-xs text-muted-foreground">No domains</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{subscription.organization.country || 'N/A'}</TableCell>
                        <TableCell>
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="bg-transparent"
                            onClick={() => router.push(`/global-settings/organizations/${subscription.organization?.id}`)}
                          >
                            Manage Domains
                          </Button>
                        </TableCell>
                      </TableRow>
                    ) : (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground">
                          No organizations found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="modules" className="mt-4 space-y-4">
          {canEditSubscription && isEditMode && (
            <div className="flex justify-end mb-4">
              <Button onClick={handleSaveModules} disabled={isSavingModules}>
                {isSavingModules ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Save Modules
              </Button>
            </div>
          )}
          <div className="grid gap-4 lg:grid-cols-3">
            {subscriptionProductCatalog.map((product) => {
              const current = productState[product.name]
              const isProductEnabled = current?.enabled ?? false
              const enabledModules = isProductEnabled && current?.modules
                ? product.modules.filter((m) => current.modules[m.key]).map((m) => m.label)
                : []
              return (
                <Card key={product.name} className="border border-border bg-card/70">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{product.label}</CardTitle>
                      {canEditSubscription && isEditMode ? (
                        <Switch
                          checked={isProductEnabled}
                          onCheckedChange={(checked) =>
                            setProductState((prev) => ({
                              ...prev,
                              [product.name]: { ...prev[product.name], enabled: checked },
                            }))
                          }
                        />
                      ) : (
                        <Badge variant={isProductEnabled ? "default" : "secondary"}>
                          {isProductEnabled ? "Enabled" : "Disabled"}
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {canEditSubscription && isEditMode ? (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full bg-transparent"
                          onClick={() =>
                            setProductState((prev) => ({
                              ...prev,
                              [product.name]: { ...prev[product.name], expanded: !prev[product.name].expanded },
                            }))
                          }
                          disabled={!isProductEnabled}
                        >
                          {current?.expanded ? "Hide Configuration" : "Configure Modules"}
                        </Button>
                        {current?.expanded ? (
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Enabled Modules
                            </p>
                            <div className="grid gap-2">
                              {product.modules.map((module) => (
                                <label
                                  key={module.key}
                                  className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/10 px-3 py-2 text-sm"
                                >
                                  <span>{module.label}</span>
                                  <Switch
                                    checked={current.modules[module.key]}
                                    onCheckedChange={(checked) =>
                                      setProductState((prev) => ({
                                        ...prev,
                                        [product.name]: {
                                          ...prev[product.name],
                                          modules: { ...prev[product.name].modules, [module.key]: checked },
                                        },
                                      }))
                                    }
                                    disabled={!current.enabled}
                                  />
                                </label>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Enabled Modules
                        </p>
                        {enabledModules.length > 0 ? (
                          <ul className="list-disc list-inside text-sm text-foreground space-y-1">
                            {enabledModules.map((label) => (
                              <li key={label}>{label}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-muted-foreground">None</p>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </TabsContent>

        <TabsContent value="credits" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Credit Balances</CardTitle>
              {canEditSubscription && isEditMode && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setIsAllocateCreditsDialogOpen(true)}>
                    Allocate Credits
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setIsAdjustCreditsDialogOpen(true)}>
                    Adjust Credits
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-3">
              {creditBalances.length > 0 ? (
                creditBalances.map((balance: any) => (
                  <div key={`${balance.product}-${balance.creditType}`} className="rounded-lg border border-border bg-muted/20 p-3">
                    <p className="text-xs text-muted-foreground">{balance.product} {balance.creditType}</p>
                    <p className="mt-2 text-lg font-semibold text-foreground">{balance.balance || 0}</p>
                    <p className="text-xs text-amber-300">Unit: {balance.unit || 'N/A'}</p>
                  </div>
                ))
              ) : (
                [
                  { label: "CubeX takedown", value: 320, threshold: "80%" },
                  { label: "CubeSight rescan", value: 1400, threshold: "50%" },
                  { label: "CubeX user seats", value: 28, threshold: "100%" },
                  { label: "CubeSight monitoring", value: 90, threshold: "60%" },
                  { label: "CubeSight VVIP", value: 45, threshold: "70%" },
                ].map((item) => (
                  <div key={item.label} className="rounded-lg border border-border bg-muted/20 p-3">
                    <p className="text-xs text-muted-foreground">{item.label}</p>
                    <p className="mt-2 text-lg font-semibold text-foreground">{item.value}</p>
                    <p className="text-xs text-amber-300">Threshold alert {item.threshold}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <Card>
              <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <CardTitle>Usage Ledger</CardTitle>
                <div className="flex gap-2">
                  <Select defaultValue="All">
                    <SelectTrigger className="h-8 w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["All", "CubeSight", "CubeX", "CubeIntel"].map((value) => (
                        <SelectItem key={value} value={value}>
                          {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select defaultValue="All">
                    <SelectTrigger className="h-8 w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["All", "takedown", "issues_rescan", "user_seats"].map((value) => (
                        <SelectItem key={value} value={value}>
                          {value}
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
                        <TableHead>ID</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Product</TableHead>
                        <TableHead>Credit</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {ledger.map((entry) => (
                        <TableRow key={entry.id} className="text-sm">
                          <TableCell className="font-semibold text-foreground">{entry.id}</TableCell>
                          <TableCell>{entry.type}</TableCell>
                          <TableCell>{entry.product}</TableCell>
                          <TableCell>{entry.credit}</TableCell>
                          <TableCell>{entry.amount}</TableCell>
                          <TableCell className="text-muted-foreground">{entry.time}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
            <AuditLogTimeline
              title="Credit Adjustments"
              entries={[
                {
                  id: "audit-credit-1",
                  actor: "Billing Ops",
                  action: "credits.adjustment",
                  time: "2025-09-10 11:04",
                  requiresReason: true,
                },
                {
                  id: "audit-credit-2",
                  actor: "System",
                  action: "credits.usage.logged",
                  time: "2025-09-12 15:20",
                  status: "confirmed",
                },
              ]}
            />
          </div>
        </TabsContent>

        <TabsContent value="policy" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Policies & Renewal</CardTitle>
              {canEditSubscription && isEditMode && (
                <Button onClick={handleSavePolicy} disabled={isSavingPolicy} size="sm">
                  {isSavingPolicy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Save Policy
                </Button>
              )}
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              {canEditSubscription && isEditMode ? (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Term Start</p>
                    <Input 
                      value={subscription.termStart || ''} 
                      onChange={(e) => setSubscription(prev => prev ? { ...prev, termStart: e.target.value } : null)}
                      type="date"
                    />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Term End</p>
                    <Input 
                      value={subscription.termEnd || ''} 
                      onChange={(e) => setSubscription(prev => prev ? { ...prev, termEnd: e.target.value } : null)}
                      type="date"
                    />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">SLA Tier</p>
                    <Select 
                      value={subscription.sla || 'Gold'}
                      onValueChange={(value) => setSubscription(prev => prev ? { ...prev, sla: value } : null)}
                    >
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
                    <Input 
                      value={subscription.graceDays?.toString() || '14'} 
                      onChange={(e) => setSubscription(prev => prev ? { ...prev, graceDays: e.target.value } : null)}
                      type="number"
                    />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Rate Limits</p>
                    <Input defaultValue={subscription.rateLimit || '120 req/min'} />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border bg-muted/20 p-3">
                    <div>
                      <p className="text-sm font-semibold">Auto-Renew</p>
                      <p className="text-xs text-muted-foreground">Apply renewal at term end.</p>
                    </div>
                    <Switch 
                      checked={subscription.autoRenew ?? true}
                      onCheckedChange={(checked) => setSubscription(prev => prev ? { ...prev, autoRenew: checked } : null)}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Term Start</p>
                    <p className="rounded-lg border border-border bg-muted/20 px-3 py-2 text-sm text-foreground">
                      {subscription.termStart || 'N/A'}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Term End</p>
                    <p className="rounded-lg border border-border bg-muted/20 px-3 py-2 text-sm text-foreground">
                      {subscription.termEnd || 'N/A'}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">SLA Tier</p>
                    <p className="rounded-lg border border-border bg-muted/20 px-3 py-2 text-sm text-foreground">
                      {subscription.sla || 'Gold'}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Grace Days</p>
                    <p className="rounded-lg border border-border bg-muted/20 px-3 py-2 text-sm text-foreground">
                      {subscription.graceDays?.toString() ?? '14'}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Rate Limits</p>
                    <p className="rounded-lg border border-border bg-muted/20 px-3 py-2 text-sm text-foreground">
                      {subscription.rateLimit || '120 req/min'}
                    </p>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border bg-muted/20 p-3">
                    <div>
                      <p className="text-sm font-semibold">Auto-Renew</p>
                      <p className="text-xs text-muted-foreground">Apply renewal at term end.</p>
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      {subscription.autoRenew ?? true ? 'Yes' : 'No'}
                    </p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <CardTitle>Renewal Notices</CardTitle>
              {canEditSubscription && isEditMode && (
                <Button size="sm" onClick={() => setIsRenewDialogOpen(true)}>Renew Subscription</Button>
              )}
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <div className="rounded-lg border border-border bg-muted/20 p-3">T-30: Renewal reminder</div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">T-7: Escalation notice</div>
              <div className="rounded-lg border border-border bg-muted/20 p-3">T-1: Final renewal alert</div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <CardTitle>Subscription Users</CardTitle>
              {canEditSubscription && isEditMode && (
                <Button size="sm" onClick={() => setIsInviteDialogOpen(true)}>
                  <Users className="mr-2 h-4 w-4" />
                  Invite User
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border bg-card/60">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Scope</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subscriptionUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground">
                          No users found
                        </TableCell>
                      </TableRow>
                    ) : (
                      subscriptionUsers.map((user: any) => (
                        <TableRow key={user.userId} className="text-sm">
                          <TableCell>
                            <div className="space-y-1">
                              <p className="font-semibold text-foreground">{user.email}</p>
                              <p className="text-xs text-muted-foreground">User ID: {user.userId}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            {canEditSubscription && isEditMode && editingUserRole?.userId === user.userId ? (
                              <Select
                                value={editingUserRole?.currentRole || ''}
                                onValueChange={(value) => {
                                  handleUpdateUserRole(user.userId, value)
                                  setEditingUserRole(null)
                                }}
                              >
                                <SelectTrigger className="w-[140px]">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="client_admin">Admin</SelectItem>
                                  <SelectItem value="client_user">View-Only</SelectItem>
                                </SelectContent>
                              </Select>
                            ) : (
                              <span>{user.role || 'N/A'}</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">
                              {user.expiresAt && new Date(user.expiresAt) > new Date() ? "Active" : "Invited"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {user.scopeType || 'Subscription'}
                          </TableCell>
                          <TableCell>
                            {canEditSubscription && isEditMode ? (
                              <div className="flex flex-wrap gap-2">
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  className="bg-transparent"
                                  onClick={() => setEditingUserRole({ userId: user.userId, currentRole: user.role || 'client_admin' })}
                                >
                                  Change Role
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="ghost"
                                  onClick={() => handleRemoveUser(user.userId)}
                                >
                                  Remove
                                </Button>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {canEditSubscription && isEditMode && (
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className="bg-transparent"
                    onClick={() => {
                      fetchSubscriptionUsers(subscriptionId!)
                      toast.info('Access review data refreshed')
                    }}
                  >
                    Refresh Access Review
                  </Button>
                )}
                <span>Quarterly reviews recommended for subscription-scoped users.</span>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit" className="mt-4">
          <AuditLogTimeline title="Audit Log" entries={auditEntries} />
        </TabsContent>
      </Tabs>

      {/* Renew Dialog */}
      <Dialog open={isRenewDialogOpen} onOpenChange={setIsRenewDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renew Subscription</DialogTitle>
            <DialogDescription>
              Set a new end date for this subscription renewal.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="renewEndDate">End Date</Label>
              <Input
                id="renewEndDate"
                type="date"
                value={renewEndDate}
                onChange={(e) => setRenewEndDate(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsRenewDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleRenew} disabled={!renewEndDate}>
              Renew
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Close Dialog */}
      <Dialog open={isCloseDialogOpen} onOpenChange={setIsCloseDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Close Subscription</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently close this subscription? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCloseDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleClose}>
              Close Subscription
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Subscription</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete this subscription? All associated data (modules, credits, user bindings) will be removed. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)} disabled={isDeleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete Subscription'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invite User Dialog */}
      <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite User to Subscription</DialogTitle>
            <DialogDescription>
              Invite a client user to this subscription. They will receive an email invitation.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="inviteEmail">Email *</Label>
              <Input
                id="inviteEmail"
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="user@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="invitePhone">Phone *</Label>
              <Input
                id="invitePhone"
                type="tel"
                value={invitePhone}
                onChange={(e) => setInvitePhone(e.target.value)}
                placeholder="+1234567890"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="inviteRole">Role *</Label>
              <Select value={inviteRole} onValueChange={setInviteRole}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="client_admin">Admin</SelectItem>
                  <SelectItem value="client_user">View-Only</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsInviteDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleInviteUser} disabled={isInviting || !inviteEmail || !invitePhone}>
              {isInviting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Invite User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Attach Organizations Dialog */}
      <Dialog
        open={isAttachOrgDialogOpen}
        onOpenChange={(open) => {
          setIsAttachOrgDialogOpen(open)
          if (!open) setAttachOrgSearch("")
        }}
      >
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Attach Organizations</DialogTitle>
            <DialogDescription>
              Select organizations to attach to this subscription.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {availableOrganizations.length === 0 ? (
              <p className="text-sm text-muted-foreground">No organizations available</p>
            ) : (
              <>
                <Input
                  placeholder="Search organizations..."
                  value={attachOrgSearch}
                  onChange={(e) => setAttachOrgSearch(e.target.value)}
                  className="max-w-sm"
                />
                <div className="space-y-3 max-h-[400px] overflow-y-auto">
                  {attachDialogOrganizationsFiltered.map((org: any) => {
                  const orgId = org.id || org.organization_id || org.org_id
                  const orgName = org.brandName || org.brand_name || org.name || 'Unnamed Organization'
                  return (
                    <div key={orgId} className="flex items-center space-x-2 p-2 rounded-lg border border-border">
                      <Checkbox
                        id={`org-${orgId}`}
                        checked={selectedOrgIds.includes(orgId)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedOrgIds([...selectedOrgIds, orgId])
                          } else {
                            setSelectedOrgIds(selectedOrgIds.filter(id => id !== orgId))
                          }
                        }}
                      />
                      <label
                        htmlFor={`org-${orgId}`}
                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 flex-1 cursor-pointer"
                      >
                        {orgName}
                        {org.country && (
                          <span className="text-xs text-muted-foreground ml-2">({org.country})</span>
                        )}
                      </label>
                    </div>
                  )
                })}
                </div>
                {attachDialogOrganizationsFiltered.length === 0 && (
                  <p className="text-sm text-muted-foreground">No organizations match your search.</p>
                )}
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setIsAttachOrgDialogOpen(false)
              setSelectedOrgIds([])
              setAttachOrgSearch("")
            }}>
              Cancel
            </Button>
            <Button onClick={handleAttachOrganizations} disabled={isAttachingOrgs || selectedOrgIds.length === 0}>
              {isAttachingOrgs ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Attach Organizations
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Adjust Credits Dialog */}
      <Dialog open={isAdjustCreditsDialogOpen} onOpenChange={setIsAdjustCreditsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust Credits</DialogTitle>
            <DialogDescription>
              Adjust credits for this subscription. Use positive values to add credits, negative values to reduce.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="adjustProduct">Product *</Label>
              <Select value={adjustCreditProduct} onValueChange={setAdjustCreditProduct}>
                <SelectTrigger>
                  <SelectValue placeholder="Select product" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EASM">EASM (CubeSight)</SelectItem>
                  <SelectItem value="DRP">DRP (CubeX)</SelectItem>
                  <SelectItem value="CUBEINTEL">CubeIntel</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="adjustCreditType">Credit Type *</Label>
              <Select value={adjustCreditType} onValueChange={setAdjustCreditType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select credit type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user_seats">User Seats</SelectItem>
                  <SelectItem value="issues_rescan">Issues Rescan</SelectItem>
                  <SelectItem value="takedown">Takedown</SelectItem>
                  <SelectItem value="custom_analysis">Custom Analysis</SelectItem>
                  <SelectItem value="third_party_watchlist">Third Party Watchlist</SelectItem>
                  <SelectItem value="vvip_profile">VVIP Profile</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="adjustDelta">Delta (change amount) *</Label>
              <Input
                id="adjustDelta"
                type="number"
                value={adjustDelta}
                onChange={(e) => setAdjustDelta(e.target.value)}
                placeholder="e.g., 10 or -5"
              />
              <p className="text-xs text-muted-foreground">Positive to add, negative to reduce</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="adjustUnit">Unit *</Label>
              <Input
                id="adjustUnit"
                value={adjustUnit}
                onChange={(e) => setAdjustUnit(e.target.value)}
                placeholder="e.g., seats, credits, tasks"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adjustReason">Reason *</Label>
              <Textarea
                id="adjustReason"
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="Reason for adjustment"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setIsAdjustCreditsDialogOpen(false)
              setAdjustCreditProduct("")
              setAdjustCreditType("")
              setAdjustDelta("")
              setAdjustUnit("")
              setAdjustReason("")
            }}>
              Cancel
            </Button>
            <Button onClick={handleAdjustCredits} disabled={isAdjusting || !adjustCreditProduct || !adjustCreditType || !adjustDelta || !adjustUnit || !adjustReason}>
              {isAdjusting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Adjust Credits
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
