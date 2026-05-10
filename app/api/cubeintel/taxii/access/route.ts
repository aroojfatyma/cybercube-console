export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { getCurrentUserProfile, isAuthenticated, isInternalUserRequest } from "@/lib/auth-utils"
import pool from "@/lib/db/connection"
import {
  listEnabledTaxiiCollections,
  parseSubscriptionId,
  subscriptionHasTaxiiAccess,
} from "@/lib/cubeintel/taxii-key-management"

export async function GET(request: NextRequest) {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized. Please authenticate first." }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const profile = await getCurrentUserProfile(request)
  const isInternal = await isInternalUserRequest(request)
  const requestedSubscriptionId = parseSubscriptionId(searchParams.get("subscriptionId"))
  const profileSubscriptionId = parseSubscriptionId(profile?.subscriptionId)
  const subscriptionId = requestedSubscriptionId ?? profileSubscriptionId

  if (!subscriptionId) {
    return NextResponse.json({ error: "Valid subscriptionId is required." }, { status: 400 })
  }

  if (!isInternal && profileSubscriptionId !== subscriptionId) {
    return NextResponse.json({ error: "Forbidden. You can only view your own subscription access." }, { status: 403 })
  }

  try {
    const subscriptionResult = await pool.query<{
      subscriptionName: string
      public_id: string | null
    }>(
      `
        SELECT "subscriptionName", public_id
        FROM subscriptions
        WHERE id = $1
        LIMIT 1
      `,
      [subscriptionId],
    )
    const subscriptionHasAccess = await subscriptionHasTaxiiAccess(subscriptionId)
    const availableCollections = subscriptionHasAccess ? await listEnabledTaxiiCollections() : []
    const subscription = subscriptionResult.rows[0]

    return NextResponse.json({
      subscriptionId,
      subscriptionName: subscription?.subscriptionName ?? null,
      publicId: subscription?.public_id ?? null,
      subscriptionHasAccess,
      availableCollections,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error("[taxii-access]", message)
    return NextResponse.json({ error: "Failed to resolve TAXII access." }, { status: 500 })
  }
}
