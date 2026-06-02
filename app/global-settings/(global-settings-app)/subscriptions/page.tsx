"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { usePermissions } from "@/hooks/use-permissions"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  ChevronsUpDown,
  Eye,
  MoreVertical,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { apiClient } from "@/lib/api-client"
import { extractArrayData, extractDomainsFromRawData } from "@/lib/api-utils"
import { toast } from "sonner"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useOrganizations } from "@/hooks/use-organizations"
import { useAppDispatch } from "@/store/hooks"
import { clearDashboardCache } from "@/store/slices/dashboardSlice"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { TablePagination } from "@/components/shared/table-pagination"
import { useClientTablePagination } from "@/hooks/use-client-table-pagination"
import { SubscriptionFiltersBar } from "@/components/subscription/subscription-filters-bar"
import { SubscriptionOverviewMetrics } from "@/components/subscription/subscription-overview-metrics"
import { SubscriptionStatusBadge } from "@/components/subscription/subscription-status-badge"
import { SubscriptionSeatUsageCell } from "@/components/subscription/subscription-seat-usage-cell"
import { SubscriptionOrgsCell } from "@/components/subscription/subscription-orgs-cell"
import { SubscriptionProductsCell } from "@/components/subscription/subscription-products-cell"
import { enrichSubscriptionsOrgDetails } from "@/lib/enrich-subscription-orgs"
import { extractSubscriptionOrgNamesFromApi } from "@/lib/subscription-linked-orgs"
import { collectSubscriptionProductCodes } from "@/lib/subscription-product-catalog"
import { type OrgGeoFields } from "@/lib/organization-geo-filters"
import {
  formatSubscriptionShortDate,
  getSubscriptionExpiryDisplay,
  getSubscriptionRenewalSummary,
  getSubscriptionStartDate,
} from "@/lib/subscription-term-display"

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
  organization?: OrgGeoFields & {
    id?: number
    brandName?: string
    brand_name?: string
    name?: string
    rawData?: any
  }
  organizations?: Array<
    OrgGeoFields & {
      id?: number
      brandName?: string
      brand_name?: string
      name?: string
    }
  >
}

const formatSubscriptionStatus = (status?: string) => {
  const normalized = String(status || "").toLowerCase()
  if (normalized === "poc") return "PoC"
  if (!normalized) return "Active"
  return normalized.charAt(0).toUpperCase() + normalized.slice(1)
}

const getEffectiveSubscriptionStatus = (sub: Subscription) => {
  const rawStatus = formatSubscriptionStatus(sub.status)
  const endValue = sub.endDate || sub.termEnd
  if (!endValue || rawStatus === "Draft") return rawStatus

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const endDate = new Date(endValue)
  endDate.setHours(23, 59, 59, 999)

  return today > endDate ? "Expired" : rawStatus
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

const clampPercent = (value: number) => Math.min(100, Math.max(0, Math.round(value)))

function SubscriptionIdentityBlock({
  subscription,
  showPickerIcon,
  className,
}: {
  subscription?: Subscription
  showPickerIcon?: boolean
  className?: string
}) {
  return (
    <div className={cn("min-w-0 space-y-0.5 text-left", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">Subscription</span>
        {showPickerIcon ? (
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
        ) : null}
      </div>
      <p className="truncate text-sm font-semibold text-foreground sm:text-base">
        {subscription?.name || "No subscription assigned"}
      </p>
      <p className="text-xs text-muted-foreground">
        {subscription?.id && subscription.id !== "N/A" ? `ID: ${subscription.id}` : "ID unavailable"}
      </p>
    </div>
  )
}

export default function GlobalSubscriptionsPage() {
  const { canCreateSubscription, canDeleteSubscription, canEditSubscription, isClient: isClientByRole } = usePermissions()
  const { isLoading: profileLoading, isClientUser, profile } = useCurrentUserProfile()
  const isClientView = profile?.userType ? isClientUser : isClientByRole
  const { organizations: orgCatalog, refetchOrganizations } = useOrganizations()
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
  const [selectedClientSubId, setSelectedClientSubId] = useState<string | number | null>(null)
  const [clientSubPickerOpen, setClientSubPickerOpen] = useState(false)

  const fetchSubscriptions = useCallback(async () => {
    // Prevent duplicate calls
    if (fetchingSubscriptionsRef.current) {
      return
    }
    
    fetchingSubscriptionsRef.current = true
    setIsLoading(true)
    
    try {
      const url = isClientView ? '/auth/me/subscriptions' : '/subscriptions'
      const response = await apiClient.get<Subscription[]>(url)
      
      if (response.error) {
        toast.error(response.error)
        setSubscriptions([])
      } else {
        let subList = extractArrayData(response)
        subList = subList.map(sub => {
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
          const orgNames = extractSubscriptionOrgNamesFromApi(sub)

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
          
          const rawOrganizations = Array.isArray(sub.organizations)
            ? sub.organizations
            : Array.isArray(rawOrgs) &&
                rawOrgs.length > 0 &&
                typeof rawOrgs[0] === "object" &&
                rawOrgs[0] !== null
              ? (rawOrgs as Subscription["organizations"])
              : undefined

          return {
            ...sub,
            organizations: rawOrganizations,
            id: sub.id?.toString() || 'N/A',
            name: sub.subscriptionName || sub.name || 'Unnamed Subscription',
            status: getEffectiveSubscriptionStatus(sub),
            termStart: sub.startDate || sub.termStart || '',
            termEnd: sub.endDate || sub.termEnd || '',
            products: collectSubscriptionProductCodes(sub),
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
        const deduped = Array.from(byId.values())
        setSubscriptions(deduped)
        const enriched = await enrichSubscriptionsOrgDetails(deduped)
        setSubscriptions(enriched)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to fetch subscriptions')
      setSubscriptions([])
    } finally {
      setIsLoading(false)
      fetchingSubscriptionsRef.current = false
    }
  }, [isClientView])

  useEffect(() => {
    if (isClientView && profileLoading) return
    fetchSubscriptions()
  }, [fetchSubscriptions, isClientView, profileLoading])

  useEffect(() => {
    if (!isClientView || subscriptions.length === 0) return
    const stillValid =
      selectedClientSubId != null &&
      subscriptions.some((sub) => String(sub.id) === String(selectedClientSubId))
    if (stillValid) return
    const preferred = subscriptions.find((sub) => sub.status === "Active") ?? subscriptions[0]
    setSelectedClientSubId(preferred?.id ?? null)
  }, [isClientView, subscriptions, selectedClientSubId])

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

  const {
    paginatedItems: paginatedSubscriptions,
    currentPage: tablePage,
    setCurrentPage: setTablePage,
    totalItems: filteredTotal,
    totalPages: tableTotalPages,
    startItem: tableStartItem,
    endItem: tableEndItem,
  } = useClientTablePagination(filtered, {
    resetDeps: [searchQuery, statusFilter],
  })

  const operationalStats = useMemo(() => {
    const totalSubscriptions = subscriptions.length
    const activeSubscriptions = subscriptions.filter((sub) => sub.status === "Active").length
    const totalSeats = subscriptions.reduce((sum, sub) => sum + (sub.seatTotal ?? 0), 0)
    const averageCreditsHealth = totalSubscriptions > 0
      ? clampPercent(subscriptions.reduce((sum, sub) => sum + (sub.creditsHealth ?? 0), 0) / totalSubscriptions)
      : 0

    return {
      totalSubscriptions,
      activeSubscriptions,
      activePercent: totalSubscriptions > 0 ? clampPercent((activeSubscriptions / totalSubscriptions) * 100) : 0,
      totalSeats,
      averageCreditsHealth,
    }
  }, [subscriptions])

  const clientSubscription = useMemo(() => {
    if (selectedClientSubId != null) {
      const selected = subscriptions.find((sub) => String(sub.id) === String(selectedClientSubId))
      if (selected) return selected
    }
    return subscriptions.find((sub) => sub.status === "Active") ?? subscriptions[0]
  }, [subscriptions, selectedClientSubId])

  const clientHasMultipleSubscriptions = subscriptions.length > 1

  const clientSeatUsed = clientSubscription?.seatUsed ?? 0
  const clientSeatTotal = clientSubscription?.seatTotal ?? 0
  const clientSeatPercent = clientSeatTotal > 0 ? clampPercent((clientSeatUsed / clientSeatTotal) * 100) : 0
  const clientCreditsHealth = clampPercent(clientSubscription?.creditsHealth ?? 0)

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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start gap-2.5 sm:gap-3">
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-primary sm:mt-1 sm:h-6 sm:w-6"
              strokeWidth={1.75}
              aria-hidden
            />
            <h1 className="min-w-0 text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">
              Subscriptions
            </h1>
          </div>
          <p className="text-sm text-muted-foreground sm:text-base">
            Commercial scope, entitlements, and credit coverage.
          </p>
        </div>
        {canCreateSubscription && (
          <Button asChild size="default" className="h-9 shrink-0 px-4 sm:h-10 sm:px-5">
            <Link href="/global-settings/subscriptions/new">
              <Plus className="mr-2 h-4 w-4" />
              Create Subscription
            </Link>
          </Button>
        )}
      </div>

      <div className="space-y-3 sm:space-y-4">
        {isClientView && clientHasMultipleSubscriptions && !isLoading && (
          <Card className="border-border/60 bg-card/80">
            <CardContent className="p-3 sm:p-4">
              <Popover open={clientSubPickerOpen} onOpenChange={setClientSubPickerOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="w-full rounded-md text-left outline-none ring-offset-background transition-colors hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <SubscriptionIdentityBlock subscription={clientSubscription} showPickerIcon />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                  <Command>
                    <CommandList>
                      <CommandEmpty>No subscriptions found.</CommandEmpty>
                      <CommandGroup>
                        {subscriptions.map((sub) => (
                          <CommandItem
                            key={String(sub.id)}
                            value={`${sub.name} ${sub.id}`}
                            onSelect={() => {
                              setSelectedClientSubId(sub.id ?? null)
                              setClientSubPickerOpen(false)
                            }}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="truncate text-sm font-medium">{sub.name}</p>
                              <p className="text-xs text-muted-foreground">ID: {sub.id}</p>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </CardContent>
          </Card>
        )}

        <SubscriptionOverviewMetrics
          isLoading={isLoading}
          isClientView={isClientView}
          operationalStats={operationalStats}
          clientSubscription={clientSubscription}
          clientSeatUsed={clientSeatUsed}
          clientSeatTotal={clientSeatTotal}
          clientSeatPercent={clientSeatPercent}
          clientCreditsHealth={clientCreditsHealth}
          clientHasMultipleSubscriptions={clientHasMultipleSubscriptions}
          formatDisplayDate={formatSubscriptionShortDate}
          renewalSummary={getSubscriptionRenewalSummary}
          healthLabel={healthLabel}
        />
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <SubscriptionFiltersBar
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
          />
          <div className="rounded-lg border border-border bg-card/60 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subscription</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="min-w-[7.5rem]">Created</TableHead>
                  <TableHead className="min-w-[10rem]">Expiry</TableHead>
                  <TableHead className="w-[5.5rem] min-w-[4.5rem]">Organizations</TableHead>
                  <TableHead>Enabled Products</TableHead>
                  <TableHead className="min-w-[7rem]">Seat Usage</TableHead>
                  <TableHead>Credits Health</TableHead>
                  <TableHead className="min-w-[72px] text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      Loading subscriptions...
                    </TableCell>
                  </TableRow>
                ) : filteredTotal === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      No subscriptions found
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedSubscriptions.map((sub, index) => {
                    const creditsHealth = clampPercent(sub.creditsHealth ?? 0)
                    const expiry = getSubscriptionExpiryDisplay(sub.termEnd)

                    return (
                    <TableRow key={sub.id !== undefined && sub.id !== 'N/A' ? String(sub.id) : `sub-${index}`} className="text-xs sm:text-sm">
                      <TableCell className="min-w-[160px]">
                        <p className="font-semibold text-foreground break-words">{sub.name || "Unnamed Subscription"}</p>
                        <p className="text-[10px] sm:text-xs text-muted-foreground">
                          {sub.id && sub.id !== "N/A" ? `ID: ${sub.id}` : "ID unavailable"}
                        </p>
                      </TableCell>
                    <TableCell>
                      <SubscriptionStatusBadge status={sub?.status} />
                    </TableCell>
                    <TableCell className="text-xs sm:text-sm text-foreground whitespace-nowrap">
                      {getSubscriptionStartDate(sub)}
                    </TableCell>
                    <TableCell className="min-w-[10rem]">
                      <p
                        className={cn(
                          "text-xs font-medium sm:text-sm",
                          expiry.primaryClassName ?? "text-foreground",
                        )}
                      >
                        {expiry.primary}
                      </p>
                      <p className="text-[10px] sm:text-xs text-muted-foreground">{expiry.secondary}</p>
                    </TableCell>
                    <TableCell className="w-[5.5rem]">
                      <SubscriptionOrgsCell
                        subscription={sub}
                        orgCatalog={orgCatalog}
                      />
                    </TableCell>
                    <TableCell>
                      <SubscriptionProductsCell subscription={sub} />
                    </TableCell>
                    <TableCell>
                      <SubscriptionSeatUsageCell
                        seatUsed={sub.seatUsed}
                        seatTotal={sub.seatTotal}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1 sm:space-y-2 min-w-[100px]">
                        <Progress value={creditsHealth} className="h-1.5 sm:h-2" />
                        <div className="flex items-center justify-between text-[10px] sm:text-xs text-muted-foreground">
                          <span>{creditsHealth}%</span>
                          <span className={healthClass(creditsHealth)}>{healthLabel(creditsHealth)}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      {sub.id != null &&
                      sub.id !== "N/A" &&
                      !Number.isNaN(Number(sub.id)) ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              aria-label={`Actions for ${sub.name || "subscription"}`}
                            >
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="min-w-[8.5rem]">
                            <DropdownMenuItem asChild>
                              <Link href={`/global-settings/subscriptions/${sub.id}`}>
                                <Eye className="h-4 w-4" />
                                View
                              </Link>
                            </DropdownMenuItem>
                            {canDeleteSubscription && (
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => openDeleteModal(sub)}
                              >
                                <Trash2 className="h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <TablePagination
            currentPage={tablePage}
            totalPages={tableTotalPages}
            totalItems={filteredTotal}
            startItem={tableStartItem}
            endItem={tableEndItem}
            onPageChange={setTablePage}
            itemLabel="records"
            loading={isLoading}
          />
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
