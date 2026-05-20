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
  destinationId: string
  organizationId: number
  eventKey: string
  platform: string
  payloadJson?: Record<string, unknown>
  status: string
  attemptCount: number
  nextAttemptAt: string | null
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

const webhookPath = (organizationId: number, suffix = "") =>
  `/organizations/${encodeURIComponent(String(organizationId))}/webhook-destinations${suffix}/`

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
}
