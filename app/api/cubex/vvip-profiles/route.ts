/**
 * GET /api/cubex/vvip-profiles – list VVIP profiles. Optional organizationId: when omitted, returns all orgs.
 * POST /api/cubex/vvip-profiles – create VVIP profile (requires organizationId in body).
 * Only reads/writes hz_cubex_vvip_profiles.
 */

export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { isAuthenticated } from "@/lib/auth-utils"
import {
  listHzCubexVvipProfiles,
  mapVvipRowToUi,
  createHzCubexVvipProfile,
} from "@/lib/db/queries/hz-cubex-vvip-profiles"
import { normalizeOrgId, resolveCubexAccessScope } from "@/lib/cubex-access-scope"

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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
function isValidEmail(email: string): boolean {
  const trimmed = typeof email === "string" ? email.trim() : ""
  if (!trimmed) return true
  return EMAIL_REGEX.test(trimmed)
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
        return NextResponse.json({ profiles: [] })
      }
    }

    const filters = {
      organizationId: scope.isInternalOrSystem ? (organizationId || undefined) : undefined,
      organizationIds: scope.isInternalOrSystem
        ? undefined
        : (organizationId ? [normalizedRequestedOrgId] : scope.allowedOrgIds),
      status: searchParams.get("status") || undefined,
      search: searchParams.get("search") || undefined,
    }
    const rows = await listHzCubexVvipProfiles(filters)
    const profiles = rows.map((r) => mapVvipRowToUi(r))
    return NextResponse.json({ profiles })
  } catch (err) {
    console.error("[cubex/vvip-profiles] GET error:", err)
    return NextResponse.json(
      { error: "Failed to list VVIP profiles" },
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
    console.error("[cubex/vvip-profiles] scope resolution error:", scopeErr)
    return NextResponse.json({ error: "Failed to verify organization scope" }, { status: 500 })
  }

  const name = typeof body.name === "string" ? body.name.trim() : ""
  if (!name) {
    return NextResponse.json({ error: "name is required" }, { status: 400 })
  }

  const emailRaw = body.email != null ? String(body.email).trim() : ""
  const email = emailRaw || null
  if (email && !isValidEmail(email)) {
    return NextResponse.json({ error: "Invalid email format" }, { status: 400 })
  }

  /** When keywords is sent, store in name_variants and set nicknames/aliases to []. Else use legacy nameVariants/nicknames/aliases. */
  const rawKeywords = body.keywords
  let name_variants: unknown[] = (body.nameVariants as unknown[]) ?? []
  let nicknames: unknown[] = (body.nicknames as unknown[]) ?? []
  let aliases: unknown[] = (body.aliases as unknown[]) ?? []
  if (Array.isArray(rawKeywords) && rawKeywords.length >= 0) {
    name_variants = rawKeywords.map((item: unknown, i: number) => {
      if (item != null && typeof item === "object" && "value" in item) {
        const o = item as Record<string, unknown>
        return { id: o.id ?? `kw-${i}`, value: o.value ?? "", frequency: o.frequency ?? "Daily", customTime: o.customTime ?? o.custom_time ?? "" }
      }
      return { id: `kw-${i}`, value: String(item), frequency: "Daily", customTime: "" }
    })
    nicknames = []
    aliases = []
  }

  try {
    const row = await createHzCubexVvipProfile({
      organization_id: organizationId,
      name,
      title: (body.title as string) || null,
      email,
      added_by_type: uiAddedByToDb((body.addedByType as string) ?? "Member"),
      added_by_id: (body.addedById as string) ?? null,
      status: uiStatusToDb((body.status as string) ?? "Under Review"),
      social_profiles: body.socialProfiles ?? [],
      name_variants,
      nicknames,
      aliases,
      images: body.images ?? [],
      platforms: body.platforms ?? [],
      platform_config: body.platformConfig ?? {},
    })
    const profile = mapVvipRowToUi(row)
    return NextResponse.json({ profile })
  } catch (err) {
    console.error("[cubex/vvip-profiles] POST error:", err)
    return NextResponse.json(
      { error: "Failed to create VVIP profile" },
      { status: 500 }
    )
  }
}
