import { NextRequest, NextResponse } from "next/server"
import { getAuthTokenFromRequest } from "@/lib/auth-utils"
import type { IncidentForExport } from "@/app/cubex/(cubex-app)/threats-hub/utils/exportIncidents"
import { HEADERS, rowFromIncident } from "@/app/cubex/(cubex-app)/threats-hub/utils/exportIncidents"
import { getIncidentTypeDescription } from "@/lib/incident-type-descriptions"
import * as XLSX from "xlsx"

export async function POST(request: NextRequest) {
  try {
    if (!getAuthTokenFromRequest(request)) {
      return NextResponse.json(
        { error: "Authorization required" },
        { status: 401 },
      )
    }

    const body = await request.json()
    const incidents = body?.incidents as IncidentForExport[] | undefined
    const filename = typeof body?.filename === "string" ? body.filename : undefined

    if (!Array.isArray(incidents) || incidents.length === 0) {
      return NextResponse.json(
        { error: "incidents array is required and must not be empty" },
        { status: 400 },
      )
    }

    const enriched: IncidentForExport[] = incidents.map((inc) => {
      const summaryTrimmed = inc.summary?.trim()
      if (summaryTrimmed) return inc
      const typeDesc = getIncidentTypeDescription(inc.type)
      return { ...inc, summary: typeDesc?.description ?? "" }
    })

    const rows = enriched.map(rowFromIncident)
    const worksheet = XLSX.utils.json_to_sheet(rows, { header: [...HEADERS] })

    const colWidths = HEADERS.map((h) => ({
      wch: Math.min(Math.max(h.length, 10), 50),
    }))
    worksheet["!cols"] = colWidths

    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Incidents")

    const name =
      filename ??
      `threats-export-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.xlsx`

    const buffer = XLSX.write(workbook, {
      type: "buffer",
      bookType: "xlsx",
    }) as Buffer

    const safeName = name.replace(/[^\w\s.-]/gi, "_")

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${safeName}"`,
        "Content-Length": String(buffer.length),
      },
    })
  } catch (err) {
    console.error("[export/incidents-xlsx]", err)
    return NextResponse.json(
      { error: "Export failed" },
      { status: 500 },
    )
  }
}
