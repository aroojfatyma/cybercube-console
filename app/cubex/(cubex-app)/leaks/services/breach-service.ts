import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { ApiBreachResponse, BreachRecord } from "@/types/leaks"

const PAGE_SIZE = 100

// Helper function to map API response to frontend format
const mapApiResponseToBreachRecord = (apiBreach: ApiBreachResponse, existingDate?: string): BreachRecord => {
  // Format date from ISO timestamp to YYYY-MM-DD
  const formatDate = (isoDate: string | undefined | null): string => {
    // If date is missing or invalid, use existing date or return empty string
    if (!isoDate) {
      return existingDate || ''
    }
    
    try {
      const date = new Date(isoDate)
      // Check if date is valid (not epoch or invalid)
      if (isNaN(date.getTime()) || date.getTime() === 0) {
        return existingDate || ''
      }
      return date.toISOString().split('T')[0] // Returns YYYY-MM-DD
    } catch {
      // If parsing fails, try to extract date part, otherwise use existing
      try {
        return isoDate.split('T')[0]
      } catch {
        return existingDate || ''
      }
    }
  }

  return {
    id: apiBreach.id,
    breach_id: String(apiBreach.breachId), // Convert to string, handle both string and number
    email: apiBreach.email,
    password: apiBreach.password,
    source: apiBreach.source,
    domain: apiBreach.domain,
    date: formatDate(apiBreach.date),
    status: apiBreach.status,
    details: apiBreach.details,
  }
}

export interface GetBreachesParams {
  orgId?: string | null
  page?: number
  limit?: number
  source?: string | null
  domain?: string | null
  startDate?: string | null
  endDate?: string | null
}

export interface BreachesResponse {
  items: BreachRecord[]
  total: number
  page: number
  pageSize: number
}

export interface BreachSyncStartResponse {
  message?: string
  org_id?: string
  jobId?: string
}

export interface BreachSyncStatusResponse {
  job?: {
    jobId?: string
    orgId?: string
    status?: string
    error?: string | null
    metadata?: {
      totalBreaches?: number
      savedBreaches?: number
      domain?: string
    }
    createdAt?: string
    completedAt?: string
  }
  breaches?: ApiBreachResponse[]
}

interface SourcesFilterResponse {
  sources?: string[]
}

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/

const sanitizeFilterSource = (value: unknown): string | null => {
  if (typeof value !== "string") return null
  const normalized = value.trim()
  if (!normalized || CONTROL_CHAR_REGEX.test(normalized)) {
    return null
  }
  return normalized
}

export const breachService = {
  async getBreaches(params: GetBreachesParams): Promise<BreachesResponse> {
    const { orgId, page = 1, limit = PAGE_SIZE, source, domain, startDate, endDate } = params
    const query = new URLSearchParams()
    query.set("page", String(page))
    query.set("limit", String(limit))
    if (orgId) {
      query.set("org_id", orgId)
    }
    if (source) {
      query.set("source", source)
    }
    if (domain) {
      query.set("domain", domain)
    }
    if (startDate) {
      query.set("startDate", startDate)
    }
    if (endDate) {
      query.set("endDate", endDate)
    }
    const endpoint = `breaches?${query.toString()}`
    // Use skipOrgId=true since org scope is passed explicitly via query params.
    const response = await apiClient.get<any>(endpoint, undefined, true)
    
    if (response.error) {
      throw new Error(response.error)
    }

    // Handle different response formats:
    // 1. Direct array: ApiBreachResponse[]
    // 2. Paginated object: { data: ApiBreachResponse[], total: number, page: number, limit: number }
    let apiData: ApiBreachResponse[] = []
    let total = 0

    if (Array.isArray(response.data)) {
      // Direct array response
      apiData = response.data
      // Estimate total: if we got a full page, there might be more
      total = apiData.length < limit ? apiData.length : (page * limit) + 1
    } else if (response.data && typeof response.data === 'object') {
      // Paginated object response
      if (Array.isArray(response.data.data)) {
        apiData = response.data.data
      } else if (Array.isArray(response.data.items)) {
        apiData = response.data.items
      } else {
        // Try to extract array from response
        apiData = extractArrayData(response)
      }
      total = response.data.total ?? response.data.count ?? 0
    } else {
      // Fallback: try extractArrayData
      apiData = extractArrayData(response)
      total = apiData.length < limit ? apiData.length : (page * limit) + 1
    }

    // Map API response to frontend format
    const mappedData = apiData.map((breach) => mapApiResponseToBreachRecord(breach))

    return {
      items: mappedData,
      total,
      page: response.data?.page ?? page,
      pageSize: response.data?.limit ?? limit,
    }
  },

  async updateStatus(id: number, status: BreachRecord["status"]): Promise<ApiBreachResponse> {
    // PATCH /breaches/{id}
    // Skip org_id for PATCH requests as the backend doesn't accept it in the body
    const response = await apiClient.patch<ApiBreachResponse>(
      `breaches/${id}`,
      {
        status: status,
      },
      undefined, // options
      true // skipOrgId - don't add org_id to request body
    )

    if (response.error) {
      throw new Error(response.error)
    }

    if (!response.data) {
      throw new Error("No data returned from update")
    }

    return response.data
  },

  async getFilterSources(orgId?: string | null): Promise<string[]> {
    let endpoint = "/breaches/filters/sources"
    if (orgId) {
      endpoint += `?org_id=${encodeURIComponent(orgId)}`
    }

    const response = await apiClient.get<SourcesFilterResponse>(endpoint, undefined, true)
    if (response.error) {
      throw new Error(response.error)
    }

    const sources = Array.isArray(response.data?.sources) ? response.data.sources : []
    const seen = new Set<string>()
    const normalizedSources: string[] = []

    sources.forEach((source) => {
      const normalized = sanitizeFilterSource(source)
      if (!normalized) return
      const dedupeKey = normalized.toLowerCase()
      if (seen.has(dedupeKey)) return
      seen.add(dedupeKey)
      normalizedSources.push(normalized)
    })

    return normalizedSources.sort((a, b) => a.localeCompare(b))
  },

  async startSync(orgId: string): Promise<BreachSyncStartResponse> {
    const endpoint = `/breaches/sync/${encodeURIComponent(orgId)}`
    const response = await apiClient.post<BreachSyncStartResponse>(
      endpoint,
      undefined,
      undefined,
      true
    )

    if (response.error) {
      throw new Error(response.error)
    }

    return response.data ?? {
      message: "Breach sync started",
      org_id: orgId,
    }
  },

  async getSyncStatus(
    jobId: string
  ): Promise<{ data?: BreachSyncStatusResponse; status?: number; error?: string }> {
    const endpoint = `/breaches/sync/job/${encodeURIComponent(jobId)}`
    const response = await apiClient.get<BreachSyncStatusResponse>(
      endpoint,
      undefined,
      true
    )

    return {
      data: response.data,
      status: response.status,
      error: response.error,
    }
  },
}
