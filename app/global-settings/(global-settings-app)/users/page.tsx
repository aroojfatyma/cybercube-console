"use client"

import { useMemo, useState, useEffect, useCallback, useRef } from "react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { SearchableSubscriptionSelect } from "@/components/searchable-subscription-select"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { ShieldCheck, Users, Loader2, ExternalLink } from "lucide-react"
import { UserRowActionsMenu } from "@/components/global-settings/user-row-actions-menu"
import { UserDraftRowsEditor } from "@/components/global-settings/user-draft-rows-editor"
import {
  CLIENT_ROLE_MAP,
  INTERNAL_ROLE_MAP,
  createWizardUserDraft,
  formatUserStatusDisplay,
  getUserRowMenuState,
  isUserStatusActive,
  isUserStatusInvited,
  matchesStatusFilter,
  buildPhoneUpdateFields,
  formatPhoneDisplay,
  parseFullName,
  phoneFieldsFromUser,
  type WizardUserDraft,
} from "@/lib/user-management-utils"
import { PhoneNumberField } from "@/components/phone-country-code-input"
import { apiClient } from "@/lib/api-client"
import { extractArrayData, extractDomainsFromRawData } from "@/lib/api-utils"
import { getOrganizationDomainEntries } from "@/lib/global-settings-organization-domains"
import { subscriptionProductCatalog } from "@/lib/subscription-product-catalog"
import { getPhoneCountryOptions } from "@/lib/phone-utils"
import { getFrontendBaseUrl } from "@/lib/app-url"
import { toast } from "sonner"
import { useAuth } from "@/contexts/auth-context"
import { usePermissions } from "@/hooks/use-permissions"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { useOrganizations } from "@/hooks/use-organizations"
import { useAppDispatch } from "@/store/hooks"
import { clearDashboardCache } from "@/store/slices/dashboardSlice"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"

export type SocialProfile = { type: string; url: string }

function socialProfileLabel(type: string): string {
  const t = (type || '').toLowerCase()
  if (t === 'linkedin') return 'LinkedIn'
  if (t === 'twitter') return 'X / Twitter'
  return type ? type.charAt(0).toUpperCase() + type.slice(1) : type
}

/** Stable numeric org id for scope bindings (uses DB `id`, not string `org_id` UUID). */
function resolveOrganizationNumericId(org: Record<string, unknown> | null | undefined): number | null {
  if (!org || typeof org !== 'object') return null
  const candidates = [org.id, org.organizationId, org.organization_id, org.org_id]
  for (const raw of candidates) {
    if (raw === null || raw === undefined || raw === '') continue
    const n = typeof raw === 'number' ? raw : Number(raw)
    if (Number.isFinite(n) && n > 0) return Math.trunc(n)
  }
  return null
}

function resolveDomainNumericId(domain: Record<string, unknown> | null | undefined): number | null {
  if (!domain || typeof domain !== 'object') return null
  const raw = domain.id ?? domain.domain_id
  if (raw === null || raw === undefined || raw === '') return null
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.trunc(n)
}

type ScopeDomainRow = {
  id?: number
  domain?: string
  name?: string
  org_id?: string | number
}

function resolveDomainOrgNumericId(domain: ScopeDomainRow): number | null {
  const raw = domain.org_id
  if (raw === null || raw === undefined || raw === '') return null
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.trunc(n)
}

function getDomainsForOrganization(domains: ScopeDomainRow[], orgId: number): ScopeDomainRow[] {
  return domains.filter((d) => resolveDomainOrgNumericId(d) === orgId)
}

function domainSelectionKeys(domain: ScopeDomainRow): { id: number | null; hostname: string } {
  const id = resolveDomainNumericId(domain as Record<string, unknown>)
  const hostname = (domain.domain || domain.name || '').trim().toLowerCase()
  return { id, hostname }
}

/** When an org is selected, select all of its domains (at least one when any exist). */
function syncDomainSelectionForOrg(
  domains: ScopeDomainRow[],
  orgId: number,
  orgSelected: boolean,
  domainIds: number[],
  domainHostnames: string[],
): { domainIds: number[]; domainHostnames: string[] } {
  const orgDomains = getDomainsForOrganization(domains, orgId)
  if (!orgSelected) {
    const removeIds = new Set<number>()
    const removeHostnames = new Set<string>()
    for (const d of orgDomains) {
      const { id, hostname } = domainSelectionKeys(d)
      if (id != null) removeIds.add(id)
      if (hostname) removeHostnames.add(hostname)
    }
    return {
      domainIds: domainIds.filter((id) => !removeIds.has(id)),
      domainHostnames: domainHostnames.filter((h) => !removeHostnames.has(h)),
    }
  }

  const ids = [...domainIds]
  const hostnames = [...domainHostnames]
  for (const d of orgDomains) {
    const { id, hostname } = domainSelectionKeys(d)
    if (id != null) {
      if (!ids.includes(id)) ids.push(id)
    } else if (hostname && !hostnames.includes(hostname)) {
      hostnames.push(hostname)
    }
  }

  const hasSelectedForOrg = orgDomains.some((d) => {
    const { id, hostname } = domainSelectionKeys(d)
    return (id != null && ids.includes(id)) || (hostname.length > 0 && hostnames.includes(hostname))
  })
  if (orgDomains.length > 0 && !hasSelectedForOrg) {
    const first = orgDomains[0]
    const { id, hostname } = domainSelectionKeys(first)
    if (id != null) ids.push(id)
    else if (hostname) hostnames.push(hostname)
  }

  return { domainIds: ids, domainHostnames: hostnames }
}

function normalizeOrganizationIdsList(values: Iterable<unknown>): number[] {
  const seen = new Set<number>()
  const out: number[] = []
  for (const v of values) {
    if (v === null || v === undefined || v === '') continue
    const n = typeof v === 'number' ? v : Number(v)
    if (!Number.isFinite(n) || n <= 0) continue
    const id = Math.trunc(n)
    if (seen.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

interface User {
  id?: number
  userId?: number
  firstname?: string
  lastname?: string
  username?: string
  email?: string
  userType?: string
  type?: string
  role?: string
  status?: string
  statusRaw?: string
  inviteAccepted?: boolean
  isTotpEnabled?: boolean
  mfa?: boolean
  phone?: string
  phoneCountryCode?: string
  phoneNumber?: string
  position?: string
  socialProfiles?: SocialProfile[]
  linkedin?: string
  subscription?: string
  scopeId?: number
  scopeSummary?: string
  scopes?: string[]
  organization?: any
  name?: string
  lastLoginAt?: string | null
}

interface Subscription {
  id?: string | number
  name?: string
  subscriptionName?: string
  status?: string
  termStart?: string
  termEnd?: string
  startDate?: string
  endDate?: string
  seatUsed?: number
  seatTotal?: number
  seatsUsed?: number
  seatsTotal?: number
  numberOfUsers?: number
}

const roleSummary = {
  "View-Only": "Read-only access to findings and reports.",
  Custom: "Granular permissions scoped per module.",
  Admin: "Manage users in subscription and view credit usage.",
}

const internalSteps = ["User Information", "Role Assignment", "Security Settings", "Review"]
const clientSteps = ["User Information", "Access & Subscription", "Role Assignment", "Review"]

export default function GlobalUsersPage() {
  const [activeTab, setActiveTab] = useState("client")
  const [searchQuery, setSearchQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState("All")
  const [statusFilter, setStatusFilter] = useState("All")
  const [resendingUserId, setResendingUserId] = useState<number | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [userType, setUserType] = useState<"internal" | "client" | "">("")
  const [stepIndex, setStepIndex] = useState(0)
  const [allUsers, setAllUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const fetchingUsersRef = useRef(false)
  const [viewingUser, setViewingUser] = useState<User | null>(null)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const [isLoadingEditPrefill, setIsLoadingEditPrefill] = useState(false)
  const isEditMode = Boolean(editingUser?.id && isCreateOpen)
  const [addUsersDialogContainer, setAddUsersDialogContainer] = useState<HTMLElement | null>(null)
  const bindAddUsersDialogContainer = useCallback((node: HTMLDivElement | null) => {
    setAddUsersDialogContainer(
      (node?.closest('[data-slot="dialog-content"]') as HTMLElement | null) ?? node,
    )
  }, [])
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [isLoadingSubscriptions, setIsLoadingSubscriptions] = useState(false)
  const fetchingSubscriptionsRef = useRef(false)
  const { user: currentUser } = useAuth()
  const { isClient: isClientByRole } = usePermissions()
  const { profile: currentUserProfile, isLoading: profileLoading, refetch: refetchProfile } = useCurrentUserProfile()
  const { refetchOrganizations } = useOrganizations()
  const dispatch = useAppDispatch()

  /** Invalidate API cache for users and auth so refetches return fresh data. */
  const invalidateUsersCache = useCallback(() => {
    dispatch(clearCacheByPattern({ pattern: "/api/users" }))
    dispatch(clearCacheByPattern({ pattern: "/api/auth" }))
  }, [dispatch])

  /** Refetch org list, current user profile, and invalidate dashboard cache after any global-settings update. */
  const refetchGlobalData = useCallback(() => {
    invalidateUsersCache()
    refetchOrganizations()
    refetchProfile()
    dispatch(clearDashboardCache())
  }, [invalidateUsersCache, refetchOrganizations, refetchProfile, dispatch])
  const canDeleteUsers = Boolean(
    currentUser?.role &&
      (String(currentUser.role).toLowerCase().includes("internal") || String(currentUser.role).toLowerCase().includes("admin"))
  )
  const [userToDelete, setUserToDelete] = useState<User | null>(null)
  const [deleteUserModalOpen, setDeleteUserModalOpen] = useState(false)
  const [isDeletingUser, setIsDeletingUser] = useState(false)
  const [isBulkCreating, setIsBulkCreating] = useState(false)
  const [deleteUserError, setDeleteUserError] = useState<string | null>(null)
  const [userToDisable, setUserToDisable] = useState<User | null>(null)
  const [disableUserModalOpen, setDisableUserModalOpen] = useState(false)
  const [isDisablingUser, setIsDisablingUser] = useState(false)
  const [disableUserError, setDisableUserError] = useState<string | null>(null)
  const [clientSubscription, setClientSubscription] = useState("")
  const [clientSubscriptionId, setClientSubscriptionId] = useState<string | number>("")

  // Prevent layout shift on this page when overlays/dropdowns toggle body scroll lock.
  useEffect(() => {
    if (typeof document === "undefined") return
    const html = document.documentElement
    const previousScrollbarGutter = html.style.scrollbarGutter
    const previousOverflowY = html.style.overflowY
    html.style.scrollbarGutter = "stable"
    html.style.overflowY = "scroll"

    return () => {
      html.style.scrollbarGutter = previousScrollbarGutter
      html.style.overflowY = previousOverflowY
    }
  }, [])

  const fetchUsers = useCallback(async () => {
    if (fetchingUsersRef.current) return
    fetchingUsersRef.current = true
    setIsLoading(true)
    try {
      // Backend returns user-scoped list: INTERNAL = all users, CLIENT = subscription-based only
      const response = await apiClient.get<User[]>('/users/list')
      if (response.error) {
        toast.error(response.error || 'Failed to fetch users')
        setAllUsers([])
      } else {
        const rawList = extractArrayData(response)
        const byUserId = new Map<number, any>()
        for (const row of rawList) {
          const uid = row.userId ?? row.id
          if (uid != null && !byUserId.has(uid)) byUserId.set(uid, row)
        }
        const deduped = Array.from(byUserId.values())
        const role = (u: any) => u.role
        const listType = (u: any) => (role(u) == null || role(u) === '' ? 'Internal' : 'Client')
        const userList = deduped.map((user: any) => ({
          ...user,
          id: user.id ?? user.userId,
          inviteAccepted: user.inviteAccepted,
          statusRaw: user.status,
          phone: user.phone,
          phoneCountryCode: user.phoneCountryCode,
          phoneNumber: user.phoneNumber,
          position: user.position,
          name: user.firstname && user.lastname
            ? `${user.firstname} ${user.lastname}`
            : user.firstname || user.lastname || user.username || user.email || 'Unknown',
          type: user.userType ?? user.type ?? listType(user),
          userType: user.userType ?? user.type ?? listType(user),
          status: formatUserStatusDisplay(user.status, user.inviteAccepted),
          mfa: user.isTotpEnabled ?? false,
          scopeId: user.scopeId != null ? Number(user.scopeId) : undefined,
          subscription: user.subscription ?? 'N/A',
          scopeSummary: user.scopeSummary ?? 'N/A',
          scopes: user.scopes ?? [],
          lastLoginAt: user.lastLoginAt ?? null,
        }))
        setAllUsers(userList)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to fetch users')
      setAllUsers([])
    } finally {
      setIsLoading(false)
      fetchingUsersRef.current = false
    }
  }, [])

  const fetchSubscriptions = useCallback(async () => {
    // Prevent duplicate calls
    if (fetchingSubscriptionsRef.current) {
      return
    }
    
    fetchingSubscriptionsRef.current = true
    setIsLoadingSubscriptions(true)
    
    try {
      const url = isClientByRole ? '/auth/me/subscriptions' : '/subscriptions'
      const response = await apiClient.get<Subscription[]>(url)
      
      if (response.error) {
        toast.error(response.error || 'Failed to fetch subscriptions')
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
          
          return {
            ...sub,
            id: sub.id?.toString() || 'N/A',
            name: sub.subscriptionName || sub.name || 'Unnamed Subscription',
            status: sub.status || calculatedStatus,
            seatsUsed: sub.seatUsed ?? sub.seatsUsed ?? 0,
            seatsTotal: sub.seatTotal ?? sub.seatsTotal ?? sub.numberOfUsers ?? 0,
          }
        })
        // Deduplicate by id so the same subscription does not appear multiple times
        const byId = new Map<string, (typeof subList)[0]>()
        for (const sub of subList) {
          const id = String((sub as { id?: string }).id ?? (sub as { name?: string }).name ?? '')
          if (id && !byId.has(id)) byId.set(id, sub)
        }
        setSubscriptions(Array.from(byId.values()))
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to fetch subscriptions')
      setSubscriptions([])
    } finally {
      setIsLoadingSubscriptions(false)
      fetchingSubscriptionsRef.current = false
    }
  }, [isClientByRole])

  useEffect(() => {
    fetchUsers()
    fetchSubscriptions()
  }, [fetchUsers, fetchSubscriptions])

  // Set initial subscription when subscriptions are loaded (active or POC so invite is allowed)
  useEffect(() => {
    if (subscriptions.length > 0 && !clientSubscription) {
      const statusLower = (s: { status?: string }) => (s.status || '').toLowerCase()
      const firstInviteableSub = subscriptions.find(sub =>
        statusLower(sub) === 'active' || statusLower(sub) === 'poc'
      )
      const firstSub = firstInviteableSub || subscriptions[0]
      if (firstSub) {
        setClientSubscription(firstSub.name || "")
        setClientSubscriptionId(firstSub.id || "")
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscriptions])

  const [internalEmail, setInternalEmail] = useState("")
  const [internalName, setInternalName] = useState("")
  const [internalRole, setInternalRole] = useState("Security Analyst")
  const [internalSsoOnly, setInternalSsoOnly] = useState(false)
  const [internalSubscription, setInternalSubscription] = useState("")
  const [internalSubscriptionId, setInternalSubscriptionId] = useState<string | number>("")

  const [clientEmail, setClientEmail] = useState("")
  const [internalPhoneCountryCode, setInternalPhoneCountryCode] = useState("+1")
  const [internalPhoneNumber, setInternalPhoneNumber] = useState("")
  const [internalPosition, setInternalPosition] = useState("")
  const [clientPhoneCountryCode, setClientPhoneCountryCode] = useState("+1")
  const [clientPhoneNumber, setClientPhoneNumber] = useState("")
  const phoneCountryOptions = useMemo(() => getPhoneCountryOptions(), [])
  const [clientFullName, setClientFullName] = useState("")
  const [clientRole, setClientRole] = useState("View-Only")
  const [clientDesignation, setClientDesignation] = useState("")
  const [clientDrafts, setClientDrafts] = useState<WizardUserDraft[]>(() => [createWizardUserDraft("View-Only")])
  const [internalDrafts, setInternalDrafts] = useState<WizardUserDraft[]>(() => [createWizardUserDraft("Security Analyst")])
  const [clientSocials, setClientSocials] = useState([
    { id: "linkedin", label: "LinkedIn", value: "" },
    { id: "twitter", label: "X / Twitter", value: "" },
  ])
  const [scopeOrgSearch, setScopeOrgSearch] = useState("")
  const [selectedOrgIds, setSelectedOrgIds] = useState<number[]>([])
  const [selectedDomainIds, setSelectedDomainIds] = useState<number[]>([])
  const [selectedDomainHostnames, setSelectedDomainHostnames] = useState<string[]>([])
  const [subscriptionDetails, setSubscriptionDetails] = useState<any>(null)
  const [subscriptionOrgs, setSubscriptionOrgs] = useState<any[]>([])
  const [subscriptionDomains, setSubscriptionDomains] = useState<any[]>([])
  const [isLoadingSubscriptionDetails, setIsLoadingSubscriptionDetails] = useState(false)
  const fetchingSubscriptionDetailsRef = useRef(false)
  const [userSeatsBalance, setUserSeatsBalance] = useState<number | null>(null)
  const [isLoadingSeatsBalance, setIsLoadingSeatsBalance] = useState(false)
  const [moduleBindings, setModuleBindings] = useState<Record<string, boolean>>({})

  // Module options for the selected subscription only (from subscription's enabled modules)
  const subscriptionModuleOptions = useMemo(() => {
    const details = subscriptionDetails as { moduleAccesses?: Array<{ product?: string; subModules?: string[] }> } | null
    if (!details?.moduleAccesses?.length) return []
    const productNameMap: Record<string, string> = {
      EASM: "CubeSight",
      DRP: "CubeX",
      CUBEINTEL: "CubeIntel",
      CUBEVISION: "CubeVISION",
    }
    const out: { key: string; label: string }[] = []
    details.moduleAccesses.forEach((ma: any) => {
      const productName = productNameMap[ma.product] || ma.product
      const productConfig = subscriptionProductCatalog.find((p) => p.name === productName || p.product === ma.product)
      const subModules = Array.isArray(ma.subModules) ? ma.subModules : []
      subModules.forEach((moduleKey: string) => {
        const mod = productConfig?.modules.find((m) => m.key === moduleKey)
        const label = mod?.label ?? moduleKey
        const key = `${ma.product}/${moduleKey}`
        out.push({ key, label: `${productName}/${label}` })
      })
    })
    return out
  }, [subscriptionDetails])

  const selectedSubscription = subscriptions.find((sub) => sub.name === clientSubscription)
  /** Seat used/total from subscription detail (GET /subscriptions/:id), not list row / org context. */
  const clientSubscriptionSeatCounts = useMemo(() => {
    if (!clientSubscriptionId) return null
    const d = subscriptionDetails as {
      id?: string | number
      seatUsed?: number
      seatTotal?: number
      seatsUsed?: number
      seatsTotal?: number
      numberOfUsers?: number
    } | null
    if (!d || String(d.id) !== String(clientSubscriptionId)) return null
    const used = d.seatUsed ?? d.seatsUsed ?? 0
    const total = d.seatTotal ?? d.seatsTotal ?? d.numberOfUsers ?? 0
    return { used, total }
  }, [clientSubscriptionId, subscriptionDetails])
  // Check seat availability from credit balance (user_seats) instead of subscription fields
  const seatAvailable = userSeatsBalance !== null && userSeatsBalance > 0

  /** Resolve subscription name for the user list (API returns scopeId; we map to subscription name from subscriptions list). */
  const getSubscriptionDisplayName = useCallback((u: User): string => {
    if (u.scopeId != null) {
      const sub = subscriptions.find((s) => String(s.id) === String(u.scopeId))
      if (sub?.name) return sub.name
    }
    return u.subscription ?? 'N/A'
  }, [subscriptions])

  // For client users: show all users (backend already returns subscription-scoped list). No internal/client tab filter.
  const users = useMemo(() => {
    if (isClientByRole) return allUsers
    if (activeTab === "internal") {
      return allUsers.filter(user => {
        const ut = user.userType || user.type || ''
        return ut.toLowerCase() === 'internal' || ut.toLowerCase().includes('internal')
      })
    }
    return allUsers.filter(user => {
      const ut = user.userType || user.type || ''
      return ut.toLowerCase() === 'client' || (!ut.toLowerCase().includes('internal') && ut !== '')
    })
  }, [allUsers, activeTab, isClientByRole])

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return users.filter((user) => {
      const name = user.name || ''
      const email = user.email || ''
      const matchesQuery =
        !query || email.toLowerCase().includes(query) || name.toLowerCase().includes(query)
      const matchesRole = roleFilter === "All" || (user.role || '').toLowerCase() === roleFilter.toLowerCase()
      const matchesStatus = matchesStatusFilter(
        user.status,
        statusFilter,
        user.statusRaw,
        user.inviteAccepted,
      )
      return matchesQuery && matchesRole && matchesStatus
    })
  }, [users, roleFilter, searchQuery, statusFilter])

  const steps = userType === "client" ? clientSteps : internalSteps

  const roleFilterOptions = useMemo(() => {
    const roles = new Set<string>()
    for (const user of users) {
      if (user.role) roles.add(user.role)
    }
    return ["All", ...Array.from(roles).sort()]
  }, [users])

  const resetWizard = () => {
    setUserType("")
    setStepIndex(0)
    // Reset client subscription to first active or POC (both allow invite), or any subscription
    const statusLower = (s: { status?: string }) => (s.status || '').toLowerCase()
    const firstInviteableSub = subscriptions.find(sub =>
      statusLower(sub) === 'active' || statusLower(sub) === 'poc'
    )
    const firstSub = firstInviteableSub || subscriptions[0]
    setClientSubscription(firstSub?.name || "")
    setClientSubscriptionId(firstSub?.id || "")
    setInternalSubscription("")
    setInternalSubscriptionId("")
    // Reset scope selections and module access
    setSelectedOrgIds([])
    setSelectedDomainIds([])
    setSelectedDomainHostnames([])
    setSubscriptionDetails(null)
    setSubscriptionOrgs([])
    setSubscriptionDomains([])
    setModuleBindings({})
    setClientDrafts([createWizardUserDraft("View-Only")])
    setInternalDrafts([createWizardUserDraft("Security Analyst")])
    setClientEmail("")
    setClientFullName("")
    setClientPhoneCountryCode("+1")
    setClientPhoneNumber("")
    setClientDesignation("")
    setInternalEmail("")
    setInternalName("")
    setInternalPhoneCountryCode("+1")
    setInternalPhoneNumber("")
    setInternalPosition("")
    setInternalRole("Security Analyst")
    setInternalSsoOnly(false)
    setIsBulkCreating(false)
  }

  const buildClientSocialProfilesPayload = useCallback((): SocialProfile[] | undefined => {
    const profiles = clientSocials
      .filter((s) => s.value.trim())
      .map((s) => ({
        type: s.id.startsWith("other") ? s.label.trim().toLowerCase() || "other" : s.id,
        url: s.value.trim(),
      }))
    return profiles.length > 0 ? profiles : undefined
  }, [clientSocials])

  const fetchSubscriptionDetails = useCallback(async (subscriptionId: string | number) => {
    if (!subscriptionId || subscriptionId === 'N/A' || subscriptionId === '') {
      return
    }
    
    if (fetchingSubscriptionDetailsRef.current) {
      return
    }
    
    fetchingSubscriptionDetailsRef.current = true
    setIsLoadingSubscriptionDetails(true)
    
    try {
      const response = await apiClient.get(`/subscriptions/${subscriptionId}`)
      
      if (response.error) {
        console.error('Failed to fetch subscription details:', response.error)
        setSubscriptionDetails(null)
        setSubscriptionOrgs([])
        setSubscriptionDomains([])
        setModuleBindings({})
      } else {
        const sub = response.data
        if (sub) {
          setSubscriptionDetails(sub)

          const rawLinked = Array.isArray((sub as any).organizations)
            ? (sub as any).organizations
            : Array.isArray(sub.orgs)
              ? sub.orgs
              : []
          let orgs: any[] = rawLinked.map((org: any) => ({
            id: org.id,
            org_id: org.org_id,
            organization_id: org.organization_id ?? org.organizationId,
            name: org.brandName ?? org.brand_name ?? org.name ?? 'Unnamed Organization',
            country: org.country,
            domains: getOrganizationDomainEntries(org),
            rawData: org.rawData,
          }))
          if (orgs.length === 0 && sub.organization) {
            orgs = [
              {
                id: sub.organization.id,
                org_id: (sub.organization as any).org_id,
                organization_id:
                  (sub.organization as any).organization_id ?? (sub.organization as any).organizationId,
                name: sub.organization.brandName ?? (sub.organization as any).brand_name ?? sub.organization.name ?? 'Unnamed Organization',
                country: sub.organization.country,
                domains: getOrganizationDomainEntries(sub.organization),
                rawData: sub.organization.rawData,
              },
            ]
          }
          setSubscriptionOrgs(orgs)
          setSelectedOrgIds(
            normalizeOrganizationIdsList(
              orgs.map((o) => resolveOrganizationNumericId(o as Record<string, unknown>)),
            ),
          )

          const flatDomains: Array<{
            id?: number
            domain: string
            name: string
            org_id?: string | number
          }> = []
          for (const org of orgs) {
            const oid = resolveOrganizationNumericId(org as Record<string, unknown>) ?? org.id
            for (const e of getOrganizationDomainEntries(org)) {
              flatDomains.push({
                ...(e.id != null && e.id > 0 ? { id: e.id } : {}),
                domain: e.domain,
                name: e.domain,
                org_id: oid,
              })
            }
          }
          let domainsHydratedFromSubscriptionOrgs = false
          if (flatDomains.length > 0) {
            setSubscriptionDomains(flatDomains)
            setSelectedDomainIds(
              flatDomains
                .map((d) => resolveDomainNumericId(d as Record<string, unknown>))
                .filter((n): n is number => n != null),
            )
            setSelectedDomainHostnames(
              flatDomains
                .filter((d) => resolveDomainNumericId(d as Record<string, unknown>) == null)
                .map((d) => d.domain.trim().toLowerCase())
                .filter(Boolean),
            )
            domainsHydratedFromSubscriptionOrgs = true
          } else {
            setSubscriptionDomains([])
            setSelectedDomainIds([])
            setSelectedDomainHostnames([])
          }

          if (!domainsHydratedFromSubscriptionOrgs && sub.organization?.rawData) {
            const domainsFromRawData = extractDomainsFromRawData(sub.organization.rawData)
            if (domainsFromRawData.length > 0) {
              const domains = domainsFromRawData.map((domain: string) => ({
                domain,
                name: domain,
              }))
              setSubscriptionDomains(domains)
              setSelectedDomainIds([])
              setSelectedDomainHostnames(
                domains.map((d) => d.domain.trim().toLowerCase()).filter(Boolean),
              )
            }
          }

          // Set module bindings to only the modules enabled on this subscription (replace, do not merge)
          if (sub.moduleAccesses && Array.isArray(sub.moduleAccesses) && sub.moduleAccesses.length > 0) {
            const newModuleBindings: Record<string, boolean> = {}
            sub.moduleAccesses.forEach((ma: any) => {
              if (ma.subModules && Array.isArray(ma.subModules)) {
                ma.subModules.forEach((module: string) => {
                  const key = module.includes('/') ? module : `${ma.product}/${module}`
                  newModuleBindings[key] = true
                })
              }
            })
            setModuleBindings(newModuleBindings)
          } else {
            setModuleBindings({})
          }
        }
      }
    } catch (err: any) {
      console.error('Failed to fetch subscription details:', err)
      setSubscriptionDetails(null)
      setSubscriptionOrgs([])
      setSubscriptionDomains([])
      setModuleBindings({})
    } finally {
      setIsLoadingSubscriptionDetails(false)
      fetchingSubscriptionDetailsRef.current = false
    }
  }, [])

  // Fetch user seats credit balance
  const fetchUserSeatsBalance = useCallback(async (subscriptionId: string | number) => {
    if (!subscriptionId || subscriptionId === 'N/A' || subscriptionId === '') {
      setUserSeatsBalance(null)
      return
    }
    
    setIsLoadingSeatsBalance(true)
    try {
      const response = await apiClient.get(`/subscriptions/${subscriptionId}/credits/balances`)
      if (!response.error && response.data) {
        const balances = Array.isArray(response.data) ? response.data : []
        // Find user_seats credit balance (can be from DRP or EASM product)
        const userSeatsEntry = balances.find((b: any) =>
          (b.creditType ?? '').toLowerCase() === 'user_seats'
        )
        const remaining = userSeatsEntry?.remaining ?? userSeatsEntry?.balance
        setUserSeatsBalance(typeof remaining === 'number' ? remaining : 0)
      } else {
        setUserSeatsBalance(null)
      }
    } catch (err) {
      console.error('Failed to fetch user seats balance:', err)
      setUserSeatsBalance(null)
    } finally {
      setIsLoadingSeatsBalance(false)
    }
  }, [])

  // Load subscription payload (includes linked organizations); used for org/domain scope for client and internal invites
  useEffect(() => {
    const subscriptionId =
      userType === "client" ? clientSubscriptionId : userType === "internal" ? internalSubscriptionId : null
    if (subscriptionId) {
      fetchSubscriptionDetails(subscriptionId)
    } else {
      setSubscriptionDetails(null)
      setSubscriptionOrgs([])
      setSubscriptionDomains([])
      setSelectedOrgIds([])
      setSelectedDomainIds([])
      setSelectedDomainHostnames([])
      setModuleBindings({})
    }
  }, [userType, clientSubscriptionId, internalSubscriptionId, fetchSubscriptionDetails])

  // Fetch user seats balance when subscription changes
  useEffect(() => {
    if (userType === "client" && clientSubscriptionId) {
      fetchUserSeatsBalance(clientSubscriptionId)
    } else {
      setUserSeatsBalance(null)
    }
  }, [clientSubscriptionId, userType, fetchUserSeatsBalance])

  const goNext = () => setStepIndex((prev) => Math.min(steps.length - 1, prev + 1))
  const goBack = () => setStepIndex((prev) => Math.max(0, prev - 1))

  // Prefill form when opening dialog in edit mode
  useEffect(() => {
    if (!isCreateOpen || !editingUser?.id) return
    const rawUid = editingUser.id
    const uid = typeof rawUid === "number" ? rawUid : Number(rawUid)
    if (Number.isNaN(uid) || uid <= 0) return
    let cancelled = false
    setIsLoadingEditPrefill(true)
    const roleInternalToDisplay: Record<string, string> = {
      internal_trainee: 'Trainee',
      internal_security_analyst: 'Security Analyst',
      internal_super_admin: 'Super Admin',
    }
    const roleClientToDisplay: Record<string, string> = {
      client_view_only: 'View-Only',
      client_custom: 'Custom',
      client_admin: 'Admin',
    }
    ;(async () => {
      try {
        const [userRes, bindingsRes] = await Promise.all([
          apiClient.get<Record<string, unknown>>(`/users/${uid}`),
          apiClient.get<Array<{ scopeType: string; scopeId: number; roleClient?: string }>>(`/users/${uid}/bindings`),
        ])
        if (cancelled) return
        const user = userRes.error ? null : (userRes.data as Record<string, unknown>)
        const bindings = bindingsRes.error || !Array.isArray(bindingsRes.data) ? [] : (bindingsRes.data as Array<{ scopeType: string; scopeId: number; roleClient?: string }>)
        if (!user) return
        const userTypeVal = (user.userType ?? user.type ?? editingUser.type ?? '').toString().toLowerCase()
        const isInternal = userTypeVal === 'internal' || userTypeVal.includes('internal')
        if (isInternal) {
          setInternalEmail((user.email as string) ?? '')
          setInternalName(([user.firstname, user.lastname].filter(Boolean).join(' ') || (user.name as string) || (editingUser.name as string)) ?? '')
          const internalPhone = phoneFieldsFromUser({
            phone: user.phone as string | null | undefined,
            phoneCountryCode: user.phoneCountryCode as string | null | undefined,
            phoneNumber: user.phoneNumber as string | null | undefined,
          })
          setInternalPhoneCountryCode(internalPhone.phoneCountryCode)
          setInternalPhoneNumber(internalPhone.phoneNumber)
          setInternalPosition((user.position as string) ?? '')
          const rInternal = (user.roleInternal ?? user.role) as string
          setInternalRole(roleInternalToDisplay[rInternal] ?? (rInternal ? roleInternalToDisplay[rInternal.toLowerCase?.()] : 'Security Analyst') ?? 'Security Analyst')
          setInternalSsoOnly(Boolean(user.ssoOnly))
          const subBinding = bindings.find((b) => b.scopeType === 'subscription')
          if (subBinding) {
            const subId = subBinding.scopeId
            const sub = subscriptions.find((s) => String(s.id) === String(subId))
            setInternalSubscriptionId(subId)
            setInternalSubscription(sub?.name ?? '')
            const orgIds = normalizeOrganizationIdsList(
              bindings.filter((b) => b.scopeType === 'organization').map((b) => b.scopeId),
            )
            setSelectedOrgIds(orgIds)
          } else {
            setInternalSubscriptionId('')
            setInternalSubscription('')
            setSelectedOrgIds([])
          }
        } else {
          setClientEmail((user.email as string) ?? '')
          setClientFullName(([user.firstname, user.lastname].filter(Boolean).join(' ') || (user.name as string) || (editingUser.name as string)) ?? '')
          const clientPhone = phoneFieldsFromUser({
            phone: user.phone as string | null | undefined,
            phoneCountryCode: user.phoneCountryCode as string | null | undefined,
            phoneNumber: user.phoneNumber as string | null | undefined,
          })
          setClientPhoneCountryCode(clientPhone.phoneCountryCode)
          setClientPhoneNumber(clientPhone.phoneNumber)
          setClientDesignation((user.position as string) ?? '')
          const subBinding = bindings.find((b) => b.scopeType === 'subscription')
          const roleClient = subBinding?.roleClient as string | undefined
          setClientRole(roleClientToDisplay[roleClient ?? ''] ?? 'View-Only')
          if (subBinding) {
            const subId = subBinding.scopeId
            const sub = subscriptions.find((s) => String(s.id) === String(subId))
            setClientSubscriptionId(subId)
            setClientSubscription(sub?.name ?? '')
            setSelectedOrgIds(
              normalizeOrganizationIdsList(bindings.filter((b) => b.scopeType === 'organization').map((b) => b.scopeId)),
            )
            setSelectedDomainIds(bindings.filter((b) => b.scopeType === 'domain').map((b) => b.scopeId))
          } else {
            setClientSubscriptionId('')
            setClientSubscription('')
            setSelectedOrgIds([])
            setSelectedDomainIds([])
          }
          const apiProfiles = Array.isArray(user.socialProfiles)
            ? (user.socialProfiles as SocialProfile[])
            : []
          const linkedinLegacy = (editingUser as { linkedin?: string }).linkedin ?? (user.linkedin as string | undefined)
          if (apiProfiles.length > 0 || linkedinLegacy) {
            setClientSocials((prev) => {
              const next = prev.map((item) => ({ ...item, value: '' }))
              const extras: { id: string; label: string; value: string }[] = []
              const applyProfile = (type: string, url: string) => {
                const normalized = type.toLowerCase()
                const known = next.find(
                  (s) =>
                    s.id === normalized ||
                    (normalized === 'x' && s.id === 'twitter') ||
                    (normalized === 'twitter' && s.id === 'twitter'),
                )
                if (known) {
                  known.value = url
                } else {
                  extras.push({
                    id: `other-${normalized}-${extras.length}`,
                    label: type,
                    value: url,
                  })
                }
              }
              for (const profile of apiProfiles) {
                if (profile?.url?.trim()) applyProfile(profile.type || 'other', profile.url.trim())
              }
              if (linkedinLegacy?.trim()) {
                const linkedin = next.find((s) => s.id === 'linkedin')
                if (linkedin && !linkedin.value) linkedin.value = linkedinLegacy.trim()
              }
              return [...next, ...extras]
            })
          }
        }
      } catch (e) {
        if (!cancelled) toast.error('Failed to load user details')
      } finally {
        if (!cancelled) setIsLoadingEditPrefill(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [isCreateOpen, editingUser?.id, subscriptions])

  const openViewUserModal = useCallback(async (user: User) => {
    const rawId = user?.id
    if (rawId == null) {
      setViewingUser(user)
      setIsViewDialogOpen(true)
      return
    }
    const uid = typeof rawId === 'number' ? rawId : Number(rawId)
    if (Number.isNaN(uid) || uid <= 0) {
      setViewingUser(user)
      setIsViewDialogOpen(true)
      return
    }
    setViewingUser(user)
    setIsViewDialogOpen(true)
    try {
      const res = await apiClient.get<Record<string, unknown>>(`/users/${uid}`)
      if (!res.error && res.data) {
        const full = res.data as any
        setViewingUser((prev) =>
          prev
            ? {
                ...prev,
                ...full,
                socialProfiles: full.socialProfiles ?? prev.socialProfiles,
                phone: full.phone ?? prev.phone,
                phoneCountryCode: full.phoneCountryCode ?? prev.phoneCountryCode,
                phoneNumber: full.phoneNumber ?? prev.phoneNumber,
                position: full.position ?? prev.position,
              }
            : prev
        )
      }
    } catch {
      // Keep showing row data if full fetch fails
    }
  }, [])

  const openDeleteUserModal = (user: User) => {
    setUserToDelete(user)
    setDeleteUserModalOpen(true)
    setDeleteUserError(null)
  }

  const openDisableUserModal = (user: User) => {
    setUserToDisable(user)
    setDisableUserModalOpen(true)
    setDisableUserError(null)
  }

  const confirmDeleteUser = async () => {
    const rawId = userToDelete?.id
    if (!userToDelete || rawId == null) return
    const userId = typeof rawId === "number" ? rawId : Number(rawId)
    if (Number.isNaN(userId) || userId <= 0) {
      toast.error("Invalid user")
      return
    }
    setIsDeletingUser(true)
    setDeleteUserError(null)
    try {
      const response = await apiClient.delete(`/users/${userId}`)
      if (response.error) {
        toast.error(response.error)
        setDeleteUserError(response.error)
      } else {
        toast.success("User deleted successfully")
        setDeleteUserModalOpen(false)
        setUserToDelete(null)
        setDeleteUserError(null)
        setIsCreateOpen(false)
        setEditingUser(null)
        setIsViewDialogOpen(false)
        setViewingUser(null)
        resetWizard()
        invalidateUsersCache()
        fetchUsers()
        fetchSubscriptions()
        refetchGlobalData()
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to delete user"
      toast.error(message)
      setDeleteUserError(message)
    } finally {
      setIsDeletingUser(false)
    }
  }

  const confirmDisableUser = async () => {
    const rawId = userToDisable?.id
    if (!userToDisable || rawId == null) return
    const userId = typeof rawId === "number" ? rawId : Number(rawId)
    if (Number.isNaN(userId) || userId <= 0) {
      setDisableUserError("Invalid user id")
      return
    }
    setIsDisablingUser(true)
    setDisableUserError(null)
    try {
      const statusLower = (userToDisable.status || "").toLowerCase()
      const isReEnableAction = ["deactivated", "disabled", "inactive"].includes(statusLower)
      const actionPath = isReEnableAction ? "enable" : "disable"
      const response = await apiClient.post(`/users/${userId}/${actionPath}`, undefined, undefined, true)
      if (response.error) {
        setDisableUserError(response.error)
      } else {
        toast.success(isReEnableAction ? "User enabled successfully" : "User disabled successfully")
        setDisableUserModalOpen(false)
        setUserToDisable(null)
        setDisableUserError(null)
        invalidateUsersCache()
        fetchUsers()
        fetchSubscriptions()
        refetchGlobalData()
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to disable user"
      toast.error(message)
      setDisableUserError(message)
    } finally {
      setIsDisablingUser(false)
    }
  }

  const getUserStatusLower = (user?: User | null) => (user?.status || "").toLowerCase()
  const isDeactivatedUser = (user?: User | null) => ["deactivated", "disabled", "inactive"].includes(getUserStatusLower(user))

  const canManageUserRow = useCallback(
    (user: User) =>
      canDeleteUsers &&
      user.id != null &&
      !Number.isNaN(Number(user.id)) &&
      Number(user.id) > 0,
    [canDeleteUsers],
  )

  const resendInvitation = useCallback(
    async (user: User) => {
      const rawId = user.id
      if (rawId == null) {
        toast.error("Invalid user")
        return
      }
      const userId = typeof rawId === "number" ? rawId : Number(rawId)
      if (Number.isNaN(userId) || userId <= 0) {
        toast.error("Invalid user")
        return
      }
      setResendingUserId(userId)
      try {
        const frontendBaseUrl = getFrontendBaseUrl()
        const response = await apiClient.post(
          `/users/${userId}/resend-invite`,
          { ...(frontendBaseUrl && { frontendBaseUrl }) },
          undefined,
          true,
        )
        if (response.error) {
          toast.error(response.error)
        } else {
          toast.success("Invitation resent successfully")
          invalidateUsersCache()
          fetchUsers()
        }
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed to resend invitation")
      } finally {
        setResendingUserId(null)
      }
    },
    [fetchUsers, invalidateUsersCache],
  )

  const renderUserRowActions = useCallback(
    (user: User) => {
      const menu = getUserRowMenuState(user)
      const canManage = canManageUserRow(user)
      const userId = Number(user.id)
      return (
        <UserRowActionsMenu
          onView={() => openViewUserModal(user)}
          onEdit={() => {
            setEditingUser(user)
            setUserType((user.type ?? '').toString().toLowerCase().includes('internal') ? 'internal' : 'client')
            setStepIndex(0)
            setIsCreateOpen(true)
          }}
          showResendInvite={canManage && menu.showResendInvite}
          onResendInvite={() => void resendInvitation(user)}
          resendInviteLoading={resendingUserId === userId}
          showDisable={canManage && menu.showDisable}
          onDisable={() => openDisableUserModal(user)}
          disableLabel={isDeactivatedUser(user) ? "Enable" : "Disable"}
        />
      )
    },
    [canManageUserRow, isDeactivatedUser, openDisableUserModal, openViewUserModal, resendInvitation, resendingUserId],
  )

  const buildClientScopeBindings = useCallback((): Array<{ scopeType: string; scopeId: number }> => {
    const subIdNum = Number(clientSubscriptionId)
    if (!Number.isFinite(subIdNum) || subIdNum <= 0) return []
    const scopeBindings: Array<{ scopeType: string; scopeId: number }> = [
      { scopeType: "subscription", scopeId: subIdNum },
    ]
    const orgIdsResolved = normalizeOrganizationIdsList(
      selectedOrgIds.length > 0
        ? selectedOrgIds
        : subscriptionOrgs.map((o: Record<string, unknown>) =>
            resolveOrganizationNumericId(o),
          ),
    )
    orgIdsResolved.forEach((orgId) => {
      scopeBindings.push({ scopeType: "organization", scopeId: orgId })
    })
    let domainIdsForBindings = [...selectedDomainIds]
    if (domainIdsForBindings.length === 0 && selectedOrgIds.length > 0) {
      const seen = new Set<number>()
      for (const orgId of selectedOrgIds) {
        for (const d of getDomainsForOrganization(subscriptionDomains, orgId)) {
          const id = resolveDomainNumericId(d as Record<string, unknown>)
          if (id != null && !seen.has(id)) {
            seen.add(id)
            domainIdsForBindings.push(id)
          }
        }
      }
    }
    if (domainIdsForBindings.length === 0) {
      domainIdsForBindings = subscriptionDomains
        .map((d: Record<string, unknown>) => resolveDomainNumericId(d))
        .filter((n): n is number => n != null)
    }
    domainIdsForBindings.forEach((domainId) => {
      const n = Number(domainId)
      if (Number.isFinite(n) && n > 0) scopeBindings.push({ scopeType: "domain", scopeId: n })
    })
    return scopeBindings
  }, [clientSubscriptionId, selectedOrgIds, selectedDomainIds, subscriptionOrgs, subscriptionDomains])

  const handleOrganizationScopeToggle = useCallback(
    (orgId: number, checked: boolean) => {
      setSelectedOrgIds((prev) =>
        checked ? (prev.includes(orgId) ? prev : [...prev, orgId]) : prev.filter((id) => id !== orgId),
      )
      setSelectedDomainIds((prevIds) => {
        const next = syncDomainSelectionForOrg(
          subscriptionDomains,
          orgId,
          checked,
          prevIds,
          selectedDomainHostnames,
        )
        setSelectedDomainHostnames(next.domainHostnames)
        return next.domainIds
      })
    },
    [subscriptionDomains, selectedDomainHostnames],
  )

  const buildRequestedModules = useCallback(() => {
    return subscriptionModuleOptions
      .filter((opt) => moduleBindings[opt.key])
      .map((opt) => {
        const slash = opt.key.indexOf('/')
        if (slash <= 0) return null
        return {
          product: opt.key.slice(0, slash),
          subModule: opt.key.slice(slash + 1),
        }
      })
      .filter((m): m is { product: string; subModule: string } => m != null)
  }, [moduleBindings, subscriptionModuleOptions])

  const validateDraftRows = useCallback((rows: WizardUserDraft[]) => {
    for (const row of rows) {
      if (!row.fullName.trim() || !row.email.trim()) {
        toast.error("Each user must have a full name and email")
        return false
      }
    }
    const emails = rows.map((r) => r.email.trim().toLowerCase())
    if (new Set(emails).size !== emails.length) {
      toast.error("Duplicate email addresses are not allowed")
      return false
    }
    return true
  }, [])

  const saveClientUserEdit = useCallback(async () => {
    if (!editingUser?.id || !clientSubscriptionId) {
      toast.error("Subscription is required")
      return
    }
    if (!clientFullName.trim() || !clientEmail.trim()) {
      toast.error("Full name and email are required")
      return
    }
    const editUserId = typeof editingUser.id === "number" ? editingUser.id : Number(editingUser.id)
    if (Number.isNaN(editUserId) || editUserId <= 0) {
      toast.error("Invalid user")
      return
    }
    const role = CLIENT_ROLE_MAP[clientRole] || "client_view_only"
    const { firstname, lastname } = parseFullName(clientFullName)
    setIsSavingEdit(true)
    try {
      const patchRes = await apiClient.patch(`/users/${editUserId}`, {
        firstname,
        lastname,
        email: clientEmail.trim(),
        ...buildPhoneUpdateFields(clientPhoneCountryCode, clientPhoneNumber),
        position: clientDesignation.trim() || null,
        socialProfiles: buildClientSocialProfilesPayload() ?? null,
      })
      if (patchRes.error) {
        toast.error(patchRes.error)
        return
      }
      const targetSubId = Number(clientSubscriptionId)
      const bindingsRes = await apiClient.get<Array<{ id: string; scopeType: string; scopeId: number }>>(
        `/users/${editUserId}/bindings`,
      )
      const bindings = Array.isArray(bindingsRes.data) ? bindingsRes.data : []
      const subBindings = bindings.filter((b) => b.scopeType === "subscription")
      if (!subBindings.some((b) => b.scopeId === targetSubId)) {
        const createRes = await apiClient.post(`/users/${editUserId}/bindings`, {
          roleClient: role,
          scopeType: "subscription",
          scopeId: targetSubId,
        })
        if (createRes.error) {
          toast.error(createRes.error || "Failed to add user to subscription")
          return
        }
      }
      const roleRes = await apiClient.put(`/subscriptions/${clientSubscriptionId}/users/${editUserId}/role`, { role })
      if (roleRes.error) {
        toast.error(roleRes.error)
        return
      }
      for (const b of subBindings) {
        if (b.scopeId === targetSubId) continue
        await apiClient.delete(`/users/bindings/${b.id}`)
      }
      for (const b of bindings.filter((b) => b.scopeType === "organization" || b.scopeType === "domain")) {
        await apiClient.delete(`/users/bindings/${b.id}`)
      }
      const scopeBindings = buildClientScopeBindings().filter((b) => b.scopeType !== "subscription")
      for (const binding of scopeBindings) {
        await apiClient.post(`/users/${editUserId}/bindings`, {
          roleClient: role,
          scopeType: binding.scopeType,
          scopeId: binding.scopeId,
        })
      }
      toast.success("User updated successfully")
      setIsCreateOpen(false)
      setEditingUser(null)
      resetWizard()
      invalidateUsersCache()
      fetchUsers()
      fetchSubscriptions()
      refetchGlobalData()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update user")
    } finally {
      setIsSavingEdit(false)
    }
  }, [
    editingUser,
    clientSubscriptionId,
    clientRole,
    clientFullName,
    clientEmail,
    clientPhoneCountryCode,
    clientPhoneNumber,
    clientDesignation,
    buildClientSocialProfilesPayload,
    buildClientScopeBindings,
    invalidateUsersCache,
    fetchUsers,
    fetchSubscriptions,
    refetchGlobalData,
  ])

  const saveInternalUserEdit = useCallback(async () => {
    if (!editingUser?.id) {
      toast.error("Invalid user")
      return
    }
    if (!internalEmail.trim()) {
      toast.error("Email is required")
      return
    }
    if (!internalName.trim()) {
      toast.error("Full name is required")
      return
    }
    const editUserId = typeof editingUser.id === "number" ? editingUser.id : Number(editingUser.id)
    if (Number.isNaN(editUserId) || editUserId <= 0) {
      toast.error("Invalid user")
      return
    }
    const roleInternal = INTERNAL_ROLE_MAP[internalRole] || "internal_security_analyst"
    const { firstname, lastname } = parseFullName(internalName)
    setIsSavingEdit(true)
    try {
      const patchRes = await apiClient.patch(`/users/${editUserId}`, {
        firstname,
        lastname,
        email: internalEmail.trim(),
        ...buildPhoneUpdateFields(internalPhoneCountryCode, internalPhoneNumber),
        position: internalPosition.trim() || null,
        ssoOnly: internalSsoOnly,
      })
      if (patchRes.error) {
        toast.error(patchRes.error)
        return
      }
      const roleRes = await apiClient.put(`/internal/users/${editUserId}/role`, { roleInternal })
      if (roleRes.error) {
        toast.error(roleRes.error)
        return
      }
      toast.success("User updated successfully")
      setIsCreateOpen(false)
      setEditingUser(null)
      resetWizard()
      invalidateUsersCache()
      fetchUsers()
      refetchGlobalData()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update user")
    } finally {
      setIsSavingEdit(false)
    }
  }, [
    editingUser,
    internalEmail,
    internalName,
    internalRole,
    internalPhoneCountryCode,
    internalPhoneNumber,
    internalPosition,
    internalSsoOnly,
    invalidateUsersCache,
    fetchUsers,
    refetchGlobalData,
  ])

  const inviteClientUsers = useCallback(async () => {
    if (!validateDraftRows(clientDrafts)) return
    if (!clientSubscriptionId) {
      toast.error("Please select a subscription")
      return
    }
    if (!seatAvailable) {
      toast.error("No available seats for this subscription")
      return
    }
    const scopeBindings = buildClientScopeBindings()
    if (scopeBindings.length === 0) {
      toast.error("Invalid subscription")
      return
    }
    const frontendBaseUrl = getFrontendBaseUrl()
    const requestedModules = buildRequestedModules()
    setIsBulkCreating(true)
    let successCount = 0
    try {
      for (const row of clientDrafts) {
        const { firstname, lastname } = parseFullName(row.fullName)
        const role = CLIENT_ROLE_MAP[row.role] || "client_view_only"
        const hasPhone = row.phoneCountryCode && row.phoneNumber
        const response = await apiClient.post(`/subscriptions/${clientSubscriptionId}/users/invite`, {
          email: row.email.trim(),
          phone: hasPhone ? `${row.phoneCountryCode} ${row.phoneNumber}`.trim() : undefined,
          phoneCountryCode: row.phoneCountryCode || undefined,
          phoneNumber: row.phoneNumber || undefined,
          firstname: firstname || undefined,
          lastname: lastname || undefined,
          position: row.position.trim() || undefined,
          role,
          scopeBindings,
          ...(requestedModules.length > 0 ? { requestedModules } : {}),
          ...(frontendBaseUrl && { frontendBaseUrl }),
        })
        if (response.error) {
          toast.error(`${row.email}: ${response.error}`)
        } else {
          successCount += 1
        }
      }
      if (successCount > 0) {
        toast.success(
          successCount === 1
            ? "Invitation sent successfully"
            : `${successCount} invitations sent successfully`,
        )
        setIsCreateOpen(false)
        resetWizard()
        invalidateUsersCache()
        fetchUsers()
        fetchSubscriptions()
        refetchGlobalData()
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to send invitations")
    } finally {
      setIsBulkCreating(false)
    }
  }, [
    clientDrafts,
    clientSubscriptionId,
    seatAvailable,
    buildClientScopeBindings,
    buildRequestedModules,
    validateDraftRows,
    invalidateUsersCache,
    fetchUsers,
    fetchSubscriptions,
    refetchGlobalData,
  ])

  const inviteInternalUsers = useCallback(async () => {
    if (!validateDraftRows(internalDrafts)) return
    const frontendBaseUrl = getFrontendBaseUrl()
    setIsBulkCreating(true)
    let successCount = 0
    try {
      for (const row of internalDrafts) {
        const { firstname, lastname } = parseFullName(row.fullName)
        const roleInternal = INTERNAL_ROLE_MAP[row.role] || "internal_security_analyst"
        const hasPhone = row.phoneCountryCode && row.phoneNumber
        const payload: {
          email: string
          roleInternal: string
          ssoOnly: boolean
          firstname?: string
          lastname?: string
          position?: string
          phone?: string
          phoneCountryCode?: string
          phoneNumber?: string
          frontendBaseUrl?: string
        } = {
          email: row.email.trim(),
          roleInternal,
          ssoOnly: internalSsoOnly,
          firstname: firstname || row.fullName.trim() || undefined,
          lastname: lastname || undefined,
          position: row.position.trim() || undefined,
          phone: hasPhone ? `${row.phoneCountryCode} ${row.phoneNumber}`.trim() : undefined,
          phoneCountryCode: row.phoneCountryCode || undefined,
          phoneNumber: row.phoneNumber || undefined,
          ...(frontendBaseUrl && { frontendBaseUrl }),
        }
        const response = await apiClient.post("/internal/users", payload)
        if (response.error) {
          toast.error(`${row.email}: ${response.error}`)
        } else {
          successCount += 1
        }
      }
      if (successCount > 0) {
        toast.success(
          successCount === 1
            ? "Internal user invited successfully"
            : `${successCount} internal users invited successfully`,
        )
        setIsCreateOpen(false)
        resetWizard()
        invalidateUsersCache()
        fetchUsers()
        fetchSubscriptions()
        refetchGlobalData()
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to create internal users")
    } finally {
      setIsBulkCreating(false)
    }
  }, [
    internalDrafts,
    internalSsoOnly,
    validateDraftRows,
    invalidateUsersCache,
    fetchUsers,
    fetchSubscriptions,
    refetchGlobalData,
  ])

  const isLastWizardStep = userType !== "" && stepIndex === steps.length - 1
  const primaryWizardLabel = isLastWizardStep
    ? isEditMode
      ? isSavingEdit
        ? "Saving…"
        : "Save Changes"
      : isBulkCreating
        ? "Creating…"
        : "Create"
    : "Next"

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      <div className="flex items-center gap-2">
        <Users className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
        <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold">Users</h1>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search name or email"
              className="h-9 w-full min-w-[140px] flex-1 text-sm sm:max-w-[240px]"
            />
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="h-9 w-[120px] text-sm">
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                {roleFilterOptions.map((role) => (
                  <SelectItem key={role} value={role}>
                    {role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-[120px] text-sm">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                {["All", "Invited", "Pending", "Active", "Suspended", "Deactivated"].map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            onClick={() => {
              setIsCreateOpen(true)
              setUserType(isClientByRole ? "client" : (activeTab === "internal" ? "internal" : "client"))
              setStepIndex(0)
              // Set initial subscription for client users (active or POC both allow invite)
              if (isClientByRole || activeTab === "client") {
                const statusLower = (s: { status?: string }) => (s.status || '').toLowerCase()
                const firstInviteableSub = subscriptions.find(sub =>
                  statusLower(sub) === 'active' || statusLower(sub) === 'poc'
                )
                const firstSub = firstInviteableSub || subscriptions[0]
                setClientSubscription(firstSub?.name || "")
                setClientSubscriptionId(firstSub?.id || "")
              }
            }}
          >
            Add users
          </Button>
        </CardContent>
      </Card>

      <Tabs value={isClientByRole ? "client" : activeTab} onValueChange={isClientByRole ? () => {} : setActiveTab}>
        {!isClientByRole && (
          <TabsList className="flex flex-wrap">
            <TabsTrigger value="client">Client Users</TabsTrigger>
            <TabsTrigger value="internal">Internal Users</TabsTrigger>
          </TabsList>
        )}

        <TabsContent value="internal" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 sm:gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <CardTitle className="text-base sm:text-lg">Internal Users</CardTitle>
                <p className="text-xs sm:text-sm text-muted-foreground">Internal users are global and MFA-enforced.</p>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 sm:space-y-4">
              <div className="rounded-lg border border-border bg-card/60 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>User Type</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Subscription / Scope</TableHead>
                      <TableHead>Status</TableHead>
                      {!isClientByRole && <TableHead>Last login</TableHead>}
                      <TableHead>MFA</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={!isClientByRole ? 8 : 7} className="text-center p-8">
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                        </TableCell>
                      </TableRow>
                    ) : filteredUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={!isClientByRole ? 8 : 7} className="text-center p-8 text-muted-foreground">
                          {allUsers.length === 0 ? 'No users found' : 'No users match your filters'}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredUsers.map((user) => {
                        const userName = user.name || user.email || 'Unknown'
                        const initials = userName.split(" ").map((part) => part[0]).join("").toUpperCase().slice(0, 2)
                        return (
                          <TableRow key={user.id || user.email} className="h-16 text-sm">
                            <TableCell className="font-semibold text-foreground">
                              <div className="flex items-center gap-3">
                                <Avatar className="h-9 w-9">
                                  <AvatarFallback>
                                    {initials}
                                  </AvatarFallback>
                                </Avatar>
                                <div>
                                  <p className="text-sm font-semibold text-foreground">{userName}</p>
                                  <p className="text-xs text-muted-foreground">{user.email || 'N/A'}</p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{user.type || 'N/A'}</Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant={(user.role || '').includes("Admin") ? "default" : "secondary"}>
                                {user.role || 'N/A'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              <div className="space-y-1">
                                <p>{getSubscriptionDisplayName(user)}</p>
                                {user.scopeSummary && user.scopeSummary.trim() && user.scopeSummary !== 'N/A' && (
                                  <p className="text-xs text-muted-foreground">{user.scopeSummary}</p>
                                )}
                                {user.scopes && user.scopes.length > 0 && (
                                  <Popover>
                                    <PopoverTrigger asChild>
                                      <button className="text-xs text-muted-foreground underline-offset-4 hover:underline">
                                        View access
                                      </button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-64">
                                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        Access Scope
                                      </p>
                                      <div className="mt-2 flex flex-wrap gap-2">
                                        {user.scopes.map((scope, idx) => (
                                          <Badge key={idx} variant="outline">
                                            {scope}
                                          </Badge>
                                        ))}
                                      </div>
                                    </PopoverContent>
                                  </Popover>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  isUserStatusActive(user.status || "")
                                    ? "default"
                                    : isUserStatusInvited(user.status || "")
                                      ? "outline"
                                      : "secondary"
                                }
                              >
                                {user.status || "N/A"}
                              </Badge>
                            </TableCell>
                            {!isClientByRole && (
                              <TableCell className="text-muted-foreground text-xs">
                                {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                              </TableCell>
                            )}
                            <TableCell>
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                                {user.mfa ? "Enforced" : "Optional"}
                              </div>
                            </TableCell>
                            <TableCell>{renderUserRowActions(user)}</TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="client" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 sm:gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <CardTitle className="text-base sm:text-lg">{isClientByRole ? "Users" : "Client Users"}</CardTitle>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  {isClientByRole ? "Users associated with your subscription(s)." : "Client users are scoped by subscription."}
                </p>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 sm:space-y-4">
              <div className="rounded-lg border border-border bg-card/60 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>User Type</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Subscription / Scope</TableHead>
                      <TableHead>Status</TableHead>
                      {!isClientByRole && <TableHead>Last login</TableHead>}
                      <TableHead>MFA</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={!isClientByRole ? 8 : 7} className="text-center p-8">
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                        </TableCell>
                      </TableRow>
                    ) : filteredUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={!isClientByRole ? 8 : 7} className="text-center p-8 text-muted-foreground">
                          {allUsers.length === 0 ? 'No users found' : 'No users match your filters'}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredUsers.map((user) => {
                        const userName = user.name || user.email || 'Unknown'
                        const initials = userName.split(" ").map((part) => part[0]).join("").toUpperCase().slice(0, 2)
                        return (
                          <TableRow key={user.id || user.email} className="h-16 text-sm">
                            <TableCell className="font-semibold text-foreground">
                              <div className="flex items-center gap-3">
                                <Avatar className="h-9 w-9">
                                  <AvatarFallback>
                                    {initials}
                                  </AvatarFallback>
                                </Avatar>
                                <div>
                                  <p className="text-sm font-semibold text-foreground">{userName}</p>
                                  <p className="text-xs text-muted-foreground">{user.email || 'N/A'}</p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{user.type || 'N/A'}</Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant={user.role === "Admin" ? "default" : "secondary"}>
                                {user.role || 'N/A'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              <div className="space-y-1">
                                <p>{getSubscriptionDisplayName(user)}</p>
                                {user.scopeSummary && user.scopeSummary.trim() && user.scopeSummary !== 'N/A' && (
                                  <p className="text-xs text-muted-foreground">{user.scopeSummary}</p>
                                )}
                                {user.scopes && user.scopes.length > 0 && (
                                  <Popover>
                                    <PopoverTrigger asChild>
                                      <button className="text-xs text-muted-foreground underline-offset-4 hover:underline">
                                        View access
                                      </button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-64">
                                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        Access Scope
                                      </p>
                                      <div className="mt-2 flex flex-wrap gap-2">
                                        {user.scopes.map((scope, idx) => (
                                          <Badge key={idx} variant="outline">
                                            {scope}
                                          </Badge>
                                        ))}
                                      </div>
                                    </PopoverContent>
                                  </Popover>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  isUserStatusActive(user.status || "")
                                    ? "default"
                                    : isUserStatusInvited(user.status || "")
                                      ? "outline"
                                      : "secondary"
                                }
                              >
                                {user.status || "N/A"}
                              </Badge>
                            </TableCell>
                            {!isClientByRole && (
                              <TableCell className="text-muted-foreground text-xs">
                                {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                              </TableCell>
                            )}
                            <TableCell>
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                                {user.mfa ? "Enforced" : "Optional"}
                              </div>
                            </TableCell>
                            <TableCell>{renderUserRowActions(user)}</TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog
        open={isCreateOpen}
        onOpenChange={(open) => {
          setIsCreateOpen(open)
          if (!open) {
            setEditingUser(null)
            resetWizard()
          }
        }}
      >
        <DialogContent className="flex max-h-[90vh] w-[90vw] max-w-[800px] flex-col gap-0 overflow-hidden p-4 sm:p-6 sm:max-w-[800px]">
          <DialogHeader className="shrink-0 space-y-1 pb-3">
            <DialogTitle>{isEditMode ? "Edit User" : "Add users"}</DialogTitle>
          </DialogHeader>

          <div
            ref={bindAddUsersDialogContainer}
            className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-x-hidden overflow-y-auto"
          >
            {isEditMode && isLoadingEditPrefill ? (
              <div className="flex flex-1 items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                <span className="ml-2 text-sm text-muted-foreground">Loading user details…</span>
              </div>
            ) : null}
            {!(isEditMode && isLoadingEditPrefill) ? (
              <>
            <div className="grid shrink-0 gap-2 md:grid-cols-4">
              {steps.map((step, index) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => userType !== "" && setStepIndex(index)}
                  className={cn(
                    "space-y-2 text-left transition-opacity",
                    userType !== "" ? "cursor-pointer hover:opacity-90" : "cursor-default",
                  )}
                  disabled={userType === ""}
                  aria-current={index === stepIndex ? "step" : undefined}
                >
                  <div className={cn("h-1 rounded-full", index <= stepIndex ? "bg-foreground" : "bg-muted")} />
                  <p className={cn("text-xs font-semibold", index === stepIndex ? "text-foreground" : "text-muted-foreground")}>
                    {index + 1}. {step}
                  </p>
                </button>
              ))}
            </div>

            {userType === "" ? (
              <div className="grid gap-4 md:grid-cols-2">
                <Card className="border border-border/80">
                  <CardContent className="space-y-3 p-4">
                    <p className="text-sm font-semibold">Internal User</p>
                    <p className="text-xs text-muted-foreground">Global access for CyberCube teams.</p>
                    <Button className="w-full" onClick={() => setUserType("internal")}>
                      Choose Internal
                    </Button>
                  </CardContent>
                </Card>
                <Card className="border border-border/80">
                  <CardContent className="space-y-3 p-4">
                    <p className="text-sm font-semibold">Client User</p>
                    <p className="text-xs text-muted-foreground">Scoped to a subscription and modules.</p>
                    <Button className="w-full" onClick={() => setUserType("client")}>
                      Choose Client
                    </Button>
                  </CardContent>
                </Card>
              </div>
            ) : null}

            {userType === "internal" && stepIndex === 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>User Information</CardTitle>
                  <p className="text-sm text-muted-foreground">Add one or more internal users. Phone and position are optional at invite time.</p>
                </CardHeader>
                <CardContent className="space-y-4">
                  {isEditMode ? (
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Full Name <span className="text-destructive">*</span>
                        </p>
                        <Input value={internalName} onChange={(event) => setInternalName(event.target.value)} placeholder="Full name" />
                      </div>
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Email <span className="text-destructive">*</span>
                        </p>
                        <Input value={internalEmail} onChange={(event) => setInternalEmail(event.target.value)} placeholder="Email" />
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Phone Number <span className="text-muted-foreground">(optional)</span>
                        </p>
                        <PhoneNumberField
                          countryCode={internalPhoneCountryCode}
                          phoneNumber={internalPhoneNumber}
                          onCountryCodeChange={setInternalPhoneCountryCode}
                          onPhoneNumberChange={setInternalPhoneNumber}
                          options={phoneCountryOptions}
                        />
                      </div>
                      <Input
                        value={internalPosition}
                        onChange={(event) => setInternalPosition(event.target.value)}
                        placeholder="Position / job title (optional)"
                        className="md:col-span-2"
                      />
                    </div>
                  ) : (
                    <UserDraftRowsEditor
                      rows={internalDrafts}
                      onChange={setInternalDrafts}
                      phoneCountryOptions={phoneCountryOptions}
                      phoneOptional
                    />
                  )}
                </CardContent>
              </Card>
            ) : null}

            {userType === "internal" && stepIndex === 1 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Role Assignment</CardTitle>
                  <p className="text-sm text-muted-foreground">Assign an internal role to each user before sending invitations.</p>
                </CardHeader>
                <CardContent className="space-y-4">
                  {isEditMode ? (
                    <Select value={internalRole} onValueChange={setInternalRole}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["Trainee", "Security Analyst", "Super Admin"].map((role) => (
                          <SelectItem key={role} value={role}>
                            {role}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    internalDrafts.map((row, index) => (
                      <div key={row.id} className="flex flex-col gap-2 rounded-lg border border-border/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground">{row.fullName || `User ${index + 1}`}</p>
                          <p className="truncate text-xs text-muted-foreground">{row.email || 'No email'}</p>
                        </div>
                        <Select
                          value={row.role}
                          onValueChange={(value) =>
                            setInternalDrafts((prev) =>
                              prev.map((d) => (d.id === row.id ? { ...d, role: value } : d)),
                            )
                          }
                        >
                          <SelectTrigger className="w-full sm:w-[220px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {["Trainee", "Security Analyst", "Super Admin"].map((role) => (
                              <SelectItem key={role} value={role}>
                                {role}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))
                  )}
                  <p className="text-xs text-muted-foreground">
                    Roles determine access across subscriptions and products.
                  </p>
                </CardContent>
              </Card>
            ) : null}

            {userType === "internal" && stepIndex === 2 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Security Settings</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between rounded-lg border border-border bg-muted/20 p-3">
                    <div>
                      <p className="text-sm font-semibold">SSO-only</p>
                      <p className="text-xs text-muted-foreground">Restrict to SSO authentication.</p>
                    </div>
                    <Switch checked={internalSsoOnly} onCheckedChange={setInternalSsoOnly} />
                  </div>
                  <div className="rounded-lg border border-border bg-muted/20 p-3 text-sm text-muted-foreground">
                    MFA enforced: <span className="text-foreground">Always required</span>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {userType === "internal" && stepIndex === 3 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Review & Invite</CardTitle>
                  <p className="text-sm text-muted-foreground">Review the summary below, then click Create to send invitations.</p>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {isEditMode ? (
                    <div className="space-y-2 text-muted-foreground">
                      <p>Name: <span className="text-foreground">{internalName || "—"}</span></p>
                      <p>Email: <span className="text-foreground">{internalEmail || "—"}</span></p>
                      <p>
                        Phone:{" "}
                        <span className="text-foreground">
                          {formatPhoneDisplay(internalPhoneCountryCode, internalPhoneNumber)}
                        </span>
                      </p>
                      <p>Position: <span className="text-foreground">{internalPosition.trim() || "—"}</span></p>
                      <p>Role: <span className="text-foreground">{internalRole}</span></p>
                      <p>SSO-only: <span className="text-foreground">{internalSsoOnly ? "Yes" : "No"}</span></p>
                      <p>Subscription: <span className="text-foreground">{internalSubscription || "None"}</span></p>
                      <p>Seats: <span className="text-foreground">—</span></p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>User Name</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead>Assigned Role</TableHead>
                            <TableHead>Subscription Name</TableHead>
                            <TableHead>Seats</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {internalDrafts.map((row) => (
                            <TableRow key={row.id}>
                              <TableCell className="font-medium">{row.fullName || "—"}</TableCell>
                              <TableCell>{row.email || "—"}</TableCell>
                              <TableCell>{row.role}</TableCell>
                              <TableCell>—</TableCell>
                              <TableCell>—</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : null}

            {userType === "client" && stepIndex === 0 ? (
              <Card className="shrink-0">
                <CardHeader className="pb-2">
                  <CardTitle>User Information</CardTitle>
                  <p className="text-sm text-muted-foreground">Add client users. Phone is optional when inviting; it is required when the user completes registration.</p>
                </CardHeader>
                <CardContent className="space-y-4 pb-4">
                  {isEditMode ? (
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Full Name <span className="text-destructive">*</span>
                        </p>
                        <Input
                          value={clientFullName}
                          onChange={(event) => setClientFullName(event.target.value)}
                          placeholder="Full name"
                        />
                      </div>
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Email <span className="text-destructive">*</span>
                        </p>
                        <Input
                          value={clientEmail}
                          onChange={(event) => setClientEmail(event.target.value)}
                          placeholder="Email"
                        />
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Phone Number <span className="text-muted-foreground">(optional)</span>
                        </p>
                        <PhoneNumberField
                          countryCode={clientPhoneCountryCode}
                          phoneNumber={clientPhoneNumber}
                          onCountryCodeChange={setClientPhoneCountryCode}
                          onPhoneNumberChange={setClientPhoneNumber}
                          options={phoneCountryOptions}
                        />
                      </div>
                      <Input
                        value={clientDesignation}
                        onChange={(event) => setClientDesignation(event.target.value)}
                        placeholder="Position / job title (optional)"
                        className="md:col-span-2"
                      />
                    </div>
                  ) : (
                    <UserDraftRowsEditor
                      rows={clientDrafts}
                      onChange={setClientDrafts}
                      phoneCountryOptions={phoneCountryOptions}
                      phoneOptional
                    />
                  )}
                  {isEditMode ? (
                    <div className="rounded-lg border border-border bg-muted/20 p-4">
                      <p className="text-sm font-semibold text-foreground">Social Profiles (optional)</p>
                      <div className="mt-4 space-y-2">
                        {clientSocials.map((social) => {
                          const isOther = social.id.startsWith("other")
                          return (
                            <div key={social.id} className="grid gap-2 md:grid-cols-[140px_1fr]">
                              <Input
                                value={social.label}
                                readOnly={!isOther}
                                onChange={(event) =>
                                  setClientSocials((prev) =>
                                    prev.map((item) =>
                                      item.id === social.id ? { ...item, label: event.target.value } : item,
                                    ),
                                  )
                                }
                              />
                              <Input
                                value={social.value}
                                onChange={(event) =>
                                  setClientSocials((prev) =>
                                    prev.map((item) =>
                                      item.id === social.id ? { ...item, value: event.target.value } : item,
                                    ),
                                  )
                                }
                                placeholder="https://"
                              />
                            </div>
                          )
                        })}
                        <Button
                          type="button"
                          variant="outline"
                          className="mt-2 bg-transparent"
                          onClick={() =>
                            setClientSocials((prev) => [
                              ...prev,
                              { id: `other-${prev.length + 1}`, label: "Other", value: "" },
                            ])
                          }
                        >
                          Add Profile
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ) : null}

            {userType === "client" && stepIndex === 1 ? (
              <div className="grid min-h-0 min-w-0 gap-4 lg:grid-cols-[1fr_320px]">
                <Card className="min-h-0 min-w-0 overflow-hidden">
                  <CardHeader className="shrink-0 pb-2">
                    <CardTitle>Access & Subscription</CardTitle>
                    <p className="text-sm text-muted-foreground">Select subscription, organizations, domains, and module access shared by all users in this batch.</p>
                  </CardHeader>
                  <CardContent className="max-h-[min(55vh,420px)] min-h-0 space-y-4 overflow-y-auto pb-4">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Subscription <span className="text-destructive">*</span>
                      </p>
                      <SearchableSubscriptionSelect
                        value={clientSubscription}
                        onValueChange={(value) => {
                          setClientSubscription(value)
                          const selected = subscriptions.find((sub) => sub.name === value)
                          setClientSubscriptionId(selected?.id ?? "")
                          setSelectedOrgIds([])
                          setSelectedDomainIds([])
                          setSelectedDomainHostnames([])
                        }}
                        subscriptions={subscriptions}
                        isLoading={isLoadingSubscriptions}
                        placeholder="Select subscription"
                        selectedSubscription={selectedSubscription}
                        inDialog
                        portalContainer={addUsersDialogContainer}
                      />
                      {clientSubscriptionId && clientSubscriptionSeatCounts ? (
                        <p className="text-xs text-muted-foreground">
                          Seats: {clientSubscriptionSeatCounts.used} / {clientSubscriptionSeatCounts.total}
                        </p>
                      ) : null}
                    </div>
                    <div className="min-w-0 rounded-lg border border-border bg-muted/20 p-3 text-sm text-muted-foreground break-words">
                      Scope hierarchy: Subscription → Organization → Domain → Module
                    </div>
                    <Card className="min-h-0 min-w-0 border border-border/80 lg:max-h-[min(55vh,420px)] lg:overflow-hidden lg:flex lg:flex-col">
                      <CardContent className="space-y-4 p-4 lg:max-h-[min(50vh,380px)] lg:min-h-0 lg:overflow-y-auto">
                        <Accordion type="multiple" defaultValue={["organizations", "domains", "modules"]} className="min-w-0">
                          <AccordionItem value="organizations" className="min-w-0">
                            <AccordionTrigger className="min-w-0 text-left [&>span]:break-words">Organizations</AccordionTrigger>
                            <AccordionContent className="space-y-3">
                              {isLoadingSubscriptionDetails ? (
                                <div className="flex items-center justify-center p-4">
                                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                  <span className="ml-2 text-sm text-muted-foreground">Loading organizations...</span>
                                </div>
                              ) : subscriptionOrgs.length === 0 ? (
                                <p className="text-sm text-muted-foreground p-3">No organizations available for this subscription</p>
                              ) : (
                                <div className="grid gap-2">
                                  <Input
                                    placeholder="Search organizations..."
                                    value={scopeOrgSearch}
                                    onChange={(e) => setScopeOrgSearch(e.target.value)}
                                    className="h-8"
                                  />
                                  <div className="max-h-44 overflow-y-auto space-y-2">
                                    {subscriptionOrgs
                                      .filter((org) => {
                                        const orgName = org.name || (org as any).brandName || (org as any).brand_name || ""
                                        return !scopeOrgSearch.trim() || orgName.toLowerCase().includes(scopeOrgSearch.trim().toLowerCase())
                                      })
                                      .map((org, orgIndex) => {
                                        const numericId = resolveOrganizationNumericId(org as Record<string, unknown>)
                                        const orgName = org.name || (org as any).brandName || (org as any).brand_name || 'Unnamed Organization'
                                        const isSelected = numericId != null && selectedOrgIds.includes(numericId)
                                        const orgKey =
                                          numericId != null
                                            ? `org-${numericId}-${orgIndex}`
                                            : `org-${orgName}-${orgIndex}`
                                        return (
                                          <label
                                            key={orgKey}
                                            className="flex items-start gap-3 rounded-md border border-border/60 bg-muted/10 px-3 py-2 text-sm leading-snug cursor-pointer hover:bg-muted/20"
                                          >
                                            <Checkbox
                                              checked={isSelected}
                                              disabled={numericId == null}
                                              onCheckedChange={(checked) => {
                                                if (numericId == null) return
                                                handleOrganizationScopeToggle(numericId, checked === true)
                                              }}
                                            />
                                            <span className="min-w-0 break-words">{orgName}</span>
                                          </label>
                                        )
                                      })}
                                  </div>
                                </div>
                              )}
                            </AccordionContent>
                          </AccordionItem>
                          <AccordionItem value="domains" className="min-w-0">
                            <AccordionTrigger className="min-w-0 text-left [&>span]:break-words">Domains</AccordionTrigger>
                            <AccordionContent>
                              {isLoadingSubscriptionDetails ? (
                                <div className="flex items-center justify-center p-4">
                                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                  <span className="ml-2 text-sm text-muted-foreground">Loading domains...</span>
                                </div>
                              ) : subscriptionDomains.length === 0 ? (
                                <p className="text-sm text-muted-foreground p-3">No domains available for this subscription</p>
                              ) : (
                                <div className="max-h-44 overflow-y-auto grid gap-2">
                                  {subscriptionDomains.map((domain, domainIndex) => {
                                    const domainName = domain.domain || domain.name || String(domain)
                                    const domainIdNum = resolveDomainNumericId(domain as Record<string, unknown>)
                                    const hostnameKey = domainName.trim().toLowerCase()
                                    const domainKey = `domain-${domainIdNum ?? hostnameKey}-${domainIndex}`
                                    const isSelected =
                                      domainIdNum != null
                                        ? selectedDomainIds.includes(domainIdNum)
                                        : selectedDomainHostnames.includes(hostnameKey)
                                    return (
                                      <label
                                        key={domainKey}
                                        className="flex items-start gap-3 rounded-md border border-border/60 bg-muted/10 px-3 py-2 text-sm leading-snug cursor-pointer hover:bg-muted/20"
                                      >
                                        <Checkbox
                                          checked={isSelected}
                                          onCheckedChange={(checked) => {
                                            if (domainIdNum != null) {
                                              if (checked) {
                                                setSelectedDomainIds((prev) =>
                                                  prev.includes(domainIdNum) ? prev : [...prev, domainIdNum],
                                                )
                                              } else {
                                                setSelectedDomainIds((prev) => prev.filter((id) => id !== domainIdNum))
                                              }
                                              return
                                            }
                                            if (!hostnameKey) return
                                            if (checked) {
                                              setSelectedDomainHostnames((prev) =>
                                                prev.includes(hostnameKey) ? prev : [...prev, hostnameKey],
                                              )
                                            } else {
                                              setSelectedDomainHostnames((prev) =>
                                                prev.filter((h) => h !== hostnameKey),
                                              )
                                            }
                                          }}
                                        />
                                        <span className="min-w-0 break-words">{domainName}</span>
                                      </label>
                                    )
                                  })}
                                </div>
                              )}
                            </AccordionContent>
                          </AccordionItem>
                          <AccordionItem value="modules" className="min-w-0">
                            <AccordionTrigger className="min-w-0 text-left [&>span]:break-words">Modules</AccordionTrigger>
                            <AccordionContent>
                              <p className="text-xs text-muted-foreground mb-2">
                                Module access options are limited to modules enabled in the selected subscription.
                              </p>
                              {subscriptionModuleOptions.length === 0 ? (
                                <p className="text-sm text-muted-foreground py-2">
                                  {clientSubscriptionId
                                    ? "No modules enabled for this subscription."
                                    : "Select a subscription to see module access options."}
                                </p>
                              ) : (
                                <div className="grid gap-3">
                                  {subscriptionModuleOptions.map(({ key, label }) => (
                                    <label
                                      key={key}
                                      className="flex items-start justify-between gap-4 rounded-lg border border-border/70 bg-muted/10 px-4 py-3 text-sm"
                                    >
                                      <span className="min-w-0 flex-1 text-sm leading-snug break-words">{label}</span>
                                      <Switch
                                        checked={moduleBindings[key] ?? false}
                                        onCheckedChange={(checked) =>
                                          setModuleBindings((prev) => ({ ...prev, [key]: checked }))
                                        }
                                      />
                                    </label>
                                  ))}
                                </div>
                              )}
                            </AccordionContent>
                          </AccordionItem>
                        </Accordion>
                      </CardContent>
                    </Card>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Access Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <div className="rounded-lg border border-border bg-muted/20 p-3">
                      <p className="text-xs text-muted-foreground">Subscription</p>
                      <p className="text-sm text-foreground">{clientSubscription || "—"}</p>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/20 p-3">
                      <p className="text-xs text-muted-foreground">Organizations</p>
                      <p className="text-sm text-foreground">
                        {subscriptionOrgs.length === 0
                          ? "—"
                          : selectedOrgIds.length === subscriptionOrgs.length
                            ? `All (${subscriptionOrgs.length})`
                            : `${selectedOrgIds.length} of ${subscriptionOrgs.length}`}
                      </p>
                    </div>
                    {!seatAvailable && clientSubscriptionId ? (
                      <p className="text-xs text-amber-200">No available seats for this subscription.</p>
                    ) : null}
                  </CardContent>
                </Card>
              </div>
            ) : null}

            {userType === "client" && stepIndex === 2 ? (
              <Card className="shrink-0">
                <CardHeader className="pb-2">
                  <CardTitle>Role Assignment</CardTitle>
                  <p className="text-sm text-muted-foreground">Assign a client role to each user.</p>
                </CardHeader>
                <CardContent className="space-y-4 pb-4">
                  {isEditMode ? (
                    <div className="grid gap-3 md:grid-cols-3">
                      {(["View-Only", "Custom", "Admin"] as const).map((role) => (
                        <button
                          key={role}
                          type="button"
                          className={cn(
                            "rounded-lg border border-border/80 p-4 text-left transition",
                            clientRole === role ? "border-foreground bg-muted/40" : "hover:border-foreground/60",
                          )}
                          onClick={() => setClientRole(role)}
                        >
                          <p className="text-sm font-semibold text-foreground">{role}</p>
                          <p className="mt-2 text-xs text-muted-foreground">{roleSummary[role]}</p>
                        </button>
                      ))}
                    </div>
                  ) : (
                    clientDrafts.map((row, index) => (
                      <div key={row.id} className="flex flex-col gap-2 rounded-lg border border-border/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground">{row.fullName || `User ${index + 1}`}</p>
                          <p className="truncate text-xs text-muted-foreground">{row.email || "No email"}</p>
                        </div>
                        <Select
                          value={row.role}
                          onValueChange={(value) =>
                            setClientDrafts((prev) =>
                              prev.map((d) => (d.id === row.id ? { ...d, role: value } : d)),
                            )
                          }
                        >
                          <SelectTrigger className="w-full sm:w-[200px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(["View-Only", "Custom", "Admin"] as const).map((role) => (
                              <SelectItem key={role} value={role}>
                                {role}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            ) : null}

            {userType === "client" && stepIndex === 3 ? (
              <Card className="min-h-0">
                <CardHeader className="pb-2">
                  <CardTitle>Review & Invite</CardTitle>
                  <p className="text-sm text-muted-foreground">Review the summary below, then click Create to send invitations.</p>
                </CardHeader>
                <CardContent className="space-y-3 pb-4 text-sm">
                  {isEditMode ? (
                    <div className="space-y-2 text-muted-foreground">
                      <p>Name: <span className="text-foreground">{clientFullName || "—"}</span></p>
                      <p>Email: <span className="text-foreground">{clientEmail || "—"}</span></p>
                      <p>
                        Phone:{" "}
                        <span className="text-foreground">
                          {formatPhoneDisplay(clientPhoneCountryCode, clientPhoneNumber)}
                        </span>
                      </p>
                      <p>Position: <span className="text-foreground">{clientDesignation.trim() || "—"}</span></p>
                      <p>Role: <span className="text-foreground">{clientRole}</span></p>
                      <p>Subscription: <span className="text-foreground">{clientSubscription}</span></p>
                      <p>
                        Seats:{" "}
                        <span className="text-foreground">
                          {clientSubscriptionSeatCounts
                            ? `${clientSubscriptionSeatCounts.used} / ${clientSubscriptionSeatCounts.total}`
                            : "—"}
                        </span>
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>User Name</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead>Assigned Role</TableHead>
                            <TableHead>Subscription Name</TableHead>
                            <TableHead>Seats</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {clientDrafts.map((row) => (
                            <TableRow key={row.id}>
                              <TableCell className="font-medium">{row.fullName || "—"}</TableCell>
                              <TableCell>{row.email || "—"}</TableCell>
                              <TableCell>{row.role}</TableCell>
                              <TableCell>{clientSubscription || "—"}</TableCell>
                              <TableCell>
                                {clientSubscriptionSeatCounts
                                  ? `${clientSubscriptionSeatCounts.used} / ${clientSubscriptionSeatCounts.total}`
                                  : "—"}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                  {!isEditMode && !seatAvailable && clientSubscriptionId ? (
                    <p className="text-xs text-amber-200">No available seats for this subscription.</p>
                  ) : null}
                </CardContent>
              </Card>
            ) : null}

              </>
            ) : null}
          </div>

          {userType && !(isEditMode && isLoadingEditPrefill) ? (
            <div className="flex shrink-0 items-center justify-between border-t border-border pt-4">
              <div className="flex items-center gap-2">
                <Button variant="outline" className="bg-transparent" onClick={goBack} disabled={stepIndex === 0}>
                  Back
                </Button>
                {isEditMode &&
                  canDeleteUsers &&
                  editingUser?.id != null &&
                  !Number.isNaN(Number(editingUser.id)) &&
                  Number(editingUser.id) > 0 && (
                    <Button
                      variant="ghost"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={() => openDeleteUserModal(editingUser)}
                      disabled={isSavingEdit || isDeletingUser}
                    >
                      Delete
                    </Button>
                  )}
              </div>
              <Button
                onClick={async () => {
                  if (isLastWizardStep) {
                    if (isEditMode && userType === "client") {
                      await saveClientUserEdit()
                      return
                    }
                    if (isEditMode && userType === "internal") {
                      await saveInternalUserEdit()
                      return
                    }
                    if (userType === "client") {
                      await inviteClientUsers()
                      return
                    }
                    if (userType === "internal") {
                      await inviteInternalUsers()
                      return
                    }
                  }

                  if (userType === "client" && stepIndex === 0) {
                    if (isEditMode) {
                      if (!clientFullName.trim() || !clientEmail.trim()) {
                        toast.error("Full name and email are required")
                        return
                      }
                    } else if (!validateDraftRows(clientDrafts)) {
                      return
                    }
                  }
                  if (userType === "client" && stepIndex === 1 && !clientSubscriptionId) {
                    toast.error("Please select a subscription")
                    return
                  }
                  if (userType === "internal" && stepIndex === 0) {
                    if (isEditMode) {
                      if (!internalEmail.trim()) {
                        toast.error("Email is required")
                        return
                      }
                    } else if (!validateDraftRows(internalDrafts)) {
                      return
                    }
                  }
                  if (stepIndex < steps.length - 1) {
                    goNext()
                  }
                }}
                disabled={
                  isSavingEdit ||
                  isBulkCreating ||
                  (isLastWizardStep &&
                    !isEditMode &&
                    userType === "client" &&
                    (!seatAvailable || !clientSubscriptionId))
                }
              >
                {primaryWizardLabel}
              </Button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* View User Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>User Details</DialogTitle>
            <DialogDescription>
              View user information and access details.
            </DialogDescription>
          </DialogHeader>
          {viewingUser && (
            <div className="space-y-4 py-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <p className="text-sm font-medium">{viewingUser.name || 'N/A'}</p>
                  {viewingUser.position ? (
                    <p className="text-xs text-muted-foreground">{viewingUser.position}</p>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <p className="text-sm font-medium">{viewingUser.email || 'N/A'}</p>
                </div>
                {(viewingUser.phoneCountryCode || viewingUser.phoneNumber || viewingUser.phone) ? (
                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <p className="text-sm font-medium">
                      {viewingUser.phoneCountryCode && viewingUser.phoneNumber
                        ? `${viewingUser.phoneCountryCode} ${viewingUser.phoneNumber}`
                        : viewingUser.phone || 'N/A'}
                    </p>
                  </div>
                ) : null}
                <div className="space-y-2">
                  <Label>Username</Label>
                  <p className="text-sm font-medium">{viewingUser.username || 'N/A'}</p>
                </div>
                <div className="space-y-2">
                  <Label>User Type</Label>
                  <Badge variant="outline">{viewingUser.type || viewingUser.userType || 'N/A'}</Badge>
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Badge variant={viewingUser.role === "Admin" ? "default" : "secondary"}>
                    {viewingUser.role || 'N/A'}
                  </Badge>
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Badge
                    variant={
                      isUserStatusActive(viewingUser.status || "")
                        ? "default"
                        : isUserStatusInvited(viewingUser.status || "")
                          ? "outline"
                          : "secondary"
                    }
                  >
                    {viewingUser.status || "N/A"}
                  </Badge>
                </div>
                <div className="space-y-2">
                  <Label>MFA</Label>
                  <p className="text-sm font-medium">{viewingUser.mfa ? 'Enforced' : 'Optional'}</p>
                </div>
                <div className="space-y-2">
                  <Label>Subscription</Label>
                  <p className="text-sm font-medium">{getSubscriptionDisplayName(viewingUser)}</p>
                </div>
              </div>
              {viewingUser.scopes && viewingUser.scopes.length > 0 && (
                <div className="space-y-2">
                  <Label>Access Scopes</Label>
                  <div className="flex flex-wrap gap-2">
                    {viewingUser.scopes.map((scope, idx) => (
                      <Badge key={idx} variant="outline">{scope}</Badge>
                    ))}
                  </div>
                </div>
              )}
              {(viewingUser.socialProfiles && viewingUser.socialProfiles.length > 0) ? (
                <div className="space-y-2 md:col-span-2">
                  <Label>Social Profiles</Label>
                  <div className="flex flex-wrap gap-3">
                    {viewingUser.socialProfiles.map((profile, idx) => (
                      <a
                        key={idx}
                        href={profile.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/30 px-3 py-2 text-sm text-primary hover:bg-muted/50 hover:underline"
                      >
                        <span>{socialProfileLabel(profile.type)}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70" />
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsViewDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeleteConfirmationModal
        isOpen={disableUserModalOpen}
        onClose={() => {
          setDisableUserModalOpen(false)
          setUserToDisable(null)
          setDisableUserError(null)
        }}
        onConfirm={confirmDisableUser}
        title={isDeactivatedUser(userToDisable) ? "Enable user" : "Disable user"}
        description={
          userToDisable
            ? isDeactivatedUser(userToDisable)
              ? `Are you sure you want to enable "${userToDisable.name || userToDisable.email || userToDisable.username || "this user"}"? The user will regain access to sign in to the platform.`
              : `Are you sure you want to disable "${userToDisable.name || userToDisable.email || userToDisable.username || "this user"}"? The account will remain in the system, but the user will no longer be able to sign in.`
            : ""
        }
        itemName={userToDisable?.name || userToDisable?.email || userToDisable?.username}
        isLoading={isDisablingUser}
        error={disableUserError}
        confirmLabel={isDeactivatedUser(userToDisable) ? "Enable" : "Disable"}
        loadingLabel={isDeactivatedUser(userToDisable) ? "Enabling..." : "Disabling..."}
      />

      <DeleteConfirmationModal
        isOpen={deleteUserModalOpen}
        onClose={() => {
          setDeleteUserModalOpen(false)
          setUserToDelete(null)
          setDeleteUserError(null)
        }}
        onConfirm={confirmDeleteUser}
        title="Delete user"
        description={
          userToDelete
            ? `Are you sure you want to permanently delete "${userToDelete.name || userToDelete.email || userToDelete.username || "this user"}"? This action cannot be undone and will remove all associated data.`
            : ""
        }
        itemName={userToDelete?.name || userToDelete?.email || userToDelete?.username}
        isLoading={isDeletingUser}
        error={deleteUserError}
      />
    </div>
  )
}
