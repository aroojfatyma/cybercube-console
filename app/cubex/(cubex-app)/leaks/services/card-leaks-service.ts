import { apiClient } from "@/lib/api-client"
import { store } from "@/store"
import { clearCacheByPattern } from "@/store/slices/apiCacheSlice"
import type { CardLeakRecord, CardLeaksResponse, CardLeakStats, CardLeakStatus } from "@/types/leaks"

const DEFAULT_PAGE_SIZE = 25

export type CardLeakSortField = "id" | "cardNumber" | "expiryDate" | "cardType" | "issuingBank" | "country" | "hits" | "status"
export type CardLeakSortOrder = "ASC" | "DESC"

export interface GetCardLeaksParams {
  page?: number
  limit?: number
  search?: string
  status?: CardLeakStatus | "all"
  country?: string | null
  issuingBank?: string | null
  cardType?: string | null
  brand?: string | null
  bin?: string | null
  orgId?: string | number | null
  sortBy?: CardLeakSortField | null
  sortOrder?: CardLeakSortOrder | null
}

const buildQueryString = (params: GetCardLeaksParams = {}) => {
  const query = new URLSearchParams()
  query.set("page", String(params.page ?? 1))
  query.set("limit", String(params.limit ?? DEFAULT_PAGE_SIZE))
  if (params.search) query.set("search", params.search)
  if (params.status && params.status !== "all") query.set("status", params.status)
  if (params.country) query.set("country", params.country)
  if (params.issuingBank) query.set("issuing_bank", params.issuingBank)
  if (params.cardType) query.set("card_type", params.cardType)
  if (params.brand) query.set("brand_code", params.brand)
  if (params.bin) query.set("bin", params.bin)
  if (params.orgId != null && params.orgId !== "") query.set("organizationId", String(params.orgId))
  if (params.sortBy) query.set("sortBy", params.sortBy)
  if (params.sortOrder) query.set("sortOrder", params.sortOrder)
  return query.toString()
}

const normalizeRecord = (raw: any): CardLeakRecord => ({
  id: String(raw?.id ?? ""),
  cardNumber: raw?.cardNumber ?? "",
  bin: raw?.bin ?? "",
  last4: raw?.last4 ?? "",
  expiryDate: raw?.expiryDate ?? "",
  brand: raw?.brand ?? "UNKNOWN",
  category: raw?.category ?? "UNKNOWN",
  cardType: raw?.cardType ?? "UNKNOWN",
  issuingBank: raw?.issuingBank ?? "UNKNOWN",
  country: raw?.country ?? "UNKNOWN",
  hits: Number(raw?.hits ?? 0),
  status: raw?.status ?? "New",
  organizationId: raw?.organizationId != null ? Number(raw.organizationId) : null,
  uniqueId: raw?.uniqueId,
  month: raw?.month,
  year: raw?.year,
  cvv: raw?.cvv,
  createdAt: raw?.createdAt,
  updatedAt: raw?.updatedAt,
})

const clearCardLeaksCache = () => {
  try {
    store.dispatch(clearCacheByPattern({ pattern: "card-leaks" }))
  } catch {
    /* ignore cache invalidation failures */
  }
}

export const cardLeaksService = {
  async getCardLeaks(params: GetCardLeaksParams = {}): Promise<CardLeaksResponse> {
    const response = await apiClient.get<CardLeaksResponse>(`/card-leaks?${buildQueryString(params)}`, undefined, true)
    if (response.error) {
      throw new Error(response.error)
    }

    const payload = response.data
    return {
      records: Array.isArray(payload?.records) ? payload.records.map(normalizeRecord) : [],
      pagination: {
        page: payload?.pagination?.page ?? params.page ?? 1,
        limit: payload?.pagination?.limit ?? params.limit ?? DEFAULT_PAGE_SIZE,
        total: payload?.pagination?.total ?? 0,
      },
    }
  },

  async getCardLeak(id: string): Promise<CardLeakRecord> {
    const response = await apiClient.get<CardLeakRecord>(`/card-leaks/${encodeURIComponent(id)}`, undefined, true)
    if (response.error) {
      throw new Error(response.error)
    }
    return normalizeRecord(response.data ?? {})
  },

  async updateStatus(id: string, status: CardLeakStatus): Promise<CardLeakRecord> {
    const response = await apiClient.patch<CardLeakRecord | void>(
      `/card-leaks/${encodeURIComponent(id)}/status`,
      { status },
      undefined,
      true
    )
    if (response.error) {
      throw new Error(response.error)
    }
    clearCardLeaksCache()

    const updatedRecord = response.data ? normalizeRecord(response.data) : await this.getCardLeak(id)
    if (updatedRecord.status !== status) {
      throw new Error(`Status update did not persist. Expected ${status}, got ${updatedRecord.status}.`)
    }

    return updatedRecord
  },

  async getStats(params: Pick<GetCardLeaksParams, "orgId"> = {}): Promise<CardLeakStats> {
    const query = new URLSearchParams()
    if (params.orgId != null && params.orgId !== "") query.set("organizationId", String(params.orgId))
    const response = await apiClient.get<CardLeakStats>(`/card-leaks/stats${query.toString() ? `?${query}` : ""}`, undefined, true)
    if (response.error) {
      throw new Error(response.error)
    }

    return {
      totalCards: response.data?.totalCards ?? 0,
      totalHits: response.data?.totalHits ?? 0,
      byBin: response.data?.byBin ?? [],
      byIssuingBank: response.data?.byIssuingBank ?? [],
      byCountry: response.data?.byCountry ?? [],
      byBrand: response.data?.byBrand ?? [],
      byCardType: response.data?.byCardType ?? [],
      byStatus: response.data?.byStatus ?? [],
      byExpiryYear: response.data?.byExpiryYear ?? [],
    }
  },
}
