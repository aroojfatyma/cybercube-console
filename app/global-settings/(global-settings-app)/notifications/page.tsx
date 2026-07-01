"use client"

import Link from "next/link"
import { useMemo, useState, useEffect, useCallback, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Switch } from "@/components/ui/switch"
import { StringMultiSelect } from "@/components/ui/string-multi-select"
import { Textarea } from "@/components/ui/textarea"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn, fetchWithAuth } from "@/lib/utils"
import { apiClient } from "@/lib/api-client"
import { formatFetchErrorMessage, formatUserFacingErrorMessage } from "@/lib/user-facing-error-messages"
import {
  Bell,
  BellRing,
  Check,
  Globe,
  Mail,
  Shield,
  Database,
  ListChecks,
  Loader2,
  Trash2,
  CheckCheck,
  Newspaper,
  Plus,
} from "lucide-react"
import { OrganizationAvatar } from "@/components/organization/organization-avatar"
import { NotificationRuleActions } from "@/components/notification/notification-rule-actions"
import { NotificationRuleDeliveryCell } from "@/components/notification/notification-rule-delivery-cell"
import { NotificationPlatformBadge } from "@/components/notification/notification-platform-badge"
import { NotificationRuleCubeIntelConditions } from "@/components/notification/notification-rule-cubeintel-conditions"
import { formatCubeIntelConditions } from "@/lib/notification-cubeintel-conditions"
import { NotificationRuleEventsCell } from "@/components/notification/notification-rule-events-cell"
import { NotificationRuleOrgsCell } from "@/components/notification/notification-rule-orgs-cell"
import { usePermissions } from "@/hooks/use-permissions"
import { useOrganizations } from "@/hooks/use-organizations"
import {
  buildNotificationRulePayload,
  snapshotFromNotificationRule,
} from "@/lib/notification-rule-builder"
import type { NotificationRuleOrgRef } from "@/lib/notification-rule-orgs"
import { useSettingsRbac } from "@/hooks/use-settings-rbac"
import { SettingsAccessGuard } from "@/components/global-settings/settings-access-guard"
import { useNotificationRules } from "@/hooks/use-notification-rules"
import { useNotificationCatalog } from "@/hooks/use-notification-catalog"
import { useNotificationMeOrganizations } from "@/hooks/use-notification-me-organizations"
import { useNotificationInbox } from "@/hooks/use-notification-inbox"
import { useAppSelector } from "@/store/hooks"
import {
  DELIVERY_METHODS,
  ALL_ORGANIZATIONS_VALUE,
  PLATFORM_TO_LABEL,
  BACKEND_TO_CHANNEL,
  type CubeIntelNotificationConditions,
  type NotificationPlatform,
  type DeliveryMethod,
  type NotificationEventOption,
  type NotificationRuleApi,
} from "@/types/notification-center"
import { getMessageForNotification, getNotificationSubjectTitle } from "@/lib/notification-message"
import { groupNotificationsByDate } from "@/lib/notification-inbox-groups"
import { resolveNotificationHref } from "@/lib/notification-link"

const STEPS = [
  { label: "Select Platform", desc: "Choose CubeX, CubeSight, or CubeIntel." },
  { label: "Select Organization Scope", desc: "All organizations or specific ones." },
  { label: "Select Events", desc: "Pick the alerts you want." },
  { label: "Select Delivery Method", desc: "In-App and/or Email." },
  { label: "Save Rule", desc: "Confirm and save." },
]

const CUBEINTEL_ADVERSARY_EVENT = "NEW_ADVERSARY_CLAIM_MATCH"
const CUBEINTEL_NEWS_EVENT = "NEW_NEWS_MATCH"
const CUBEINTEL_CVE_EVENT = "CVE_WATCHLIST_NOTIFICATION"

function parseCubeIntelTerms(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/\r?\n|,/)
        .map((term) => term.trim())
        .filter(Boolean)
    )
  )
}

function ruleDisplayName(rule: { platform: string; events: string[] }, eventLabels: Map<string, string>): string {
  const platformLabel = PLATFORM_TO_LABEL[rule.platform] ?? rule.platform
  const firstLabel = rule.events[0] ? (eventLabels.get(rule.events[0]) ?? rule.events[0]) : "Events"
  return `${platformLabel} – ${firstLabel}`
}

export default function GlobalNotificationsPage() {
  const { isInternal } = usePermissions()
  const { canSeeNotifications, isLoading: settingsRbacLoading } = useSettingsRbac()
  const {
    rules,
    total,
    loading: rulesLoading,
    error: rulesError,
    createRule,
    updateRule,
    deleteRule,
    toggleRule,
  } = useNotificationRules()
  const { organizations: meOrgs, loading: orgsLoading } = useNotificationMeOrganizations()
  const { organizations: orgCatalogList } = useOrganizations()
  const { events: eventsForPlatform, loading: catalogLoadingCubeX } = useNotificationCatalog("CubeX", isInternal)
  const { events: eventsCubeSight, loading: catalogLoadingCubeSight } = useNotificationCatalog("CubeSight", isInternal)
  const { events: eventsCubeIntel, loading: catalogLoadingCubeIntel } = useNotificationCatalog("CubeIntel", isInternal)
  const searchParams = useSearchParams()
  const [activeTab, setActiveTab] = useState("settings")
  useEffect(() => {
    const tab = searchParams.get("tab")
    if (tab === "inbox") setActiveTab("inbox")
  }, [searchParams])
  const [stepIndex, setStepIndex] = useState(0)
  const [platform, setPlatform] = useState<NotificationPlatform>("CubeX")
  const showOrganizationScopeStep = platform !== "CubeIntel"
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null)
  const [editingRuleEnabled, setEditingRuleEnabled] = useState(true)
  const [rulePendingDelete, setRulePendingDelete] = useState<NotificationRuleApi | null>(null)
  const isEditingRule = editingRuleId != null
  const visibleStepIndexes = useMemo(() => {
    const createSteps = showOrganizationScopeStep ? [0, 1, 2, 3, 4] : [0, 2, 3, 4]
    if (!isEditingRule) return createSteps
    return createSteps.filter((step) => step !== 0)
  }, [showOrganizationScopeStep, isEditingRule])

  const eventsByPlatform = useMemo(
    () => ({ CubeX: eventsForPlatform, CubeSight: eventsCubeSight, CubeIntel: eventsCubeIntel }),
    [eventsForPlatform, eventsCubeSight, eventsCubeIntel]
  )
  const catalogLoading =
    platform === "CubeX"
      ? catalogLoadingCubeX
      : platform === "CubeSight"
        ? catalogLoadingCubeSight
        : catalogLoadingCubeIntel
  const [selectedEventIds, setSelectedEventIds] = useState<Record<string, boolean>>({})
  const [organizationScope, setOrganizationScope] = useState<string[]>(() => [])
  const [deliveryMethods, setDeliveryMethods] = useState<Record<DeliveryMethod, boolean>>({
    "In-App": true,
    Email: true,
  })
  const [cubeIntelAdversaryConditions, setCubeIntelAdversaryConditions] = useState<{
    countries: string[]
    industries: string[]
    regions: string[]
  }>({
    countries: [],
    industries: [],
    regions: [],
  })
  const [cubeIntelFilterOptions, setCubeIntelFilterOptions] = useState<{
    countries: string[]
    industries: string[]
    regions: string[]
  }>({
    countries: [],
    industries: [],
    regions: [],
  })
  const [cubeIntelCveConditions, setCubeIntelCveConditions] = useState<{
    vendors: string[]
    products: string[]
  }>({
    vendors: [],
    products: [],
  })
  const [cubeIntelCveFilterOptions, setCubeIntelCveFilterOptions] = useState<{
    vendors: string[]
    products: string[]
  }>({
    vendors: [],
    products: [],
  })
  const [cubeIntelCveFilterOptionsLoading, setCubeIntelCveFilterOptionsLoading] = useState(false)
  const [cubeIntelCveFilterOptionsError, setCubeIntelCveFilterOptionsError] = useState<string | null>(null)
  const [cubeIntelCveFilterQuery, setCubeIntelCveFilterQuery] = useState("")
  const [cubeIntelFilterOptionsLoading, setCubeIntelFilterOptionsLoading] = useState(false)
  const [cubeIntelFilterOptionsError, setCubeIntelFilterOptionsError] = useState<string | null>(null)
  const [cubeIntelAdversaryTermsInput, setCubeIntelAdversaryTermsInput] = useState("")
  const [cubeIntelNewsTermsInput, setCubeIntelNewsTermsInput] = useState("")
  const [saving, setSaving] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const cubeIntelFiltersFetchingRef = useRef(false)
  const ruleBuilderRef = useRef<HTMLDivElement>(null)
  const cubeIntelCveFiltersRequestRef = useRef(0)

  const {
    total: inboxTotal,
    loading: inboxLoading,
    error: inboxError,
    markAllRead: markAllInboxRead,
    markRead: markInboxRead,
    deleteNotification: deleteInboxNotification,
  } = useNotificationInbox({ limit: 50 })
  const inboxItems = useAppSelector((s) => s.notifications?.items ?? [])
  const inboxUnread = useAppSelector((s) => s.notifications?.unreadCount ?? 0)
  const inboxGroups = useMemo(() => groupNotificationsByDate(inboxItems), [inboxItems])

  const eventsForCurrentPlatform = eventsByPlatform[platform] ?? []
  const cubeIntelAdversaryTerms = useMemo(
    () => parseCubeIntelTerms(cubeIntelAdversaryTermsInput),
    [cubeIntelAdversaryTermsInput]
  )
  const cubeIntelNewsTerms = useMemo(() => parseCubeIntelTerms(cubeIntelNewsTermsInput), [cubeIntelNewsTermsInput])
  const cubeIntelAdversarySelected = platform === "CubeIntel" && Boolean(selectedEventIds[CUBEINTEL_ADVERSARY_EVENT])
  const cubeIntelNewsSelected = platform === "CubeIntel" && Boolean(selectedEventIds[CUBEINTEL_NEWS_EVENT])
  const cubeIntelCveSelected = platform === "CubeIntel" && Boolean(selectedEventIds[CUBEINTEL_CVE_EVENT])
  const cubeIntelCveVendorOptions = useMemo(
    () => Array.from(new Set([...cubeIntelCveConditions.vendors, ...cubeIntelCveFilterOptions.vendors])).sort(),
    [cubeIntelCveConditions.vendors, cubeIntelCveFilterOptions.vendors]
  )
  const cubeIntelCveProductOptions = useMemo(
    () => Array.from(new Set([...cubeIntelCveConditions.products, ...cubeIntelCveFilterOptions.products])).sort(),
    [cubeIntelCveConditions.products, cubeIntelCveFilterOptions.products]
  )
  const normalizedCubeIntelConditions = useMemo<CubeIntelNotificationConditions | undefined>(() => {
    if (platform !== "CubeIntel") return undefined
    const next: CubeIntelNotificationConditions = {}
    const hasAdversaryConditions =
      cubeIntelAdversarySelected &&
      Boolean(
        cubeIntelAdversaryConditions.countries.length ||
          cubeIntelAdversaryConditions.industries.length ||
          cubeIntelAdversaryConditions.regions.length ||
          cubeIntelAdversaryTerms.length
      )

    if (hasAdversaryConditions) {
      next.adversaryClaim = {}
      if (cubeIntelAdversaryConditions.countries.length) {
        next.adversaryClaim.countries = cubeIntelAdversaryConditions.countries
      }
      if (cubeIntelAdversaryConditions.industries.length) {
        next.adversaryClaim.industries = cubeIntelAdversaryConditions.industries
      }
      if (cubeIntelAdversaryConditions.regions.length) {
        next.adversaryClaim.regions = cubeIntelAdversaryConditions.regions
      }
      if (cubeIntelAdversaryTerms.length) {
        next.adversaryClaim.textTerms = cubeIntelAdversaryTerms
      }
    }

    if (cubeIntelNewsSelected && cubeIntelNewsTerms.length) {
      next.news = { textTerms: cubeIntelNewsTerms }
    }

    if (
      cubeIntelCveSelected &&
      (cubeIntelCveConditions.vendors.length || cubeIntelCveConditions.products.length)
    ) {
      next.cve = {}
      if (cubeIntelCveConditions.vendors.length) {
        next.cve.vendors = cubeIntelCveConditions.vendors
      }
      if (cubeIntelCveConditions.products.length) {
        next.cve.products = cubeIntelCveConditions.products
      }
    }

    return Object.keys(next).length ? next : undefined
  }, [
    platform,
    cubeIntelAdversaryConditions,
    cubeIntelCveConditions,
    cubeIntelAdversaryTerms,
    cubeIntelNewsTerms,
    cubeIntelAdversarySelected,
    cubeIntelNewsSelected,
    cubeIntelCveSelected,
  ])
  const cubeIntelConditionError = useMemo(() => {
    if (platform !== "CubeIntel") return null
    const hasStructuredFilters = Boolean(
      cubeIntelAdversaryConditions.countries.length ||
      cubeIntelAdversaryConditions.industries.length ||
      cubeIntelAdversaryConditions.regions.length
    )
    if (cubeIntelAdversarySelected && !hasStructuredFilters && cubeIntelAdversaryTerms.length === 0) {
      return "Add at least one country, industry, region, or custom text term for adversary claim alerts."
    }
    if (cubeIntelNewsSelected && cubeIntelNewsTerms.length === 0) {
      return "Add at least one custom text term for news alerts."
    }
    if (
      cubeIntelCveSelected &&
      cubeIntelCveConditions.vendors.length === 0 &&
      cubeIntelCveConditions.products.length === 0
    ) {
      return "Select at least one vendor or product for CVE watchlist alerts."
    }
    return null
  }, [
    platform,
    cubeIntelAdversaryConditions,
    cubeIntelCveConditions,
    cubeIntelAdversaryTerms.length,
    cubeIntelNewsTerms.length,
    cubeIntelAdversarySelected,
    cubeIntelNewsSelected,
    cubeIntelCveSelected,
  ])
  const cubeIntelConditionsSummary = useMemo(
    () => formatCubeIntelConditions(normalizedCubeIntelConditions),
    [normalizedCubeIntelConditions]
  )
  const fetchCubeIntelFilterOptions = useCallback(async () => {
    if (cubeIntelFiltersFetchingRef.current) return
    cubeIntelFiltersFetchingRef.current = true
    setCubeIntelFilterOptionsLoading(true)
    setCubeIntelFilterOptionsError(null)

    try {
      const params = new URLSearchParams({
        page: "1",
        limit: "12",
        includeFilterOptions: "true",
      })

      const response = await fetchWithAuth(`/api/threat/feed?${params.toString()}`)

      if (!response.ok) {
        let apiError: string | undefined
        try {
          const errorData = await response.json()
          apiError = errorData.error
        } catch {
          // If JSON parsing fails, use the status text fallback.
        }
        setCubeIntelFilterOptionsError(
          formatFetchErrorMessage("CubeIntel filter values", response, apiError),
        )
        return
      }

      const data = await response.json()

      if (data.error && !data.items) {
        setCubeIntelFilterOptionsError(formatUserFacingErrorMessage(data.error))
        return
      }

      if (!data.filterOptions) {
        setCubeIntelFilterOptionsError("CubeIntel filter options were not returned by the threat feed.")
        return
      }

      setCubeIntelFilterOptions({
        countries: data.filterOptions.countries || [],
        industries: data.filterOptions.victimIndustries || [],
        regions: data.filterOptions.victimRegions || [],
      })
    } catch (error: unknown) {
      setCubeIntelFilterOptionsError(
        error instanceof Error ? error.message : "Failed to load CubeIntel filter values."
      )
    } finally {
      setCubeIntelFilterOptionsLoading(false)
      cubeIntelFiltersFetchingRef.current = false
    }
  }, [])

  useEffect(() => {
    if (platform !== "CubeIntel" || stepIndex !== 2) return
    if (
      cubeIntelFilterOptions.countries.length > 0 ||
      cubeIntelFilterOptions.industries.length > 0 ||
      cubeIntelFilterOptions.regions.length > 0
    ) {
      return
    }
    void fetchCubeIntelFilterOptions()
  }, [platform, stepIndex, cubeIntelFilterOptions, fetchCubeIntelFilterOptions])

  const fetchCubeIntelCveFilterOptions = useCallback(async (query = "") => {
    const requestId = cubeIntelCveFiltersRequestRef.current + 1
    cubeIntelCveFiltersRequestRef.current = requestId
    setCubeIntelCveFilterOptionsLoading(true)
    setCubeIntelCveFilterOptionsError(null)

    const res = await apiClient.get<{ vendors?: string[]; products?: string[] }>(
      `/cves/filters?q=${encodeURIComponent(query.trim())}`,
      undefined,
      true
    )

    if (cubeIntelCveFiltersRequestRef.current !== requestId) return

    if (res.error || !res.data) {
      setCubeIntelCveFilterOptionsError(res.error ?? "Failed to load CVE filter options.")
      setCubeIntelCveFilterOptions({ vendors: [], products: [] })
    } else {
      setCubeIntelCveFilterOptions({
        vendors: Array.isArray(res.data.vendors) ? res.data.vendors : [],
        products: Array.isArray(res.data.products) ? res.data.products : [],
      })
    }

    setCubeIntelCveFilterOptionsLoading(false)
  }, [])

  useEffect(() => {
    if (platform !== "CubeIntel" || stepIndex !== 2 || !cubeIntelCveSelected) return
    const timeoutId = window.setTimeout(() => {
      void fetchCubeIntelCveFilterOptions(cubeIntelCveFilterQuery)
    }, 250)

    return () => window.clearTimeout(timeoutId)
  }, [platform, stepIndex, cubeIntelCveSelected, cubeIntelCveFilterQuery, fetchCubeIntelCveFilterOptions])

  const orgIdToName = useMemo(() => {
    const m = new Map<number, string>()
    for (const o of meOrgs) m.set(o.id, o.brandName)
    return m
  }, [meOrgs])

  const notificationOrgCatalog = useMemo((): NotificationRuleOrgRef[] => {
    const byId = new Map<number, NotificationRuleOrgRef>()
    for (const org of orgCatalogList) {
      const numericId = org.numericId ?? Number(org.id)
      if (!Number.isFinite(numericId)) continue
      byId.set(numericId, {
        id: numericId,
        brandName: org.name,
        name: org.name,
        logoUrl: org.logoUrl,
      })
    }
    for (const org of meOrgs) {
      if (byId.has(org.id)) continue
      byId.set(org.id, { id: org.id, brandName: org.brandName, name: org.brandName })
    }
    return Array.from(byId.values())
  }, [orgCatalogList, meOrgs])

  const orgOptions = useMemo(() => {
    const catalogById = new Map(notificationOrgCatalog.map((org) => [String(org.id), org]))
    const list = meOrgs.map((o) => {
      const catalog = catalogById.get(String(o.id))
      return {
        id: String(o.id),
        name: o.brandName,
        organization: catalog ?? { id: o.id, brandName: o.brandName, name: o.brandName },
      }
    })
    if (isInternal) {
      return [{ id: ALL_ORGANIZATIONS_VALUE, name: "All Organizations", isAll: true as const }, ...list]
    }
    return list
  }, [isInternal, meOrgs, notificationOrgCatalog])

  const effectiveOrgScope =
    isInternal && organizationScope.length === 0 ? [ALL_ORGANIZATIONS_VALUE] : organizationScope

  const selectedOrgScopeCount = useMemo(() => {
    if (effectiveOrgScope.includes(ALL_ORGANIZATIONS_VALUE)) {
      return meOrgs.length
    }
    return effectiveOrgScope.length
  }, [effectiveOrgScope, meOrgs.length])

  const currentVisibleStepNumber = Math.max(visibleStepIndexes.indexOf(stepIndex), 0) + 1
  const lastVisibleStepIndex = visibleStepIndexes[visibleStepIndexes.length - 1] ?? 4

  const selectedEventLabels = useMemo(
    () =>
      eventsForCurrentPlatform
        .filter((e: NotificationEventOption) => selectedEventIds[e.id])
        .map((e: NotificationEventOption) => e.label),
    [eventsForCurrentPlatform, selectedEventIds]
  )

  const eventKeyToLabel = useMemo(() => {
    const m = new Map<string, string>()
    Object.values(eventsByPlatform).flat().forEach((e) => m.set(e.id, e.label))
    return m
  }, [eventsByPlatform])

  const accessibleOrgIds = useMemo(() => meOrgs.map((o) => o.id), [meOrgs])

  const scopeLabel = useMemo(() => {
    if (effectiveOrgScope.includes(ALL_ORGANIZATIONS_VALUE)) return "All Organizations"
    const names = effectiveOrgScope
      .map((id) => orgOptions.find((o) => o.id === id)?.name)
      .filter(Boolean)
    return names.length ? names.join(", ") : "—"
  }, [effectiveOrgScope, orgOptions])

  const deliveryLabel = useMemo(
    () =>
      DELIVERY_METHODS.filter((d) => deliveryMethods[d.id]).map((d) => d.label).join(", ") || "—",
    [deliveryMethods]
  )

  const resetRuleBuilder = () => {
    setEditingRuleId(null)
    setEditingRuleEnabled(true)
    setStepIndex(0)
    setPlatform("CubeX")
    setSelectedEventIds({})
    setOrganizationScope(isInternal ? [ALL_ORGANIZATIONS_VALUE] : [])
    setDeliveryMethods({ "In-App": true, Email: true })
    setCubeIntelAdversaryConditions({ countries: [], industries: [], regions: [] })
    setCubeIntelCveConditions({ vendors: [], products: [] })
    setCubeIntelCveFilterQuery("")
    setCubeIntelAdversaryTermsInput("")
    setCubeIntelNewsTermsInput("")
  }

  const applyRuleToBuilder = useCallback((rule: NotificationRuleApi) => {
    const snapshot = snapshotFromNotificationRule(rule)
    setPlatform(snapshot.platform)
    setSelectedEventIds(snapshot.selectedEventIds)
    setOrganizationScope(snapshot.organizationScope)
    setDeliveryMethods(snapshot.deliveryMethods)
    setCubeIntelAdversaryConditions(snapshot.cubeIntelAdversaryConditions)
    setCubeIntelAdversaryTermsInput(snapshot.cubeIntelAdversaryTermsInput)
    setCubeIntelNewsTermsInput(snapshot.cubeIntelNewsTermsInput)
    setCubeIntelCveConditions(snapshot.cubeIntelCveConditions)
    setEditingRuleEnabled(snapshot.isEnabled)
    setEditingRuleId(rule.id)
  }, [])

  useEffect(() => {
    if (!showOrganizationScopeStep && stepIndex === 1) {
      setStepIndex(2)
    }
  }, [showOrganizationScopeStep, stepIndex])

  const handleSaveRule = async () => {
    const eventKeys = eventsForCurrentPlatform.filter((e) => selectedEventIds[e.id]).map((e) => e.id)
    const requiresOrgScope = platform !== "CubeIntel"
    if (
      eventKeys.length === 0 ||
      (!deliveryMethods["In-App"] && !deliveryMethods.Email) ||
      (requiresOrgScope && effectiveOrgScope.length === 0) ||
      Boolean(cubeIntelConditionError)
    ) {
      return
    }
    setSaving(true)
    const payload = buildNotificationRulePayload({
      platform,
      eventKeys,
      organizationScope: effectiveOrgScope,
      deliveryMethods,
      cubeIntelConditions: platform === "CubeIntel" ? normalizedCubeIntelConditions : undefined,
      isEnabled: isEditingRule ? editingRuleEnabled : true,
    })
    const err = isEditingRule && editingRuleId
      ? await updateRule(editingRuleId, payload)
      : await createRule(payload)
    setSaving(false)
    if (err.error) {
      toast.error(err.error)
      return
    }
    toast.success(isEditingRule ? "Rule updated" : "Rule created")
    resetRuleBuilder()
  }

  const handleToggle = async (id: string, current: boolean) => {
    setTogglingId(id)
    const err = await toggleRule(id, !current)
    setTogglingId(null)
    if (err.error) toast.error(err.error)
  }

  const handleDelete = async (id: string) => {
    setDeletingId(id)
    const err = await deleteRule(id)
    setDeletingId(null)
    if (err.error) {
      toast.error(err.error)
      return
    }
    if (editingRuleId === id) resetRuleBuilder()
    toast.success("Rule deleted")
  }

  const confirmDeleteRule = async () => {
    if (!rulePendingDelete) return
    await handleDelete(rulePendingDelete.id)
    setRulePendingDelete(null)
  }

  const scrollToRuleBuilder = useCallback(() => {
    ruleBuilderRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [])

  const openRuleBuilder = () => {
    resetRuleBuilder()
    setStepIndex(0)
    setActiveTab("settings")
    window.setTimeout(scrollToRuleBuilder, 50)
  }

  const openRuleEditor = (rule: NotificationRuleApi) => {
    applyRuleToBuilder(rule)
    setActiveTab("settings")
    setStepIndex(rule.platform === "CUBEINTEL" ? 2 : 1)
    window.setTimeout(scrollToRuleBuilder, 50)
  }

  return (
    <SettingsAccessGuard allowed={canSeeNotifications} isLoading={settingsRbacLoading}>
      <div className="mx-auto w-full max-w-[1400px] space-y-4 sm:space-y-6 min-w-0">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-start gap-2.5 sm:gap-3">
              <Bell
                className="mt-0.5 h-5 w-5 shrink-0 text-primary sm:mt-1 sm:h-6 sm:w-6"
                strokeWidth={1.75}
                aria-hidden
              />
              <div className="min-w-0">
                <h1 className="min-w-0 text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">
                  Notification Center
                </h1>
                <p className="mt-0.5 text-sm text-muted-foreground sm:text-base">
                  Subscribe to CubeX, CubeSight, and CubeIntel events. Get notified in-app or by email.
                </p>
              </div>
            </div>
          </div>
          <Button
            size="default"
            className="h-9 shrink-0 px-4 sm:h-10 sm:px-5"
            onClick={openRuleBuilder}
          >
            <Plus className="mr-2 h-4 w-4" />
            Create rule
          </Button>
        </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4 sm:space-y-6">
        <TabsList className="h-11 rounded-lg border bg-muted/30 p-1 gap-1 w-full sm:w-auto flex flex-wrap">
          <TabsTrigger
            value="settings"
            className="rounded-md px-4 data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-border data-[state=active]:font-semibold data-[state=active]:text-foreground"
          >
            Notification Settings
          </TabsTrigger>
          <TabsTrigger
            value="inbox"
            className="rounded-md px-4 data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-border data-[state=active]:font-semibold data-[state=active]:text-foreground"
          >
            My Notifications
          </TabsTrigger>
        </TabsList>

        <TabsContent value="settings" className="mt-0 space-y-4 sm:space-y-6">
          <Card className="min-w-0 overflow-hidden border shadow-sm">
            <CardHeader className="border-b bg-muted/20 px-4 py-4 sm:px-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <ListChecks className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0">
                  <CardTitle className="text-base sm:text-lg">Your rules</CardTitle>
                  <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                    Notification rules that trigger In-App or Email.
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {rulesError && (
                <div className="px-6 py-4 text-sm text-destructive bg-destructive/10 border-b">
                  {rulesError}
                </div>
              )}
              {rulesLoading ? (
                <div className="flex items-center justify-center py-16 px-6">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : rules.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted/50 text-muted-foreground mb-4">
                    <ListChecks className="h-6 w-6" />
                  </div>
                  <p className="font-medium text-foreground">No rules yet</p>
                  <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                    Create a rule to get notified when specific events happen in CubeX, CubeSight, or CubeIntel.
                  </p>
                  <Button size="sm" className="mt-4" onClick={openRuleBuilder}>
                    Create rule
                  </Button>
                </div>
              ) : (
                <div className="min-w-0 overflow-hidden px-3 sm:px-4 md:px-6 [&_[data-slot=table-container]]:overflow-x-hidden">
                  <Table className="w-full table-fixed">
                    <colgroup>
                      <col style={{ width: "32%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "28%" }} />
                      <col style={{ width: "12%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "6%" }} />
                      <col style={{ width: "6%" }} />
                    </colgroup>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent border-b bg-muted/10">
                        <TableHead className="px-2 py-3 text-xs font-medium sm:text-sm sm:py-3.5 whitespace-normal">
                          Rule
                        </TableHead>
                        <TableHead className="px-2 py-3 text-xs font-medium sm:text-sm sm:py-3.5 whitespace-normal">
                          Platform
                        </TableHead>
                        <TableHead className="px-2 py-3 text-xs font-medium sm:text-sm sm:py-3.5 whitespace-normal">
                          Events
                        </TableHead>
                        <TableHead className="px-2 py-3 pr-3 text-xs font-medium sm:pr-4 sm:text-sm sm:py-3.5 whitespace-normal">
                          Organizations
                        </TableHead>
                        <TableHead className="px-2 py-3 pl-3 pr-1.5 text-xs font-medium sm:pl-3 sm:text-sm sm:py-3.5 whitespace-normal">
                          Delivery
                        </TableHead>
                        <TableHead className="px-1 py-3 text-center text-xs font-medium sm:text-sm sm:py-3.5 whitespace-normal">
                          Status
                        </TableHead>
                        <TableHead className="px-1 py-3 text-center text-xs font-medium sm:text-sm sm:py-3.5 whitespace-normal">
                          Actions
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rules.map((rule) => {
                        const channels = (rule.channels ?? []).map((c) => BACKEND_TO_CHANNEL[c] ?? c)
                        const isToggling = togglingId === rule.id
                        const isDeleting = deletingId === rule.id
                        return (
                          <TableRow key={rule.id} className="group border-b transition-colors hover:bg-muted/20">
                            <TableCell className="min-w-0 whitespace-normal px-2 py-3 align-top sm:py-4">
                              <div className="flex min-w-0 items-start gap-2">
                                <span
                                  className={cn(
                                    "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                                    rule.isEnabled ? "bg-emerald-500" : "bg-muted-foreground/70",
                                  )}
                                  title={rule.isEnabled ? "Active" : "Disabled"}
                                  aria-label={rule.isEnabled ? "Active" : "Disabled"}
                                />
                                <div className="min-w-0 flex-1">
                                  <p
                                    className="line-clamp-2 text-sm font-medium leading-snug text-foreground sm:text-base"
                                    title={ruleDisplayName(rule, eventKeyToLabel)}
                                  >
                                    {ruleDisplayName(rule, eventKeyToLabel)}
                                  </p>
                                  <p className="mt-0.5 hidden font-mono text-[10px] text-muted-foreground lg:block">
                                    {rule.id.slice(0, 8)}
                                  </p>
                                  {rule.platform === "CUBEINTEL" ? (
                                    <NotificationRuleCubeIntelConditions
                                      conditions={rule.cubeIntelConditions}
                                    />
                                  ) : null}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="min-w-0 whitespace-normal px-2 py-3 align-top sm:py-4">
                              <NotificationPlatformBadge platform={rule.platform} className="px-2" />
                            </TableCell>
                            <TableCell className="min-w-0 whitespace-normal px-2 py-3 align-top sm:py-4">
                              <NotificationRuleEventsCell
                                eventIds={rule.events ?? []}
                                eventLabels={eventKeyToLabel}
                                compact
                              />
                            </TableCell>
                            <TableCell className="min-w-0 whitespace-normal px-2 py-3 pr-3 align-top sm:pr-4 sm:py-4">
                              <NotificationRuleOrgsCell
                                rule={rule}
                                orgCatalog={notificationOrgCatalog}
                                accessibleOrgIds={accessibleOrgIds}
                              />
                            </TableCell>
                            <TableCell className="min-w-0 whitespace-normal px-2 py-3 pl-3 pr-1.5 align-top sm:pl-3 sm:py-4">
                              <NotificationRuleDeliveryCell channels={channels} />
                            </TableCell>
                            <TableCell className="min-w-0 whitespace-normal px-1 py-3 align-top sm:py-4">
                              <div className="flex items-center justify-center">
                                {isToggling ? (
                                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                ) : (
                                  <Switch
                                    checked={rule.isEnabled}
                                    onCheckedChange={() => handleToggle(rule.id, rule.isEnabled)}
                                    aria-label={rule.isEnabled ? "Active" : "Disabled"}
                                  />
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="min-w-0 whitespace-normal px-1 py-3 align-top text-center sm:py-4">
                              <NotificationRuleActions
                                ruleLabel={ruleDisplayName(rule, eventKeyToLabel)}
                                isDeleting={isDeleting}
                                onEdit={() => openRuleEditor(rule)}
                                onDelete={() => setRulePendingDelete(rule)}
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

          <Card
            ref={ruleBuilderRef}
            id="rule-builder"
            className="scroll-mt-6 overflow-hidden border shadow-sm"
          >
            <CardHeader className="border-b bg-muted/10 px-6 py-4">
              <CardTitle className="text-lg">{isEditingRule ? "Edit rule" : "Rule builder"}</CardTitle>
              <p className="text-sm text-muted-foreground mt-0.5">
                {isEditingRule
                  ? `Update events, delivery, and organization scope for this ${platform} rule.`
                  : `Step ${currentVisibleStepNumber} of ${visibleStepIndexes.length} — ${STEPS[stepIndex]?.label}`}
              </p>
            </CardHeader>
            <CardContent className="p-6">
              <div className="flex items-center gap-1 mb-8 overflow-x-auto pb-2">
                {visibleStepIndexes.map((index) => {
                  const step = STEPS[index]
                  return (
                  <button
                    key={step.label}
                    type="button"
                    onClick={() => setStepIndex(index)}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition",
                      stepIndex === index
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                        stepIndex === index ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                      )}
                    >
                      {visibleStepIndexes.indexOf(index) + 1}
                    </span>
                    <span className="hidden sm:inline">{step.label}</span>
                  </button>
                  )
                })}
              </div>

              {/* Step 1 — Select Platform */}
              {stepIndex === 0 && (
                <div className="rounded-lg border bg-muted/5 p-5 space-y-4">
                  <p className="text-sm font-medium text-foreground">Select platform</p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {(
                      [
                        { id: "CubeX" as const, label: "CubeX", description: "DRP / Threat Hub", Icon: Shield },
                        { id: "CubeSight" as const, label: "CubeSight", description: "EASM", Icon: Database },
                        { id: "CubeIntel" as const, label: "CubeIntel", description: "Threat Intelligence", Icon: Newspaper },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={cn(
                          "rounded-lg border-2 p-4 text-left flex items-start gap-3 transition",
                          platform === item.id
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-muted-foreground/40 hover:bg-muted/20"
                        )}
                        onClick={() => {
                          setPlatform(item.id)
                          setSelectedEventIds({})
                          setCubeIntelAdversaryConditions({ countries: [], industries: [], regions: [] })
                          setCubeIntelCveConditions({ vendors: [], products: [] })
                          setCubeIntelCveFilterQuery("")
                          setCubeIntelAdversaryTermsInput("")
                          setCubeIntelNewsTermsInput("")
                        }}
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                          <item.Icon className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="font-medium text-foreground">{item.label}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 2 — Organization Scope */}
              {showOrganizationScopeStep && stepIndex === 1 && (
                <div className="rounded-lg border bg-muted/5 p-5 space-y-3">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-foreground">Organization scope</p>
                    <p className="text-sm text-muted-foreground">
                      {isInternal
                        ? "Choose All Organizations or one or more specific organizations."
                        : "Select organizations you belong to."}
                    </p>
                  </div>
                  {orgsLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : orgOptions.length === 0 ? (
                    <div className="rounded-lg border border-dashed bg-muted/10 px-4 py-8 text-center text-sm text-muted-foreground">
                      You don&apos;t have access to any organizations.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {orgOptions.map((org) => (
                        <label
                          key={org.id}
                          className={cn(
                            "flex items-center gap-3 rounded-md border px-3 py-2.5 cursor-pointer hover:bg-muted/30 transition",
                            (org.id === ALL_ORGANIZATIONS_VALUE ? effectiveOrgScope.includes(ALL_ORGANIZATIONS_VALUE) : effectiveOrgScope.includes(org.id)) && "border-primary bg-primary/5"
                          )}
                        >
                          <Checkbox
                            checked={
                              org.id === ALL_ORGANIZATIONS_VALUE
                                ? effectiveOrgScope.includes(ALL_ORGANIZATIONS_VALUE)
                                : effectiveOrgScope.includes(org.id)
                            }
                            onCheckedChange={(checked) => {
                              if (org.id === ALL_ORGANIZATIONS_VALUE) {
                                setOrganizationScope(checked ? [ALL_ORGANIZATIONS_VALUE] : [])
                              } else {
                                setOrganizationScope((prev) => {
                                  const withoutAll = prev.filter((v) => v !== ALL_ORGANIZATIONS_VALUE)
                                  if (checked) return [...withoutAll, org.id]
                                  return withoutAll.filter((id) => id !== org.id)
                                })
                              }
                            }}
                          />
                          {"isAll" in org && org.isAll ? (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/60 bg-muted">
                              <Globe className="h-4 w-4 text-muted-foreground" />
                            </div>
                          ) : (
                            <OrganizationAvatar
                              organization={"organization" in org ? org.organization! : { name: org.name }}
                              size="sm"
                            />
                          )}
                          <span className="min-w-0 flex-1 text-sm font-medium text-foreground">{org.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  {selectedOrgScopeCount > 0 ? (
                    <div className="flex items-center gap-2 border-t border-border/60 pt-3 text-sm text-muted-foreground">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15">
                        <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-foreground">
                        {selectedOrgScopeCount} organization{selectedOrgScopeCount === 1 ? "" : "s"} selected
                      </span>
                    </div>
                  ) : null}
                </div>
              )}

              {/* Step 3 — Select Events */}
              {stepIndex === 2 && (
                <div className="rounded-lg border bg-muted/5 p-5 space-y-4">
                  <p className="text-sm font-medium text-foreground">Select events</p>
                  <p className="text-sm text-muted-foreground">
                    Events depend on platform. {!isInternal && "Only client-visible events are shown."}
                  </p>
                  {catalogLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                    {eventsForCurrentPlatform.map((event: NotificationEventOption) => (
                      <label
                        key={event.id}
                        className={cn(
                        "flex items-start gap-3 rounded-md border px-3 py-2.5 cursor-pointer hover:bg-muted/30 transition",
                        selectedEventIds[event.id] && "border-primary bg-primary/5"
                      )}
                      >
                        <Checkbox
                          checked={selectedEventIds[event.id] ?? false}
                          onCheckedChange={(checked) =>
                            setSelectedEventIds((prev) => ({
                              ...prev,
                              [event.id]: Boolean(checked),
                            }))
                          }
                        />
                        <div>
                          <p className="font-medium text-foreground">{event.label}</p>
                          <p className="text-xs text-muted-foreground">{event.description}</p>
                        </div>
                        {event.internalOnly && (
                          <Badge variant="secondary" className="shrink-0">
                            Internal
                          </Badge>
                        )}
                      </label>
                    ))}
                  </div>
                  )}
                  {platform === "CubeIntel" && (cubeIntelAdversarySelected || cubeIntelNewsSelected || cubeIntelCveSelected) && (
                    <div className="space-y-4 rounded-lg border border-dashed bg-background p-4">
                      <div>
                        <p className="text-sm font-medium text-foreground">CubeIntel match conditions</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          These conditions apply only to the selected CubeIntel events.
                        </p>
                      </div>

                      {cubeIntelAdversarySelected && (
                        <div className="space-y-3">
                          <p className="text-sm font-medium text-foreground">Adversary claim filters</p>
                          <p className="text-xs text-muted-foreground">
                            These options use the current CubeIntel adversary claim filter values.
                          </p>
                          <div className="grid gap-3 lg:grid-cols-3">
                            <StringMultiSelect
                              selectedValues={cubeIntelAdversaryConditions.countries}
                              onChange={(countries) => setCubeIntelAdversaryConditions((prev) => ({ ...prev, countries }))}
                              options={cubeIntelFilterOptions.countries}
                              placeholder="Select countries..."
                              searchPlaceholder="Search countries..."
                              emptyMessage="No CubeIntel countries found."
                              loading={cubeIntelFilterOptionsLoading}
                              loadingMessage="Loading CubeIntel countries..."
                            />
                            <StringMultiSelect
                              selectedValues={cubeIntelAdversaryConditions.industries}
                              onChange={(industries) => setCubeIntelAdversaryConditions((prev) => ({ ...prev, industries }))}
                              options={cubeIntelFilterOptions.industries}
                              placeholder="Select industries..."
                              searchPlaceholder="Search industries..."
                              emptyMessage="No CubeIntel industries found."
                              loading={cubeIntelFilterOptionsLoading}
                              loadingMessage="Loading CubeIntel industries..."
                            />
                            <StringMultiSelect
                              selectedValues={cubeIntelAdversaryConditions.regions}
                              onChange={(regions) => setCubeIntelAdversaryConditions((prev) => ({ ...prev, regions }))}
                              options={cubeIntelFilterOptions.regions}
                              placeholder="Select regions..."
                              searchPlaceholder="Search regions..."
                              emptyMessage="No CubeIntel regions found."
                              loading={cubeIntelFilterOptionsLoading}
                              loadingMessage="Loading CubeIntel regions..."
                            />
                          </div>
                          {cubeIntelFilterOptionsError && (
                            <p className="text-xs text-destructive">{cubeIntelFilterOptionsError}</p>
                          )}
                          <div className="space-y-2">
                            <p className="text-sm font-medium text-foreground">Adversary claim text terms (optional)</p>
                            <Textarea
                              value={cubeIntelAdversaryTermsInput}
                              onChange={(event) => setCubeIntelAdversaryTermsInput(event.target.value)}
                              rows={4}
                              placeholder="Enter one term per line or separate terms with commas."
                            />
                            <p className="text-xs text-muted-foreground">
                              These text terms further narrow adversary claim matches using indexed CubeIntel content.
                            </p>
                            {cubeIntelAdversaryTerms.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {cubeIntelAdversaryTerms.map((term) => (
                                  <Badge key={term} variant="secondary" className="font-normal">
                                    {term}
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {cubeIntelNewsSelected && (
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-foreground">News text terms (required)</p>
                          <Textarea
                            value={cubeIntelNewsTermsInput}
                            onChange={(event) => setCubeIntelNewsTermsInput(event.target.value)}
                            rows={4}
                            placeholder="Enter one term per line or separate terms with commas."
                          />
                          <p className="text-xs text-muted-foreground">
                            These terms are matched against indexed CubeIntel news content such as title, body, source, and related metadata.
                          </p>
                          {cubeIntelNewsTerms.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {cubeIntelNewsTerms.map((term) => (
                                <Badge key={term} variant="secondary" className="font-normal">
                                  {term}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {cubeIntelCveSelected && (
                        <div className="space-y-3">
                          <p className="text-sm font-medium text-foreground">CVE watchlist filters</p>
                          <p className="text-xs text-muted-foreground">
                            Select vendors, products, or both. A newly published CVE can match any selected value.
                          </p>
                          <div className="grid gap-3 lg:grid-cols-2">
                            <StringMultiSelect
                              selectedValues={cubeIntelCveConditions.vendors}
                              onChange={(vendors) => setCubeIntelCveConditions((prev) => ({ ...prev, vendors }))}
                              options={cubeIntelCveVendorOptions}
                              placeholder="Select vendors..."
                              searchPlaceholder="Search vendors..."
                              emptyMessage="No CVE vendors found."
                              loading={cubeIntelCveFilterOptionsLoading}
                              loadingMessage="Loading CVE vendors..."
                              onSearchChange={setCubeIntelCveFilterQuery}
                            />
                            <StringMultiSelect
                              selectedValues={cubeIntelCveConditions.products}
                              onChange={(products) => setCubeIntelCveConditions((prev) => ({ ...prev, products }))}
                              options={cubeIntelCveProductOptions}
                              placeholder="Select products..."
                              searchPlaceholder="Search products..."
                              emptyMessage="No CVE products found."
                              loading={cubeIntelCveFilterOptionsLoading}
                              loadingMessage="Loading CVE products..."
                              onSearchChange={setCubeIntelCveFilterQuery}
                            />
                          </div>
                          {cubeIntelCveFilterOptionsError && (
                            <p className="text-xs text-destructive">{cubeIntelCveFilterOptionsError}</p>
                          )}
                        </div>
                      )}

                      {cubeIntelConditionError && (
                        <p className="text-sm text-destructive">{cubeIntelConditionError}</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Step 4 — Delivery Method */}
              {stepIndex === 3 && (
                <div className="rounded-lg border bg-muted/5 p-5 space-y-3">
                  <p className="text-sm font-medium text-foreground">Delivery method</p>
                  <p className="text-sm text-muted-foreground">Choose one or both.</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className={cn(
                    "flex items-center justify-between rounded-lg border-2 px-4 py-3 cursor-pointer transition hover:bg-muted/20",
                    deliveryMethods["In-App"] && "border-primary bg-primary/5"
                  )}>
                      <span className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                          <BellRing className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <span className="font-medium">In-App</span>
                      </span>
                      <Checkbox
                        checked={deliveryMethods["In-App"]}
                        onCheckedChange={(c) =>
                          setDeliveryMethods((prev) => ({ ...prev, "In-App": Boolean(c) }))
                        }
                      />
                    </label>
                    <label className={cn(
                    "flex items-center justify-between rounded-lg border-2 px-4 py-3 cursor-pointer transition hover:bg-muted/20",
                    deliveryMethods.Email && "border-primary bg-primary/5"
                  )}>
                      <span className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                          <Mail className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <span className="font-medium">Email</span>
                      </span>
                      <Checkbox
                        checked={deliveryMethods.Email}
                        onCheckedChange={(c) =>
                          setDeliveryMethods((prev) => ({ ...prev, Email: Boolean(c) }))
                        }
                      />
                    </label>
                  </div>
                  {!deliveryMethods["In-App"] && !deliveryMethods.Email && (
                    <p className="text-sm text-destructive">Select at least one delivery method.</p>
                  )}
                </div>
              )}

              {/* Step 5 — Review & Save */}
              {stepIndex === 4 && (
                <div className="rounded-lg border bg-muted/5 p-5 space-y-4">
                  <p className="text-sm font-medium text-foreground">Review and save</p>
                  <div className="rounded-lg border bg-background p-4 space-y-3 text-sm">
                    <div className="flex justify-between gap-4">
                      <span className="text-muted-foreground">Platform</span>
                      <span className="font-medium">{platform}</span>
                    </div>
                    {showOrganizationScopeStep && (
                      <div className="flex justify-between gap-4">
                        <span className="text-muted-foreground">Organization scope</span>
                        <span className="font-medium text-right max-w-[200px] truncate" title={scopeLabel}>{scopeLabel}</span>
                      </div>
                    )}
                    <div className="flex justify-between gap-4">
                      <span className="text-muted-foreground">Events</span>
                      <span className="font-medium text-right max-w-[240px]">
                        {selectedEventLabels.length ? selectedEventLabels.join("; ") : "None"}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-muted-foreground">Delivery</span>
                      <span className="font-medium">{deliveryLabel}</span>
                    </div>
                    {platform === "CubeIntel" && (
                      <div className="flex justify-between gap-4">
                        <span className="text-muted-foreground">Match conditions</span>
                        <span className="font-medium text-right max-w-[280px]">
                          {cubeIntelConditionsSummary ?? "None"}
                        </span>
                      </div>
                    )}
                    {isEditingRule ? (
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-muted-foreground">Status</span>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={editingRuleEnabled}
                            onCheckedChange={setEditingRuleEnabled}
                            aria-label={editingRuleEnabled ? "Active" : "Disabled"}
                          />
                          <span className="text-sm font-medium">
                            {editingRuleEnabled ? "Active" : "Disabled"}
                          </span>
                        </div>
                      </div>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      onClick={handleSaveRule}
                      disabled={
                        saving ||
                        selectedEventLabels.length === 0 ||
                        (!deliveryMethods["In-App"] && !deliveryMethods.Email) ||
                        (showOrganizationScopeStep && effectiveOrgScope.length === 0) ||
                        Boolean(cubeIntelConditionError)
                      }
                    >
                      {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                      {isEditingRule ? "Save changes" : "Save rule"}
                    </Button>
                    <Button variant="outline" onClick={resetRuleBuilder} disabled={saving}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t mt-6">
                <Button
                  variant="outline"
                  className="bg-transparent"
                  onClick={() => {
                    const currentStepPosition = visibleStepIndexes.indexOf(stepIndex)
                    const previousVisibleStepIndex =
                      visibleStepIndexes[Math.max(0, currentStepPosition - 1)] ?? visibleStepIndexes[0] ?? 0
                    setStepIndex(previousVisibleStepIndex)
                  }}
                  disabled={stepIndex === 0}
                >
                  Back
                </Button>
                {stepIndex < lastVisibleStepIndex ? (
                  <Button
                    onClick={() => {
                      const currentStepPosition = visibleStepIndexes.indexOf(stepIndex)
                      const nextVisibleStepIndex =
                        visibleStepIndexes[Math.min(currentStepPosition + 1, visibleStepIndexes.length - 1)] ??
                        lastVisibleStepIndex
                      setStepIndex(nextVisibleStepIndex)
                    }}
                    disabled={
                      (showOrganizationScopeStep && stepIndex === 1 && effectiveOrgScope.length === 0) ||
                      (stepIndex === 2 && (selectedEventLabels.length === 0 || Boolean(cubeIntelConditionError))) ||
                      (stepIndex === 3 && !deliveryMethods["In-App"] && !deliveryMethods.Email)
                    }
                  >
                    Next
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inbox" className="mt-0 space-y-4 sm:space-y-6">
          <Card className="overflow-hidden border shadow-sm">
            <CardHeader className="flex flex-col gap-3 border-b bg-muted/20 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <BellRing className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0">
                  <CardTitle className="text-base sm:text-lg">My Notifications</CardTitle>
                  <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                    All in-app notifications. Open a notification below for details, or manage rules in Notification Settings.
                  </p>
                </div>
              </div>
              {inboxUnread > 0 && (
                <Button variant="outline" size="sm" className="shrink-0" onClick={() => markAllInboxRead()}>
                  <CheckCheck className="mr-1.5 h-3.5 w-3.5" />
                  Mark all read
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-6">
              {inboxError && (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive mb-4">
                  {inboxError}
                </div>
              )}
              {inboxLoading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : inboxItems.length === 0 ? (
                <div className="rounded-lg border border-dashed bg-muted/10 px-4 py-12 text-center text-sm text-muted-foreground">
                  No notifications yet. Create rules in Notification Settings to receive in-app and email alerts.
                </div>
              ) : (
                <div className="space-y-6">
                  {inboxGroups.map(({ label, items }) => (
                    <section key={label} className="space-y-2">
                      <h3 className="text-sm font-semibold text-foreground">{label}</h3>
                      <ul className="space-y-2">
                        {items.map((item) => {
                          const resolvedOrg =
                            item.organizationName ||
                            (item.orgId != null ? orgIdToName.get(item.orgId) : undefined)
                          const message = getMessageForNotification(item, {
                            organizationName: resolvedOrg ?? undefined,
                          })
                          const subjectTitle = getNotificationSubjectTitle(item)
                          const href = resolveNotificationHref(item)
                          const receivedAtLabel = item.receivedAt
                            ? new Date(item.receivedAt).toLocaleString(undefined, {
                                dateStyle: "short",
                                timeStyle: "short",
                              })
                            : ""
                          const metaLine = [resolvedOrg, receivedAtLabel].filter(Boolean).join(" • ")
                          return (
                            <li
                              key={item.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => {
                                if (!item.read) void markInboxRead(item.id)
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault()
                                  if (!item.read) void markInboxRead(item.id)
                                }
                              }}
                              aria-label={!item.read ? "Unread notification" : undefined}
                              className={cn(
                                "flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-3 transition-colors hover:bg-muted/30",
                                !item.read && "border-primary/20 bg-primary/5",
                              )}
                            >
                              <div className="flex w-2 shrink-0 justify-center pt-2">
                                <span
                                  className={cn(
                                    "h-2 w-2 rounded-full",
                                    item.read ? "bg-muted-foreground/30" : "bg-primary",
                                  )}
                                  aria-hidden
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  {!item.read ? (
                                    <span className="inline-flex shrink-0 items-center rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[10px] font-medium leading-none text-primary">
                                      ● New
                                    </span>
                                  ) : null}
                                  {item.platform && (
                                    <Badge variant={item.platform === "CubeX" ? "default" : "secondary"} className="text-[10px] font-normal">
                                      {item.platform}
                                    </Badge>
                                  )}
                                  <span className={cn("min-w-0 text-sm font-medium", !item.read && "text-foreground")}>
                                    {item.eventName ?? item.subjectType ?? "Notification"}
                                  </span>
                                </div>
                                {subjectTitle && (
                                  <p className="text-sm font-medium text-foreground/90 mt-1">
                                    {subjectTitle}
                                  </p>
                                )}
                                {message && (
                                  <p className="text-sm text-muted-foreground mt-1">
                                    {message}
                                  </p>
                                )}
                                {metaLine ? (
                                  <p className="mt-2 truncate text-[11px] text-muted-foreground/75">
                                    {metaLine}
                                  </p>
                                ) : null}
                                {href && (
                                  <Button variant="link" size="sm" className="mt-1 h-auto px-0 text-xs" asChild>
                                    <Link
                                      href={href}
                                      onClick={(event) => {
                                        event.stopPropagation()
                                        if (!item.read) void markInboxRead(item.id)
                                      }}
                                    >
                                      Open item
                                    </Link>
                                  </Button>
                                )}
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                onClick={(event) => {
                                  event.stopPropagation()
                                  deleteInboxNotification(item.id)
                                }}
                                aria-label="Delete notification"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </li>
                          )
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AlertDialog
        open={rulePendingDelete != null}
        onOpenChange={(open) => {
          if (!open) setRulePendingDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete notification rule?</AlertDialogTitle>
            <AlertDialogDescription>
              {rulePendingDelete
                ? `This will permanently remove "${ruleDisplayName(rulePendingDelete, eventKeyToLabel)}". This action cannot be undone.`
                : "This action cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingId != null}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deletingId != null}
              onClick={(event) => {
                event.preventDefault()
                void confirmDeleteRule()
              }}
            >
              {deletingId != null ? <Loader2 className="h-4 w-4 animate-spin" /> : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
    </SettingsAccessGuard>
  )
}
