export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server"
import pool from "@/lib/db/connection"
import { isAuthenticated } from "@/lib/auth-utils"

/**
 * Transform database threat actor format to frontend format
 */
function transformDBToFrontend(dbActor: any): any {
  // Parse JSONB fields
  let targets: any[] = []
  if (dbActor.targets) {
    try {
      targets = typeof dbActor.targets === 'string' ? JSON.parse(dbActor.targets) : dbActor.targets
      if (!Array.isArray(targets)) targets = []
    } catch {
      targets = []
    }
  }

  let channels: any[] = []
  if (dbActor.channels) {
    try {
      channels = typeof dbActor.channels === 'string' ? JSON.parse(dbActor.channels) : dbActor.channels
      if (!Array.isArray(channels)) channels = []
    } catch {
      channels = []
    }
  }

  let alias: string[] = []
  if (dbActor.alias) {
    try {
      alias = typeof dbActor.alias === 'string' ? JSON.parse(dbActor.alias) : dbActor.alias
      if (!Array.isArray(alias)) alias = []
    } catch {
      alias = []
    }
  }

  let suspectedAlias: string[] = []
  if (dbActor.suspected_alias) {
    try {
      suspectedAlias = typeof dbActor.suspected_alias === 'string' ? JSON.parse(dbActor.suspected_alias) : dbActor.suspected_alias
      if (!Array.isArray(suspectedAlias)) suspectedAlias = []
    } catch {
      suspectedAlias = []
    }
  }

  let meta: any = {}
  if (dbActor.meta) {
    try {
      meta = typeof dbActor.meta === 'string' ? JSON.parse(dbActor.meta) : dbActor.meta
      if (typeof meta !== 'object' || meta === null) meta = {}
    } catch {
      meta = {}
    }
  }

  // Convert TIMESTAMP to ISO string
  let lastActivity = ""
  if (dbActor.last_activity_reported_at) {
    if (dbActor.last_activity_reported_at instanceof Date) {
      lastActivity = dbActor.last_activity_reported_at.toISOString()
    } else if (typeof dbActor.last_activity_reported_at === 'string') {
      lastActivity = new Date(dbActor.last_activity_reported_at).toISOString()
    }
  }

  let firstActivity: string | undefined = undefined
  if (dbActor.first_activity_reported_at) {
    if (dbActor.first_activity_reported_at instanceof Date) {
      firstActivity = dbActor.first_activity_reported_at.toISOString()
    } else if (typeof dbActor.first_activity_reported_at === 'string') {
      firstActivity = new Date(dbActor.first_activity_reported_at).toISOString()
    }
  }

  return {
    id: dbActor.id || "",
    name: dbActor.name || "",
    description: dbActor.description || "",
    category: dbActor.category || null,
    lastActivityReportedAt: lastActivity,
    firstActivityReportedAt: firstActivity,
    targets,
    channels,
    alias,
    suspectedAlias,
    meta,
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

  // Check if database environment variables are set
  const dbVars = {
    DB_HOST: process.env.DB_HOST,
    DB_NAME: process.env.DB_NAME,
    DB_USER: process.env.DB_USER,
    DB_PASSWORD: process.env.DB_PASSWORD ? '***' : undefined,
  }
  
  const missingDbVars = Object.entries(dbVars)
    .filter(([key, value]) => !value)
    .map(([key]) => key)
  
  if (missingDbVars.length > 0) {
    console.error("[Threat Actor] Missing database environment variables:", {
      missing: missingDbVars,
      available: Object.keys(dbVars).filter(key => dbVars[key as keyof typeof dbVars]),
      allEnvVars: Object.keys(process.env).filter(key => key.startsWith('DB_')),
    })
    return NextResponse.json(
      {
        items: [],
        page: 1,
        totalPages: 0,
        total: 0,
        error: `Database configuration missing: ${missingDbVars.join(', ')}. Please configure environment variables in AWS Amplify Console and redeploy.`,
      },
      { status: 500 }
    )
  }

  const searchParams = request.nextUrl.searchParams
  
  // Check if fetching single profile by UUID (for modal/detail view)
  const uuid = searchParams.get("uuid")
  if (uuid) {
    try {
      const result = await pool.query(
        `SELECT id, name, description, category,
                first_activity_reported_at, last_activity_reported_at,
                targets, channels, alias, suspected_alias, meta
         FROM tip_threat_actors
         WHERE id = $1 AND is_active = TRUE`,
        [uuid]
      )

      if (result.rows.length === 0) {
        return NextResponse.json(
          { error: "Threat actor not found" },
          { status: 404 }
        )
      }

      const item = transformDBToFrontend(result.rows[0])
      return NextResponse.json({ data: item })
    } catch (error: any) {
      console.error("[Threat Actor] Database error:", error)
      return NextResponse.json(
        {
          error: error.message || "Failed to fetch threat actor from database",
        },
        { status: 500 }
      )
    }
  }
  
  // Check if page-based pagination is requested
  const pageParam = searchParams.get("page")
  if (pageParam) {
    try {
      const page = parseInt(pageParam, 10) || 1
      const limit = parseInt(searchParams.get("limit") || "15", 10)
      const offset = (page - 1) * limit

      // Extract filter parameters
      const category = searchParams.get("category")
      const region = searchParams.get("region")
      const country = searchParams.get("country")
      const industry = searchParams.get("industry")
      const actorName = searchParams.get("actorName")
      const keyword = searchParams.get("keyword")
      const includeFilterOptions = searchParams.get("includeFilterOptions") === "true"

      // Build WHERE clause with filters
      const whereConditions: string[] = ["is_active = TRUE"]
      const queryParams: any[] = []
      let paramIndex = 1

      if (category && category !== "all") {
        if (category === "none") {
          whereConditions.push(`category IS NULL`)
        } else {
          whereConditions.push(`category = $${paramIndex}`)
          queryParams.push(category)
          paramIndex++
        }
      }

      if (region && region !== "all") {
        // Check if targets JSONB array contains an object with type="Region" and values containing the region
        whereConditions.push(`EXISTS (
          SELECT 1 FROM jsonb_array_elements(targets) AS target
          WHERE target->>'type' = 'Region'
          AND target->'values' @> $${paramIndex}::jsonb
        )`)
        queryParams.push(JSON.stringify([region]))
        paramIndex++
      }

      if (country && country !== "all") {
        // Check if targets JSONB array contains an object with type="Country" and values containing the country
        whereConditions.push(`EXISTS (
          SELECT 1 FROM jsonb_array_elements(targets) AS target
          WHERE target->>'type' = 'Country'
          AND target->'values' @> $${paramIndex}::jsonb
        )`)
        queryParams.push(JSON.stringify([country]))
        paramIndex++
      }

      if (industry && industry !== "all") {
        // Check if targets JSONB array contains an object with type="Industry" and values containing the industry
        whereConditions.push(`EXISTS (
          SELECT 1 FROM jsonb_array_elements(targets) AS target
          WHERE target->>'type' = 'Industry'
          AND target->'values' @> $${paramIndex}::jsonb
        )`)
        queryParams.push(JSON.stringify([industry]))
        paramIndex++
      }

      if (actorName && actorName !== "all") {
        whereConditions.push(`name = $${paramIndex}`)
        queryParams.push(actorName)
        paramIndex++
      }

      if (keyword) {
        whereConditions.push(`(name ILIKE $${paramIndex} OR description ILIKE $${paramIndex})`)
        queryParams.push(`%${keyword.toLowerCase()}%`)
        paramIndex++
      }

      const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : "WHERE is_active = TRUE"

      // Query database with filters
      const [result, countResult] = await Promise.all([
        pool.query(
          `SELECT id, name, description, category,
                  first_activity_reported_at, last_activity_reported_at,
                  targets, channels, alias, suspected_alias, meta
           FROM tip_threat_actors
           ${whereClause}
           ORDER BY last_activity_reported_at DESC NULLS LAST
           LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
          [...queryParams, limit, offset]
        ),
        pool.query(
          `SELECT COUNT(*) as total FROM tip_threat_actors ${whereClause}`,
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
        const [categoriesResult, namesResult] = await Promise.all([
          pool.query(`SELECT DISTINCT category FROM tip_threat_actors WHERE is_active = TRUE AND category IS NOT NULL ORDER BY category`),
          pool.query(`SELECT DISTINCT name FROM tip_threat_actors WHERE is_active = TRUE AND name IS NOT NULL ORDER BY name`),
        ])
        
        // Extract unique regions, countries, industries from targets JSONB
        // Targets structure: [{type: "Region", values: ["..."]}, {type: "Country", values: ["..."]}, ...]
        const targetsResult = await pool.query(
          `SELECT targets FROM tip_threat_actors WHERE is_active = TRUE AND targets IS NOT NULL AND jsonb_array_length(targets) > 0`
        )
        
        const regions = new Set<string>()
        const countries = new Set<string>()
        const industries = new Set<string>()
        
        targetsResult.rows.forEach((row: any) => {
          let targets: any[] = []
          try {
            targets = typeof row.targets === 'string' ? JSON.parse(row.targets) : row.targets
            if (!Array.isArray(targets)) targets = []
          } catch {
            targets = []
          }
          
          targets.forEach((target: any) => {
            if (target?.type === "Region" && target?.values && Array.isArray(target.values)) {
              target.values.forEach((value: string) => {
                if (value && typeof value === "string" && value.trim() !== "") {
                  regions.add(value.trim())
                }
              })
            }
            if (target?.type === "Country" && target?.values && Array.isArray(target.values)) {
              target.values.forEach((value: string) => {
                if (value && typeof value === "string" && value.trim() !== "") {
                  countries.add(value.trim())
                }
              })
            }
            if (target?.type === "Industry" && target?.values && Array.isArray(target.values)) {
              target.values.forEach((value: string) => {
                if (value && typeof value === "string" && value.trim() !== "") {
                  industries.add(value.trim())
                }
              })
            }
          })
        })
        
        response.filterOptions = {
          categories: categoriesResult.rows.map(r => r.category).filter(Boolean),
          regions: Array.from(regions).sort(),
          countries: Array.from(countries).sort(),
          industries: Array.from(industries).sort(),
          actorNames: namesResult.rows.map(r => r.name).filter(Boolean),
        }
      }

      return NextResponse.json(response)
    } catch (error: any) {
      console.error("[Threat Actor] Database error:", {
        message: error.message,
        stack: error.stack,
        name: error.name,
        code: error.code,
      })
      
      // Check if it's a database connection error
      const isDbError = error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND' || error.message?.includes('connect')
      const errorMessage = isDbError 
        ? "Database connection failed. Please check environment variables."
        : error.message || "Failed to fetch threat actors from database"
      
      return NextResponse.json(
        {
          items: [],
          page: 1,
          totalPages: 0,
          total: 0,
          error: errorMessage,
          ...(process.env.NODE_ENV === 'development' && { details: error.message }),
        },
        { status: 500 }
      )
    }
  }

  // Legacy cursor-based pagination removed - only database queries supported now
  // If no page parameter and no uuid parameter, return error
  return NextResponse.json(
    {
      items: [],
      next: null,
      error: "Page-based pagination required. Use ?page=1&limit=15 or ?uuid={id} for single profile",
    },
    { status: 400 }
  )
}
