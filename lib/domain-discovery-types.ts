export const URLSCAN_QUERY_FIELDS = [
  { value: "hostname", label: "Hostname" },
  { value: "domain_words", label: "Domain words" },
  { value: "domain", label: "Domain" },
  { value: "sources", label: "Sources" },
  { value: "tld", label: "TLD" },
  { value: "ip", label: "IP" },
  { value: "asn.asn", label: "ASN" },
  { value: "asn.name", label: "ASN name" },
  { value: "asn.country", label: "ASN country" },
  { value: "geoip.country", label: "GeoIP country" },
  { value: "tags", label: "Tags" },
] as const

export type UrlscanQueryField = (typeof URLSCAN_QUERY_FIELDS)[number]["value"]

export const FREQUENCY_OPTIONS = [
  { label: "Manual Only", minutes: null },
  { label: "Every 1 Hour", minutes: 60 },
  { label: "Every 3 Hours", minutes: 180 },
  { label: "Every 6 Hours", minutes: 360 },
  { label: "Every 12 Hours", minutes: 720 },
  { label: "Daily", minutes: 1440 },
  { label: "Weekly", minutes: 10080 },
  { label: "Monthly", minutes: 43200 },
] as const

export type DomainDiscoveryCondition = {
  field: string
  keyword: string
}

export type DomainDiscoveryQueryStatus = "ACTIVE" | "PAUSED"

export type DomainDiscoveryQuery = {
  id: string
  queryId?: string
  entityId?: string
  queryName: string
  conditions: DomainDiscoveryCondition[]
  apexDomainsOnly: boolean
  autoCreateIncident: boolean
  status: DomainDiscoveryQueryStatus
  frequencyMinutes: number | null
  limit?: number | null
  lastRunAt?: string | null
  nextRunAt?: string | null
  generatedUrlscanQuery?: string | null
  createdAt?: string
  updatedAt?: string
}

export type CreateDomainDiscoveryQueryPayload = {
  queryName: string
  conditions: DomainDiscoveryCondition[]
  apexDomainsOnly?: boolean
  autoCreateIncident?: boolean
  status?: DomainDiscoveryQueryStatus
  frequencyMinutes?: number | null
  limit?: number
}

export type DomainDiscoveryRun = {
  id: string
  queryId?: string
  entityId?: string
  startedAt?: string
  completedAt?: string
  status?: string
  generatedUrlscanQuery?: string
  totalResults?: number
  newResults?: number
  duplicates?: number
  pendingCreated?: number
  highRiskCount?: number
  criticalRiskCount?: number
  errorMessage?: string | null
  createdAt?: string
}

export type DomainDiscoveryRunResponse = {
  status?: string
  generatedUrlscanQuery?: string
  totalResults?: number
  newResults?: number
  duplicates?: number
  pendingCreated?: number
  highRiskCount?: number
  criticalRiskCount?: number
  errorMessage?: string | null
}

export function formatFrequencyMinutes(minutes: number | null | undefined): string {
  if (minutes == null) return "Manual Only"
  const match = FREQUENCY_OPTIONS.find((option) => option.minutes === minutes)
  return match?.label ?? `Every ${minutes} min`
}

export function formatDiscoveryTimestamp(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleString()
}

export function buildConditionsPreview(conditions: DomainDiscoveryCondition[], apexDomainsOnly?: boolean): string {
  const parts = conditions
    .filter((condition) => condition.field && condition.keyword)
    .map((condition) => `${condition.field}:${condition.keyword}`)
  if (apexDomainsOnly) parts.push("tags:apexdomain")
  return parts.join(" AND ") || "—"
}

export function normalizeDomainDiscoveryQuery(raw: Record<string, unknown>): DomainDiscoveryQuery {
  const id = String(raw.id ?? raw.queryId ?? raw.query_id ?? "")
  return {
    id,
    queryId: raw.queryId != null ? String(raw.queryId) : raw.query_id != null ? String(raw.query_id) : id,
    entityId:
      raw.entityId != null
        ? String(raw.entityId)
        : raw.entity_id != null
          ? String(raw.entity_id)
          : raw.organizationId != null
            ? String(raw.organizationId)
            : raw.organization_id != null
              ? String(raw.organization_id)
              : undefined,
    queryName: String(raw.queryName ?? raw.query_name ?? ""),
    conditions: Array.isArray(raw.conditions)
      ? raw.conditions.map((condition: Record<string, unknown>) => ({
          field: String(condition.field ?? ""),
          keyword: String(condition.keyword ?? ""),
        }))
      : [],
    apexDomainsOnly: Boolean(raw.apexDomainsOnly ?? raw.apex_domains_only),
    autoCreateIncident: Boolean(raw.autoCreateIncident ?? raw.auto_create_incident),
    status: (String(raw.status ?? "ACTIVE").toUpperCase() as DomainDiscoveryQueryStatus) || "ACTIVE",
    frequencyMinutes:
      raw.frequencyMinutes === undefined && raw.frequency_minutes === undefined
        ? null
        : ((raw.frequencyMinutes ?? raw.frequency_minutes) as number | null),
    limit: (raw.limit as number | null | undefined) ?? null,
    lastRunAt: (raw.lastRunAt ?? raw.last_run_at) as string | null | undefined,
    nextRunAt: (raw.nextRunAt ?? raw.next_run_at) as string | null | undefined,
    generatedUrlscanQuery: (raw.generatedUrlscanQuery ?? raw.generated_urlscan_query) as string | null | undefined,
    createdAt: (raw.createdAt ?? raw.created_at) as string | undefined,
    updatedAt: (raw.updatedAt ?? raw.updated_at) as string | undefined,
  }
}

export function normalizeDomainDiscoveryRun(raw: Record<string, unknown>): DomainDiscoveryRun {
  return {
    id: String(raw.id ?? ""),
    queryId: raw.queryId != null ? String(raw.queryId) : raw.query_id != null ? String(raw.query_id) : undefined,
    entityId: raw.entityId != null ? String(raw.entityId) : raw.entity_id != null ? String(raw.entity_id) : undefined,
    startedAt: (raw.startedAt ?? raw.started_at) as string | undefined,
    completedAt: (raw.completedAt ?? raw.completed_at) as string | undefined,
    status: raw.status != null ? String(raw.status) : undefined,
    generatedUrlscanQuery: (raw.generatedUrlscanQuery ?? raw.generated_urlscan_query) as string | undefined,
    totalResults: Number(raw.totalResults ?? raw.total_results ?? 0),
    newResults: Number(raw.newResults ?? raw.new_results ?? 0),
    duplicates: Number(raw.duplicates ?? 0),
    pendingCreated: Number(raw.pendingCreated ?? raw.pending_created ?? 0),
    highRiskCount: Number(raw.highRiskCount ?? raw.high_risk_count ?? 0),
    criticalRiskCount: Number(raw.criticalRiskCount ?? raw.critical_risk_count ?? 0),
    errorMessage: (raw.errorMessage ?? raw.error_message) as string | null | undefined,
    createdAt: (raw.createdAt ?? raw.created_at) as string | undefined,
  }
}

function parseRunTimestamp(run: DomainDiscoveryRun): number | null {
  const value = run.completedAt ?? run.startedAt ?? run.createdAt
  if (!value) return null
  const ms = new Date(value).getTime()
  return Number.isNaN(ms) ? null : ms
}

function isRunStillInProgress(status?: string): boolean {
  if (!status) return true
  const normalized = status.trim().toUpperCase()
  return ["RUNNING", "PENDING", "IN_PROGRESS", "QUEUED", "STARTED", "PROCESSING"].includes(normalized)
}

export function isDomainDiscoveryGatewayError(response: {
  error?: string
  message?: string
  status?: number
}): boolean {
  const status = response.status ?? 0
  if ([408, 502, 503, 504].includes(status)) return true
  const text = `${response.error ?? ""} ${response.message ?? ""}`.toLowerCase()
  return (
    text.includes("502 bad gateway") ||
    text.includes("503 service unavailable") ||
    text.includes("504 gateway") ||
    text.includes("gateway timeout") ||
    text.includes("request timeout")
  )
}

export function buildDomainDiscoveryRunToast(
  queryName: string,
  data: {
    pendingCreated?: number
    pending_created?: number
    totalResults?: number
    total_results?: number
    newResults?: number
    new_results?: number
    duplicates?: number
  },
): { title: string; description: string } {
  const pending = Number(data.pendingCreated ?? data.pending_created ?? 0)
  const total = Number(data.totalResults ?? data.total_results ?? 0)
  const newResults = Number(data.newResults ?? data.new_results ?? 0)
  const duplicates = Number(data.duplicates ?? 0)
  const label = queryName.trim() || "Query"

  if (total === 0 && pending === 0) {
    return {
      title: "No results",
      description: `"${label}" finished with no matching domains.`,
    }
  }

  if (pending > 0) {
    const detailParts = [`${total} domain${total === 1 ? "" : "s"} found`, `${pending} sent to Domain Watch`]
    if (duplicates > 0) {
      detailParts.push(`${duplicates} duplicate${duplicates === 1 ? "" : "s"}`)
    } else if (newResults > pending) {
      detailParts.push(`${newResults - pending} already known`)
    }

    return {
      title: pending === 1 ? "1 domain added to Domain Watch" : `${pending} domains added to Domain Watch`,
      description: detailParts.join(" · "),
    }
  }

  return {
    title: "Run finished",
    description:
      total === 1
        ? `"${label}" found 1 domain, but it was already tracked or filtered out.`
        : `"${label}" found ${total} domains, but none were new for Domain Watch.`,
  }
}

export function formatDomainDiscoveryRunSummary(run: DomainDiscoveryRun, queryName = "Query"): string {
  return buildDomainDiscoveryRunToast(queryName, run).description
}

export async function pollForDomainDiscoveryRunCompletion(options: {
  listRuns: () => Promise<DomainDiscoveryRun[]>
  getQueryLastRunAt?: () => Promise<string | null | undefined>
  startedAfterMs: number
  previousLastRunAt?: string | null
  maxAttempts?: number
  intervalMs?: number
}): Promise<DomainDiscoveryRun | null> {
  const maxAttempts = options.maxAttempts ?? 36
  const intervalMs = options.intervalMs ?? 5_000

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs))

    const runs = await options.listRuns()
    const recentRuns = runs
      .filter((run) => {
        const timestamp = parseRunTimestamp(run)
        return timestamp != null && timestamp >= options.startedAfterMs - 10_000
      })
      .sort((a, b) => (parseRunTimestamp(b) ?? 0) - (parseRunTimestamp(a) ?? 0))

    const latestRecentRun = recentRuns[0]
    if (latestRecentRun && !isRunStillInProgress(latestRecentRun.status)) {
      return latestRecentRun
    }

    if (options.getQueryLastRunAt) {
      const lastRunAt = await options.getQueryLastRunAt()
      if (lastRunAt && lastRunAt !== options.previousLastRunAt) {
        return latestRecentRun ?? runs[0] ?? null
      }
    }
  }

  return null
}
