export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server"
import pool from "@/lib/db/connection"
import { isAuthenticated } from "@/lib/auth-utils"

/**
 * Transform database CVE format to frontend format
 */
function transformDBToFrontend(dbCVE: any): any {
  // Parse references JSONB field
  let references: string[] = []
  if (dbCVE.references) {
    try {
      references = typeof dbCVE.references === 'string' ? JSON.parse(dbCVE.references) : dbCVE.references
      if (!Array.isArray(references)) references = []
    } catch {
      references = []
    }
  }

  // Convert cvss_score to number or null
  let cvssScore: number | null = null
  if (dbCVE.cvss_score !== null && dbCVE.cvss_score !== undefined) {
    const score = typeof dbCVE.cvss_score === 'string' ? parseFloat(dbCVE.cvss_score) : dbCVE.cvss_score
    cvssScore = !isNaN(score) ? score : null
  }

  return {
    cveId: dbCVE.cve_id || "",
    description: dbCVE.description || "",
    cvssScore,
    severity: dbCVE.severity,
    vendor: dbCVE.vendor || null,
    product: dbCVE.product || null,
    publishedDate: dbCVE.published_date ? new Date(dbCVE.published_date).toISOString() : "",
    lastModified: dbCVE.last_modified ? new Date(dbCVE.last_modified).toISOString() : "",
    references,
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
    console.error("[CVE List] Database configuration missing:", {
      hasHost: !!process.env.DB_HOST,
      hasName: !!process.env.DB_NAME,
      hasUser: !!process.env.DB_USER,
      hasPassword: !!process.env.DB_PASSWORD,
    })
    return NextResponse.json(
      {
        items: [],
        totalResults: 0,
        currentPage: 1,
        totalPages: 0,
        itemsPerPage: 0,
        startIndex: 0,
        error: "Database configuration missing: DB_HOST, DB_NAME, DB_USER, DB_PASSWORD. Please configure environment variables.",
      },
      { status: 500 }
    )
  }

  try {
    const searchParams = request.nextUrl.searchParams
    
    // Pagination parameters
    const page = parseInt(searchParams.get("page") || "1", 10)
    const limit = parseInt(searchParams.get("limit") || "15", 10)
    const offset = (page - 1) * limit

    // Filter parameters
    const severityParam = searchParams.get("severity")
    const validSeverities: Array<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'> = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
    const severity = severityParam && validSeverities.includes(severityParam as any) 
      ? (severityParam as 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL')
      : undefined

    const vendor = searchParams.get("vendor") || undefined
    const product = searchParams.get("product") || undefined
    const keyword = searchParams.get("keyword") || undefined
    const startDate = searchParams.get("startDate") || undefined
    const endDate = searchParams.get("endDate") || undefined
    const year = searchParams.get("year") || undefined

    // Sort parameters
    const sortField = searchParams.get("sortField") || "published_date"
    const sortDirection = (searchParams.get("sortDirection") as "asc" | "desc") || "desc"

    // Check if we need to return filter options
    const includeFilterOptions = searchParams.get("includeFilterOptions") === "true"

    // Build WHERE clause with filters
    const whereConditions: string[] = ["is_active = TRUE"]
    const queryParams: any[] = []
    let paramIndex = 1

    if (severity) {
      whereConditions.push(`severity = $${paramIndex}`)
      queryParams.push(severity)
      paramIndex++
    }

    if (vendor && vendor !== "all") {
      whereConditions.push(`vendor = $${paramIndex}`)
      queryParams.push(vendor)
      paramIndex++
    }

    if (product && product !== "all") {
      whereConditions.push(`product = $${paramIndex}`)
      queryParams.push(product)
      paramIndex++
    }

    if (keyword) {
      const searchTerm = `%${keyword}%`
      whereConditions.push(
        `(
          cve_id ILIKE $${paramIndex} 
          OR description ILIKE $${paramIndex} 
          OR vendor ILIKE $${paramIndex} 
          OR product ILIKE $${paramIndex}
        )`
      )
      queryParams.push(searchTerm)
      paramIndex++
    }

    if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      whereConditions.push(`DATE(published_date) >= DATE($${paramIndex})`)
      queryParams.push(startDate)
      paramIndex++
    }

    if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      whereConditions.push(`DATE(published_date) <= DATE($${paramIndex})`)
      queryParams.push(endDate)
      paramIndex++
    }

    if (year && year !== "all" && year !== "select-date" && !startDate && !endDate) {
      whereConditions.push(`EXTRACT(YEAR FROM published_date) = $${paramIndex}`)
      queryParams.push(parseInt(year, 10))
      paramIndex++
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : "WHERE is_active = TRUE"

    // Build ORDER BY clause
    let orderByClause = "ORDER BY "
    switch (sortField) {
      case "cveId":
        orderByClause += `cve_id ${sortDirection.toUpperCase()}`
        break
      case "severity":
        orderByClause += `severity ${sortDirection.toUpperCase()}`
        break
      case "cvssScore":
        orderByClause += `cvss_score ${sortDirection.toUpperCase()} NULLS LAST`
        break
      case "vendor":
        orderByClause += `vendor ${sortDirection.toUpperCase()} NULLS LAST`
        break
      case "product":
        orderByClause += `product ${sortDirection.toUpperCase()} NULLS LAST`
        break
      case "lastModified":
        orderByClause += `last_modified ${sortDirection.toUpperCase()}`
        break
      case "publishedDate":
      default:
        orderByClause += `published_date ${sortDirection.toUpperCase()}`
        break
    }

    // Query database with filters
    const [result, countResult] = await Promise.all([
      pool.query(
        `SELECT cve_id, description, cvss_score, severity, vendor, product,
                published_date, last_modified, "references"
         FROM tip_cves
         ${whereClause}
         ${orderByClause}
         LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
        [...queryParams, limit, offset]
      ),
      pool.query(
        `SELECT COUNT(*) as total FROM tip_cves ${whereClause}`,
        queryParams
      ),
    ])

    const items = result.rows.map(transformDBToFrontend)
    const totalResults = parseInt(countResult.rows[0].total) || 0
    const totalPages = Math.ceil(totalResults / limit)

    const response: any = {
      items,
      totalResults,
      currentPage: page,
      totalPages,
      itemsPerPage: limit,
      startIndex: offset,
    }

    // Include filter options if requested
    if (includeFilterOptions) {
      try {
        const [vendorsResult, productsResult, yearsResult] = await Promise.all([
          pool.query(`SELECT DISTINCT vendor FROM tip_cves WHERE is_active = TRUE AND vendor IS NOT NULL ORDER BY vendor LIMIT 100`),
          pool.query(`SELECT DISTINCT product FROM tip_cves WHERE is_active = TRUE AND product IS NOT NULL ORDER BY product LIMIT 100`),
          pool.query(`SELECT DISTINCT EXTRACT(YEAR FROM published_date)::INTEGER as year FROM tip_cves WHERE is_active = TRUE AND published_date IS NOT NULL ORDER BY year DESC`),
        ])
        
        response.filterOptions = {
          vendors: vendorsResult.rows.map(r => r.vendor).filter(Boolean),
          products: productsResult.rows.map(r => r.product).filter(Boolean),
          years: yearsResult.rows.map(r => r.year?.toString()).filter(Boolean),
        }
      } catch (error: any) {
        console.error("[CVE List] Failed to fetch filter options:", error)
        response.filterOptions = {
          vendors: [],
          products: [],
          years: [],
        }
      }
    }

    return NextResponse.json(response)
  } catch (error: any) {
    console.error("[CVE List] Error:", error)
    return NextResponse.json(
      {
        items: [],
        totalResults: 0,
        currentPage: 1,
        totalPages: 0,
        itemsPerPage: 0,
        startIndex: 0,
        error: error.message || "Failed to load CVEs",
      },
      { status: 500 }
    )
  }
}

