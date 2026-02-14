export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { isAuthenticated } from "@/lib/auth-utils"
import { getTipYaraRuleById } from "@/lib/db/queries/tip-yara-rules"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized. Please authenticate first." }, { status: 401 })
  }

  try {
    const { id } = await params
    const rule = await getTipYaraRuleById(id)
    if (!rule) {
      return NextResponse.json({ error: "YARA rule not found" }, { status: 404 })
    }
    if (!rule.raw_yar) {
      return NextResponse.json({ error: "Rule content not available" }, { status: 404 })
    }
    const ruleName = rule.rule_name || "untitled_rule"
    const filename = `${String(ruleName).replace(/[^a-z0-9]/gi, "_").toLowerCase()}.yar`
    return new NextResponse(rule.raw_yar, {
      headers: {
        "Content-Type": "text/plain",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    })
  } catch (error) {
    console.error("[YARA Rule Download] Error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to download YARA rule" },
      { status: 500 }
    )
  }
}
