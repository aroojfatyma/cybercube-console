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
import { SearchableSubscriptionMultiSelect } from "@/components/searchable-subscription-multi-select"
import { SubscriptionNamesDisplay, UserSubscriptionNamesDisplay } from "@/components/subscription-name-display"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { ShieldCheck, Users, Loader2, ExternalLink, Plus } from "lucide-react"
import { UserOverviewMetrics } from "@/components/user/user-overview-metrics"
import { UserFiltersBar } from "@/components/user/user-filters-bar"
import { UserAudienceTabsList } from "@/components/user/user-audience-tabs"
import { UserIdentityCell } from "@/components/user/user-identity-cell"
import { UserTableActions } from "@/components/user/user-table-actions"
import { UserRoleBadge, UserStatusBadge } from "@/components/user/user-table-badges"
import { UserProfessionalInfoGrid } from "@/components/user/user-professional-info"
import { UserDraftRowsEditor } from "@/components/global-settings/user-draft-rows-editor"
import { ClientPermissionsEditor } from "@/components/global-settings/client-permissions-editor"
import { ClientPermissionsSummary } from "@/components/global-settings/client-permissions-summary"
import { InternalPermissionsEditor } from "@/components/global-settings/internal-permissions-editor"
import { InternalPermissionsSummary } from "@/components/global-settings/internal-permissions-summary"
import {
  createDefaultClientPermissionOverrides,
  getClientPermissionsStepDescription,
  isClientPermissionGranted,
  sanitizeClientPermissionOverrides,
  type ClientPermissionOverrides,
} from "@/lib/client-rbac-matrix"
import {
  createDefaultPermissionOverrides,
  getPermissionsStepDescription,
  sanitizePermissionOverrides,
  type InternalPermissionOverrides,
} from "@/lib/internal-rbac-matrix"
import {
  CLIENT_ROLE_MAP,
  DEFAULT_PHONE_COUNTRY_CODE,
  INTERNAL_ROLE_MAP,
  filterInternalAssignableRoles,
  isInternalSuperAdminUser,
  createWizardUserDraft,
  getRoleDisplayLabel,
  formatUserStatusDisplay,
  getUserRowMenuState,
  isUserStatusActive,
  isUserStatusDeactivated,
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
import { useClientActiveSubscription } from "@/hooks/use-client-active-subscription"
import { useActorRbac } from "@/hooks/use-actor-rbac"
import { useSettingsRbac } from "@/hooks/use-settings-rbac"
import { SettingsAccessGuard } from "@/components/global-settings/settings-access-guard"
import { useOrganizations } from "@/hooks/use-organizations"
import { useAppDispatch } from "@/store/hooks"
import { clearDashboardCache } from "@/store/slices/dashboardSlice"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import { DeleteConfirmationModal } from "@/components/shared/delete-confirmation-modal"
import { resolveSubscriptionListStatus } from "@/lib/subscription-status"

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

/** Derive domain selection from selected organizations (domains are not toggled independently). */
function syncDomainsWithSelectedOrgs(
  domains: ScopeDomainRow[],
  selectedOrgIds: number[],
  allOrgIds: number[] = [],
): { domainIds: number[]; domainHostnames: string[] } {
  const domainIds: number[] = []
  const domainHostnames: string[] = []
  const seenIds = new Set<number>()
  const seenHostnames = new Set<string>()
  const selectedOrgSet = new Set(selectedOrgIds)

  for (const orgId of selectedOrgIds) {
    for (const d of getDomainsForOrganization(domains, orgId)) {
      const { id, hostname } = domainSelectionKeys(d)
      if (id != null && !seenIds.has(id)) {
        seenIds.add(id)
        domainIds.push(id)
      } else if (hostname && !seenHostnames.has(hostname)) {
        seenHostnames.add(hostname)
        domainHostnames.push(hostname)
      }
    }
  }

  const allOrgsSelected =
    allOrgIds.length > 0 &&
    selectedOrgIds.length === allOrgIds.length &&
    allOrgIds.every((id) => selectedOrgSet.has(id))

  if (allOrgsSelected || (selectedOrgIds.length > 0 && allOrgIds.length === 0)) {
    for (const d of domains) {
      if (resolveDomainOrgNumericId(d) != null) continue
      const { id, hostname } = domainSelectionKeys(d)
      if (id != null && !seenIds.has(id)) {
        seenIds.add(id)
        domainIds.push(id)
      } else if (hostname && !seenHostnames.has(hostname)) {
        seenHostnames.add(hostname)
        domainHostnames.push(hostname)
      }
    }
  }

  return { domainIds, domainHostnames }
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

type ClientSubscriptionScopeDraft = {
  selectedOrgIds: number[]
  moduleBindings: Record<string, boolean>
  role?: string
  permissionOverrides?: ClientPermissionOverrides
  /** Saved assigned modules for this subscription (from binding or user fallback). */
  assignedModuleAccess?: Array<{ product: string; subModules: string[] }> | null
  /** True once subscription module catalog was loaded into moduleBindings for this draft. */
  modulesHydrated?: boolean
}

type SubscriptionScopeMeta = {
  orgNumericIds: number[]
  domains: ScopeDomainRow[]
}

function preferredScopeIdFromBindings(
  subBindings: Array<{ scopeId: number }>,
  listScopeId?: number | null,
  clientActiveSubscriptionId?: number | null,
): number | null {
  if (
    listScopeId != null &&
    subBindings.some((b) => Number(b.scopeId) === Number(listScopeId))
  ) {
    return Number(listScopeId)
  }
  if (
    clientActiveSubscriptionId != null &&
    subBindings.some((b) => Number(b.scopeId) === Number(clientActiveSubscriptionId))
  ) {
    return Number(clientActiveSubscriptionId)
  }
  return subBindings[0]?.scopeId ?? null
}

function resolveOrgIdsFromBindingsForSubscription(
  bindings: Array<{ scopeType: string; scopeId: number }>,
  subscriptionOrgIds: number[],
): number[] {
  if (subscriptionOrgIds.length === 0) return []
  const orgSet = new Set(subscriptionOrgIds)
  const explicitOrgIds = normalizeOrganizationIdsList(
    bindings
      .filter((b) => b.scopeType === "organization" && orgSet.has(b.scopeId))
      .map((b) => b.scopeId),
  )
  if (explicitOrgIds.length > 0) return explicitOrgIds
  return [...subscriptionOrgIds]
}

function buildScopeBindingsFromDraft(
  subscriptionId: number,
  draft: ClientSubscriptionScopeDraft,
  meta: SubscriptionScopeMeta,
): Array<{ scopeType: string; scopeId: number }> {
  const scopeBindings: Array<{ scopeType: string; scopeId: number }> = [
    { scopeType: "subscription", scopeId: subscriptionId },
  ]
  const allOrgIds = meta.orgNumericIds
  const selectedOrgIdsForScope = normalizeOrganizationIdsList(
    draft.selectedOrgIds.filter((id) => allOrgIds.includes(id)),
  )
  if (
    allOrgIds.length > 0 &&
    selectedOrgIdsForScope.length > 0 &&
    selectedOrgIdsForScope.length < allOrgIds.length
  ) {
    selectedOrgIdsForScope.forEach((orgId) => {
      scopeBindings.push({ scopeType: "organization", scopeId: orgId })
    })
  }
  const orgIdsForDomains =
    selectedOrgIdsForScope.length > 0 ? selectedOrgIdsForScope : allOrgIds
  const { domainIds } = syncDomainsWithSelectedOrgs(meta.domains, orgIdsForDomains, allOrgIds)
  domainIds.forEach((domainId) => {
    if (Number.isFinite(domainId) && domainId > 0) {
      scopeBindings.push({ scopeType: "domain", scopeId: domainId })
    }
  })
  return scopeBindings
}

function buildRequestedModulesFromBindings(
  moduleBindings: Record<string, boolean>,
): Array<{ product: string; subModule: string }> {
  return Object.entries(moduleBindings)
    .filter(([, enabled]) => enabled)
    .map(([key]) => {
      const slash = key.indexOf("/")
      if (slash <= 0) return null
      return {
        product: key.slice(0, slash),
        subModule: key.slice(slash + 1),
      }
    })
    .filter((m): m is { product: string; subModule: string } => m != null)
}

interface SubscriptionMembership {
  scopeId: number
  role?: string | null
  roleClient?: string | null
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
  emailOtpEnabled?: boolean
  email_otp_enabled?: boolean
  mfa?: boolean
  phone?: string
  phoneCountryCode?: string
  phoneNumber?: string
  position?: string
  socialProfiles?: SocialProfile[]
  linkedin?: string
  subscription?: string
  scopeId?: number
  subscriptionMemberships?: SubscriptionMembership[]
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

const internalRoleSummary = {
  Trainee: "Focused analyst access with a limited action set.",
  "Security Analyst": "Operational access across incidents, clients, and settings.",
  "Super Admin": "Unrestricted access to all platform capabilities.",
} as const

const internalSteps = ["User Information", "Role Assignment", "Permissions", "Review"]
const clientSteps = ["User Information", "Access & Subscription", "Role Assignment", "Permissions", "Review"]

function readEmailOtpEnabled(user?: Record<string, unknown> | null): boolean {
  if (!user) return false
  return Boolean(user.emailOtpEnabled ?? user.email_otp_enabled)
}

function EmailOtpEditToggle({
  enabled,
  onChange,
  email,
  inline = false,
}: {
  enabled: boolean
  onChange: (checked: boolean) => void
  email: string
  inline?: boolean
}) {
  const hasEmail = Boolean(email.trim())
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 md:col-span-2",
        inline
          ? "border-t border-border/60 pt-3"
          : "rounded-lg border border-border/70 p-4",
      )}
    >
      <div className="space-y-1">
        <p className="text-sm font-medium">Email OTP</p>
        <p className="text-xs text-muted-foreground">
          {hasEmail
            ? "Allow this user to sign in with a one-time code sent to their registered email."
            : "Add a valid email address before enabling email OTP."}
        </p>
      </div>
      <Switch checked={enabled} onCheckedChange={onChange} disabled={!hasEmail} />
    </div>
  )
}

export default function GlobalUsersPage() {
  const [activeTab, setActiveTab] = useState("client")
  const [searchQuery, setSearchQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState("All")
  const [statusFilter, setStatusFilter] = useState("All")
  const [mfaFilter, setMfaFilter] = useState("All")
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
  const {
    profile: currentUserProfile,
    isLoading: profileLoading,
    isClientUser,
    refetch: refetchProfile,
  } = useCurrentUserProfile()
  const { activeSubscriptionId: clientActiveSubscriptionId } = useClientActiveSubscription()
  const isClientView = currentUserProfile?.userType ? isClientUser : isClientByRole
  const {
    hasInternalPermission,
    hasClientPermission,
    isInternalUser: isInternalActor,
    isLoading: actorRbacLoading,
  } = useActorRbac()
  const { canSeeUsers, canAssignRoles, isLoading: settingsRbacLoading } = useSettingsRbac()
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
  const canDeleteUsers = isInternalActor && hasInternalPermission("delete_users")
  const canManageSuperAdminAccounts = hasInternalPermission("manage_super_admin_accounts")
  const canManageEmailOtp =
    isInternalActor &&
    (hasInternalPermission("manage_client_users") || hasInternalPermission("manage_super_admin_accounts"))
  const internalAssignableRoles = useMemo(
    () => filterInternalAssignableRoles(canManageSuperAdminAccounts),
    [canManageSuperAdminAccounts],
  )
  const canCreateUser = useMemo(() => {
    if (profileLoading || actorRbacLoading) return false
    if (isClientByRole) return hasClientPermission("invite_users")
    if (activeTab === "internal") return hasInternalPermission("invite_users")
    return hasInternalPermission("manage_client_users")
  }, [
    activeTab,
    actorRbacLoading,
    hasClientPermission,
    hasInternalPermission,
    isClientByRole,
    profileLoading,
  ])
  const [userToDelete, setUserToDelete] = useState<User | null>(null)
  const [deleteUserModalOpen, setDeleteUserModalOpen] = useState(false)
  const [isDeletingUser, setIsDeletingUser] = useState(false)
  const [isBulkCreating, setIsBulkCreating] = useState(false)
  const [deleteUserError, setDeleteUserError] = useState<string | null>(null)
  const [userToDisable, setUserToDisable] = useState<User | null>(null)
  const [disableUserModalOpen, setDisableUserModalOpen] = useState(false)
  const [userToResendInvite, setUserToResendInvite] = useState<User | null>(null)
  const [resendInviteModalOpen, setResendInviteModalOpen] = useState(false)
  const [resendInviteError, setResendInviteError] = useState<string | null>(null)
  const [isDisablingUser, setIsDisablingUser] = useState(false)
  const [disableUserError, setDisableUserError] = useState<string | null>(null)
  const [clientSubscription, setClientSubscription] = useState("")
  const [clientSubscriptionId, setClientSubscriptionId] = useState<string | number>("")
  const [clientSelectedSubscriptionIds, setClientSelectedSubscriptionIds] = useState<
    Array<string | number>
  >([])
  const [subscriptionSeatsById, setSubscriptionSeatsById] = useState<Record<string, number>>({})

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

  const filtersAudience: "internal" | "client" = isClientByRole
    ? "client"
    : activeTab === "internal"
      ? "internal"
      : "client"

  useEffect(() => {
    if (isClientByRole) return
    setRoleFilter("All")
  }, [activeTab, isClientByRole])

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
          role: getRoleDisplayLabel(user.roleInternal ?? user.roleClient ?? user.role) || user.role,
          type: user.userType ?? user.type ?? listType(user),
          userType: user.userType ?? user.type ?? listType(user),
          status: formatUserStatusDisplay(user.status, user.inviteAccepted),
          mfa: user.isTotpEnabled ?? false,
          scopeId: user.scopeId != null ? Number(user.scopeId) : undefined,
          subscriptionMemberships: Array.isArray(user.subscriptionMemberships)
            ? user.subscriptionMemberships.map((m: SubscriptionMembership) => ({
                scopeId: Number(m.scopeId),
                role: m.role ?? null,
                roleClient: m.roleClient ?? null,
              }))
            : user.scopeId != null
              ? [{ scopeId: Number(user.scopeId), role: user.role ?? null }]
              : [],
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
      const url = isClientView ? '/auth/me/subscriptions' : '/subscriptions'
      const response = await apiClient.get<Subscription[]>(url)
      
      if (response.error) {
        toast.error(response.error || 'Failed to fetch subscriptions')
        setSubscriptions([])
      } else {
        let subList = extractArrayData(response)
        subList = subList.map(sub => {
          return {
            ...sub,
            id: sub.id?.toString() || 'N/A',
            name: sub.subscriptionName || sub.name || 'Unnamed Subscription',
            status: resolveSubscriptionListStatus(sub),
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
  }, [isClientView])

  useEffect(() => {
    if (profileLoading) return
    fetchUsers()
    fetchSubscriptions()
  }, [fetchUsers, fetchSubscriptions, profileLoading])

  useEffect(() => {
    if (isCreateOpen || isEditMode) return
    if (!isClientView || subscriptions.length === 0 || clientActiveSubscriptionId == null) return
    const preferred = subscriptions.find((sub) => String(sub.id) === String(clientActiveSubscriptionId))
    if (!preferred) return
    setClientSubscription(preferred.name || "")
    setClientSubscriptionId(preferred.id || "")
  }, [isClientView, subscriptions, clientActiveSubscriptionId, isCreateOpen, isEditMode])

  // Set initial subscription when subscriptions are loaded (active or POC so invite is allowed)
  useEffect(() => {
    if (isCreateOpen) return
    if (subscriptions.length > 0 && !clientSubscription) {
      const statusLower = (s: { status?: string }) => (s.status || '').toLowerCase()
      const preferredByActive =
        clientActiveSubscriptionId != null
          ? subscriptions.find((sub) => String(sub.id) === String(clientActiveSubscriptionId))
          : undefined
      const firstInviteableSub = subscriptions.find(sub =>
        statusLower(sub) === 'active' || statusLower(sub) === 'poc'
      )
      const firstSub = preferredByActive || firstInviteableSub || subscriptions[0]
      if (firstSub) {
        setClientSubscription(firstSub.name || "")
        setClientSubscriptionId(firstSub.id || "")
        setClientSelectedSubscriptionIds(firstSub.id ? [firstSub.id] : [])
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscriptions, clientActiveSubscriptionId, isCreateOpen])

  const [internalEmail, setInternalEmail] = useState("")
  const [internalName, setInternalName] = useState("")
  const [internalRole, setInternalRole] = useState("Security Analyst")
  const [internalPermissionOverrides, setInternalPermissionOverrides] = useState<InternalPermissionOverrides>(
    () => createDefaultPermissionOverrides("Security Analyst"),
  )
  const [internalSubscription, setInternalSubscription] = useState("")
  const [internalSubscriptionId, setInternalSubscriptionId] = useState<string | number>("")

  const [clientEmail, setClientEmail] = useState("")
  const [internalPhoneCountryCode, setInternalPhoneCountryCode] = useState(DEFAULT_PHONE_COUNTRY_CODE)
  const [internalPhoneNumber, setInternalPhoneNumber] = useState("")
  const [internalPosition, setInternalPosition] = useState("")
  const [editEmailOtpEnabled, setEditEmailOtpEnabled] = useState(false)
  const [initialEditEmailOtpEnabled, setInitialEditEmailOtpEnabled] = useState(false)
  const [createClientEmailOtpEnabled, setCreateClientEmailOtpEnabled] = useState(false)
  const [clientPhoneCountryCode, setClientPhoneCountryCode] = useState(DEFAULT_PHONE_COUNTRY_CODE)
  const [clientPhoneNumber, setClientPhoneNumber] = useState("")
  const phoneCountryOptions = useMemo(() => getPhoneCountryOptions(), [])
  const [clientFullName, setClientFullName] = useState("")
  const [clientRole, setClientRole] = useState("View-Only")
  const [clientPermissionOverrides, setClientPermissionOverrides] = useState<ClientPermissionOverrides>(
    () => createDefaultClientPermissionOverrides("View-Only"),
  )
  const [clientDesignation, setClientDesignation] = useState("")
  const [clientDrafts, setClientDrafts] = useState<WizardUserDraft[]>(() => [
    createWizardUserDraft("View-Only", "client"),
  ])
  const [internalDrafts, setInternalDrafts] = useState<WizardUserDraft[]>(() => [createWizardUserDraft("Security Analyst")])
  const [clientSocials, setClientSocials] = useState([
    { id: "linkedin", label: "LinkedIn", value: "" },
    { id: "twitter", label: "X / Twitter", value: "" },
  ])
  const [scopeOrgSearch, setScopeOrgSearch] = useState("")
  const [selectedOrgIds, setSelectedOrgIds] = useState<number[]>([])
  const [subscriptionDetails, setSubscriptionDetails] = useState<any>(null)
  const [subscriptionOrgs, setSubscriptionOrgs] = useState<any[]>([])
  const [subscriptionDomains, setSubscriptionDomains] = useState<any[]>([])
  const [isLoadingSubscriptionDetails, setIsLoadingSubscriptionDetails] = useState(false)
  const latestSubscriptionDetailsIdRef = useRef<string | null>(null)
  const preserveScopeSelectionOnNextFetchRef = useRef(false)
  const editPrefillUserRef = useRef<User | null>(null)
  const editUserBindingsRef = useRef<Array<{ scopeType: string; scopeId: number; roleClient?: string }>>([])
  const pendingAssignedModuleAccessRef = useRef<Array<{ product: string; subModules: string[] }> | null>(null)
  const [userSeatsBalance, setUserSeatsBalance] = useState<number | null>(null)
  const [isLoadingSeatsBalance, setIsLoadingSeatsBalance] = useState(false)
  const [editOriginalClientSubscriptionId, setEditOriginalClientSubscriptionId] = useState<
    string | number | ""
  >("")
  const [moduleBindings, setModuleBindings] = useState<Record<string, boolean>>({})
  const [subscriptionScopeById, setSubscriptionScopeById] = useState<
    Record<string, ClientSubscriptionScopeDraft>
  >({})
  const subscriptionScopeMetaRef = useRef<Record<string, SubscriptionScopeMeta>>({})
  const subscriptionScopeHydratedRef = useRef<Set<string>>(new Set())
  const pendingModuleBindingsRef = useRef<Record<string, boolean> | null>(null)
  const pendingOrgResolutionFromBindingsRef = useRef(false)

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

  const subscriptionOrgNumericIds = useMemo(
    () =>
      normalizeOrganizationIdsList(
        subscriptionOrgs.map((org) => resolveOrganizationNumericId(org as Record<string, unknown>)),
      ),
    [subscriptionOrgs],
  )

  const selectedVisibleOrgIds = useMemo(
    () => selectedOrgIds.filter((id) => subscriptionOrgNumericIds.includes(id)),
    [selectedOrgIds, subscriptionOrgNumericIds],
  )

  const { domainIds: selectedDomainIds, domainHostnames: selectedDomainHostnames } = useMemo(
    () => syncDomainsWithSelectedOrgs(subscriptionDomains, selectedOrgIds, subscriptionOrgNumericIds),
    [subscriptionDomains, selectedOrgIds, subscriptionOrgNumericIds],
  )

  useEffect(() => {
    if (subscriptionOrgNumericIds.length === 0) return
    if (pendingOrgResolutionFromBindingsRef.current) return
    if (preserveScopeSelectionOnNextFetchRef.current) return
    setSelectedOrgIds((prev) => {
      const next = prev.filter((id) => subscriptionOrgNumericIds.includes(id))
      return next.length === prev.length ? prev : next
    })
  }, [subscriptionOrgNumericIds])

  useEffect(() => {
    if (!isEditMode || subscriptionOrgNumericIds.length === 0) return
    if (pendingOrgResolutionFromBindingsRef.current) return
    if (preserveScopeSelectionOnNextFetchRef.current) return
    setSelectedOrgIds((prev) => {
      const scoped = prev.filter((id) => subscriptionOrgNumericIds.includes(id))
      return scoped.length === prev.length ? prev : scoped
    })
  }, [isEditMode, subscriptionOrgNumericIds, clientSubscriptionId])

  const roleClientToDisplayLabel = useCallback((roleClient?: string | null) => {
    const map: Record<string, string> = {
      client_view_only: "View-Only",
      client_custom: "Custom",
      client_admin: "Admin",
    }
    return map[roleClient ?? ""] ?? "View-Only"
  }, [])

  const applyClientEditSubscriptionContext = useCallback(
    (
      subId: string | number,
      bindings: Array<{ scopeType: string; scopeId: number; roleClient?: string }>,
      options?: {
        assignedModuleAccess?: Array<{ product: string; subModules: string[] }> | null
        permissionOverrides?: ClientPermissionOverrides | null
        subscriptionOrgIds?: number[]
      },
    ) => {
      if (!subId) return
      const subIdNum = Number(subId)
      const sub = subscriptions.find((s) => String(s.id) === String(subId))
      setClientSubscription(sub?.name ?? "")
      setClientSubscriptionId(subId)

      const subBinding = bindings.find(
        (b) => b.scopeType === "subscription" && Number(b.scopeId) === subIdNum,
      )
      const hasExistingMembership = Boolean(subBinding)
      setEditOriginalClientSubscriptionId(hasExistingMembership ? subId : "")

      const resolvedClientRole = roleClientToDisplayLabel(subBinding?.roleClient)
      setClientRole(resolvedClientRole)
      const resolvedOverrides = sanitizeClientPermissionOverrides(
        resolvedClientRole,
        options?.permissionOverrides ?? createDefaultClientPermissionOverrides(resolvedClientRole),
      )
      setClientPermissionOverrides(resolvedOverrides)
      setSubscriptionScopeById((prev) => ({
        ...prev,
        [String(subId)]: {
          selectedOrgIds: prev[String(subId)]?.selectedOrgIds ?? [],
          moduleBindings: prev[String(subId)]?.moduleBindings ?? {},
          role: resolvedClientRole,
          permissionOverrides: resolvedOverrides,
        },
      }))

      pendingAssignedModuleAccessRef.current =
        options?.assignedModuleAccess && options.assignedModuleAccess.length > 0
          ? options.assignedModuleAccess
          : null

      if (options?.subscriptionOrgIds) {
        const orgIdsFromBindings = resolveOrgIdsFromBindingsForSubscription(
          bindings,
          options.subscriptionOrgIds,
        )
        preserveScopeSelectionOnNextFetchRef.current = true
        pendingOrgResolutionFromBindingsRef.current = false
        setSelectedOrgIds(orgIdsFromBindings)
      } else {
        pendingOrgResolutionFromBindingsRef.current = true
        preserveScopeSelectionOnNextFetchRef.current = true
      }
    },
    [roleClientToDisplayLabel, subscriptions],
  )

  const persistSubscriptionScopeDraft = useCallback(
    (subscriptionId: string | number | null | undefined) => {
      if (subscriptionId == null || subscriptionId === "") return
      const key = String(subscriptionId)
      setSubscriptionScopeById((prev) => ({
        ...prev,
        [key]: {
          selectedOrgIds: [...selectedOrgIds],
          moduleBindings: { ...moduleBindings },
          role: clientRole,
          permissionOverrides: sanitizeClientPermissionOverrides(clientRole, clientPermissionOverrides),
          assignedModuleAccess: prev[key]?.assignedModuleAccess,
          modulesHydrated: prev[key]?.modulesHydrated === true || Object.keys(moduleBindings).length > 0,
        },
      }))
      subscriptionScopeMetaRef.current[key] = {
        orgNumericIds: [...subscriptionOrgNumericIds],
        domains: [...subscriptionDomains],
      }
    },
    [
      clientPermissionOverrides,
      clientRole,
      moduleBindings,
      selectedOrgIds,
      subscriptionDomains,
      subscriptionOrgNumericIds,
    ],
  )

  const activateClientSubscriptionContext = useCallback(
    (
      subId: string | number,
      options?: {
        bindings?: Array<{ scopeType: string; scopeId: number; roleClient?: string }>
        permissionOverrides?: ClientPermissionOverrides | null
        assignedModuleAccess?: Array<{ product: string; subModules: string[] }> | null
      },
    ) => {
      if (!subId) return
      const key = String(subId)
      if (String(clientSubscriptionId) === key) return

      let nextDrafts = subscriptionScopeById
      if (clientSubscriptionId) {
        const fromKey = String(clientSubscriptionId)
        nextDrafts = {
          ...subscriptionScopeById,
          [fromKey]: {
            selectedOrgIds: [...selectedOrgIds],
            moduleBindings: { ...moduleBindings },
            role: clientRole,
            permissionOverrides: sanitizeClientPermissionOverrides(
              clientRole,
              clientPermissionOverrides,
            ),
            assignedModuleAccess: subscriptionScopeById[fromKey]?.assignedModuleAccess,
            modulesHydrated:
              subscriptionScopeById[fromKey]?.modulesHydrated === true ||
              Object.keys(moduleBindings).length > 0,
          },
        }
        setSubscriptionScopeById(nextDrafts)
        subscriptionScopeMetaRef.current[fromKey] = {
          orgNumericIds: [...subscriptionOrgNumericIds],
          domains: [...subscriptionDomains],
        }
      }

      const cached = nextDrafts[key]
      const bindings = options?.bindings ?? editUserBindingsRef.current
      const subIdNum = Number(subId)
      const subBinding = bindings.find(
        (b) => b.scopeType === "subscription" && Number(b.scopeId) === subIdNum,
      ) as
        | {
            scopeType: string
            scopeId: number
            roleClient?: string
            clientPermissionOverrides?: ClientPermissionOverrides | null
            assignedModuleAccess?: Array<{ product: string; subModules: string[] }> | null
            clientAccessConfigured?: boolean
          }
        | undefined
      const bindingRole = roleClientToDisplayLabel(subBinding?.roleClient)
      const resolvedClientRole = cached?.role || bindingRole || "View-Only"
      const resolvedOverrides =
        cached?.permissionOverrides ??
        options?.permissionOverrides ??
        (subBinding?.clientAccessConfigured
          ? subBinding.clientPermissionOverrides
          : null) ??
        createDefaultClientPermissionOverrides(resolvedClientRole)

      const sub = subscriptions.find((s) => String(s.id) === String(subId))
      setClientSubscription(sub?.name ?? "")
      setClientSubscriptionId(subId)

      if (isEditMode) {
        setEditOriginalClientSubscriptionId(subBinding ? subId : "")
        setClientRole(resolvedClientRole)
        setClientPermissionOverrides(
          sanitizeClientPermissionOverrides(resolvedClientRole, resolvedOverrides),
        )
        const modulesForPending =
          options?.assignedModuleAccess !== undefined
            ? options.assignedModuleAccess
            : cached?.assignedModuleAccess !== undefined
              ? cached.assignedModuleAccess
              : subBinding?.clientAccessConfigured
                ? subBinding.assignedModuleAccess
                : null
        pendingAssignedModuleAccessRef.current =
          modulesForPending && modulesForPending.length > 0
            ? modulesForPending
            : modulesForPending && modulesForPending.length === 0
              ? []
              : null
      }

      // Prefill seeds empty drafts for every membership. Only reuse a draft after
      // that subscription's organizations have been loaded at least once.
      const isHydrated = subscriptionScopeHydratedRef.current.has(key)
      const cachedModuleBindings = cached?.moduleBindings
      const hasCachedModuleBindings =
        cachedModuleBindings != null && Object.keys(cachedModuleBindings).length > 0

      if (cached && isHydrated) {
        preserveScopeSelectionOnNextFetchRef.current = true
        pendingOrgResolutionFromBindingsRef.current = false
        pendingModuleBindingsRef.current = hasCachedModuleBindings ? cachedModuleBindings : null
        setSelectedOrgIds(cached.selectedOrgIds)
      } else if (isEditMode) {
        pendingModuleBindingsRef.current = hasCachedModuleBindings ? cachedModuleBindings! : null
        pendingOrgResolutionFromBindingsRef.current = true
        preserveScopeSelectionOnNextFetchRef.current = true
      } else {
        pendingModuleBindingsRef.current = null
        pendingOrgResolutionFromBindingsRef.current = false
        preserveScopeSelectionOnNextFetchRef.current = false
        setSelectedOrgIds([])
      }
    },
    [
      clientPermissionOverrides,
      clientRole,
      clientSubscriptionId,
      isEditMode,
      moduleBindings,
      roleClientToDisplayLabel,
      selectedOrgIds,
      subscriptionDomains,
      subscriptionOrgNumericIds,
      subscriptionScopeById,
      subscriptions,
    ],
  )

  const editingUserMemberships = useMemo(() => {
    const memberships = editingUser?.subscriptionMemberships ?? []
    if (memberships.length > 0) return memberships
    return editingUser?.scopeId != null ? [{ scopeId: Number(editingUser.scopeId) }] : []
  }, [editingUser])

  const selectedClientSubscriptionIds = useMemo(() => {
    if (clientSelectedSubscriptionIds.length > 0) return clientSelectedSubscriptionIds
    return clientSubscriptionId ? [clientSubscriptionId] : []
  }, [clientSelectedSubscriptionIds, clientSubscriptionId])

  const editNewSubscriptionIds = useMemo(() => {
    if (!isEditMode) return []
    const existing = new Set(editingUserMemberships.map((m) => String(m.scopeId)))
    return selectedClientSubscriptionIds.filter((id) => !existing.has(String(id)))
  }, [editingUserMemberships, isEditMode, selectedClientSubscriptionIds])

  const editRemovedSubscriptionIds = useMemo(() => {
    if (!isEditMode) return [] as Array<string | number>
    const selected = new Set(selectedClientSubscriptionIds.map((id) => String(id)))
    return editingUserMemberships
      .map((m) => m.scopeId)
      .filter((scopeId) => !selected.has(String(scopeId)))
  }, [editingUserMemberships, isEditMode, selectedClientSubscriptionIds])

  const selectionSeatsRemaining = useMemo(() => {
    const subscriptionIds = isEditMode ? editNewSubscriptionIds : selectedClientSubscriptionIds
    if (subscriptionIds.length === 0) return isEditMode ? null : null
    const values = subscriptionIds
      .map((id) => subscriptionSeatsById[String(id)])
      .filter((value): value is number => typeof value === "number")
    if (values.length !== subscriptionIds.length) return null
    return Math.min(...values)
  }, [editNewSubscriptionIds, isEditMode, selectedClientSubscriptionIds, subscriptionSeatsById])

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
  // Remaining user_seats credits for the selected subscription(s) (from /credits/balances).
  const seatsRemaining = selectionSeatsRemaining ?? 0
  const seatAvailable = isEditMode
    ? editNewSubscriptionIds.length === 0 ||
      (selectionSeatsRemaining != null && selectionSeatsRemaining > 0)
    : selectionSeatsRemaining != null && selectionSeatsRemaining > 0
  const clientInviteExceedsSeats =
    !isEditMode &&
    userType === "client" &&
    selectionSeatsRemaining != null &&
    clientDrafts.length > selectionSeatsRemaining
  const maxClientDraftRows = useMemo(() => {
    if (isEditMode || userType !== "client") return undefined
    const remaining = selectionSeatsRemaining
    if (remaining == null) return undefined
    return Math.max(1, remaining)
  }, [isEditMode, userType, selectionSeatsRemaining])
  const clientRequiresNewSeat = useMemo(() => {
    if (!isEditMode) return false
    return editNewSubscriptionIds.length > 0
  }, [editNewSubscriptionIds.length, isEditMode])
  const clientSeatAssignmentBlocked =
    !seatAvailable &&
    (isEditMode ? editNewSubscriptionIds.length > 0 : selectedClientSubscriptionIds.length > 0)

  const userBelongsToActiveSubscription = useCallback(
    (u: User) => {
      if (!isClientView || clientActiveSubscriptionId == null) return true
      const memberships = u.subscriptionMemberships ?? []
      if (memberships.length > 0) {
        return memberships.some((m) => String(m.scopeId) === String(clientActiveSubscriptionId))
      }
      return u.scopeId != null && String(u.scopeId) === String(clientActiveSubscriptionId)
    },
    [clientActiveSubscriptionId, isClientView],
  )

  // For client users: show users in the active subscription context.
  const users = useMemo(() => {
    const scoped = isClientView
      ? allUsers.filter(userBelongsToActiveSubscription)
      : allUsers
    if (isClientByRole) return scoped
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
  }, [allUsers, activeTab, isClientByRole, isClientView, userBelongsToActiveSubscription])

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return users.filter((user) => {
      const name = user.name || ''
      const email = user.email || ''
      const matchesQuery =
        !query || email.toLowerCase().includes(query) || name.toLowerCase().includes(query)
      const roleLabel = getRoleDisplayLabel(user.role)
      const matchesRole =
        roleFilter === "All" || roleLabel.toLowerCase() === roleFilter.toLowerCase()
      const matchesStatus = matchesStatusFilter(
        user.status,
        statusFilter,
        user.statusRaw,
        user.inviteAccepted,
      )
      const mfaEnforced = Boolean(user.mfa ?? user.isTotpEnabled)
      const matchesMfa =
        mfaFilter === "All" ||
        (mfaFilter === "Enforced" && mfaEnforced) ||
        (mfaFilter === "Optional" && !mfaEnforced)
      return matchesQuery && matchesRole && matchesStatus && matchesMfa
    })
  }, [users, roleFilter, searchQuery, statusFilter, mfaFilter])

  const internalStepsForActor = useMemo(
    () => (canAssignRoles ? internalSteps : ["User Information", "Review"]),
    [canAssignRoles],
  )
  const clientStepsForActor = useMemo(
    () => (canAssignRoles ? clientSteps : ["User Information", "Access & Subscription", "Review"]),
    [canAssignRoles],
  )
  const steps = userType === "client" ? clientStepsForActor : internalStepsForActor

  const internalPermissionsStepDescription = useMemo(() => {
    if (isEditMode) return getPermissionsStepDescription([internalRole])
    if (internalDrafts.length === 0) return getPermissionsStepDescription(["Security Analyst"])
    return getPermissionsStepDescription(internalDrafts.map((d) => d.role))
  }, [isEditMode, internalRole, internalDrafts])

  const clientPermissionsStepDescription = useMemo(() => {
    if (isEditMode) return getClientPermissionsStepDescription([clientRole])
    if (clientDrafts.length === 0) return getClientPermissionsStepDescription(["View-Only"])
    return getClientPermissionsStepDescription(clientDrafts.map((d) => d.role))
  }, [isEditMode, clientRole, clientDrafts])

  const resetWizard = () => {
    editPrefillUserRef.current = null
    editUserBindingsRef.current = []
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
    setClientSelectedSubscriptionIds(firstSub?.id ? [firstSub.id] : [])
    setSubscriptionSeatsById({})
    setSubscriptionScopeById({})
    subscriptionScopeMetaRef.current = {}
    subscriptionScopeHydratedRef.current = new Set()
    pendingModuleBindingsRef.current = null
    pendingOrgResolutionFromBindingsRef.current = false
    setInternalSubscription("")
    setInternalSubscriptionId("")
    // Reset scope selections and module access
    setSelectedOrgIds([])
    setSubscriptionDetails(null)
    setSubscriptionOrgs([])
    setSubscriptionDomains([])
    setModuleBindings({})
    setClientDrafts([createWizardUserDraft("View-Only", "client")])
    setClientRole("View-Only")
    setClientPermissionOverrides(createDefaultClientPermissionOverrides("View-Only"))
    setInternalDrafts([createWizardUserDraft("Security Analyst")])
    setClientEmail("")
    setClientFullName("")
    setClientPhoneCountryCode(DEFAULT_PHONE_COUNTRY_CODE)
    setClientPhoneNumber("")
    setClientDesignation("")
    setInternalEmail("")
    setInternalName("")
    setInternalPhoneCountryCode(DEFAULT_PHONE_COUNTRY_CODE)
    setInternalPhoneNumber("")
    setInternalPosition("")
    setEditEmailOtpEnabled(false)
    setInitialEditEmailOtpEnabled(false)
    setCreateClientEmailOtpEnabled(false)
    setInternalRole("Security Analyst")
    setInternalPermissionOverrides(createDefaultPermissionOverrides("Security Analyst"))
    setIsBulkCreating(false)
    setEditOriginalClientSubscriptionId("")
  }

  const handleInternalRoleChange = useCallback((role: string) => {
    setInternalRole(role)
    setInternalPermissionOverrides(createDefaultPermissionOverrides(role))
  }, [])

  const handleInternalDraftRoleChange = useCallback((draftId: string, role: string) => {
    setInternalDrafts((prev) =>
      prev.map((d) =>
        d.id === draftId
          ? { ...d, role, permissionOverrides: createDefaultPermissionOverrides(role) }
          : d,
      ),
    )
  }, [])

  const handleClientPermissionOverridesChange = useCallback(
    (overrides: ClientPermissionOverrides) => {
      setClientPermissionOverrides(overrides)
      if (clientSubscriptionId == null || clientSubscriptionId === "") return
      const key = String(clientSubscriptionId)
      setSubscriptionScopeById((prev) => ({
        ...prev,
        [key]: {
          selectedOrgIds: prev[key]?.selectedOrgIds ?? [...selectedOrgIds],
          moduleBindings: prev[key]?.moduleBindings ?? { ...moduleBindings },
          role: clientRole,
          permissionOverrides: sanitizeClientPermissionOverrides(clientRole, overrides),
          assignedModuleAccess: prev[key]?.assignedModuleAccess,
          modulesHydrated: prev[key]?.modulesHydrated,
        },
      }))
    },
    [clientRole, clientSubscriptionId, moduleBindings, selectedOrgIds],
  )

  const handleClientRoleChange = useCallback(
    (role: string) => {
      const overrides = createDefaultClientPermissionOverrides(role)
      setClientRole(role)
      setClientPermissionOverrides(overrides)
      const apiRole = CLIENT_ROLE_MAP[role] || "client_view_only"
      const targetIds =
        selectedClientSubscriptionIds.length > 0
          ? selectedClientSubscriptionIds
          : clientSubscriptionId != null && clientSubscriptionId !== ""
            ? [clientSubscriptionId]
            : []
      if (targetIds.length > 0) {
        setSubscriptionScopeById((prev) => {
          const next = { ...prev }
          for (const rawId of targetIds) {
            const key = String(rawId)
            next[key] = {
              selectedOrgIds: next[key]?.selectedOrgIds ?? (String(rawId) === String(clientSubscriptionId) ? [...selectedOrgIds] : []),
              moduleBindings:
                next[key]?.moduleBindings ??
                (String(rawId) === String(clientSubscriptionId) ? { ...moduleBindings } : {}),
              role,
              permissionOverrides: overrides,
              assignedModuleAccess: next[key]?.assignedModuleAccess,
              modulesHydrated: next[key]?.modulesHydrated,
            }
          }
          return next
        })
        editUserBindingsRef.current = editUserBindingsRef.current.map((b) =>
          b.scopeType === "subscription" &&
          targetIds.some((id) => String(id) === String(b.scopeId))
            ? { ...b, roleClient: apiRole }
            : b,
        )
      }
    },
    [
      clientSubscriptionId,
      moduleBindings,
      selectedClientSubscriptionIds,
      selectedOrgIds,
    ],
  )

  const handleClientDraftRoleChange = useCallback((draftId: string, role: string) => {
    setClientDrafts((prev) =>
      prev.map((d) =>
        d.id === draftId
          ? { ...d, role, permissionOverrides: createDefaultClientPermissionOverrides(role) }
          : d,
      ),
    )
  }, [])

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
    
    const requestKey = String(subscriptionId)
    latestSubscriptionDetailsIdRef.current = requestKey
    const preserveScopeSelection = preserveScopeSelectionOnNextFetchRef.current
    preserveScopeSelectionOnNextFetchRef.current = false
    setIsLoadingSubscriptionDetails(true)

    try {
      const response = await apiClient.get(`/subscriptions/${subscriptionId}`)

      if (latestSubscriptionDetailsIdRef.current !== requestKey) {
        return
      }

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
          const allOrgIds = normalizeOrganizationIdsList(
            orgs.map((o) => resolveOrganizationNumericId(o as Record<string, unknown>)),
          )
          subscriptionScopeMetaRef.current[requestKey] = {
            orgNumericIds: allOrgIds,
            domains: flatDomains,
          }
          subscriptionScopeHydratedRef.current.add(requestKey)

          if (pendingOrgResolutionFromBindingsRef.current) {
            pendingOrgResolutionFromBindingsRef.current = false
            const orgIdsFromBindings = resolveOrgIdsFromBindingsForSubscription(
              editUserBindingsRef.current,
              allOrgIds,
            )
            setSelectedOrgIds(orgIdsFromBindings)
            setSubscriptionScopeById((prev) => ({
              ...prev,
              [requestKey]: {
                selectedOrgIds: [...orgIdsFromBindings],
                moduleBindings: prev[requestKey]?.moduleBindings ?? {},
                role: prev[requestKey]?.role,
                permissionOverrides: prev[requestKey]?.permissionOverrides,
              },
            }))
            preserveScopeSelectionOnNextFetchRef.current = true
          }

          const resolvedOrgsFromBindings = preserveScopeSelection
          let domainsHydratedFromSubscriptionOrgs = false
          if (flatDomains.length > 0) {
            setSubscriptionDomains(flatDomains)
            if (!resolvedOrgsFromBindings) {
              setSelectedOrgIds(allOrgIds)
            }
            domainsHydratedFromSubscriptionOrgs = true
          } else {
            setSubscriptionDomains([])
            if (!resolvedOrgsFromBindings) {
              setSelectedOrgIds(allOrgIds)
            }
          }

          if (!domainsHydratedFromSubscriptionOrgs && sub.organization?.rawData) {
            const domainsFromRawData = extractDomainsFromRawData(sub.organization.rawData)
            if (domainsFromRawData.length > 0) {
              const domains = domainsFromRawData.map((domain: string) => ({
                domain,
                name: domain,
              }))
              setSubscriptionDomains(domains)
              if (!preserveScopeSelection) {
                setSelectedOrgIds(allOrgIds)
              }
              subscriptionScopeMetaRef.current[requestKey] = {
                orgNumericIds: allOrgIds,
                domains,
              }
            }
          }

          // Set module bindings to only the modules enabled on this subscription (replace, do not merge)
          if (pendingModuleBindingsRef.current) {
            const pendingBindings = pendingModuleBindingsRef.current
            pendingModuleBindingsRef.current = null
            setModuleBindings(pendingBindings)
            setSubscriptionScopeById((prev) => ({
              ...prev,
              [requestKey]: {
                selectedOrgIds: prev[requestKey]?.selectedOrgIds ?? [],
                moduleBindings: { ...pendingBindings },
                role: prev[requestKey]?.role,
                permissionOverrides: prev[requestKey]?.permissionOverrides,
                assignedModuleAccess: prev[requestKey]?.assignedModuleAccess,
                modulesHydrated: true,
              },
            }))
          } else if (sub.moduleAccesses && Array.isArray(sub.moduleAccesses) && sub.moduleAccesses.length > 0) {
            const newModuleBindings: Record<string, boolean> = {}
            sub.moduleAccesses.forEach((ma: any) => {
              if (ma.subModules && Array.isArray(ma.subModules)) {
                ma.subModules.forEach((module: string) => {
                  const key = module.includes('/') ? module : `${ma.product}/${module}`
                  newModuleBindings[key] = true
                })
              }
            })
            const assignedModules = pendingAssignedModuleAccessRef.current
            if (assignedModules && assignedModules.length > 0) {
              const allowedKeys = new Set<string>()
              for (const entry of assignedModules) {
                for (const subModule of entry.subModules ?? []) {
                  allowedKeys.add(`${entry.product}/${subModule}`)
                }
              }
              for (const key of Object.keys(newModuleBindings)) {
                newModuleBindings[key] = allowedKeys.has(key)
              }
            } else if (assignedModules && assignedModules.length === 0) {
              for (const key of Object.keys(newModuleBindings)) {
                newModuleBindings[key] = false
              }
            }
            pendingAssignedModuleAccessRef.current = null
            setModuleBindings(newModuleBindings)
            setSubscriptionScopeById((prev) => ({
              ...prev,
              [requestKey]: {
                selectedOrgIds: prev[requestKey]?.selectedOrgIds ?? [],
                moduleBindings: newModuleBindings,
                role: prev[requestKey]?.role,
                permissionOverrides: prev[requestKey]?.permissionOverrides,
                assignedModuleAccess: prev[requestKey]?.assignedModuleAccess,
                modulesHydrated: true,
              },
            }))
          } else {
            pendingAssignedModuleAccessRef.current = null
            setModuleBindings({})
          }
        }
      }
    } catch (err: any) {
      if (latestSubscriptionDetailsIdRef.current !== requestKey) {
        return
      }
      console.error('Failed to fetch subscription details:', err)
      setSubscriptionDetails(null)
      setSubscriptionOrgs([])
      setSubscriptionDomains([])
      setModuleBindings({})
    } finally {
      if (latestSubscriptionDetailsIdRef.current === requestKey) {
        setIsLoadingSubscriptionDetails(false)
      }
    }
  }, [])

  // Load subscription payload (includes linked organizations); used for org/domain scope for client and internal invites
  useEffect(() => {
    if (isEditMode && isLoadingEditPrefill) return
    const subscriptionId =
      userType === "client" ? clientSubscriptionId : userType === "internal" ? internalSubscriptionId : null
    if (subscriptionId) {
      fetchSubscriptionDetails(subscriptionId)
    } else {
      setSubscriptionDetails(null)
      setSubscriptionOrgs([])
      setSubscriptionDomains([])
      if (!isEditMode || !isLoadingEditPrefill) {
        setSelectedOrgIds([])
        setModuleBindings({})
      }
    }
  }, [
    userType,
    clientSubscriptionId,
    internalSubscriptionId,
    fetchSubscriptionDetails,
    isEditMode,
    isLoadingEditPrefill,
  ])

  // Fetch user seats balance for selected subscription(s)
  useEffect(() => {
    if (isEditMode && isLoadingEditPrefill) return
    if (userType !== "client") {
      setUserSeatsBalance(null)
      setSubscriptionSeatsById({})
      return
    }

    const subscriptionIds = selectedClientSubscriptionIds

    if (subscriptionIds.length === 0) {
      setUserSeatsBalance(null)
      setSubscriptionSeatsById({})
      return
    }

    let cancelled = false
    setIsLoadingSeatsBalance(true)
    void (async () => {
      const nextBalances: Record<string, number> = {}
      for (const rawId of subscriptionIds) {
        const key = String(rawId)
        try {
          const response = await apiClient.get(`/subscriptions/${rawId}/credits/balances`)
          if (response.error || !response.data) continue
          const balances = Array.isArray(response.data) ? response.data : []
          const userSeatsEntry = balances.find(
            (b: { creditType?: string }) => (b.creditType ?? "").toLowerCase() === "user_seats",
          )
          const remaining = userSeatsEntry?.remaining ?? userSeatsEntry?.balance
          if (typeof remaining === "number") {
            nextBalances[key] = remaining
          }
        } catch {
          // skip failed subscription balance fetch
        }
      }
      if (cancelled) return
      setSubscriptionSeatsById(nextBalances)
      if (isEditMode) {
        const newValues = editNewSubscriptionIds
          .map((id) => nextBalances[String(id)])
          .filter((value): value is number => typeof value === "number")
        setUserSeatsBalance(
          editNewSubscriptionIds.length > 0 && newValues.length === editNewSubscriptionIds.length
            ? Math.min(...newValues)
            : null,
        )
      } else {
        const values = Object.values(nextBalances)
        setUserSeatsBalance(values.length > 0 ? Math.min(...values) : null)
      }
      setIsLoadingSeatsBalance(false)
    })()

    return () => {
      cancelled = true
    }
  }, [
    clientSubscriptionId,
    editNewSubscriptionIds,
    isEditMode,
    isLoadingEditPrefill,
    selectedClientSubscriptionIds,
    userType,
  ])

  // Trim invite drafts when seat balance drops (e.g. after subscription change).
  useEffect(() => {
    if (isEditMode || userType !== "client" || userSeatsBalance === null) return
    if (seatsRemaining <= 0) return
    setClientDrafts((prev) => (prev.length > seatsRemaining ? prev.slice(0, seatsRemaining) : prev))
  }, [clientSubscriptionId, isEditMode, seatsRemaining, userSeatsBalance, userType])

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
        const listUser = editPrefillUserRef.current
        const emailOtpEnabled = readEmailOtpEnabled(user)
        setEditEmailOtpEnabled(emailOtpEnabled)
        setInitialEditEmailOtpEnabled(emailOtpEnabled)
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
          const resolvedInternalRole =
            roleInternalToDisplay[rInternal] ??
            (rInternal ? roleInternalToDisplay[rInternal.toLowerCase?.()] : 'Security Analyst') ??
            'Security Analyst'
          setInternalRole(resolvedInternalRole)
          const rawOverrides = user.internalPermissionOverrides as InternalPermissionOverrides | null | undefined
          setInternalPermissionOverrides(sanitizePermissionOverrides(resolvedInternalRole, rawOverrides))
          const subBinding = bindings.find((b) => b.scopeType === 'subscription')
          if (subBinding) {
            const subId = subBinding.scopeId
            const sub = subscriptions.find((s) => String(s.id) === String(subId))
            preserveScopeSelectionOnNextFetchRef.current = true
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
          editUserBindingsRef.current = bindings
          const rawClientOverrides = user.clientPermissionOverrides as ClientPermissionOverrides | null | undefined
          const assignedModuleAccess = user.assignedModuleAccess as
            | Array<{ product: string; subModules: string[] }>
            | null
            | undefined
          const subBindings = bindings.filter((b) => b.scopeType === 'subscription') as Array<{
            scopeType: string
            scopeId: number
            roleClient?: string
            clientPermissionOverrides?: ClientPermissionOverrides | null
            assignedModuleAccess?: Array<{ product: string; subModules: string[] }> | null
            clientAccessConfigured?: boolean
          }>
          setClientSelectedSubscriptionIds(subBindings.map((b) => b.scopeId))
          setEditingUser((prev) =>
            prev
              ? {
                  ...prev,
                  subscriptionMemberships: subBindings.map((b) => ({
                    scopeId: b.scopeId,
                    roleClient: b.roleClient,
                  })),
                  scopeId:
                    preferredScopeIdFromBindings(
                      subBindings,
                      listUser?.scopeId,
                      clientActiveSubscriptionId,
                    ) ?? undefined,
                }
              : prev,
          )
          const preferredScopeId = preferredScopeIdFromBindings(
            subBindings,
            listUser?.scopeId,
            clientActiveSubscriptionId,
          )
          const subscriptionScopeId = preferredScopeId ?? listUser?.scopeId ?? null
          // Seed per-subscription role drafts from bindings so edits survive badge switches.
          const initialDrafts: Record<string, ClientSubscriptionScopeDraft> = {}
          for (const binding of subBindings) {
            const displayRole = roleClientToDisplayLabel(binding.roleClient)
            const bindingConfigured = binding.clientAccessConfigured === true
            // Prefer binding-scoped overrides once configured; otherwise fall back to legacy user-level.
            // When configured as Admin, overrides are intentionally null.
            const overridesForSub = bindingConfigured
              ? binding.clientPermissionOverrides
              : (binding.clientPermissionOverrides ?? rawClientOverrides)
            const modulesForSub = bindingConfigured
              ? binding.assignedModuleAccess
              : (binding.assignedModuleAccess ?? assignedModuleAccess)
            initialDrafts[String(binding.scopeId)] = {
              selectedOrgIds: [],
              moduleBindings: {},
              role: displayRole,
              permissionOverrides: sanitizeClientPermissionOverrides(
                displayRole,
                overridesForSub,
              ),
              assignedModuleAccess: Array.isArray(modulesForSub) ? modulesForSub : modulesForSub ?? null,
              modulesHydrated: false,
            }
          }
          setSubscriptionScopeById(initialDrafts)
          if (subscriptionScopeId != null) {
            const subBinding =
              subBindings.find((b) => b.scopeId === subscriptionScopeId) ?? subBindings[0]
            const draft = initialDrafts[String(subscriptionScopeId)]
            const resolvedClientRole = roleClientToDisplayLabel(subBinding?.roleClient) ||
              (listUser?.role === 'View-Only' || listUser?.role === 'Custom' || listUser?.role === 'Admin'
                ? listUser.role
                : 'View-Only')
            applyClientEditSubscriptionContext(subscriptionScopeId, bindings, {
              assignedModuleAccess: draft?.assignedModuleAccess ?? null,
              permissionOverrides: draft?.permissionOverrides ?? sanitizeClientPermissionOverrides(
                resolvedClientRole,
                rawClientOverrides,
              ),
            })
          } else {
            preserveScopeSelectionOnNextFetchRef.current = false
            setEditOriginalClientSubscriptionId('')
            setClientSubscriptionId('')
            setClientSubscription('')
            setClientSelectedSubscriptionIds([])
            setSelectedOrgIds([])
            setClientRole('View-Only')
            setClientPermissionOverrides(createDefaultClientPermissionOverrides('View-Only'))
            pendingAssignedModuleAccessRef.current = null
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
    // Only re-run when opening edit for a user; names/options can resolve lazily.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCreateOpen, editingUser?.id])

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
                name:
                  full.firstname && full.lastname
                    ? `${full.firstname} ${full.lastname}`
                    : full.firstname || full.lastname || prev.name,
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
    if (isInternalSuperAdminUser(userToDelete) && !canManageSuperAdminAccounts) {
      toast.error("You do not have permission to manage Super Admin accounts")
      return
    }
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
    if (!canManageUserActivationRow(userToDisable)) {
      toast.error("You do not have permission to disable or enable users")
      return
    }
    if (isInternalSuperAdminUser(userToDisable) && !canManageSuperAdminAccounts) {
      toast.error("You do not have permission to manage Super Admin accounts")
      return
    }
    const userId = typeof rawId === "number" ? rawId : Number(rawId)
    if (Number.isNaN(userId) || userId <= 0) {
      setDisableUserError("Invalid user id")
      return
    }
    setIsDisablingUser(true)
    setDisableUserError(null)
    try {
      const isReEnableAction = isDeactivatedUser(userToDisable)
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
  const isDeactivatedUser = (user?: User | null) =>
    isUserStatusDeactivated(getUserStatusLower(user) || formatUserStatusDisplay(user?.status, user?.inviteAccepted))

  const passesUserRowSuperAdminGuard = useCallback(
    (user: User) =>
      !isInternalSuperAdminUser(user) || hasInternalPermission("manage_super_admin_accounts"),
    [hasInternalPermission],
  )

  const isValidUserRow = useCallback(
    (user: User) =>
      user.id != null && !Number.isNaN(Number(user.id)) && Number(user.id) > 0,
    [],
  )

  const canEditUserRow = useCallback(
    (user: User) => {
      if (!isValidUserRow(user) || !passesUserRowSuperAdminGuard(user)) return false
      const userTypeLower = String(user.userType ?? user.type ?? "").toLowerCase()
      const isInternalTarget = userTypeLower.includes("internal")
      if (isInternalActor) {
        if (isInternalTarget) {
          return hasInternalPermission("assign_modify_roles")
        }
        return hasInternalPermission("manage_client_users")
      }
      return (
        hasClientPermission("assign_modify_roles") ||
        hasClientPermission("configure_custom_view_only_access")
      )
    },
    [
      hasClientPermission,
      hasInternalPermission,
      isInternalActor,
      isValidUserRow,
      passesUserRowSuperAdminGuard,
    ],
  )

  const isInvitedUser = (user?: User | null) => {
    const display =
      user?.status?.trim() ||
      formatUserStatusDisplay(user?.status, user?.inviteAccepted)
    return isUserStatusInvited(display)
  }

  const canManageUserActivationRow = useCallback(
    (user: User) => {
      if (!isValidUserRow(user) || !passesUserRowSuperAdminGuard(user)) return false
      if (isInternalActor) {
        return hasInternalPermission("disable_deactivate_users")
      }
      return hasClientPermission("disable_deactivate_users")
    },
    [
      hasClientPermission,
      hasInternalPermission,
      isInternalActor,
      isValidUserRow,
      passesUserRowSuperAdminGuard,
    ],
  )

  const canDisableUserRow = useCallback(
    (user: User) =>
      canManageUserActivationRow(user) && !isDeactivatedUser(user) && !isInvitedUser(user),
    [canManageUserActivationRow, isDeactivatedUser],
  )

  const canEnableUserRow = useCallback(
    (user: User) => canManageUserActivationRow(user) && isDeactivatedUser(user),
    [canManageUserActivationRow, isDeactivatedUser],
  )

  const canResendInviteUserRow = useCallback(
    (user: User) => {
      if (!isValidUserRow(user) || !passesUserRowSuperAdminGuard(user)) return false
      const userTypeLower = String(user.userType ?? user.type ?? "").toLowerCase()
      const isInternalTarget = userTypeLower.includes("internal")
      if (isInternalActor) {
        if (isInternalTarget) {
          return hasInternalPermission("invite_users")
        }
        return hasInternalPermission("manage_client_users")
      }
      return hasClientPermission("invite_users")
    },
    [
      hasClientPermission,
      hasInternalPermission,
      isInternalActor,
      isValidUserRow,
      passesUserRowSuperAdminGuard,
    ],
  )

  const resendInvitationFallback = useCallback(
    async (user: User, frontendBaseUrl?: string) => {
      const email = user.email?.trim()
      if (!email) {
        return { error: "User email is required to resend invitation" }
      }
      const ut = String(user.userType ?? user.type ?? "").toLowerCase()
      const isInternal = ut.includes("internal")

      if (isInternal) {
        const roleInternal =
          INTERNAL_ROLE_MAP[user.role ?? ""] ??
          (user.role === "Trainee"
            ? "internal_trainee"
            : user.role === "Super Admin"
              ? "internal_super_admin"
              : "internal_security_analyst")
        return apiClient.post(
          "/invites/send",
          {
            email,
            userType: "internal",
            userRole: roleInternal,
            firstname: user.firstname,
            lastname: user.lastname,
            position: user.position,
            phoneCountryCode: user.phoneCountryCode,
            phoneNumber: user.phoneNumber,
            phone: user.phone,
          },
          undefined,
          true,
        )
      }

      const subscriptionId = user.scopeId
      if (subscriptionId == null) {
        return {
          error:
            "Cannot resend invitation: subscription is unknown. Deploy the latest backend or re-invite from the subscription.",
        }
      }
      const roleKey = (["View-Only", "Custom", "Admin"] as const).find((r) => r === user.role) ?? "View-Only"
      const emailSubscriptionIds = Array.from(
        new Set(
          [
            ...(user.subscriptionMemberships ?? []).map((m) => Number(m.scopeId)),
            user.scopeId != null ? Number(user.scopeId) : NaN,
          ].filter((id) => Number.isFinite(id) && id > 0),
        ),
      )
      return apiClient.post(
        `/subscriptions/${subscriptionId}/users/invite`,
        {
          email,
          role: CLIENT_ROLE_MAP[roleKey] || "client_view_only",
          firstname: user.firstname,
          lastname: user.lastname,
          position: user.position,
          phoneCountryCode: user.phoneCountryCode,
          phoneNumber: user.phoneNumber,
          phone: user.phone,
          ...(frontendBaseUrl && { frontendBaseUrl }),
          ...(emailSubscriptionIds.length > 0 ? { emailSubscriptionIds } : {}),
        },
        undefined,
        true,
      )
    },
    [],
  )

  const openResendInviteModal = useCallback((user: User) => {
    setUserToResendInvite(user)
    setResendInviteModalOpen(true)
    setResendInviteError(null)
  }, [])

  const confirmResendInvitation = useCallback(async () => {
    const user = userToResendInvite
    if (!user) return
    const rawId = user.id
    if (rawId == null) {
      setResendInviteError("Invalid user")
      return
    }
    const userId = typeof rawId === "number" ? rawId : Number(rawId)
    if (Number.isNaN(userId) || userId <= 0) {
      setResendInviteError("Invalid user")
      return
    }
    const targetEmail = user.email?.trim()
    if (!targetEmail) {
      setResendInviteError("User email is required to resend invitation")
      return
    }
    setResendingUserId(userId)
    setResendInviteError(null)
    try {
      const frontendBaseUrl = getFrontendBaseUrl()
      let response = await apiClient.post(
        `/users/${userId}/resend-invite`,
        { ...(frontendBaseUrl && { frontendBaseUrl }) },
        undefined,
        true,
      )
      const isResendRouteMissing =
        response.status === 404 ||
        (response.error?.includes("Cannot POST") && response.error?.includes("resend-invite"))
      if (isResendRouteMissing) {
        response = await resendInvitationFallback(user, frontendBaseUrl)
      }
      if (response.error) {
        setResendInviteError(response.error)
        toast.error(response.error)
      } else {
        toast.success("Invitation email sent successfully")
        setResendInviteModalOpen(false)
        setUserToResendInvite(null)
        invalidateUsersCache()
        fetchUsers()
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to resend invitation"
      setResendInviteError(message)
      toast.error(message)
    } finally {
      setResendingUserId(null)
    }
  }, [userToResendInvite, fetchUsers, invalidateUsersCache, resendInvitationFallback])

  const openEditUser = useCallback((user: User) => {
    const memberships = user.subscriptionMemberships ?? []
    const preferredScopeId =
      memberships.find((m) => String(m.scopeId) === String(clientActiveSubscriptionId))?.scopeId ??
      user.scopeId ??
      memberships[0]?.scopeId
    editUserBindingsRef.current = []
    subscriptionScopeMetaRef.current = {}
    subscriptionScopeHydratedRef.current = new Set()
    pendingModuleBindingsRef.current = null
    pendingOrgResolutionFromBindingsRef.current = false
    setSubscriptionScopeById({})
    latestSubscriptionDetailsIdRef.current = null
    preserveScopeSelectionOnNextFetchRef.current = false
    setSubscriptionOrgs([])
    setSubscriptionDomains([])
    setSubscriptionDetails(null)
    setIsLoadingSubscriptionDetails(true)
    setIsLoadingEditPrefill(true)
    setClientSubscription('')
    setClientSubscriptionId('')
    setSelectedOrgIds([])
    setEditOriginalClientSubscriptionId('')
    const enrichedUser: User = {
      ...user,
      scopeId: preferredScopeId ?? user.scopeId,
      subscriptionMemberships:
        memberships.length > 0
          ? memberships
          : user.scopeId != null
            ? [{ scopeId: Number(user.scopeId) }]
            : [],
    }
    editPrefillUserRef.current = enrichedUser
    setEditingUser(enrichedUser)
    setUserType((user.type ?? "").toString().toLowerCase().includes("internal") ? "internal" : "client")
    setStepIndex(0)
    setIsCreateOpen(true)
  }, [clientActiveSubscriptionId])

  const openCreateUser = useCallback(() => {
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
      setClientSelectedSubscriptionIds(firstSub?.id ? [firstSub.id] : [])
    }
  }, [activeTab, isClientByRole, subscriptions])

  const renderUserTableActions = useCallback(
    (user: User) => {
      const menu = getUserRowMenuState(user)
      const userId = Number(user.id)
      return (
        <UserTableActions
          user={user}
          canEditUser={canEditUserRow(user)}
          canDisableUser={canDisableUserRow(user)}
          canEnableUser={canEnableUserRow(user)}
          onView={() => openViewUserModal(user)}
          onEdit={() => openEditUser(user)}
          onToggleDisable={() => openDisableUserModal(user)}
          showResendInvite={canResendInviteUserRow(user) && menu.showResendInvite}
          onResendInvite={() => openResendInviteModal(user)}
          resendInviteLoading={resendingUserId === userId}
        />
      )
    },
    [
      canDisableUserRow,
      canEnableUserRow,
      canEditUserRow,
      canResendInviteUserRow,
      openDisableUserModal,
      openEditUser,
      openResendInviteModal,
      openViewUserModal,
      resendingUserId,
    ],
  )

  const renderUserDataRow = useCallback(
    (user: User) => (
      <TableRow key={user.id || user.email} className="h-16 text-sm">
        <TableCell>
          <UserIdentityCell user={user} />
        </TableCell>
        <TableCell className="text-center">
          <UserRoleBadge role={user.role} />
        </TableCell>
        <TableCell className="text-center text-muted-foreground">
          <div className="mx-auto inline-flex max-w-full flex-col items-center space-y-1">
            <UserSubscriptionNamesDisplay user={user} subscriptions={subscriptions} />
            {user.scopeSummary && user.scopeSummary.trim() && user.scopeSummary !== "N/A" && (
              <p className="text-xs text-muted-foreground">{user.scopeSummary}</p>
            )}
            {user.scopes && user.scopes.length > 0 && (
              <Popover>
                <PopoverTrigger asChild>
                  <button type="button" className="text-xs text-muted-foreground underline-offset-4 hover:underline">
                    View access
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-64">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Access Scope</p>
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
        <TableCell className="text-center">
          <UserStatusBadge
            status={
              user.status?.trim() ||
              formatUserStatusDisplay(user.statusRaw, user.inviteAccepted)
            }
          />
        </TableCell>
        {!isClientByRole && (
          <TableCell className="text-center text-xs text-muted-foreground">
            {user.lastLoginAt
              ? new Date(user.lastLoginAt).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })
              : "—"}
          </TableCell>
        )}
        <TableCell className="text-center">
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            {user.mfa ? "Enforced" : "Optional"}
          </div>
        </TableCell>
        <TableCell className="text-center">
          {renderUserTableActions(user)}
        </TableCell>
      </TableRow>
    ),
    [isClientByRole, renderUserTableActions, subscriptions],
  )

  const buildClientScopeBindingsForSubscription = useCallback(
    (subscriptionId: string | number): Array<{ scopeType: string; scopeId: number }> => {
      const subIdNum = Number(subscriptionId)
      if (!Number.isFinite(subIdNum) || subIdNum <= 0) return []
      const key = String(subscriptionId)
      const meta =
        key === String(clientSubscriptionId)
          ? { orgNumericIds: subscriptionOrgNumericIds, domains: subscriptionDomains }
          : subscriptionScopeMetaRef.current[key]
      if (!meta) {
        return [{ scopeType: "subscription", scopeId: subIdNum }]
      }
      const draft =
        key === String(clientSubscriptionId)
          ? { selectedOrgIds, moduleBindings }
          : subscriptionScopeById[key] ?? {
              selectedOrgIds: meta.orgNumericIds,
              moduleBindings: {},
            }
      return buildScopeBindingsFromDraft(subIdNum, draft, meta)
    },
    [
      clientSubscriptionId,
      moduleBindings,
      selectedOrgIds,
      subscriptionDomains,
      subscriptionOrgNumericIds,
      subscriptionScopeById,
    ],
  )

  const buildClientScopeBindings = useCallback((): Array<{ scopeType: string; scopeId: number }> => {
    if (!clientSubscriptionId) return []
    return buildClientScopeBindingsForSubscription(clientSubscriptionId)
  }, [buildClientScopeBindingsForSubscription, clientSubscriptionId])

  const handleOrganizationScopeToggle = useCallback((orgId: number, checked: boolean) => {
    setSelectedOrgIds((prev) =>
      checked ? (prev.includes(orgId) ? prev : [...prev, orgId]) : prev.filter((id) => id !== orgId),
    )
  }, [])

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

  const getRequestedModulesForSubscription = useCallback(
    (subscriptionId: string | number) => {
      const key = String(subscriptionId)
      const draft =
        key === String(clientSubscriptionId)
          ? { selectedOrgIds, moduleBindings }
          : subscriptionScopeById[key]
      if (!draft) {
        return buildRequestedModulesFromBindings(moduleBindings)
      }
      return buildRequestedModulesFromBindings(draft.moduleBindings)
    },
    [clientSubscriptionId, moduleBindings, selectedOrgIds, subscriptionScopeById],
  )

  const buildAssignedModuleAccessForRole = useCallback(
    (
      displayRole: string,
      overrides: ClientPermissionOverrides,
      modules: Array<{ product: string; subModule: string }>,
    ): Array<{ product: string; subModules: string[] }> | null => {
      const role = CLIENT_ROLE_MAP[displayRole] || "client_view_only"
      if (role === "client_admin") return null
      const sanitized = sanitizeClientPermissionOverrides(displayRole, overrides)
      if (isClientPermissionGranted(role, "access_all_products_subscription", sanitized)) {
        return null
      }
      const perProduct = new Map<string, Set<string>>()
      for (const mod of modules) {
        if (!perProduct.has(mod.product)) perProduct.set(mod.product, new Set())
        perProduct.get(mod.product)!.add(mod.subModule)
      }
      return Array.from(perProduct.entries()).map(([product, subModules]) => ({
        product,
        subModules: [...subModules],
      }))
    },
    [],
  )

  const addClientUserToSubscription = useCallback(
    async (params: {
      userId: number
      subscriptionId: string | number
      role: string
      scopeBindings: Array<{ scopeType: string; scopeId: number }>
      permissionOverrides?: ClientPermissionOverrides
      assignedModuleAccess?: Array<{ product: string; subModules: string[] }> | null
      canAssignRoles: boolean
    }): Promise<{ error?: string }> => {
      const targetSubId = Number(params.subscriptionId)
      const bindingsRes = await apiClient.get<Array<{ id: string; scopeType: string; scopeId: number }>>(
        `/users/${params.userId}/bindings`,
      )
      if (bindingsRes.error) return { error: bindingsRes.error }
      const bindings = Array.isArray(bindingsRes.data) ? bindingsRes.data : []

      if (!bindings.some((b) => b.scopeType === "subscription" && b.scopeId === targetSubId)) {
        const createRes = await apiClient.post(`/users/${params.userId}/bindings`, {
          roleClient: params.role,
          scopeType: "subscription",
          scopeId: targetSubId,
        })
        if (createRes.error) {
          return { error: createRes.error || "Failed to add user to subscription" }
        }
      }

      if (params.canAssignRoles) {
        const roleRes = await apiClient.put(`/subscriptions/${params.subscriptionId}/users/${params.userId}/role`, {
          role: params.role,
          ...(params.role !== "client_admin"
            ? { permissionOverrides: params.permissionOverrides ?? {} }
            : {}),
          assignedModuleAccess: params.assignedModuleAccess,
        })
        if (roleRes.error) return { error: roleRes.error }
      }

      for (const binding of params.scopeBindings.filter((b) => b.scopeType !== "subscription")) {
        if (bindings.some((b) => b.scopeType === binding.scopeType && b.scopeId === binding.scopeId)) {
          continue
        }
        const createRes = await apiClient.post(`/users/${params.userId}/bindings`, {
          roleClient: params.role,
          scopeType: binding.scopeType,
          scopeId: binding.scopeId,
        })
        if (createRes.error) return { error: createRes.error }
      }

      return {}
    },
    [],
  )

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

  const validateClientOrganizationScope = useCallback((): boolean => {
    if (subscriptionOrgNumericIds.length === 0) return true
    if (selectedVisibleOrgIds.length === 0) {
      toast.error("Select at least one organization for this user")
      return false
    }
    return true
  }, [selectedVisibleOrgIds.length, subscriptionOrgNumericIds.length])

  const applyEmailOtpChangeIfNeeded = useCallback(
    async (userId: number) => {
      if (!canManageEmailOtp || editEmailOtpEnabled === initialEditEmailOtpEnabled) {
        return true
      }
      const action = editEmailOtpEnabled ? "enable" : "disable"
      const res = await apiClient.post(`/users/${userId}/email-otp/${action}`, undefined, undefined, true)
      if (res.error) {
        toast.error(res.error)
        return false
      }
      return true
    },
    [canManageEmailOtp, editEmailOtpEnabled, initialEditEmailOtpEnabled],
  )

  const saveClientUserEdit = useCallback(async () => {
    if (!editingUser?.id || selectedClientSubscriptionIds.length === 0) {
      toast.error("Please select at least one subscription")
      return
    }
    if (!clientSubscriptionId) {
      toast.error("Select a subscription to configure access")
      return
    }
    if (!validateClientOrganizationScope()) return
    if (clientRequiresNewSeat && !seatAvailable) {
      toast.error("No available seats in one or more selected subscriptions")
      return
    }
    persistSubscriptionScopeDraft(clientSubscriptionId)
    if (!clientFullName.trim()) {
      toast.error("Full name is required")
      return
    }
    const emailForSave = isClientByRole
      ? String(editingUser.email ?? clientEmail).trim()
      : clientEmail.trim()
    if (!emailForSave) {
      toast.error("Email is required")
      return
    }
    const editUserId = typeof editingUser.id === "number" ? editingUser.id : Number(editingUser.id)
    if (Number.isNaN(editUserId) || editUserId <= 0) {
      toast.error("Invalid user")
      return
    }

    // Snapshot drafts including the currently edited subscription.
    const draftsSnapshot: Record<string, ClientSubscriptionScopeDraft> = {
      ...subscriptionScopeById,
      [String(clientSubscriptionId)]: {
        selectedOrgIds: [...selectedOrgIds],
        moduleBindings: { ...moduleBindings },
        role: clientRole,
        permissionOverrides: sanitizeClientPermissionOverrides(
          clientRole,
          clientPermissionOverrides,
        ),
      },
    }
    subscriptionScopeMetaRef.current[String(clientSubscriptionId)] = {
      orgNumericIds: [...subscriptionOrgNumericIds],
      domains: [...subscriptionDomains],
    }

    const resolveDisplayRoleForSub = (subId: string | number): string => {
      const draftRole = draftsSnapshot[String(subId)]?.role
      if (draftRole) return draftRole
      if (String(subId) === String(clientSubscriptionId)) return clientRole
      const binding = editUserBindingsRef.current.find(
        (b) => b.scopeType === "subscription" && String(b.scopeId) === String(subId),
      )
      return canAssignRoles
        ? roleClientToDisplayLabel(binding?.roleClient) || clientRole
        : getRoleDisplayLabel(editingUser.role) || clientRole
    }

    const { firstname, lastname } = parseFullName(clientFullName)
    setIsSavingEdit(true)
    try {
      const patchRes = await apiClient.patch(`/users/${editUserId}`, {
        firstname,
        lastname,
        ...(isClientByRole ? {} : { email: emailForSave }),
        ...buildPhoneUpdateFields(clientPhoneCountryCode, clientPhoneNumber),
        position: clientDesignation.trim() || null,
        socialProfiles: buildClientSocialProfilesPayload() ?? null,
      })
      if (patchRes.error) {
        toast.error(patchRes.error)
        return
      }

      let bindingsRes = await apiClient.get<
        Array<{ id: string; scopeType: string; scopeId: number; roleClient?: string }>
      >(`/users/${editUserId}/bindings`)
      if (bindingsRes.error) {
        toast.error(bindingsRes.error)
        return
      }
      let bindings = Array.isArray(bindingsRes.data) ? bindingsRes.data : []

      // Remove deselected subscription memberships.
      for (const rawSubId of editRemovedSubscriptionIds) {
        const targetSubId = Number(rawSubId)
        const toDelete = bindings.filter(
          (b) => b.scopeType === "subscription" && Number(b.scopeId) === targetSubId,
        )
        for (const binding of toDelete) {
          const delRes = await apiClient.delete(`/users/bindings/${binding.id}`)
          if (delRes.error) {
            toast.error(delRes.error || "Failed to remove subscription access")
            return
          }
        }
        bindings = bindings.filter((b) => !toDelete.some((d) => d.id === b.id))
      }

      // Add newly selected subscriptions.
      for (const rawSubId of editNewSubscriptionIds) {
        const displayRole = resolveDisplayRoleForSub(rawSubId)
        const role = CLIENT_ROLE_MAP[displayRole] || "client_view_only"
        const permissionOverrides = canAssignRoles
          ? String(rawSubId) === String(clientSubscriptionId)
            ? sanitizeClientPermissionOverrides(displayRole, clientPermissionOverrides)
            : draftsSnapshot[String(rawSubId)]?.permissionOverrides ??
              sanitizeClientPermissionOverrides(displayRole, clientPermissionOverrides)
          : undefined
        const scopeBindings =
          String(rawSubId) === String(clientSubscriptionId)
            ? buildClientScopeBindings()
            : buildClientScopeBindingsForSubscription(rawSubId)
        if (scopeBindings.length === 0) {
          toast.error("Invalid subscription")
          return
        }
        const addRes = await addClientUserToSubscription({
          userId: editUserId,
          subscriptionId: rawSubId,
          role,
          scopeBindings,
          permissionOverrides,
          assignedModuleAccess: canAssignRoles
            ? buildAssignedModuleAccessForRole(
                displayRole,
                permissionOverrides ?? createDefaultClientPermissionOverrides(displayRole),
                getRequestedModulesForSubscription(rawSubId),
              )
            : undefined,
          canAssignRoles,
        })
        if (addRes.error) {
          toast.error(addRes.error)
          return
        }
      }

      // Refresh bindings after adds/removes.
      bindingsRes = await apiClient.get<
        Array<{ id: string; scopeType: string; scopeId: number; roleClient?: string }>
      >(`/users/${editUserId}/bindings`)
      bindings = Array.isArray(bindingsRes.data) ? bindingsRes.data : []

      const existingSelectedIds = selectedClientSubscriptionIds.filter(
        (id) => !editNewSubscriptionIds.some((n) => String(n) === String(id)),
      )

      // Update role + org/domain scope for every remaining existing membership.
      for (const rawSubId of existingSelectedIds) {
        const targetSubId = Number(rawSubId)
        const displayRole = resolveDisplayRoleForSub(rawSubId)
        const role = CLIENT_ROLE_MAP[displayRole] || "client_view_only"
        const permissionOverrides = canAssignRoles
          ? String(rawSubId) === String(clientSubscriptionId)
            ? sanitizeClientPermissionOverrides(displayRole, clientPermissionOverrides)
            : draftsSnapshot[String(rawSubId)]?.permissionOverrides ??
              sanitizeClientPermissionOverrides(displayRole, clientPermissionOverrides)
          : undefined

        if (!bindings.some((b) => b.scopeType === "subscription" && Number(b.scopeId) === targetSubId)) {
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

        if (canAssignRoles) {
          const draft = draftsSnapshot[String(rawSubId)]
          const assignedModuleAccess = buildAssignedModuleAccessForRole(
            displayRole,
            permissionOverrides ?? createDefaultClientPermissionOverrides(displayRole),
            getRequestedModulesForSubscription(rawSubId),
          )
          const modulesHydrated =
            draft?.modulesHydrated === true ||
            Object.keys(draft?.moduleBindings ?? {}).length > 0 ||
            String(rawSubId) === String(clientSubscriptionId)
          const shouldSendModules =
            assignedModuleAccess === null || modulesHydrated
          const roleRes = await apiClient.put(
            `/subscriptions/${rawSubId}/users/${editUserId}/role`,
            {
              role,
              ...(role !== "client_admin" ? { permissionOverrides: permissionOverrides ?? {} } : {}),
              ...(shouldSendModules ? { assignedModuleAccess } : {}),
            },
          )
          if (roleRes.error) {
            toast.error(roleRes.error)
            return
          }
        }

        const meta =
          String(rawSubId) === String(clientSubscriptionId)
            ? { orgNumericIds: subscriptionOrgNumericIds, domains: subscriptionDomains }
            : subscriptionScopeMetaRef.current[String(rawSubId)]
        const currentSubOrgIds = new Set(meta?.orgNumericIds ?? [])
        const currentSubDomainIds = new Set(
          (meta?.domains ?? [])
            .map((d) => resolveDomainNumericId(d as Record<string, unknown>))
            .filter((id): id is number => id != null),
        )
        for (const b of bindings.filter((b) => b.scopeType === "organization" || b.scopeType === "domain")) {
          const shouldRemove =
            (b.scopeType === "organization" && currentSubOrgIds.has(b.scopeId)) ||
            (b.scopeType === "domain" && currentSubDomainIds.has(b.scopeId))
          if (shouldRemove) {
            await apiClient.delete(`/users/bindings/${b.id}`)
          }
        }
        const scopeBindings = buildClientScopeBindingsForSubscription(rawSubId).filter(
          (b) => b.scopeType !== "subscription",
        )
        for (const binding of scopeBindings) {
          await apiClient.post(`/users/${editUserId}/bindings`, {
            roleClient: role,
            scopeType: binding.scopeType,
            scopeId: binding.scopeId,
          })
        }

        // Refresh after each membership update so subsequent deletes see fresh ids.
        bindingsRes = await apiClient.get(`/users/${editUserId}/bindings`)
        bindings = Array.isArray(bindingsRes.data) ? bindingsRes.data : []
      }

      const emailOtpOk = await applyEmailOtpChangeIfNeeded(editUserId)
      if (!emailOtpOk) return
      toast.success(
        editRemovedSubscriptionIds.length > 0 || editNewSubscriptionIds.length > 0
          ? "User subscriptions and access updated successfully"
          : "User updated successfully",
      )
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
    selectedClientSubscriptionIds,
    clientSubscriptionId,
    clientRequiresNewSeat,
    seatAvailable,
    clientRole,
    clientPermissionOverrides,
    clientFullName,
    clientEmail,
    clientPhoneCountryCode,
    clientPhoneNumber,
    clientDesignation,
    buildClientSocialProfilesPayload,
    buildClientScopeBindings,
    buildClientScopeBindingsForSubscription,
    addClientUserToSubscription,
    canAssignRoles,
    isClientByRole,
    validateClientOrganizationScope,
    invalidateUsersCache,
    fetchUsers,
    fetchSubscriptions,
    refetchGlobalData,
    applyEmailOtpChangeIfNeeded,
    subscriptionOrgNumericIds,
    subscriptionDomains,
    subscriptionScopeById,
    selectedOrgIds,
    moduleBindings,
    editNewSubscriptionIds,
    editRemovedSubscriptionIds,
    getRequestedModulesForSubscription,
    persistSubscriptionScopeDraft,
    buildAssignedModuleAccessForRole,
    roleClientToDisplayLabel,
  ])

  const saveInternalUserEdit = useCallback(async () => {
    if (!canAssignRoles) {
      toast.error("You do not have permission to assign or modify roles")
      return
    }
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
    if (
      (isInternalSuperAdminUser(editingUser) || roleInternal === "internal_super_admin") &&
      !canManageSuperAdminAccounts
    ) {
      toast.error("You do not have permission to manage Super Admin accounts")
      return
    }
    const { firstname, lastname } = parseFullName(internalName)
    setIsSavingEdit(true)
    try {
      const patchRes = await apiClient.patch(`/users/${editUserId}`, {
        firstname,
        lastname,
        email: internalEmail.trim(),
        ...buildPhoneUpdateFields(internalPhoneCountryCode, internalPhoneNumber),
        position: internalPosition.trim() || null,
        ssoOnly: false,
      })
      if (patchRes.error) {
        toast.error(patchRes.error)
        return
      }
      const permissionOverrides = sanitizePermissionOverrides(internalRole, internalPermissionOverrides)
      const roleRes = await apiClient.put(`/internal/users/${editUserId}/role`, {
        roleInternal,
        ...(roleInternal !== "internal_super_admin" ? { permissionOverrides } : {}),
      })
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
    internalPermissionOverrides,
    internalPhoneCountryCode,
    internalPhoneNumber,
    internalPosition,
    canManageSuperAdminAccounts,
    canAssignRoles,
    invalidateUsersCache,
    fetchUsers,
    refetchGlobalData,
  ])

  const inviteClientUsers = useCallback(async () => {
    if (!validateDraftRows(clientDrafts)) return
    if (selectedClientSubscriptionIds.length === 0) {
      toast.error("Please select at least one subscription")
      return
    }
    if (!validateClientOrganizationScope()) return
    if (!seatAvailable) {
      toast.error("No available seats in the selected subscriptions")
      return
    }
    persistSubscriptionScopeDraft(clientSubscriptionId)
    if (selectionSeatsRemaining !== null && clientDrafts.length > selectionSeatsRemaining) {
      toast.error(
        selectionSeatsRemaining === 1
          ? "Only 1 seat is available across selected subscriptions. Remove extra users before inviting."
          : `Only ${selectionSeatsRemaining} seats are available across selected subscriptions. Remove ${clientDrafts.length - selectionSeatsRemaining} user(s) before inviting.`,
      )
      return
    }
    const frontendBaseUrl = getFrontendBaseUrl()
    setIsBulkCreating(true)
    let successCount = 0
    try {
      for (const row of clientDrafts) {
        const { firstname, lastname } = parseFullName(row.fullName)
        const displayRole = canAssignRoles ? row.role : "View-Only"
        const role = CLIENT_ROLE_MAP[displayRole] || "client_view_only"
        const hasPhone = row.phoneCountryCode && row.phoneNumber
        const permissionOverrides = canAssignRoles
          ? sanitizeClientPermissionOverrides(row.role, row.permissionOverrides)
          : undefined
        const email = row.email.trim()
        const lookupRes = await apiClient.get<{ id?: number; inviteAccepted?: boolean }>(
          `/users?emailOrUsername=${encodeURIComponent(email)}`,
        )
        const existingUser =
          lookupRes.data && typeof lookupRes.data === "object" && lookupRes.data.id != null
            ? lookupRes.data
            : null
        let userId =
          existingUser?.id != null
            ? typeof existingUser.id === "number"
              ? existingUser.id
              : Number(existingUser.id)
            : undefined
        if (userId != null && (Number.isNaN(userId) || userId <= 0)) {
          userId = undefined
        }
        const useBindingsForAll = existingUser?.inviteAccepted === true
        let rowSucceeded = true

        for (let subIndex = 0; subIndex < selectedClientSubscriptionIds.length; subIndex += 1) {
          const subscriptionId = selectedClientSubscriptionIds[subIndex]
          const scopeBindings = buildClientScopeBindingsForSubscription(subscriptionId)
          const requestedModulesForSub = getRequestedModulesForSubscription(subscriptionId)
          if (scopeBindings.length === 0) {
            toast.error(`${email}: Invalid subscription`)
            rowSucceeded = false
            break
          }
          const shouldUseBindings = useBindingsForAll || subIndex > 0
          if (shouldUseBindings) {
            if (userId == null) {
              const refreshLookup = await apiClient.get<{ id?: number }>(
                `/users?emailOrUsername=${encodeURIComponent(email)}`,
              )
              const refreshedId = refreshLookup.data?.id
              userId =
                refreshedId != null
                  ? typeof refreshedId === "number"
                    ? refreshedId
                    : Number(refreshedId)
                  : undefined
            }
            if (userId == null || Number.isNaN(userId) || userId <= 0) {
              toast.error(`${email}: User not found after invitation`)
              rowSucceeded = false
              break
            }
            const assignedModuleAccess = canAssignRoles
              ? buildAssignedModuleAccessForRole(
                  displayRole,
                  permissionOverrides ?? {},
                  requestedModulesForSub,
                )
              : undefined
            const addRes = await addClientUserToSubscription({
              userId,
              subscriptionId,
              role,
              scopeBindings,
              permissionOverrides,
              assignedModuleAccess,
              canAssignRoles,
            })
            if (addRes.error) {
              toast.error(`${email}: ${addRes.error}`)
              rowSucceeded = false
              break
            }
            continue
          }

          const response = await apiClient.post(`/subscriptions/${subscriptionId}/users/invite`, {
            email,
            phone: hasPhone ? `${row.phoneCountryCode} ${row.phoneNumber}`.trim() : undefined,
            phoneCountryCode: row.phoneCountryCode || undefined,
            phoneNumber: row.phoneNumber || undefined,
            firstname: firstname || undefined,
            lastname: lastname || undefined,
            position: row.position.trim() || undefined,
            role,
            scopeBindings,
            ...(role !== "client_admin" ? { permissionOverrides } : {}),
            ...(requestedModulesForSub.length > 0 ? { requestedModules: requestedModulesForSub } : {}),
            ...(frontendBaseUrl ? { frontendBaseUrl } : {}),
            ...(createClientEmailOtpEnabled ? { emailOtpEnabled: true } : {}),
            ...(selectedClientSubscriptionIds.length > 0
              ? { emailSubscriptionIds: selectedClientSubscriptionIds.map((id) => Number(id)) }
              : {}),
          })
          if (response.error) {
            toast.error(`${email}: ${response.error}`)
            rowSucceeded = false
            break
          }
          const refreshLookup = await apiClient.get<{ id?: number }>(
            `/users?emailOrUsername=${encodeURIComponent(email)}`,
          )
          const refreshedId = refreshLookup.data?.id
          userId =
            refreshedId != null
              ? typeof refreshedId === "number"
                ? refreshedId
                : Number(refreshedId)
              : undefined
        }

        if (rowSucceeded) successCount += 1
      }
      if (successCount > 0) {
        toast.success(
          successCount === 1
            ? "User added successfully"
            : `${successCount} users added successfully`,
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
    selectedClientSubscriptionIds,
    selectionSeatsRemaining,
    seatAvailable,
    buildClientScopeBindingsForSubscription,
    getRequestedModulesForSubscription,
    persistSubscriptionScopeDraft,
    buildAssignedModuleAccessForRole,
    addClientUserToSubscription,
    clientSubscriptionId,
    validateDraftRows,
    validateClientOrganizationScope,
    canAssignRoles,
    invalidateUsersCache,
    fetchUsers,
    fetchSubscriptions,
    refetchGlobalData,
    createClientEmailOtpEnabled,
  ])

  const inviteInternalUsers = useCallback(async () => {
    if (!validateDraftRows(internalDrafts)) return
    const frontendBaseUrl = getFrontendBaseUrl()
    setIsBulkCreating(true)
    let successCount = 0
    try {
      for (const row of internalDrafts) {
        const { firstname, lastname } = parseFullName(row.fullName)
        const displayRole = canAssignRoles ? row.role : "Trainee"
        const roleInternal = canAssignRoles
          ? INTERNAL_ROLE_MAP[row.role] || "internal_security_analyst"
          : "internal_trainee"
        if (roleInternal === "internal_super_admin" && !canManageSuperAdminAccounts) {
          toast.error(`${row.email}: You do not have permission to create Super Admin accounts`)
          continue
        }
        const hasPhone = row.phoneCountryCode && row.phoneNumber
        const permissionOverrides = canAssignRoles
          ? sanitizePermissionOverrides(displayRole, row.permissionOverrides)
          : undefined
        const payload: {
          email: string
          roleInternal: string
          ssoOnly: boolean
          permissionOverrides?: InternalPermissionOverrides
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
          ssoOnly: false,
          ...(roleInternal !== "internal_super_admin" ? { permissionOverrides } : {}),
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
    validateDraftRows,
    canAssignRoles,
    canManageSuperAdminAccounts,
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
    <SettingsAccessGuard allowed={canSeeUsers} isLoading={settingsRbacLoading || actorRbacLoading}>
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
        {canCreateUser ? (
          <Button size="default" className="h-9 shrink-0 px-4 sm:h-10 sm:px-5" onClick={openCreateUser}>
            <Plus className="mr-2 h-4 w-4" />
            Create User
          </Button>
        ) : null}
      </div>

      {!isClientByRole && (
        <UserOverviewMetrics users={allUsers} isLoading={isLoading && allUsers.length === 0} />
      )}

      <Card className="gap-0 py-2">
        <CardContent className="px-3 py-2 sm:px-4 sm:py-2.5">
          <UserFiltersBar
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            audience={filtersAudience}
            roleFilter={roleFilter}
            onRoleFilterChange={setRoleFilter}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            mfaFilter={mfaFilter}
            onMfaFilterChange={setMfaFilter}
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
                      <TableHead className="text-center">Role</TableHead>
                      <TableHead className="text-center">Subscription / Scope</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      {!isClientByRole && <TableHead className="text-center">Last login</TableHead>}
                      <TableHead className="text-center">MFA</TableHead>
                      <TableHead className="min-w-[72px] text-center">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={!isClientByRole ? 7 : 6} className="text-center p-8">
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                        </TableCell>
                      </TableRow>
                    ) : filteredUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={!isClientByRole ? 7 : 6} className="text-center p-8 text-muted-foreground">
                          {allUsers.length === 0 ? 'No users found' : 'No users match your filters'}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredUsers.map((user) => renderUserDataRow(user))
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
                      <TableHead className="text-center">Role</TableHead>
                      <TableHead className="text-center">Subscription / Scope</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      {!isClientByRole && <TableHead className="text-center">Last login</TableHead>}
                      <TableHead className="text-center">MFA</TableHead>
                      <TableHead className="min-w-[72px] text-center">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={!isClientByRole ? 7 : 6} className="text-center p-8">
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                        </TableCell>
                      </TableRow>
                    ) : filteredUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={!isClientByRole ? 7 : 6} className="text-center p-8 text-muted-foreground">
                          {allUsers.length === 0 ? 'No users found' : 'No users match your filters'}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredUsers.map((user) => renderUserDataRow(user))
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
                {!isEditMode && isInternalActor && userType && !canAssignRoles ? (
                  <p className="rounded-lg border border-border/70 bg-muted/20 p-3 text-sm text-muted-foreground">
                    You do not have permission to assign or modify roles. New{" "}
                    {userType === "internal" ? "internal" : "client"} users will be created with the default role (
                    {userType === "internal" ? "Trainee" : "View-Only"}).
                  </p>
                ) : null}
            <nav aria-label="Add users progress" className="shrink-0 space-y-2">
              <div className="flex gap-1.5" role="presentation" aria-hidden>
                {steps.map((_, index) => (
                  <div
                    key={`progress-${index}`}
                    className={cn(
                      "h-1 min-w-0 flex-1 rounded-full transition-colors",
                      index <= stepIndex ? "bg-foreground" : "bg-muted",
                    )}
                  />
                ))}
              </div>
              <div
                className="grid gap-2"
                style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
              >
                {steps.map((step, index) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => userType !== "" && setStepIndex(index)}
                    className={cn(
                      "min-w-0 text-left transition-opacity",
                      userType !== "" ? "cursor-pointer hover:opacity-90" : "cursor-default",
                    )}
                    disabled={userType === ""}
                    aria-current={index === stepIndex ? "step" : undefined}
                  >
                    <p
                      className={cn(
                        "text-xs leading-snug",
                        index === stepIndex
                          ? "font-semibold text-foreground"
                          : "font-medium text-muted-foreground",
                      )}
                    >
                      {index + 1}. {step}
                    </p>
                  </button>
                ))}
              </div>
            </nav>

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

            {userType === "internal" && canAssignRoles && stepIndex === 1 ? (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle>Role Assignment</CardTitle>
                  <p className="text-sm text-muted-foreground">Assign an internal role to each user.</p>
                </CardHeader>
                <CardContent className="space-y-4">
                  {isEditMode || internalDrafts.length === 1 ? (
                    <div className="grid gap-3 md:grid-cols-3">
                      {internalAssignableRoles.map((role) => {
                        const selected = isEditMode
                          ? internalRole === role
                          : internalDrafts[0]?.role === role
                        return (
                          <button
                            key={role}
                            type="button"
                            className={cn(
                              "rounded-lg border border-border/80 p-4 text-left transition",
                              selected ? "border-foreground bg-muted/40" : "hover:border-foreground/60",
                            )}
                            onClick={() => {
                              if (isEditMode) {
                                handleInternalRoleChange(role)
                                return
                              }
                              if (internalDrafts[0]) {
                                handleInternalDraftRoleChange(internalDrafts[0].id, role)
                              }
                            }}
                          >
                            <p className="text-sm font-semibold text-foreground">{role}</p>
                            <p className="mt-2 text-xs text-muted-foreground">{internalRoleSummary[role]}</p>
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    internalDrafts.map((row, index) => (
                      <div
                        key={row.id}
                        className="flex flex-col gap-2 rounded-lg border border-border/70 p-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground">
                            {row.fullName || `User ${index + 1}`}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{row.email || "No email"}</p>
                        </div>
                        <Select
                          value={row.role}
                          onValueChange={(value) => handleInternalDraftRoleChange(row.id, value)}
                        >
                          <SelectTrigger className="w-full sm:w-[220px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {internalAssignableRoles.map((role) => (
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

            {userType === "internal" && canAssignRoles && stepIndex === 2 ? (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle>Permissions</CardTitle>
                  <p className="text-sm text-muted-foreground">{internalPermissionsStepDescription}</p>
                </CardHeader>
                <CardContent className="space-y-4">
                  {isEditMode ? (
                    <InternalPermissionsEditor
                      displayRole={internalRole}
                      overrides={internalPermissionOverrides}
                      onChange={setInternalPermissionOverrides}
                    />
                  ) : internalDrafts.length === 1 ? (
                    <InternalPermissionsEditor
                      displayRole={internalDrafts[0].role}
                      overrides={internalDrafts[0].permissionOverrides}
                      onChange={(overrides) =>
                        setInternalDrafts((prev) =>
                          prev.map((d) =>
                            d.id === internalDrafts[0].id ? { ...d, permissionOverrides: overrides } : d,
                          ),
                        )
                      }
                    />
                  ) : (
                    internalDrafts.map((row, index) => (
                      <div key={row.id} className="space-y-3 rounded-lg border border-border/70 p-4">
                        <div className="min-w-0 border-b border-border/60 pb-3">
                          <p className="text-sm font-medium text-foreground">
                            {row.fullName || `User ${index + 1}`}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {row.email || "No email"} · {row.role}
                          </p>
                        </div>
                        <InternalPermissionsEditor
                          displayRole={row.role}
                          overrides={row.permissionOverrides}
                          onChange={(overrides) =>
                            setInternalDrafts((prev) =>
                              prev.map((d) => (d.id === row.id ? { ...d, permissionOverrides: overrides } : d)),
                            )
                          }
                        />
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            ) : null}

            {userType === "internal" && isLastWizardStep ? (
              <Card>
                <CardHeader>
                  <CardTitle>Review & Invite</CardTitle>
                  <p className="text-sm text-muted-foreground">Review the summary below, then click Create to send invitations.</p>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {isEditMode ? (
                    <div className="space-y-3 text-muted-foreground">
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
                      <InternalPermissionsSummary
                        displayRole={internalRole}
                        overrides={internalPermissionOverrides}
                        variant="card"
                      />
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>User Name</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead>Role</TableHead>
                            <TableHead>Access</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {internalDrafts.map((row) => {
                            const reviewRole = canAssignRoles ? row.role : "Trainee"
                            const reviewOverrides = canAssignRoles
                              ? row.permissionOverrides
                              : createDefaultPermissionOverrides("Trainee")
                            return (
                            <TableRow key={row.id}>
                              <TableCell className="font-medium">{row.fullName || "—"}</TableCell>
                              <TableCell>{row.email || "—"}</TableCell>
                              <TableCell>{reviewRole}</TableCell>
                              <TableCell>
                                <InternalPermissionsSummary
                                  displayRole={reviewRole}
                                  overrides={reviewOverrides}
                                />
                              </TableCell>
                            </TableRow>
                            )
                          })}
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
                          readOnly={isClientByRole}
                          disabled={isClientByRole}
                          className={isClientByRole ? "cursor-not-allowed bg-muted/50" : undefined}
                          aria-readonly={isClientByRole}
                        />
                        {isClientByRole ? (
                          <p className="text-xs text-muted-foreground">
                            Email cannot be changed because it is used for login and account access.
                          </p>
                        ) : null}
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
                      {isEditMode && canManageEmailOtp ? (
                        <EmailOtpEditToggle
                          inline
                          enabled={editEmailOtpEnabled}
                          onChange={setEditEmailOtpEnabled}
                          email={isClientByRole ? String(editingUser?.email ?? clientEmail) : clientEmail}
                        />
                      ) : null}
                    </div>
                  ) : (
                    <UserDraftRowsEditor
                      rows={clientDrafts}
                      onChange={setClientDrafts}
                      phoneCountryOptions={phoneCountryOptions}
                      phoneOptional
                      audience="client"
                      maxRows={maxClientDraftRows}
                      rowFooter={(row, index) =>
                        canManageEmailOtp && index === 0 ? (
                          <EmailOtpEditToggle
                            inline
                            enabled={createClientEmailOtpEnabled}
                            onChange={setCreateClientEmailOtpEnabled}
                            email={row.email}
                          />
                        ) : null
                      }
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
                    <p className="text-sm text-muted-foreground">
                      Select one or more subscriptions. Organizations, domains, and module access apply to the
                      highlighted subscription; other subscriptions receive subscription-level access.
                    </p>
                  </CardHeader>
                  <CardContent className="max-h-[min(55vh,420px)] min-h-0 space-y-4 overflow-y-auto pb-4">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Subscriptions <span className="text-destructive">*</span>
                      </p>
                      <SearchableSubscriptionMultiSelect
                        selectedIds={clientSelectedSubscriptionIds}
                        onSelectedIdsChange={(ids) => {
                          setClientSelectedSubscriptionIds(ids)
                          if (ids.length === 0) {
                            setClientSubscriptionId("")
                            setClientSubscription("")
                            setSelectedOrgIds([])
                            return
                          }
                          const activeStillSelected = ids.some(
                            (id) => String(id) === String(clientSubscriptionId),
                          )
                          if (!activeStillSelected) {
                            const nextActiveId = ids[0]
                            activateClientSubscriptionContext(nextActiveId, {
                              bindings: editUserBindingsRef.current,
                            })
                          }
                        }}
                        activeId={clientSubscriptionId}
                        onActiveIdChange={(id) => {
                          if (id == null) return
                          activateClientSubscriptionContext(id, {
                            bindings: editUserBindingsRef.current,
                          })
                        }}
                        subscriptions={subscriptions}
                        isLoading={isLoadingSubscriptions}
                        placeholder="Select subscriptions"
                        inDialog
                        portalContainer={addUsersDialogContainer}
                      />
                      {selectedClientSubscriptionIds.length > 1 ? (
                        <p className="text-xs text-muted-foreground">
                          Click a subscription badge to configure organizations, domains, and modules for that
                          subscription.
                        </p>
                      ) : null}
                      {isEditMode ? (
                        <p className="text-xs text-muted-foreground">
                          Add or remove subscriptions for this user. At least one subscription must remain.
                        </p>
                      ) : null}
                      {isEditMode && editRemovedSubscriptionIds.length > 0 ? (
                        <p className="text-xs text-amber-600 dark:text-amber-400">
                          Removing {editRemovedSubscriptionIds.length} subscription
                          {editRemovedSubscriptionIds.length === 1 ? "" : "s"} will revoke that access.
                        </p>
                      ) : null}
                      {isEditMode && editNewSubscriptionIds.length > 0 ? (
                        <p className="text-xs text-amber-600 dark:text-amber-400">
                          Adding this user to {editNewSubscriptionIds.length} new subscription
                          {editNewSubscriptionIds.length === 1 ? "" : "s"} will consume a seat in each.
                        </p>
                      ) : null}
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
                            <AccordionTrigger className="min-w-0 text-left [&>span]:wrap-break-word">Domains</AccordionTrigger>
                            <AccordionContent>
                              <p className="mb-2 text-xs text-muted-foreground">
                                Domains are selected automatically when you select an organization.
                              </p>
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
                                      <div
                                        key={domainKey}
                                        className="flex items-start gap-3 rounded-md border border-border/60 bg-muted/10 px-3 py-2 text-sm leading-snug"
                                      >
                                        <Checkbox checked={isSelected} disabled aria-readonly />
                                        <span className="min-w-0 wrap-break-word text-muted-foreground">{domainName}</span>
                                      </div>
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
                      <p className="text-xs text-muted-foreground">Subscriptions</p>
                      <SubscriptionNamesDisplay
                        scopeIds={selectedClientSubscriptionIds}
                        subscriptions={subscriptions}
                        className="text-sm text-foreground"
                      />
                    </div>
                    <div className="rounded-lg border border-border bg-muted/20 p-3">
                      <p className="text-xs text-muted-foreground">Organizations</p>
                      <p className="text-sm text-foreground">
                        {subscriptionOrgs.length === 0
                          ? "—"
                          : selectedVisibleOrgIds.length === subscriptionOrgNumericIds.length &&
                              subscriptionOrgNumericIds.length > 0
                            ? `All (${subscriptionOrgs.length})`
                            : `${selectedVisibleOrgIds.length} of ${subscriptionOrgs.length}`}
                      </p>
                    </div>
                    {!seatAvailable &&
                    (isEditMode ? editNewSubscriptionIds.length > 0 : selectedClientSubscriptionIds.length > 0) ? (
                      <p className="text-xs text-amber-200">
                        {isEditMode
                          ? "No available seats in one or more new subscriptions."
                          : "No available seats in one or more selected subscriptions."}
                      </p>
                    ) : seatAvailable &&
                      (isEditMode
                        ? editNewSubscriptionIds.length === 0 || selectionSeatsRemaining !== null
                        : selectionSeatsRemaining !== null) ? (
                      <p className="text-xs text-muted-foreground">
                        {isEditMode && editNewSubscriptionIds.length === 0
                          ? "No new subscriptions selected — seat usage unchanged."
                          : seatsRemaining === 1
                            ? "1 seat remaining — you can invite 1 user."
                            : `${seatsRemaining} seats remaining — you can invite up to ${seatsRemaining} users.`}
                        {selectedClientSubscriptionIds.length > 1 && editNewSubscriptionIds.length > 0
                          ? " Limited by the subscription with the fewest available seats."
                          : ""}
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              </div>
            ) : null}

            {userType === "client" && canAssignRoles && stepIndex === 2 ? (
              <Card className="shrink-0">
                <CardHeader className="pb-2">
                  <CardTitle>Role Assignment</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {isEditMode
                      ? "Assign the client role for this user's selected subscriptions."
                      : "Assign a client role to each user."}
                  </p>
                </CardHeader>
                <CardContent className="space-y-4 pb-4">
                  {isEditMode || clientDrafts.length === 1 ? (
                    <div className="grid gap-3 md:grid-cols-3">
                      {(["View-Only", "Custom", "Admin"] as const).map((role) => {
                        const selected = isEditMode ? clientRole === role : clientDrafts[0]?.role === role
                        return (
                          <button
                            key={role}
                            type="button"
                            disabled={!canAssignRoles}
                            className={cn(
                              "rounded-lg border border-border/80 p-4 text-left transition",
                              selected ? "border-foreground bg-muted/40" : "hover:border-foreground/60",
                              !canAssignRoles && "cursor-not-allowed opacity-60",
                            )}
                            onClick={() => {
                              if (!canAssignRoles) return
                              if (isEditMode) {
                                handleClientRoleChange(role)
                                return
                              }
                              if (clientDrafts[0]) {
                                handleClientDraftRoleChange(clientDrafts[0].id, role)
                              }
                            }}
                          >
                            <p className="text-sm font-semibold text-foreground">{role}</p>
                            <p className="mt-2 text-xs text-muted-foreground">{roleSummary[role]}</p>
                          </button>
                        )
                      })}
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
                          onValueChange={(value) => handleClientDraftRoleChange(row.id, value)}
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

            {userType === "client" && canAssignRoles && stepIndex === 3 ? (
              <Card className="shrink-0">
                <CardHeader className="pb-2">
                  <CardTitle>Permissions</CardTitle>
                  <p className="text-sm text-muted-foreground">{clientPermissionsStepDescription}</p>
                </CardHeader>
                <CardContent className="space-y-4 pb-4">
                  {isEditMode ? (
                    <ClientPermissionsEditor
                      displayRole={clientRole}
                      overrides={clientPermissionOverrides}
                      onChange={handleClientPermissionOverridesChange}
                      readOnly={!canAssignRoles}
                    />
                  ) : clientDrafts.length === 1 ? (
                    <ClientPermissionsEditor
                      displayRole={clientDrafts[0].role}
                      overrides={clientDrafts[0].permissionOverrides}
                      onChange={(overrides) =>
                        setClientDrafts((prev) =>
                          prev.map((d) =>
                            d.id === clientDrafts[0].id ? { ...d, permissionOverrides: overrides } : d,
                          ),
                        )
                      }
                    />
                  ) : (
                    clientDrafts.map((row, index) => (
                      <div key={row.id} className="space-y-3 rounded-lg border border-border/70 p-4">
                        <div className="min-w-0 border-b border-border/60 pb-3">
                          <p className="text-sm font-medium text-foreground">
                            {row.fullName || `User ${index + 1}`}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {row.email || "No email"} · {row.role}
                          </p>
                        </div>
                        <ClientPermissionsEditor
                          displayRole={row.role}
                          overrides={row.permissionOverrides}
                          onChange={(overrides) =>
                            setClientDrafts((prev) =>
                              prev.map((d) => (d.id === row.id ? { ...d, permissionOverrides: overrides } : d)),
                            )
                          }
                        />
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            ) : null}

            {userType === "client" && isLastWizardStep ? (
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
                      <p>
                        Subscriptions:{" "}
                        <SubscriptionNamesDisplay
                          scopeIds={selectedClientSubscriptionIds}
                          subscriptions={subscriptions}
                          className="text-foreground"
                        />
                      </p>
                      <p>
                        Seats:{" "}
                        <span className="text-foreground">
                          {clientSubscriptionSeatCounts
                            ? `${clientSubscriptionSeatCounts.used} / ${clientSubscriptionSeatCounts.total}`
                            : "—"}
                        </span>
                      </p>
                      <ClientPermissionsSummary
                        displayRole={clientRole}
                        overrides={clientPermissionOverrides}
                        variant="card"
                      />
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>User Name</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead>Role</TableHead>
                            <TableHead>Access</TableHead>
                            <TableHead>Subscription</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {clientDrafts.map((row) => (
                            <TableRow key={row.id}>
                              <TableCell className="font-medium">{row.fullName || "—"}</TableCell>
                              <TableCell>{row.email || "—"}</TableCell>
                              <TableCell>{row.role}</TableCell>
                              <TableCell>
                                <ClientPermissionsSummary
                                  displayRole={row.role}
                                  overrides={row.permissionOverrides}
                                />
                              </TableCell>
                              <TableCell>
                                <SubscriptionNamesDisplay
                                  scopeIds={selectedClientSubscriptionIds}
                                  subscriptions={subscriptions}
                                />
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                  {!isEditMode && clientInviteExceedsSeats ? (
                    <p className="text-xs text-amber-200">
                      You are inviting {clientDrafts.length} users but only {seatsRemaining} seat
                      {seatsRemaining === 1 ? "" : "s"} remain.
                    </p>
                  ) : null}
                  {!isEditMode && !seatAvailable && selectedClientSubscriptionIds.length > 0 ? (
                    <p className="text-xs text-amber-200">
                      No available seats in one or more selected subscriptions.
                    </p>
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
                      if (!clientFullName.trim()) {
                        toast.error("Full name is required")
                        return
                      }
                      if (!isClientByRole && !clientEmail.trim()) {
                        toast.error("Email is required")
                        return
                      }
                    } else if (!validateDraftRows(clientDrafts)) {
                      return
                    }
                  }
                  if (userType === "client" && stepIndex === 1) {
                    if (selectedClientSubscriptionIds.length === 0) {
                      toast.error("Please select at least one subscription")
                      return
                    }
                    if (!clientSubscriptionId) {
                      toast.error("Select a subscription to configure access")
                      return
                    }
                    if (clientSeatAssignmentBlocked) {
                      toast.error(
                        isEditMode
                          ? "No available seats in one or more new subscriptions"
                          : "No available seats in the selected subscriptions",
                      )
                      return
                    }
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
                    userType === "client" &&
                    (isEditMode
                      ? selectedClientSubscriptionIds.length === 0 ||
                        !clientSubscriptionId ||
                        clientSeatAssignmentBlocked
                      : selectedClientSubscriptionIds.length === 0 ||
                        !seatAvailable ||
                        clientInviteExceedsSeats))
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
            <div className="space-y-6 py-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <p className="text-sm font-medium">{viewingUser.name || 'N/A'}</p>
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <p className="text-sm font-medium">{viewingUser.email || 'N/A'}</p>
                </div>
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
                  <UserSubscriptionNamesDisplay
                    user={viewingUser}
                    subscriptions={subscriptions}
                    className="text-sm font-medium"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-border/80 bg-muted/10 p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Professional information
                </p>
                <div className="grid gap-4 md:grid-cols-2">
                  <UserProfessionalInfoGrid user={viewingUser} />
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
        isOpen={resendInviteModalOpen}
        onClose={() => {
          if (resendingUserId != null) return
          setResendInviteModalOpen(false)
          setUserToResendInvite(null)
          setResendInviteError(null)
        }}
        onConfirm={confirmResendInvitation}
        confirmVariant="default"
        title="Resend invitation"
        description={
          userToResendInvite?.email
            ? `An invitation email will be sent to ${userToResendInvite.email}. The user can use it to complete registration and access the platform. Do you want to continue?`
            : userToResendInvite
              ? `An invitation email will be sent to ${userToResendInvite.name || userToResendInvite.username || "this user"}. Do you want to continue?`
              : ""
        }
        itemName={userToResendInvite?.email || userToResendInvite?.name || userToResendInvite?.username}
        isLoading={resendingUserId != null}
        error={resendInviteError}
        confirmLabel="Send invitation"
        loadingLabel="Sending..."
      />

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
    </SettingsAccessGuard>
  )
}
