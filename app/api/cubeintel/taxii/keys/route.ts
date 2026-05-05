export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { getCurrentUserProfile } from "@/lib/auth-utils"
import {
  createTaxiiKey,
  listTaxiiKeysForSubscription,
  parseSubscriptionId,
  requireTaxiiKeyManager,
} from "@/lib/cubeintel/taxii-key-management"

type CreateKeyBody = {
  subscriptionId?: number | string
  clientName?: string
  rateLimit?: number | null
  collectionIds?: string[]
}

function normalizeRateLimit(value: unknown): number | null {
  if (value == null || value === "") return null
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) return null
  return parsed
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const subscriptionId = parseSubscriptionId(searchParams.get("subscriptionId"))
  if (!subscriptionId) {
    return NextResponse.json({ error: "Valid subscriptionId is required." }, { status: 400 })
  }

  const authResponse = await requireTaxiiKeyManager(request, subscriptionId)
  if (authResponse) return authResponse

  try {
    const result = await listTaxiiKeysForSubscription(subscriptionId)
    return NextResponse.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error("[taxii-keys-list]", message)
    return NextResponse.json({ error: "Failed to list TAXII keys." }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  let body: CreateKeyBody
  try {
    body = (await request.json()) as CreateKeyBody
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const subscriptionId = parseSubscriptionId(body.subscriptionId)
  if (!subscriptionId) {
    return NextResponse.json({ error: "Valid subscriptionId is required." }, { status: 400 })
  }

  const clientName = body.clientName?.trim()
  if (!clientName) {
    return NextResponse.json({ error: "clientName is required." }, { status: 400 })
  }

  const authResponse = await requireTaxiiKeyManager(request, subscriptionId)
  if (authResponse) return authResponse

  const profile = await getCurrentUserProfile(request)
  const createdByUserId =
    profile?.id != null && Number.isInteger(Number(profile.id)) ? Number(profile.id) : null

  try {
    const result = await createTaxiiKey({
      subscriptionId,
      clientName,
      createdByUserId,
      rateLimit: normalizeRateLimit(body.rateLimit),
      collectionIds: body.collectionIds,
    })

    return NextResponse.json(result, { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (message.includes("Subscription does not have")) {
      return NextResponse.json({ error: message }, { status: 400 })
    }
    if (message.includes("Invalid or disabled TAXII collection IDs")) {
      return NextResponse.json({ error: message }, { status: 400 })
    }

    console.error("[taxii-key-create]", message)
    return NextResponse.json({ error: "Failed to create TAXII key." }, { status: 500 })
  }
}
