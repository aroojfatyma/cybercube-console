export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server"
import pool from "@/lib/db/connection"
import { isAuthenticated } from "@/lib/auth-utils"

/** In-memory cache for landscape responses. TTL 60s to reduce DB load without stale data. */
const LANDSCAPE_CACHE_TTL_MS = 60_000
const landscapeCache = new Map<string, { body: object; expires: number }>()

/**
 * GET /api/threat/landscape - Get aggregated threat landscape statistics
 * Uses same filter semantics as /api/threat/feed (adversary claims). Queries run in parallel for speed.
 */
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
    console.error("[Threat Landscape] Missing database environment variables:", {
      missing: missingDbVars,
      available: Object.keys(dbVars).filter(key => dbVars[key as keyof typeof dbVars]),
      allEnvVars: Object.keys(process.env).filter(key => key.startsWith('DB_')),
    })
    return NextResponse.json(
      {
        error: `Database configuration missing: ${missingDbVars.join(', ')}. Please configure environment variables in AWS Amplify Console and redeploy.`,
      },
      { status: 500 }
    )
  }

  const searchParams = new URLSearchParams(request.nextUrl.searchParams)
  // CubeIntel threat landscape is global data; ignore org scope if a shared client adds it.
  const organizationScopeParams = ["organization_id", "organizationId", "orgId", "selectedOrganizations"]
  organizationScopeParams.forEach((param) => {
    searchParams.delete(param)
  })
  const cacheKey = searchParams.toString()
  const now = Date.now()
  const cached = landscapeCache.get(cacheKey)
  if (cached && cached.expires > now) {
    return NextResponse.json(cached.body)
  }
  // Prune expired entries so cache does not grow unbounded
  for (const [key, entry] of Array.from(landscapeCache.entries())) {
    if (entry.expires <= now) landscapeCache.delete(key)
  }
  
  // Extract filter parameters (same as threat feed for consistency)
  const publishedSince = searchParams.get("publishedSince") // timestamp in milliseconds
  const publishedUntil = searchParams.get("publishedUntil") // timestamp in milliseconds (for custom range)
  const victimRegion = searchParams.get("victimRegion")
  const country = searchParams.get("country")
  const victimIndustry = searchParams.get("victimIndustry")
  const categories = searchParams.getAll("category") // Multi-select

  try {
    // Build WHERE clause
    const whereConditions: string[] = ["c.is_active = TRUE"]
    const queryParams: any[] = []
    let paramIndex = 1

    // Time range filter (required)
    if (publishedSince) {
      const timestamp = parseInt(publishedSince)
      if (!isNaN(timestamp)) {
        whereConditions.push(`c.published_date >= to_timestamp($${paramIndex} / 1000.0)`)
        queryParams.push(timestamp)
        paramIndex++
      }
    }

    // End date filter (for custom range)
    if (publishedUntil) {
      const timestamp = parseInt(publishedUntil)
      if (!isNaN(timestamp)) {
        whereConditions.push(`c.published_date <= to_timestamp($${paramIndex} / 1000.0)`)
        queryParams.push(timestamp)
        paramIndex++
      }
    }

    // Region filter
    if (victimRegion && victimRegion !== "all") {
      whereConditions.push(`c.victim_region IS NOT NULL AND $${paramIndex} = ANY(c.victim_region)`)
      queryParams.push(victimRegion)
      paramIndex++
    }

    // Country filter
    if (country && country !== "all") {
      whereConditions.push(`c.country IS NOT NULL AND $${paramIndex} = ANY(c.country)`)
      queryParams.push(country)
      paramIndex++
    }

    // Industry filter
    if (victimIndustry && victimIndustry !== "all") {
      whereConditions.push(`(c.victim_industry = $${paramIndex} OR c.victim_industry LIKE $${paramIndex + 1})`)
      queryParams.push(victimIndustry, `%${victimIndustry}%`)
      paramIndex += 2
    }

    // Category filter (multi-select)
    if (categories.length > 0 && !categories.includes("all")) {
      whereConditions.push(`c.category = ANY($${paramIndex})`)
      queryParams.push(categories)
      paramIndex++
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : "WHERE c.is_active = TRUE"

    const ransomwareParamIndex = paramIndex
    const ransomwareWhereClause = whereConditions.length > 0 
      ? `${whereClause} AND LOWER(c.category) LIKE $${ransomwareParamIndex}`
      : `WHERE c.is_active = TRUE AND LOWER(c.category) LIKE $${ransomwareParamIndex}`
    const ransomwareParams = [...queryParams, '%ransomware%']

    const ddosParamIndex = paramIndex
    const ddosWhereClause = whereConditions.length > 0 
      ? `${whereClause} AND c.category = $${ddosParamIndex}`
      : `WHERE c.is_active = TRUE AND c.category = $${ddosParamIndex}`
    const ddosParams = [...queryParams, "DDoS Attack"]

    const timeRangeMs = publishedSince ? Date.now() - parseInt(publishedSince) : null
    const groupBy = timeRangeMs && timeRangeMs > 90 * 24 * 60 * 60 * 1000 ? 'week' : 'day'

    // Run all independent queries in parallel (same data as adversary claims, aggregated)
    const [
      totalClaimsResult,
      ransomwareResult,
      ddosResult,
      countryResult,
      industryResult,
      topCountriesResult,
      claimsByCountryResult,
      topIndustriesResult,
      attackTypeResult,
      timeSeriesResult,
      latestClaimsResult,
    ] = await Promise.all([
      pool.query(`SELECT COUNT(*) as total FROM tip_claims c ${whereClause}`, queryParams),
      pool.query(`SELECT COUNT(*) as total FROM tip_claims c ${ransomwareWhereClause}`, ransomwareParams),
      pool.query(`SELECT COUNT(*) as total FROM tip_claims c ${ddosWhereClause}`, ddosParams),
      pool.query(
        `SELECT country, COUNT(DISTINCT claim_id) as count
         FROM (SELECT c.id as claim_id, unnest(c.country) as country FROM tip_claims c ${whereClause} AND c.country IS NOT NULL AND array_length(c.country, 1) > 0) AS expanded
         GROUP BY country ORDER BY count DESC LIMIT 1`,
        queryParams
      ),
      pool.query(
        `SELECT c.victim_industry, COUNT(*) as count FROM tip_claims c ${whereClause} AND c.victim_industry IS NOT NULL GROUP BY c.victim_industry ORDER BY count DESC LIMIT 1`,
        queryParams
      ),
      pool.query(
        `SELECT country, COUNT(DISTINCT claim_id) as count FROM (SELECT c.id as claim_id, unnest(c.country) as country FROM tip_claims c ${whereClause} AND c.country IS NOT NULL AND array_length(c.country, 1) > 0) AS expanded GROUP BY country ORDER BY count DESC LIMIT 7`,
        queryParams
      ),
      pool.query(
        `SELECT country, COUNT(DISTINCT claim_id) as count FROM (SELECT c.id as claim_id, unnest(c.country) as country FROM tip_claims c ${whereClause} AND c.country IS NOT NULL AND array_length(c.country, 1) > 0) AS expanded GROUP BY country ORDER BY count DESC`,
        queryParams
      ),
      pool.query(
        `SELECT c.victim_industry, COUNT(*) as count FROM tip_claims c ${whereClause} AND c.victim_industry IS NOT NULL GROUP BY c.victim_industry ORDER BY count DESC LIMIT 5`,
        queryParams
      ),
      pool.query(
        `SELECT c.category, COUNT(*) as count FROM tip_claims c ${whereClause} AND c.category IS NOT NULL GROUP BY c.category ORDER BY count DESC LIMIT 5`,
        queryParams
      ),
      pool.query(
        `SELECT DATE_TRUNC('${groupBy}', c.published_date) as period, COUNT(*) as count FROM tip_claims c ${whereClause} GROUP BY period ORDER BY period ASC`,
        queryParams
      ),
      pool.query(
        `SELECT c.id, c.title, c.category, c.content, c.published_date, c.victim_region, c.victim_industry, c.victim_name, c.victim_domain, c.country, c.subregion, c.image_uuids, c.tags, c.source, c.claim_url, c.is_manual,
         COALESCE(c.threat_actor, (SELECT ta.name FROM tip_claim_threat_actors cta JOIN tip_threat_actors ta ON cta.threat_actor_id = ta.id WHERE cta.claim_id = c.id LIMIT 1)) as threat_actor_name
         FROM tip_claims c ${whereClause} ORDER BY COALESCE(c.published_date, c.ingested_at) DESC NULLS LAST LIMIT 10`,
        queryParams
      ),
    ])

    const totalClaims = parseInt(totalClaimsResult.rows[0].total) || 0
    const totalRansomware = parseInt(ransomwareResult.rows[0].total) || 0
    const totalDDoS = parseInt(ddosResult.rows[0].total) || 0
    const mostTargetedCountry = countryResult.rows.length > 0 
      ? { name: countryResult.rows[0].country, count: parseInt(countryResult.rows[0].count) }
      : null
    const mostTargetedIndustry = industryResult.rows.length > 0
      ? { name: industryResult.rows[0].victim_industry, count: parseInt(industryResult.rows[0].count) }
      : null
    const topCountries = topCountriesResult.rows.map((row: any) => ({ name: row.country, count: parseInt(row.count) }))
    const claimsByCountry = claimsByCountryResult.rows.map((row: any) => ({ country: row.country, count: parseInt(row.count) }))
    const topIndustries = topIndustriesResult.rows.map((row: any) => ({ name: row.victim_industry, count: parseInt(row.count) }))
    const attackTypeDistribution = attackTypeResult.rows.map((row: any) => ({ category: row.category, count: parseInt(row.count) }))
    const attacksOverTime = timeSeriesResult.rows.map((row: any) => ({ period: row.period, count: parseInt(row.count) }))

    let topRansomwareGroups: any[] = []
    if (totalRansomware > 0) {
      const ransomwareGroupsWhere = whereConditions.length > 0
        ? `${whereClause} AND LOWER(c.category) LIKE $${paramIndex}`
        : `WHERE c.is_active = TRUE AND LOWER(c.category) LIKE $${paramIndex}`
      const ransomwareGroupsResult = await pool.query(
        `SELECT COALESCE(c.threat_actor, 'Unknown') as threat_actor, COUNT(*) as count FROM tip_claims c ${ransomwareGroupsWhere} AND c.threat_actor IS NOT NULL GROUP BY c.threat_actor ORDER BY count DESC LIMIT 10`,
        [...queryParams, '%ransomware%']
      )
      topRansomwareGroups = ransomwareGroupsResult.rows.map((row: any) => ({ name: row.threat_actor, count: parseInt(row.count) }))
    }
    
    // Transform to frontend format (same as feed route)
    const latestClaims = latestClaimsResult.rows.map((row: any) => {
      // Parse JSONB fields
      let imageUuids: string[] = []
      if (row.image_uuids) {
        try {
          imageUuids = typeof row.image_uuids === 'string' ? JSON.parse(row.image_uuids) : row.image_uuids
          if (!Array.isArray(imageUuids)) imageUuids = []
        } catch {
          imageUuids = []
        }
      }

      let tags: string[] = []
      if (row.tags) {
        try {
          tags = typeof row.tags === 'string' ? JSON.parse(row.tags) : row.tags
          if (!Array.isArray(tags)) tags = []
        } catch {
          tags = []
        }
      }

      // Convert published_date TIMESTAMP to ISO string
      let publishedDate = new Date().toISOString()
      if (row.published_date) {
        try {
          publishedDate = new Date(row.published_date).toISOString()
        } catch {
          publishedDate = new Date().toISOString()
        }
      }

      // Convert array columns to comma-separated strings for frontend display
      const country = row.country 
        ? (Array.isArray(row.country) ? row.country.join(', ') : row.country)
        : undefined
      const victimRegion = row.victim_region 
        ? (Array.isArray(row.victim_region) ? row.victim_region.join(', ') : row.victim_region)
        : undefined
      const subregion = row.subregion 
        ? (Array.isArray(row.subregion) ? row.subregion.join(', ') : row.subregion)
        : undefined

      return {
        id: row.id || "",
        title: row.title || "",
        category: row.category || "",
        threatActor: row.threat_actor_name || "Unknown",
        content: row.content || "",
        publishedDate: publishedDate,
        victimRegion: victimRegion,
        victimIndustry: row.victim_industry || undefined,
        victimName: row.victim_name || undefined,
        victimDomain: row.victim_domain || undefined,
        country: country,
        subregion: subregion,
        imageUuids: imageUuids,
        tags: tags,
        source: row.source || "unknown",
        claimUrl: row.claim_url || undefined,
        isManual: row.is_manual || false,
        // For display in the list
        victim: row.victim_name || country || "N/A"
      }
    })

    const body = {
      stats: {
        totalClaims,
        totalRansomware,
        totalDDoS,
        mostTargetedCountry,
        mostTargetedIndustry,
      },
      topCountries,
      topIndustries,
      attackTypeDistribution,
      topRansomwareGroups,
      attacksOverTime,
      latestClaims,
      claimsByCountry,
    }
    landscapeCache.set(cacheKey, { body, expires: now + LANDSCAPE_CACHE_TTL_MS })
    return NextResponse.json(body)
  } catch (error: any) {
    console.error("[Threat Landscape] Error:", {
      message: error.message,
      stack: error.stack,
      name: error.name,
      code: error.code,
    })
    
    // Check if it's a database connection error
    const isDbError = error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND' || error.message?.includes('connect')
    const errorMessage = isDbError 
      ? "Database connection failed. Please check environment variables."
      : error.message || "Failed to fetch threat landscape data"
    
    return NextResponse.json(
      { 
        error: errorMessage,
        ...(process.env.NODE_ENV === 'development' && { details: error.message }),
      },
      { status: 500 }
    )
  }
}
