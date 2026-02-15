export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { isAuthenticated } from "@/lib/auth-utils"
import { getTipSigmaRuleById } from "@/lib/db/queries/tip-sigma-rules"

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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized. Please authenticate first." }, { status: 401 })
  }

  try {
    const { id } = await params
    const dbRule = await getTipSigmaRuleById(id)
    if (!dbRule) {
      return NextResponse.json({ error: "Sigma rule not found" }, { status: 404 })
    }
    const rule = transformDBToFrontend(dbRule as unknown as Record<string, unknown>)
    return NextResponse.json(rule)
  } catch (error) {
    console.error("[Sigma Rule Detail] Error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load Sigma rule" },
      { status: 500 }
    )
  }
}
