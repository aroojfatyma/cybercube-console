"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { usePermissions } from "@/hooks/use-permissions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, ShieldCheck } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { extractArrayData, extractDomainsFromRawData } from "@/lib/api-utils"
import { toast } from "sonner"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useOrganizations } from "@/hooks/use-organizations"
import { useAppDispatch } from "@/store/hooks"
import { clearDashboardCache } from "@/store/slices/dashboardSlice"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"

interface Subscription {
  id?: string | number
  name?: string
  subscriptionName?: string
  status?: string
  termStart?: string
  termEnd?: string
  startDate?: string
  endDate?: string
  orgs?: number | unknown[]
  orgCount?: number
  domains?: number
  products?: string[]
  platformAccess?: string[]
  platforms?: string[]
  seatUsed?: number
  seatTotal?: number
  seatsUsed?: number
  seatsTotal?: number
  numberOfUsers?: number
  creditsHealth?: number
  orgNames?: string[]
  domainList?: string[]
  organization?: {
    id?: number
    brandName?: string
    brand_name?: string
    name?: string
    rawData?: any
  }
}

const statusVariant = (status: string) => {
  if (status === "Active") return "default"
  if (status === "Draft") return "secondary"
  if (status === "PoC") return "secondary"
  if (status === "Suspended") return "destructive"
  if (status === "Expired" || status === "Closed") return "outline"
  return "outline"
}

const healthLabel = (value: number) => {
  if (value >= 75) return "Healthy"
  if (value >= 45) return "Watch"
  return "Critical"
}

const healthClass = (value: number) => {
  if (value >= 75) return "text-emerald-500"
  if (value >= 45) return "text-amber-400"
  return "text-destructive"
}

export default function GlobalSubscriptionsPage() {
  const { canCreateSubscription, canDeleteSubscription, canEditSubscription, isClient: isClientByRole } = usePermissions()
  const { isLoading: profileLoading } = useCurrentUserProfile()
  const { refetchOrganizations } = useOrganizations()
  const dispatch = useAppDispatch()
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("All")
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const fetchingSubscriptionsRef = useRef(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [subscriptionToDelete, setSubscriptionToDelete] = useState<Subscription | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const fetchSubscriptions = useCallback(async () => {
    // Prevent duplicate calls
    if (fetchingSubscriptionsRef.current) {
      return
    }
    
    fetchingSubscriptionsRef.current = true
    setIsLoading(true)
    
    try {
      const url = isClientByRole ? '/auth/me/subscriptions' : '/subscriptions'
      const response = await apiClient.get<Subscription[]>(url)
      
      if (response.error) {
        toast.error(response.error)
        setSubscriptions([])
      } else {
        let subList = extractArrayData(response)
        // Map API fields to display format and calculate status based on dates
        const today = new Date()
        today.setHours(0, 0, 0, 0) // Set to start of day for comparison
        
        subList = subList.map(sub => {
          let calculatedStatus = 'Active' // Default
          
          if (sub.startDate && sub.endDate) {
            const startDate = new Date(sub.startDate)
            startDate.setHours(0, 0, 0, 0)
            const endDate = new Date(sub.endDate)
            endDate.setHours(23, 59, 59, 999) // Set to end of day
            
            if (today < startDate) {
              calculatedStatus = 'Pending'
            } else if (today > endDate) {
              calculatedStatus = 'Expired'
            } else {
              calculatedStatus = 'Active'
            }
          }
          
          // Handle organization data from API: prefer orgCount (real count from backend), then orgs array length, then single org
          const rawOrgs = sub.orgs
          const orgCountFromApi =
            typeof (sub as { orgCount?: number }).orgCount === 'number'
              ? (sub as { orgCount?: number }).orgCount
              : undefined
          const orgCount =
            orgCountFromApi ??
            (Array.isArray(rawOrgs) ? rawOrgs.length : typeof rawOrgs === 'number' ? rawOrgs : undefined) ??
            (sub.organization ? 1 : 0)
          const orgNames = sub.orgNames || (sub.organization ? [sub.organization.brandName || sub.organization.brand_name || sub.organization.name || 'Unnamed Organization'] : [])
          
          // Extract domains from organization rawData
          const domainsFromRawData = sub.organization?.rawData 
            ? extractDomainsFromRawData(sub.organization.rawData)
            : []
          
          // Use domains from rawData if available, otherwise fall back to existing domainList
          const domainList = domainsFromRawData.length > 0 
            ? domainsFromRawData 
            : (sub.domainList || [])
          
          // Calculate domain count
          const domainCount = domainList.length || sub.domains || 0
          
          return {
            ...sub,
            id: sub.id?.toString() || 'N/A',
            name: sub.subscriptionName || sub.name || 'Unnamed Subscription',
            status: sub.status || calculatedStatus,
            termStart: sub.startDate || sub.termStart || '',
            termEnd: sub.endDate || sub.termEnd || '',
            products: sub.platformAccess || sub.platforms || sub.products || [],
            orgs: orgCount,
            domains: domainCount,
            seatUsed: sub.seatUsed ?? sub.seatsUsed ?? 0,
            seatTotal: sub.seatTotal ?? sub.numberOfUsers ?? 0,
            creditsHealth: sub.creditsHealth || 0,
            orgNames: orgNames,
            domainList: domainList,
          }
        })
        // Deduplicate by id so React keys are unique (API may return same subscription twice, e.g. multiple bindings)
        const byId = new Map<string | number, Subscription>()
        for (const s of subList) {
          const id = s.id ?? 'N/A'
          if (id !== 'N/A' && !byId.has(id)) byId.set(id, s)
          else if (id === 'N/A') byId.set(`no-id-${byId.size}`, s)
        }
        setSubscriptions(Array.from(byId.values()))
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to fetch subscriptions')
      setSubscriptions([])
    } finally {
      setIsLoading(false)
      fetchingSubscriptionsRef.current = false
    }
  }, [isClientByRole])

  useEffect(() => {
    if (isClientByRole && profileLoading) return
    fetchSubscriptions()
  }, [fetchSubscriptions, isClientByRole, profileLoading])

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return subscriptions.filter((sub) => {
      const matchesQuery =
        !query ||
        (sub.name || '').toLowerCase().includes(query) ||
        (sub.id || '').toString().toLowerCase().includes(query) ||
        (sub.orgNames || []).some((org) => org.toLowerCase().includes(query)) ||
        (sub.domainList || []).some((domain) => domain.toLowerCase().includes(query))
      const subStatus = (sub.status ?? '').trim()
      const matchesStatus =
        statusFilter === "All" ||
        (subStatus !== '' && subStatus.toLowerCase() === statusFilter.toLowerCase())
      return matchesQuery && matchesStatus
    })
  }, [searchQuery, statusFilter, subscriptions])

  const openDeleteModal = (sub: Subscription) => {
    setSubscriptionToDelete(sub)
    setDeleteModalOpen(true)
    setDeleteError(null)
  }

  const confirmDeleteSubscription = async () => {
    const rawId = subscriptionToDelete?.id
    if (!subscriptionToDelete || rawId == null) return
    const subId = typeof rawId === "number" ? rawId : Number(rawId)
    if (Number.isNaN(subId) || subId <= 0) {
      toast.error("Invalid subscription")
      return
    }
    setIsDeleting(true)
    setDeleteError(null)
    try {
      const response = await apiClient.delete(`/subscriptions/${subId}`)
      if (response.error) {
        toast.error(response.error)
        setDeleteError(response.error)
      } else {
        toast.success('Subscription deleted successfully')
        setDeleteModalOpen(false)
        setSubscriptionToDelete(null)
        setDeleteError(null)
        dispatch(clearCacheByPattern({ pattern: "/api/subscriptions" }))
        dispatch(clearCacheByPattern({ pattern: "/api/auth" }))
        refetchOrganizations()
        dispatch(clearDashboardCache())
        await fetchSubscriptions()
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to delete subscription'
      toast.error(message)
      setDeleteError(message)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold">Subscriptions</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">Commercial scope, entitlements, and credit coverage.</p>
          </div>
        </div>
        {canCreateSubscription && (
          <Button asChild size="sm" className="w-full sm:w-auto flex-shrink-0">
            <Link href="/global-settings/subscriptions/new">
              <span className="text-xs sm:text-sm">Create Subscription</span>
            </Link>
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <CardTitle className="text-base sm:text-lg">Subscription Registry</CardTitle>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Search active contracts, draft builds, and suspended agreements.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="relative w-full sm:max-w-sm min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search by subscription name, org, domain"
                className="pl-9 text-sm"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-full sm:w-[140px] md:w-[180px] text-sm flex-shrink-0">
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                {["All", "Draft", "Active", "Pending", "PoC", "Expired", "Closed"].map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border bg-card/60 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subscription ID</TableHead>
                  <TableHead>Subscription Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Term</TableHead>
                  <TableHead>Orgs</TableHead>
                  <TableHead>Enabled Products</TableHead>
                  <TableHead>Seat Usage</TableHead>
                  <TableHead>Credits Health</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      Loading subscriptions...
                    </TableCell>
                  </TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      No subscriptions found
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((sub, index) => (
                    <TableRow key={sub.id !== undefined && sub.id !== 'N/A' ? String(sub.id) : `sub-${index}`} className="text-xs sm:text-sm">
                      <TableCell className="text-muted-foreground font-mono text-[10px] sm:text-xs">
                        {sub.id ?? '—'}
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold text-foreground break-words">{sub.name || 'Unnamed Subscription'}</p>
                      </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(sub?.status || '')} className="text-[10px] sm:text-xs">{sub?.status || 'N/A'}</Badge>
                    </TableCell>
                    <TableCell className="text-[10px] sm:text-xs text-muted-foreground break-words">
                      {sub.termStart} → {sub.termEnd}
                    </TableCell>
                    <TableCell className="text-xs sm:text-sm">
                      {typeof sub.orgs === 'number' ? sub.orgs : Array.isArray(sub.orgs) ? sub.orgs.length : 0}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {(sub.products || []).length > 0 ? (
                          sub.products!.map((product) => (
                            <Badge key={product} variant="outline" className="text-[10px] sm:text-xs">
                              {product}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-[10px] sm:text-xs text-muted-foreground">N/A</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-[10px] sm:text-xs text-muted-foreground">
                      {sub.seatUsed ?? 0} / {sub.seatTotal ?? 0}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1 sm:space-y-2">
                        <Progress value={sub.creditsHealth || 0} className="h-1.5 sm:h-2" />
                        <div className="flex items-center justify-between text-[10px] sm:text-xs text-muted-foreground">
                          <span>{sub.creditsHealth || 0}%</span>
                          <span className={healthClass(sub.creditsHealth || 0)}>{healthLabel(sub.creditsHealth || 0)}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1 sm:gap-2">
                        <Button asChild size="sm" variant="outline" className="bg-transparent text-xs sm:text-sm h-7 sm:h-8">
                          <Link href={`/global-settings/subscriptions/${sub.id}`}>View</Link>
                        </Button>
                        {canEditSubscription && sub.status === 'Active' && (
                          <Button 
                            size="sm" 
                            variant="ghost"
                            onClick={async () => {
                              if (!confirm('Are you sure you want to close this subscription? This action cannot be undone.')) return
                              try {
                                const response = await apiClient.post(`/subscriptions/${sub.id}/close`)
                                if (response.error) {
                                  toast.error(response.error)
                                } else {
                                  toast.success('Subscription closed successfully')
                                  dispatch(clearCacheByPattern({ pattern: "/api/subscriptions" }))
                                  dispatch(clearCacheByPattern({ pattern: "/api/auth" }))
                                  fetchSubscriptions()
                                  refetchOrganizations()
                                  dispatch(clearDashboardCache())
                                }
                              } catch (err: any) {
                                toast.error(err.message || 'Failed to close subscription')
                              }
                            }}
                          >
                            Close
                          </Button>
                        )}
                        {canDeleteSubscription && sub.id != null && sub.id !== "N/A" && !Number.isNaN(Number(sub.id)) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => openDeleteModal(sub)}
                          >
                            Delete
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <DeleteConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false)
          setSubscriptionToDelete(null)
          setDeleteError(null)
        }}
        onConfirm={confirmDeleteSubscription}
        title="Delete subscription"
        description={`Are you sure you want to permanently delete "${subscriptionToDelete?.name || subscriptionToDelete?.subscriptionName || 'this subscription'}"? This action cannot be undone and will remove all associated data.`}
        itemName={subscriptionToDelete?.name || subscriptionToDelete?.subscriptionName || undefined}
        isLoading={isDeleting}
        error={deleteError}
      />
    </div>
  )
}
