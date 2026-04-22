"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation"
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
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useOrganizations } from "@/hooks/use-organizations"
import { useAppDispatch } from "@/store/hooks"
import { clearDashboardCache } from "@/store/slices/dashboardSlice"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { apiClient } from "@/lib/api-client"
import { extractDomainsFromRawData } from "@/lib/api-utils"
import { subscriptionProductCatalog } from "@/lib/subscription-product-catalog"
import { getCreditTypeLabel } from "@/lib/credit-constants"
import { isValidPhone } from "@/lib/phone-utils"
import { getFrontendBaseUrl } from "@/lib/app-url"
import {
  getCubeVisionCollectionSelector,
  type CubeVisionCollectionSelectorItem,
} from "@/lib/cubevision/collections-api"
import {
  getCubeVisionCollectionsBySubscriptionId,
  updateCubeVisionCollectionsForSubscription,
  type SubscriptionCubeVisionCollectionAssignment,
} from "@/lib/cubevision/subscription-collections-api"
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
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const urlParams = useParams()
  const { canEditSubscription } = usePermissions()
  const { isClient: isClientUser } = usePermissions()
  const { profile: currentUserProfile, isLoading: profileLoading } = useCurrentUserProfile()
  const { refetchOrganizations } = useOrganizations()
  const dispatch = useAppDispatch()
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
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [isAttachOrgDialogOpen, setIsAttachOrgDialogOpen] = useState(false)
  const [availableOrganizations, setAvailableOrganizations] = useState<any[]>([])
  const [attachOrgSearch, setAttachOrgSearch] = useState("")
  const [selectedOrgIds, setSelectedOrgIds] = useState<number[]>([])
  const [isAttachingOrgs, setIsAttachingOrgs] = useState(false)
  const [isAllocateCreditsDialogOpen, setIsAllocateCreditsDialogOpen] = useState(false)
  const [cubeVisionCollectionOptions, setCubeVisionCollectionOptions] = useState<CubeVisionCollectionSelectorItem[]>([])
  const [cubeVisionAssignments, setCubeVisionAssignments] = useState<SubscriptionCubeVisionCollectionAssignment[]>([])
  const [selectedCubeVisionCollectionIds, setSelectedCubeVisionCollectionIds] = useState<string[]>([])
  const [isLoadingCubeVisionAssignments, setIsLoadingCubeVisionAssignments] = useState(false)
  const [isSavingCubeVisionAssignments, setIsSavingCubeVisionAssignments] = useState(false)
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
            status: sub.status ? (String(sub.status).toLowerCase() === 'poc' ? 'PoC' : String(sub.status).charAt(0).toUpperCase() + String(sub.status).slice(1).toLowerCase()) : 'Active',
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
                ma.product === "EASM"
                  ? "CubeSight"
                  : ma.product === "DRP"
                    ? "CubeX"
                    : ma.product === "CUBEINTEL"
                      ? "CubeIntel"
                      : ma.product === "CUBEVISION"
                        ? "CubeVISION"
                        : (ma.product ?? "")
              if (productName && newProductState[productName]) {
                newProductState[productName].enabled = true
                const subModules = ma.subModules ?? ma.sub_modules
                if (Array.isArray(subModules)) {
                  subModules.forEach((subModule: string) => {
                    if (Object.prototype.hasOwnProperty.call(newProductState[productName].modules, subModule)) {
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
        // Support both direct array and wrapped { data: [...] }
        const raw = Array.isArray(response.data)
          ? response.data
          : Array.isArray((response.data as any)?.data)
            ? (response.data as any).data
            : []
        const byType = new Map<string, any>()
        for (const b of raw) {
          const key = b?.creditType ?? ''
          if (!key || byType.has(key)) continue
          const unlimited = Boolean(b?.unlimited)
          byType.set(key, {
            creditType: key,
            allocated: Number(b?.allocated) || 0,
            consumed: Number(b?.consumed) || 0,
            remaining: unlimited ? Number.MAX_SAFE_INTEGER : Number(b?.remaining ?? b?.balance) ?? 0,
            unlimited,
          })
        }
        setCreditBalances(Array.from(byType.values()))
      }
    } catch (err: any) {
      console.error('Failed to fetch credit balances:', err)
    }
  }, [])

  const fetchSubscriptionUsers = useCallback(async (id: string) => {
    try {
      const response = await apiClient.get(`/subscriptions/${id}/access-review`)
      if (!response.error && response.data) {
        const raw = Array.isArray(response.data) ? response.data : []
        const byUserId = new Map<number, any>()
        for (const row of raw) {
          const uid = row.userId ?? row.id
          if (uid != null && !byUserId.has(uid)) byUserId.set(uid, row)
        }
        setSubscriptionUsers(Array.from(byUserId.values()))
      }
    } catch (err: any) {
      console.error('Failed to fetch subscription users:', err)
    }
  }, [])

  const fetchCubeVisionAssignments = useCallback(
    async (id: string) => {
      if (!canEditSubscription) return

      setIsLoadingCubeVisionAssignments(true)
      try {
        const [options, assignments] = await Promise.all([
          getCubeVisionCollectionSelector(),
          getCubeVisionCollectionsBySubscriptionId(id),
        ])
        setCubeVisionCollectionOptions(options)
        setCubeVisionAssignments(assignments)
        setSelectedCubeVisionCollectionIds(assignments.map((assignment) => assignment.id))
      } catch (err: any) {
        toast.error(err?.message || "Failed to load CubeVISION collection access")
        setCubeVisionCollectionOptions([])
        setCubeVisionAssignments([])
        setSelectedCubeVisionCollectionIds([])
      } finally {
        setIsLoadingCubeVisionAssignments(false)
      }
    },
    [canEditSubscription],
  )

  const handleSaveCubeVisionAssignments = async () => {
    if (!subscriptionId) return

    setIsSavingCubeVisionAssignments(true)
    try {
      await updateCubeVisionCollectionsForSubscription(
        subscriptionId,
        selectedCubeVisionCollectionIds,
      )
      await fetchCubeVisionAssignments(subscriptionId)
      toast.success("CubeVISION collections updated successfully")
    } catch (err: any) {
      toast.error(err?.message || "Failed to update CubeVISION collection access")
    } finally {
      setIsSavingCubeVisionAssignments(false)
    }
  }

  const handleActivate = async () => {
    if (!subscriptionId) return
    setIsActivating(true)
    try {
      const response = await apiClient.post(`/subscriptions/${subscriptionId}/activate`)
      if (response.error) {
        toast.error(response.error)
      } else {
        toast.success('Subscription activated successfully')
        dispatch(clearCacheByPattern({ pattern: "/api/subscriptions" }))
        fetchSubscription(subscriptionId)
        refetchOrganizations()
        dispatch(clearDashboardCache())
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
        refetchOrganizations()
        dispatch(clearDashboardCache())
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
        dispatch(clearCacheByPattern({ pattern: "/api/subscriptions" }))
        fetchSubscription(subscriptionId)
        refetchOrganizations()
        dispatch(clearDashboardCache())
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
      const modulesRaw = Object.entries(productState)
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
      const modules = Array.from(
        new Map(modulesRaw.map((m) => [m.product, m])).values(),
      )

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
    if (!isValidPhone(invitePhone.trim())) {
      toast.error('Please enter a valid phone number (e.g. +1 234567890)')
      return
    }
    setIsInviting(true)
    try {
      const frontendBaseUrl = getFrontendBaseUrl()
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
        ...(frontendBaseUrl && { frontendBaseUrl }),
      })
      if (response.error) {
        setInviteError(response.error)
        toast.error(response.error)
      } else {
        setInviteError(null)
        toast.success('User invited successfully')
        setIsInviteDialogOpen(false)
        setInviteEmail("")
        setInvitePhone("")
        setInviteRole("client_admin")
        fetchSubscriptionUsers(subscriptionId)
      }
    } catch (err: any) {
      const msg = err?.message || 'Failed to invite user'
      setInviteError(msg)
      toast.error(msg)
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
      const url =
        isClientUser && currentUserProfile?.id != null
          ? `/organizations/user/${currentUserProfile.id}/accessible`
          : '/organizations'
      const response = await apiClient.get(url)
      if (!response.error && response.data) {
        const orgs = Array.isArray(response.data) ? response.data : []
        setAvailableOrganizations(orgs)
      }
    } catch (err: any) {
      console.error('Failed to fetch organizations:', err)
    }
  }, [isClientUser, currentUserProfile?.id])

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

  useEffect(() => {
    let cancelled = false
    params.then(async ({ id }) => {
      if (isClientUser) {
        if (profileLoading) return
        try {
          const res = await apiClient.get<Array<{ id?: number | string }>>('/auth/me/subscriptions')
          const list = Array.isArray(res?.data) ? res.data : []
          const myIds = new Set(list.map((s) => String(s.id)))
          if (!myIds.has(String(id))) {
            router.replace('/global-settings/subscriptions')
            return
          }
        } catch {
          router.replace('/global-settings/subscriptions')
          return
        }
      }
      if (cancelled) return
      setSubscriptionId(id)
      fetchSubscription(id)
      fetchCreditBalances(id)
      fetchSubscriptionUsers(id)
      fetchCubeVisionAssignments(id)
    })
    return () => { cancelled = true }
  }, [
    params,
    isClientUser,
    profileLoading,
    router,
    fetchSubscription,
    fetchCreditBalances,
    fetchSubscriptionUsers,
    fetchCubeVisionAssignments,
  ])

  // Refetch when returning from edit (e.g. added org) so view shows latest data immediately
  useEffect(() => {
    if (searchParams.get("updated") !== "1" || !subscriptionId) return
    // Invalidate API cache so refetch returns fresh data, not cached response
    dispatch(clearCacheByPattern({ pattern: `/api/subscriptions/${subscriptionId}` }))
    fetchingSubscriptionRef.current = false
    fetchSubscription(subscriptionId)
    fetchCreditBalances(subscriptionId)
    fetchSubscriptionUsers(subscriptionId)
    fetchCubeVisionAssignments(subscriptionId)
    router.replace(pathname ?? `/global-settings/subscriptions/${subscriptionId}`)
  }, [
    subscriptionId,
    searchParams,
    pathname,
    router,
    dispatch,
    fetchSubscription,
    fetchCreditBalances,
    fetchSubscriptionUsers,
    fetchCubeVisionAssignments,
  ])

  // Refresh organization domains when subscription orgs change
  useEffect(() => {
    if (subscription?.organization?.id) {
      fetchOrganizationDomains(subscription.organization.id)
    } else if (subscription?.orgs && subscription.orgs.length > 0 && (subscription.orgs[0] as any).id) {
      fetchOrganizationDomains((subscription.orgs[0] as any).id)
    }
  }, [subscription?.organization?.id, subscription?.orgs, fetchOrganizationDomains])

  const cubeVisionCollectionRows = useMemo(() => {
    const byId = new Map<string, SubscriptionCubeVisionCollectionAssignment>()

    cubeVisionCollectionOptions.forEach((collection) => {
      byId.set(collection.id, {
        id: collection.id,
        name: collection.name,
        platforms: collection.platforms,
      })
    })

    cubeVisionAssignments.forEach((assignment) => {
      byId.set(assignment.id, assignment)
    })

    return Array.from(byId.values()).sort((left, right) => left.name.localeCompare(right.name))
  }, [cubeVisionAssignments, cubeVisionCollectionOptions])

  const assignedCubeVisionCollectionIds = useMemo(
    () => cubeVisionAssignments.map((assignment) => assignment.id).sort(),
    [cubeVisionAssignments],
  )

  const sortedSelectedCubeVisionCollectionIds = useMemo(
    () => [...selectedCubeVisionCollectionIds].sort(),
    [selectedCubeVisionCollectionIds],
  )

  const hasPendingCubeVisionChanges = useMemo(() => {
    if (assignedCubeVisionCollectionIds.length !== sortedSelectedCubeVisionCollectionIds.length) return true
    return assignedCubeVisionCollectionIds.some(
      (id, index) => id !== sortedSelectedCubeVisionCollectionIds[index],
    )
  }, [assignedCubeVisionCollectionIds, sortedSelectedCubeVisionCollectionIds])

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
        <Badge
          variant={
            (() => {
              const s = (subscription.status || "").toLowerCase()
              if (s === "active" || s === "poc") return "default"
              if (s === "draft") return "secondary"
              return "destructive"
            })()
          }
        >
          {subscription.status || 'Active'}
        </Badge>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {canEditSubscription && (
            <Button
              size="sm"
              variant="outline"
              className="bg-transparent"
              onClick={() => {
                const id = idFromRoute ?? subscriptionId ?? subscription?.id
                if (id != null && String(id).trim() !== "") {
                  router.push(`/global-settings/subscriptions/${id}/edit`)
                } else {
                  toast.error("Cannot open edit: subscription ID not available")
                }
              }}
            >
              Edit
            </Button>
          )}
          {canEditSubscription && (subscription?.status || '').toLowerCase() === 'draft' && (
            <Button size="sm" onClick={handleActivate} disabled={isActivating}>
              {isActivating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Activate
            </Button>
          )}
          {canEditSubscription && (subscription?.status || '').toLowerCase() === 'active' && (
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
          {canEditSubscription ? <TabsTrigger value="cubevision">CubeVISION</TabsTrigger> : null}
          <TabsTrigger value="credits">Credits & Usage</TabsTrigger>
          <TabsTrigger value="policy">Policies & Renewal</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="audit">Audit Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Subscription Summary</CardTitle>
              <p className="text-sm text-muted-foreground">
                Snapshot of status, scope, modules, and credits at a glance.
              </p>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Status</p>
                <div className="mt-2">
                  <Badge
                    variant={
                      (() => {
                        const s = (subscription.status || "").toLowerCase()
                        if (s === "active" || s === "poc") return "default"
                        if (s === "draft") return "secondary"
                        return "outline"
                      })()
                    }
                    className="text-sm"
                  >
                    {subscription.status || "N/A"}
                  </Badge>
                </div>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Term</p>
                <p className="mt-2 text-sm font-medium text-foreground">
                  {subscription.termStart || "N/A"} → {subscription.termEnd || "N/A"}
                </p>
                <p className="text-xs text-muted-foreground">SLA: {subscription.sla || "N/A"}</p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Organizations</p>
                <p className="mt-2 text-xl font-semibold text-foreground">
                  {typeof subscription.orgs === "number"
                    ? subscription.orgs
                    : Array.isArray(subscription.orgs)
                      ? subscription.orgs.length
                      : subscription.organization
                        ? 1
                        : 0}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Domains</p>
                <p className="mt-2 text-xl font-semibold text-foreground">
                  {organizationDomains.length > 0
                    ? organizationDomains.length
                    : subscription?.orgs?.reduce((s, o) => s + ((o as any).domains?.length ?? 0), 0) ?? 0}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Modules enabled</p>
                <p className="mt-2 text-sm font-medium text-foreground">
                  {(() => {
                    const enabledProducts = Object.entries(productState).filter(
                      ([_, state]) => state?.enabled
                    )
                    const totalModules = enabledProducts.reduce(
                      (sum, [_, state]) =>
                        sum +
                        (state?.modules
                          ? Object.values(state.modules).filter(Boolean).length
                          : 0),
                      0
                    )
                    return (
                      <>
                        {enabledProducts.length} product{enabledProducts.length !== 1 ? "s" : ""},{" "}
                        {totalModules} module{totalModules !== 1 ? "s" : ""}
                      </>
                    )
                  })()}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {Object.entries(productState)
                    .filter(([_, state]) => state?.enabled)
                    .map(([name]) => name)
                    .join(", ") || "None"}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Credits & usage</p>
                {creditBalances.length > 0 ? (
                  <>
                    <p className="mt-2 text-sm font-medium text-foreground">
                      {creditBalances.length} credit type{creditBalances.length !== 1 ? "s" : ""}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {creditBalances
                        .slice(0, 3)
                        .map(
                          (b: any) => {
                            const label = (b.creditType ?? "").replace(/_/g, " ")
                            const rem = b.remaining ?? b.balance ?? 0
                            return label ? `${label}: ${rem} left` : ""
                          }
                        )
                        .filter(Boolean)
                        .join(" · ")}
                      {creditBalances.length > 3 &&
                        ` +${creditBalances.length - 3} more`}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">No credit data</p>
                )}
              </div>
              {canEditSubscription ? (
                <div className="rounded-lg border border-border bg-muted/20 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">CubeVISION Collections</p>
                  {isLoadingCubeVisionAssignments ? (
                    <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading collection access...
                    </div>
                  ) : (
                    <>
                      <p className="mt-2 text-xl font-semibold text-foreground">
                        {cubeVisionAssignments.length}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {cubeVisionAssignments.length > 0
                          ? cubeVisionAssignments
                              .slice(0, 2)
                              .map((assignment) => assignment.name)
                              .join(" · ")
                          : "No collections linked yet"}
                        {cubeVisionAssignments.length > 2
                          ? ` +${cubeVisionAssignments.length - 2} more`
                          : ""}
                      </p>
                    </>
                  )}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="orgs" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Organizations & Domains</CardTitle>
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
                      <Badge variant={isProductEnabled ? "default" : "secondary"}>
                        {isProductEnabled ? "Enabled" : "Disabled"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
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
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </TabsContent>

        {canEditSubscription ? (
          <TabsContent value="cubevision" className="mt-4 space-y-4">
            <Card>
              <CardHeader className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <CardTitle>CubeVISION Collection Access</CardTitle>
                  <Badge variant="secondary">
                    {selectedCubeVisionCollectionIds.length} selected
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  Link this subscription to the CubeVISION collections its users should be able to open.
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-xl border bg-muted/10 p-4 text-sm text-muted-foreground">
                  This uses the live subscription-to-collection assignment endpoint. Saving here updates the collection
                  scope available to this subscription inside CubeVISION.
                </div>

                {isLoadingCubeVisionAssignments ? (
                  <div className="flex min-h-[180px] items-center justify-center">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading CubeVISION collections...
                    </div>
                  </div>
                ) : cubeVisionCollectionRows.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border bg-muted/20 py-12 text-center">
                    <p className="text-sm text-muted-foreground">No CubeVISION collections are available yet.</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Create collections in CubeVISION first, then return here to assign them to this subscription.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-3">
                      {cubeVisionCollectionRows.map((collection) => {
                        const isChecked = selectedCubeVisionCollectionIds.includes(collection.id)
                        return (
                          <label
                            key={collection.id}
                            className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-card/60 p-4"
                          >
                            <Checkbox
                              checked={isChecked}
                              onCheckedChange={(checked) => {
                                setSelectedCubeVisionCollectionIds((current) => {
                                  if (checked) {
                                    return current.includes(collection.id) ? current : [...current, collection.id]
                                  }
                                  return current.filter((id) => id !== collection.id)
                                })
                              }}
                              disabled={isSavingCubeVisionAssignments}
                            />
                            <div className="flex-1 space-y-2">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <p className="font-medium text-foreground">{collection.name}</p>
                                  <p className="text-xs text-muted-foreground">Collection ID {collection.id}</p>
                                </div>
                                <Badge variant={isChecked ? "default" : "outline"}>
                                  {isChecked ? "Assigned" : "Not Assigned"}
                                </Badge>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {collection.platforms.length > 0 ? (
                                  collection.platforms.map((platform) => (
                                    <Badge key={`${collection.id}-${platform}`} variant="outline">
                                      {platform}
                                    </Badge>
                                  ))
                                ) : (
                                  <span className="text-xs text-muted-foreground">No platform scope returned.</span>
                                )}
                              </div>
                            </div>
                          </label>
                        )
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/10 p-4">
                      <div className="text-sm text-muted-foreground">
                        {selectedCubeVisionCollectionIds.length === 0
                          ? "Saving now will clear all CubeVISION collection assignments for this subscription."
                          : `${selectedCubeVisionCollectionIds.length} collection${
                              selectedCubeVisionCollectionIds.length === 1 ? "" : "s"
                            } selected for this subscription.`}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          className="bg-transparent"
                          onClick={() => setSelectedCubeVisionCollectionIds(cubeVisionAssignments.map((assignment) => assignment.id))}
                          disabled={!hasPendingCubeVisionChanges || isSavingCubeVisionAssignments}
                        >
                          Reset
                        </Button>
                        <Button
                          onClick={handleSaveCubeVisionAssignments}
                          disabled={!hasPendingCubeVisionChanges || isSavingCubeVisionAssignments}
                        >
                          {isSavingCubeVisionAssignments ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Saving...
                            </>
                          ) : (
                            "Save Collection Access"
                          )}
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}

        <TabsContent value="credits" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="space-y-0 pb-2">
              <CardTitle>Credits & Usage</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Total credits are defined per subscription per type. Consumed = actions performed; Remaining = Total − Consumed. Actions are blocked when no credits remain.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {creditBalances.length > 0 ? (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {creditBalances.map((balance: any, index: number) => {
                    const unlimited = Boolean(balance?.unlimited)
                    const remaining = unlimited
                      ? null
                      : Number(balance?.remaining ?? balance?.balance ?? 0)
                    const consumed = Number(balance?.consumed ?? 0)
                    const allocated = Number(balance?.allocated ?? 0)
                    const typeLabel = getCreditTypeLabel(balance?.creditType ?? '')
                    const nameLabel = (balance.creditType ?? '—').replace(/_/g, ' ')
                    const pct =
                      !unlimited && allocated > 0 ? Math.round((consumed / allocated) * 100) : 0
                    const uniqueKey = [balance?.product, balance?.creditType, index].filter(Boolean).join('-') || `credit-${index}`
                    return (
                      <div
                        key={uniqueKey}
                        className="rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:bg-muted/30"
                      >
                        <p className="text-sm font-medium text-foreground capitalize">{nameLabel}</p>
                        <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">
                          {unlimited ? "Unlimited" : remaining}
                          <span className="text-sm font-normal text-muted-foreground ml-1">remaining</span>
                        </p>
                        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                          <span>
                            {unlimited
                              ? `${consumed} ${typeLabel} used (no cap)`
                              : `${consumed} / ${allocated} ${typeLabel} used`}
                          </span>
                          {!unlimited && allocated > 0 && (
                            <span className={pct >= 90 ? 'text-amber-600' : ''}>{pct}%</span>
                          )}
                        </div>
                        {!unlimited && allocated > 0 && (
                          <div className="mt-2 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full rounded-full bg-primary/70"
                              style={{ width: `${Math.min(pct, 100)}%` }}
                            />
                          </div>
                        )}
                      </div>
                    )
                  })}
                  </div>
                </>
              ) : (
                <div className="rounded-lg border border-dashed border-border bg-muted/20 py-12 text-center">
                  <p className="text-sm text-muted-foreground">No credit allocations yet.</p>
                  <p className="mt-1 text-xs text-muted-foreground">Edit this subscription to set credit limits.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="policy" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Policies & Renewal</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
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
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Renewal Notices</CardTitle>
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
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle>Subscription Users</CardTitle>
              {canEditSubscription && (() => {
                const s = (subscription?.status || '').toLowerCase()
                if (s !== 'active' && s !== 'poc') return null
                return (
                  <Button size="sm" onClick={() => setIsInviteDialogOpen(true)}>
                    Invite User
                  </Button>
                )
              })()}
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
                      subscriptionUsers.map((user: any, index: number) => (
                        <TableRow key={user.userId ?? user.id ?? `user-${index}`} className="text-sm">
                          <TableCell>
                            <div className="space-y-1">
                              <p className="font-semibold text-foreground">{user.email}</p>
                              <p className="text-xs text-muted-foreground">User ID: {user.userId}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span>{user.role || 'N/A'}</span>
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
                            <span className="text-muted-foreground">—</span>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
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
      <Dialog
        open={isInviteDialogOpen}
        onOpenChange={(open) => {
          setIsInviteDialogOpen(open)
          if (!open) setInviteError(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite User to Subscription</DialogTitle>
            <DialogDescription>
              Invite a client user to this subscription. They will receive an email invitation.
            </DialogDescription>
          </DialogHeader>
          {inviteError && (
            <div className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {inviteError}
            </div>
          )}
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

    </div>
  )
}
