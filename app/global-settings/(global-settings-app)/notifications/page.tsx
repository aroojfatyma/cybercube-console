"use client"

import Link from "next/link"
import { useMemo, useState, useEffect, useCallback, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { toast } from "sonner"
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
import { Bell, BellRing, Mail, Shield, Database, User, ListChecks, Loader2, Trash2, CheckCheck, Newspaper } from "lucide-react"
import { usePermissions } from "@/hooks/use-permissions"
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
  LABEL_TO_PLATFORM,
  CHANNEL_TO_BACKEND,
  BACKEND_TO_CHANNEL,
  type CubeIntelNotificationConditions,
  type NotificationPlatform,
  type DeliveryMethod,
  type NotificationEventOption,
} from "@/types/notification-center"
import { getMessageForNotification, getNotificationSubjectTitle } from "@/lib/notification-message"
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

function formatCubeIntelConditions(conditions?: CubeIntelNotificationConditions): string | null {
  if (!conditions) return null
  const parts: string[] = []
  const adversaryCountries = conditions.adversaryClaim?.countries ?? conditions.countries ?? conditions.country
  const adversaryIndustries = conditions.adversaryClaim?.industries ?? conditions.industries ?? conditions.industry
  const adversaryRegions = conditions.adversaryClaim?.regions ?? conditions.regions ?? conditions.region
  const adversaryTextTerms = conditions.adversaryClaim?.textTerms ?? conditions.textTerms ?? conditions.terms
  const newsTextTerms = conditions.news?.textTerms
  const cveVendors = conditions.cve?.vendors
  const cveProducts = conditions.cve?.products

  if (adversaryCountries?.length) parts.push(`Adversary countries: ${adversaryCountries.join(", ")}`)
  if (adversaryIndustries?.length) parts.push(`Adversary industries: ${adversaryIndustries.join(", ")}`)
  if (adversaryRegions?.length) parts.push(`Adversary regions: ${adversaryRegions.join(", ")}`)
  if (adversaryTextTerms?.length) parts.push(`Adversary text terms: ${adversaryTextTerms.join(", ")}`)
  if (newsTextTerms?.length) parts.push(`News text terms: ${newsTextTerms.join(", ")}`)
  if (cveVendors?.length) parts.push(`CVE vendors: ${cveVendors.join(", ")}`)
  if (cveProducts?.length) parts.push(`CVE products: ${cveProducts.join(", ")}`)
  return parts.length ? parts.join(" | ") : null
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
    deleteRule,
    toggleRule,
  } = useNotificationRules()
  const { organizations: meOrgs, loading: orgsLoading } = useNotificationMeOrganizations()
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
  const visibleStepIndexes = useMemo(
    () => (showOrganizationScopeStep ? [0, 1, 2, 3, 4] : [0, 2, 3, 4]),
    [showOrganizationScopeStep]
  )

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
  const orgOptions = useMemo(() => {
    const list = meOrgs.map((o) => ({ id: String(o.id), name: o.brandName }))
    if (isInternal) return [{ id: ALL_ORGANIZATIONS_VALUE, name: "All Organizations" }, ...list]
    return list
  }, [isInternal, meOrgs])

  const effectiveOrgScope =
    isInternal && organizationScope.length === 0 ? [ALL_ORGANIZATIONS_VALUE] : organizationScope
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
    setStepIndex(0)
    setSelectedEventIds({})
    setOrganizationScope(isInternal ? [ALL_ORGANIZATIONS_VALUE] : [])
    setDeliveryMethods({ "In-App": true, Email: true })
    setCubeIntelAdversaryConditions({ countries: [], industries: [], regions: [] })
    setCubeIntelCveConditions({ vendors: [], products: [] })
    setCubeIntelCveFilterQuery("")
    setCubeIntelAdversaryTermsInput("")
    setCubeIntelNewsTermsInput("")
  }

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
    const isAllOrgs = requiresOrgScope && effectiveOrgScope.includes(ALL_ORGANIZATIONS_VALUE)
    const isCubeIntelCveRule = platform === "CubeIntel" && eventKeys.includes(CUBEINTEL_CVE_EVENT)
    const orgIds =
      requiresOrgScope && !isAllOrgs
        ? effectiveOrgScope.map((id) => Number(id)).filter((n) => !Number.isNaN(n))
        : undefined
    const err = await createRule({
      platform: LABEL_TO_PLATFORM[platform],
      ...(requiresOrgScope
        ? { orgScopeType: isAllOrgs ? "ALL" : "SELECTED", orgIds }
        : isCubeIntelCveRule
          ? { orgScopeType: "ALL" }
          : {}),
      events: eventKeys,
      channels: DELIVERY_METHODS.filter((d) => deliveryMethods[d.id]).map((d) => CHANNEL_TO_BACKEND[d.id]),
      cubeIntelConditions: platform === "CubeIntel" ? normalizedCubeIntelConditions : undefined,
      isEnabled: true,
    })
    setSaving(false)
    if (err.error) {
      toast.error(err.error)
      return
    }
    toast.success("Rule created")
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
    if (err.error) toast.error(err.error)
    else toast.success("Rule deleted")
  }

  return (
    <SettingsAccessGuard allowed={canSeeNotifications} isLoading={settingsRbacLoading}>
    <div className="mx-auto w-full max-w-[1400px] space-y-8">
      <header className="space-y-1">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Bell className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Notification Center</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Subscribe to CubeX, CubeSight, and CubeIntel events. Get notified in-app or by email.
            </p>
          </div>
        </div>
      </header>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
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

        <TabsContent value="settings" className="mt-0 space-y-6">
          <Card className="overflow-hidden border shadow-sm">
            <CardHeader className="border-b bg-muted/20 px-6 py-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <ListChecks className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">Your rules</CardTitle>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      Notification rules that trigger In-App or Email. Edit or add more below.
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  className="shrink-0"
                  onClick={() => {
                    resetRuleBuilder()
                    setStepIndex(0)
                  }}
                >
                  Create rule
                </Button>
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
                  <Button
                    size="sm"
                    className="mt-4"
                    onClick={() => {
                      resetRuleBuilder()
                      setStepIndex(0)
                    }}
                  >
                    Create rule
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto px-6">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent border-b bg-muted/10">
                        <TableHead className="font-medium py-3.5">Rule</TableHead>
                        <TableHead className="font-medium w-[100px] py-3.5">Platform</TableHead>
                        <TableHead className="font-medium min-w-[200px] py-3.5">Events</TableHead>
                        <TableHead className="font-medium min-w-[140px] py-3.5">Organizations</TableHead>
                        <TableHead className="font-medium w-[120px] py-3.5">Delivery</TableHead>
                        <TableHead className="font-medium w-[110px] py-3.5 text-right">Status</TableHead>
                        <TableHead className="w-[80px] py-3.5" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rules.map((rule) => {
                        const platformLabel = PLATFORM_TO_LABEL[rule.platform] ?? rule.platform
                        const orgLabel =
                          rule.platform === "CUBEINTEL"
                            ? "Not org-scoped"
                            : rule.orgScopeType === "ALL"
                            ? "All Organizations"
                            : rule.orgIds?.length
                              ? rule.orgIds
                                  .map((id) => meOrgs.find((o) => o.id === id)?.brandName ?? id)
                                  .join(", ")
                              : "—"
                        const channels = (rule.channels ?? []).map((c) => BACKEND_TO_CHANNEL[c] ?? c)
                        const isToggling = togglingId === rule.id
                        const isDeleting = deletingId === rule.id
                        return (
                          <TableRow key={rule.id} className="group border-b transition-colors hover:bg-muted/20">
                            <TableCell className="py-4 align-top">
                              <p className="font-medium text-foreground">{ruleDisplayName(rule, eventKeyToLabel)}</p>
                              <p className="text-xs text-muted-foreground mt-0.5 font-mono">{rule.id.slice(0, 8)}</p>
                              {rule.platform === "CUBEINTEL" && formatCubeIntelConditions(rule.cubeIntelConditions) && (
                                <p className="text-xs text-muted-foreground mt-1">
                                  {formatCubeIntelConditions(rule.cubeIntelConditions)}
                                </p>
                              )}
                            </TableCell>
                            <TableCell className="py-4 align-top">
                              <Badge variant={rule.platform === "CUBEX" ? "default" : "secondary"} className="font-normal">
                                {platformLabel}
                              </Badge>
                            </TableCell>
                            <TableCell className="py-4 align-top">
                              <div className="flex flex-wrap gap-1.5">
                                {(rule.events ?? []).map((eid) => (
                                  <Badge key={eid} variant="outline" className="font-normal text-xs">
                                    {eventKeyToLabel.get(eid) ?? eid}
                                  </Badge>
                                ))}
                              </div>
                            </TableCell>
                            <TableCell className="py-4 align-top text-muted-foreground text-sm max-w-[200px]">
                              <span className="truncate block" title={orgLabel}>{orgLabel}</span>
                            </TableCell>
                            <TableCell className="py-4 align-top">
                              <div className="flex flex-wrap gap-1">
                                {channels.map((ch) => (
                                  <Badge key={ch} variant="outline" className="font-normal text-xs">
                                    {ch}
                                  </Badge>
                                ))}
                              </div>
                            </TableCell>
                            <TableCell className="py-4 align-top text-right">
                              <div className="flex items-center justify-end gap-2">
                                {isToggling ? (
                                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                ) : (
                                  <Switch
                                    checked={rule.isEnabled}
                                    onCheckedChange={() => handleToggle(rule.id, rule.isEnabled)}
                                  />
                                )}
                                <span className="text-xs text-muted-foreground tabular-nums">{rule.isEnabled ? "On" : "Off"}</span>
                              </div>
                            </TableCell>
                            <TableCell className="py-4 align-top">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={() => handleDelete(rule.id)}
                                disabled={isDeleting}
                                aria-label="Delete rule"
                              >
                                {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                              </Button>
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

          <Card className="overflow-hidden border shadow-sm">
            <CardHeader className="border-b bg-muted/10 px-6 py-4">
              <CardTitle className="text-lg">Rule builder</CardTitle>
              <p className="text-sm text-muted-foreground mt-0.5">
                Step {currentVisibleStepNumber} of {visibleStepIndexes.length} — {STEPS[stepIndex]?.label}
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
                  <p className="text-sm font-medium text-foreground">Organization scope</p>
                  <p className="text-sm text-muted-foreground">
                    {isInternal
                      ? "Choose All Organizations or one or more specific organizations."
                      : "Select organizations you belong to."}
                  </p>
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
                          <span className="text-sm">{org.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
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
                      Save rule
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

        <TabsContent value="inbox" className="mt-0 space-y-6">
          <Card className="overflow-hidden border shadow-sm">
            <CardHeader className="border-b bg-muted/20 px-6 py-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">My Notifications</CardTitle>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      All in-app notifications. Open a notification below for details, or manage rules in Notification Settings.
                    </p>
                  </div>
                </div>
                {inboxUnread > 0 && (
                  <Button variant="outline" size="sm" onClick={() => markAllInboxRead()}>
                    <CheckCheck className="mr-1.5 h-3.5 w-3.5" />
                    Mark all read
                  </Button>
                )}
              </div>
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
                <ul className="space-y-2">
                  {inboxItems.map((item) => {
                    const resolvedOrg =
                      item.organizationName ||
                      (item.orgId != null ? orgIdToName.get(item.orgId) : undefined)
                    const message = getMessageForNotification(item, {
                      organizationName: resolvedOrg ?? undefined,
                    })
                    const subjectTitle = getNotificationSubjectTitle(item)
                    const href = resolveNotificationHref(item)
                    return (
                      <li
                        key={item.id}
                        className={cn(
                          "flex items-start justify-between gap-3 rounded-lg border px-4 py-3 transition-colors hover:bg-muted/30",
                          !item.read && "bg-primary/5 border-primary/20"
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            {item.platform && (
                              <Badge variant={item.platform === "CubeX" ? "default" : "secondary"} className="text-[10px] font-normal">
                                {item.platform}
                              </Badge>
                            )}
                            <span className={cn("text-sm font-medium", !item.read && "text-foreground")}>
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
                          {resolvedOrg && (
                            <p className="text-xs text-muted-foreground mt-0.5 truncate">
                              {resolvedOrg}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {item.receivedAt
                              ? new Date(item.receivedAt).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })
                              : ""}
                          </p>
                          {href && (
                            <Button variant="link" size="sm" className="mt-1 h-auto px-0 text-xs" asChild>
                              <Link
                                href={href}
                                onClick={() => {
                                  if (!item.read) {
                                    void markInboxRead(item.id)
                                  }
                                }}
                              >
                                Open item
                              </Link>
                            </Button>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {!item.read && (
                            <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => markInboxRead(item.id)}>
                              Mark read
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => deleteInboxNotification(item.id)}
                            aria-label="Delete notification"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
    </SettingsAccessGuard>
  )
}
