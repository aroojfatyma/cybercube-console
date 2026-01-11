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

  // Convert created_at to Unix timestamp (seconds)
  // PostgreSQL BIGINT might be returned as string, so ensure it's a number
  let createdAt = 0
  if (dbIOC.created_at) {
    if (typeof dbIOC.created_at === 'number') {
      createdAt = dbIOC.created_at
    } else if (typeof dbIOC.created_at === 'string') {
      // Parse string to number (BIGINT from PostgreSQL)
      createdAt = parseInt(dbIOC.created_at, 10) || 0
    } else if (dbIOC.created_at instanceof Date) {
      createdAt = Math.floor(dbIOC.created_at.getTime() / 1000)
    }
  }

  return {
    uuid: dbIOC.uuid || "",
    indicator: dbIOC.indicator || "",
    type: dbIOC.type || "",
    threatType: dbIOC.threat_type || "",
    threatActors: [], // Not stored in tip_iocs table (would be in junction table)
    malwareFamily: dbIOC.malware_family || "",
    ttps,
    confidence: dbIOC.confidence || "",
    tags,
    victims,
    createdAt,
  }
}

export async function GET(request: NextRequest) {
  // Check authentication
  if (!isAuthenticated(request)) {
    return NextResponse.json(
      { error: "Unauthorized. Please authenticate first." },
      { status: 401 }
    )
  }

  // Check for required database environment variables
  if (!process.env.DB_HOST || !process.env.DB_NAME || !process.env.DB_USER || !process.env.DB_PASSWORD) {
    console.error("[IOC List] Database configuration missing:", {
      hasHost: !!process.env.DB_HOST,
      hasName: !!process.env.DB_NAME,
      hasUser: !!process.env.DB_USER,
      hasPassword: !!process.env.DB_PASSWORD,
    })
    return NextResponse.json(
      {
        items: [],
        page: 1,
        totalPages: 0,
        total: 0,
        error: "Database configuration missing: DB_HOST, DB_NAME, DB_USER, DB_PASSWORD. Please configure environment variables.",
      },
      { status: 500 }
    )
  }

  const searchParams = request.nextUrl.searchParams
  
  // Check if page-based pagination is requested
  const pageParam = searchParams.get("page")
  if (pageParam) {
    try {
      const page = parseInt(pageParam, 10) || 1
      const limit = parseInt(searchParams.get("limit") || "15", 10)
      const offset = (page - 1) * limit

      // Extract filter parameters
      const type = searchParams.get("type")
      const threatType = searchParams.get("threatType")
      const confidence = searchParams.get("confidence")
      const keyword = searchParams.get("keyword")
      const tags = searchParams.getAll("tags[]")
      const ttps = searchParams.getAll("ttps[]")
      const includeFilterOptions = searchParams.get("includeFilterOptions") === "true"

      // Build WHERE clause with filters
      const whereConditions: string[] = ["is_active = TRUE"]
      const queryParams: any[] = []
      let paramIndex = 1

      if (type && type !== "all") {
        whereConditions.push(`type = $${paramIndex}`)
        queryParams.push(type)
        paramIndex++
      }

      if (threatType && threatType !== "all") {
        whereConditions.push(`threat_type = $${paramIndex}`)
        queryParams.push(threatType)
        paramIndex++
      }

      if (confidence && confidence !== "all") {
        whereConditions.push(`confidence = $${paramIndex}`)
        queryParams.push(confidence)
        paramIndex++
      }

      if (keyword) {
        whereConditions.push(`indicator ILIKE $${paramIndex}`)
        queryParams.push(`%${keyword.toLowerCase()}%`)
        paramIndex++
      }

      if (tags.length > 0) {
        // Check if tags JSONB array contains any of the specified tags
        const tagConditions = tags.map((tag, idx) => {
          const param = `$${paramIndex + idx}`
          queryParams.push(JSON.stringify([tag])) // JSONB array format
          return `tags @> ${param}::jsonb`
        })
        whereConditions.push(`(${tagConditions.join(' OR ')})`)
        paramIndex += tags.length
      }

      if (ttps.length > 0) {
        // Check if ttps JSONB array contains any of the specified ttps
        const ttpConditions = ttps.map((ttp, idx) => {
          const param = `$${paramIndex + idx}`
          queryParams.push(JSON.stringify([ttp])) // JSONB array format
          return `ttps @> ${param}::jsonb`
        })
        whereConditions.push(`(${ttpConditions.join(' OR ')})`)
        paramIndex += ttps.length
      }

      const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : "WHERE is_active = TRUE"

      // Query database with filters
      const [result, countResult] = await Promise.all([
        pool.query(
          `SELECT uuid, indicator, type, threat_type, malware_family,
                  ttps, confidence, tags, victims, created_at
           FROM tip_iocs
           ${whereClause}
           ORDER BY created_at DESC
           LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
          [...queryParams, limit, offset]
        ),
        pool.query(
          `SELECT COUNT(*) as total FROM tip_iocs ${whereClause}`,
          queryParams
        ),
      ])

      const items = result.rows.map(transformDBToFrontend)
      const total = parseInt(countResult.rows[0].total) || 0
      const totalPages = Math.ceil(total / limit)

      const response: any = {
        items,
        page,
        totalPages,
        total,
      }

      // Include filter options if requested
      if (includeFilterOptions) {
        const [typesResult, threatTypesResult, confidencesResult, tagsResult, ttpsResult] = await Promise.all([
          pool.query(`SELECT DISTINCT type FROM tip_iocs WHERE is_active = TRUE AND type IS NOT NULL ORDER BY type`),
          pool.query(`SELECT DISTINCT threat_type FROM tip_iocs WHERE is_active = TRUE AND threat_type IS NOT NULL ORDER BY threat_type`),
          pool.query(`SELECT DISTINCT confidence FROM tip_iocs WHERE is_active = TRUE AND confidence IS NOT NULL ORDER BY confidence`),
          pool.query(`SELECT DISTINCT jsonb_array_elements_text(tags) as tag FROM tip_iocs WHERE is_active = TRUE AND tags IS NOT NULL AND jsonb_array_length(tags) > 0 ORDER BY tag`),
          pool.query(`SELECT DISTINCT jsonb_array_elements_text(ttps) as ttp FROM tip_iocs WHERE is_active = TRUE AND ttps IS NOT NULL AND jsonb_array_length(ttps) > 0 ORDER BY ttp`),
        ])
        
        response.filterOptions = {
          types: typesResult.rows.map(r => r.type).filter(Boolean),
          threatTypes: threatTypesResult.rows.map(r => r.threat_type).filter(Boolean),
          confidences: confidencesResult.rows.map(r => r.confidence).filter(Boolean),
          tags: Array.from(new Set(tagsResult.rows.map(r => r.tag).filter(Boolean))),
          ttps: Array.from(new Set(ttpsResult.rows.map(r => r.ttp).filter(Boolean))),
        }
      }

      return NextResponse.json(response)
    } catch (error: any) {
      console.error("[IOC List] Database error:", error)
      return NextResponse.json(
        {
          items: [],
          page: 1,
          totalPages: 0,
          total: 0,
          error: error.message || "Failed to fetch IOCs from database",
        },
        { status: 500 }
      )
    }
  }

  // Legacy cursor-based pagination removed - only database queries supported now
  // If no page parameter, return error
  return NextResponse.json(
    {
      items: [],
      next: null,
      error: "Page-based pagination required. Use ?page=1&limit=15",
    },
    { status: 400 }
  )
}

