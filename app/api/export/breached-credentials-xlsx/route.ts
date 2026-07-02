import { NextRequest, NextResponse } from "next/server"
import * as XLSX from "xlsx"

import { getApiUrl } from "@/lib/api-config"
import { getAuthTokenFromRequest } from "@/lib/auth-utils"

type BreachStatus = "new" | "under review" | "false positive" | "addressed"
type ExportScope = "current_view" | "full_dataset"
type SortColumn = "Breach ID" | "Email" | "Source" | "Status"
type SortDirection = "asc" | "desc"
type JsonRecord = Record<string, unknown>
type ExportRow = Record<string, string | number | boolean | null | undefined>

type BreachRecord = {
  id: number
  breach_id: string
  email: string
  password: string
  source: string
  domain: string
  date: string
  status: BreachStatus
}

const EXPORT_PAGE_SIZE = 100
const VALID_STATUSES = new Set<BreachStatus>(["new", "under review", "false positive", "addressed"])
const VALID_SORT_COLUMNS = new Set<SortColumn>(["Breach ID", "Email", "Source", "Status"])
const REVERSE_STATUS_MAP: Record<BreachStatus, string> = {
  new: "New",
  "under review": "Under Review",
  "false positive": "False Positive",
  addressed: "Resolved",
}

const isRecord = (value: unknown): value is JsonRecord =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value)

const getString = (value: unknown) => (typeof value === "string" ? value.trim() : "")

const formatDate = (value: unknown) => {
  if (typeof value !== "string" || !value) {
    return ""
  }

  try {
    const date = new Date(value)
    if (Number.isNaN(date.getTime()) || date.getTime() === 0) {
      return ""
    }
    return date.toISOString().split("T")[0]
  } catch {
    return value.split("T")[0] ?? ""
  }
}

const normalizeBreachRecord = (rawValue: unknown): BreachRecord => {
  const raw = isRecord(rawValue) ? rawValue : {}
  const status = VALID_STATUSES.has(raw.status as BreachStatus) ? raw.status as BreachStatus : "new"

  return {
    id: typeof raw.id === "number" ? raw.id : Number(raw.id ?? 0),
    breach_id: String(raw.breachId ?? raw.breach_id ?? ""),
    email: getString(raw.email),
    password: getString(raw.password),
    source: getString(raw.source),
    domain: getString(raw.domain),
    date: formatDate(raw.date),
    status,
  }
}

const extractBreachArray = (payload: unknown): unknown[] => {
  if (Array.isArray(payload)) {
    return payload
  }

  if (!isRecord(payload)) {
    return []
  }

  if (Array.isArray(payload.data)) {
    return payload.data
  }

  if (Array.isArray(payload.items)) {
    return payload.items
  }

  return []
}

const normalizeBreachesPayload = (payload: unknown, page: number, limit: number) => {
  const items = extractBreachArray(isRecord(payload) && isRecord(payload.data) ? payload.data : payload)
    .map(normalizeBreachRecord)
  const source = isRecord(payload) && isRecord(payload.data) ? payload.data : payload
  const total =
    isRecord(source) && (typeof source.total === "number" || typeof source.count === "number")
      ? Number(source.total ?? source.count)
      : items.length < limit
      ? items.length
      : page * limit + 1

  return { items, total }
}

const buildQueryString = (params: {
  page: number
  limit: number
  orgId?: string
  source?: string
  startDate?: string
  endDate?: string
}) => {
  const query = new URLSearchParams()
  query.set("page", String(params.page))
  query.set("limit", String(params.limit))
  if (params.orgId) query.set("org_id", params.orgId)
  if (params.source) query.set("source", params.source)
  if (params.startDate) query.set("startDate", params.startDate)
  if (params.endDate) query.set("endDate", params.endDate)
  return query.toString()
}

const fetchBackendJson = async (endpoint: string, authHeader: string): Promise<unknown> => {
  const response = await fetch(getApiUrl(endpoint), {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: authHeader,
    },
    cache: "no-store",
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = isRecord(payload)
      ? Array.isArray(payload.message)
        ? payload.message.join(". ")
        : getString(payload.message) || getString(payload.error) || `Backend request failed with ${response.status}`
      : `Backend request failed with ${response.status}`
    throw new Error(message)
  }

  return payload
}

const filterAndSortBreaches = (
  records: BreachRecord[],
  params: { search: string; status: BreachStatus | "all"; sortColumn: SortColumn; sortDirection: SortDirection }
) => {
  const searchLower = params.search.toLowerCase().trim()
  const hasSearch = searchLower.length > 0

  const filtered = records.filter((record) => {
    const matchesSearch =
      !hasSearch ||
      record.email.toLowerCase().includes(searchLower) ||
      record.domain.toLowerCase().includes(searchLower) ||
      record.source.toLowerCase().includes(searchLower) ||
      record.breach_id.toLowerCase().includes(searchLower)

    const matchesStatus = params.status === "all" || record.status === params.status
    return matchesSearch && matchesStatus
  })

  return [...filtered].sort((a, b) => {
    let comparison = 0

    switch (params.sortColumn) {
      case "Breach ID":
        comparison = (a.breach_id || "").toLowerCase().localeCompare((b.breach_id || "").toLowerCase())
        break
      case "Email":
        comparison = (a.email || "").toLowerCase().localeCompare((b.email || "").toLowerCase())
        break
      case "Source":
        comparison = (a.source || "").toLowerCase().localeCompare((b.source || "").toLowerCase())
        break
      case "Status":
        comparison = (a.status || "").toLowerCase().localeCompare((b.status || "").toLowerCase())
        break
    }

    return params.sortDirection === "asc" ? comparison : -comparison
  })
}

const buildExportRows = (records: BreachRecord[]): ExportRow[] =>
  records.map((record) => ({
    "Record ID": record.id,
    "Breach ID": record.breach_id,
    "Email": record.email ?? "",
    "Password": record.password ?? "",
    "Source": record.source ?? "",
    "Domain": record.domain ?? "",
    "Status": REVERSE_STATUS_MAP[record.status] ?? record.status,
    "Date": record.date ?? "",
  }))

const buildWorkbookResponse = (params: {
  rows: ExportRow[]
  headers: string[]
  sheetName: string
  filename: string
}) => {
  const worksheet = XLSX.utils.json_to_sheet(params.rows, { header: params.headers })
  worksheet["!cols"] = params.headers.map((header) => ({
    wch: Math.min(Math.max(String(header).length + 2, 14), 40),
  }))

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, params.sheetName.slice(0, 31) || "Export")
  const safeName = params.filename.replace(/[^\w\s.-]/gi, "_")
  const buffer = XLSX.write(workbook, {
    type: "buffer",
    bookType: "xlsx",
  }) as Buffer

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${safeName}"`,
      "Content-Length": String(buffer.length),
    },
  })
}

const buildTimestamp = () => new Date().toISOString().slice(0, 19).replace(/:/g, "-")

export async function POST(request: NextRequest) {
  try {
    const token = getAuthTokenFromRequest(request)
    if (!token) {
      return NextResponse.json({ error: "Authorization required" }, { status: 401 })
    }

    const authHeader = `Bearer ${token}`
    const body = await request.json()
    const exportScope: ExportScope = body?.exportScope === "current_view" ? "current_view" : "full_dataset"
    const page = Math.max(1, Number(body?.page) || 1)
    const pageSize = Math.max(1, Math.min(Number(body?.pageSize) || 25, 100))
    const orgId = getString(body?.orgId)
    const source = getString(body?.source)
    const startDate = getString(body?.startDate)
    const endDate = getString(body?.endDate)
    const search = getString(body?.search)
    const status = body?.status === "all" || VALID_STATUSES.has(body?.status) ? body.status as BreachStatus | "all" : "all"
    const sortColumn: SortColumn = VALID_SORT_COLUMNS.has(body?.sortColumn) ? body.sortColumn : "Breach ID"
    const sortDirection: SortDirection = body?.sortDirection === "asc" ? "asc" : "desc"
    const rowsToFilter: BreachRecord[] = []

    if (exportScope === "current_view") {
      const query = buildQueryString({
        page,
        limit: pageSize,
        orgId,
        source,
        startDate,
        endDate,
      })
      const payload = await fetchBackendJson(`/breaches?${query}`, authHeader)
      rowsToFilter.push(...normalizeBreachesPayload(payload, page, pageSize).items)
    } else {
      const firstQuery = buildQueryString({
        page: 1,
        limit: EXPORT_PAGE_SIZE,
        orgId,
        source,
        startDate,
        endDate,
      })
      const firstPayload = await fetchBackendJson(`/breaches?${firstQuery}`, authHeader)
      const firstPage = normalizeBreachesPayload(firstPayload, 1, EXPORT_PAGE_SIZE)
      rowsToFilter.push(...firstPage.items)

      const totalPages = Math.max(1, Math.ceil((firstPage.total || firstPage.items.length) / EXPORT_PAGE_SIZE))
      for (let pageNumber = 2; pageNumber <= totalPages; pageNumber += 1) {
        const query = buildQueryString({
          page: pageNumber,
          limit: EXPORT_PAGE_SIZE,
          orgId,
          source,
          startDate,
          endDate,
        })
        const payload = await fetchBackendJson(`/breaches?${query}`, authHeader)
        rowsToFilter.push(...normalizeBreachesPayload(payload, pageNumber, EXPORT_PAGE_SIZE).items)
      }
    }

    const rowsToExport = filterAndSortBreaches(rowsToFilter, {
      search,
      status,
      sortColumn,
      sortDirection,
    })

    if (rowsToExport.length === 0) {
      return NextResponse.json({ error: "No breached credential records match the selected export scope" }, { status: 400 })
    }

    const scopeSlug = exportScope === "current_view" ? "current-view" : "full-filtered-dataset"
    return buildWorkbookResponse({
      rows: buildExportRows(rowsToExport),
      headers: [
        "Record ID",
        "Breach ID",
        "Email",
        "Password",
        "Source",
        "Domain",
        "Status",
        "Date",
      ],
      sheetName: "Breaches",
      filename: `breached-credentials-${scopeSlug}-${buildTimestamp()}.xlsx`,
    })
  } catch (error) {
    console.error("[export/breached-credentials-xlsx]", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Export failed" },
      { status: 500 }
    )
  }
}
