import { NextRequest, NextResponse } from "next/server"
import * as XLSX from "xlsx"

import { getAuthTokenFromRequest } from "@/lib/auth-utils"

type ExportRow = Record<string, string | number | boolean | null | undefined>

export async function POST(request: NextRequest) {
  try {
    if (!getAuthTokenFromRequest(request)) {
      return NextResponse.json({ error: "Authorization required" }, { status: 401 })
    }

    const body = await request.json()
    const rows = body?.rows as ExportRow[] | undefined
    const headers = Array.isArray(body?.headers) ? body.headers.filter((value: unknown): value is string => typeof value === "string") : []
    const sheetName = typeof body?.sheetName === "string" ? body.sheetName : "Export"
    const filename = typeof body?.filename === "string" ? body.filename : undefined

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: "rows array is required and must not be empty" }, { status: 400 })
    }

    const effectiveHeaders =
      headers.length > 0 ? headers : Object.keys(rows[0] ?? {})

    const worksheet = XLSX.utils.json_to_sheet(rows, { header: effectiveHeaders })
    worksheet["!cols"] = effectiveHeaders.map((header) => ({
      wch: Math.min(Math.max(String(header).length + 2, 14), 40),
    }))

    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31) || "Export")

    const fallbackName = `leaks-export-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.xlsx`
    const safeName = (filename ?? fallbackName).replace(/[^\w\s.-]/gi, "_")

    const buffer = XLSX.write(workbook, {
      type: "buffer",
      bookType: "xlsx",
    }) as Buffer

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${safeName}"`,
        "Content-Length": String(buffer.length),
      },
    })
  } catch (error) {
    console.error("[export/leaks-xlsx]", error)
    return NextResponse.json({ error: "Export failed" }, { status: 500 })
  }
}
