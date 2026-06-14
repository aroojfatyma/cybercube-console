export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"
import { safeFetch } from "@/lib/api-utils"
import { isInternalUserRequest } from "@/lib/auth-utils"
import { requireCubeIntelAccess } from "@/lib/subscription-product-access"

const MAX_PAGE_SIZE = 200
const TEMPLATE_KEYS = ["Template", "Template Source", "Template Name", "Template File"] as const

function parsePositiveInteger(value: string | null, fallback: number, max?: number): number {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) return fallback
  return typeof max === "number" ? Math.min(parsed, max) : parsed
}

function appendIfPresent(params: URLSearchParams, key: string, value: string | null) {
  if (value && value.trim() && value !== "all" && value !== "select-date") {
    params.set(key, value.trim())
  }
}

function toIsoDateBoundary(value: string | null, boundary: "start" | "end"): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  return boundary === "start" ? `${value}T00:00:00.000Z` : `${value}T23:59:59.999Z`
}

function buildBackendParams(searchParams: URLSearchParams): URLSearchParams {
  const page = parsePositiveInteger(searchParams.get("page"), 1)
  const pageSize = parsePositiveInteger(
    searchParams.get("page_size") ?? searchParams.get("limit"),
    15,
    MAX_PAGE_SIZE
  )
  const backendParams = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  })

  appendIfPresent(backendParams, "severity", searchParams.get("severity"))
  appendIfPresent(backendParams, "vendor", searchParams.get("vendor"))
  appendIfPresent(backendParams, "product", searchParams.get("product"))
  appendIfPresent(backendParams, "cpe", searchParams.get("cpe"))
  appendIfPresent(backendParams, "q", searchParams.get("q") ?? searchParams.get("keyword"))
  appendIfPresent(backendParams, "modified_from", searchParams.get("modified_from"))
  appendIfPresent(backendParams, "modified_to", searchParams.get("modified_to"))

  const explicitPublishedFrom = searchParams.get("published_from")
  const explicitPublishedTo = searchParams.get("published_to")
  if (explicitPublishedFrom || explicitPublishedTo) {
    appendIfPresent(backendParams, "published_from", explicitPublishedFrom)
    appendIfPresent(backendParams, "published_to", explicitPublishedTo)
    return backendParams
  }

  const startDate = toIsoDateBoundary(searchParams.get("startDate"), "start")
  const endDate = toIsoDateBoundary(searchParams.get("endDate"), "end")
  if (startDate) backendParams.set("published_from", startDate)
  if (endDate) backendParams.set("published_to", endDate)

  const year = searchParams.get("year")
  if (!startDate && !endDate && year && /^\d{4}$/.test(year)) {
    backendParams.set("published_from", `${year}-01-01T00:00:00.000Z`)
    backendParams.set("published_to", `${year}-12-31T23:59:59.999Z`)
  }

  return backendParams
}

function stripTemplateFields(data: unknown): unknown {
  if (!data || typeof data !== "object" || !("items" in data) || !Array.isArray((data as { items?: unknown }).items)) {
    return data
  }

  return {
    ...(data as Record<string, unknown>),
    items: (data as { items: Array<Record<string, unknown>> }).items.map((item) => {
      const next = { ...item }
      TEMPLATE_KEYS.forEach((key) => {
        delete next[key]
      })
      return next
    }),
  }
}

export async function GET(request: NextRequest) {
  if (!isAuthenticated(request)) {
    return NextResponse.json(
      { error: "Unauthorized. Please authenticate first." },
      { status: 401 }
    )
  }

  try {
    const authHeader = request.headers.get("authorization")
    const backendParams = buildBackendParams(request.nextUrl.searchParams)
    const isInternal = await isInternalUserRequest(request)
    const { data, status } = await safeFetch(`${API_CONFIG.baseURL}/cves?${backendParams.toString()}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: authHeader ?? "",
      },
    })

    const responseData = isInternal ? data : stripTemplateFields(data)
    return NextResponse.json(responseData, { status })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load CVEs"
    console.error("[CVE List] Proxy error:", {
      message,
      apiUrl: API_CONFIG.baseURL,
    })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

