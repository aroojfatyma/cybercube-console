"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useOrganizations } from "@/hooks/use-organizations"
import { getResolvedNumericOrgId } from "@/lib/cubex-org-ids"
import {
  organizationWebhooksApi,
  type WebhookAuthType,
  type WebhookDelivery,
  type WebhookDestination,
  type WebhookDestinationPayload,
  type WebhookEventCatalogItem,
  type WebhookPayloadFormat,
} from "@/lib/organization-webhooks"
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronsUpDown,
  Clock,
  Loader2,
  Lock,
  Plug,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  Trash2,
  Webhook,
} from "lucide-react"

type IntegrationCardId = "google-soar" | "generic-webhook"

const SHARED_SELECTED_ORGS_STORAGE_KEY = "shared.selectedOrganizations"
const SELECTED_ORG_STORAGE_KEY = "global-settings.webhooks.selectedOrganization"
const SELECTED_DESTINATION_STORAGE_PREFIX = "global-settings.webhooks.selectedDestination"
const MIN_REFRESH_SPINNER_MS = 500

const integrationCards = [
  {
    id: "google-soar" as IntegrationCardId,
    name: "Google SecOps SOAR",
    description: "Forward CubeX incidents and leaks into the client's SOAR workflow.",
    enabled: true,
    icon: ShieldCheck,
  },
  {
    id: "generic-webhook" as IntegrationCardId,
    name: "Generic Webhook",
    description: "Send selected CubeX events to any HTTPS endpoint that accepts JSON.",
    enabled: true,
    icon: Webhook,
  },
  {
    id: "servicenow",
    name: "ServiceNow",
    description: "Create tickets or incidents from CubeX events in a later phase.",
    enabled: false,
    icon: Settings2,
  },
  {
    id: "splunk-soar",
    name: "Splunk SOAR",
    description: "Dedicated SOAR mapping can be added after the generic webhook layer.",
    enabled: false,
    icon: Activity,
  },
]

function parseSelectedOrganizationIds(value: string | null): number[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((id) => Number(id))
      .filter((id) => Number.isFinite(id) && id > 0)
  } catch {
    return []
  }
}

function readStoredNumber(key: string): number | null {
  if (typeof window === "undefined") return null
  const value = Number(window.localStorage.getItem(key))
  return Number.isFinite(value) && value > 0 ? value : null
}

function getStoredDestinationId(organizationId: number): string | null {
  if (typeof window === "undefined") return null
  const value = window.localStorage.getItem(`${SELECTED_DESTINATION_STORAGE_PREFIX}.${organizationId}`)
  return value?.trim() || null
}

function storeSelectedDestinationId(organizationId: number, destinationId: string) {
  if (typeof window === "undefined") return
  const key = `${SELECTED_DESTINATION_STORAGE_PREFIX}.${organizationId}`
  if (destinationId === "new") {
    window.localStorage.removeItem(key)
    return
  }
  window.localStorage.setItem(key, destinationId)
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function getStatusBadgeClass(status: string) {
  const normalized = status.trim().toUpperCase()
  if (["SUCCESS", "SUCCEEDED", "DELIVERED", "COMPLETED", "OK"].includes(normalized)) {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
  }
  if (["PENDING", "QUEUED", "SCHEDULED"].includes(normalized)) {
    return "border-amber-500/30 bg-amber-500/10 text-amber-400"
  }
  if (["IN_PROGRESS", "PROCESSING", "RUNNING", "SENDING"].includes(normalized)) {
    return "border-sky-500/30 bg-sky-500/10 text-sky-400"
  }
  if (["RETRYING", "RETRY", "RETRY_SCHEDULED"].includes(normalized)) {
    return "border-orange-500/30 bg-orange-500/10 text-orange-400"
  }
  if (normalized === "SKIPPED") {
    return "border-muted-foreground/30 bg-muted/40 text-muted-foreground"
  }
  if (["FAILED", "ERROR", "DEAD"].includes(normalized)) {
    return "border-destructive/30 bg-destructive/10 text-destructive"
  }
  return "border-destructive/30 bg-destructive/10 text-destructive"
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

function defaultEventSelection(events: WebhookEventCatalogItem[]) {
  const preferred = new Set(["WEBHOOK_TEST", "NEW_INCIDENT_DETECTED", "NEW_LEAKS_FOUND"])
  const selected: Record<string, boolean> = {}
  events.forEach((event) => {
    selected[event.key] = preferred.has(event.key)
  })
  return selected
}

function getDefaultDestinationName(integrationId: IntegrationCardId) {
  return integrationId === "google-soar" ? "Google SecOps SOAR" : "Generic Webhook"
}

function parseCustomHeaders(input: string): Record<string, string> {
  const trimmed = input.trim()
  if (!trimmed) return {}

  const parsed = JSON.parse(trimmed)
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Custom headers must be a JSON object.")
  }

  return Object.fromEntries(
    Object.entries(parsed as Record<string, unknown>)
      .map(([key, value]) => [key.trim(), String(value ?? "").trim()])
      .filter(([key, value]) => key.length > 0 && value.length > 0),
  )
}

function normalizeWebhookUrl(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) {
    throw new Error("Webhook URL is required.")
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  const normalizedHttps = withProtocol.replace(/^http:\/\//i, "https://")

  try {
    const url = new URL(normalizedHttps)
    if (!url.hostname) {
      throw new Error()
    }
    return url.toString()
  } catch {
    throw new Error("Enter a valid webhook URL.")
  }
}

function getAuthHelperText(authType: WebhookAuthType, hasExistingToken: boolean) {
  if (authType === "BEARER") {
    return hasExistingToken ? "Leave blank to keep the existing token." : "Required for Bearer token auth."
  }
  if (authType === "HEADER") {
    return "Add required auth headers in Custom headers below."
  }
  return "No auth token will be sent."
}

export default function GlobalIntegrationsPage() {
  const { organizations, selectedOrganizationId } = useOrganizations()
  const [selectedIntegration, setSelectedIntegration] = useState<IntegrationCardId>("google-soar")
  const [selectedOrgId, setSelectedOrgId] = useState<number | null>(null)
  const [eventCatalog, setEventCatalog] = useState<WebhookEventCatalogItem[]>([])
  const [destinations, setDestinations] = useState<WebhookDestination[]>([])
  const [selectedDestinationId, setSelectedDestinationId] = useState<string>("new")
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isTesting, setIsTesting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isManualRefreshing, setIsManualRefreshing] = useState(false)
  const [isRefreshingLogs, setIsRefreshingLogs] = useState(false)
  const [isPreparingNewDestination, setIsPreparingNewDestination] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isOrganizationPickerOpen, setIsOrganizationPickerOpen] = useState(false)

  const [enabled, setEnabled] = useState(true)
  const [destinationName, setDestinationName] = useState("Google SecOps SOAR")
  const [webhookUrl, setWebhookUrl] = useState("")
  const [authType, setAuthType] = useState<WebhookAuthType>("NONE")
  const [authToken, setAuthToken] = useState("")
  const [customHeadersInput, setCustomHeadersInput] = useState("")
  const [selectedEvents, setSelectedEvents] = useState<Record<string, boolean>>({})

  const organizationOptions = useMemo(
    () =>
      organizations
        .map((organization) => {
          const numericId = getResolvedNumericOrgId(organization)
          if (numericId == null) return null
          return {
            id: numericId,
            name: organization.name,
          }
        })
        .filter((option): option is { id: number; name: string } => option != null),
    [organizations],
  )

  const selectedDestination = useMemo(
    () => destinations.find((destination) => destination.id === selectedDestinationId) ?? null,
    [destinations, selectedDestinationId],
  )

  const selectedEventKeys = useMemo(
    () => Object.entries(selectedEvents).filter(([, selected]) => selected).map(([key]) => key),
    [selectedEvents],
  )

  const activeIntegration = integrationCards.find((integration) => integration.id === selectedIntegration)
  const selectedOrganizationOption = organizationOptions.find((organization) => organization.id === selectedOrgId) ?? null
  const payloadFormat: WebhookPayloadFormat =
    selectedIntegration === "google-soar" ? "GOOGLE_SECOPS_SOAR_V1" : "GENERIC_V1"

  const handleIntegrationChange = (integrationId: IntegrationCardId) => {
    setSelectedIntegration(integrationId)
    if (selectedDestinationId === "new") {
      setDestinationName(getDefaultDestinationName(integrationId))
    }
  }

  useEffect(() => {
    if (selectedOrgId != null || organizationOptions.length === 0) return

    const sharedSelection =
      typeof window !== "undefined"
        ? parseSelectedOrganizationIds(window.localStorage.getItem(SHARED_SELECTED_ORGS_STORAGE_KEY))
        : []
    const storedOrgId = readStoredNumber(SELECTED_ORG_STORAGE_KEY)
    if (storedOrgId && organizationOptions.some((organization) => organization.id === storedOrgId)) {
      // Selected organization is persisted outside React by the module header.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedOrgId(storedOrgId)
      return
    }

    const sharedOrgId = sharedSelection.find((id) => organizationOptions.some((organization) => organization.id === id))
    if (sharedOrgId) {
      setSelectedOrgId(sharedOrgId)
      return
    }

    const selectedOrganization = organizations.find((organization) => organization.id === selectedOrganizationId)
    const selectedNumericId = selectedOrganization ? getResolvedNumericOrgId(selectedOrganization) : null
    setSelectedOrgId(selectedNumericId ?? organizationOptions[0].id)
  }, [organizationOptions, organizations, selectedOrgId, selectedOrganizationId])

  useEffect(() => {
    if (typeof window === "undefined") return

    const handleSharedSelectionChange = (event: Event) => {
      const detail = (event as CustomEvent<{ selectedOrganizations?: number[] }>).detail
      const nextOrgId = detail?.selectedOrganizations?.find((id) =>
        organizationOptions.some((organization) => organization.id === Number(id)),
      )
      if (nextOrgId) {
        setSelectedOrgId(Number(nextOrgId))
      }
    }

    window.addEventListener("organizations-selection-changed", handleSharedSelectionChange)
    return () => window.removeEventListener("organizations-selection-changed", handleSharedSelectionChange)
  }, [organizationOptions])

  const resetForm = useCallback((events: WebhookEventCatalogItem[]) => {
    setSelectedDestinationId("new")
    setEnabled(true)
    setDestinationName(getDefaultDestinationName(selectedIntegration))
    setWebhookUrl("")
    setAuthType("NONE")
    setAuthToken("")
    setCustomHeadersInput("")
    setSelectedEvents(defaultEventSelection(events))
    setDeliveries([])
  }, [selectedIntegration])

  const hydrateFormFromDestination = useCallback(
    (destination: WebhookDestination, events: WebhookEventCatalogItem[]) => {
      setSelectedDestinationId(destination.id)
      setEnabled(destination.enabled)
      setDestinationName(destination.name)
      setWebhookUrl(destination.urlMasked ?? "")
      setAuthType(destination.authType)
      setAuthToken("")
      setCustomHeadersInput("")
      setSelectedEvents(
        Object.fromEntries(events.map((event) => [event.key, destination.subscribedEvents.includes(event.key)])),
      )
    },
    [],
  )

  const loadWebhookData = useCallback(async () => {
    if (selectedOrgId == null) return

    setIsLoading(true)
    try {
      const [events, destinationList] = await Promise.all([
        organizationWebhooksApi.getEventCatalog(selectedOrgId),
        organizationWebhooksApi.listDestinations(selectedOrgId),
      ])

      setEventCatalog(events)
      setDestinations(destinationList)

      if (selectedDestinationId === "new") {
        resetForm(events)
      } else {
        const currentDestination = destinationList.find((destination) => destination.id === selectedDestinationId)
        const storedDestinationId = getStoredDestinationId(selectedOrgId)
        const storedDestination = storedDestinationId
          ? destinationList.find((destination) => destination.id === storedDestinationId)
          : null
        const nextDestination = currentDestination ?? storedDestination ?? destinationList[0] ?? null
        if (nextDestination) {
          hydrateFormFromDestination(nextDestination, events)
        } else {
          resetForm(events)
        }
      }
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to load webhook integration data."))
    } finally {
      setIsLoading(false)
    }
  }, [hydrateFormFromDestination, resetForm, selectedDestinationId, selectedOrgId])

  const handleManualRefresh = async () => {
    setIsManualRefreshing(true)
    try {
      await Promise.all([loadWebhookData(), sleep(MIN_REFRESH_SPINNER_MS)])
    } finally {
      setIsManualRefreshing(false)
    }
  }

  const handleRefreshLogs = async () => {
    setIsRefreshingLogs(true)
    try {
      await Promise.all([loadDeliveries(), sleep(MIN_REFRESH_SPINNER_MS)])
    } finally {
      setIsRefreshingLogs(false)
    }
  }

  const handleNewDestination = async () => {
    setIsPreparingNewDestination(true)
    try {
      resetForm(eventCatalog)
      if (selectedOrgId != null) {
        storeSelectedDestinationId(selectedOrgId, "new")
      }
      await sleep(250)
    } finally {
      setIsPreparingNewDestination(false)
    }
  }

  useEffect(() => {
    // Fetching remote integration state is the side effect for this page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadWebhookData()
  }, [loadWebhookData])

  const loadDeliveries = useCallback(async () => {
    if (selectedOrgId == null || selectedDestinationId === "new") {
      setDeliveries([])
      return
    }

    try {
      const response = await organizationWebhooksApi.listDeliveries(selectedOrgId, selectedDestinationId)
      setDeliveries(response.data)
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to load webhook delivery logs."))
    }
  }, [selectedDestinationId, selectedOrgId])

  useEffect(() => {
    // Fetching remote delivery state is the side effect for this page.
    void loadDeliveries()
  }, [loadDeliveries])

  const buildPayload = (forUpdate: boolean): WebhookDestinationPayload | Partial<WebhookDestinationPayload> => {
    if (!destinationName.trim()) throw new Error("Destination name is required.")
    if (selectedEventKeys.length === 0) throw new Error("Select at least one event.")
    const normalizedWebhookUrl = normalizeWebhookUrl(webhookUrl)
    const hasExistingToken = selectedDestinationId !== "new" && Boolean(selectedDestination?.hasAuthToken)
    if (authType === "BEARER" && !authToken.trim() && !hasExistingToken) {
      throw new Error("Bearer token is required for this authentication type.")
    }

    const payload: WebhookDestinationPayload = {
      name: destinationName.trim(),
      url: normalizedWebhookUrl,
      enabled,
      subscribedEvents: selectedEventKeys,
      authType,
      customHeaders: forUpdate && !customHeadersInput.trim() ? {} : parseCustomHeaders(customHeadersInput),
      filters: {},
      payloadFormat,
    }

    if (authType === "BEARER" && authToken.trim()) {
      payload.authToken = authToken.trim()
    }

    if (forUpdate && !customHeadersInput.trim()) {
      const payloadWithoutHeaders: Partial<WebhookDestinationPayload> = { ...payload }
      delete payloadWithoutHeaders.customHeaders
      return payloadWithoutHeaders
    }

    return payload
  }

  const handleSave = async () => {
    if (selectedOrgId == null) return

    setIsSaving(true)
    try {
      let saved: WebhookDestination
      if (selectedDestinationId === "new") {
        saved = await organizationWebhooksApi.createDestination(selectedOrgId, buildPayload(false) as WebhookDestinationPayload)
        toast.success("Webhook destination created.")
      } else {
        saved = await organizationWebhooksApi.updateDestination(selectedOrgId, selectedDestinationId, buildPayload(true))
        toast.success("Webhook destination updated.")
      }

      setDestinations((current) => {
        const exists = current.some((destination) => destination.id === saved.id)
        return exists
          ? current.map((destination) => (destination.id === saved.id ? saved : destination))
          : [saved, ...current]
      })
      storeSelectedDestinationId(selectedOrgId, saved.id)
      const freshDestinations = await organizationWebhooksApi.listDestinations(selectedOrgId)
      const freshSavedDestination = freshDestinations.find((destination) => destination.id === saved.id) ?? saved
      setDestinations(
        freshDestinations.some((destination) => destination.id === freshSavedDestination.id)
          ? freshDestinations
          : [freshSavedDestination, ...freshDestinations],
      )
      hydrateFormFromDestination(freshSavedDestination, eventCatalog)
      void organizationWebhooksApi.listDeliveries(selectedOrgId, saved.id).then((response) => setDeliveries(response.data))
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to save webhook destination."))
    } finally {
      setIsSaving(false)
    }
  }

  const handleTest = async () => {
    if (selectedOrgId == null || selectedDestinationId === "new") {
      toast.error("Save the webhook destination before sending a test event.")
      return
    }

    setIsTesting(true)
    try {
      const result = await organizationWebhooksApi.testDestination(selectedOrgId, selectedDestinationId)
      if (result.status?.toLowerCase() === "skipped") {
        toast.info("Test skipped because this destination is disabled.")
      } else {
        toast.success(`Test event queued${result.jobId ? ` (${result.jobId})` : ""}.`)
      }
      await loadDeliveries()
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to send test event."))
    } finally {
      setIsTesting(false)
    }
  }

  const handleDelete = async () => {
    if (selectedOrgId == null || selectedDestinationId === "new") return
    const destinationNameForMessage = selectedDestination?.name ?? "destination"

    setIsDeleting(true)
    try {
      await organizationWebhooksApi.deleteDestination(selectedOrgId, selectedDestinationId)
      toast.success(`Deleted ${destinationNameForMessage}.`)
      const deletedDestinationId = selectedDestinationId
      setDestinations((current) => current.filter((destination) => destination.id !== deletedDestinationId))
      storeSelectedDestinationId(selectedOrgId, "new")
      resetForm(eventCatalog)
      const freshDestinations = await organizationWebhooksApi.listDestinations(selectedOrgId)
      setDestinations(freshDestinations.filter((destination) => destination.id !== deletedDestinationId))
      setIsDeleteDialogOpen(false)
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to delete webhook destination."))
    } finally {
      setIsDeleting(false)
    }
  }

  const handleDestinationChange = (destinationId: string) => {
    if (selectedOrgId != null) {
      storeSelectedDestinationId(selectedOrgId, destinationId)
    }
    if (destinationId === "new") {
      resetForm(eventCatalog)
      return
    }

    const destination = destinations.find((item) => item.id === destinationId)
    if (destination) {
      hydrateFormFromDestination(destination, eventCatalog)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Plug className="h-5 w-5 text-primary" />
            <h1 className="text-3xl font-bold">System Integrations</h1>
          </div>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Configure outbound webhook destinations for organization-scoped CubeX events. Google SecOps SOAR and
            Generic Webhook are available now; additional destinations remain locked until backend mapping is ready.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="min-w-[118px] bg-transparent"
            onClick={() => void handleManualRefresh()}
            disabled={isLoading || isManualRefreshing}
          >
            {isLoading || isManualRefreshing ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-4 w-4" />
            )}
            {isLoading || isManualRefreshing ? "Refreshing..." : "Refresh"}
          </Button>
          <Button onClick={() => void handleNewDestination()} disabled={isLoading || isPreparingNewDestination}>
            {isPreparingNewDestination ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Webhook className="mr-2 h-4 w-4" />
            )}
            {isPreparingNewDestination ? "Preparing..." : "New Destination"}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {integrationCards.map((integration) => {
          const Icon = integration.icon
          const isSelected = integration.id === selectedIntegration
          return (
            <Card
              key={integration.id}
              className={`border bg-card/70 transition ${
                isSelected ? "border-primary/60 shadow-sm shadow-primary/10" : "border-border"
              } ${integration.enabled ? "cursor-pointer hover:border-primary/40" : "opacity-70"}`}
              onClick={() => {
                if (integration.enabled) handleIntegrationChange(integration.id as IntegrationCardId)
              }}
            >
              <CardHeader className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg border border-border bg-background/60 p-2">
                    <Icon className="h-5 w-5 text-primary" />
                  </div>
                  {!integration.enabled ? (
                    <div className="rounded-full border border-border bg-background/70 p-1.5 text-muted-foreground">
                      <Lock className="h-3.5 w-3.5" />
                    </div>
                  ) : null}
                </div>
                <div>
                  <CardTitle className="text-base">{integration.name}</CardTitle>
                  <CardDescription className="mt-1 text-xs leading-relaxed">{integration.description}</CardDescription>
                </div>
              </CardHeader>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]">
        <Card className="border border-border bg-card/70">
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="text-base">Webhook Destination</CardTitle>
                <CardDescription>
                  Save a destination for one organization, then send test events and review delivery logs.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="destination-enabled" className="text-xs text-muted-foreground">
                  Enabled
                </Label>
                <Switch id="destination-enabled" checked={enabled} onCheckedChange={setEnabled} />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Organization</Label>
                <Popover open={isOrganizationPickerOpen} onOpenChange={setIsOrganizationPickerOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={isOrganizationPickerOpen}
                      className="w-full justify-between bg-transparent"
                    >
                      <span className="truncate">{selectedOrganizationOption?.name ?? "Select organization"}</span>
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                    <Command shouldFilter>
                      <CommandInput placeholder="Search organizations..." className="h-9" />
                      <CommandList className="max-h-[320px]">
                        <CommandEmpty>No organization found.</CommandEmpty>
                        <CommandGroup>
                          {organizationOptions.map((organization) => (
                            <CommandItem
                              key={organization.id}
                              value={`${organization.name} ${organization.id}`}
                              onSelect={() => {
                                setSelectedOrgId(organization.id)
                                if (typeof window !== "undefined") {
                                  window.localStorage.setItem(SELECTED_ORG_STORAGE_KEY, String(organization.id))
                                }
                                setIsOrganizationPickerOpen(false)
                              }}
                            >
                              <Check
                                className={`h-4 w-4 ${
                                  selectedOrgId === organization.id ? "opacity-100" : "opacity-0"
                                }`}
                              />
                              <span className="truncate">{organization.name}</span>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <Label>Saved destination</Label>
                <Select value={selectedDestinationId} onValueChange={handleDestinationChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="New destination" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">New destination</SelectItem>
                    {destinations.map((destination) => (
                      <SelectItem key={destination.id} value={destination.id}>
                        {destination.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="destination-name">Destination name</Label>
                <Input
                  id="destination-name"
                  value={destinationName}
                  onChange={(event) => setDestinationName(event.target.value)}
                  placeholder="Google SecOps SOAR"
                />
              </div>
              <div className="space-y-2">
                <Label>Destination type</Label>
                <Select value={selectedIntegration} onValueChange={(value) => handleIntegrationChange(value as IntegrationCardId)}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select destination" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="google-soar">Google SecOps SOAR</SelectItem>
                    <SelectItem value="generic-webhook">Generic Webhook</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="webhook-url">Webhook URL</Label>
                <Input
                  id="webhook-url"
                  value={webhookUrl}
                  onChange={(event) => setWebhookUrl(event.target.value)}
                  placeholder="https://example.com/webhooks/cubex"
                />
                <p className="text-xs text-muted-foreground">Backend validates and stores the URL securely.</p>
              </div>
              <div className="space-y-2">
                <Label>Authentication</Label>
                <Select
                  value={authType}
                  onValueChange={(value) => {
                    const nextAuthType = value as WebhookAuthType
                    setAuthType(nextAuthType)
                    if (nextAuthType === "NONE") {
                      setAuthToken("")
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select auth type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">No auth</SelectItem>
                    <SelectItem value="BEARER">Bearer token</SelectItem>
                    <SelectItem value="HEADER">Custom header</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {authType === "BEARER" ? (
                <div className="space-y-2">
                  <Label htmlFor="auth-token">Token / secret</Label>
                  <Input
                    id="auth-token"
                    type="password"
                    value={authToken}
                    onChange={(event) => setAuthToken(event.target.value)}
                    placeholder={selectedDestination?.hasAuthToken ? "Leave blank to keep existing token" : "Enter bearer token"}
                  />
                  <p className="text-xs text-muted-foreground">
                    {getAuthHelperText(authType, Boolean(selectedDestination?.hasAuthToken))}
                  </p>
                </div>
              ) : (
                <div className="flex items-end rounded-lg border border-border bg-background/40 p-3 text-xs text-muted-foreground">
                  {getAuthHelperText(authType, Boolean(selectedDestination?.hasAuthToken))}
                </div>
              )}
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="custom-headers">Custom headers</Label>
                <Textarea
                  id="custom-headers"
                  rows={3}
                  value={customHeadersInput}
                  onChange={(event) => setCustomHeadersInput(event.target.value)}
                  placeholder='{"X-Custom-Source": "cubex"}'
                />
                {selectedDestination?.customHeaderKeys?.length ? (
                  <p className="text-xs text-muted-foreground">
                    Stored header keys: {selectedDestination.customHeaderKeys.join(", ")}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background/40 p-3">
              <div>
                <p className="text-sm font-medium">{activeIntegration?.name}</p>
                <p className="text-xs text-muted-foreground">
                  {selectedEventKeys.length} event{selectedEventKeys.length === 1 ? "" : "s"} selected. Payload format:{" "}
                  <code>{payloadFormat}</code>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedDestinationId !== "new" ? (
                  <Button
                    variant="outline"
                    className="bg-transparent text-destructive hover:text-destructive"
                    onClick={() => setIsDeleteDialogOpen(true)}
                    disabled={isDeleting || isSaving}
                  >
                    {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                    Delete
                  </Button>
                ) : null}
                <Button variant="outline" className="bg-transparent" onClick={handleSave} disabled={isSaving || isLoading}>
                  {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {selectedDestinationId === "new" ? "Create Destination" : "Save Changes"}
                </Button>
                <Button onClick={handleTest} disabled={isTesting || selectedDestinationId === "new"}>
                  {isTesting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                  Send Test Event
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card/70">
          <CardHeader>
            <CardTitle className="text-base">Event Selection</CardTitle>
            <CardDescription>Events are loaded from the backend catalog for the selected organization.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading && eventCatalog.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-background/40 p-3 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading event catalog...
              </div>
            ) : eventCatalog.length === 0 ? (
              <div className="rounded-lg border border-border bg-background/40 p-3 text-sm text-muted-foreground">
                No webhook events are available for this organization yet.
              </div>
            ) : (
              eventCatalog.map((eventOption) => (
                <div key={eventOption.key} className="rounded-lg border border-border bg-background/40 p-3">
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id={eventOption.key}
                      className="mt-0.5"
                      checked={Boolean(selectedEvents[eventOption.key])}
                      onCheckedChange={(checked) =>
                        setSelectedEvents((current) => ({ ...current, [eventOption.key]: checked === true }))
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <Label htmlFor={eventOption.key} className="text-sm font-medium">
                        {eventOption.label}
                      </Label>
                      <code className="mt-2 inline-block rounded bg-muted px-2 py-1 text-[11px] text-muted-foreground">
                        {eventOption.key}
                      </code>
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="border border-border bg-card/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Active Scope
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Create organization-scoped webhook destinations and subscribe them to backend-provided CubeX events.</p>
          </CardContent>
        </Card>
        <Card className="border border-border bg-card/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4 text-primary" />
              Delivery Flow
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Enabled destinations can queue test events and produce delivery jobs for support visibility.</p>
          </CardContent>
        </Card>
        <Card className="border border-border bg-card/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              Secret Handling
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Tokens are write-only in the UI. Existing token values are masked by backend responses.</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="text-base">Delivery Logs</CardTitle>
              <CardDescription>Recent delivery jobs for the selected webhook destination.</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="min-w-[132px] bg-transparent"
              onClick={() => void handleRefreshLogs()}
              disabled={selectedDestinationId === "new" || isRefreshingLogs}
            >
              {isRefreshingLogs ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              {isRefreshingLogs ? "Refreshing..." : "Refresh Logs"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border bg-card/60">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Event</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Attempts</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Error</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deliveries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-6 text-center text-sm text-muted-foreground">
                      {selectedDestinationId === "new" ? "Save a destination to view delivery logs." : "No deliveries found."}
                    </TableCell>
                  </TableRow>
                ) : (
                  deliveries.map((log) => (
                    <TableRow key={log.id} className="text-sm">
                      <TableCell className="max-w-[180px] truncate font-semibold text-foreground">{log.id}</TableCell>
                      <TableCell>
                        <code className="rounded bg-muted px-2 py-1 text-xs text-muted-foreground">{log.eventKey}</code>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={getStatusBadgeClass(log.status)}>
                          {log.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{log.attemptCount}</TableCell>
                      <TableCell className="text-muted-foreground">{formatDateTime(log.createdAt)}</TableCell>
                      <TableCell className="text-muted-foreground">{formatDateTime(log.completedAt)}</TableCell>
                      <TableCell className="max-w-[260px] truncate text-muted-foreground">{log.lastError || "-"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete webhook destination?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove {selectedDestination?.name ? `"${selectedDestination.name}"` : "this destination"} and stop
              CubeX from sending selected events to its webhook URL. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={isDeleting}
              onClick={(event) => {
                event.preventDefault()
                void handleDelete()
              }}
            >
              {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Delete destination
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
