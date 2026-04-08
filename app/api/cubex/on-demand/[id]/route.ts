/**
 * GET /api/cubex/on-demand/[id] – get one request.
 * PATCH /api/cubex/on-demand/[id] – update request (status, findings).
 * DELETE /api/cubex/on-demand/[id] – hard delete request.
 * Only reads/writes hz_cubex_on_demand_requests. No other tables or code touched.
 */

export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { isAuthenticated } from "@/lib/auth-utils"
import {
  getHzCubexOnDemandRequestById,
  updateHzCubexOnDemandRequest,
  deleteHzCubexOnDemandRequest,
  rowToUi,
} from "@/lib/db/queries/hz-cubex-on-demand"
import { normalizeOrgId, resolveCubexAccessScope } from "@/lib/cubex-access-scope"
import { getAuthTokenFromRequest } from "@/lib/auth-utils"
import { API_CONFIG } from "@/lib/api-config"
import { safeFetch } from "@/lib/api-utils"

function uiStatusToDb(v: string): string {
  const u = String(v || "").toLowerCase().replace(/\s+/g, "_")
  if (u === "requested") return "REQUESTED"
  if (u === "in_process" || u === "in process") return "IN_PROCESS"
  if (u === "completed") return "COMPLETED"
  return "REQUESTED"
}

async function ensureRequestInScope(
  request: NextRequest,
  organizationId: string
): Promise<{ allowed: boolean }> {
  const scope = await resolveCubexAccessScope(request)
  if (scope.isInternalOrSystem) return { allowed: true }
  const norm = normalizeOrgId(organizationId)
  return { allowed: scope.allowedOrgIds.includes(norm) }
}

export async function GET(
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

  try {
    const row = await getHzCubexOnDemandRequestById(id)
    if (!row) {
      return NextResponse.json({ error: "Request not found" }, { status: 404 })
    }
    const { allowed } = await ensureRequestInScope(request, row.organization_id)
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    return NextResponse.json({ request: rowToUi(row) })
  } catch (err) {
    console.error("[cubex/on-demand] GET [id] error:", err)
    return NextResponse.json(
      { error: "Failed to get request" },
      { status: 500 }
    )
  }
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

  try {
    const existing = await getHzCubexOnDemandRequestById(id)
    if (!existing) {
      return NextResponse.json({ error: "Request not found" }, { status: 404 })
    }
    const { allowed } = await ensureRequestInScope(request, existing.organization_id)
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const input: Parameters<typeof updateHzCubexOnDemandRequest>[1] = {}

    if (body.status !== undefined) {
      const newStatus = uiStatusToDb(body.status as string)
      input.status = newStatus
      if (newStatus === "IN_PROCESS" && !existing.in_process_at) {
        input.in_process_at = new Date().toISOString()
      }
      if (newStatus === "COMPLETED") {
        input.completed_at = new Date().toISOString()
        const findings = (body.findings ?? {}) as Record<string, unknown>
        const execSummary = body.executiveSummary ?? findings.executiveSummary ?? existing.executive_summary
        const verdict = body.verdict ?? findings.verdict ?? existing.verdict
        const severity = body.severity ?? findings.severity ?? existing.severity
        if (!String(execSummary ?? "").trim() || !String(verdict ?? "").trim() || !String(severity ?? "").trim()) {
          return NextResponse.json(
            { error: "Executive Summary, Verdict, and Severity are required before marking complete" },
            { status: 400 }
          )
        }
      }
    }

    if (body.executiveSummary !== undefined) input.executive_summary = (body.executiveSummary as string) || null
    if (body.technicalObservations !== undefined) input.technical_observations = (body.technicalObservations as string) || null
    if (body.verdict !== undefined) input.verdict = (body.verdict as string) || null
    if (body.severity !== undefined) input.severity = (body.severity as string) || null
    if (body.indicatorsStructured !== undefined) input.indicators = body.indicatorsStructured
    const findings = body.findings as Record<string, unknown> | undefined
    if (findings?.attachments !== undefined) input.findings_attachments = findings.attachments
    if (body.assigned_to_id !== undefined) input.assigned_to_id = (body.assigned_to_id as string) || null

    const row = await updateHzCubexOnDemandRequest(id, input)
    if (!row) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 })
    }
    return NextResponse.json({ request: rowToUi(row) })
  } catch (err) {
    console.error("[cubex/on-demand] PATCH error:", err)
    return NextResponse.json(
      { error: "Failed to update request" },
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
    const existing = await getHzCubexOnDemandRequestById(id)
    if (!existing) {
      return NextResponse.json({ error: "Request not found" }, { status: 404 })
    }
    const { allowed } = await ensureRequestInScope(_request, existing.organization_id)
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const authHeader = _request.headers.get("authorization")
    const token = getAuthTokenFromRequest(_request)
    const orgStr = String(existing.organization_id ?? "").trim()
    const orgNumeric = /^\d+$/.test(orgStr) ? parseInt(orgStr, 10) : null
    if (token && orgNumeric != null && authHeader) {
      await safeFetch(
        `${API_CONFIG.baseURL}/subscriptions/organizations/${orgNumeric}/credits/release?platform=DRP`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: authHeader,
          },
          body: JSON.stringify({ creditType: "custom_analysis", amount: 1 }),
        }
      )
    }

    const deleted = await deleteHzCubexOnDemandRequest(id)
    if (!deleted) {
      return NextResponse.json({ error: "Request not found" }, { status: 404 })
    }
    return NextResponse.json({ deleted: true })
  } catch (err) {
    console.error("[cubex/on-demand] DELETE error:", err)
    return NextResponse.json(
      { error: "Failed to delete request" },
      { status: 500 }
    )
  }
}
