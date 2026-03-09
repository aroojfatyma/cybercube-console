/**
 * GET /api/cubex/identifiers – list identifiers. Optional organizationId: when omitted, returns all orgs.
 * POST /api/cubex/identifiers – create identifier (requires organizationId in body).
 * Only reads/writes hz_cubex_identifiers and hz_cubex_identifier_stats.
 */

export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { isAuthenticated } from "@/lib/auth-utils"
import {
  listHzCubexIdentifiers,
  mapIdentifiersToUiByType,
  createHzCubexIdentifier,
  existsHzCubexIdentifier,
} from "@/lib/db/queries/hz-cubex-identifiers"
import { validateRegexPattern } from "@/lib/regex-validation"
import { normalizeOrgId, resolveCubexAccessScope } from "@/lib/cubex-access-scope"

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

function uiAddedByToDb(v: string): string {
  const u = (v || "").toLowerCase()
  if (u === "system") return "INTERNAL"
  return "MEMBER"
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

export async function GET(request: NextRequest) {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const searchParams = request.nextUrl.searchParams
  const organizationId = searchParams.get("organizationId")?.trim() || undefined

  try {
    const scope = await resolveCubexAccessScope(request)
    const normalizedRequestedOrgId = normalizeOrgId(organizationId)
    if (!scope.isInternalOrSystem) {
      if (organizationId && !scope.allowedOrgIds.includes(normalizedRequestedOrgId)) {
        return NextResponse.json({ error: "Forbidden organization scope" }, { status: 403 })
      }
      if (!organizationId && scope.allowedOrgIds.length === 0) {
        return NextResponse.json({ identifiersByType: {} })
      }
    }

    const filters = {
      organizationId: scope.isInternalOrSystem ? (organizationId || undefined) : undefined,
      organizationIds: scope.isInternalOrSystem
        ? undefined
        : (organizationId ? [normalizedRequestedOrgId] : scope.allowedOrgIds),
      section: searchParams.get("section") || undefined,
      status: searchParams.get("status") || undefined,
      addedBy: searchParams.get("addedBy") || undefined,
      search: searchParams.get("search") || undefined,
    }
    const rows = await listHzCubexIdentifiers(filters)
    const identifiersByType = mapIdentifiersToUiByType(rows)
    return NextResponse.json({ identifiersByType })
  } catch (err) {
    console.error("[cubex/identifiers] GET error:", err)
    return NextResponse.json(
      { error: "Failed to list identifiers" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const organizationId = typeof body.organizationId === "string" ? body.organizationId.trim() : null
  if (!organizationId) {
    return NextResponse.json(
      { error: "organizationId is required" },
      { status: 400 }
    )
  }

  try {
    const scope = await resolveCubexAccessScope(request)
    if (!scope.isInternalOrSystem && !scope.allowedOrgIds.includes(normalizeOrgId(organizationId))) {
      return NextResponse.json({ error: "Forbidden organization scope" }, { status: 403 })
    }
  } catch (scopeErr) {
    console.error("[cubex/identifiers] scope resolution error:", scopeErr)
    return NextResponse.json({ error: "Failed to verify organization scope" }, { status: 500 })
  }

  const identifierValue = typeof body.identifierValue === "string" ? body.identifierValue.trim() : ""
  if (!identifierValue) {
    return NextResponse.json(
      { error: "identifierValue is required" },
      { status: 400 }
    )
  }

  const section = typeof body.section === "string" ? body.section.trim().toUpperCase() : ""
  const identifierType = typeof body.identifierType === "string" ? body.identifierType.trim().toUpperCase() : "KEYWORD"
  if (!section) {
    return NextResponse.json({ error: "section is required" }, { status: 400 })
  }

  if (identifierType === "REGEX") {
    const regexValidation = validateRegexPattern(identifierValue)
    if (!regexValidation.valid) {
      return NextResponse.json(
        { error: regexValidation.error ?? "Invalid regex pattern" },
        { status: 400 }
      )
    }
  }

  try {
    const alreadyExists = await existsHzCubexIdentifier(
      organizationId,
      section,
      identifierType,
      identifierValue
    )
    if (alreadyExists) {
      return NextResponse.json(
        { error: "Identifier already exists", identifierValue },
        { status: 409 }
      )
    }

    const row = await createHzCubexIdentifier({
      organization_id: organizationId,
      section,
      identifier_type: identifierType || "KEYWORD",
      identifier_value: identifierValue,
      match_type: uiMatchTypeToDb((body.matchType as string) ?? "Exact"),
      status: uiStatusToDb((body.status as string) ?? "Under Review"),
      added_by_type: uiAddedByToDb((body.addedByType as string) ?? "Member"),
      added_by_id: (body.addedById as string) ?? null,
      frequency: uiFrequencyToDb((body.frequency as string) ?? "Daily"),
      custom_time: (body.customTime as string) || null,
      platform_config: (body.platformConfig as Record<string, unknown>) ?? {},
      config: (body.config as Record<string, unknown>) ?? {},
      location: (body.location as string) || null,
      legit_app_url: (body.legitAppUrl as string) || null,
      hash: (body.hash as string) || null,
      rule_type: (body.ruleType as string) || null,
      sensitive: Boolean(body.sensitive),
      logo_image_url: (body.logoImageUrl as string) || null,
    })
    return NextResponse.json({ identifier: row })
  } catch (err) {
    console.error("[cubex/identifiers] POST error:", err)
    return NextResponse.json(
      { error: "Failed to create identifier" },
      { status: 500 }
    )
  }
}
