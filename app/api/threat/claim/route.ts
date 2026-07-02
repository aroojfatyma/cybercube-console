export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { randomUUID } from "crypto"
import pool from "@/lib/db/connection"
import { requireInternalPermission } from "@/lib/server/internal-rbac-check"

/**
 * Extract base64 data from data URI
 */
function extractBase64FromDataURI(dataURI: string): string {
  // If it's already just base64, return as is
  if (!dataURI.includes(",")) {
    return dataURI
  }
  // Extract base64 part after comma
  const base64Index = dataURI.indexOf(",")
  return dataURI.substring(base64Index + 1)
}

/**
 * Convert string to TEXT[] array (split by comma, trim, filter empty)
 * Handles null, undefined, empty strings, and arrays
 */
function stringToArray(value: string | string[] | null | undefined): string[] | null {
  if (!value) return null
  if (Array.isArray(value)) {
    // Already an array, just trim and filter
    const cleaned = value.map((v) => String(v).trim()).filter((v) => v !== "")
    return cleaned.length > 0 ? cleaned : null
  }
  const str = String(value).trim()
  if (str === "") return null
  // Split by comma and clean
  const cleaned = str.split(",").map((v) => v.trim()).filter((v) => v !== "")
  return cleaned.length > 0 ? cleaned : null
}

/**
 * Create a manual or API claim
 */
export async function POST(request: NextRequest) {
  const internalAuthResponse = await requireInternalPermission(request, ["create_edit_incidents"])
  if (internalAuthResponse) {
    return internalAuthResponse
  }

  try {
    const body = await request.json()
    const {
      claimType,
      id,
      source,
      title,
      category,
      threatActor,
      content,
      publishedDate,
      victimRegion,
      victimIndustry,
      victimName,
      victimDomain,
      country,
      subregion,
      claimUrl,
      image, // base64 data URI, base64 string, or array of images
    } = body

    // Validate required fields
    if (!title || !category || !threatActor || !content) {
      return NextResponse.json(
        { error: "Missing required fields: title, category, threatActor, content" },
        { status: 400 }
      )
    }

    const normalizedClaimType = claimType === "api" ? "api" : "manual"
    const isManualClaim = normalizedClaimType === "manual"
    const normalizedSource = typeof source === "string" ? source.trim().toLowerCase() : ""
    const normalizedId = typeof id === "string" ? id.trim().toUpperCase() : ""

    if (!isManualClaim) {
      if (!normalizedId) {
        return NextResponse.json(
          { error: "Claim ID is required for API claims" },
          { status: 400 }
        )
      }

      if (!["openweb", "tor", "telegram"].includes(normalizedSource)) {
        return NextResponse.json(
          { error: "Source must be one of: Openweb, Tor, Telegram" },
          { status: 400 }
        )
      }

      const existingClaim = await pool.query(
        `SELECT id FROM tip_claims WHERE id = $1 LIMIT 1`,
        [normalizedId]
      )

      if (existingClaim.rows.length > 0) {
        return NextResponse.json(
          { error: `A claim with ID ${normalizedId} already exists` },
          { status: 409 }
        )
      }
    }

    // Generate manual claim IDs, otherwise preserve the operator-provided Falcon ID.
    const claimId = isManualClaim
      ? `CL-MANUAL-${Date.now()}-${randomUUID().substring(0, 8)}`
      : normalizedId

    // Parse published date
    let publishedDateValue: Date | null = null
    if (publishedDate) {
      try {
        publishedDateValue = new Date(publishedDate)
        if (isNaN(publishedDateValue.getTime())) {
          publishedDateValue = new Date() // Fallback to now
        }
      } catch {
        publishedDateValue = new Date()
      }
    } else {
      publishedDateValue = new Date()
    }

    // Prepare image UUIDs array (will be populated after claim creation)
    let imageUuids: string[] = []
    const imagesToProcess = Array.isArray(image) ? image : (image ? [image] : [])

    // Convert string fields to arrays for country, victim_region, subregion
    const countryArray = stringToArray(country)
    const victimRegionArray = stringToArray(victimRegion)
    const subregionArray = stringToArray(subregion)

    // IMPORTANT: Create claim FIRST, then store images (foreign key constraint requires claim to exist)
    await pool.query(
      `INSERT INTO tip_claims (
        id, title, category, content, published_date, threat_actor,
        victim_region, victim_industry, victim_name, victim_domain,
        country, subregion, claim_url, image_uuids, tags,
        source, is_manual, ingested_at, updated_at, is_active
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10,
        $11, $12, $13, $14, $15,
        $16, $17, NOW(), NOW(), TRUE
      )`,
      [
        claimId,
        title,
        category,
        content,
        publishedDateValue,
        threatActor, // Store threat actor name
        victimRegionArray,
        victimIndustry || null,
        victimName || null,
        victimDomain || null,
        countryArray,
        subregionArray,
        claimUrl || null,
        JSON.stringify([]), // image_uuids - will be updated after images are stored
        JSON.stringify([]), // tags
        isManualClaim ? "Manual" : normalizedSource,
        isManualClaim, // is_manual
      ]
    )

    // Now that claim exists, store images (foreign key constraint satisfied)
    const imageErrors: string[] = []
    for (const img of imagesToProcess) {
      try {
        // Extract base64 from data URI if needed
        const base64Data = extractBase64FromDataURI(img)

        // Generate prefixed UUID for manual images (distinguishable from API UUIDs)
        const imageUuid = `MANUAL-IMG-${randomUUID()}`

        // Store image in tip_claim_images table (claim_id now exists)
        await pool.query(
          `INSERT INTO tip_claim_images (uuid, claim_id, image_data, fetched_at, updated_at)
           VALUES ($1, $2, $3, NOW(), NOW())
           ON CONFLICT (uuid)
           DO UPDATE SET image_data = EXCLUDED.image_data, updated_at = NOW()`,
          [imageUuid, claimId, base64Data]
        )

        imageUuids.push(imageUuid)
      } catch (imageError: any) {
        const errorMsg = `Failed to store image: ${imageError.message}`
        console.error("[Threat Claim] Error storing image:", errorMsg)
        imageErrors.push(errorMsg)
        // Continue processing other images
      }
    }

    // Update claim with image UUIDs if any were successfully stored
    if (imageUuids.length > 0) {
      await pool.query(
        `UPDATE tip_claims SET image_uuids = $1, updated_at = NOW() WHERE id = $2`,
        [JSON.stringify(imageUuids), claimId]
      )
    }

    // If we had images to process but all failed, log warning but don't fail the claim creation
    if (imagesToProcess.length > 0 && imageUuids.length === 0) {
      console.warn("[Threat Claim] Claim created but all images failed to store:", imageErrors.join("; "))
    }

    // Link threat actor if it exists in database
    try {
      const threatActorResult = await pool.query(
        `SELECT id FROM tip_threat_actors WHERE name = $1 AND is_active = TRUE LIMIT 1`,
        [threatActor]
      )

      if (threatActorResult.rows.length > 0) {
        const threatActorId = threatActorResult.rows[0].id
        await pool.query(
          `INSERT INTO tip_claim_threat_actors (claim_id, threat_actor_id, created_at)
           VALUES ($1, $2, NOW())
           ON CONFLICT (claim_id, threat_actor_id) DO NOTHING`,
          [claimId, threatActorId]
        )
      }
    } catch (linkError: any) {
      console.error("[Threat Claim] Error linking threat actor:", linkError.message)
      // Continue even if linking fails
    }

    return NextResponse.json({
      success: true,
      id: claimId,
      message: "Claim created successfully",
    })
  } catch (error: any) {
    console.error("[Threat Claim] Error:", error)
    return NextResponse.json(
      {
        error: error.message || "Failed to create claim",
      },
      { status: 500 }
    )
  }
}
