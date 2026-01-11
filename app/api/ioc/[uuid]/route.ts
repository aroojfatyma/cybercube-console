export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server"
import pool from "@/lib/db/connection"
import { isAuthenticated } from "@/lib/auth-utils"

/**
 * Transform database IOC format to frontend format
 */
function transformDBToFrontend(dbIOC: any): any {
  // Parse JSONB fields
  let ttps: string[] = []
  if (dbIOC.ttps) {
    try {
      ttps = typeof dbIOC.ttps === 'string' ? JSON.parse(dbIOC.ttps) : dbIOC.ttps
      if (!Array.isArray(ttps)) ttps = []
    } catch {
      ttps = []
    }
  }

  let tags: string[] = []
  if (dbIOC.tags) {
    try {
      tags = typeof dbIOC.tags === 'string' ? JSON.parse(dbIOC.tags) : dbIOC.tags
      if (!Array.isArray(tags)) tags = []
    } catch {
      tags = []
    }
  }

  let victims: any = null
  if (dbIOC.victims) {
    try {
      victims = typeof dbIOC.victims === 'string' ? JSON.parse(dbIOC.victims) : dbIOC.victims
    } catch {
      victims = null
    }
  }

  // Get threat actors from junction table (if needed, we'll fetch separately)
  // For now, return empty array - threat actors would be in tip_ioc_threat_actors junction table
  const threatActors: string[] = []

  // Convert created_at timestamp to Unix timestamp (seconds)
  let createdAt = 0
  if (dbIOC.created_at) {
    if (typeof dbIOC.created_at === 'number') {
      createdAt = dbIOC.created_at
    } else if (dbIOC.created_at instanceof Date) {
      createdAt = Math.floor(dbIOC.created_at.getTime() / 1000)
    } else if (typeof dbIOC.created_at === 'string') {
      const date = new Date(dbIOC.created_at)
      createdAt = Math.floor(date.getTime() / 1000)
    }
  }

  return {
    uuid: dbIOC.uuid || "",
    indicator: dbIOC.indicator || "",
    type: dbIOC.type || "",
    threatType: dbIOC.threat_type || "",
    threatActors,
    malwareFamily: dbIOC.malware_family || "",
    ttps,
    confidence: dbIOC.confidence || "",
    tags,
    victims,
    createdAt,
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> }
) {
  // Check authentication
  if (!isAuthenticated(request)) {
    return NextResponse.json(
      { error: "Unauthorized. Please authenticate first." },
      { status: 401 }
    )
  }

  // Check for required database environment variables
  if (!process.env.DB_HOST || !process.env.DB_NAME || !process.env.DB_USER || !process.env.DB_PASSWORD) {
    console.error("[IOC Detail] Database configuration missing:", {
      hasHost: !!process.env.DB_HOST,
      hasName: !!process.env.DB_NAME,
      hasUser: !!process.env.DB_USER,
      hasPassword: !!process.env.DB_PASSWORD,
    })
    return NextResponse.json(
      { error: "Database configuration missing: DB_HOST, DB_NAME, DB_USER, DB_PASSWORD. Please configure environment variables." },
      { status: 500 }
    )
  }

  try {
    const { uuid } = await params

    if (!uuid) {
      return NextResponse.json(
        { error: "UUID is required" },
        { status: 400 }
      )
    }

    // Query database for IOC by UUID
    const result = await pool.query(
      `SELECT uuid, indicator, type, threat_type, malware_family,
              ttps, confidence, tags, victims, created_at
       FROM tip_iocs
       WHERE uuid = $1 AND is_active = TRUE`,
      [uuid]
    )

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "IOC not found" },
        { status: 404 }
      )
    }

    const dbIOC = result.rows[0]
    const transformed = transformDBToFrontend(dbIOC)

    // Optionally fetch threat actors from junction table
    // For now, we'll leave threatActors as empty array since junction table might not be populated yet
    // If needed later, we can add:
    // const threatActorsResult = await pool.query(
    //   `SELECT ta.name FROM tip_ioc_threat_actors j
    //    JOIN tip_threat_actors ta ON j.threat_actor_id = ta.id
    //    WHERE j.ioc_uuid = $1`,
    //   [uuid]
    // )
    // transformed.threatActors = threatActorsResult.rows.map(r => r.name)

    return NextResponse.json({
      data: transformed,
    })

  } catch (error: any) {
    console.error("[IOC Detail] Error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to fetch IOC details from database" },
      { status: 500 }
    )
  }
}

