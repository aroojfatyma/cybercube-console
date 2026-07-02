export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { requireInternalPermission } from "@/lib/server/internal-rbac-check"
import { listTaxiiEnabledSubscriptions } from "@/lib/cubeintel/taxii-key-management"

export async function GET(request: NextRequest) {
  const authResponse = await requireInternalPermission(request, ["configure_integrations"])
  if (authResponse) return authResponse

  try {
    const subscriptions = await listTaxiiEnabledSubscriptions()
    return NextResponse.json({ subscriptions })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error("[taxii-enabled-subscriptions]", message)
    return NextResponse.json({ error: "Failed to list TAXII-enabled subscriptions." }, { status: 500 })
  }
}
