import { NextRequest, NextResponse } from "next/server"
import { API_CONFIG } from "@/lib/api-config"
import { getAuthTokenFromRequest } from "@/lib/auth-utils"
import { safeFetch } from "@/lib/api-utils"
import {
  requireInitialScanRoutePermission,
  requireScanRoutePermission,
} from "@/lib/server/scans-route-rbac"

/**
 * Proxy POST /api/scans/run-by-targets to the external scans API.
 * Request body: { targets: string[], asset_input: string, org_id: number, templates?: string[], debit_rescan_credit?: boolean, initial_scan?: boolean }
 * Returns jobId; client can poll GET /scans/jobs/:jobId for progress.
 * When debit_rescan_credit is true (CubeSight finding rescan only), consumes one issues_rescan credit (drp-be).
 * Initial scans from Global Settings set initial_scan (or omit debit_rescan_credit) and skip subscription billing.
 */
export async function POST(request: NextRequest) {
  const base = (API_CONFIG as { scansApiBaseURL?: string }).scansApiBaseURL
  const url = `${base?.replace(/\/$/, "")}/scans/run-by-targets`
  if (!url) {
    return NextResponse.json({ error: "Scans API base URL not configured" }, { status: 500 })
  }
  try {
    const body = await request.json()
    const debitRescanCredit = body?.debit_rescan_credit === true
    const denied = debitRescanCredit
      ? await requireScanRoutePermission(request, "CubeSight", "Issues", "Re-scan issues")
      : await requireInitialScanRoutePermission(request)
    if (denied) return denied

    const scanBody = { ...(body ?? {}) }
    delete (scanBody as { debit_rescan_credit?: boolean }).debit_rescan_credit
    delete (scanBody as { initial_scan?: boolean }).initial_scan
    const authHeader = request.headers.get("Authorization")
    const token = getAuthTokenFromRequest(request)
    const rawOrg = scanBody?.org_id ?? scanBody?.organizationId
    const orgNum =
      typeof rawOrg === "number" && Number.isInteger(rawOrg) && rawOrg > 0
        ? rawOrg
        : typeof rawOrg === "string" && /^\d+$/.test(rawOrg.trim())
          ? parseInt(rawOrg.trim(), 10)
          : null

    let consumedRescan = false
    if (debitRescanCredit && token && orgNum != null && authHeader) {
      const activeFromHeader =
        request.headers.get("x-active-subscription-id") ||
        request.headers.get("X-Active-Subscription-Id")
      const activeFromCookie = request.cookies.get("cybercube_active_subscription_id")?.value
      const billingFromHeader =
        request.headers.get("x-billing-subscription-id") ||
        request.headers.get("X-Billing-Subscription-Id")
      const activeSub = (billingFromHeader || activeFromHeader || activeFromCookie || "").trim()
      const creditHeaders: Record<string, string> = {
        "Content-Type": "application/json",
        Authorization: authHeader,
      }
      if (activeSub && /^\d+$/.test(activeSub)) {
        creditHeaders["X-Active-Subscription-Id"] = activeSub
        creditHeaders["X-Billing-Subscription-Id"] = activeSub
      }
      const { data: consumeData, status: consumeStatus } = await safeFetch(
        `${API_CONFIG.baseURL}/subscriptions/organizations/${orgNum}/credits/consume?platform=EASM`,
        {
          method: "POST",
          headers: creditHeaders,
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
      body: JSON.stringify(scanBody),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      if (consumedRescan && orgNum != null && authHeader) {
        const activeFromHeader =
          request.headers.get("x-active-subscription-id") ||
          request.headers.get("X-Active-Subscription-Id")
        const activeFromCookie = request.cookies.get("cybercube_active_subscription_id")?.value
        const billingFromHeader =
          request.headers.get("x-billing-subscription-id") ||
          request.headers.get("X-Billing-Subscription-Id")
        const activeSub = (billingFromHeader || activeFromHeader || activeFromCookie || "").trim()
        const releaseHeaders: Record<string, string> = {
          "Content-Type": "application/json",
          Authorization: authHeader,
        }
        if (activeSub && /^\d+$/.test(activeSub)) {
          releaseHeaders["X-Active-Subscription-Id"] = activeSub
          releaseHeaders["X-Billing-Subscription-Id"] = activeSub
        }
        await safeFetch(
          `${API_CONFIG.baseURL}/subscriptions/organizations/${orgNum}/credits/release?platform=EASM`,
          {
            method: "POST",
            headers: releaseHeaders,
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
