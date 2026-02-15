export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { isAuthenticated } from "@/lib/auth-utils"
import {
  getTipSigmaRulesWithFilters,
  getTipSigmaRulesCountWithFilters,
  getUniqueLogsources,
  getUniqueLevels,
  type SigmaRuleFilters,
  type SigmaRuleSortOptions,
} from "@/lib/db/queries/tip-sigma-rules"

function transformDBToFrontend(dbRule: Record<string, unknown>) {
  return {
    id: dbRule.id,
    title: dbRule.title ?? "",
    description: dbRule.description ?? "",
    logsource: dbRule.logsource ?? "",
    level: dbRule.level ?? "",
    tags: dbRule.tags ?? [],
    detection: dbRule.detection ?? {},
    reference: dbRule.reference ?? [],
    author: dbRule.author ?? "",
    date_added: dbRule.date_added ?? "N/A",
    rawYaml: dbRule.raw_yaml ?? "",
  }
}

export async function GET(request: NextRequest) {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized. Please authenticate first." }, { status: 401 })
  }

  try {
    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get("page") || "1", 10)
    const limit = parseInt(searchParams.get("limit") || "25", 10)
    const offset = (page - 1) * limit

    const filters: SigmaRuleFilters = {
      logsource: searchParams.get("logsource") || undefined,
      level: searchParams.get("level") || undefined,
      keyword: searchParams.get("keyword") || undefined,
    }

    const sort: SigmaRuleSortOptions = {
      field: searchParams.get("sortField") || "date_added",
      direction: (searchParams.get("sortDirection") as "asc" | "desc") || "desc",
    }

    const includeFilterOptions = searchParams.get("includeFilterOptions") === "true"

    const dbRules = await getTipSigmaRulesWithFilters(filters, sort, limit, offset)
    const totalResults = await getTipSigmaRulesCountWithFilters(filters)
    const items = dbRules.map((r) => transformDBToFrontend(r as unknown as Record<string, unknown>))
    const totalPages = Math.ceil(totalResults / limit)

    const response: Record<string, unknown> = {
      items,
      totalResults,
      currentPage: page,
      totalPages,
      itemsPerPage: limit,
      startIndex: offset,
    }

    if (includeFilterOptions) {
      try {
        const [logsources, levels] = await Promise.all([
          getUniqueLogsources(),
          getUniqueLevels(),
        ])
        response.filterOptions = { logsources: logsources || [], levels: levels || [] }
      } catch (filterError) {
        console.error("[Tip Sigma Rules List] Error fetching filter options:", filterError)
        response.filterOptions = { logsources: [], levels: [] }
      }
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error("[Tip Sigma Rules List] Error:", error)
    return NextResponse.json(
      {
        items: [],
        totalResults: 0,
        currentPage: 1,
        totalPages: 0,
        itemsPerPage: 0,
        startIndex: 0,
        error: error instanceof Error ? error.message : "Failed to load tip Sigma rules",
      },
      { status: 500 }
    )
  }
}
