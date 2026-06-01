"use client"

import { useMemo, useState, useEffect, useCallback, useRef } from "react"
import { AuditLogTimeline } from "@/components/audit-log-timeline"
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
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { ShieldCheck, Users, Loader2, ExternalLink, Plus, Trash2 } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { extractArrayData, extractDomainsFromRawData } from "@/lib/api-utils"
import { getOrganizationDomainEntries } from "@/lib/global-settings-organization-domains"
import { subscriptionProductCatalog } from "@/lib/subscription-product-catalog"
import { getPhoneCountryOptions } from "@/lib/phone-utils"
import { getUserDisplayName, joinUserNameParts } from "@/lib/user-display"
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
import { UserOverviewMetrics } from "@/components/user/user-overview-metrics"
import { UserFiltersBar } from "@/components/user/user-filters-bar"
import { UserAudienceTabsList } from "@/components/user/user-audience-tabs"
import { UserIdentityCell } from "@/components/user/user-identity-cell"
import { UserTableActions } from "@/components/user/user-table-actions"
import { UserRoleBadge, UserStatusBadge, UserTypeBadge } from "@/components/user/user-table-badges"
import { PhoneNumberField } from "@/components/phone-country-code-input"

export type SocialProfile = { type: string; url: string }

function socialProfileLabel(type: string): string {
  const t = (type || '').toLowerCase()
  if (t === 'linkedin') return 'LinkedIn'
  if (t === 'twitter') return 'X / Twitter'
  return type ? type.charAt(0).toUpperCase() + type.slice(1) : type
}

/** Stable numeric org id for API payloads; NaN/invalid must never enter state (JSON serializes NaN as null). */
function resolveOrganizationNumericId(org: Record<string, unknown> | null | undefined): number | null {
  if (!org || typeof org !== 'object') return null
  const raw = org.org_id ?? org.organization_id ?? org.id
  if (raw === null || raw === undefined || raw === '') return null
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.trunc(n)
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

const internalSteps = ["Basic Info", "Role", "Review & Invite"]
const clientSteps = ["Identity", "Role", "Scope & Module Access", "Review & Invite"]

const INTERNAL_ROLE_OPTIONS = ["Trainee", "Security Analyst", "Super Admin"] as const
const DEFAULT_INTERNAL_ROLE = "Security Analyst"

type InternalUserDraftRow = {
  id: string
  fullName: string
  email: string
  phoneCountryCode: string
  phoneNumber: string
  role: string
}

function createInternalUserDraftRow(): InternalUserDraftRow {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    fullName: "",
    email: "",
    phoneCountryCode: "+1",
    phoneNumber: "",
    role: DEFAULT_INTERNAL_ROLE,
  }
}

function splitInternalFullName(fullName: string) {
  const nameParts = fullName.trim().split(/\s+/).filter(Boolean)
  const firstname = nameParts[0] ?? ""
  const lastname = nameParts.slice(1).join(" ")
  return { firstname, lastname }
}

function validateInternalUserRows(rows: InternalUserDraftRow[]): string | null {
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]
    if (!row.fullName.trim()) {
      return rows.length > 1 ? `Full name is required for user ${index + 1}` : "Full name is required"
    }
    if (!row.email.trim()) {
      return rows.length > 1 ? `Email is required for user ${index + 1}` : "Email is required"
    }
  }
  const emails = rows.map((row) => row.email.trim().toLowerCase())
  const duplicateEmail = emails.find((email, index) => emails.indexOf(email) !== index)
  if (duplicateEmail) {
    return `Duplicate email: ${duplicateEmail}`
  }
  return null
}

function formatInternalDraftPhone(row: InternalUserDraftRow): string {
  return row.phoneNumber.trim() ? `${row.phoneCountryCode} ${row.phoneNumber}`.trim() : "—"
}

const INTERNAL_ROLE_MAP: Record<string, string> = {
  Trainee: "internal_trainee",
  "Security Analyst": "internal_security_analyst",
  "Super Admin": "internal_super_admin",
}

type InternalUserCreatePayload = {
  email: string
  roleInternal: string
  ssoOnly: boolean
  firstname: string
  lastname: string
  phone?: string
  phoneCountryCode?: string
  phoneNumber?: string
  subscriptionId?: number
  organizationIds?: number[]
}

function buildInternalUserCreatePayload(
  row: InternalUserDraftRow,
  internalSubscriptionId: string | number,
  selectedOrgIds: number[],
  subscriptionOrgs: Array<{ org_id?: unknown; organization_id?: unknown; id?: unknown }>,
): InternalUserCreatePayload {
  const { firstname, lastname } = splitInternalFullName(row.fullName)
  const payload: InternalUserCreatePayload = {
    email: row.email.trim(),
    roleInternal: INTERNAL_ROLE_MAP[row.role] || "internal_security_analyst",
    ssoOnly: false,
    firstname,
    lastname,
  }
  if (row.phoneNumber.trim()) {
    payload.phone = `${row.phoneCountryCode} ${row.phoneNumber}`.trim()
    payload.phoneCountryCode = row.phoneCountryCode
    payload.phoneNumber = row.phoneNumber.trim()
  }
  if (internalSubscriptionId) {
    payload.subscriptionId = Number(internalSubscriptionId)
    const orgIds = normalizeOrganizationIdsList(
      selectedOrgIds.length > 0
        ? selectedOrgIds
        : subscriptionOrgs.map((o) => o.org_id ?? o.organization_id ?? o.id),
    )
    if (orgIds.length > 0) payload.organizationIds = orgIds
  }
  return payload
}

export default function GlobalUsersPage() {
  const [activeTab, setActiveTab] = useState("internal")
  const [searchQuery, setSearchQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState("All")
  const [statusFilter, setStatusFilter] = useState("All")
  const [typeFilter, setTypeFilter] = useState("All")
  const [mfaFilter, setMfaFilter] = useState("All")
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
          name: getUserDisplayName(user),
          type: user.userType ?? user.type ?? listType(user),
          userType: user.userType ?? user.type ?? listType(user),
          status: user.status ?? (user.isTotpEnabled ? 'Active' : 'Inactive'),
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

  const [internalUserRows, setInternalUserRows] = useState<InternalUserDraftRow[]>(() => [
    createInternalUserDraftRow(),
  ])
  const [isCreatingInternalUsers, setIsCreatingInternalUsers] = useState(false)
  const [internalSubscription, setInternalSubscription] = useState("")
  const [internalSubscriptionId, setInternalSubscriptionId] = useState<string | number>("")

  const [clientEmail, setClientEmail] = useState("")
  const [clientPhone, setClientPhone] = useState("")
  const [clientPhoneCountryCode, setClientPhoneCountryCode] = useState("+1")
  const [clientPhoneNumber, setClientPhoneNumber] = useState("")
  const phoneCountryOptions = useMemo(() => getPhoneCountryOptions(), [])
  const [clientFullName, setClientFullName] = useState("")
  const [clientRole, setClientRole] = useState("View-Only")
  const [clientDesignation, setClientDesignation] = useState("")
  const [clientSocials, setClientSocials] = useState([
    { id: "linkedin", label: "LinkedIn", value: "" },
    { id: "twitter", label: "X / Twitter", value: "" },
  ])
  const [customActions, setCustomActions] = useState({
    easm_rescan: true,
    easm_add_asset: true,
    easm_remove_asset: true,
    easm_comment: true,
    drp_takedown: true,
    drp_custom_analysis: false,
    drp_comment: true,
  })
  const [scopeOrgSearch, setScopeOrgSearch] = useState("")
  const [selectedOrgIds, setSelectedOrgIds] = useState<number[]>([])
  const [selectedDomainIds, setSelectedDomainIds] = useState<number[]>([])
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
      const matchesStatus = statusFilter === "All" || (user.status || '').toLowerCase() === statusFilter.toLowerCase()
      const ut = String(user.userType ?? user.type ?? '').toLowerCase()
      const matchesType =
        typeFilter === "All" ||
        (typeFilter.toLowerCase() === "internal" && (ut === "internal" || ut.includes("internal"))) ||
        (typeFilter.toLowerCase() === "client" && (ut === "client" || (ut !== "" && !ut.includes("internal"))))
      const mfaEnforced = Boolean(user.mfa ?? user.isTotpEnabled)
      const matchesMfa =
        mfaFilter === "All" ||
        (mfaFilter === "Enforced" && mfaEnforced) ||
        (mfaFilter === "Optional" && !mfaEnforced)
      return matchesQuery && matchesRole && matchesStatus && matchesType && matchesMfa
    })
  }, [users, roleFilter, searchQuery, statusFilter, typeFilter, mfaFilter])

  const steps = userType === "client" ? clientSteps : internalSteps

  const updateInternalUserRow = useCallback(
    (id: string, patch: Partial<Omit<InternalUserDraftRow, "id">>) => {
      setInternalUserRows((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)))
    },
    [],
  )

  const addInternalUserRow = useCallback(() => {
    setInternalUserRows((rows) => [...rows, createInternalUserDraftRow()])
  }, [])

  const removeInternalUserRow = useCallback((id: string) => {
    setInternalUserRows((rows) => {
      if (rows.length <= 1) return rows
      return rows.filter((row) => row.id !== id)
    })
  }, [])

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
    setInternalUserRows([createInternalUserDraftRow()])
    // Reset scope selections and module access
    setSelectedOrgIds([])
    setSelectedDomainIds([])
    setSubscriptionDetails(null)
    setSubscriptionOrgs([])
    setSubscriptionDomains([])
    setModuleBindings({})
  }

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
            org_id: org.org_id ?? org.organization_id ?? org.id,
            name: org.brandName ?? org.brand_name ?? org.name ?? 'Unnamed Organization',
            country: org.country,
            domains: getOrganizationDomainEntries(org),
            rawData: org.rawData,
          }))
          if (orgs.length === 0 && sub.organization) {
            orgs = [
              {
                id: sub.organization.id,
                org_id: (sub.organization as any).org_id ?? (sub.organization as any).organization_id ?? sub.organization.id,
                name: sub.organization.brandName ?? (sub.organization as any).brand_name ?? sub.organization.name ?? 'Unnamed Organization',
                country: sub.organization.country,
                domains: getOrganizationDomainEntries(sub.organization),
                rawData: sub.organization.rawData,
              },
            ]
          }
          setSubscriptionOrgs(orgs)
          setSelectedOrgIds(normalizeOrganizationIdsList(orgs.map((o: any) => o.org_id ?? o.organization_id ?? o.id)))

          const flatDomains: Array<{ id: number; domain: string; name: string; org_id?: string | number }> = []
          for (const org of orgs) {
            const oid = org.org_id ?? org.organization_id ?? org.id
            for (const e of getOrganizationDomainEntries(org)) {
              flatDomains.push({
                id: e.id != null && e.id > 0 ? e.id : 0,
                domain: e.domain,
                name: e.domain,
                org_id: oid,
              })
            }
          }
          let domainsHydratedFromSubscriptionOrgs = false
          if (flatDomains.length > 0) {
            setSubscriptionDomains(flatDomains)
            setSelectedDomainIds(flatDomains.map((d) => Number(d.id)).filter((n) => n > 0))
            domainsHydratedFromSubscriptionOrgs = true
          } else {
            setSubscriptionDomains([])
            setSelectedDomainIds([])
          }

          if (!domainsHydratedFromSubscriptionOrgs && sub.organization?.rawData) {
            const domainsFromRawData = extractDomainsFromRawData(sub.organization.rawData)
            if (domainsFromRawData.length > 0) {
              const domains = domainsFromRawData.map((domain: string, idx: number) => ({
                id: idx,
                domain,
                name: domain,
              }))
              setSubscriptionDomains(domains)
              setSelectedDomainIds(domains.map((d, idx) => d.id ?? idx))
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
          const fullName =
            joinUserNameParts(user.firstname as string, user.lastname as string) ||
            (user.name as string) ||
            (editingUser.name as string) ||
            ""
          const phoneCountryCode =
            user.phoneCountryCode != null && user.phoneCountryCode !== ""
              ? String(user.phoneCountryCode)
              : "+1"
          const phoneNumber =
            user.phoneNumber != null && user.phoneNumber !== ""
              ? String(user.phoneNumber)
              : user.phone
                ? String(user.phone)
                : ""
          const rInternal = (user.roleInternal ?? user.role) as string
          const displayRole =
            roleInternalToDisplay[rInternal] ??
            (rInternal ? roleInternalToDisplay[rInternal.toLowerCase?.()] : DEFAULT_INTERNAL_ROLE) ??
            DEFAULT_INTERNAL_ROLE
          setInternalUserRows([
            {
              id: createInternalUserDraftRow().id,
              fullName,
              email: (user.email as string) ?? "",
              phoneCountryCode,
              phoneNumber,
              role: displayRole,
            },
          ])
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
          setClientPhone((user.phone as string) ?? '')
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
          const linkedinEntry = (editingUser as any).linkedin ?? user.linkedin
          if (linkedinEntry && Array.isArray(clientSocials) && clientSocials.length > 0) {
            setClientSocials((prev) =>
              prev.map((item) => (item.id === 'linkedin' ? { ...item, value: String(linkedinEntry ?? '') } : item)),
            )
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

  const openEditUser = useCallback((user: User) => {
    setEditingUser(user)
    setUserType((user.type ?? "").toString().toLowerCase().includes("internal") ? "internal" : "client")
    setStepIndex(0)
    setIsCreateOpen(true)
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

  const openCreateUser = () => {
    setIsCreateOpen(true)
    setUserType(isClientByRole ? "client" : activeTab === "internal" ? "internal" : "client")
    setStepIndex(0)
    if (isClientByRole || activeTab === "client") {
      const statusLower = (s: { status?: string }) => (s.status || "").toLowerCase()
      const firstInviteableSub = subscriptions.find(
        (sub) => statusLower(sub) === "active" || statusLower(sub) === "poc",
      )
      const firstSub = firstInviteableSub || subscriptions[0]
      setClientSubscription(firstSub?.name || "")
      setClientSubscriptionId(firstSub?.id || "")
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start gap-2.5 sm:gap-3">
            <Users
              className="mt-0.5 h-5 w-5 shrink-0 text-primary sm:mt-1 sm:h-6 sm:w-6"
              strokeWidth={1.75}
              aria-hidden
            />
            <h1 className="min-w-0 text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">
              Users
            </h1>
          </div>
          <p className="text-sm text-muted-foreground sm:text-base">
            {isClientByRole
              ? "Manage users in your subscription, roles, and access."
              : "Manage internal and client users, roles, and access."}
          </p>
        </div>
        <Button
          size="default"
          className="h-9 shrink-0 px-4 sm:h-10 sm:px-5"
          onClick={openCreateUser}
        >
          <Plus className="mr-2 h-4 w-4" />
          Create User
        </Button>
      </div>

      {!isClientByRole && (
        <UserOverviewMetrics
          users={allUsers}
          isLoading={isLoading && allUsers.length === 0}
        />
      )}

      <Card className="gap-0 py-2">
        <CardContent className="px-3 py-2 sm:px-4 sm:py-2.5">
          <UserFiltersBar
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            typeFilter={typeFilter}
            onTypeFilterChange={setTypeFilter}
            roleFilter={roleFilter}
            onRoleFilterChange={setRoleFilter}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            mfaFilter={mfaFilter}
            onMfaFilterChange={setMfaFilter}
            showUserTypeFilter={!isClientByRole}
          />
        </CardContent>
      </Card>

      <Tabs value={isClientByRole ? "client" : activeTab} onValueChange={isClientByRole ? () => {} : setActiveTab}>
        {!isClientByRole && <UserAudienceTabsList />}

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
                      filteredUsers.map((user) => (
                          <TableRow key={user.id || user.email} className="h-16 text-sm">
                            <TableCell>
                              <UserIdentityCell user={user} />
                            </TableCell>
                            <TableCell>
                              <UserTypeBadge type={user.type ?? user.userType} />
                            </TableCell>
                            <TableCell>
                              <UserRoleBadge role={user.role} />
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
                              <UserStatusBadge status={user.status} />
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
                            <TableCell>
                              <UserTableActions
                                user={user}
                                canManageUsers={canDeleteUsers}
                                isDeactivated={isDeactivatedUser(user)}
                                onView={() => openViewUserModal(user)}
                                onEdit={() => openEditUser(user)}
                                onToggleDisable={() => openDisableUserModal(user)}
                              />
                            </TableCell>
                          </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <AuditLogTimeline
                title="Recent Admin Actions"
                entries={[
                  {
                    id: "audit-internal-1",
                    actor: "Security Lead",
                    action: "user.role.updated",
                    time: "2025-10-01 09:10",
                    requiresReason: true,
                  },
                  {
                    id: "audit-internal-2",
                    actor: "Security Lead",
                    action: "user.suspended",
                    time: "2025-10-02 14:22",
                    requiresReason: true,
                  },
                ]}
              />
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
                      filteredUsers.map((user) => (
                          <TableRow key={user.id || user.email} className="h-16 text-sm">
                            <TableCell>
                              <UserIdentityCell user={user} />
                            </TableCell>
                            <TableCell>
                              <UserTypeBadge type={user.type ?? user.userType} />
                            </TableCell>
                            <TableCell>
                              <UserRoleBadge role={user.role} />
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
                              <UserStatusBadge status={user.status} />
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
                            <TableCell>
                              <UserTableActions
                                user={user}
                                canManageUsers={canDeleteUsers}
                                isDeactivated={isDeactivatedUser(user)}
                                onView={() => openViewUserModal(user)}
                                onEdit={() => openEditUser(user)}
                                onToggleDisable={() => openDisableUserModal(user)}
                              />
                            </TableCell>
                          </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <AuditLogTimeline
                title="Recent Client Actions"
                entries={[
                  {
                    id: "audit-client-1",
                    actor: "Account Admin",
                    action: "client.user.role.updated",
                    time: "2025-10-01 11:05",
                    requiresReason: true,
                  },
                  {
                    id: "audit-client-2",
                    actor: "Account Admin",
                    action: "client.user.suspended",
                    time: "2025-10-02 16:40",
                    requiresReason: true,
                  },
                ]}
              />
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
            <DialogTitle>{isEditMode ? "Edit User" : "Create User"}</DialogTitle>
          </DialogHeader>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-x-hidden overflow-y-auto">
            {isEditMode && isLoadingEditPrefill ? (
              <div className="flex flex-1 items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                <span className="ml-2 text-sm text-muted-foreground">Loading user details…</span>
              </div>
            ) : null}
            {!(isEditMode && isLoadingEditPrefill) ? (
              <>
            <div
              className="grid shrink-0 gap-2"
              style={{ gridTemplateColumns: `repeat(${Math.max(steps.length, 1)}, minmax(0, 1fr))` }}
            >
              {steps.map((step, index) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => userType !== "" && setStepIndex(index)}
                  className={cn(
                    "min-w-0 space-y-2 text-left transition-opacity",
                    userType !== "" ? "cursor-pointer hover:opacity-90" : "cursor-default",
                  )}
                  disabled={userType === ""}
                  aria-current={index === stepIndex ? "step" : undefined}
                >
                  <div
                    className={cn(
                      "h-1 w-full rounded-full transition-colors",
                      index <= stepIndex ? "bg-foreground" : "bg-muted",
                    )}
                  />
                  <p
                    className={cn(
                      "truncate text-xs font-semibold",
                      index === stepIndex ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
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
                  <CardTitle>Basic Info</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {internalUserRows.map((row, rowIndex) => (
                    <div
                      key={row.id}
                      className={cn(
                        "space-y-4",
                        !isEditMode && internalUserRows.length > 1 && "rounded-lg border border-border p-4",
                      )}
                    >
                      {!isEditMode && internalUserRows.length > 1 ? (
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            User {rowIndex + 1}
                          </p>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => removeInternalUserRow(row.id)}
                            aria-label={`Remove user ${rowIndex + 1}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : null}
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="space-y-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Full Name <span className="text-destructive">*</span>
                          </p>
                          <Input
                            value={row.fullName}
                            onChange={(event) =>
                              updateInternalUserRow(row.id, { fullName: event.target.value })
                            }
                            placeholder="Full name"
                          />
                        </div>
                        <div className="space-y-2">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Email <span className="text-destructive">*</span>
                          </p>
                          <Input
                            value={row.email}
                            onChange={(event) =>
                              updateInternalUserRow(row.id, { email: event.target.value })
                            }
                            placeholder="Email"
                            type="email"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Phone Number
                        </p>
                        <PhoneNumberField
                          countryCode={row.phoneCountryCode}
                          phoneNumber={row.phoneNumber}
                          onCountryCodeChange={(value) =>
                            updateInternalUserRow(row.id, { phoneCountryCode: value })
                          }
                          onPhoneNumberChange={(value) =>
                            updateInternalUserRow(row.id, { phoneNumber: value })
                          }
                          options={phoneCountryOptions}
                        />
                      </div>
                    </div>
                  ))}
                  {!isEditMode ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={addInternalUserRow}
                        className="flex w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border bg-muted/15 px-4 py-3 text-sm transition-colors hover:border-foreground/25 hover:bg-muted/30"
                      >
                        <span className="flex items-center gap-2 font-medium text-foreground">
                          <Plus className="h-4 w-4 shrink-0" />
                          Add another user
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Invite multiple internal users at once — assign each role in the next step.
                        </span>
                      </button>
                      {internalUserRows.length > 1 ? (
                        <p className="text-center text-xs text-muted-foreground">
                          {internalUserRows.length} users added
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Assign to subscription (optional)
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Optionally assign this internal user to a subscription for scoped access.
                    </p>
                    <SearchableSubscriptionSelect
                      value={internalSubscription}
                      onValueChange={(value) => {
                        setInternalSubscription(value)
                        const selected = subscriptions.find((sub) => sub.name === value)
                        setInternalSubscriptionId(selected?.id ?? "")
                        setSelectedOrgIds([])
                      }}
                      subscriptions={subscriptions}
                      isLoading={isLoadingSubscriptions}
                      placeholder="Select subscription (optional)"
                      selectedSubscription={subscriptions.find((sub) => sub.name === internalSubscription) ?? null}
                    />
                    {internalSubscriptionId ? (
                      <div className="space-y-2 rounded-lg border border-border bg-muted/10 p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Organizations under this subscription
                        </p>
                        {isLoadingSubscriptionDetails ? (
                          <div className="flex items-center justify-center py-4">
                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                            <span className="ml-2 text-sm text-muted-foreground">Loading organizations...</span>
                          </div>
                        ) : subscriptionOrgs.length === 0 ? (
                          <p className="text-sm text-muted-foreground py-2">No organizations available for this subscription.</p>
                        ) : (
                          <div className="grid gap-1.5 max-h-40 overflow-y-auto rounded-md border border-border/50 bg-background/50 p-1.5">
                            {subscriptionOrgs.map((org) => {
                              const numericId = resolveOrganizationNumericId(org as Record<string, unknown>)
                              const orgName = org.name ?? (org as any).brandName ?? (org as any).brand_name ?? 'Unnamed Organization'
                              const isSelected = numericId != null && selectedOrgIds.includes(numericId)
                              return (
                                <label
                                  key={numericId != null ? String(numericId) : orgName}
                                  className="flex items-center gap-2 rounded-md border border-border/70 p-2 text-sm cursor-pointer hover:bg-muted/20"
                                >
                                  <Checkbox
                                    checked={isSelected}
                                    disabled={numericId == null}
                                    onCheckedChange={() => {
                                      if (numericId == null) return
                                      setSelectedOrgIds((prev) =>
                                        prev.includes(numericId)
                                          ? prev.filter((id) => id !== numericId)
                                          : [...prev, numericId]
                                      )
                                    }}
                                  />
                                  <span className="text-foreground truncate">{orgName}</span>
                                </label>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {userType === "internal" && stepIndex === 1 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Role</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs text-muted-foreground">
                    Assign a role to each user. Role determines access across all subscriptions and products.
                  </p>
                  {internalUserRows.map((row, rowIndex) => (
                    <div key={row.id} className="space-y-3 rounded-lg border border-border p-4">
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium text-foreground">
                          {row.fullName.trim() || `User ${rowIndex + 1}`}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {row.email.trim() || "No email"}
                        </p>
                      </div>
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Role
                        </p>
                        <Select
                          value={row.role}
                          onValueChange={(value) => updateInternalUserRow(row.id, { role: value })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {INTERNAL_ROLE_OPTIONS.map((role) => (
                              <SelectItem key={role} value={role}>
                                {role}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ) : null}

            {userType === "internal" && stepIndex === 2 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Review & Invite</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-foreground">
                  <p>
                    {internalUserRows.length === 1
                      ? "1 user will be invited"
                      : `${internalUserRows.length} users will be invited`}
                  </p>
                  <div className="space-y-3">
                    {internalUserRows.map((row, rowIndex) => (
                      <div
                        key={row.id}
                        className={cn(
                          "space-y-1",
                          internalUserRows.length > 1 && "rounded-md border border-border p-3",
                        )}
                      >
                        {internalUserRows.length > 1 ? (
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            User {rowIndex + 1}
                          </p>
                        ) : null}
                        <p>
                          Name:{" "}
                          <span className="text-foreground">{row.fullName || "Full name"}</span>
                        </p>
                        <p>
                          Email:{" "}
                          <span className="text-foreground">{row.email || "user@company.com"}</span>
                        </p>
                        <p>
                          Phone:{" "}
                          <span className="text-foreground">{formatInternalDraftPhone(row)}</span>
                        </p>
                        <p>
                          Role: <span className="text-foreground">{row.role}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                  <p>
                    Subscription:{" "}
                    <span className="text-foreground">{internalSubscription || "None"}</span>
                  </p>
                </CardContent>
              </Card>
            ) : null}

            {userType === "client" && stepIndex === 0 ? (
              <Card className="shrink-0">
                <CardHeader className="pb-2">
                  <CardTitle>Identity</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pb-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Assign to subscription <span className="text-destructive">*</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Select the subscription this user will have access to. Required for client users.
                    </p>
                    <SearchableSubscriptionSelect
                      value={clientSubscription}
                      onValueChange={(value) => {
                        setClientSubscription(value)
                        const selected = subscriptions.find(sub => sub.name === value)
                        setClientSubscriptionId(selected?.id ?? "")
                        setSelectedOrgIds([])
                      }}
                      subscriptions={subscriptions}
                      isLoading={isLoadingSubscriptions}
                      placeholder="Select subscription"
                      selectedSubscription={selectedSubscription}
                    />
                    {clientSubscriptionId ? (
                      isLoadingSubscriptionDetails ? (
                        <p className="text-xs text-muted-foreground">Loading subscription seats…</p>
                      ) : clientSubscriptionSeatCounts ? (
                        <p className="text-xs text-muted-foreground">
                          Seats: {clientSubscriptionSeatCounts.used} / {clientSubscriptionSeatCounts.total}
                        </p>
                      ) : null
                    ) : null}
                    {clientSubscriptionId ? (
                      <div className="space-y-2 rounded-lg border border-border bg-muted/10 p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Organizations under this subscription
                        </p>
                        {isLoadingSubscriptionDetails ? (
                          <div className="flex items-center justify-center py-4">
                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                            <span className="ml-2 text-sm text-muted-foreground">Loading organizations...</span>
                          </div>
                        ) : subscriptionOrgs.length === 0 ? (
                          <p className="text-sm text-muted-foreground py-2">No organizations available for this subscription.</p>
                        ) : (
                          <div className="grid gap-1.5 max-h-40 overflow-y-auto rounded-md border border-border/50 bg-background/50 p-1.5">
                            {subscriptionOrgs.map((org) => {
                              const numericId = resolveOrganizationNumericId(org as Record<string, unknown>)
                              const orgName = org.name ?? (org as any).brandName ?? (org as any).brand_name ?? 'Unnamed Organization'
                              const isSelected = numericId != null && selectedOrgIds.includes(numericId)
                              return (
                                <label
                                  key={numericId != null ? String(numericId) : orgName}
                                  className="flex items-center gap-2 rounded-md border border-border/70 p-2 text-sm cursor-pointer hover:bg-muted/20"
                                >
                                  <Checkbox
                                    checked={isSelected}
                                    disabled={numericId == null}
                                    onCheckedChange={() => {
                                      if (numericId == null) return
                                      setSelectedOrgIds((prev) =>
                                        prev.includes(numericId)
                                          ? prev.filter((id) => id !== numericId)
                                          : [...prev, numericId]
                                      )
                                    }}
                                  />
                                  <span className="text-foreground truncate">{orgName}</span>
                                </label>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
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
                        Phone Number <span className="text-destructive">*</span>
                      </p>
                      <PhoneNumberField
                        countryCode={clientPhoneCountryCode}
                        phoneNumber={clientPhoneNumber}
                        onCountryCodeChange={setClientPhoneCountryCode}
                        onPhoneNumberChange={setClientPhoneNumber}
                        options={phoneCountryOptions}
                      />
                      <p className="text-xs text-muted-foreground">Country code and number stored separately; display with code in profile.</p>
                    </div>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/20 p-4">
                    <p className="text-sm font-semibold text-foreground">Professional Info (Optional)</p>
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <Input
                        value={clientDesignation}
                        onChange={(event) => setClientDesignation(event.target.value)}
                        placeholder="Designation / Job Title"
                      />
                    </div>
                    <div className="mt-4 space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Social Profiles</p>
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
                  <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
                    Invite expiry: 7 days.
                  </div>
                  {!seatAvailable ? (
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                      No available seats. Invite will be blocked until seats are increased.
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ) : null}

            {userType === "client" && stepIndex === 1 ? (
              <Card className="shrink-0">
                <CardHeader className="pb-2">
                  <CardTitle>Role</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-3 pb-4">
                  {(["View-Only", "Custom", "Admin"] as const).map((role) => (
                    <button
                      key={role}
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
                </CardContent>
              </Card>
            ) : null}

            {userType === "client" && stepIndex === 2 ? (
              <div className="grid min-h-0 min-w-0 gap-4 lg:grid-cols-[1fr_320px]">
                <Card className="min-h-0 min-w-0 overflow-hidden">
                  <CardHeader className="shrink-0 pb-2">
                    <CardTitle>Scope & Module Access</CardTitle>
                  </CardHeader>
                  <CardContent className="max-h-[min(55vh,420px)] min-h-0 overflow-y-auto space-y-4 pb-4">
                    <div className="min-w-0 rounded-lg border border-border bg-muted/20 p-3 text-sm text-muted-foreground break-words">
                      Scope hierarchy: Subscription → Organization → Domain → Module
                    </div>
                    <Card className="min-h-0 min-w-0 border border-border/80 lg:max-h-[min(55vh,420px)] lg:overflow-hidden lg:flex lg:flex-col">
                      <CardContent className="space-y-4 p-4 lg:max-h-[min(50vh,380px)] lg:min-h-0 lg:overflow-y-auto">
                        <div className="space-y-2 min-w-0">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Subscription</p>
                          <div className="min-w-0 rounded-lg border border-border/70 bg-muted/10 p-3 text-sm break-words">
                            {clientSubscription}
                          </div>
                        </div>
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
                                      .map((org) => {
                                      const numericId = resolveOrganizationNumericId(org as Record<string, unknown>)
                                      const orgName = org.name || (org as any).brandName || (org as any).brand_name || 'Unnamed Organization'
                                      const isSelected = numericId != null && selectedOrgIds.includes(numericId)
                                      return (
                                        <label 
                                          key={numericId != null ? String(numericId) : orgName} 
                                          className="flex items-start gap-3 rounded-md border border-border/60 bg-muted/10 px-3 py-2 text-sm leading-snug cursor-pointer hover:bg-muted/20"
                                        >
                                          <Checkbox 
                                            checked={isSelected}
                                            disabled={numericId == null}
                                            onCheckedChange={(checked) => {
                                              if (numericId == null) return
                                              if (checked) {
                                                setSelectedOrgIds(prev => [...prev, numericId])
                                              } else {
                                                setSelectedOrgIds(prev => prev.filter(id => id !== numericId))
                                              }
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
                                  {subscriptionDomains.map((domain) => {
                                    const domainId = domain.id || domain.domain_id || Math.random()
                                    const domainName = domain.domain || domain.name || String(domain)
                                    const isSelected = selectedDomainIds.includes(Number(domainId))
                                    return (
                                      <label 
                                        key={domainId || domainName} 
                                        className="flex items-start gap-3 rounded-md border border-border/60 bg-muted/10 px-3 py-2 text-sm leading-snug cursor-pointer hover:bg-muted/20"
                                      >
                                        <Checkbox 
                                          checked={isSelected}
                                          onCheckedChange={(checked) => {
                                            if (checked) {
                                              setSelectedDomainIds(prev => [...prev, Number(domainId)])
                                            } else {
                                              setSelectedDomainIds(prev => prev.filter(id => id !== Number(domainId)))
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
                                    : "Select a subscription above to see module access options."}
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
                    <CardTitle>Selected Scope Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <div className="rounded-lg border border-border bg-muted/20 p-3">
                      <p className="text-xs text-muted-foreground">Subscription</p>
                      <p className="text-sm text-foreground">{clientSubscription}</p>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/20 p-3">
                      <p className="text-xs text-muted-foreground">Organizations</p>
                      <p className="text-sm text-foreground">
                        {subscriptionOrgs.length === 0
                          ? 'None'
                          : selectedOrgIds.length === subscriptionOrgs.length
                            ? `All selected (${subscriptionOrgs.length})`
                            : `Selected (${selectedOrgIds.length} of ${subscriptionOrgs.length})`}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/20 p-3">
                      <p className="text-xs text-muted-foreground">Domains</p>
                      <p className="text-sm text-foreground">
                        {subscriptionDomains.length === 0
                          ? 'None'
                          : selectedDomainIds.length === subscriptionDomains.length
                            ? `All selected (${subscriptionDomains.length})`
                            : `Selected (${selectedDomainIds.length} of ${subscriptionDomains.length})`}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/20 p-3">
                      <p className="text-xs text-muted-foreground">Modules Selected</p>
                      <p className="text-sm text-foreground">
                        {subscriptionModuleOptions.length === 0
                          ? "—"
                          : subscriptionModuleOptions.filter((o) => moduleBindings[o.key]).length}
                      </p>
                    </div>
                    <Separator />
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Custom Role Actions</p>
                    {clientRole === "Custom" ? (
                      <>
                        <label className="flex items-center gap-2">
                          <Checkbox checked={customActions.easm_rescan} onCheckedChange={() => setCustomActions((prev) => ({ ...prev, easm_rescan: !prev.easm_rescan }))} />
                          request rescan
                        </label>
                        <label className="flex items-center gap-2">
                          <Checkbox checked={customActions.easm_add_asset} onCheckedChange={() => setCustomActions((prev) => ({ ...prev, easm_add_asset: !prev.easm_add_asset }))} />
                          request add asset
                        </label>
                        <label className="flex items-center gap-2">
                          <Checkbox checked={customActions.easm_remove_asset} onCheckedChange={() => setCustomActions((prev) => ({ ...prev, easm_remove_asset: !prev.easm_remove_asset }))} />
                          request remove asset
                        </label>
                        <label className="flex items-center gap-2">
                          <Checkbox checked={customActions.easm_comment} onCheckedChange={() => setCustomActions((prev) => ({ ...prev, easm_comment: !prev.easm_comment }))} />
                          comment
                        </label>
                        <Separator className="my-2" />
                        <label className="flex items-center gap-2">
                          <Checkbox checked={customActions.drp_takedown} onCheckedChange={() => setCustomActions((prev) => ({ ...prev, drp_takedown: !prev.drp_takedown }))} />
                          submit takedown request
                        </label>
                        <label className="flex items-center gap-2">
                          <Checkbox checked={customActions.drp_custom_analysis} onCheckedChange={() => setCustomActions((prev) => ({ ...prev, drp_custom_analysis: !prev.drp_custom_analysis }))} />
                          submit custom analysis request
                        </label>
                        <label className="flex items-center gap-2">
                          <Checkbox checked={customActions.drp_comment} onCheckedChange={() => setCustomActions((prev) => ({ ...prev, drp_comment: !prev.drp_comment }))} />
                          comment
                        </label>
                      </>
                    ) : (
                      <div className="rounded-lg border border-border bg-muted/20 p-3 text-muted-foreground">
                        {clientRole === "Admin"
                          ? "Admins can manage users in the same subscription and view credit usage."
                          : "View-only users can read findings and reports only."}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            ) : null}

            {userType === "client" && stepIndex === 3 ? (
              <div className="grid min-h-0 gap-4 lg:grid-cols-[1.1fr_0.9fr]">
                <Card className="min-h-0">
                  <CardHeader className="pb-2">
                    <CardTitle>Review & Invite</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 pb-4 text-sm text-muted-foreground">
                    <p>Name: <span className="text-foreground">{clientFullName || "Full name"}</span></p>
                    <p>Email: <span className="text-foreground">{clientEmail || "user@client.com"}</span></p>
                    <p>Phone: <span className="text-foreground">{clientPhone || (clientPhoneCountryCode && clientPhoneNumber ? `${clientPhoneCountryCode} ${clientPhoneNumber}`.trim() : null) || "—"}</span></p>
                    <p>Subscription: <span className="text-foreground">{clientSubscription}</span></p>
                    <p>Role: <span className="text-foreground">{clientRole}</span></p>
                    <p>Seat consumption: <span className="text-foreground">On accept invite</span></p>
                    {clientSubscriptionId ? (
                      isLoadingSubscriptionDetails ? (
                        <p className="text-xs text-muted-foreground">Loading subscription seats…</p>
                      ) : clientSubscriptionSeatCounts ? (
                        <p className="text-xs text-muted-foreground">
                          Seats: {clientSubscriptionSeatCounts.used} / {clientSubscriptionSeatCounts.total}
                        </p>
                      ) : null
                    ) : null}
                    {!isEditMode && (
                      isLoadingSeatsBalance ? (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          Checking seat availability...
                        </div>
                      ) : userSeatsBalance !== null && !seatAvailable ? (
                        <p className="text-xs text-amber-200">
                          User seat limit reached for this subscription.
                        </p>
                      ) : userSeatsBalance !== null && seatAvailable ? (
                        <p className="text-xs text-emerald-200">
                          {userSeatsBalance} seat{userSeatsBalance !== 1 ? 's' : ''} available for invite.
                        </p>
                      ) : null
                    )}
                    <div className="mt-4 grid gap-2">
                      <Button 
                        className="w-full" 
                        disabled={
                          isEditMode
                            ? isSavingEdit || !clientSubscriptionId
                            : !seatAvailable || !clientEmail || !clientFullName || (!clientPhone && !(clientPhoneCountryCode && clientPhoneNumber)) || !clientSubscriptionId
                        }
                        onClick={async () => {
                          const roleMap: Record<string, string> = {
                            'View-Only': 'client_view_only',
                            'Custom': 'client_custom',
                            'Admin': 'client_admin',
                          }
                          const role = roleMap[clientRole] || 'client_view_only'

                          // Edit mode: update client user (role + bindings), no invite
                          if (isEditMode && editingUser?.id) {
                            const editUserId = typeof editingUser.id === "number" ? editingUser.id : Number(editingUser.id)
                            if (Number.isNaN(editUserId) || editUserId <= 0) {
                              toast.error("Invalid user")
                              return
                            }
                            setIsSavingEdit(true)
                            try {
                              const targetSubIdRaw = clientSubscriptionId ? Number(clientSubscriptionId) : null
                              const targetSubId = targetSubIdRaw != null && !Number.isNaN(targetSubIdRaw) && targetSubIdRaw > 0 ? targetSubIdRaw : null
                              const bindingsRes = await apiClient.get<Array<{ id: string; scopeType: string; scopeId: number }>>(
                                `/users/${editUserId}/bindings`,
                              )
                              const bindings = Array.isArray(bindingsRes.data) ? bindingsRes.data : []
                              const subBindings = bindings.filter((b: { scopeType: string }) => b.scopeType === 'subscription')
                              // Ensure subscription binding exists before calling role API (backend requires it)
                              if (targetSubId != null && !subBindings.some((b: { scopeId: number }) => b.scopeId === targetSubId)) {
                                const createRes = await apiClient.post(`/users/${editUserId}/bindings`, {
                                  roleClient: role,
                                  scopeType: 'subscription',
                                  scopeId: targetSubId as number,
                                })
                                if (createRes.error) {
                                  toast.error(createRes.error || 'Failed to add user to subscription')
                                  return
                                }
                              }
                              const roleRes = await apiClient.put(
                                `/subscriptions/${clientSubscriptionId}/users/${editUserId}/role`,
                                { role },
                              )
                              if (roleRes.error) {
                                toast.error(roleRes.error)
                                return
                              }
                              // Remove other subscription bindings (keep only target)
                              for (const b of subBindings) {
                                if (targetSubId != null && b.scopeId === targetSubId) continue
                                await apiClient.delete(`/users/bindings/${b.id}`)
                              }
                              const toDelete = bindings.filter(
                                (b: { scopeType: string }) => b.scopeType === 'organization' || b.scopeType === 'domain',
                              )
                              for (const b of toDelete) {
                                await apiClient.delete(`/users/bindings/${b.id}`)
                              }
                              const orgIds = normalizeOrganizationIdsList(
                                selectedOrgIds.length > 0
                                  ? selectedOrgIds
                                  : subscriptionOrgs.map(
                                      (o: any) => (o as any).org_id ?? (o as any).organization_id ?? (o as any).id,
                                    ),
                              )
                              const domainIdsRaw = selectedDomainIds.length > 0
                                ? selectedDomainIds
                                : subscriptionDomains.map((d: any) => Number(d.id ?? d.domain_id))
                              const domainIds = domainIdsRaw.filter((id) => {
                                const n = Number(id)
                                return !Number.isNaN(n) && n > 0
                              }).map((id) => Number(id))
                              for (const orgId of orgIds) {
                                await apiClient.post(`/users/${editUserId}/bindings`, {
                                  roleClient: role,
                                  scopeType: 'organization',
                                  scopeId: orgId,
                                })
                              }
                              for (const domainId of domainIds) {
                                await apiClient.post(`/users/${editUserId}/bindings`, {
                                  roleClient: role,
                                  scopeType: 'domain',
                                  scopeId: domainId,
                                })
                              }
                              toast.success('User updated successfully')
                              setIsCreateOpen(false)
                              setEditingUser(null)
                              resetWizard()
                              invalidateUsersCache()
                              fetchUsers()
                              fetchSubscriptions()
                              refetchGlobalData()
                            } catch (err: any) {
                              toast.error(err?.message ?? 'Failed to update user')
                            } finally {
                              setIsSavingEdit(false)
                            }
                            return
                          }

                          if (!clientEmail || !clientFullName) {
                            toast.error('Email and full name are required')
                            return
                          }
                          const hasPhone = clientPhone || (clientPhoneCountryCode && clientPhoneNumber)
                          if (!hasPhone) {
                            toast.error('Phone number is required')
                            return
                          }
                          if (!clientSubscriptionId) {
                            toast.error('Please select a subscription')
                            return
                          }
                          
                          try {
                            // Build scope bindings
                            const subIdNum = Number(clientSubscriptionId)
                            if (isNaN(subIdNum) || subIdNum <= 0) {
                              toast.error('Invalid subscription')
                              return
                            }
                            const scopeBindings: Array<{ scopeType: string; scopeId: number }> = [
                              { scopeType: 'subscription', scopeId: subIdNum },
                            ]
                            
                            // Add organization bindings (selected orgs, or all subscription orgs if none selected) — ensure numeric scopeIds
                            const orgIdsResolved = normalizeOrganizationIdsList(
                              selectedOrgIds.length > 0
                                ? selectedOrgIds
                                : subscriptionOrgs.map(
                                    (o: any) => (o as any).org_id ?? (o as any).organization_id ?? (o as any).id,
                                  ),
                            )
                            orgIdsResolved.forEach((orgId) => {
                              scopeBindings.push({ scopeType: 'organization', scopeId: orgId })
                            })
                            
                            // Add domain bindings (selected domains, or all if none selected) — ensure numeric scopeIds
                            const domainIdsForBindings = selectedDomainIds.length > 0
                              ? selectedDomainIds
                              : subscriptionDomains.map((d: any) => Number(d.id ?? d.domain_id))
                            domainIdsForBindings.forEach(domainId => {
                              const n = Number(domainId)
                              if (!isNaN(n) && n > 0) scopeBindings.push({ scopeType: 'domain', scopeId: n })
                            })
                            
                            const [firstname = "", lastname = ""] = clientFullName.trim().split(/\s+/).filter(Boolean).length >= 2
                              ? [clientFullName.trim().split(/\s+/)[0], clientFullName.trim().split(/\s+/).slice(1).join(" ")]
                              : [clientFullName.trim(), ""]
                            const socialProfiles = clientSocials
                              .filter((s) => s.value && s.value.startsWith("http"))
                              .map((s) => ({ type: s.id === "linkedin" ? "linkedin" : s.id === "twitter" ? "twitter" : s.label.toLowerCase(), url: s.value }))
                            const frontendBaseUrl = getFrontendBaseUrl()
                            const response = await apiClient.post(`/subscriptions/${clientSubscriptionId}/users/invite`, {
                              email: clientEmail,
                              phone: (clientPhoneCountryCode && clientPhoneNumber ? `${clientPhoneCountryCode} ${clientPhoneNumber}` : undefined) || clientPhone,
                              phoneCountryCode: clientPhoneCountryCode || undefined,
                              phoneNumber: clientPhoneNumber || undefined,
                              firstname: firstname || undefined,
                              lastname: lastname || undefined,
                              position: clientDesignation || undefined,
                              socialProfiles: socialProfiles.length ? socialProfiles : undefined,
                              role: role,
                              scopeBindings: scopeBindings,
                              ...(frontendBaseUrl && { frontendBaseUrl }),
                            })
                            
                            if (response.error) {
                              toast.error(response.error)
                            } else {
                              toast.success('User invited successfully')
                              setIsCreateOpen(false)
                              resetWizard()
                              setClientEmail("")
                              setClientFullName("")
                              setClientPhone("")
                              setClientPhoneCountryCode("+1")
                              setClientPhoneNumber("")
                              setClientSubscription("")
                              setClientSubscriptionId("")
                              setClientRole("View-Only")
                              invalidateUsersCache()
                              fetchUsers()
                              fetchSubscriptions()
                              refetchGlobalData()
                            }
                          } catch (err: any) {
                            toast.error(err.message || 'Failed to invite user')
                          }
                        }}
                      >
                        {isEditMode ? (isSavingEdit ? 'Saving…' : 'Save Changes') : 'Create User'}
                      </Button>
                      <Button variant="outline" className="w-full bg-transparent">
                        Save as Draft
                      </Button>
                    </div>
                  </CardContent>
                </Card>
                <AuditLogTimeline
                  title="Audit Preview"
                  entries={[
                    {
                      id: "audit-client",
                      actor: "You",
                      action: "client.user.invited",
                      time: "Just now",
                      status: "pending",
                    },
                  ]}
                />
              </div>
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
                  // Edit mode: save changes (no invite) for internal user on last step
                  if (isEditMode && userType === "internal" && stepIndex === steps.length - 1 && editingUser?.id) {
                    const editUserId = typeof editingUser.id === "number" ? editingUser.id : Number(editingUser.id)
                    if (Number.isNaN(editUserId) || editUserId <= 0) {
                      toast.error("Invalid user")
                      return
                    }
                    const editRow = internalUserRows[0]
                    if (!editRow) {
                      toast.error("User details are missing")
                      return
                    }
                    const validationError = validateInternalUserRows([editRow])
                    if (validationError) {
                      toast.error(validationError)
                      return
                    }
                    const roleInternal = INTERNAL_ROLE_MAP[editRow.role] || "internal_security_analyst"
                    const { firstname, lastname } = splitInternalFullName(editRow.fullName)
                    setIsSavingEdit(true)
                    try {
                      const patchRes = await apiClient.patch(`/users/${editUserId}`, {
                        firstname,
                        lastname,
                        email: editRow.email.trim(),
                        ...(editRow.phoneNumber.trim()
                          ? {
                              phone: `${editRow.phoneCountryCode} ${editRow.phoneNumber}`.trim(),
                              phoneCountryCode: editRow.phoneCountryCode,
                              phoneNumber: editRow.phoneNumber.trim(),
                            }
                          : {
                              phone: null,
                              phoneCountryCode: null,
                              phoneNumber: null,
                            }),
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
                      // Sync subscription binding: ensure one binding for selected subscription, remove others
                      const bindingsRes = await apiClient.get<Array<{ id: string; scopeType: string; scopeId: number }>>(
                        `/users/${editUserId}/bindings`,
                      )
                      const bindings = Array.isArray(bindingsRes.data) ? bindingsRes.data : []
                      const subBindings = bindings.filter((b: { scopeType: string }) => b.scopeType === 'subscription')
                      const targetSubId = internalSubscriptionId ? Number(internalSubscriptionId) : null
                      for (const b of subBindings) {
                        if (targetSubId != null && b.scopeId === targetSubId) continue
                        await apiClient.delete(`/users/bindings/${b.id}`)
                      }
                      if (targetSubId != null && !subBindings.some((b: { scopeId: number }) => b.scopeId === targetSubId)) {
                        await apiClient.post(`/users/${editUserId}/bindings`, {
                          scopeType: 'subscription',
                          scopeId: targetSubId,
                        })
                      }
                      toast.success('User updated successfully')
                      setIsCreateOpen(false)
                      setEditingUser(null)
                      resetWizard()
                      fetchUsers()
                      fetchSubscriptions()
                      refetchGlobalData()
                    } catch (err: any) {
                      toast.error(err?.message ?? 'Failed to update user')
                    } finally {
                      setIsSavingEdit(false)
                    }
                    return
                  }

                  // If at the last step for internal users (create mode), perform the invite/create action
                  if (userType === "internal" && stepIndex === steps.length - 1) {
                    const validationError = validateInternalUserRows(internalUserRows)
                    if (validationError) {
                      toast.error(validationError)
                      return
                    }

                    setIsCreatingInternalUsers(true)
                    try {
                      let successCount = 0
                      const failedEmails: string[] = []

                      for (const row of internalUserRows) {
                        const payload = buildInternalUserCreatePayload(
                          row,
                          internalSubscriptionId,
                          selectedOrgIds,
                          subscriptionOrgs,
                        )
                        const response = await apiClient.post("/internal/users", payload)
                        if (response.error) {
                          failedEmails.push(row.email.trim())
                        } else {
                          successCount += 1
                        }
                      }

                      if (successCount === 0) {
                        toast.error(
                          failedEmails.length === 1
                            ? `Failed to create user (${failedEmails[0]})`
                            : `Failed to create ${failedEmails.length} users`,
                        )
                        return
                      }

                      if (failedEmails.length > 0) {
                        toast.warning(
                          `Created ${successCount} user${successCount === 1 ? "" : "s"}. Failed: ${failedEmails.join(", ")}`,
                        )
                      } else {
                        toast.success(
                          successCount === 1
                            ? "Internal user created and invited successfully"
                            : `${successCount} internal users created and invited successfully`,
                        )
                      }

                      setIsCreateOpen(false)
                      resetWizard()
                      invalidateUsersCache()
                      fetchUsers()
                      fetchSubscriptions()
                      refetchGlobalData()
                    } catch (err: any) {
                      toast.error(err.message || "Failed to create internal user(s)")
                    } finally {
                      setIsCreatingInternalUsers(false)
                    }
                    return
                  }
                  
                  // Validate before proceeding to next step
                  if (userType === "internal" && stepIndex === 0) {
                    const validationError = validateInternalUserRows(internalUserRows)
                    if (validationError) {
                      toast.error(validationError)
                      return
                    }
                  }
                  if (userType === "client" && stepIndex === 0) {
                    if (!clientSubscriptionId) {
                      toast.error('Please select a subscription')
                      return
                    }
                    if (!clientEmail || !clientFullName || (!clientPhone && !(clientPhoneCountryCode && clientPhoneNumber))) {
                      toast.error('Please fill in all required fields')
                      return
                    }
                  }
                  if (stepIndex < steps.length - 1) {
                    goNext()
                  }
                }}
                disabled={
                  isEditMode && userType === "internal" && stepIndex === steps.length - 1
                    ? isSavingEdit
                    : userType === "internal" && stepIndex === steps.length - 1
                      ? isCreatingInternalUsers
                      : stepIndex >= steps.length - 1
                }
              >
                {isEditMode && userType === "internal" && stepIndex === steps.length - 1
                  ? (isSavingEdit ? "Saving…" : "Save Changes")
                  : userType === "internal" && stepIndex === steps.length - 1
                    ? isCreatingInternalUsers
                      ? "Creating…"
                      : internalUserRows.length > 1
                        ? `Create ${internalUserRows.length} Users`
                        : "Create User"
                    : "Next"}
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
                  <UserTypeBadge type={viewingUser.type ?? viewingUser.userType} />
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <UserRoleBadge role={viewingUser.role} />
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <UserStatusBadge status={viewingUser.status} />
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
