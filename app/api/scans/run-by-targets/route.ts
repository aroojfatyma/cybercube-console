import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"
import { getAuthTokenFromRequest } from "@/lib/auth-utils"
import { safeFetch } from "@/lib/api-utils"
import { requireScanRoutePermission } from "@/lib/server/scans-route-rbac"

/**
 * Proxy POST /api/scans/run-by-targets to the external scans API.
 * Request body: { targets: string[], asset_input: string, org_id: number, templates?: string[] }
 * Returns jobId; client can poll GET /scans/jobs/:jobId for progress.
 * With Bearer auth, consumes one issues_rescan credit for the organization’s EASM subscription (drp-be).
 */
export async function POST(request: NextRequest) {
  const denied = await requireScanRoutePermission(request, "CubeSight", "Issues", "Re-scan issues")
  if (denied) return denied

  const base = (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL
  const url = `${base?.replace(/\/$/, "")}/scans/run-by-targets`
  if (!url) {
    return NextResponse.json({ error: "Scans API base URL not configured" }, { status: 500 })
  }
  try {
    const body = await request.json()
    const authHeader = request.headers.get("Authorization")
    const token = getAuthTokenFromRequest(request)
    const rawOrg = body?.org_id ?? body?.organizationId
    const orgNum =
      typeof rawOrg === "number" && Number.isInteger(rawOrg) && rawOrg > 0
        ? rawOrg
        : typeof rawOrg === "string" && /^\d+$/.test(rawOrg.trim())
          ? parseInt(rawOrg.trim(), 10)
          : null

    let consumedRescan = false
    if (token && orgNum != null && authHeader) {
      const { data: consumeData, status: consumeStatus } = await safeFetch(
        `${API_CONFIG.baseURL}/subscriptions/organizations/${orgNum}/credits/consume?platform=EASM`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: authHeader,
          },
          body: JSON.stringify({ creditType: "issues_rescan", amount: 1 }),
        }
      )
      if (consumeStatus >= 400) {
        return NextResponse.json(
          consumeData ?? {
            error: "Insufficient rescan credits or subscription not found for this organization.",
          },
          { status: consumeStatus },
        )
      }
      consumedRescan = true
    }

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authHeader ? { Authorization: authHeader } : {}),
      },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      if (consumedRescan && orgNum != null && authHeader) {
        await safeFetch(
          `${API_CONFIG.baseURL}/subscriptions/organizations/${orgNum}/credits/release?platform=EASM`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: authHeader,
            },
            body: JSON.stringify({ creditType: "issues_rescan", amount: 1 }),
          }
        )
      }
      return NextResponse.json(
        { error: data?.message ?? data?.error ?? `Scans API returned ${res.status}` },
        { status: res.status }
      )
    }
    return NextResponse.json(data, { status: res.status })
  } catch (err: unknown) {
    const e = err as Error
    console.error("[scans/run-by-targets] proxy error:", e)
    return NextResponse.json({ error: e?.message ?? "Failed to call scans API" }, { status: 500 })
  }
}
