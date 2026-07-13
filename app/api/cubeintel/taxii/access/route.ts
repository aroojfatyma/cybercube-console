export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { getCurrentUserProfile } from "@/lib/auth-utils"
import { requireCubeIntelAccess } from "@/lib/subscription-product-access"
import { fetchActorProfileFromRequest } from "@/lib/server/actor-profile"
import pool from "@/lib/db/connection"
import {
  listEnabledTaxiiCollections,
  parseSubscriptionId,
  subscriptionHasTaxiiAccess,
} from "@/lib/cubeintel/taxii-key-management"

export async function GET(request: NextRequest) {
  const denied = await requireCubeIntelAccess(request)
  if (denied) return denied

  const { searchParams } = new URL(request.url)
  const profile = await getCurrentUserProfile(request)
  const actorProfile = await fetchActorProfileFromRequest(request)
  const isInternal = actorProfile?.userType === "internal"
  const requestedSubscriptionId = parseSubscriptionId(searchParams.get("subscriptionId"))
  const profileSubscriptionId = parseSubscriptionId(profile?.subscriptionId)
  const boundSubscriptionIds = Array.isArray(actorProfile?.subscriptionIds)
    ? actorProfile.subscriptionIds
    : Array.isArray(profile?.subscriptionIds)
      ? profile.subscriptionIds
          .map((id: unknown) => parseSubscriptionId(id))
          .filter((id: number | null): id is number => id != null)
      : profileSubscriptionId != null
        ? [profileSubscriptionId]
        : []
  const subscriptionId =
    requestedSubscriptionId ?? profileSubscriptionId ?? boundSubscriptionIds[0] ?? null

  if (!subscriptionId) {
    return NextResponse.json({ error: "Valid subscriptionId is required." }, { status: 400 })
  }

  if (isInternal) {
    const granted = new Set(actorProfile?.internalPermissions ?? [])
    if (!granted.has("configure_integrations")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
  } else if (!boundSubscriptionIds.includes(subscriptionId)) {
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
