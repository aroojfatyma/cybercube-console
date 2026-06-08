export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server"
import pool from "@/lib/db/connection"
import { isAuthenticated } from "@/lib/auth-utils"

function normalizeOrganizationValue(value: string): string {
  return value.replace(/\s+/g, " ").trim()
}

function normalizeOrganizationLookupKey(value: string): string {
  return normalizeOrganizationValue(value).toLowerCase()
}

function getNormalizedOrganizationOptions(values: Array<string | null | undefined>): string[] {
  const normalizedMap = new Map<string, string>()

  values.forEach((value) => {
    if (!value) return

    const normalizedValue = normalizeOrganizationValue(value)
    if (!normalizedValue) return

    const lookupKey = normalizeOrganizationLookupKey(normalizedValue)
    if (!normalizedMap.has(lookupKey)) {
      normalizedMap.set(lookupKey, normalizedValue)
    }
  })

  return Array.from(normalizedMap.values()).sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" })
  )
}

/**
 * Transform database claim format to frontend format
 */
function transformDBToFrontend(dbClaim: any): any {
  // Parse JSONB fields
  let imageUuids: string[] = []
  if (dbClaim.image_uuids) {
    try {
      imageUuids = typeof dbClaim.image_uuids === 'string' ? JSON.parse(dbClaim.image_uuids) : dbClaim.image_uuids
      if (!Array.isArray(imageUuids)) imageUuids = []
    } catch {
      imageUuids = []
    }
  }

  let tags: string[] = []
  if (dbClaim.tags) {
    try {
      tags = typeof dbClaim.tags === 'string' ? JSON.parse(dbClaim.tags) : dbClaim.tags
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
    ? (Array.isArray(dbClaim.country) ? dbClaim.country.join(', ') : dbClaim.country)
    : undefined
  const victimRegion = dbClaim.victim_region 
    ? (Array.isArray(dbClaim.victim_region) ? dbClaim.victim_region.join(', ') : dbClaim.victim_region)
    : undefined
  const subregion = dbClaim.subregion 
    ? (Array.isArray(dbClaim.subregion) ? dbClaim.subregion.join(', ') : dbClaim.subregion)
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
    console.error("[Threat Feed] Missing database environment variables:", {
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
  const page = searchParams.get("page")
  const limit = parseInt(searchParams.get("limit") || "15")
  const threatActorUUID = searchParams.get("threatActorUUID")

  try {
    // Page-based pagination - query database
    if (page) {
      const pageNum = parseInt(page) || 1
      const offset = (pageNum - 1) * limit

      // Extract filter parameters
      const category = searchParams.get("category")
      const threatActor = searchParams.get("threatActor")
      const victimRegion = searchParams.get("victimRegion")
      const victimIndustry = searchParams.get("victimIndustry")
      const victimName = searchParams.get("victimName")
      const victimDomain = searchParams.get("victimDomain")
      const country = searchParams.get("country")
      const subregion = searchParams.get("subregion")
      const publishedDate = searchParams.get("publishedDate")
      const publishedDateStart = searchParams.get("publishedDateStart")
      const publishedDateEnd = searchParams.get("publishedDateEnd")
      const keyword = searchParams.get("keyword")
      const isManual = searchParams.get("isManual")
      const includeFilterOptions = searchParams.get("includeFilterOptions") === "true"

      // Build WHERE clause - support threatActorUUID filtering and other filters
      const whereConditions: string[] = ["c.is_active = TRUE"]
      const queryParams: any[] = []
      let paramIndex = 1
      
      if (threatActorUUID) {
        whereConditions.push(`EXISTS (
          SELECT 1 FROM tip_claim_threat_actors cta 
          JOIN tip_threat_actors ta ON cta.threat_actor_id = ta.id 
          WHERE cta.claim_id = c.id AND ta.id = $${paramIndex}
        )`)
        queryParams.push(threatActorUUID)
        paramIndex++
      }

      if (category && category !== "all") {
        whereConditions.push(`c.category = $${paramIndex}`)
        queryParams.push(category)
        paramIndex++
      }

      if (threatActor && threatActor !== "all") {
        // Check both direct column match AND junction table match (case-insensitive)
        // Match against both the threat_actor column and the linked threat actors via junction table
        whereConditions.push(`(
          (c.threat_actor IS NOT NULL AND LOWER(TRIM(c.threat_actor)) = LOWER(TRIM($${paramIndex})))
          OR EXISTS (
            SELECT 1 FROM tip_claim_threat_actors cta 
            JOIN tip_threat_actors ta ON cta.threat_actor_id = ta.id 
            WHERE cta.claim_id = c.id AND ta.name IS NOT NULL AND LOWER(TRIM(ta.name)) = LOWER(TRIM($${paramIndex}))
          )
        )`)
        queryParams.push(threatActor)
        paramIndex++
      }

      if (victimRegion && victimRegion !== "all") {
        // Use array operator to check if value exists in array
        // Handle NULL arrays properly
        whereConditions.push(`c.victim_region IS NOT NULL AND $${paramIndex} = ANY(c.victim_region)`)
        queryParams.push(victimRegion)
        paramIndex++
      }

      if (victimIndustry && victimIndustry !== "all") {
        whereConditions.push(`c.victim_industry = $${paramIndex}`)
        queryParams.push(victimIndustry)
        paramIndex++
      }

      if (victimName && victimName !== "all") {
        whereConditions.push(`c.victim_name IS NOT NULL AND LOWER(REGEXP_REPLACE(BTRIM(c.victim_name), '\s+', ' ', 'g')) = $${paramIndex}`)
        queryParams.push(normalizeOrganizationLookupKey(victimName))
        paramIndex++
      }

      if (victimDomain && victimDomain !== "all") {
        whereConditions.push(`c.victim_domain = $${paramIndex}`)
        queryParams.push(victimDomain)
        paramIndex++
      }

      if (country && country !== "all") {
        // Use array operator to check if value exists in array
        // Handle NULL arrays properly
        whereConditions.push(`c.country IS NOT NULL AND $${paramIndex} = ANY(c.country)`)
        queryParams.push(country)
        paramIndex++
      }

      if (publishedDateStart) {
        whereConditions.push(`c.published_date IS NOT NULL AND c.published_date >= $${paramIndex}::date`)
        queryParams.push(publishedDateStart)
        paramIndex++
      }

      if (publishedDateEnd) {
        whereConditions.push(`c.published_date IS NOT NULL AND c.published_date < ($${paramIndex}::date + INTERVAL '1 day')`)
        queryParams.push(publishedDateEnd)
        paramIndex++
      }

      if (publishedDate) {
        whereConditions.push(`c.published_date IS NOT NULL AND DATE(c.published_date) = $${paramIndex}::date`)
        queryParams.push(publishedDate)
        paramIndex++
      }

      if (subregion && subregion !== "all") {
        // Use array operator to check if value exists in array
        // Handle NULL arrays properly
        whereConditions.push(`c.subregion IS NOT NULL AND $${paramIndex} = ANY(c.subregion)`)
        queryParams.push(subregion)
        paramIndex++
      }

      if (keyword) {
        whereConditions.push(`(c.title ILIKE $${paramIndex} OR c.content ILIKE $${paramIndex} OR c.threat_actor ILIKE $${paramIndex})`)
        queryParams.push(`%${keyword.toLowerCase()}%`)
        paramIndex++
      }

      if (isManual !== null && isManual !== undefined) {
        const isManualBool = isManual === "true"
        whereConditions.push(`c.is_manual = $${paramIndex}`)
        queryParams.push(isManualBool)
        paramIndex++
      }

      const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : "WHERE c.is_active = TRUE"

      // Get total count
      const countResult = await pool.query(
        `SELECT COUNT(*) as total FROM tip_claims c ${whereClause}`,
        queryParams
      )
      const total = parseInt(countResult.rows[0].total) || 0
      const totalPages = Math.ceil(total / limit)

      // Query claims with threat actor name from junction table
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
         ${whereClause}
         ORDER BY c.published_date DESC NULLS LAST
         LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
        [...queryParams, limit, offset]
      )

      // Transform database format to frontend format
      const items = claimsResult.rows.map(transformDBToFrontend)

      const response: any = {
        items,
        page: pageNum,
        totalPages,
        total,
      }

      // Include filter options if requested
      if (includeFilterOptions) {
        const [categoriesResult, threatActorsFromClaimsResult, threatActorsFromTableResult, regionsResult, industriesResult, namesResult, domainsResult, countriesResult, subregionsResult] = await Promise.all([
          pool.query(`SELECT DISTINCT category FROM tip_claims WHERE is_active = TRUE AND category IS NOT NULL ORDER BY category`),
          pool.query(`SELECT DISTINCT threat_actor FROM tip_claims WHERE is_active = TRUE AND threat_actor IS NOT NULL ORDER BY threat_actor`),
          pool.query(`SELECT DISTINCT name FROM tip_threat_actors WHERE is_active = TRUE AND name IS NOT NULL ORDER BY name`),
          pool.query(`SELECT DISTINCT unnest(victim_region) as victim_region FROM tip_claims WHERE is_active = TRUE AND victim_region IS NOT NULL AND array_length(victim_region, 1) > 0 ORDER BY victim_region`),
          pool.query(`SELECT DISTINCT victim_industry FROM tip_claims WHERE is_active = TRUE AND victim_industry IS NOT NULL ORDER BY victim_industry`),
          pool.query(`SELECT DISTINCT victim_name FROM tip_claims WHERE is_active = TRUE AND victim_name IS NOT NULL ORDER BY victim_name`),
          pool.query(`SELECT DISTINCT victim_domain FROM tip_claims WHERE is_active = TRUE AND victim_domain IS NOT NULL ORDER BY victim_domain`),
          pool.query(`SELECT DISTINCT unnest(country) as country FROM tip_claims WHERE is_active = TRUE AND country IS NOT NULL AND array_length(country, 1) > 0 ORDER BY country`),
          pool.query(`SELECT DISTINCT unnest(subregion) as subregion FROM tip_claims WHERE is_active = TRUE AND subregion IS NOT NULL AND array_length(subregion, 1) > 0 ORDER BY subregion`),
        ])
        
        // Combine threat actors from both sources (claims and threat_actors table)
        const threatActorsFromClaims = threatActorsFromClaimsResult.rows.map(r => r.threat_actor).filter(Boolean)
        const threatActorsFromTable = threatActorsFromTableResult.rows.map(r => r.name).filter(Boolean)
        const allThreatActors = Array.from(new Set([...threatActorsFromClaims, ...threatActorsFromTable])).sort()
        
        response.filterOptions = {
          categories: categoriesResult.rows.map(r => r.category).filter(Boolean),
          threatActors: allThreatActors,
          victimRegions: regionsResult.rows.map(r => r.victim_region).filter(Boolean),
          victimIndustries: industriesResult.rows.map(r => r.victim_industry).filter(Boolean),
          victimNames: getNormalizedOrganizationOptions(namesResult.rows.map(r => r.victim_name)),
          victimDomains: domainsResult.rows.map(r => r.victim_domain).filter(Boolean),
          countries: countriesResult.rows.map(r => r.country).filter(Boolean),
          subregions: subregionsResult.rows.map(r => r.subregion).filter(Boolean),
        }
      }

      return NextResponse.json(response)
    }

    // Support threatActorUUID without page (for profiles modal)
    if (threatActorUUID) {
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
         WHERE c.is_active = TRUE
           AND EXISTS (
             SELECT 1 FROM tip_claim_threat_actors cta 
             JOIN tip_threat_actors ta ON cta.threat_actor_id = ta.id 
             WHERE cta.claim_id = c.id AND ta.id = $1
           )
         ORDER BY c.published_date DESC NULLS LAST
         LIMIT 50`,
        [threatActorUUID]
      )

      const items = claimsResult.rows.map(transformDBToFrontend)
      return NextResponse.json({
        items,
      })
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
  } catch (error: any) {
    console.error("[Threat Feed] Error:", {
      message: error.message,
      stack: error.stack,
      name: error.name,
      code: error.code,
    })
    
    // Check if it's a database connection error
    const isDbError = error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND' || error.message?.includes('connect')
    const errorMessage = isDbError 
      ? "Database connection failed. Please check environment variables."
      : error.message || "Failed to fetch threat feed"
    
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
