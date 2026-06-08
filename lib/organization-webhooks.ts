import { apiClient, type ApiResponse } from "@/lib/api-client"

export type WebhookAuthType = "NONE" | "BEARER" | "HEADER"
export type WebhookPayloadFormat = "GENERIC_V1" | "GOOGLE_SECOPS_SOAR_V1"

export type WebhookEventCatalogItem = {
  key: string
  label: string
}

export type WebhookEventCatalogResponse = {
  events: WebhookEventCatalogItem[]
}

export type WebhookDestination = {
  id: string
  organizationId: number
  name: string
  enabled: boolean
  urlMasked: string
  authType: WebhookAuthType
  hasAuthToken: boolean
  customHeaderKeys: string[]
  subscribedEvents: string[]
  filters: Record<string, unknown>
  payloadFormat: WebhookPayloadFormat
  lastSuccessAt: string | null
  lastFailureAt: string | null
  createdByUserId?: number | null
  updatedByUserId?: number | null
  createdAt: string
  updatedAt: string
}

export type WebhookDestinationPayload = {
  name: string
  url: string
  enabled: boolean
  subscribedEvents: string[]
  authType: WebhookAuthType
  authToken?: string
  customHeaders: Record<string, string>
  filters: Record<string, unknown>
  payloadFormat: WebhookPayloadFormat
}

export type WebhookTestResponse = {
  jobId: string | null
  status: string
}

export type WebhookDelivery = {
  id: string
  jobId?: string
  destinationId: string
  organizationId: number
  destinationName?: string
  eventKey: string
  platform?: string
  payloadJson?: Record<string, unknown>
  status: string
  attemptCount: number
  nextAttemptAt: string | null
  lastHttpStatus?: number | null
  lastDurationMs?: number | null
  lastAttemptAt?: string | null
  enqueuedAt?: string | null
  lastError: string | null
  subjectType: string | null
  subjectId: string | null
  eventId: string | null
  createdAt: string
  completedAt: string | null
}

export type WebhookDeliveriesResponse = {
  data: WebhookDelivery[]
  total: number
}

export type InternalWebhookDeliveryLog = WebhookDelivery & {
  jobId: string
  destinationName: string | null
  lastHttpStatus: number | null
  lastDurationMs: number | null
  lastAttemptAt: string | null
  enqueuedAt: string | null
}

export type InternalWebhookDeliveryLogsParams = {
  organizationId?: number
  destinationId?: string
  status?: string
  eventKey?: string
  limit?: number
  offset?: number
}

export type InternalWebhookDeliveryLogsResponse = {
  data: InternalWebhookDeliveryLog[]
  total: number
}

export type WebhookAuditAction =
  | "CREATE_WEBHOOK_DESTINATION"
  | "UPDATE_WEBHOOK_DESTINATION"
  | "DELETE_WEBHOOK_DESTINATION"
  | "TEST_WEBHOOK_DESTINATION"

export type WebhookAuditUser = {
  id: number
  username?: string | null
  email?: string | null
  userType?: string | null
}

export type WebhookAuditLog = {
  id: number | string
  timestamp: string
  userId: number | null
  user: WebhookAuditUser | null
  action: WebhookAuditAction
  module: string | null
  status: string
  target: string | null
  details: string | null
  metadata: Record<string, unknown>
}

export type WebhookAuditLogsParams = {
  page?: number
  limit?: number
}

export type WebhookAuditLogsResponse = {
  data: WebhookAuditLog[]
  total: number
}

const WEBHOOK_AUDIT_ACTIONS: WebhookAuditAction[] = [
  "CREATE_WEBHOOK_DESTINATION",
  "UPDATE_WEBHOOK_DESTINATION",
  "DELETE_WEBHOOK_DESTINATION",
  "TEST_WEBHOOK_DESTINATION",
]

const webhookPath = (organizationId: number, suffix = "") =>
  `/organizations/${encodeURIComponent(String(organizationId))}/webhook-destinations${suffix}/`

function buildInternalDeliveryLogsPath(params: InternalWebhookDeliveryLogsParams = {}) {
  const query = new URLSearchParams()
  if (params.organizationId != null) query.set("organizationId", String(params.organizationId))
  if (params.destinationId) query.set("destinationId", params.destinationId)
  if (params.status) query.set("status", params.status)
  if (params.eventKey) query.set("eventKey", params.eventKey)
  if (params.limit != null) query.set("limit", String(params.limit))
  if (params.offset != null) query.set("offset", String(params.offset))

  const queryString = query.toString()
  return `/internal/webhook-delivery-logs${queryString ? `?${queryString}` : ""}`
}

function buildAuditLogsPath(action: WebhookAuditAction, params: WebhookAuditLogsParams = {}) {
  const query = new URLSearchParams()
  query.set("page", String(params.page ?? 1))
  query.set("limit", String(params.limit ?? 10))
  return `/audit-logs/action/${encodeURIComponent(action)}?${query.toString()}`
}

function sanitizeAuditUser(user: unknown): WebhookAuditUser | null {
  if (!user || typeof user !== "object") return null
  const value = user as Record<string, unknown>
  const id = Number(value.id)
  if (!Number.isFinite(id)) return null

  return {
    id,
    username: typeof value.username === "string" ? value.username : null,
    email: typeof value.email === "string" ? value.email : null,
    userType: typeof value.userType === "string" ? value.userType : null,
  }
}

function normalizeAuditLog(item: unknown, fallbackAction: WebhookAuditAction): WebhookAuditLog | null {
  if (!item || typeof item !== "object") return null
  const value = item as Record<string, unknown>
  const id = typeof value.id === "string" || typeof value.id === "number" ? value.id : null
  const timestamp = typeof value.timestamp === "string" ? value.timestamp : null
  if (id == null || !timestamp) return null

  const action = WEBHOOK_AUDIT_ACTIONS.includes(value.action as WebhookAuditAction)
    ? (value.action as WebhookAuditAction)
    : fallbackAction

  return {
    id,
    timestamp,
    userId: Number.isFinite(Number(value.userId)) ? Number(value.userId) : null,
    user: sanitizeAuditUser(value.user),
    action,
    module: typeof value.module === "string" ? value.module : null,
    status: typeof value.status === "string" ? value.status : "UNKNOWN",
    target: typeof value.target === "string" ? value.target : null,
    details: typeof value.details === "string" ? value.details : null,
    metadata:
      value.metadata && typeof value.metadata === "object" && !Array.isArray(value.metadata)
        ? (value.metadata as Record<string, unknown>)
        : {},
  }
}

function unwrapList<T>(responseData: unknown): T[] {
  if (Array.isArray(responseData)) return responseData as T[]
  if (
    responseData &&
    typeof responseData === "object" &&
    Array.isArray((responseData as { data?: unknown }).data)
  ) {
    return (responseData as { data: T[] }).data
  }
  return []
}

function ensureResponse<T>(response: ApiResponse<T>, fallbackMessage: string): T {
  if (response.error) {
    throw new Error(response.error)
  }
  if (response.data == null) {
    throw new Error(fallbackMessage)
  }
  return response.data
}

export const organizationWebhooksApi = {
  async getEventCatalog(organizationId: number): Promise<WebhookEventCatalogItem[]> {
    const response = await apiClient.get<WebhookEventCatalogResponse>(
      webhookPath(organizationId, "/events/catalog"),
      undefined,
      true,
    )
    return ensureResponse(response, "Event catalog response was empty").events ?? []
  },

  async listDestinations(organizationId: number): Promise<WebhookDestination[]> {
    const response = await apiClient.get<WebhookDestination[] | { data: WebhookDestination[] }>(
      webhookPath(organizationId),
      undefined,
      true,
    )
    const data = ensureResponse(response, "Webhook destinations response was empty")
    return unwrapList<WebhookDestination>(data)
  },

  async createDestination(
    organizationId: number,
    payload: WebhookDestinationPayload,
  ): Promise<WebhookDestination> {
    const response = await apiClient.post<WebhookDestination>(
      webhookPath(organizationId),
      payload,
      undefined,
      true,
    )
    return ensureResponse(response, "Webhook destination create response was empty")
  },

  async updateDestination(
    organizationId: number,
    destinationId: string,
    payload: Partial<WebhookDestinationPayload>,
  ): Promise<WebhookDestination> {
    const response = await apiClient.patch<WebhookDestination>(
      webhookPath(organizationId, `/${encodeURIComponent(destinationId)}`),
      payload,
      undefined,
      true,
    )
    return ensureResponse(response, "Webhook destination update response was empty")
  },

  async deleteDestination(organizationId: number, destinationId: string): Promise<void> {
    const response = await apiClient.delete<{ success?: boolean }>(
      webhookPath(organizationId, `/${encodeURIComponent(destinationId)}`),
      undefined,
      true,
    )
    if (response.error) {
      throw new Error(response.error)
    }
  },

  async testDestination(organizationId: number, destinationId: string): Promise<WebhookTestResponse> {
    const response = await apiClient.post<WebhookTestResponse>(
      webhookPath(organizationId, `/${encodeURIComponent(destinationId)}/test`),
      {},
      undefined,
      true,
    )
    return ensureResponse(response, "Webhook test response was empty")
  },

  async listDeliveries(organizationId: number, destinationId: string): Promise<WebhookDeliveriesResponse> {
    const response = await apiClient.get<WebhookDeliveriesResponse>(
      webhookPath(organizationId, `/${encodeURIComponent(destinationId)}/deliveries`),
      undefined,
      true,
    )
    return ensureResponse(response, "Webhook deliveries response was empty")
  },

  async listInternalDeliveryLogs(
    params: InternalWebhookDeliveryLogsParams = {},
  ): Promise<InternalWebhookDeliveryLogsResponse> {
    const response = await apiClient.get<InternalWebhookDeliveryLogsResponse>(
      buildInternalDeliveryLogsPath(params),
      undefined,
      true,
    )
    return ensureResponse(response, "Internal webhook delivery logs response was empty")
  },

  async listWebhookAuditLogs(params: WebhookAuditLogsParams = {}): Promise<WebhookAuditLogsResponse> {
    const responses = await Promise.all(
      WEBHOOK_AUDIT_ACTIONS.map(async (action) => {
        const response = await apiClient.get<{ data: unknown[]; total?: number }>(
          buildAuditLogsPath(action, params),
          undefined,
          true,
        )
        const data = ensureResponse(response, `${action} audit log response was empty`)
        const logs = Array.isArray(data.data)
          ? data.data
              .map((item) => normalizeAuditLog(item, action))
              .filter((item): item is WebhookAuditLog => item != null)
          : []
        return {
          data: logs,
          total: Number.isFinite(Number(data.total)) ? Number(data.total) : logs.length,
        }
      }),
    )

    return {
      data: responses
        .flatMap((response) => response.data)
        .sort((left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime()),
      total: responses.reduce((sum, response) => sum + response.total, 0),
    }
  },
}
