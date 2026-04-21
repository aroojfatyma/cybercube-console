import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"
import {
  isBrandImpersonationType,
  isFakeSocialMediaAdsType,
  isSocialMediaDetailedIncidentType,
} from "@/lib/reports/social-media-detailed-types"
import {
  inferPlatformBucket,
  getPlatformFaviconDomain,
  getPlatformLabel,
} from "@/lib/reports/social-media-platform-buckets"
import {
  getSocialMediaDetailedStrings,
  type SocialMediaDetailedLocaleStrings,
} from "@/lib/reports/social-media-detailed-strings"
import {
  buildSocialMediaDetailedReportHtml,
  buildSocialMediaDetailedCoverHtml,
  buildSocialMediaDetailedBodyHtml,
  type SocialMediaDetailedReportData,
} from "@/lib/reports/social-media-detailed-template"
import { htmlToPdfBuffer } from "@/lib/reports/html-to-pdf"
import { mergePdfBuffers } from "@/lib/reports/merge-pdf-buffers"
import { buildSocialMediaPdfFooterTemplate } from "@/lib/reports/social-media-pdf-footer-templates"
import { timeRangeToArabic } from "@/lib/reports/report-ar-labels"

/** Aligns with client-side statusFromApiFormat in hooks/use-threats.tsx */
function normalizeIncidentStatus(raw: string | undefined): string {
  const statusLower = (raw || "").toLowerCase().trim()
  const statusMap: Record<string, string> = {
    "awaiting feedback": "Awaiting Feedback",
    "work in progress": "Work In Progress",
    "in progress": "Work In Progress",
    monitor: "Awaiting Feedback",
    "takedown completed": "Takedown Completed",
    closed: "Closed",
    approved: "Approved",
    rejected: "Rejected",
  }
  return statusMap[statusLower] || (typeof raw === "string" && raw.trim() ? raw.trim() : "Awaiting Feedback")
}

type IncidentPayload = {
  platformSource?: string
  platformSourceLabel?: string
  platformSourceIconUrl?: string
  url?: string
  type?: string
  severity?: string
  status?: string
  added?: string
}

type PlatformRow = {
  label: string
  count: number
  faviconDomain?: string
  faviconUrl?: string
}

/** Avoid runaway PDF generation if the client sends a huge array. */
const MAX_INCIDENTS = 5000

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

/** Default unknown/empty severity to Medium (matches client normalizeSeverity behavior). */
function bucketSeverity(raw: string | undefined): "critical" | "high" | "medium" | "low" {
  const x = (raw || "medium").trim().toLowerCase()
  if (x === "critical") return "critical"
  if (x === "high") return "high"
  if (x === "low") return "low"
  return "medium"
}

function severityToClass(s: string): "crit" | "high" | "med" | "low" {
  const b = bucketSeverity(s)
  if (b === "critical") return "crit"
  if (b === "high") return "high"
  if (b === "low") return "low"
  return "med"
}

function localizeSeverity(
  severity: string,
  locale: "en" | "ar",
  strings: SocialMediaDetailedLocaleStrings,
): string {
  const x = bucketSeverity(severity)
  if (locale === "ar") {
    if (x === "critical") return strings.sevCritical
    if (x === "high") return strings.sevHigh
    if (x === "low") return strings.sevLow
    return strings.sevMedium
  }
  if (x === "critical") return "Critical"
  if (x === "high") return "High"
  if (x === "low") return "Low"
  return "Medium"
}

function formatTableDate(iso: string, locale: "en" | "ar"): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) {
    return (iso || "").slice(0, 10)
  }
  return locale === "ar"
    ? d.toLocaleDateString("ar-SA", { year: "numeric", month: "short", day: "numeric" })
    : d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
}

function normalizeOptionalText(value: string | undefined): string | undefined {
  if (typeof value !== "string") return undefined
  const normalized = value.trim()
  return normalized || undefined
}

function resolveIncidentSource(
  incident: IncidentPayload,
  locale: "en" | "ar",
): {
  label: string
  faviconDomain?: string
  faviconUrl?: string
  groupingKey: string
} {
  const platformSource = incident.platformSource || ""
  const url = (incident.url || "").trim()
  const backendLabel = normalizeOptionalText(incident.platformSourceLabel)
  const backendIconUrl = normalizeOptionalText(incident.platformSourceIconUrl)
  const bucket = inferPlatformBucket(platformSource, url)
  const fallbackLabel = getPlatformLabel(bucket, locale)

  return {
    label: backendLabel ?? fallbackLabel,
    faviconDomain: getPlatformFaviconDomain(bucket),
    faviconUrl: backendIconUrl,
    groupingKey: (backendLabel || bucket).trim().toLowerCase(),
  }
}

function buildPlatformRows(
  incidents: IncidentPayload[],
  locale: "en" | "ar",
): PlatformRow[] {
  const grouped = new Map<string, PlatformRow & { rank: number }>()

  incidents.forEach((incident, index) => {
    const source = resolveIncidentSource(incident, locale)
    const existing = grouped.get(source.groupingKey)

    if (existing) {
      existing.count += 1
      if (!existing.faviconUrl && source.faviconUrl) {
        existing.faviconUrl = source.faviconUrl
      }
      if (!existing.faviconDomain && source.faviconDomain) {
        existing.faviconDomain = source.faviconDomain
      }
      return
    }

    grouped.set(source.groupingKey, {
      label: source.label,
      count: 1,
      faviconDomain: source.faviconDomain,
      faviconUrl: source.faviconUrl,
      rank: index,
    })
  })

  const sorted = [...grouped.values()].sort((a, b) => b.count - a.count || a.rank - b.rank)
  const top5 = sorted.slice(0, 5)
  const restSum = sorted.slice(5).reduce((sum, row) => sum + row.count, 0)

  const rows: PlatformRow[] = top5.map(({ label, count, faviconDomain, faviconUrl }) => ({
    label,
    count,
    faviconDomain,
    faviconUrl,
  }))

  if (restSum > 0) {
    rows.push({
      label: locale === "ar" ? "أخرى" : "Others",
      count: restSum,
    })
  }

  return rows
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      orgName: orgNameRaw,
      periodStart,
      periodEnd,
      timeRangeLabel,
      format,
      language,
      incidents: rawIncidents,
    }: {
      orgName: unknown
      periodStart?: string
      periodEnd?: string
      timeRangeLabel?: string
      format?: "pdf"
      language?: string
      incidents?: unknown
    } = body

    const isArabic =
      language === "Arabic" || language === "ar" || language === "العربية"
    const locale: "en" | "ar" = isArabic ? "ar" : "en"

    if (typeof orgNameRaw !== "string" || !orgNameRaw.trim()) {
      return NextResponse.json({ error: "orgName is required" }, { status: 400 })
    }
    const orgName = orgNameRaw.trim()

    const list = Array.isArray(rawIncidents) ? rawIncidents : []
    if (list.length > MAX_INCIDENTS) {
      console.warn(`[Social Media Detailed] Truncating incidents from ${list.length} to ${MAX_INCIDENTS}`)
    }
    const capped = list.slice(0, MAX_INCIDENTS)
    const incidents = (capped as IncidentPayload[]).filter(
      (i) => i != null && typeof i === "object" && isSocialMediaDetailedIncidentType(i.type),
    )

    const strings = getSocialMediaDetailedStrings(locale)
    const now = new Date()
    const generatedDate =
      locale === "ar"
        ? now.toLocaleDateString("ar-SA", { year: "numeric", month: "long", day: "numeric" })
        : now.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })

    const periodLabelRaw = timeRangeLabel || "Last 30 days"
    const periodLabel =
      locale === "ar" ? timeRangeToArabic(periodLabelRaw) : periodLabelRaw

    const kpis = {
      total: incidents.length,
      inProgress: incidents.filter((i) => normalizeIncidentStatus(i.status) === "Work In Progress").length,
      awaitingFeedback: incidents.filter((i) => normalizeIncidentStatus(i.status) === "Awaiting Feedback").length,
      takedownCompleted: incidents.filter((i) => normalizeIncidentStatus(i.status) === "Takedown Completed").length,
    }

    const platformRows = buildPlatformRows(incidents, locale)

    const typeDistribution = {
      brand: incidents.filter((i) => isBrandImpersonationType(i.type)).length,
      fakeAds: incidents.filter((i) => isFakeSocialMediaAdsType(i.type)).length,
    }

    const severity = {
      critical: incidents.filter((i) => bucketSeverity(i.severity) === "critical").length,
      high: incidents.filter((i) => bucketSeverity(i.severity) === "high").length,
      medium: incidents.filter((i) => bucketSeverity(i.severity) === "medium").length,
      low: incidents.filter((i) => bucketSeverity(i.severity) === "low").length,
    }

    const tableRows = [...incidents]
      .sort((a, b) => {
        const ta = new Date(a.added || "").getTime()
        const tb = new Date(b.added || "").getTime()
        return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta)
      })
      .map((i) => {
        const sourceLabel = resolveIncidentSource(i, locale).label
        const sevRaw = i.severity
        return {
          dateStr: formatTableDate(i.added || "", locale),
          url: (i.url || "").trim() || "—",
          sourceLabel,
          severityLabel: localizeSeverity(sevRaw || "medium", locale, strings),
          statusLabel: normalizeIncidentStatus(i.status),
          severityClass: severityToClass(sevRaw ?? "medium"),
        }
      })

    const data: SocialMediaDetailedReportData = {
      locale,
      strings,
      logoDataUri: getLogoDataUri(),
      orgName,
      periodLabel,
      generatedDate,
      kpis,
      platformRows,
      typeDistribution,
      severity,
      tableRows,
    }

    const html = buildSocialMediaDetailedReportHtml(data)

    if (format === "pdf") {
      const coverHtml = buildSocialMediaDetailedCoverHtml(data)
      const bodyHtml = buildSocialMediaDetailedBodyHtml(data)
      const coverPdf = await htmlToPdfBuffer(coverHtml, {
        waitForFonts: isArabic,
        pageMargins: {
          top: "0",
          bottom: "0",
          left: "0",
          right: "0",
        },
      })
      const bodyPdf = await htmlToPdfBuffer(bodyHtml, {
        waitForFonts: isArabic,
        waitForImages: true,
        pageMargins: {
          top: "18mm",
          bottom: "36mm",
          left: "11mm",
          right: "11mm",
        },
        pdfHeaderFooter: {
          display: true,
          footerTemplate: buildSocialMediaPdfFooterTemplate(locale),
        },
      })
      const pdfBuffer = await mergePdfBuffers([coverPdf, bodyPdf])
      const ps = (periodStart || "").replace(/[^0-9-]/g, "") || "range"
      const base = `cubex-social-media-detailed-${orgName.replace(/[^a-z0-9]/gi, "-").toLowerCase()}-${ps}`
      const filename = isArabic ? `${base}-ar.pdf` : `${base}.pdf`
      return new NextResponse(new Uint8Array(pdfBuffer), {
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
    console.error("[Social Media Detailed] Error:", error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
