export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { isAuthenticated } from "@/lib/auth-utils"
import { getTipSigmaRuleById } from "@/lib/db/queries/tip-sigma-rules"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized. Please authenticate first." }, { status: 401 })
  }

  try {
    const { id } = await params
    const rule = await getTipSigmaRuleById(id)
    if (!rule) {
      return NextResponse.json({ error: "Sigma rule not found" }, { status: 404 })
    }
    if (!rule.raw_yaml) {
      return NextResponse.json({ error: "Rule content not available" }, { status: 404 })
    }
    const title = rule.title || "untitled_rule"
    const filename = `${String(title).replace(/[^a-z0-9]/gi, "_").toLowerCase()}.yml`
    return new NextResponse(rule.raw_yaml, {
      headers: {
        "Content-Type": "application/x-yaml",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    })
  } catch (error) {
    console.error("[Sigma Rule Download] Error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to download Sigma rule" },
      { status: 500 }
    )
  }
}
