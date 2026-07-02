import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"
import { requireInitialScanRoutePermission } from "@/lib/server/scans-route-rbac"

/**
 * Proxy POST /api/scans/port-issues-offline/by-organization → jobs-server
 * POST /scans/port-issues-offline/by-organization
 * Body: { organization_id: number }
 * Response: 202 { jobId } — poll GET /api/scans/jobs/:jobId
 */
export async function POST(request: NextRequest) {
  const denied = await requireInitialScanRoutePermission(request)
  if (denied) return denied

  const base = (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL
  if (!base) {
    return NextResponse.json({ error: "Scans API base URL not configured" }, { status: 500 })
  }
  const url = `${base.replace(/\/$/, "")}/scans/port-issues-offline/by-organization`
  try {
    const body = await request.json()
    const authHeader = request.headers.get("Authorization")
    const rawOrg = body?.organization_id ?? body?.organizationId ?? body?.org_id
    const orgNum =
      typeof rawOrg === "number" && Number.isInteger(rawOrg) && rawOrg > 0
        ? rawOrg
        : typeof rawOrg === "string" && /^\d+$/.test(String(rawOrg).trim())
          ? parseInt(String(rawOrg).trim(), 10)
          : null

    if (orgNum == null) {
      return NextResponse.json({ error: "organization_id is required and must be a positive integer" }, { status: 400 })
    }

    const payload = { organization_id: orgNum }

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authHeader ? { Authorization: authHeader } : {}),
      },
      body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.message ?? data?.error ?? `Scans API returned ${res.status}` },
        { status: res.status }
      )
    }
    return NextResponse.json(data, { status: res.status })
  } catch (err: unknown) {
    const e = err as Error
    console.error("[scans/port-issues-offline/by-organization] proxy error:", e)
    return NextResponse.json({ error: e?.message ?? "Failed to call scans API" }, { status: 500 })
  }
}
