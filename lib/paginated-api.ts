"use client"

import { apiClient, type ApiResponse } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"

const DEFAULT_PAGE_SIZE = 100

function appendPaginationParams(endpoint: string, page: number, limit: number): string {
  const [path, queryString = ""] = endpoint.split("?")
  const params = new URLSearchParams(queryString)
  params.set("page", String(page))
  params.set("limit", String(limit))
  return `${path}?${params.toString()}`
}

function getPaginatedTotal(response: ApiResponse<any>, fallback: number): number {
  const data = response.data as any
  const candidates = [
    response.total,
    data?.total,
    data?.meta?.total,
    data?.pagination?.total,
  ]

  for (const candidate of candidates) {
    const total = Number(candidate)
    if (Number.isFinite(total) && total >= 0) {
      return total
    }
  }

  return fallback
}

export async function fetchAllPaginatedApiData<T>(
  endpoint: string,
  skipOrgId: boolean,
  pageSize = DEFAULT_PAGE_SIZE,
): Promise<ApiResponse<T[]>> {
  const firstResponse = await apiClient.get<any>(appendPaginationParams(endpoint, 1, pageSize), undefined, skipOrgId)
  if (firstResponse.error) {
    return {
      ...firstResponse,
      data: [] as T[],
    }
  }

  const firstItems = extractArrayData<T>(firstResponse as ApiResponse<T[]>)
  const total = getPaginatedTotal(firstResponse, firstItems.length)
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  if (totalPages === 1) {
    return {
      data: firstItems,
      total,
      status: firstResponse.status,
    }
  }

  const remainingResponses = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      apiClient.get<any>(appendPaginationParams(endpoint, index + 2, pageSize), undefined, skipOrgId),
    ),
  )

  const failedResponse = remainingResponses.find((response) => response.error)
  if (failedResponse?.error) {
    return {
      ...failedResponse,
      data: [] as T[],
    }
  }

  return {
    data: [
      ...firstItems,
      ...remainingResponses.flatMap((response) => extractArrayData<T>(response as ApiResponse<T[]>)),
    ],
    total,
    status: firstResponse.status,
  }
}
