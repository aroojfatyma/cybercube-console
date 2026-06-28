"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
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
import { TaxiiApiKeysPanel } from "@/components/taxii-api-keys-panel"
import { useOrganizations } from "@/hooks/use-organizations"
import { usePermissions } from "@/hooks/use-permissions"
import { useSettingsRbac } from "@/hooks/use-settings-rbac"
import { SettingsAccessGuard } from "@/components/global-settings/settings-access-guard"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { getResolvedNumericOrgId } from "@/lib/cubex-org-ids"
import { fetchWithAuth } from "@/lib/utils"
import {
  organizationWebhooksApi,
  type InternalWebhookDeliveryLog,
  type WebhookAuthType,
  type WebhookAuditLog,
  type WebhookDelivery,
  type WebhookDestination,
  type WebhookDestinationPayload,
  type WebhookEventCatalogItem,
  type WebhookPayloadFormat,
  type WebhookTestResponse,
} from "@/lib/organization-webhooks"
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronsUpDown,
  Copy,
  KeyRound,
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
type IntegrationCatalogCardId = IntegrationCardId | "taxii" | "servicenow" | "splunk-soar"
type IntegrationPanelId = "webhooks" | "taxii"
type IntegrationPageView = "all" | "my" | "detail"
type MyIntegrationTabId = "webhooks" | "taxii"
type WebhookOrganizationFilter = "all" | string
type WebhookTypeFilter = "all" | IntegrationCardId
type WebhookStatusFilter = "all" | "enabled" | "disabled"

type TaxiiSubscriptionFilter = "all" | string
type TaxiiStatusFilter = "all" | string
type TaxiiCollectionFilter = "all" | string

type FilterOption = {
  value: string
  label: string
}
type WebhookDetailIntent = "create" | "view" | "edit"
type DestinationFormMode = "create" | "view" | "edit"
type IntegrationFilterId = "all" | IntegrationCardId
type WizardStep = "setup" | "events" | "test" | "review"

const GOOGLE_SECOPS_DEFAULT_CUSTOM_HEADERS = {
  "X-Custom-Source": "cubex",
}

type TaxiiCollectionOption = {
  id: string
  collectionId: string
  title: string
  description: string | null
}

type TaxiiKey = {
  id: string
  clientName: string
  subscriptionId: number
  keyPrefix: string | null
  status: string
  rateLimit: number | null
  createdAt: string
  revokedAt: string | null
  disabledReason: string | null
  lastUsedAt: string | null
  collections: TaxiiCollectionOption[]
}

type TaxiiKeysResponse = {
  subscriptionHasAccess: boolean
  availableCollections: TaxiiCollectionOption[]
  keys: TaxiiKey[]
}

type TaxiiEnabledSubscription = {
  id: number
  name: string
  publicId: string | null
}

type TaxiiSubscriptionsResponse = {
  subscriptions: TaxiiEnabledSubscription[]
}

type TaxiiAccessResponse = {
  subscriptionId: number
  subscriptionName: string | null
  publicId: string | null
  subscriptionHasAccess: boolean
  availableCollections: TaxiiCollectionOption[]
}

type TaxiiSummaryRow = TaxiiKey & {
  subscriptionName: string
  subscriptionPublicId: string | null
}

const SHARED_SELECTED_ORGS_STORAGE_KEY = "shared.selectedOrganizations"
const SELECTED_ORG_STORAGE_KEY = "global-settings.webhooks.selectedOrganization"
const SELECTED_DESTINATION_STORAGE_PREFIX = "global-settings.webhooks.selectedDestination"
const MIN_REFRESH_SPINNER_MS = 500

const wizardSteps: Array<{ id: WizardStep; label: string }> = [
  { id: "setup", label: "Setup" },
  { id: "events", label: "Event Selection" },
  { id: "test", label: "Testing" },
  { id: "review", label: "Review & Activate" },
]

const integrationCards = [
  {
    id: "taxii" as IntegrationCatalogCardId,
    name: "TAXII 2.1",
    description: "Pull threat intelligence feeds into external security tools using TAXII/STIX.",
    enabled: true,
    icon: KeyRound,
  },
  {
    id: "google-soar" as IntegrationCatalogCardId,
    name: "Google SecOps SOAR",
    description: "Forward selected events or alerts into a SOAR workflow.",
    enabled: true,
    icon: ShieldCheck,
  },
  {
    id: "generic-webhook" as IntegrationCatalogCardId,
    name: "Generic Webhook",
    description: "Send selected events or alerts to any HTTPS endpoint that accepts JSON.",
    enabled: true,
    icon: Webhook,
  },
  {
    id: "servicenow" as IntegrationCatalogCardId,
    name: "ServiceNow",
    description: "Forward selected events or alerts to an external platform.",
    enabled: false,
    icon: Settings2,
  },
  {
    id: "splunk-soar" as IntegrationCatalogCardId,
    name: "Splunk SOAR",
    description: "Forward selected events or alerts to an external platform.",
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

function formatTaxiiKeyPrefix(value: string | null) {
  if (!value) return "No prefix stored"
  return `${value}****`
}

async function readJsonResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = typeof data?.error === "string" ? data.error : "Request failed"
    throw new Error(message)
  }
  return data as T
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

function getDefaultCustomHeadersInput(integrationId: IntegrationCardId) {
  return integrationId === "google-soar" ? JSON.stringify(GOOGLE_SECOPS_DEFAULT_CUSTOM_HEADERS, null, 2) : ""
}

function getIntegrationIdFromPayloadFormat(payloadFormat: WebhookPayloadFormat): IntegrationCardId {
  return payloadFormat === "GOOGLE_SECOPS_SOAR_V1" ? "google-soar" : "generic-webhook"
}

function getDestinationTypeLabel(payloadFormat: WebhookPayloadFormat) {
  return getDefaultDestinationName(getIntegrationIdFromPayloadFormat(payloadFormat))
}

function formatDestinationId(destinationId: string) {
  return destinationId.length > 12 ? `${destinationId.slice(0, 8)}...${destinationId.slice(-4)}` : destinationId
}

function getAuditActionLabel(action: string) {
  return action
    .replace(/_WEBHOOK_DESTINATION$/, "")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

function getAuditActor(log: WebhookAuditLog) {
  return log.user?.email || log.user?.username || (log.userId ? `User #${log.userId}` : "-")
}

function formatAuditMetadata(log: WebhookAuditLog) {
  const metadata = log.metadata
  const parts: string[] = []

  if (typeof metadata.destinationName === "string") {
    parts.push(metadata.destinationName)
  }
  if (typeof metadata.organizationId === "number" || typeof metadata.organizationId === "string") {
    parts.push(`Org ${metadata.organizationId}`)
  }
  if (typeof metadata.payloadFormat === "string") {
    parts.push(metadata.payloadFormat)
  }
  if (Array.isArray(metadata.subscribedEvents) && metadata.subscribedEvents.length > 0) {
    parts.push(`${metadata.subscribedEvents.length} event${metadata.subscribedEvents.length === 1 ? "" : "s"}`)
  }
  if (parts.length === 0 && typeof metadata.url === "string") {
    parts.push(metadata.url)
  }

  return parts.join(" - ") || log.details || log.target || "-"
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

type IntegrationTablePaginationProps = {
  totalItems: number
  itemLabel: string
  currentPage: number
  pageSize: number
  pageSizeOptions?: number[]
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
}

function IntegrationTablePagination({
  totalItems,
  itemLabel,
  currentPage,
  pageSize,
  pageSizeOptions = [10, 25, 50],
  onPageChange,
  onPageSizeChange,
}: IntegrationTablePaginationProps) {
  if (totalItems === 0) return null

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safePage = Math.min(Math.max(currentPage, 1), totalPages)
  const startItem = (safePage - 1) * pageSize + 1
  const endItem = Math.min(safePage * pageSize, totalItems)

  const goToPage = (page: number) => {
    if (!Number.isFinite(page)) return
    onPageChange(Math.min(Math.max(Math.trunc(page), 1), totalPages))
  }

  return (
    <div className="flex flex-col gap-3 border-t border-border px-3 py-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2">
        <Select
          value={String(pageSize)}
          onValueChange={(value) => {
            onPageSizeChange(Number(value))
            onPageChange(1)
          }}
        >
          <SelectTrigger className="h-8 w-[76px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {pageSizeOptions.map((option) => (
              <SelectItem key={option} value={String(option)}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span>{itemLabel} per page</span>
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:justify-end">
        <span>
          Showing {startItem}-{endItem} of {totalItems} {itemLabel}
        </span>
        <Button
          variant="outline"
          size="sm"
          className="h-8 w-8 bg-transparent p-0"
          disabled={safePage <= 1}
          onClick={() => goToPage(safePage - 1)}
        >
          ‹
        </Button>
        <div className="flex items-center gap-2">
          <span>Page</span>
          <Input
            type="number"
            min={1}
            max={totalPages}
            value={safePage}
            onChange={(event) => goToPage(Number(event.target.value))}
            className="h-8 w-16 text-center"
          />
          <span>of {totalPages}</span>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-8 w-8 bg-transparent p-0"
          disabled={safePage >= totalPages}
          onClick={() => goToPage(safePage + 1)}
        >
          ›
        </Button>
      </div>
    </div>
  )
}

function IntegrationFilterSelect({
  label,
  value,
  options,
  onValueChange,
}: {
  label: string
  value: string
  options: FilterOption[]
  onValueChange: (value: string) => void
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger className="h-9 min-w-[180px] bg-transparent">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export default function GlobalIntegrationsPage() {
  const searchParams = useSearchParams()
  const initialIntegrationPanel: IntegrationPanelId = searchParams.get("integration") === "taxii" ? "taxii" : "webhooks"
  const initialPageView: IntegrationPageView = searchParams.get("integration") ? "detail" : "all"
  const { organizations, selectedOrganizationId } = useOrganizations()
  const { isInternal } = usePermissions()
  const { canSeeIntegrations, isLoading: settingsRbacLoading } = useSettingsRbac()
  const { profile, isLoading: profileLoading } = useCurrentUserProfile()
  const [pageView, setPageView] = useState<IntegrationPageView>(initialPageView)
  const [myIntegrationTab, setMyIntegrationTab] = useState<MyIntegrationTabId>("webhooks")
  const [activeIntegrationPanel, setActiveIntegrationPanel] = useState<IntegrationPanelId>(initialIntegrationPanel)
  const [webhookDetailIntent, setWebhookDetailIntent] = useState<WebhookDetailIntent>("create")
  const [selectedIntegration, setSelectedIntegration] = useState<IntegrationCardId>("google-soar")
  const [integrationFilter, setIntegrationFilter] = useState<IntegrationFilterId>("all")
  const [selectedOrgId, setSelectedOrgId] = useState<number | null>(null)
  const [eventCatalog, setEventCatalog] = useState<WebhookEventCatalogItem[]>([])
  const [destinations, setDestinations] = useState<WebhookDestination[]>([])
  const [savedDestinations, setSavedDestinations] = useState<WebhookDestination[]>([])
  const [selectedDestinationId, setSelectedDestinationId] = useState<string>("new")
  const [formMode, setFormMode] = useState<DestinationFormMode>("create")
  const [wizardStep, setWizardStep] = useState<WizardStep>("setup")
  const [lastTestResult, setLastTestResult] = useState<WebhookTestResponse | null>(null)
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([])
  const [internalDeliveryLogs, setInternalDeliveryLogs] = useState<InternalWebhookDeliveryLog[]>([])
  const [internalDeliveryLogsTotal, setInternalDeliveryLogsTotal] = useState(0)
  const [auditLogs, setAuditLogs] = useState<WebhookAuditLog[]>([])
  const [auditLogsTotal, setAuditLogsTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [hasLoadedWebhookSummary, setHasLoadedWebhookSummary] = useState(false)
  const [hasLoadedAllDestinations, setHasLoadedAllDestinations] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isTesting, setIsTesting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isRefreshingLogs, setIsRefreshingLogs] = useState(false)
  const [isRefreshingInternalLogs, setIsRefreshingInternalLogs] = useState(false)
  const [isRefreshingAuditLogs, setIsRefreshingAuditLogs] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isOrganizationPickerOpen, setIsOrganizationPickerOpen] = useState(false)

  const [enabled, setEnabled] = useState(true)
  const [destinationName, setDestinationName] = useState("Google SecOps SOAR")
  const [webhookUrl, setWebhookUrl] = useState("")
  const [authType, setAuthType] = useState<WebhookAuthType>("NONE")
  const [authToken, setAuthToken] = useState("")
  const [customHeadersInput, setCustomHeadersInput] = useState("")
  const [selectedEvents, setSelectedEvents] = useState<Record<string, boolean>>({})
  const [taxiiSummaryRows, setTaxiiSummaryRows] = useState<TaxiiSummaryRow[]>([])
  const [hasLoadedTaxiiSummary, setHasLoadedTaxiiSummary] = useState(false)
  const [taxiiSummaryError, setTaxiiSummaryError] = useState<string | null>(null)

  const [webhookPage, setWebhookPage] = useState(1)
  const [webhookPageSize, setWebhookPageSize] = useState(10)
  const [taxiiPage, setTaxiiPage] = useState(1)
  const [taxiiPageSize, setTaxiiPageSize] = useState(10)
  
  const [webhookOrganizationFilter, setWebhookOrganizationFilter] = useState<WebhookOrganizationFilter>("all")
  const [webhookTypeFilter, setWebhookTypeFilter] = useState<WebhookTypeFilter>("all")
  const [webhookStatusFilter, setWebhookStatusFilter] = useState<WebhookStatusFilter>("all")

  const [taxiiSubscriptionFilter, setTaxiiSubscriptionFilter] = useState<TaxiiSubscriptionFilter>("all")
  const [taxiiStatusFilter, setTaxiiStatusFilter] = useState<TaxiiStatusFilter>("all")
  const [taxiiCollectionFilter, setTaxiiCollectionFilter] = useState<TaxiiCollectionFilter>("all")
  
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
  const organizationNameById = useMemo(
    () => new Map(organizationOptions.map((organization) => [organization.id, organization.name])),
    [organizationOptions],
  )
  const organizationIdsKey = useMemo(
    () => organizationOptions.map((organization) => organization.id).join(","),
    [organizationOptions],
  )
  const organizationIds = useMemo(() => organizationOptions.map((organization) => organization.id), [organizationOptions])

  const selectedDestination = useMemo(
    () => destinations.find((destination) => destination.id === selectedDestinationId) ?? null,
    [destinations, selectedDestinationId],
  )
  const isExistingDestination = selectedDestinationId !== "new"
  const isFormEditable = formMode !== "view"

  const selectedEventKeys = useMemo(
    () => Object.entries(selectedEvents).filter(([, selected]) => selected).map(([key]) => key),
    [selectedEvents],
  )

  const activeIntegration = integrationCards.find((integration) => integration.id === selectedIntegration)
  const selectedOrganizationOption = organizationOptions.find((organization) => organization.id === selectedOrgId) ?? null
  const payloadFormat: WebhookPayloadFormat =
    selectedIntegration === "google-soar" ? "GOOGLE_SECOPS_SOAR_V1" : "GENERIC_V1"
  const isLoadingWebhookSummary = isInternal ? !hasLoadedAllDestinations : !hasLoadedWebhookSummary
  const isLoadingTaxiiSummaryTable = profileLoading || !hasLoadedTaxiiSummary
  const webhookOrganizationFilterOptions = useMemo<FilterOption[]>(() => {
    const options = savedDestinations
      .map((destination) => ({
        value: String(destination.organizationId),
        label: organizationNameById.get(destination.organizationId) ?? `Org ${destination.organizationId}`,
      }))
      .filter((option, index, list) => list.findIndex((item) => item.value === option.value) === index)
      .sort((left, right) => left.label.localeCompare(right.label))
  
    return [{ value: "all", label: "All organizations" }, ...options]
  }, [organizationNameById, savedDestinations])
  
  const webhookTypeFilterOptions: FilterOption[] = [
    { value: "all", label: "All types" },
    { value: "google-soar", label: "Google SecOps SOAR" },
    { value: "generic-webhook", label: "Generic Webhook" },
  ]
  
  const webhookStatusFilterOptions: FilterOption[] = [
    { value: "all", label: "All statuses" },
    { value: "enabled", label: "Enabled" },
    { value: "disabled", label: "Disabled" },
  ]
  
  const filteredWebhookDestinations = useMemo(() => {
    return savedDestinations.filter((destination) => {
      const matchesOrganization =
        webhookOrganizationFilter === "all" || String(destination.organizationId) === webhookOrganizationFilter
      const matchesType =
        webhookTypeFilter === "all" || getIntegrationIdFromPayloadFormat(destination.payloadFormat) === webhookTypeFilter
      const matchesStatus =
        webhookStatusFilter === "all" ||
        (webhookStatusFilter === "enabled" ? destination.enabled : !destination.enabled)
  
      return matchesOrganization && matchesType && matchesStatus
    })
  }, [savedDestinations, webhookOrganizationFilter, webhookStatusFilter, webhookTypeFilter])
  
  const webhookTotalPages = Math.max(1, Math.ceil(filteredWebhookDestinations.length / webhookPageSize))
  const safeWebhookPage = Math.min(webhookPage, webhookTotalPages)
  const paginatedWebhookDestinations = useMemo(() => {
    const startIndex = (safeWebhookPage - 1) * webhookPageSize
    return filteredWebhookDestinations.slice(startIndex, startIndex + webhookPageSize)
  }, [filteredWebhookDestinations, safeWebhookPage, webhookPageSize])
  
  const taxiiSubscriptionFilterOptions = useMemo<FilterOption[]>(() => {
    const options = taxiiSummaryRows
      .map((row) => ({
        value: String(row.subscriptionId),
        label: row.subscriptionName,
      }))
      .filter((option, index, list) => list.findIndex((item) => item.value === option.value) === index)
      .sort((left, right) => left.label.localeCompare(right.label))
  
    return [{ value: "all", label: "All subscriptions" }, ...options]
  }, [taxiiSummaryRows])
  
  const taxiiStatusFilterOptions = useMemo<FilterOption[]>(() => {
    const options = Array.from(new Set(taxiiSummaryRows.map((row) => row.status).filter(Boolean)))
      .sort((left, right) => left.localeCompare(right))
      .map((status) => ({ value: status, label: status }))
  
    return [{ value: "all", label: "All statuses" }, ...options]
  }, [taxiiSummaryRows])
  
  const taxiiCollectionFilterOptions = useMemo<FilterOption[]>(() => {
    const options = taxiiSummaryRows
      .flatMap((row) => row.collections.map((collection) => collection.collectionId))
      .filter((collectionId, index, list) => list.indexOf(collectionId) === index)
      .sort((left, right) => left.localeCompare(right))
      .map((collectionId) => ({ value: collectionId, label: collectionId }))
  
    return [{ value: "all", label: "All collections" }, ...options]
  }, [taxiiSummaryRows])
  
  const filteredTaxiiRows = useMemo(() => {
    return taxiiSummaryRows.filter((row) => {
      const matchesSubscription = taxiiSubscriptionFilter === "all" || String(row.subscriptionId) === taxiiSubscriptionFilter
      const matchesStatus = taxiiStatusFilter === "all" || row.status === taxiiStatusFilter
      const matchesCollection =
        taxiiCollectionFilter === "all" ||
        row.collections.some((collection) => collection.collectionId === taxiiCollectionFilter)
  
      return matchesSubscription && matchesStatus && matchesCollection
    })
  }, [taxiiCollectionFilter, taxiiStatusFilter, taxiiSubscriptionFilter, taxiiSummaryRows])
  
  const taxiiTotalPages = Math.max(1, Math.ceil(filteredTaxiiRows.length / taxiiPageSize))
  const safeTaxiiPage = Math.min(taxiiPage, taxiiTotalPages)
  const paginatedTaxiiRows = useMemo(() => {
    const startIndex = (safeTaxiiPage - 1) * taxiiPageSize
    return filteredTaxiiRows.slice(startIndex, startIndex + taxiiPageSize)
  }, [filteredTaxiiRows, safeTaxiiPage, taxiiPageSize])
  const wizardStepIndex = wizardSteps.findIndex((step) => step.id === wizardStep)

  const handleIntegrationChange = (integrationId: IntegrationCardId) => {
    setSelectedIntegration(integrationId)
    if (selectedDestinationId === "new") {
      setDestinationName(getDefaultDestinationName(integrationId))
      setCustomHeadersInput(getDefaultCustomHeadersInput(integrationId))
    }
  }

  const handleIntegrationCatalogCardChange = (integrationId: IntegrationCatalogCardId) => {
    if (integrationId === "taxii") {
      setActiveIntegrationPanel("taxii")
      setPageView("detail")
      return
    }

    if (integrationId === "google-soar" || integrationId === "generic-webhook") {
      setActiveIntegrationPanel("webhooks")
      setWebhookDetailIntent("create")
      setIntegrationFilter(integrationId)
      resetForm(eventCatalog, integrationId)
      if (selectedOrgId != null) {
        storeSelectedDestinationId(selectedOrgId, "new")
      }
      setPageView("detail")
    }
  }

  const handlePageViewChange = (view: IntegrationPageView) => {
    setPageView(view)
    if (view !== "detail") {
      setActiveIntegrationPanel("webhooks")
    }
  }

  const openTaxiiDetail = (subscriptionId?: number) => {
    if (subscriptionId && typeof window !== "undefined") {
      window.localStorage.setItem("cubeintel.taxii.subscriptionId", String(subscriptionId))
    }
    setActiveIntegrationPanel("taxii")
    setPageView("detail")
  }

  const copyDestinationId = async (destinationId: string) => {
    await navigator.clipboard.writeText(destinationId)
    toast.success("Destination ID copied.")
  }

  const loadTaxiiSummary = useCallback(async () => {
    if (profileLoading) return

    const profileSubscriptionId = Number(profile?.subscriptionId)
    setTaxiiSummaryError(null)

    try {
      if (isInternal) {
        const subscriptionsResponse = await fetchWithAuth("/api/cubeintel/taxii/subscriptions")
        const subscriptionsBody = await readJsonResponse<TaxiiSubscriptionsResponse>(subscriptionsResponse)
        const subscriptionResults = await Promise.allSettled(
          subscriptionsBody.subscriptions.map(async (subscription) => {
            const keysResponse = await fetchWithAuth(`/api/cubeintel/taxii/keys?subscriptionId=${subscription.id}`)
            const keysBody = await readJsonResponse<TaxiiKeysResponse>(keysResponse)
            return keysBody.keys.map((key) => ({
              ...key,
              subscriptionName: subscription.name,
              subscriptionPublicId: subscription.publicId,
            }))
          }),
        )

        setTaxiiSummaryRows(
          subscriptionResults.flatMap((result) => (result.status === "fulfilled" ? result.value : [])),
        )
        return
      }

      if (!Number.isInteger(profileSubscriptionId) || profileSubscriptionId <= 0) {
        setTaxiiSummaryRows([])
        return
      }

      const accessResponse = await fetchWithAuth(`/api/cubeintel/taxii/access?subscriptionId=${profileSubscriptionId}`)
      const accessBody = await readJsonResponse<TaxiiAccessResponse>(accessResponse)
      if (!accessBody.subscriptionHasAccess) {
        setTaxiiSummaryRows([])
        return
      }

      const keysResponse = await fetchWithAuth(`/api/cubeintel/taxii/keys?subscriptionId=${profileSubscriptionId}`)
      const keysBody = await readJsonResponse<TaxiiKeysResponse>(keysResponse)
      setTaxiiSummaryRows(
        keysBody.keys.map((key) => ({
          ...key,
          subscriptionName: accessBody.subscriptionName?.trim() || "Current subscription",
          subscriptionPublicId: accessBody.publicId,
        })),
      )
    } catch (error: unknown) {
      setTaxiiSummaryRows([])
      setTaxiiSummaryError(getErrorMessage(error, "Failed to load TAXII API keys."))
    } finally {
      setHasLoadedTaxiiSummary(true)
    }
  }, [isInternal, profile?.subscriptionId, profileLoading])

  const validateWizardStep = (step: WizardStep) => {
    if (step === "setup") {
      if (selectedOrgId == null) {
        toast.error("Select an organization.")
        return false
      }
      if (!destinationName.trim()) {
        toast.error("Destination name is required.")
        return false
      }
      try {
        normalizeWebhookUrl(webhookUrl)
      } catch (error: unknown) {
        toast.error(getErrorMessage(error, "Enter a valid webhook URL."))
        return false
      }
      if (authType === "BEARER" && !authToken.trim() && !selectedDestination?.hasAuthToken) {
        toast.error("Bearer token is required for this authentication type.")
        return false
      }
      try {
        parseCustomHeaders(customHeadersInput)
      } catch (error: unknown) {
        toast.error(getErrorMessage(error, "Custom headers must be a valid JSON object."))
        return false
      }
    }

    if (step === "events" && selectedEventKeys.length === 0) {
      toast.error("Select at least one event.")
      return false
    }

    return true
  }

  const handleWizardNext = () => {
    if (!validateWizardStep(wizardStep)) return
    const nextStep = wizardSteps[wizardStepIndex + 1]
    if (nextStep) {
      setWizardStep(nextStep.id)
    }
  }

  const handleWizardBack = () => {
    const previousStep = wizardSteps[wizardStepIndex - 1]
    if (previousStep) {
      setWizardStep(previousStep.id)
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

  const resetForm = useCallback((events: WebhookEventCatalogItem[], integrationId = selectedIntegration) => {
    setFormMode("create")
    setWizardStep("setup")
    setLastTestResult(null)
    setSelectedDestinationId("new")
    setSelectedIntegration(integrationId)
    setEnabled(true)
    setDestinationName(getDefaultDestinationName(integrationId))
    setWebhookUrl("")
    setAuthType("NONE")
    setAuthToken("")
    setCustomHeadersInput(getDefaultCustomHeadersInput(integrationId))
    setSelectedEvents(defaultEventSelection(events))
    setDeliveries([])
  }, [selectedIntegration])

  const hydrateFormFromDestination = useCallback(
    (destination: WebhookDestination, events: WebhookEventCatalogItem[]) => {
      setFormMode("view")
      setWizardStep("review")
      setLastTestResult(null)
      setSelectedDestinationId(destination.id)
      setSelectedIntegration(getIntegrationIdFromPayloadFormat(destination.payloadFormat))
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
      setSavedDestinations((current) => {
        if (isInternal) {
          const otherOrganizationDestinations = current.filter((destination) => destination.organizationId !== selectedOrgId)
          return [...destinationList, ...otherOrganizationDestinations].filter(
            (destination, index, list) => list.findIndex((candidate) => candidate.id === destination.id) === index,
          )
        }
        return destinationList
      })
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to load webhook integration data."))
    } finally {
      setIsLoading(false)
      setHasLoadedWebhookSummary(true)
    }
  }, [isInternal, selectedOrgId])

  const handleRefreshLogs = async () => {
    setIsRefreshingLogs(true)
    try {
      await Promise.all([loadDeliveries(), sleep(MIN_REFRESH_SPINNER_MS)])
    } finally {
      setIsRefreshingLogs(false)
    }
  }

  const handleRefreshInternalLogs = async () => {
    setIsRefreshingInternalLogs(true)
    try {
      await Promise.all([loadInternalDeliveryLogs(), sleep(MIN_REFRESH_SPINNER_MS)])
    } finally {
      setIsRefreshingInternalLogs(false)
    }
  }

  const handleRefreshAuditLogs = async () => {
    setIsRefreshingAuditLogs(true)
    try {
      await Promise.all([loadAuditLogs(), sleep(MIN_REFRESH_SPINNER_MS)])
    } finally {
      setIsRefreshingAuditLogs(false)
    }
  }

  const handleStartEdit = () => {
    if (!selectedDestination) return
    setWebhookDetailIntent("edit")
    setFormMode("edit")
    setWizardStep("setup")
  }

  const handleCancelEdit = () => {
    if (!selectedDestination) return
    setWebhookDetailIntent("view")
    hydrateFormFromDestination(selectedDestination, eventCatalog)
  }

  useEffect(() => {
    // Fetching remote integration state is the side effect for this page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadWebhookData()
  }, [loadWebhookData])

  useEffect(() => {
    if (!isInternal || organizationIds.length === 0) return

    let isCancelled = false

    async function loadAllDestinations() {
      try {
        const destinationResults = await Promise.allSettled(
          organizationIds.map((organizationId) => organizationWebhooksApi.listDestinations(organizationId)),
        )
        if (isCancelled) {
          return
        }

        const mergedDestinations = destinationResults
          .flatMap((result) => (result.status === "fulfilled" ? result.value : []))
          .filter((destination, index, list) => list.findIndex((candidate) => candidate.id === destination.id) === index)
        setSavedDestinations(mergedDestinations)
      } finally {
        if (!isCancelled) {
          setHasLoadedAllDestinations(true)
        }
      }
    }

    void loadAllDestinations()

    return () => {
      isCancelled = true
    }
    // Use a stable ID key so this does not rerun only because the array reference changed.
  }, [isInternal, organizationIds, organizationIdsKey])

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

  const loadInternalDeliveryLogs = useCallback(async () => {
    if (!isInternal || selectedOrgId == null) {
      setInternalDeliveryLogs([])
      setInternalDeliveryLogsTotal(0)
      return
    }

    try {
      const response = await organizationWebhooksApi.listInternalDeliveryLogs({
        organizationId: selectedOrgId,
        destinationId: selectedDestinationId !== "new" ? selectedDestinationId : undefined,
        limit: 10,
        offset: 0,
      })
      setInternalDeliveryLogs(response.data)
      setInternalDeliveryLogsTotal(response.total)
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to load internal webhook delivery logs."))
    }
  }, [isInternal, selectedDestinationId, selectedOrgId])

  const loadAuditLogs = useCallback(async () => {
    if (!isInternal) {
      setAuditLogs([])
      setAuditLogsTotal(0)
      return
    }

    try {
      const response = await organizationWebhooksApi.listWebhookAuditLogs({
        page: 1,
        limit: 10,
      })
      setAuditLogs(response.data.slice(0, 20))
      setAuditLogsTotal(response.total)
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to load webhook audit logs."))
    }
  }, [isInternal])

  useEffect(() => {
    // Fetching remote delivery state is the side effect for this page.
    void loadDeliveries()
  }, [loadDeliveries])

  useEffect(() => {
    // Internal operational logs are separate from selected-destination delivery history.
    void loadInternalDeliveryLogs()
  }, [loadInternalDeliveryLogs])

  useEffect(() => {
    // Configuration audit logs are internal-only and separate from delivery attempts.
    void loadAuditLogs()
  }, [loadAuditLogs])

  useEffect(() => {
    // Fetching remote TAXII summary state is the side effect for My Integrations.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadTaxiiSummary()
  }, [loadTaxiiSummary])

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
    if (formMode === "view") {
      toast.info("Click Edit before changing this saved destination.")
      return
    }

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
      setSavedDestinations((current) => {
        const withoutSaved = current.filter((destination) => destination.id !== freshSavedDestination.id)
        return [freshSavedDestination, ...withoutSaved]
      })
      hydrateFormFromDestination(freshSavedDestination, eventCatalog)
      setWebhookDetailIntent("view")
      void organizationWebhooksApi.listDeliveries(selectedOrgId, saved.id).then((response) => setDeliveries(response.data))
      void loadInternalDeliveryLogs()
      void loadAuditLogs()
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
      setLastTestResult(result)
      await loadDeliveries()
      void loadInternalDeliveryLogs()
      void loadAuditLogs()
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to send test event."))
    } finally {
      setIsTesting(false)
    }
  }

  const handleToggleDestinationEnabled = async (nextEnabled: boolean) => {
    if (selectedOrgId == null || selectedDestinationId === "new" || !selectedDestination) return

    const previousEnabled = enabled
    setEnabled(nextEnabled)
    setIsSaving(true)
    try {
      const updated = await organizationWebhooksApi.updateDestination(selectedOrgId, selectedDestinationId, {
        enabled: nextEnabled,
      })
      setDestinations((current) =>
        current.map((destination) => (destination.id === updated.id ? updated : destination)),
      )
      setSavedDestinations((current) =>
        current.map((destination) => (destination.id === updated.id ? updated : destination)),
      )
      hydrateFormFromDestination(updated, eventCatalog)
      toast.success(`Webhook destination ${nextEnabled ? "enabled" : "disabled"}.`)
      void loadInternalDeliveryLogs()
      void loadAuditLogs()
    } catch (error: unknown) {
      setEnabled(previousEnabled)
      toast.error(getErrorMessage(error, "Failed to update webhook destination status."))
    } finally {
      setIsSaving(false)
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
      setSavedDestinations((current) => current.filter((destination) => destination.id !== deletedDestinationId))
      void loadInternalDeliveryLogs()
      void loadAuditLogs()
      setPageView("my")
      setIsDeleteDialogOpen(false)
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to delete webhook destination."))
    } finally {
      setIsDeleting(false)
    }
  }

  const handleSavedDestinationSelect = async (destination: WebhookDestination, mode: DestinationFormMode = "view") => {
    try {
      if (selectedOrgId !== destination.organizationId) {
        setSelectedOrgId(destination.organizationId)
        if (typeof window !== "undefined") {
          window.localStorage.setItem(SELECTED_ORG_STORAGE_KEY, String(destination.organizationId))
        }
      }
      storeSelectedDestinationId(destination.organizationId, destination.id)

      const events =
        selectedOrgId === destination.organizationId && eventCatalog.length > 0
          ? eventCatalog
          : await organizationWebhooksApi.getEventCatalog(destination.organizationId)
      setEventCatalog(events)

      if (selectedOrgId !== destination.organizationId) {
        const destinationList = await organizationWebhooksApi.listDestinations(destination.organizationId)
        setDestinations(destinationList)
      }

      hydrateFormFromDestination(destination, events)
      if (mode === "edit") {
        setFormMode("edit")
        setWizardStep("setup")
      }
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to load webhook destination."))
    }
  }

  const pageSubtitle =
    pageView === "all"
      ? "Browse available integrations and start a new setup for external tools and platforms."
      : pageView === "my"
        ? isInternal
          ? "Manage configured integrations across accessible subscriptions and organizations."
          : "Manage configured integrations for your subscription and organizations."
        : activeIntegrationPanel === "taxii"
          ? "Manage subscription-scoped TAXII/STIX API keys."
          : webhookDetailIntent === "create"
            ? "Create a new organization-scoped webhook destination."
            : webhookDetailIntent === "edit"
              ? "Update this webhook destination's configuration."
              : "Review this webhook destination and monitor delivery activity."

  return (
    <SettingsAccessGuard allowed={canSeeIntegrations} isLoading={settingsRbacLoading}>
      <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Plug className="h-5 w-5 text-primary" />
            <h1 className="text-3xl font-bold">System Integrations</h1>
          </div>
          <p className="max-w-3xl text-sm text-muted-foreground">
            {pageSubtitle}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="bg-transparent" asChild>
            <Link href="/global-settings/integrations/api-documentation">
              <BookOpen className="mr-2 h-4 w-4" />
              API Documentation
            </Link>
          </Button>
          {pageView === "detail" ? (
            <Button variant="outline" className="bg-transparent" onClick={() => setPageView("all")}>
              Back to Integrations
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-border">
        <Button
          variant="ghost"
          className={`rounded-none border-b-2 px-3 ${
            pageView === "all" ? "border-primary text-primary" : "border-transparent text-muted-foreground"
          }`}
          onClick={() => handlePageViewChange("all")}
        >
          All Integrations
        </Button>
        <Button
          variant="ghost"
          className={`rounded-none border-b-2 px-3 ${
            pageView === "my" ? "border-primary text-primary" : "border-transparent text-muted-foreground"
          }`}
          onClick={() => handlePageViewChange("my")}
        >
          My Integrations
        </Button>
      </div>

      {pageView === "all" ? (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {integrationCards.map((integration) => {
          const Icon = integration.icon
          const isSelected = false
          return (
            <Card
              key={integration.id}
              className={`min-h-[260px] border bg-card/70 transition ${
                isSelected ? "border-primary/60 shadow-sm shadow-primary/10" : "border-border"
              } ${integration.enabled ? "cursor-pointer hover:border-primary/40" : "opacity-70"}`}
              onClick={() => {
                if (integration.enabled) handleIntegrationCatalogCardChange(integration.id)
              }}
            >
              <CardHeader className="flex h-full flex-col space-y-4">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg border border-border bg-background/60 p-2">
                    <Icon className="h-5 w-5 text-primary" />
                  </div>
                </div>
                <div className="flex flex-1 flex-col">
                  <CardTitle className="text-base">{integration.name}</CardTitle>
                  <CardDescription className="mt-1 text-xs leading-relaxed">{integration.description}</CardDescription>
                  <div className="mt-auto pt-5">
                    {integration.enabled ? (
                      <Button size="sm" className="w-fit">
                        Configure
                      </Button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <Lock className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                        <Badge variant="outline" className="border-muted-foreground/30 bg-muted/40 text-muted-foreground">
                          Locked
                        </Badge>
                      </div>
                    )}
                  </div>
                </div>
              </CardHeader>
            </Card>
          )
        })}
      </div>
      ) : null}

      {pageView === "my" ? (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2 border-b border-border">
            <Button
              variant="ghost"
              className={`rounded-none border-b-2 px-3 ${
                myIntegrationTab === "webhooks"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground"
              }`}
              onClick={() => setMyIntegrationTab("webhooks")}
            >
              Webhook Destinations
            </Button>
            <Button
              variant="ghost"
              className={`rounded-none border-b-2 px-3 ${
                myIntegrationTab === "taxii"
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground"
              }`}
              onClick={() => setMyIntegrationTab("taxii")}
            >
              TAXII API Keys
            </Button>
          </div>
          {myIntegrationTab === "webhooks" ? (
          <Card className="border border-border bg-card/70">
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <CardTitle className="text-base">Webhook Destinations</CardTitle>
                  <CardDescription>
                    {isInternal
                      ? "Organization-scoped outbound event destinations across accessible organizations."
                      : "Organization-scoped outbound event destinations under your subscription."}
                  </CardDescription>
                </div>
                <Badge variant="outline">
                  {savedDestinations.length} destination{savedDestinations.length === 1 ? "" : "s"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-4 flex flex-col gap-3 rounded-lg border border-border bg-background/40 p-3 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex flex-wrap gap-3">
                  <IntegrationFilterSelect
                    label="Organization"
                    value={webhookOrganizationFilter}
                    options={webhookOrganizationFilterOptions}
                    onValueChange={(value) => {
                      setWebhookOrganizationFilter(value)
                      setWebhookPage(1)
                    }}
                  />
                  <IntegrationFilterSelect
                    label="Type"
                    value={webhookTypeFilter}
                    options={webhookTypeFilterOptions}
                    onValueChange={(value) => {
                      setWebhookTypeFilter(value as WebhookTypeFilter)
                      setWebhookPage(1)
                    }}
                  />
                  <IntegrationFilterSelect
                    label="Status"
                    value={webhookStatusFilter}
                    options={webhookStatusFilterOptions}
                    onValueChange={(value) => {
                      setWebhookStatusFilter(value as WebhookStatusFilter)
                      setWebhookPage(1)
                    }}
                  />
                </div>
                <Button
                  variant="outline"
                  className="w-fit bg-transparent"
                  onClick={() => {
                    setWebhookOrganizationFilter("all")
                    setWebhookTypeFilter("all")
                    setWebhookStatusFilter("all")
                    setWebhookPage(1)
                  }}
                >
                  Clear filters
                </Button>
              </div>
              <div className="rounded-lg border border-border bg-card/60">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Destination ID</TableHead>
                      <TableHead>Organization</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Events</TableHead>
                      <TableHead>Last Success</TableHead>
                      <TableHead>Last Failure</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoadingWebhookSummary ? (
                      <TableRow>
                        <TableCell colSpan={9} className="py-6 text-center text-sm text-muted-foreground">
                          <div className="flex items-center justify-center gap-2">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Loading webhook destinations...</span>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : filteredWebhookDestinations.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="py-6 text-center text-sm text-muted-foreground">
                          No webhook destinations match the selected filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedWebhookDestinations.map((destination) => (
                        <TableRow key={destination.id} className="text-sm">
                          <TableCell className="max-w-[180px] truncate font-medium">{destination.name}</TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-auto gap-2 px-2 py-1 font-mono text-xs text-muted-foreground"
                              onClick={() => void copyDestinationId(destination.id)}
                            >
                              {formatDestinationId(destination.id)}
                              <Copy className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                          <TableCell className="max-w-[180px] truncate text-muted-foreground">
                            {organizationNameById.get(destination.organizationId) ?? `Org ${destination.organizationId}`}
                          </TableCell>
                          <TableCell>{getDestinationTypeLabel(destination.payloadFormat)}</TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                destination.enabled
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                                  : "border-muted-foreground/30 bg-muted/40 text-muted-foreground"
                              }
                            >
                              {destination.enabled ? "Enabled" : "Disabled"}
                            </Badge>
                          </TableCell>
                          <TableCell>{destination.subscribedEvents.length}</TableCell>
                          <TableCell className="text-muted-foreground">{formatDateTime(destination.lastSuccessAt)}</TableCell>
                          <TableCell className="text-muted-foreground">{formatDateTime(destination.lastFailureAt)}</TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="bg-transparent"
                                onClick={() => {
                                  setActiveIntegrationPanel("webhooks")
                                  setWebhookDetailIntent("view")
                                  setPageView("detail")
                                  void handleSavedDestinationSelect(destination)
                                }}
                              >
                                View
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => {
                                  setActiveIntegrationPanel("webhooks")
                                  setWebhookDetailIntent("edit")
                                  setPageView("detail")
                                  void handleSavedDestinationSelect(destination, "edit")
                                }}
                              >
                                Configure
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                {!isLoadingWebhookSummary && filteredWebhookDestinations.length > 0 ? (
                  <IntegrationTablePagination
                    totalItems={filteredWebhookDestinations.length}
                    itemLabel="destinations"
                    currentPage={safeWebhookPage}
                    pageSize={webhookPageSize}
                    onPageChange={setWebhookPage}
                    onPageSizeChange={setWebhookPageSize}
                  />
                ) : null}
              </div>
            </CardContent>
          </Card>
          ) : null}
          {myIntegrationTab === "taxii" ? (
          <Card className="border border-border bg-card/70">
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <CardTitle className="text-base">TAXII API Keys</CardTitle>
                  <CardDescription>
                    {isInternal
                      ? "Subscription-scoped TAXII/STIX API keys across TAXII-enabled subscriptions."
                      : "Subscription-scoped TAXII/STIX API keys for your subscription."}
                  </CardDescription>
                </div>
                <Button
                  onClick={() => openTaxiiDetail()}
                >
                  <KeyRound className="mr-2 h-4 w-4" />
                  Configure TAXII
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {taxiiSummaryError ? (
                <div className="mb-3 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                  {taxiiSummaryError}
                </div>
              ) : null}
              <div className="mb-4 flex flex-col gap-3 rounded-lg border border-border bg-background/40 p-3 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex flex-wrap gap-3">
                  {isInternal ? (
                    <IntegrationFilterSelect
                      label="Subscription"
                      value={taxiiSubscriptionFilter}
                      options={taxiiSubscriptionFilterOptions}
                      onValueChange={(value) => {
                        setTaxiiSubscriptionFilter(value)
                        setTaxiiPage(1)
                      }}
                    />
                  ) : null}
                  <IntegrationFilterSelect
                    label="Status"
                    value={taxiiStatusFilter}
                    options={taxiiStatusFilterOptions}
                    onValueChange={(value) => {
                      setTaxiiStatusFilter(value)
                      setTaxiiPage(1)
                    }}
                  />
                  <IntegrationFilterSelect
                    label="Collection"
                    value={taxiiCollectionFilter}
                    options={taxiiCollectionFilterOptions}
                    onValueChange={(value) => {
                      setTaxiiCollectionFilter(value)
                      setTaxiiPage(1)
                    }}
                  />
                </div>
                <Button
                  variant="outline"
                  className="w-fit bg-transparent"
                  onClick={() => {
                    setTaxiiSubscriptionFilter("all")
                    setTaxiiStatusFilter("all")
                    setTaxiiCollectionFilter("all")
                    setTaxiiPage(1)
                  }}
                >
                  Clear filters
                </Button>
              </div>
              <div className="rounded-lg border border-border bg-card/60">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Key</TableHead>
                      <TableHead>Subscription</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Collections</TableHead>
                      <TableHead>Last Used</TableHead>
                      <TableHead>Revoked</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoadingTaxiiSummaryTable ? (
                      <TableRow>
                        <TableCell colSpan={7} className="py-6 text-center text-sm text-muted-foreground">
                          <div className="flex items-center justify-center gap-2">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Loading TAXII API keys...</span>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : filteredTaxiiRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="py-6 text-center text-sm text-muted-foreground">
                          No TAXII API keys match the selected filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedTaxiiRows.map((key) => (
                        <TableRow key={key.id} className="text-sm">
                          <TableCell>
                            <div className="space-y-1">
                              <p className="font-medium text-foreground">{key.clientName}</p>
                              <p className="font-mono text-xs text-muted-foreground">
                                {formatTaxiiKeyPrefix(key.keyPrefix)}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell className="min-w-[260px] max-w-[340px]">
                            <div className="space-y-1">
                              <p className="truncate text-sm font-medium text-foreground">{key.subscriptionName}</p>
                              {key.subscriptionPublicId ? (
                                <p className="truncate font-mono text-xs text-muted-foreground">{key.subscriptionPublicId}</p>
                              ) : (
                                <p className="text-xs text-muted-foreground">No public ID</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={key.status === "active" ? "default" : "secondary"}>{key.status}</Badge>
                          </TableCell>
                          <TableCell className="max-w-xs whitespace-normal">
                            <div className="flex flex-wrap gap-1.5">
                              {key.collections.length > 0 ? (
                                key.collections.map((collection) => (
                                  <Badge key={collection.collectionId} variant="outline">
                                    {collection.collectionId}
                                  </Badge>
                                ))
                              ) : (
                                <span className="text-xs text-muted-foreground">None</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{formatDateTime(key.lastUsedAt)}</TableCell>
                          <TableCell className="text-muted-foreground">{formatDateTime(key.revokedAt)}</TableCell>
                          <TableCell>
                            <div className="flex justify-end">
                              <Button size="sm" onClick={() => openTaxiiDetail(key.subscriptionId)}>
                                Configure
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                {!isLoadingTaxiiSummaryTable && filteredTaxiiRows.length > 0 ? (
                  <IntegrationTablePagination
                    totalItems={filteredTaxiiRows.length}
                    itemLabel="keys"
                    currentPage={safeTaxiiPage}
                    pageSize={taxiiPageSize}
                    onPageChange={setTaxiiPage}
                    onPageSizeChange={setTaxiiPageSize}
                  />
                ) : null}
              </div>
            </CardContent>
          </Card>
          ) : null}
        </div>
      ) : null}

      {pageView === "detail" && activeIntegrationPanel === "taxii" ? (
        <div className="space-y-4">
          <Button variant="outline" className="bg-transparent" onClick={() => setPageView("all")}>
            Back to Integrations
          </Button>
          <TaxiiApiKeysPanel />
        </div>
      ) : pageView === "detail" ? (
        <>
      <Card className="border border-border bg-card/70">
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="text-base">
                {webhookDetailIntent === "view" ? "Webhook Destination" : "Configure Webhook"}
              </CardTitle>
              <CardDescription>
                {webhookDetailIntent === "view"
                  ? "Review the selected webhook destination and its current configuration."
                  : "Follow the guided flow to configure, test, and activate a webhook destination."}
              </CardDescription>
              {selectedDestination ? (
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    Created by user #{selectedDestination.createdByUserId ?? "-"} - Updated by user #
                    {selectedDestination.updatedByUserId ?? "-"}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-auto gap-1.5 px-1.5 py-0 font-mono text-xs text-muted-foreground"
                    onClick={() => void copyDestinationId(selectedDestination.id)}
                  >
                    ID: {formatDestinationId(selectedDestination.id)}
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isExistingDestination && formMode === "view" ? (
                <div className="flex items-center gap-2 rounded-lg border border-border bg-background/40 px-3 py-2">
                  <Switch
                    id="destination-enabled-toggle"
                    checked={enabled}
                    onCheckedChange={(checked) => void handleToggleDestinationEnabled(checked)}
                    disabled={isSaving || isDeleting}
                  />
                  <Label htmlFor="destination-enabled-toggle" className="text-sm font-medium">
                    {enabled ? "Enabled" : "Disabled"}
                  </Label>
                </div>
              ) : null}
              {isExistingDestination && formMode === "view" ? (
                <Button onClick={handleTest} disabled={isTesting || isSaving}>
                  {isTesting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                  Send Test Event
                </Button>
              ) : null}
              {isExistingDestination && formMode === "view" ? (
                <Button variant="outline" className="bg-transparent" onClick={handleStartEdit} disabled={isSaving || isLoading}>
                  Edit Destination
                </Button>
              ) : null}
              {formMode === "edit" ? (
                <Button variant="ghost" onClick={handleCancelEdit} disabled={isSaving}>
                  Cancel
                </Button>
              ) : null}
              {isExistingDestination ? (
                <Button
                  variant="outline"
                  className="bg-transparent text-destructive hover:text-destructive"
                  onClick={() => setIsDeleteDialogOpen(true)}
                  disabled={isDeleting || isSaving || formMode === "edit"}
                >
                  {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                  Delete
                </Button>
              ) : null}
            </div>
          </div>

          {webhookDetailIntent !== "view" ? (
          <div className="grid gap-2 md:grid-cols-4">
            {wizardSteps.map((step, index) => {
              const isActiveStep = step.id === wizardStep
              const isCompletedStep = index < wizardStepIndex
              return (
                <button
                  key={step.id}
                  type="button"
                  className={`rounded-lg border p-3 text-left transition ${
                    isActiveStep
                      ? "border-primary/60 bg-primary/10"
                      : isCompletedStep
                        ? "border-emerald-500/30 bg-emerald-500/10"
                        : "border-border bg-background/40"
                  }`}
                  onClick={() => {
                    if (index <= wizardStepIndex || validateWizardStep(wizardStep)) {
                      setWizardStep(step.id)
                    }
                  }}
                >
                  <span className="text-xs text-muted-foreground">Step {index + 1}</span>
                  <span className="block text-sm font-medium">{step.label}</span>
                </button>
              )
            })}
          </div>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-5">
          {wizardStep === "setup" ? (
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
                      disabled={formMode !== "create"}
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
                                if (formMode !== "create") return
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
                <Label htmlFor="destination-name">Destination name</Label>
                <Input
                  id="destination-name"
                  value={destinationName}
                  onChange={(event) => setDestinationName(event.target.value)}
                  placeholder="Google SecOps SOAR"
                  disabled={!isFormEditable}
                />
              </div>
              <div className="space-y-2">
                <Label>Destination type</Label>
                <Select
                  value={selectedIntegration}
                  onValueChange={(value) => handleIntegrationChange(value as IntegrationCardId)}
                  disabled={!isFormEditable}
                >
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
                  disabled={!isFormEditable}
                />
                <p className="text-xs text-muted-foreground">Backend validates and stores the URL securely.</p>
              </div>
              <div className="space-y-2">
                <Label>Authentication</Label>
                <Select
                  value={authType}
                  disabled={!isFormEditable}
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
                    disabled={!isFormEditable}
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
                  disabled={!isFormEditable}
                />
                {selectedDestination?.customHeaderKeys?.length ? (
                  <p className="text-xs text-muted-foreground">
                    Stored header keys: {selectedDestination.customHeaderKeys.join(", ")}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {wizardStep === "events" ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold">Select Events</h3>
                <p className="text-sm text-muted-foreground">
                  Choose which platform-provided events should be sent to this destination.
                </p>
              </div>
              <div className="space-y-3">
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
                          disabled={!isFormEditable}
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
              </div>
            </div>
          ) : null}

          {wizardStep === "test" ? (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.7fr)]">
              <div className="space-y-4 rounded-xl border border-border p-4">
                <div>
                  <h3 className="text-sm font-semibold">Send Test Event</h3>
                  <p className="text-sm text-muted-foreground">
                    Send a <code>WEBHOOK_TEST</code> event to validate the currently saved destination URL and auth.
                  </p>
                </div>
                {!isExistingDestination ? (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-300">
                    Create this destination from the review step before sending a test event.
                  </div>
                ) : formMode === "edit" ? (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-300">
                    Save your changes from the review step before testing the updated configuration.
                  </div>
                ) : null}
                <Button onClick={handleTest} disabled={isTesting || !isExistingDestination || formMode === "edit"}>
                  {isTesting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                  Send Test Event
                </Button>
                {lastTestResult ? (
                  <div className="rounded-lg border border-border bg-background/40 p-3 text-sm">
                    <p className="font-medium">Last test result</p>
                    <p className="text-muted-foreground">
                      Status: <code>{lastTestResult.status}</code>
                      {lastTestResult.jobId ? (
                        <>
                          {" "}
                          · Job: <code>{lastTestResult.jobId}</code>
                        </>
                      ) : null}
                    </p>
                  </div>
                ) : null}
              </div>
              <div className="space-y-3 rounded-xl border border-border bg-background/40 p-4 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">What this checks</p>
                <p>Destination URL is reachable, authentication is accepted, and backend can queue a delivery job.</p>
              </div>
            </div>
          ) : null}

          {wizardStep === "review" ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold">Review Configuration</h3>
                <p className="text-sm text-muted-foreground">
                  Confirm the destination configuration before creating or saving changes.
                </p>
              </div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                <div className="rounded-lg border border-border bg-background/40 p-3">
                  <p className="text-xs text-muted-foreground">Organization</p>
                  <p className="text-sm font-medium">{selectedOrganizationOption?.name ?? "-"}</p>
                </div>
                <div className="rounded-lg border border-border bg-background/40 p-3">
                  <p className="text-xs text-muted-foreground">Destination</p>
                  <p className="text-sm font-medium">{destinationName || "-"}</p>
                </div>
                <div className="rounded-lg border border-border bg-background/40 p-3">
                  <p className="text-xs text-muted-foreground">Type</p>
                  <p className="text-sm font-medium">{activeIntegration?.name ?? "-"}</p>
                </div>
                <div className="rounded-lg border border-border bg-background/40 p-3">
                  <p className="text-xs text-muted-foreground">Authentication</p>
                  <p className="text-sm font-medium">{authType}</p>
                </div>
                <div className="rounded-lg border border-border bg-background/40 p-3">
                  <p className="text-xs text-muted-foreground">Payload Format</p>
                  <p className="text-sm font-medium">{payloadFormat}</p>
                </div>
                <div className="rounded-lg border border-border bg-background/40 p-3">
                  <p className="text-xs text-muted-foreground">Status</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Switch
                      id="review-destination-enabled"
                      checked={enabled}
                      onCheckedChange={setEnabled}
                      disabled={!isFormEditable}
                    />
                    <Label htmlFor="review-destination-enabled" className="text-sm font-medium">
                      {enabled ? "Enabled" : "Disabled"}
                    </Label>
                  </div>
                </div>
              </div>
              <div className="rounded-lg border border-border bg-background/40 p-3">
                <p className="text-xs text-muted-foreground">Webhook URL</p>
                <p className="break-all text-sm font-medium">{webhookUrl || "-"}</p>
              </div>
              <div className="rounded-lg border border-border bg-background/40 p-3">
                <p className="text-xs text-muted-foreground">Selected Events</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {selectedEventKeys.length ? (
                    selectedEventKeys.map((eventKey) => (
                      <Badge key={eventKey} variant="outline">
                        {eventKey}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">No events selected.</span>
                  )}
                </div>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background/40 p-3">
            <div>
              <p className="text-sm font-medium">{activeIntegration?.name}</p>
              <p className="text-xs text-muted-foreground">
                {selectedEventKeys.length} event{selectedEventKeys.length === 1 ? "" : "s"} selected. Payload format:{" "}
                <code>{payloadFormat}</code>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {wizardStepIndex > 0 ? (
                <Button variant="outline" className="bg-transparent" onClick={handleWizardBack}>
                  Back
                </Button>
              ) : null}
              {wizardStep !== "review" ? (
                <Button onClick={handleWizardNext}>Next</Button>
              ) : formMode === "view" ? (
                <Button variant="outline" className="bg-transparent" onClick={handleStartEdit} disabled={isSaving || isLoading}>
                  Edit Destination
                </Button>
              ) : (
                <Button onClick={handleSave} disabled={isSaving || isLoading}>
                  {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {formMode === "create" ? "Create Destination" : "Save Changes"}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {webhookDetailIntent !== "create" ? (
        <>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="border border-border bg-card/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Active Scope
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Create organization-scoped webhook destinations and subscribe them to backend-provided events.</p>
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

      {isInternal ? (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="text-base">Internal Delivery Logs</CardTitle>
                <CardDescription>
                  Operational delivery records for the selected organization
                  {selectedDestinationId !== "new" ? " and destination" : ""}. These are delivery attempts, not
                  configuration audit logs.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="min-w-[150px] bg-transparent"
                onClick={() => void handleRefreshInternalLogs()}
                disabled={selectedOrgId == null || isRefreshingInternalLogs}
              >
                {isRefreshingInternalLogs ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="mr-2 h-4 w-4" />
                )}
                {isRefreshingInternalLogs ? "Refreshing..." : "Refresh Internal"}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="mb-3 text-xs text-muted-foreground">
              Showing {internalDeliveryLogs.length} of {internalDeliveryLogsTotal} delivery log
              {internalDeliveryLogsTotal === 1 ? "" : "s"}.
            </div>
            <div className="rounded-lg border border-border bg-card/60">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Destination</TableHead>
                    <TableHead>Event</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>HTTP</TableHead>
                    <TableHead>Attempts</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Enqueued</TableHead>
                    <TableHead>Completed</TableHead>
                    <TableHead>Error</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {internalDeliveryLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="py-6 text-center text-sm text-muted-foreground">
                        No internal delivery logs found for this scope.
                      </TableCell>
                    </TableRow>
                  ) : (
                    internalDeliveryLogs.map((log) => (
                      <TableRow key={log.id} className="text-sm">
                        <TableCell className="max-w-[180px] truncate font-medium">
                          {log.destinationName || log.destinationId}
                        </TableCell>
                        <TableCell>
                          <code className="rounded bg-muted px-2 py-1 text-xs text-muted-foreground">{log.eventKey}</code>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={getStatusBadgeClass(log.status)}>
                            {log.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{log.lastHttpStatus ?? "-"}</TableCell>
                        <TableCell>{log.attemptCount}</TableCell>
                        <TableCell className="max-w-[160px] truncate text-muted-foreground">
                          {log.subjectType ? `${log.subjectType}: ${log.subjectId ?? "-"}` : "-"}
                        </TableCell>
                        <TableCell className="text-muted-foreground">{formatDateTime(log.enqueuedAt ?? log.createdAt)}</TableCell>
                        <TableCell className="text-muted-foreground">{formatDateTime(log.completedAt)}</TableCell>
                        <TableCell className="max-w-[240px] truncate text-muted-foreground">{log.lastError || "-"}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {isInternal ? (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="text-base">Webhook Audit Logs</CardTitle>
                <CardDescription>
                  Internal configuration history for webhook create, update, delete, and test actions.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="min-w-[140px] bg-transparent"
                onClick={() => void handleRefreshAuditLogs()}
                disabled={isRefreshingAuditLogs}
              >
                {isRefreshingAuditLogs ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="mr-2 h-4 w-4" />
                )}
                {isRefreshingAuditLogs ? "Refreshing..." : "Refresh Audit"}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="mb-3 text-xs text-muted-foreground">
              Showing {auditLogs.length} of {auditLogsTotal} audit log{auditLogsTotal === 1 ? "" : "s"}.
            </div>
            <div className="rounded-lg border border-border bg-card/60">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>When</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-6 text-center text-sm text-muted-foreground">
                        No webhook audit logs found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    auditLogs.map((log) => (
                      <TableRow key={`${log.action}-${log.id}`} className="text-sm">
                        <TableCell>
                          <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary">
                            {getAuditActionLabel(log.action)}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-[190px] truncate text-muted-foreground">{getAuditActor(log)}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={getStatusBadgeClass(log.status)}>
                            {log.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{formatDateTime(log.timestamp)}</TableCell>
                        <TableCell className="max-w-[220px] truncate text-muted-foreground">{log.target || "-"}</TableCell>
                        <TableCell className="max-w-[320px] truncate text-muted-foreground">
                          {formatAuditMetadata(log)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : null}
        </>
      ) : null}
        </>
      ) : null}

      {pageView === "detail" && activeIntegrationPanel === "webhooks" ? (
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete webhook destination?</AlertDialogTitle>
              <AlertDialogDescription>
                This will remove {selectedDestination?.name ? `"${selectedDestination.name}"` : "this destination"} and stop
                CyberCube Console from sending selected events to its webhook URL. This action cannot be undone.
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
      ) : null}
      </div>
    </SettingsAccessGuard>
  )
}
