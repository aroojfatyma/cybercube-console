export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { isAuthenticated } from "@/lib/auth-utils"
import {
  getTipYaraRulesWithFilters,
  getTipYaraRulesCountWithFilters,
  getUniqueCategories,
  getUniqueAuthors,
  type YaraRuleFilters,
  type YaraRuleSortOptions,
} from "@/lib/db/queries/tip-yara-rules"

function transformDBToFrontend(dbRule: Record<string, unknown>) {
  return {
    id: dbRule.id,
    rule_name: dbRule.rule_name ?? "",
    description: dbRule.description ?? "",
    author: dbRule.author ?? "",
    strings: dbRule.strings ?? [],
    condition: dbRule.condition ?? "",
    reference: dbRule.reference ?? [],
    category: dbRule.category ?? "",
    date_added: dbRule.date_added ?? "N/A",
    rawYar: dbRule.raw_yar ?? "",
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

    const filters: YaraRuleFilters = {
      category: searchParams.get("category") || undefined,
      author: searchParams.get("author") || undefined,
      keyword: searchParams.get("keyword") || undefined,
    }

    const sort: YaraRuleSortOptions = {
      field: searchParams.get("sortField") || "date_added",
      direction: (searchParams.get("sortDirection") as "asc" | "desc") || "desc",
    }

    const includeFilterOptions = searchParams.get("includeFilterOptions") === "true"

    const dbRules = await getTipYaraRulesWithFilters(filters, sort, limit, offset)
    const totalResults = await getTipYaraRulesCountWithFilters(filters)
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
        const [categories, authors] = await Promise.all([
          getUniqueCategories(),
          getUniqueAuthors(),
        ])
        response.filterOptions = { categories, authors }
      } catch (filterError) {
        console.error("[Tip YARA Rules List] Error fetching filter options:", filterError)
      }
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error("[Tip YARA Rules List] Error:", error)
    return NextResponse.json(
      {
        items: [],
        totalResults: 0,
        currentPage: 1,
        totalPages: 0,
        itemsPerPage: 0,
        startIndex: 0,
        error: error instanceof Error ? error.message : "Failed to load tip YARA rules",
      },
      { status: 500 }
    )
  }
}
