/**
 * PATCH /api/cubex/identifiers/[id] – update an identifier.
 * Only updates hz_cubex_identifiers.
 */

export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { isAuthenticated } from "@/lib/auth-utils"
import { updateHzCubexIdentifier, deleteHzCubexIdentifier } from "@/lib/db/queries/hz-cubex-identifiers"
import { validateRegexPattern } from "@/lib/regex-validation"

function uiMatchTypeToDb(v: string): string {
  const u = (v || "").toLowerCase()
  if (u === "exact") return "EXACT"
  if (u === "fuzzy") return "FUZZY"
  if (u === "regex") return "REGEX"
  return "EXACT"
}

function uiStatusToDb(v: string): string {
  const u = (v || "").toLowerCase()
  if (u === "active") return "ACTIVE"
  if (u === "inactive") return "INACTIVE"
  if (u === "under review") return "UNDER_REVIEW"
  return "UNDER_REVIEW"
}

function uiFrequencyToDb(v: string): string {
  const s = (v || "").toLowerCase()
  if (s === "every hour") return "HOURLY"
  if (s === "daily") return "DAILY"
  if (s === "weekly") return "WEEKLY"
  if (s === "monthly") return "MONTHLY"
  if (s === "custom") return "CUSTOM"
  return "DAILY"
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { id } = await params
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 })
  }

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  if (
    body.identifierValue !== undefined &&
    (String(body.ruleType ?? "").toUpperCase() === "REGEX" || String(body.ruleType ?? "").toLowerCase() === "regex")
  ) {
    const regexValidation = validateRegexPattern(String(body.identifierValue).trim())
    if (!regexValidation.valid) {
      return NextResponse.json(
        { error: regexValidation.error ?? "Invalid regex pattern" },
        { status: 400 }
      )
    }
  }

  const input: Parameters<typeof updateHzCubexIdentifier>[1] = {}
  if (body.identifierValue !== undefined) input.identifier_value = String(body.identifierValue).trim()
  if (body.matchType !== undefined) input.match_type = uiMatchTypeToDb(body.matchType as string)
  if (body.status !== undefined) input.status = uiStatusToDb(body.status as string)
  if (body.frequency !== undefined) input.frequency = uiFrequencyToDb(body.frequency as string)
  if (body.customTime !== undefined) input.custom_time = (body.customTime as string) || null
  if (body.platformConfig !== undefined) input.platform_config = body.platformConfig as Record<string, unknown>
  if (body.config !== undefined) input.config = body.config as Record<string, unknown>
  if (body.location !== undefined) input.location = (body.location as string) || null
  if (body.legitAppUrl !== undefined) input.legit_app_url = (body.legitAppUrl as string) || null
  if (body.hash !== undefined) input.hash = (body.hash as string) || null
  if (body.ruleType !== undefined) input.rule_type = (body.ruleType as string) || null
  if (body.sensitive !== undefined) input.sensitive = Boolean(body.sensitive)
  if (body.logoImageUrl !== undefined) input.logo_image_url = (body.logoImageUrl as string) || null

  if (Object.keys(input).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 })
  }

  try {
    const row = await updateHzCubexIdentifier(id, input)
    if (!row) {
      return NextResponse.json({ error: "Identifier not found or removed" }, { status: 404 })
    }
    return NextResponse.json({ identifier: row })
  } catch (err) {
    console.error("[cubex/identifiers] PATCH error:", err)
    return NextResponse.json(
      { error: "Failed to update identifier" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isAuthenticated(_request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { id } = await params
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 })
  }

  try {
    const deleted = await deleteHzCubexIdentifier(id)
    if (!deleted) {
      return NextResponse.json({ error: "Identifier not found" }, { status: 404 })
    }
    return NextResponse.json({ deleted: true })
  } catch (err) {
    console.error("[cubex/identifiers] DELETE error:", err)
    return NextResponse.json(
      { error: "Failed to delete identifier" },
      { status: 500 }
    )
  }
}
