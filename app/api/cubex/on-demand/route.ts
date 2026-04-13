/**
 * GET /api/cubex/on-demand – list on-demand analysis requests.
 * POST /api/cubex/on-demand – create a request.
 * Only reads/writes hz_cubex_on_demand_requests. No other tables or code touched.
 */

export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { getAuthTokenFromRequest, isAuthenticated } from "@/lib/auth-utils"
import {
  listHzCubexOnDemandRequests,
  createHzCubexOnDemandRequest,
  rowToUi,
} from "@/lib/db/queries/hz-cubex-on-demand"
import { normalizeOrgId, resolveCubexAccessScope } from "@/lib/cubex-access-scope"
import { API_CONFIG } from "@/lib/api-config"
import { safeFetch } from "@/lib/api-utils"

function uiTypeToDb(v: string): string {
  const u = (v || "").toUpperCase()
  if (["EMAIL", "FILE", "URL", "IMAGE", "CUSTOM"].includes(u)) return u
  return "CUSTOM"
}

function uiPriorityToDb(v: string): string {
  const u = (v || "").toUpperCase()
  if (["LOW", "MEDIUM", "HIGH"].includes(u)) return u
  return "MEDIUM"
}

export async function GET(request: NextRequest) {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const searchParams = request.nextUrl.searchParams
  const organizationId = searchParams.get("organizationId")?.trim() || undefined

  try {
    const scope = await resolveCubexAccessScope(request)
    const normalizedRequestedOrgId = organizationId ? normalizeOrgId(organizationId) : ""
    if (!scope.isInternalOrSystem) {
      if (organizationId && !scope.allowedOrgIds.includes(normalizedRequestedOrgId)) {
        return NextResponse.json({ error: "Forbidden organization scope" }, { status: 403 })
      }
      if (!organizationId && scope.allowedOrgIds.length === 0) {
        return NextResponse.json({ requests: [] })
      }
    }

    const filters = {
      organizationId: scope.isInternalOrSystem ? organizationId : undefined,
      organizationIds: scope.isInternalOrSystem
        ? undefined
        : organizationId
          ? [normalizedRequestedOrgId]
          : scope.allowedOrgIds,
      status: searchParams.get("status") || undefined,
      type: searchParams.get("type") || undefined,
      priority: searchParams.get("priority") || undefined,
      search: searchParams.get("search") || undefined,
    }
    const rows = await listHzCubexOnDemandRequests(filters)
    const requests = rows.map((r) => rowToUi(r))
    return NextResponse.json({ requests })
  } catch (err) {
    console.error("[cubex/on-demand] GET error:", err)
    return NextResponse.json(
      { error: "Failed to list requests" },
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

  const rawOrg = body.organizationId
  const organizationId =
    typeof rawOrg === "string"
      ? rawOrg.trim()
      : rawOrg != null && (typeof rawOrg === "number" || typeof rawOrg === "bigint")
        ? String(rawOrg)
        : null
  if (!organizationId) {
    return NextResponse.json(
      { error: "organizationId is required" },
      { status: 400 }
    )
  }

  const orgNumericId =
    typeof rawOrg === "number" && Number.isInteger(rawOrg) && rawOrg > 0
      ? rawOrg
      : typeof rawOrg === "string" && /^\d+$/.test(rawOrg.trim())
        ? parseInt(rawOrg.trim(), 10)
        : null

  try {
    const scope = await resolveCubexAccessScope(request)
    if (!scope.isInternalOrSystem && !scope.allowedOrgIds.includes(normalizeOrgId(organizationId))) {
      return NextResponse.json({ error: "Forbidden organization scope" }, { status: 403 })
    }
  } catch (scopeErr) {
    console.error("[cubex/on-demand] scope resolution error:", scopeErr)
    return NextResponse.json({ error: "Failed to verify organization scope" }, { status: 500 })
  }

  const type = typeof body.type === "string" ? body.type.trim() : "Custom"
  if (type === "File" || type === "Image") {
    const content = (body.content ?? {}) as Record<string, unknown>
    const attachments = Array.isArray(content.attachments) ? content.attachments : []
    if (attachments.length === 0) {
      return NextResponse.json(
        { error: "At least one attachment is required for File or Image requests" },
        { status: 400 }
      )
    }
  }
  if (type === "Custom") {
    const content = (body.content ?? {}) as Record<string, unknown>
    const desc = content.description ?? body.description
    if (!desc || typeof desc !== "string" || !String(desc).trim()) {
      return NextResponse.json(
        { error: "Description is required for Custom requests" },
        { status: 400 }
      )
    }
  }

  const content = (body.content ?? {}) as Record<string, unknown>
  const requestedBy = typeof body.requestedBy === "string" ? body.requestedBy.trim() : ""
  if (!requestedBy) {
    return NextResponse.json(
      { error: "requestedBy is required" },
      { status: 400 }
    )
  }

  const input = {
    organization_id: organizationId,
    type: uiTypeToDb(type),
    priority: uiPriorityToDb(String(body.priority ?? "Medium")),
    requested_by: requestedBy,
    requested_by_id: (body.requestedById as string) ?? null,
    notes: typeof body.notes === "string" ? body.notes.trim() || null : null,
    email_body: typeof content.email === "string" ? content.email.trim() || null : null,
    url: typeof content.url === "string" ? content.url.trim() || null : null,
    url_context: typeof content.context === "string" ? content.context.trim() || null : null,
    description: typeof content.description === "string" ? content.description.trim() || null : null,
    content_attachments: Array.isArray(content.attachments) ? content.attachments : [],
  }

  const authHeader = request.headers.get("authorization")
  if (!authHeader || !getAuthTokenFromRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (orgNumericId == null) {
    return NextResponse.json(
      {
        error:
          "A numeric DRP organization id is required to bill on-demand analysis credits for the selected organization.",
      },
      { status: 400 }
    )
  }

  const { data: consumeData, status: consumeStatus } = await safeFetch(
    `${API_CONFIG.baseURL}/subscriptions/organizations/${orgNumericId}/credits/consume?platform=DRP`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: authHeader,
      },
      body: JSON.stringify({ creditType: "custom_analysis", amount: 1 }),
    }
  )
  if (consumeStatus >= 400) {
    return NextResponse.json(
      consumeData ?? {
        error: "Insufficient on-demand analysis credits or no active DRP subscription for this organization.",
      },
      { status: consumeStatus }
    )
  }

  try {
    const row = await createHzCubexOnDemandRequest(input)
    return NextResponse.json({ request: rowToUi(row) })
  } catch (err) {
    console.error("[cubex/on-demand] POST error:", err)
    const { status: relStatus } = await safeFetch(
      `${API_CONFIG.baseURL}/subscriptions/organizations/${orgNumericId}/credits/release?platform=DRP`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: authHeader,
        },
        body: JSON.stringify({ creditType: "custom_analysis", amount: 1 }),
      }
    )
    if (relStatus >= 400) {
      console.error("[cubex/on-demand] POST release custom_analysis failed:", relStatus)
    }
    return NextResponse.json(
      { error: "Failed to create request" },
      { status: 500 }
    )
  }
}
