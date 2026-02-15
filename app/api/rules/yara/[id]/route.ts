export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { isAuthenticated } from "@/lib/auth-utils"
import { getTipYaraRuleById } from "@/lib/db/queries/tip-yara-rules"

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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized. Please authenticate first." }, { status: 401 })
  }

  try {
    const { id } = await params
    const dbRule = await getTipYaraRuleById(id)
    if (!dbRule) {
      return NextResponse.json({ error: "YARA rule not found" }, { status: 404 })
    }
    const rule = transformDBToFrontend(dbRule as unknown as Record<string, unknown>)
    return NextResponse.json(rule)
  } catch (error) {
    console.error("[YARA Rule Detail] Error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load YARA rule" },
      { status: 500 }
    )
  }
}
