import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"
import {
  buildExecutiveSummaryHtml,
  type ExecutiveSummaryData,
} from "@/lib/reports/executive-summary-template"
import { htmlToPdfBuffer } from "@/lib/reports/html-to-pdf"

type DashboardDataPayload = {
  totalIncidents: number
  statusBreakdown: Record<string, number>
  platformDistribution: Record<string, number>
  monitoredIncidents?: { total: number; breakdown: Record<string, number> }
  severityDistribution: {
    critical: number
    high: number
    medium: number
    low: number
  }
}

function getLogoDataUri(): string {
  const fallback =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
  for (const name of ["cybercube-report-logo.png", "logo.png", "cyber-cube-logo.png"]) {
    try {
      const logoPath = path.join(process.cwd(), "public", name)
      if (fs.existsSync(logoPath)) {
        const buf = fs.readFileSync(logoPath)
        if (buf.length > 0) {
          return `data:image/png;base64,${buf.toString("base64")}`
        }
      }
    } catch {
      //
    }
  }
  return fallback
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      dashboardData,
      orgName,
      periodStart,
      periodEnd,
      timeRangeLabel,
      format,
    }: {
      dashboardData: DashboardDataPayload
      orgName: string
      periodStart: string
      periodEnd: string
      timeRangeLabel: string
      format?: "pdf"
    } = body

    if (!dashboardData || !orgName) {
      return NextResponse.json(
        { error: "dashboardData and orgName are required" },
        { status: 400 },
      )
    }

    const {
      totalIncidents = 0,
      statusBreakdown = {},
      platformDistribution = {},
      severityDistribution = {
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
      },
    } = dashboardData

    let aiSummaryText = "No insights available for this period."
    try {
      const baseUrl = request.nextUrl.origin
      const aiRes = await fetch(`${baseUrl}/api/dashboard/ai-summary`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dashboardData,
          brandName: orgName,
          periodStart: periodStart || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
          periodEnd: periodEnd || new Date().toISOString().slice(0, 10),
        }),
      })
      if (aiRes.ok) {
        const aiJson = await aiRes.json()
        if (aiJson.summary) aiSummaryText = aiJson.summary
      }
    } catch (e) {
      console.warn("AI summary fetch failed:", e)
    }

    const totalTakedown = statusBreakdown["Takedown Completed"] ?? 0
    const activeMonitoring =
      (statusBreakdown["Awaiting Feedback"] ?? 0) + (statusBreakdown["Work In Progress"] ?? 0)

    const entries = Object.entries(platformDistribution).filter(([, v]) => (v as number) > 0)
    const maxCount = entries.length > 0 ? Math.max(...entries.map(([, v]) => v as number)) : 1
    const incidentDistribution = entries
      .sort((a, b) => (b[1] as number) - (a[1] as number))
      .slice(0, 6)
      .map(([label, value]) => ({
        label,
        value: value as number,
        widthPercent: maxCount > 0 ? ((value as number) / maxCount) * 100 : 0,
      }))

    const detectionTotal = totalTakedown || totalIncidents
    const detectionCyberCube = Math.round(detectionTotal * 0.7)
    const detectionMember = detectionTotal - detectionCyberCube

    const now = new Date()
    const generatedDate = now.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })
    const aiTimestamp = `Last updated: ${now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })} ${now.toTimeString().slice(0, 5)} UTC`

    const templateData: ExecutiveSummaryData = {
      logoDataUri: getLogoDataUri(),
      orgName: orgName || "Organization",
      periodLabel: timeRangeLabel || "Last 30 days",
      generatedDate,
      totalIncidents,
      totalTakedown,
      mttr: "—",
      mttrTrend: "—",
      activeMonitoring,
      activeMonitoringTrend: "\u00A0",
      aiSummaryText,
      aiTimestamp,
      incidentDistribution,
      detectionTotal,
      detectionCyberCube,
      detectionMember,
      severityCritical: severityDistribution.critical ?? 0,
      severityHigh: severityDistribution.high ?? 0,
      severityMedium: severityDistribution.medium ?? 0,
      severityLow: severityDistribution.low ?? 0,
    }

    const html = buildExecutiveSummaryHtml(templateData)

    if (format === "pdf") {
      const pdfBuffer = await htmlToPdfBuffer(html)
      const filename = `cubex-executive-summary-${orgName.replace(/[^a-z0-9]/gi, "-").toLowerCase()}-${periodStart}.pdf`
      return new NextResponse(pdfBuffer, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Content-Length": String(pdfBuffer.length),
        },
      })
    }

    return NextResponse.json({ html })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to generate report"
    console.error("[Executive Summary] Error:", error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
