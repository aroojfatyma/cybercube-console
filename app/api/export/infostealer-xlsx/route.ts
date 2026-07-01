import { NextRequest, NextResponse } from "next/server"
import * as XLSX from "xlsx"

import { getApiUrl } from "@/lib/api-config"
import { getAuthTokenFromRequest } from "@/lib/auth-utils"

type InfostealerType = "EMPLOYEE" | "THIRD_PARTY" | "CUSTOMER"
type InfostealerStatus = "New" | "Investigating" | "False Positive" | "Mitigated"
type ExportKind = "grouped_summary" | "raw_events"
type ExportScope = "current_view" | "full_dataset"
type RawSortColumn = "ID" | "URL" | "Username" | "Status" | "Date"
type RawBackendSortField = "createdAt" | "date" | "id"
type GroupSortField = "identifier" | "totalHits" | "riskLevel" | "firstSeen" | "lastSeen"
type SortDirection = "asc" | "desc"

type InfostealerLog = {
  id: string | number
  leakId?: string
  url: string
  username: string
  email?: string
  password: string | null
  status: InfostealerStatus
  date: string
  type: InfostealerType
  org_id?: string
  createdAt?: string
  updatedAt?: string
  email_domain?: string
  url_domain?: string
}

type InfostealerGroup = {
  identifier: string
  totalHits: number
  riskLevel: "Low" | "Medium" | "High"
  firstSeen: string
  lastSeen: string
  latestRecord: InfostealerLog
}

type ExportRow = Record<string, string | number | boolean | null | undefined>
type JsonRecord = Record<string, unknown>

const VALID_CATEGORIES = new Set<InfostealerType>(["EMPLOYEE", "THIRD_PARTY", "CUSTOMER"])
const VALID_STATUSES = new Set<InfostealerStatus>(["New", "Investigating", "False Positive", "Mitigated"])
const VALID_RAW_SORT_COLUMNS = new Set<RawSortColumn>(["ID", "URL", "Username", "Status", "Date"])
const VALID_RAW_BACKEND_SORT_FIELDS = new Set<RawBackendSortField>(["createdAt", "date", "id"])
const VALID_GROUP_SORT_FIELDS = new Set<GroupSortField>(["identifier", "totalHits", "riskLevel", "firstSeen", "lastSeen"])
const CATEGORY_LABELS: Record<InfostealerType, string> = {
  EMPLOYEE: "Employees",
  THIRD_PARTY: "Third Party",
  CUSTOMER: "Customers",
}
const ALL_CATEGORIES: InfostealerType[] = ["EMPLOYEE", "THIRD_PARTY", "CUSTOMER"]
const EXPORT_PAGE_SIZE = 100

const getString = (value: unknown) => (typeof value === "string" ? value.trim() : "")

const isRecord = (value: unknown): value is JsonRecord =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value)

const getUrlDomain = (value?: string) => {
  if (!value) return ""
  try {
    const domain = new URL(value).hostname
    return domain.startsWith("www.") ? domain.slice(4) : domain
  } catch {
    return ""
  }
}

const normalizeUrlDomain = (url?: string): string | undefined => {
  const domain = getUrlDomain(url)
  return domain || undefined
}

const normalizeEmailDomain = (email?: string): string | undefined => {
  if (!email) return undefined
  const [, domain] = email.split("@")
  return domain
}

const normalizeLog = (rawValue: unknown): InfostealerLog => {
  const raw = isRecord(rawValue) ? rawValue : {}
  const rawUsername = typeof raw.username === "string" ? raw.username : undefined
  const rawEmail = typeof raw.email === "string" ? raw.email : undefined
  const emailValue = rawEmail || (rawUsername?.includes("@") ? rawUsername : undefined)
  return {
    id: typeof raw.id === "string" || typeof raw.id === "number" ? raw.id : typeof raw.leakId === "string" ? raw.leakId : "",
    leakId: typeof raw.leakId === "string" ? raw.leakId : undefined,
    url: typeof raw.url === "string" ? raw.url : "",
    username: rawUsername || emailValue || "N/A",
    email: emailValue,
    password: typeof raw.password === "string" ? raw.password : null,
    status: VALID_STATUSES.has(raw.status as InfostealerStatus) ? raw.status as InfostealerStatus : "New",
    date: typeof raw.date === "string" ? raw.date : "",
    type: VALID_CATEGORIES.has(raw.type as InfostealerType) ? raw.type as InfostealerType : "EMPLOYEE",
    org_id: typeof raw.org_id === "string" ? raw.org_id : undefined,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : undefined,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
    email_domain: normalizeEmailDomain(emailValue),
    url_domain: normalizeUrlDomain(typeof raw.url === "string" ? raw.url : undefined),
  }
}

const normalizeGroup = (rawValue: unknown): InfostealerGroup => {
  const raw = isRecord(rawValue) ? rawValue : {}
  const latestRecord = isRecord(raw.latestRecord) ? raw.latestRecord : {}
  const latestUsername = typeof latestRecord.username === "string" ? latestRecord.username : undefined
  const riskLevel = raw.riskLevel === "Medium" || raw.riskLevel === "High" ? raw.riskLevel : "Low"

  return {
    identifier: String(raw.identifier ?? latestUsername ?? "N/A"),
    totalHits: Number(raw.totalHits ?? 0),
    riskLevel,
    firstSeen: typeof raw.firstSeen === "string" ? raw.firstSeen : "",
    lastSeen: typeof raw.lastSeen === "string" ? raw.lastSeen : "",
    latestRecord: normalizeLog(latestRecord),
  }
}

const normalizeGroupsPayload = (payload: unknown): InfostealerGroup[] => {
  if (Array.isArray(payload)) {
    return payload.map(normalizeGroup)
  }
  if (isRecord(payload) && Array.isArray(payload.data)) {
    return payload.data.map(normalizeGroup)
  }
  if (isRecord(payload) && payload.identifier) {
    return [normalizeGroup(payload)]
  }
  return []
}

const normalizeLogsPayload = (payload: unknown) => {
  const record = isRecord(payload) ? payload : {}
  return {
    items: Array.isArray(record.data) ? record.data.map(normalizeLog) : [],
    total: Number(record.total ?? 0),
  }
}

const buildQueryString = (params: {
  type: InfostealerType
  page?: number
  limit?: number
  status?: InfostealerStatus | "all"
  search?: string
  domain?: string
  orgId?: string
  startDate?: string
  endDate?: string
  sort?: string
  order?: SortDirection
}) => {
  const query = new URLSearchParams()
  query.set("type", params.type)
  if (params.status && params.status !== "all") query.set("status", params.status)
  if (params.search) query.set("search", params.search)
  if (params.domain) query.set("domain", params.domain)
  if (params.orgId) query.set("orgId", params.orgId)
  if (params.startDate) query.set("startDate", params.startDate)
  if (params.endDate) query.set("endDate", params.endDate)
  if (params.sort) query.set("sort", params.sort)
  if (params.order) query.set("order", params.order)
  if (params.page != null) query.set("page", String(params.page))
  if (params.limit != null) query.set("limit", String(params.limit))
  return query.toString()
}

const fetchBackendJson = async (endpoint: string, authHeader: string) => {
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
    const message = Array.isArray(payload?.message)
      ? payload.message.join(". ")
      : payload?.message ?? payload?.error ?? `Backend request failed with ${response.status}`
    throw new Error(message)
  }

  return payload
}

const sortRawRows = (items: InfostealerLog[], sortColumn: RawSortColumn, sortDirection: SortDirection) => {
  const sorted = [...items]
  sorted.sort((a, b) => {
    let comparison = 0

    switch (sortColumn) {
      case "ID":
        comparison = String(a.id || "").toLowerCase().localeCompare(String(b.id || "").toLowerCase())
        break
      case "URL":
        comparison = (a.url || "").toLowerCase().localeCompare((b.url || "").toLowerCase())
        break
      case "Username":
        comparison = (a.username || "").toLowerCase().localeCompare((b.username || "").toLowerCase())
        break
      case "Status":
        comparison = (a.status || "").toLowerCase().localeCompare((b.status || "").toLowerCase())
        break
      case "Date":
        comparison = new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime()
        break
    }

    return sortDirection === "asc" ? comparison : -comparison
  })
  return sorted
}

const buildRawExportRows = (items: InfostealerLog[]): ExportRow[] =>
  items.map((log) => ({
    "Record ID": String(log.id ?? ""),
    "Leak ID": log.leakId ?? "",
    "Category": CATEGORY_LABELS[log.type] ?? log.type,
    "URL": log.url ?? "",
    "Domain": getUrlDomain(log.url),
    "Username": log.username ?? "",
    "Email": log.email ?? "",
    "Password": log.password ?? "",
    "Status": log.status ?? "",
    "Date": log.date ?? "",
    "Organization ID": log.org_id ?? "",
  }))

const buildGroupedExportRows = (items: InfostealerGroup[]): ExportRow[] =>
  items.map((group) => {
    const latest = group.latestRecord
    return {
      "Identifier": group.identifier,
      "Category": CATEGORY_LABELS[latest.type] ?? latest.type,
      "Total Hits": group.totalHits,
      "Risk Level": group.riskLevel,
      "First Seen": group.firstSeen,
      "Last Seen": group.lastSeen,
      "Latest Record ID": String(latest.id ?? ""),
      "Latest Leak ID": latest.leakId ?? "",
      "Latest URL": latest.url ?? "",
      "Latest Domain": getUrlDomain(latest.url),
      "Latest Username": latest.username ?? "",
      "Latest Email": latest.email ?? "",
      "Latest Password": latest.password ?? "",
      "Latest Status": latest.status ?? "",
      "Organization ID": latest.org_id ?? "",
    }
  })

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
    const exportKind: ExportKind = body?.exportKind === "raw_events" ? "raw_events" : "grouped_summary"
    const exportScope: ExportScope = body?.exportScope === "current_view" ? "current_view" : "full_dataset"
    const categories = Array.isArray(body?.categories)
      ? body.categories.filter((category: unknown): category is InfostealerType => VALID_CATEGORIES.has(category as InfostealerType))
      : []

    if (categories.length === 0) {
      return NextResponse.json({ error: "At least one category is required" }, { status: 400 })
    }

    const selectedCategory = VALID_CATEGORIES.has(body?.selectedCategory) ? body.selectedCategory as InfostealerType : categories[0]
    const page = Math.max(1, Number(body?.page) || 1)
    const pageSize = Math.max(1, Math.min(Number(body?.pageSize) || 25, 100))
    const status = body?.status === "all" || VALID_STATUSES.has(body?.status) ? body.status as InfostealerStatus | "all" : "all"
    const search = getString(body?.search)
    const domain = getString(body?.domain)
    const startDate = getString(body?.startDate)
    const endDate = getString(body?.endDate)
    const orgId = getString(body?.orgId)
    const rawSortColumn: RawSortColumn = VALID_RAW_SORT_COLUMNS.has(body?.rawSortColumn) ? body.rawSortColumn : "Date"
    const rawSortDirection: SortDirection = body?.rawSortDirection === "asc" ? "asc" : "desc"
    const rawBackendSort = VALID_RAW_BACKEND_SORT_FIELDS.has(body?.rawBackendSort) ? body.rawBackendSort as RawBackendSortField : undefined
    const groupSort = VALID_GROUP_SORT_FIELDS.has(body?.groupSort) ? body.groupSort as GroupSortField : "lastSeen"
    const groupOrder: SortDirection = body?.groupOrder === "asc" ? "asc" : "desc"

    if (exportKind === "grouped_summary") {
      const groupsToExport: InfostealerGroup[] = []

      for (const category of categories) {
        const query = buildQueryString({
          type: category,
          page: exportScope === "current_view" ? page : undefined,
          limit: exportScope === "current_view" ? pageSize : undefined,
          status,
          search,
          domain,
          startDate,
          endDate,
          orgId,
          sort: groupSort,
          order: groupOrder,
        })
        const endpoint =
          exportScope === "current_view"
            ? `/cubex/info-stealer/groups${query ? `?${query}` : ""}`
            : `/cubex/info-stealer/groups/export${query ? `?${query}` : ""}`
        const payload = await fetchBackendJson(endpoint, authHeader)
        groupsToExport.push(...normalizeGroupsPayload(payload))
      }

      if (groupsToExport.length === 0) {
        return NextResponse.json({ error: "No grouped records match the selected export scope" }, { status: 400 })
      }

      const categorySlug =
        categories.length === ALL_CATEGORIES.length
          ? "selected-categories"
          : categories.map((category) => CATEGORY_LABELS[category].toLowerCase().replace(/\s+/g, "-")).join("-")
      const scopeSlug = exportScope === "current_view" ? "current-view" : "full-filtered-dataset"

      return buildWorkbookResponse({
        rows: buildGroupedExportRows(groupsToExport),
        headers: [
          "Identifier",
          "Category",
          "Total Hits",
          "Risk Level",
          "First Seen",
          "Last Seen",
          "Latest Record ID",
          "Latest Leak ID",
          "Latest URL",
          "Latest Domain",
          "Latest Username",
          "Latest Email",
          "Latest Password",
          "Latest Status",
          "Organization ID",
        ],
        sheetName: "Grouped Infostealer",
        filename: `infostealer-grouped-${categorySlug}-${scopeSlug}-${buildTimestamp()}.xlsx`,
      })
    }

    const rowsToExport: InfostealerLog[] = []

    for (const category of categories) {
      const categoryRows: InfostealerLog[] = []

      if (exportScope === "current_view") {
        const query = buildQueryString({
          type: category === selectedCategory ? selectedCategory : category,
          page,
          limit: pageSize,
          status,
          search,
          domain,
          startDate,
          endDate,
          orgId,
          sort: rawBackendSort,
          order: rawBackendSort ? rawSortDirection : undefined,
        })
        const payload = await fetchBackendJson(`/info-stealer?${query}`, authHeader)
        categoryRows.push(...normalizeLogsPayload(payload).items)
      } else {
        const firstQuery = buildQueryString({
          type: category,
          page: 1,
          limit: EXPORT_PAGE_SIZE,
          status,
          search,
          domain,
          startDate,
          endDate,
          orgId,
          sort: rawBackendSort,
          order: rawBackendSort ? rawSortDirection : undefined,
        })
        const firstPayload = await fetchBackendJson(`/info-stealer?${firstQuery}`, authHeader)
        const firstPage = normalizeLogsPayload(firstPayload)
        categoryRows.push(...firstPage.items)

        const totalPages = Math.max(1, Math.ceil((firstPage.total || firstPage.items.length) / EXPORT_PAGE_SIZE))
        for (let pageNumber = 2; pageNumber <= totalPages; pageNumber += 1) {
          const query = buildQueryString({
            type: category,
            page: pageNumber,
            limit: EXPORT_PAGE_SIZE,
            status,
            search,
            domain,
            startDate,
            endDate,
            orgId,
            sort: rawBackendSort,
            order: rawBackendSort ? rawSortDirection : undefined,
          })
          const payload = await fetchBackendJson(`/info-stealer?${query}`, authHeader)
          categoryRows.push(...normalizeLogsPayload(payload).items)
        }
      }

      rowsToExport.push(...(rawBackendSort ? categoryRows : sortRawRows(categoryRows, rawSortColumn, rawSortDirection)))
    }

    if (rowsToExport.length === 0) {
      return NextResponse.json({ error: "No records match the selected export scope" }, { status: 400 })
    }

    const categorySlug =
      categories.length === ALL_CATEGORIES.length
        ? "selected-categories"
        : categories.map((category) => CATEGORY_LABELS[category].toLowerCase().replace(/\s+/g, "-")).join("-")
    const scopeSlug = exportScope === "current_view" ? "current-view" : "full-filtered-dataset"

    return buildWorkbookResponse({
      rows: buildRawExportRows(rowsToExport),
      headers: [
        "Record ID",
        "Leak ID",
        "Category",
        "URL",
        "Domain",
        "Username",
        "Email",
        "Password",
        "Status",
        "Date",
        "Organization ID",
      ],
      sheetName: "Infostealer",
      filename: `infostealer-${categorySlug}-${scopeSlug}-${buildTimestamp()}.xlsx`,
    })
  } catch (error) {
    console.error("[export/infostealer-xlsx]", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Export failed" },
      { status: 500 }
    )
  }
}
