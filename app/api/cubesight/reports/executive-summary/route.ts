import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"
import { htmlToPdfBuffer } from "@/lib/reports/html-to-pdf"
import {
  buildEasmExecutiveSummaryHtml,
  type EasmExecutiveSummaryTemplateData,
} from "@/lib/reports/easm-executive-summary-template"
import { buildEasmExecutiveSummaryHtmlArabic } from "@/lib/reports/easm-executive-summary-template-ar"
import { generateEasmExecutiveInsights } from "@/lib/ai/generate-easm-executive-insights"

type ReportBody = {
  orgName: string
  periodStart: string
  periodEnd: string
  timeRangeLabel: string
  format?: "pdf"
  language?: "English" | "Arabic" | "en" | "ar"
  reportData: {
    securityScore: number
    riskLevel: string
    totalAssets: number
    totalFindings: number
    severity: {
      critical: number
      high: number
      medium: number
      low: number
      info: number
    }
    categories: {
      misconfiguration: number
      vulnerability: number
      shadowIt: number
      other: number
    }
    services: {
      total: number
      https: number
      ssh: number
      rdp: number
      other: number
    }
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

function normalizeLanguage(language?: string): "en" | "ar" {
  if (!language) return "en"
  return language === "Arabic" || language === "ar" ? "ar" : "en"
}

function formatGeneratedDate(locale: "en" | "ar"): string {
  const now = new Date()
  if (locale === "ar") {
    return now.toLocaleDateString("ar-SA", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  }
  return now.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })
}

function localizeRiskLevel(riskLevel: string | undefined, locale: "en" | "ar"): string {
  const fallback = locale === "ar" ? "غير متوفر" : "Unavailable"
  const raw = (riskLevel || "").trim()
  if (!raw) return fallback
  if (locale === "en") return raw

  const normalized = raw.toLowerCase().replace(/\s+/g, " ")
  if (normalized.includes("critical")) return "مخاطر حرجة"
  if (normalized.includes("high")) return "مخاطر عالية"
  if (normalized.includes("moderate") || normalized.includes("medium")) return "مخاطر متوسطة"
  if (normalized.includes("low")) return "مخاطر منخفضة"
  if (normalized.includes("minimal")) return "مخاطر طفيفة"
  return raw
}

function localizeTimeRangeLabel(timeRangeLabel: string | undefined, locale: "en" | "ar"): string {
  const raw = (timeRangeLabel || "").trim()
  const fallback = locale === "ar" ? "آخر 30 يوم" : "Last 30 days"
  if (!raw) return fallback
  if (locale === "en") return raw

  const normalized = raw.toLowerCase().replace(/\s+/g, " ")
  if (normalized === "last 24 hours") return "آخر 24 ساعة"
  if (normalized === "last 7 days") return "آخر 7 أيام"
  if (normalized === "last 30 days") return "آخر 30 يوم"
  if (normalized === "last 90 days") return "آخر 90 يوم"
  if (normalized === "last year" || normalized === "last 12 months") return "آخر سنة"
  if (normalized === "custom range") return "نطاق مخصص"
  return raw
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as ReportBody
    const { orgName, periodStart, periodEnd, timeRangeLabel, format, language, reportData } = body

    if (!orgName || !reportData) {
      return NextResponse.json(
        { error: "orgName and reportData are required" },
        { status: 400 },
      )
    }

    const locale = normalizeLanguage(language)
    const localizedRiskLevel = localizeRiskLevel(reportData.riskLevel, locale)
    const localizedTimeRangeLabel = localizeTimeRangeLabel(timeRangeLabel, locale)
    const aiInsights = await generateEasmExecutiveInsights({
      orgName,
      timeRange: localizedTimeRangeLabel,
      securityScore: Number(reportData.securityScore) || 0,
      riskLevel: localizedRiskLevel,
      totalAssets: Number(reportData.totalAssets) || 0,
      totalFindings: Number(reportData.totalFindings) || 0,
      severity: {
        critical: Number(reportData.severity?.critical) || 0,
        high: Number(reportData.severity?.high) || 0,
        medium: Number(reportData.severity?.medium) || 0,
        low: Number(reportData.severity?.low) || 0,
        info: Number(reportData.severity?.info) || 0,
      },
      categories: {
        misconfiguration: Number(reportData.categories?.misconfiguration) || 0,
        vulnerability: Number(reportData.categories?.vulnerability) || 0,
        shadowIt: Number(reportData.categories?.shadowIt) || 0,
        other: Number(reportData.categories?.other) || 0,
      },
      services: {
        total: Number(reportData.services?.total) || 0,
        https: Number(reportData.services?.https) || 0,
        ssh: Number(reportData.services?.ssh) || 0,
        rdp: Number(reportData.services?.rdp) || 0,
        other: Number(reportData.services?.other) || 0,
      },
      outputLanguage: locale,
    })

    const templateData: EasmExecutiveSummaryTemplateData = {
      logoDataUri: getLogoDataUri(),
      orgName: orgName || "Organization",
      timeRangeLabel: localizedTimeRangeLabel,
      generatedDate: formatGeneratedDate(locale),
      securityScore: Number(reportData.securityScore) || 0,
      riskLevel: localizedRiskLevel,
      totalAssets: Number(reportData.totalAssets) || 0,
      totalFindings: Number(reportData.totalFindings) || 0,
      severity: {
        critical: Number(reportData.severity?.critical) || 0,
        high: Number(reportData.severity?.high) || 0,
        medium: Number(reportData.severity?.medium) || 0,
        low: Number(reportData.severity?.low) || 0,
        info: Number(reportData.severity?.info) || 0,
      },
      categories: {
        misconfiguration: Number(reportData.categories?.misconfiguration) || 0,
        vulnerability: Number(reportData.categories?.vulnerability) || 0,
        shadowIt: Number(reportData.categories?.shadowIt) || 0,
        other: Number(reportData.categories?.other) || 0,
      },
      services: {
        total: Number(reportData.services?.total) || 0,
        https: Number(reportData.services?.https) || 0,
        ssh: Number(reportData.services?.ssh) || 0,
        rdp: Number(reportData.services?.rdp) || 0,
        other: Number(reportData.services?.other) || 0,
      },
      aiInsights,
    }

    const html =
      locale === "ar"
        ? buildEasmExecutiveSummaryHtmlArabic(templateData)
        : buildEasmExecutiveSummaryHtml(templateData)

    if (format === "pdf") {
      const pdfBuffer = await htmlToPdfBuffer(html, { waitForFonts: locale === "ar" })
      const safeOrg = orgName.replace(/[^a-z0-9]/gi, "-").toLowerCase()
      const safeDate = (periodStart || periodEnd || "range").replace(/[^0-9-]/g, "")
      const filenameBase = `cubesight-easm-executive-summary-${safeOrg}-${safeDate || "range"}`
      const filename = locale === "ar" ? `${filenameBase}-ar.pdf` : `${filenameBase}.pdf`
      return new NextResponse(new Uint8Array(pdfBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Content-Length": String(pdfBuffer.length),
        },
      })
    }

    return NextResponse.json({ html, aiInsights })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to generate report"
    console.error("[CubeSight EASM Executive Summary] Error:", error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

