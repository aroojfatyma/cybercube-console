/**
 * PATCH /api/cubex/vvip-profiles/[id] – update a VVIP profile.
 * Only updates hz_cubex_vvip_profiles.
 */

export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { isAuthenticated } from "@/lib/auth-utils"
import {
  updateHzCubexVvipProfile,
  deleteHzCubexVvipProfile,
  mapVvipRowToUi,
} from "@/lib/db/queries/hz-cubex-vvip-profiles"

function uiStatusToDb(v: string): string {
  const u = (v || "").toLowerCase()
  if (u === "active") return "ACTIVE"
  if (u === "inactive") return "INACTIVE"
  if (u === "under review") return "UNDER_REVIEW"
  return "UNDER_REVIEW"
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
function isValidEmail(email: string): boolean {
  const trimmed = typeof email === "string" ? email.trim() : ""
  if (!trimmed) return true
  return EMAIL_REGEX.test(trimmed)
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

  const input: Parameters<typeof updateHzCubexVvipProfile>[1] = {}
  if (body.name !== undefined) input.name = String(body.name).trim()
  if (body.title !== undefined) input.title = (body.title as string) || null
  if (body.email !== undefined) {
    const emailVal = (body.email as string) ?? ""
    const email = emailVal.trim() || null
    if (email && !isValidEmail(email)) {
      return NextResponse.json({ error: "Invalid email format" }, { status: 400 })
    }
    input.email = email
  }
  if (body.status !== undefined) input.status = uiStatusToDb(body.status as string)
  if (body.socialProfiles !== undefined) input.social_profiles = body.socialProfiles
  if (body.keywords !== undefined && Array.isArray(body.keywords)) {
    const raw = body.keywords as unknown[]
    input.name_variants = raw.map((item: unknown, i: number) => {
      if (item != null && typeof item === "object" && "value" in item) {
        const o = item as Record<string, unknown>
        return { id: o.id ?? `kw-${i}`, value: o.value ?? "", frequency: o.frequency ?? "Daily", customTime: o.customTime ?? o.custom_time ?? "" }
      }
      return { id: `kw-${i}`, value: String(item), frequency: "Daily", customTime: "" }
    })
    input.nicknames = []
    input.aliases = []
  } else {
    if (body.nameVariants !== undefined) input.name_variants = body.nameVariants
    if (body.nicknames !== undefined) input.nicknames = body.nicknames
    if (body.aliases !== undefined) input.aliases = body.aliases
  }
  if (body.images !== undefined) input.images = body.images
  if (body.platforms !== undefined) input.platforms = body.platforms
  if (body.platformConfig !== undefined) input.platform_config = body.platformConfig

  if (Object.keys(input).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 })
  }

  try {
    const row = await updateHzCubexVvipProfile(id, input)
    if (!row) {
      return NextResponse.json({ error: "VVIP profile not found or removed" }, { status: 404 })
    }
    const profile = mapVvipRowToUi(row)
    return NextResponse.json({ profile })
  } catch (err) {
    console.error("[cubex/vvip-profiles] PATCH error:", err)
    return NextResponse.json(
      { error: "Failed to update VVIP profile" },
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
    const deleted = await deleteHzCubexVvipProfile(id)
    if (!deleted) {
      return NextResponse.json({ error: "VVIP profile not found" }, { status: 404 })
    }
    return NextResponse.json({ deleted: true })
  } catch (err) {
    console.error("[cubex/vvip-profiles] DELETE error:", err)
    return NextResponse.json(
      { error: "Failed to delete VVIP profile" },
      { status: 500 }
    )
  }
}
