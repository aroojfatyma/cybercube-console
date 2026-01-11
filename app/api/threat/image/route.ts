export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server"
import pool from "@/lib/db/connection"
import { isAuthenticated } from "@/lib/auth-utils"

const FALCON_BASE_URL = "https://api.falconfeeds.io/merlin/threat/image"
const DETAIL_CACHE_TTL_MS = 60 * 60 * 1000 // 1 hour

// Global cache for threat images
const g = globalThis as any
g.__falcon_threat_images ??= new Map<string, { image: string; ts: number }>()
const cache = g.__falcon_threat_images

interface FalconImageResponse {
  message?: string
  data?: {
    image: string // base64 encoded image
  }
  image?: string // fallback for direct image property
}

export async function GET(request: NextRequest) {
  // Check authentication
  if (!isAuthenticated(request)) {
    return NextResponse.json(
      { error: "Unauthorized. Please authenticate first." },
      { status: 401 }
    )
  }

  const searchParams = request.nextUrl.searchParams
  const uuid = searchParams.get("uuid")

  try {
    if (!uuid) {
      return NextResponse.json({ error: "UUID is required" }, { status: 400 })
    }

    // 1. Check database first (tip_claim_images)
    try {
      const dbResult = await pool.query(
        `SELECT image_data FROM tip_claim_images WHERE uuid = $1`,
        [uuid]
      )

      if (dbResult.rows.length > 0 && dbResult.rows[0].image_data) {
        console.log("[falcon:threat:image] database hit", uuid)
        return NextResponse.json({
          image: dbResult.rows[0].image_data,
          cached: true,
        })
      }
    } catch (dbError: any) {
      console.error("[falcon:threat:image] database query error:", dbError.message)
      // Continue to fallback options
    }

    // 2. Check in-memory cache (but skip if cached image is empty)
    const cached = cache.get(uuid)
    if (cached && Date.now() - cached.ts < DETAIL_CACHE_TTL_MS && cached.image && cached.image.length > 0) {
      console.log("[falcon:threat:image] cache hit", uuid)
      return NextResponse.json({
        image: cached.image,
        cached: true,
      })
    }
    
    // If cache has empty image, clear it
    if (cached && (!cached.image || cached.image.length === 0)) {
      console.log("[falcon:threat:image] clearing empty cache entry", uuid)
      cache.delete(uuid)
    }

    // 3. Fetch from API and store in database
    console.log("[falcon:threat:image] fetching from API", uuid)
    // Get and sanitize API key
    const raw = process.env.FALCON_API_KEY ?? ""
    const apiKey = raw.replace(/^\uFEFF/, "").trim()

    if (!apiKey) {
      return NextResponse.json(
        { error: "FALCON_API_KEY not configured" },
        { status: 500 }
      )
    }

    // Fetch from FalconFeeds API
    const url = new URL(FALCON_BASE_URL)
    url.searchParams.set("uuid", uuid)
    url.searchParams.set("type", "base64")

    console.log("[falcon:threat:image] upstream call", uuid)

    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
    })

    if (!response.ok) {
      let errorMessage = `FalconFeeds API error: ${response.status} ${response.statusText}`
      try {
        const errorText = await response.text()
        if (errorText) {
          try {
            const errorJson = JSON.parse(errorText)
            errorMessage = errorJson.message || errorJson.error || errorMessage
          } catch {
            errorMessage = errorText || errorMessage
          }
        }
      } catch {
        // Ignore parsing errors
      }

      // Try to return cached data as fallback on errors
      const cached = cache.get(uuid)
      if (cached) {
        console.log("[falcon:threat:image] serving cached data due to error", uuid)
        return NextResponse.json({
          image: cached.image,
          cached: true,
          error: errorMessage,
        })
      }

      return NextResponse.json(
        {
          error: errorMessage,
        },
        { status: response.status }
      )
    }

    // Parse response
    const responseText = await response.text()
    console.log("[falcon:threat:image] Response length:", responseText.length)
    console.log("[falcon:threat:image] Response preview:", responseText.substring(0, 200))
    
    if (!responseText || responseText.trim().length === 0) {
      throw new Error("Empty response from FalconFeeds API")
    }

    const falconResponse: FalconImageResponse = JSON.parse(responseText)
    console.log("[falcon:threat:image] Parsed response keys:", Object.keys(falconResponse))
    
    // Extract image from data.image (FalconFeeds format) or image (direct format)
    const imageData = falconResponse.data?.image || falconResponse.image || ""
    console.log("[falcon:threat:image] Image data length:", imageData.length)

    // Store in database for future use
    if (imageData && imageData.length > 0) {
      try {
        await pool.query(
          `INSERT INTO tip_claim_images (uuid, image_data, fetched_at, updated_at)
           VALUES ($1, $2, NOW(), NOW())
           ON CONFLICT (uuid) 
           DO UPDATE SET image_data = EXCLUDED.image_data, updated_at = NOW()`,
          [uuid, imageData]
        )
        console.log("[falcon:threat:image] stored in database", uuid)
      } catch (dbError: any) {
        console.error("[falcon:threat:image] error storing in database:", dbError.message)
        // Continue even if database storage fails
      }
    }

    // Cache the result in memory
    cache.set(uuid, {
      image: imageData,
      ts: Date.now(),
    })

    return NextResponse.json({
      image: imageData,
    })
  } catch (error: any) {
    console.error("[Threat Image] Error:", error)

    // Try to return cached data as fallback
    if (uuid) {
      const cached = cache.get(uuid)
      if (cached) {
        console.log("[falcon:threat:image] serving cached data due to exception", uuid)
        return NextResponse.json({
          image: cached.image,
          cached: true,
          error: error.message || "Error fetching from FalconFeeds, using cached data",
        })
      }
    }

    return NextResponse.json(
      {
        error: error.message || "Failed to fetch threat image",
      },
      { status: 500 }
    )
  }
}
