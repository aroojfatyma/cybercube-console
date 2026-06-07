export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import { randomUUID } from "crypto"
import * as XLSX from "xlsx"
import { parse, format, isValid } from "date-fns"
import pool from "@/lib/db/connection"
import { requireInternalPermission } from "@/lib/server/internal-rbac-check"

// Column mapping (case-insensitive)
const ALLOWED_COLUMNS: { [key: string]: string } = {
  "incident title": "title",
  "title": "title",
  "attack type": "category",
  "category": "category",
  "threat actor": "threatActor",
  "threat actor name": "threatActor",
  "description / content": "content",
  "description": "content",
  "content": "content",
  "country": "country",
  "industry": "victimIndustry",
  "organization": "victimName",
  "site": "victimDomain",
  "region": "victimRegion",
  "subregion": "subregion",
  "date": "publishedDate",
  "published date": "publishedDate",
  "claim url": "claimUrl",
}

// Field length limits (based on typical PostgreSQL VARCHAR/TEXT limits)
const FIELD_LENGTH_LIMITS: { [key: string]: number } = {
  title: 500,
  category: 200,
  threatActor: 200,
  content: 10000, // TEXT field, but reasonable limit
  victimRegion: 200,
  victimIndustry: 200,
  victimName: 500,
  victimDomain: 500,
  country: 500,
  subregion: 200,
  claimUrl: 2000, // URLs can be long
}

// Valid MIME types for file uploads
const VALID_MIME_TYPES = [
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
  "application/vnd.ms-excel", // .xls
  "text/csv", // .csv
  "application/csv", // .csv alternative
]

/**
 * Format date from various formats to ISO string
 */
function formatDate(dateValue: any): string {
  if (!dateValue) return new Date().toISOString()

  // If it's already a Date object
  if (dateValue instanceof Date) {
    if (!isNaN(dateValue.getTime())) {
      return dateValue.toISOString()
    }
    return new Date().toISOString()
  }

  // If it's a string, try to parse it
  if (typeof dateValue === "string") {
    const cleaned = dateValue.trim()

    // Try parsing with date-fns (handles "dd MMM, yyyy" format)
    try {
      const parsedDate = parse(cleaned, "dd MMM, yyyy", new Date())
      if (isValid(parsedDate)) {
        return parsedDate.toISOString()
      }
    } catch {
      // Try without comma
      try {
        const parsedDate = parse(cleaned, "dd MMM yyyy", new Date())
        if (isValid(parsedDate)) {
          return parsedDate.toISOString()
        }
      } catch {
        // Continue to native Date parsing
      }
    }

    // Try native Date parsing (handles ISO, standard formats)
    try {
      const parsed = new Date(cleaned)
      if (!isNaN(parsed.getTime())) {
        return parsed.toISOString()
      }
    } catch {
      // Fall through to default
    }
  }

  // Fallback to current date
  return new Date().toISOString()
}

/**
 * Generate content if missing
 */
function generateContent(title: string, date: string): string {
  try {
    const dateObj = new Date(date)
    if (!isNaN(dateObj.getTime())) {
      const formattedDate = format(dateObj, "dd MMM, yyyy")
      return `${title} - Reported on ${formattedDate}`
    }
  } catch {
    // Fall through to simple format
  }
  return `${title} - Reported on ${date}`
}

/**
 * Normalize cell values like the CTI importer
 */
function normalizeCellValue(value: unknown): string | null {
  if (value === null || value === undefined) return null

  if (value instanceof Date) {
    return value.toISOString()
  }

  const stringValue = String(value).trim()
  if (
    stringValue === "" ||
    stringValue === "-" ||
    stringValue === "—" ||
    stringValue === "–" ||
    /^[-—–\s]+$/.test(stringValue)
  ) {
    return null
  }

  return stringValue
}

/**
 * Map spreadsheet row to claim data
 */
function mapRowToClaim(row: Record<string, unknown>, rowIndex: number): { data: any, errors: string[] } {
  const errors: string[] = []
  const claimData: any = {}

  // Map columns (case-insensitive, ignore extra columns)
  for (const [colName, value] of Object.entries(row)) {
    const normalizedCol = String(colName).toLowerCase().trim()
    const dbField = ALLOWED_COLUMNS[normalizedCol]

    if (dbField) {
      const cleanValue = normalizeCellValue(value)

      // Validate field length
      if (cleanValue !== null && FIELD_LENGTH_LIMITS[dbField]) {
        const maxLength = FIELD_LENGTH_LIMITS[dbField]
        if (cleanValue.length > maxLength) {
          errors.push(`Field "${colName}" exceeds maximum length of ${maxLength} characters (got ${cleanValue.length})`)
          // Truncate to prevent DB error, but still report the issue
          claimData[dbField] = cleanValue.substring(0, maxLength)
        } else {
          claimData[dbField] = cleanValue
        }
      } else {
        claimData[dbField] = cleanValue
      }
    }
    // Extra columns are ignored
  }

  // Validate required fields
  if (!claimData.title || claimData.title.trim() === "") {
    errors.push('Missing required field: title (column: "Incident Title" or "Title")')
  }

  if (!claimData.category || claimData.category.trim() === "") {
    errors.push('Missing required field: category (column: "Attack Type" or "Category")')
  }

  if (!claimData.threatActor || claimData.threatActor.trim() === "") {
    errors.push('Missing required field: threatActor (column: "Threat Actor" or "Threat Actor Name")')
  }

  // Generate content if missing
  if (!claimData.content || claimData.content.trim() === "" || claimData.content === "-") {
    if (claimData.title && claimData.publishedDate) {
      claimData.content = generateContent(claimData.title, claimData.publishedDate)
    } else if (claimData.title) {
      claimData.content = generateContent(claimData.title, new Date().toISOString())
    } else {
      errors.push("Cannot generate content: title is missing")
    }
  }

  // Parse and format date
  if (claimData.publishedDate) {
    claimData.publishedDate = formatDate(claimData.publishedDate)
  } else {
    claimData.publishedDate = new Date().toISOString()
  }

  // Set claimUrl to null if empty (displays as "N/A" in UI)
  if (!claimData.claimUrl || claimData.claimUrl.trim() === "" || claimData.claimUrl === "-") {
    claimData.claimUrl = null
  }

  return { data: claimData, errors }
}

/**
 * Generate unique claim ID with better collision prevention
 */
function generateClaimId(): string {
  // Use high-resolution time + full UUID for better uniqueness
  const timestamp = Date.now()
  const uuid = randomUUID().replace(/-/g, "") // Remove dashes for shorter ID
  const randomSuffix = Math.random().toString(36).substring(2, 8) // Additional randomness
  return `CL-MANUAL-${timestamp}-${uuid.substring(0, 12)}-${randomSuffix}`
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
 * Create a single claim (reuse logic from manual claim creation)
 */
async function createClaim(claimData: any, client?: any): Promise<string> {
  // Use provided client (for transactions) or default pool
  const queryClient = client || pool

  // Generate claim ID with improved uniqueness
  const claimId = generateClaimId()

  // Parse published date
  let publishedDateValue: Date | null = null
  if (claimData.publishedDate) {
    try {
      publishedDateValue = new Date(claimData.publishedDate)
      if (isNaN(publishedDateValue.getTime())) {
        publishedDateValue = new Date()
      }
    } catch {
      publishedDateValue = new Date()
    }
  } else {
    publishedDateValue = new Date()
  }

  // Convert string fields to arrays for country, victim_region, subregion
  const countryArray = stringToArray(claimData.country)
  const victimRegionArray = stringToArray(claimData.victimRegion)
  const subregionArray = stringToArray(claimData.subregion)

  // Insert claim
  await queryClient.query(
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
      claimData.title,
      claimData.category,
      claimData.content,
      publishedDateValue,
      claimData.threatActor,
      victimRegionArray,
      claimData.victimIndustry || null,
      claimData.victimName || null,
      claimData.victimDomain || null,
      countryArray,
      subregionArray,
      claimData.claimUrl || null,
      JSON.stringify([]), // image_uuids
      JSON.stringify([]), // tags
      "Manual",
      true, // is_manual
    ]
  )

  // Link threat actor if it exists in database
  try {
    const threatActorResult = await queryClient.query(
      `SELECT id FROM tip_threat_actors WHERE name = $1 AND is_active = TRUE LIMIT 1`,
      [claimData.threatActor]
    )

    if (threatActorResult.rows.length > 0) {
      const threatActorId = threatActorResult.rows[0].id
      await queryClient.query(
        `INSERT INTO tip_claim_threat_actors (claim_id, threat_actor_id, created_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (claim_id, threat_actor_id) DO NOTHING`,
        [claimId, threatActorId]
      )
    }
  } catch (linkError: any) {
    // Continue even if linking fails
    console.error("[Import Claims] Error linking threat actor:", linkError.message)
  }

  return claimId
}

/**
 * POST /api/threat/claim/import - Import claims from Excel/CSV file
 */
export async function POST(request: NextRequest) {
  const internalAuthResponse = await requireInternalPermission(request, ["create_edit_incidents"])
  if (internalAuthResponse) {
    return internalAuthResponse
  }

  try {
    // Get file from FormData
    const formData = await request.formData()
    const file = formData.get("file") as File

    if (!file) {
      return NextResponse.json(
        { error: "No file provided" },
        { status: 400 }
      )
    }

    // Validate file type by extension
    const fileName = file.name.toLowerCase()
    const isValidExtension = fileName.endsWith(".xlsx") || fileName.endsWith(".csv") || fileName.endsWith(".xls")

    if (!isValidExtension) {
      return NextResponse.json(
        { error: "Invalid file type. Please upload .xlsx, .xls, or .csv file" },
        { status: 400 }
      )
    }

    // Validate MIME type (additional security check)
    const mimeType = file.type
    const isValidMimeType = !mimeType || VALID_MIME_TYPES.includes(mimeType) ||
      mimeType.startsWith("text/") && fileName.endsWith(".csv")

    if (!isValidMimeType && mimeType) {
      // Log warning but don't block if extension is valid (some browsers don't send MIME type correctly)
      console.warn(`[Import Claims] MIME type mismatch: ${mimeType} for file ${fileName}`)
    }

    // Validate file size (max 5MB)
    const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File size exceeds 5MB limit" },
        { status: 400 }
      )
    }

    // Convert file to buffer (in memory)
    const arrayBuffer = await file.arrayBuffer()

    // Parse Excel/CSV file via xlsx (same import behavior, different parser library)
    let workbook: XLSX.WorkBook
    try {
      workbook = XLSX.read(arrayBuffer, {
        type: "array",
        cellDates: true,
        raw: false,
      })
    } catch (parseError: any) {
      return NextResponse.json(
        { error: `Failed to parse file: ${parseError.message}` },
        { status: 400 }
      )
    }

    // Get first worksheet
    if (workbook.SheetNames.length === 0) {
      return NextResponse.json(
        { error: "File contains no sheets" },
        { status: 400 }
      )
    }

    const worksheet = workbook.Sheets[workbook.SheetNames[0]]

    // Convert worksheet to row arrays
    const sheetRows = XLSX.utils.sheet_to_json<(string | number | boolean | Date | null)[]>(worksheet, {
      header: 1,
      defval: null,
      raw: false,
      blankrows: false,
    })

    if (!sheetRows.length) {
      return NextResponse.json(
        { error: "File contains no data rows" },
        { status: 400 }
      )
    }

    // First row is headers
    const headerRow = sheetRows[0] || []
    const headers: { [key: number]: string } = {}
    let maxColumn = 0

    headerRow.forEach((cell, index) => {
      const headerName = cell == null ? "" : String(cell).trim()
      if (headerName) {
        headers[index + 1] = headerName
        maxColumn = Math.max(maxColumn, index + 1)
      }
    })

    if (Object.keys(headers).length === 0) {
      return NextResponse.json(
        { error: "File contains no headers" },
        { status: 400 }
      )
    }

    // Convert rows to objects
    const rows: Record<string, unknown>[] = []
    for (let rowIndex = 1; rowIndex < sheetRows.length; rowIndex++) {
      const row = sheetRows[rowIndex] || []
      const rowData: Record<string, unknown> = {}

      // Iterate through all columns up to max column
      for (let colNumber = 1; colNumber <= maxColumn; colNumber++) {
        const headerName = headers[colNumber]
        if (headerName) {
          const cellValue = row[colNumber - 1]
          rowData[headerName] = normalizeCellValue(cellValue)
        }
      }

      // Only add row if it has at least one non-empty value
      if (Object.values(rowData).some((v) => v !== null && v !== undefined && v !== "")) {
        rows.push(rowData)
      }
    }

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "File contains no data rows" },
        { status: 400 }
      )
    }

    // Process rows in batches with transaction support
    const BATCH_SIZE = 50 // Increased for better performance with large files
    const results = {
      total: rows.length,
      created: 0,
      failed: 0,
      errors: [] as Array<{ row: number, error: string }>,
    }

    // Process rows in batches with transaction support
    // Each batch is processed in a transaction for atomicity
    for (let batchStart = 0; batchStart < rows.length; batchStart += BATCH_SIZE) {
      const batchEnd = Math.min(batchStart + BATCH_SIZE, rows.length)
      const batch = rows.slice(batchStart, batchEnd)

      // Start transaction for this batch
      const client = await pool.connect()

      try {
        await client.query("BEGIN")

        const batchResults = {
          created: 0,
          failed: 0,
          errors: [] as Array<{ row: number, error: string }>,
        }

        // Process each row in the batch
        for (let i = 0; i < batch.length; i++) {
          const row = batch[i]
          const globalIndex = batchStart + i
          const rowNumber = globalIndex + 2 // +2 because row 1 is header, row 2 is first data

          try {
            // Map and validate row
            const { data: claimData, errors: validationErrors } = mapRowToClaim(row, rowNumber)

            // If validation errors, skip this row
            if (validationErrors.length > 0) {
              batchResults.failed++
              batchResults.errors.push({
                row: rowNumber,
                error: `Row ${rowNumber}: ${validationErrors.join("; ")}`,
              })
              continue
            }

            // Create claim within transaction
            await createClaim(claimData, client)
            batchResults.created++
          } catch (error: any) {
            batchResults.failed++
            const errorMessage = error.message || "Unknown error"
            // Check for specific database errors
            if (error.code === "23505") { // Unique violation
              batchResults.errors.push({
                row: rowNumber,
                error: `Row ${rowNumber}: Duplicate claim ID (database constraint violation)`,
              })
            } else if (error.code === "23514") { // Check violation
              batchResults.errors.push({
                row: rowNumber,
                error: `Row ${rowNumber}: Data validation failed: ${errorMessage}`,
              })
            } else {
              batchResults.errors.push({
                row: rowNumber,
                error: `Row ${rowNumber}: ${errorMessage}`,
              })
            }
          }
        }

        // Commit transaction if batch had any successes or all failures are validation errors
        await client.query("COMMIT")

        // Update global results
        results.created += batchResults.created
        results.failed += batchResults.failed
        results.errors.push(...batchResults.errors)
      } catch (batchError: any) {
        // Rollback entire batch on critical error
        await client.query("ROLLBACK")

        // Mark all rows in batch as failed
        for (let i = 0; i < batch.length; i++) {
          const globalIndex = batchStart + i
          const rowNumber = globalIndex + 2
          results.failed++
          results.errors.push({
            row: rowNumber,
            error: `Row ${rowNumber}: Batch processing failed: ${batchError.message || "Unknown error"}`,
          })
        }

        console.error(`[Import Claims] Batch ${batchStart}-${batchEnd} failed:`, batchError)
      } finally {
        client.release()
      }

      // Small delay between batches to avoid overwhelming DB
      if (batchEnd < rows.length) {
        await new Promise((resolve) => setTimeout(resolve, 50))
      }
    }

    // Limit errors array to prevent response size issues (max 100 errors)
    const MAX_ERRORS_TO_RETURN = 100
    const errorsToReturn = results.errors.slice(0, MAX_ERRORS_TO_RETURN)
    const hasMoreErrors = results.errors.length > MAX_ERRORS_TO_RETURN

    return NextResponse.json({
      success: true,
      total: results.total,
      created: results.created,
      failed: results.failed,
      errors: errorsToReturn,
      ...(hasMoreErrors && {
        errorMessage: `Showing first ${MAX_ERRORS_TO_RETURN} of ${results.errors.length} errors. Check server logs for complete error list.`,
      }),
    })
  } catch (error: any) {
    console.error("[Import Claims] Error:", error)
    return NextResponse.json(
      {
        error: error.message || "Failed to import claims",
      },
      { status: 500 }
    )
  }
}
