import { apiClient } from "@/lib/api-client"
import { InfostealerLog, InfostealerResponse, InfostealerType } from "@/types/leaks"

const DEFAULT_PAGE_SIZE = 50

export type InfostealerSortField = "createdAt" | "date" | "id"
export type InfostealerSortOrder = "asc" | "desc"

export interface GetLogsParams {
  type: InfostealerType
  page?: number
  limit?: number
  status?: InfostealerLog["status"] | "all"
  search?: string
  domain?: string | null
  orgId?: string | null
  startDate?: string | null
  endDate?: string | null
  sort?: InfostealerSortField
  order?: InfostealerSortOrder
}

interface RawLogsResponse {
  data?: any[]
  total?: number
  page?: number
  limit?: number
}

interface SummaryResponse {
  summary?: Array<{ type: InfostealerType; count: number }>
  total?: number
}

interface DomainsFilterResponse {
  domains?: string[]
}

const INITIAL_COUNTS: Record<InfostealerType, number> = {
  EMPLOYEE: 0,
  THIRD_PARTY: 0,
  CUSTOMER: 0,
}

const normalizeUrlDomain = (url?: string): string | undefined => {
  if (!url) return undefined
  try {
    const domain = new URL(url).hostname
    return domain.startsWith("www.") ? domain.slice(4) : domain
  } catch {
    return undefined
  }
}

const normalizeEmailDomain = (email?: string): string | undefined => {
  if (!email) return undefined
  const [, domain] = email.split("@")
  return domain
}

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/
const IPv4_REGEX = /^(?:\d{1,3}\.){3}\d{1,3}$/

const isValidIpv4 = (value: string) => {
  if (!IPv4_REGEX.test(value)) return false
  return value.split(".").every((part) => {
    const num = Number(part)
    return Number.isInteger(num) && num >= 0 && num <= 255
  })
}

const sanitizeFilterDomain = (value: unknown): string | null => {
  if (typeof value !== "string") return null

  let normalized = value.trim().toLowerCase()
  if (!normalized || CONTROL_CHAR_REGEX.test(normalized) || normalized.includes("@") || normalized.includes("\\")) {
    return null
  }

  normalized = normalized.replace(/^https?:\/\//, "")
  normalized = normalized.replace(/^www\./, "")
  normalized = normalized.replace(/^\.+/, "")
  normalized = normalized.replace(/\/.*$/, "")
  normalized = normalized.replace(/:\d+$/, "")
  normalized = normalized.replace(/\.+$/, "")

  if (!normalized || normalized.startsWith("-")) {
    return null
  }

  if (isValidIpv4(normalized)) {
    return normalized
  }

  if (!normalized.includes(".") || !/^[a-z0-9.-]+$/.test(normalized)) {
    return null
  }

  const labels = normalized.split(".")
  if (labels.some((label) => !label || label.startsWith("-") || label.endsWith("-"))) {
    return null
  }

  const topLevelDomain = labels[labels.length - 1]
  if (!/^[a-z]{2,63}$/.test(topLevelDomain)) {
    return null
  }

  if (labels.length === 2 && /^(com|net|org|gov|edu|ac|co)$/i.test(labels[0]) && /^[a-z]{2}$/i.test(labels[1])) {
    return null
  }

  return normalized
}

const normalizeLog = (raw: any): InfostealerLog => {
  const emailValue = raw?.email || (typeof raw?.username === "string" && raw.username.includes("@") ? raw.username : undefined)
  return {
    id: raw?.id ?? raw?.leakId ?? `temp-${Math.random().toString(36).slice(2)}`,
    leakId: raw?.leakId,
    url: raw?.url || "",
    username: raw?.username || emailValue || "N/A",
    email: emailValue,
    password: raw?.password ?? null,
    status: raw?.status ?? "New",
    date: raw?.date ?? "",
    type: raw?.type ?? "EMPLOYEE",
    org_id: raw?.org_id,
    createdAt: raw?.createdAt,
    updatedAt: raw?.updatedAt,
    email_domain: normalizeEmailDomain(emailValue),
    url_domain: normalizeUrlDomain(raw?.url),
  }
}

const buildQueryString = (params: GetLogsParams) => {
  const query = new URLSearchParams()
  query.set("type", params.type)
  if (params.status && params.status !== "all") {
    query.set("status", params.status)
  }
  if (params.search) {
    query.set("search", params.search)
  }
  if (params.domain) {
    query.set("domain", params.domain)
  }
  if (params.orgId) {
    // IMPORTANT: The backend expects 'orgId' parameter for this specific endpoint (camelCase)
    query.set("orgId", params.orgId)
  }
  if (params.startDate) {
    query.set("startDate", params.startDate)
  }
  if (params.endDate) {
    query.set("endDate", params.endDate)
  }
  if (params.sort) {
    query.set("sort", params.sort)
  }
  if (params.order) {
    query.set("order", params.order)
  }
  query.set("page", String(params.page ?? 1))
  query.set("limit", String(params.limit ?? DEFAULT_PAGE_SIZE))
  return query.toString()
}

export const infostealerService = {
  async getLogs(params: GetLogsParams): Promise<InfostealerResponse> {
    const endpoint = `/info-stealer?${buildQueryString(params)}`
    // Use skipOrgId=true to avoid double parameters (orgId and org_id)
    const response = await apiClient.get<RawLogsResponse>(endpoint, undefined, true)

    if (response.error) {
      throw new Error(response.error)
    }

    const payload = response.data ?? {}
    const items = Array.isArray(payload.data) ? payload.data.map(normalizeLog) : []

    return {
      items,
      total: payload.total ?? 0,
      page: payload.page ?? params.page ?? 1,
      pageSize: payload.limit ?? params.limit ?? DEFAULT_PAGE_SIZE,
    }
  },

  async getSummary(orgId?: string | null): Promise<Record<InfostealerType, number>> {
    let endpoint = "/info-stealer/summary"
    if (orgId) {
      // IMPORTANT: The backend expects 'orgId' parameter for this specific endpoint (camelCase)
      endpoint += `?orgId=${encodeURIComponent(orgId)}`
    }
    // Use skipOrgId=true to avoid double parameters (orgId and org_id)
    const response = await apiClient.get<SummaryResponse>(endpoint, undefined, true)

    if (response.error) {
      throw new Error(response.error)
    }

    const payload = response.data ?? {}
    const counts = { ...INITIAL_COUNTS }
    payload.summary?.forEach((item) => {
      if (item?.type && item.type in counts) {
        counts[item.type] = item.count ?? 0
      }
    })

    return counts
  },

  async getFilterDomains(type?: InfostealerType, orgId?: string | null): Promise<string[]> {
    const params = new URLSearchParams()
    if (type) {
      params.set("type", type)
    }
    if (orgId) {
      params.set("orgId", orgId)
    }

    const query = params.toString()
    const endpoint = `/info-stealer/filters/domains${query ? `?${query}` : ""}`

    const response = await apiClient.get<DomainsFilterResponse>(endpoint, undefined, true)
    if (response.error) {
      throw new Error(response.error)
    }

    const domains = Array.isArray(response.data?.domains) ? response.data.domains : []
    return Array.from(
      new Set(
        domains
          .map(sanitizeFilterDomain)
          .filter((domain): domain is string => domain != null)
      )
    ).sort()
  },

  async updateStatus(id: string | number, status: InfostealerLog["status"]): Promise<void> {
    // Use skipOrgId=true to prevent org_id from being added to request body
    // The backend updates the org_id if it's included, which causes records to move between organizations
    const response = await apiClient.patch(`/info-stealer/${id}`, { status }, undefined, true)
    if (response.error) {
      throw new Error(response.error)
    }
  },

  /** Populate info-stealer logs (async job). Returns jobId to poll status. Use trailing slash to avoid 308 redirect. */
  async populateLogs(orgId: string): Promise<{ message?: string; org_id?: string; jobId?: string }> {
    const endpoint = `/info-stealer/populate/${encodeURIComponent(orgId)}/`
    const response = await apiClient.post<{ message?: string; org_id?: string; jobId?: string }>(
      endpoint,
      undefined,
      undefined,
      true
    )
    if (response.error) {
      throw new Error(response.error)
    }
    return response.data ?? { message: "Population process started", org_id: orgId }
  },

  /** Get status of a populate job. 404 = job completed and removed. Use trailing slash to avoid 308 redirect. */
  async getPopulateStatus(
    jobId: string
  ): Promise<{ data?: { status: string; org_id?: string; total?: number; employees?: number; thirdParty?: number; customers?: number }; status?: number; error?: string }> {
    const endpoint = `/info-stealer/populate/status/${encodeURIComponent(jobId)}/`
    const response = await apiClient.get<{ status: string; org_id?: string; finishedAt?: string; total?: number; employees?: number; thirdParty?: number; customers?: number }>(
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
