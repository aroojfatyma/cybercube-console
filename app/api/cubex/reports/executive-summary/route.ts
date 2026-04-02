import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"
import { generateBrandProtectionSummary } from "@/lib/ai/generate-brand-protection-summary"
import {
  buildExecutiveSummaryHtml,
  type ExecutiveSummaryData,
} from "@/lib/reports/executive-summary-template"
import { buildExecutiveSummaryHtmlArabic } from "@/lib/reports/executive-summary-template-ar"
import {
  incidentDistributionLabelToAr,
  timeRangeToArabic,
} from "@/lib/reports/report-ar-labels"
import { htmlToPdfBuffer } from "@/lib/reports/html-to-pdf"

type DashboardDataPayload = {
  totalIncidents: number
  statusBreakdown: Record<string, number>
  platformDistribution: Record<string, number>
  incidentTypeDistribution?: Record<string, number>
  detectionSourceDistribution?: {
    cybercube?: number
    member?: number
  }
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
      language,
    }: {
      dashboardData: DashboardDataPayload
      orgName: string
      periodStart: string
      periodEnd: string
      timeRangeLabel: string
      format?: "pdf"
      language?: string
    } = body

    const isArabic =
      language === "Arabic" || language === "ar" || language === "العربية"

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
      incidentTypeDistribution = {},
      detectionSourceDistribution,
      severityDistribution = {
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
      },
    } = dashboardData

    let aiSummaryText = isArabic
      ? "لا تتوفر رؤى لهذه الفترة."
      : "No insights available for this period."
    try {
      aiSummaryText = await generateBrandProtectionSummary({
        dashboardData,
        brandName: orgName,
        periodStart: periodStart || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        periodEnd: periodEnd || new Date().toISOString().slice(0, 10),
        outputLanguage: isArabic ? "ar" : "en",
      })
    } catch (e) {
      console.warn("AI summary generation failed:", e)
    }

    const totalTakedown = statusBreakdown["Takedown Completed"] ?? 0
    const activeMonitoring =
      (statusBreakdown["Awaiting Feedback"] ?? 0) + (statusBreakdown["Work In Progress"] ?? 0)

    const entries = Object.entries(
      Object.keys(incidentTypeDistribution).length > 0 ? incidentTypeDistribution : platformDistribution,
    ).filter(([, v]) => (v as number) > 0)
    const maxCount = entries.length > 0 ? Math.max(...entries.map(([, v]) => v as number)) : 1
    const incidentDistribution = entries
      .sort((a, b) => (b[1] as number) - (a[1] as number))
      .slice(0, 4)
      .map(([label, value]) => ({
        label: isArabic ? incidentDistributionLabelToAr(label) : label,
        value: value as number,
        widthPercent: maxCount > 0 ? ((value as number) / maxCount) * 100 : 0,
      }))

    const detectionCyberCubeFromPayload = Math.max(0, Number(detectionSourceDistribution?.cybercube ?? 0))
    const detectionMemberFromPayload = Math.max(0, Number(detectionSourceDistribution?.member ?? 0))
    const hasRealDetectionBreakdown = detectionCyberCubeFromPayload + detectionMemberFromPayload > 0

    const detectionTotal = hasRealDetectionBreakdown
      ? detectionCyberCubeFromPayload + detectionMemberFromPayload
      : totalTakedown || totalIncidents
    const detectionCyberCube = hasRealDetectionBreakdown
      ? detectionCyberCubeFromPayload
      : Math.round(detectionTotal * 0.7)
    const detectionMember = hasRealDetectionBreakdown
      ? detectionMemberFromPayload
      : detectionTotal - detectionCyberCube

    const now = new Date()
    const generatedDate = isArabic
      ? now.toLocaleDateString("ar-SA", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : now.toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })
    const aiTimestamp = isArabic
      ? `آخر تحديث: ${now.toLocaleString("ar-SA", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} UTC`
      : `Last updated: ${now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })} ${now.toTimeString().slice(0, 5)} UTC`

    const periodLabelResolved = timeRangeLabel || "Last 30 days"
    const templateData: ExecutiveSummaryData = {
      logoDataUri: getLogoDataUri(),
      orgName: orgName || "Organization",
      periodLabel: isArabic ? timeRangeToArabic(periodLabelResolved) : periodLabelResolved,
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

    const html = isArabic
      ? buildExecutiveSummaryHtmlArabic(templateData)
      : buildExecutiveSummaryHtml(templateData)

    if (format === "pdf") {
      const pdfBuffer = await htmlToPdfBuffer(html, { waitForFonts: isArabic })
      const base = `cubex-executive-summary-${orgName.replace(/[^a-z0-9]/gi, "-").toLowerCase()}-${periodStart}`
      const filename = isArabic ? `${base}-ar.pdf` : `${base}.pdf`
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
