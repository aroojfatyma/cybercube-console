export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { randomUUID } from "crypto"
import pool from "@/lib/db/connection"
import { isAuthenticated } from "@/lib/auth-utils"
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
 * Transform database claim format to frontend format
 */
function transformDBToFrontend(dbClaim: any): any {
  // Parse JSONB fields
  let imageUuids: string[] = []
  if (dbClaim.image_uuids) {
    try {
      imageUuids = typeof dbClaim.image_uuids === "string" ? JSON.parse(dbClaim.image_uuids) : dbClaim.image_uuids
      if (!Array.isArray(imageUuids)) imageUuids = []
    } catch {
      imageUuids = []
    }
  }

  let tags: string[] = []
  if (dbClaim.tags) {
    try {
      tags = typeof dbClaim.tags === "string" ? JSON.parse(dbClaim.tags) : dbClaim.tags
      if (!Array.isArray(tags)) tags = []
    } catch {
      tags = []
    }
  }

  // Convert published_date TIMESTAMP to ISO string
  let publishedDate = new Date().toISOString()
  if (dbClaim.published_date) {
    try {
      publishedDate = new Date(dbClaim.published_date).toISOString()
    } catch {
      publishedDate = new Date().toISOString()
    }
  }

  // Get threat actor name from junction table
  const threatActor = dbClaim.threat_actor_name || "Unknown"

  // Convert array columns to comma-separated strings for frontend display
  const country = dbClaim.country
    ? (Array.isArray(dbClaim.country) ? dbClaim.country.join(", ") : dbClaim.country)
    : undefined
  const victimRegion = dbClaim.victim_region
    ? (Array.isArray(dbClaim.victim_region) ? dbClaim.victim_region.join(", ") : dbClaim.victim_region)
    : undefined
  const subregion = dbClaim.subregion
    ? (Array.isArray(dbClaim.subregion) ? dbClaim.subregion.join(", ") : dbClaim.subregion)
    : undefined

  return {
    id: dbClaim.id || "",
    title: dbClaim.title || "",
    category: dbClaim.category || "",
    threatActor: threatActor,
    content: dbClaim.content || "",
    publishedDate: publishedDate,
    victimRegion: victimRegion,
    victimIndustry: dbClaim.victim_industry || undefined,
    victimName: dbClaim.victim_name || undefined,
    victimDomain: dbClaim.victim_domain || undefined,
    country: country,
    subregion: subregion,
    imageUuids: imageUuids,
    tags: tags,
    source: dbClaim.source || "unknown",
    claimUrl: dbClaim.claim_url || undefined,
    isManual: dbClaim.is_manual || false,
  }
}

/**
 * GET /api/threat/claim/[id] - Get a single claim by ID
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Check authentication
  if (!isAuthenticated(request)) {
    return NextResponse.json(
      { error: "Unauthorized. Please authenticate first." },
      { status: 401 }
    )
  }

  const { id: claimId } = await params

  try {
    // Query claim with threat actor name from junction table
    const claimsResult = await pool.query(
      `SELECT
        c.*,
        COALESCE(
          c.threat_actor,
          (SELECT ta.name
           FROM tip_claim_threat_actors cta
           JOIN tip_threat_actors ta ON cta.threat_actor_id = ta.id
           WHERE cta.claim_id = c.id
           LIMIT 1)
        ) as threat_actor_name
       FROM tip_claims c
       WHERE c.id = $1 AND c.is_active = TRUE`,
      [claimId]
    )

    if (claimsResult.rows.length === 0) {
      return NextResponse.json(
        { error: "Claim not found" },
        { status: 404 }
      )
    }

    // Transform database format to frontend format
    const claim = transformDBToFrontend(claimsResult.rows[0])

    return NextResponse.json({ claim, data: claim })
  } catch (error: any) {
    console.error("[Threat Claim] Error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch claim" },
      { status: 500 }
    )
  }
}

/**
 * DELETE /api/threat/claim/[id] - Delete a claim by ID (soft delete)
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const internalAuthResponse = await requireInternalPermission(request, ["create_edit_incidents"])
  if (internalAuthResponse) {
    return internalAuthResponse
  }

  const { id: claimId } = await params

  try {
    // First, verify the claim exists and is manual (only manual claims can be deleted)
    const claimsResult = await pool.query(
      `SELECT id, is_manual FROM tip_claims WHERE id = $1 AND is_active = TRUE`,
      [claimId]
    )

    if (claimsResult.rows.length === 0) {
      return NextResponse.json(
        { error: "Claim not found" },
        { status: 404 }
      )
    }

    const claim = claimsResult.rows[0]
    if (!claim.is_manual) {
      return NextResponse.json(
        { error: "Only manual claims can be deleted" },
        { status: 403 }
      )
    }

    // Soft delete: set is_active = FALSE
    await pool.query(
      `UPDATE tip_claims SET is_active = FALSE, updated_at = NOW() WHERE id = $1`,
      [claimId]
    )

    return NextResponse.json({
      success: true,
      message: "Claim deleted successfully",
    })
  } catch (error: any) {
    console.error("[Threat Claim] Error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to delete claim" },
      { status: 500 }
    )
  }
}

/**
 * PUT /api/threat/claim/[id] - Update a claim by ID
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const internalAuthResponse = await requireInternalPermission(request, ["create_edit_incidents"])
  if (internalAuthResponse) {
    return internalAuthResponse
  }

  const { id: claimId } = await params

  // Get a client from the pool for transaction support
  const client = await pool.connect()

  try {
    await client.query("BEGIN")

    // First, verify the claim exists and is manual (only manual claims can be edited)
    const claimsResult = await client.query(
      `SELECT id, is_manual, image_uuids FROM tip_claims WHERE id = $1 AND is_active = TRUE FOR UPDATE`,
      [claimId]
    )

    if (claimsResult.rows.length === 0) {
      await client.query("ROLLBACK")
      return NextResponse.json(
        { error: "Claim not found" },
        { status: 404 }
      )
    }

    const claim = claimsResult.rows[0]
    if (!claim.is_manual) {
      await client.query("ROLLBACK")
      return NextResponse.json(
        { error: "Only manual claims can be edited" },
        { status: 403 }
      )
    }

    const body = await request.json()
    const {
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
      removeImageUuids, // array of UUIDs to remove
    } = body

    // Validate required fields
    if (!title || !category || !threatActor || !content) {
      await client.query("ROLLBACK")
      return NextResponse.json(
        { error: "Missing required fields: title, category, threatActor, content" },
        { status: 400 }
      )
    }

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

    // Get current image UUIDs from the locked row (within transaction)
    let currentImageUuids: string[] = []
    if (claim.image_uuids) {
      try {
        currentImageUuids = typeof claim.image_uuids === "string"
          ? JSON.parse(claim.image_uuids)
          : claim.image_uuids
        if (!Array.isArray(currentImageUuids)) currentImageUuids = []
      } catch {
        currentImageUuids = []
      }
    }

    // Convert string fields to arrays for country, victim_region, subregion FIRST
    // Do this before any other operations to catch type errors early
    const countryArray = stringToArray(country)
    const victimRegionArray = stringToArray(victimRegion)
    const subregionArray = stringToArray(subregion)

    // Validate and remove images if requested (before UPDATE)
    if (removeImageUuids && Array.isArray(removeImageUuids) && removeImageUuids.length > 0) {
      // Validate that all UUIDs to remove actually belong to this claim
      const invalidUuids = removeImageUuids.filter((uuid) => !currentImageUuids.includes(uuid))
      if (invalidUuids.length > 0) {
        await client.query("ROLLBACK")
        return NextResponse.json(
          { error: `Cannot remove images that don't belong to this claim: ${invalidUuids.join(", ")}` },
          { status: 400 }
        )
      }

      // Remove from database (with claim_id check for extra security)
      for (const uuid of removeImageUuids) {
        try {
          const deleteResult = await client.query(
            `DELETE FROM tip_claim_images WHERE uuid = $1 AND claim_id = $2`,
            [uuid, claimId]
          )
          // If no rows were deleted, the UUID didn't belong to this claim (shouldn't happen after validation)
          if (deleteResult.rowCount === 0) {
            console.warn(`[Threat Claim] Attempted to delete image ${uuid} that doesn't belong to claim ${claimId}`)
          }
        } catch (removeError: any) {
          await client.query("ROLLBACK")
          throw new Error(`Failed to remove image ${uuid}: ${removeError.message}`)
        }
      }
      // Update currentImageUuids array
      currentImageUuids = currentImageUuids.filter((uuid) => !removeImageUuids.includes(uuid))
    }

    // Update claim FIRST (before processing new images)
    // This ensures the claim exists and transaction is in good state before image inserts
    try {
      await client.query(
        `UPDATE tip_claims SET
          title = $1,
          category = $2,
          content = $3,
          published_date = $4,
          threat_actor = $5,
          victim_region = $6,
          victim_industry = $7,
          victim_name = $8,
          victim_domain = $9,
          country = $10,
          subregion = $11,
          claim_url = $12,
          image_uuids = $13,
          updated_at = NOW()
        WHERE id = $14`,
        [
          title,
          category,
          content,
          publishedDateValue,
          threatActor,
          victimRegionArray,
          victimIndustry || null,
          victimName || null,
          victimDomain || null,
          countryArray,
          subregionArray,
          claimUrl || null,
          JSON.stringify(currentImageUuids), // Use current UUIDs (new ones added later)
          claimId,
        ]
      )
    } catch (updateError: any) {
      console.error("[Threat Claim] Error updating claim:", updateError.message)
      console.error("[Threat Claim] Update error details:", {
        code: updateError.code,
        detail: updateError.detail,
        hint: updateError.hint,
        countryArray,
        victimRegionArray,
        subregionArray,
      })
      throw updateError
    }

    // NOW process new images (AFTER successful UPDATE)
    // This ensures the claim update succeeded and transaction is in good state
    let newImageUuids: string[] = []
    const imagesToProcess = Array.isArray(image) ? image : (image ? [image] : [])

    if (imagesToProcess.length > 0) {
      const imageErrors: string[] = []
      for (let i = 0; i < imagesToProcess.length; i++) {
        const img = imagesToProcess[i]
        const savepointName = `image_savepoint_${i}`

        try {
          // Create savepoint for this image operation
          await client.query(`SAVEPOINT ${savepointName}`)

          // Validate that img is a string
          if (typeof img !== "string" || img.trim().length === 0) {
            await client.query(`ROLLBACK TO SAVEPOINT ${savepointName}`)
            imageErrors.push("Invalid image data: must be a non-empty string")
            continue
          }

          // Extract base64 from data URI if needed
          const base64Data = extractBase64FromDataURI(img)

          // Basic validation: base64 should not be empty
          if (!base64Data || base64Data.trim().length === 0) {
            await client.query(`ROLLBACK TO SAVEPOINT ${savepointName}`)
            imageErrors.push("Invalid image data: base64 string is empty")
            continue
          }

          // Generate prefixed UUID for manual images
          const imageUuid = `MANUAL-IMG-${randomUUID()}`

          // Store image in tip_claim_images table
          await client.query(
            `INSERT INTO tip_claim_images (uuid, claim_id, image_data, fetched_at, updated_at)
             VALUES ($1, $2, $3, NOW(), NOW())
             ON CONFLICT (uuid)
             DO UPDATE SET image_data = EXCLUDED.image_data, updated_at = NOW()`,
            [imageUuid, claimId, base64Data]
          )

          // Release savepoint on success
          await client.query(`RELEASE SAVEPOINT ${savepointName}`)

          newImageUuids.push(imageUuid)
        } catch (imageError: any) {
          // Rollback to savepoint to recover from error
          try {
            await client.query(`ROLLBACK TO SAVEPOINT ${savepointName}`)
          } catch (rollbackError: any) {
            // If savepoint doesn't exist, the transaction might be in a bad state
            console.error("[Threat Claim] Failed to rollback to savepoint:", rollbackError.message)
          }

          const errorMsg = `Failed to store image: ${imageError.message}`
          console.error("[Threat Claim] Error storing image:", errorMsg)
          imageErrors.push(errorMsg)
          // Continue processing other images
        }
      }

      // If we had images to process but some succeeded, update the claim with new image UUIDs
      if (newImageUuids.length > 0) {
        const finalImageUuids = [...currentImageUuids, ...newImageUuids]
        try {
          await client.query(
            `UPDATE tip_claims SET image_uuids = $1, updated_at = NOW() WHERE id = $2`,
            [JSON.stringify(finalImageUuids), claimId]
          )
        } catch (updateImageUuidsError: any) {
          console.error("[Threat Claim] Error updating image UUIDs:", updateImageUuidsError.message)
          // Don't fail the whole operation if image UUIDs update fails
        }
      }

      // If we had images to process but all failed, log warning but don't fail the update
      if (imagesToProcess.length > 0 && newImageUuids.length === 0) {
        console.warn("[Threat Claim] Claim updated but all new images failed to store:", imageErrors.join("; "))
      }
    }

    // Link threat actor if it exists in database (non-critical, so don't fail on error)
    try {
      const threatActorResult = await client.query(
        `SELECT id FROM tip_threat_actors WHERE name = $1 AND is_active = TRUE LIMIT 1`,
        [threatActor]
      )

      if (threatActorResult.rows.length > 0) {
        const threatActorId = threatActorResult.rows[0].id
        await client.query(
          `INSERT INTO tip_claim_threat_actors (claim_id, threat_actor_id, created_at)
           VALUES ($1, $2, NOW())
           ON CONFLICT (claim_id, threat_actor_id) DO NOTHING`,
          [claimId, threatActorId]
        )
      }
    } catch (linkError: any) {
      console.error("[Threat Claim] Error linking threat actor:", linkError.message)
      // Continue even if linking fails (non-critical)
    }

    // Commit transaction
    await client.query("COMMIT")

    return NextResponse.json({
      success: true,
      id: claimId,
      message: "Claim updated successfully",
    })
  } catch (error: any) {
    // Rollback transaction on error
    try {
      await client.query("ROLLBACK")
    } catch (rollbackError) {
      console.error("[Threat Claim] Error during rollback:", rollbackError)
    }
    console.error("[Threat Claim] Error:", error)
    return NextResponse.json(
      {
        error: error.message || "Failed to update claim",
      },
      { status: 500 }
    )
  } finally {
    // Always release the client back to the pool
    client.release()
  }
}
