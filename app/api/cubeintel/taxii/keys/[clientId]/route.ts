export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import {
  parseSubscriptionId,
  requireTaxiiKeyManager,
  updateTaxiiKey,
} from "@/lib/cubeintel/taxii-key-management"

type UpdateKeyBody = {
  subscriptionId?: number | string
  revoke?: boolean
  disabledReason?: string
  collectionIds?: string[]
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> },
) {
  const { clientId } = await params
  if (!clientId || !UUID_PATTERN.test(clientId)) {
    return NextResponse.json({ error: "Valid clientId is required." }, { status: 400 })
  }

  let body: UpdateKeyBody
  try {
    body = (await request.json()) as UpdateKeyBody
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const subscriptionId = parseSubscriptionId(body.subscriptionId)
  if (!subscriptionId) {
    return NextResponse.json({ error: "Valid subscriptionId is required." }, { status: 400 })
  }

  const authResponse = await requireTaxiiKeyManager(request, subscriptionId)
  if (authResponse) return authResponse

  try {
    const key = await updateTaxiiKey(clientId, subscriptionId, {
      revoke: body.revoke === true,
      disabledReason: body.disabledReason,
      collectionIds: body.collectionIds,
    })

    if (!key) {
      return NextResponse.json({ error: "TAXII key not found." }, { status: 404 })
    }

    return NextResponse.json({ key })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (message.includes("Invalid or disabled TAXII collection IDs")) {
      return NextResponse.json({ error: message }, { status: 400 })
    }

    console.error("[taxii-key-update]", message)
    return NextResponse.json({ error: "Failed to update TAXII key." }, { status: 500 })
  }
}
