import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"
import {
  buildIncidentReportHtml,
  type IncidentReportData,
} from "@/lib/reports/incident-report-template"
import { htmlToPdfBuffer } from "@/lib/reports/html-to-pdf"
import { formatPlatformSourceLabel } from "@/lib/platform-source"

type IncidentReportPayload = {
  organizationName: string
  incidentUrl: string
  incidentType: string
  platformSource?: string
  platformSourceLabel?: string
  incidentStatus: string
  incidentDate: string
  severity: string
  screenshotUrl?: string
  screenshotBase64?: string
}

function resolvePlatformSourceLabel(platformSource: string | undefined, platformSourceLabel: string | undefined): string {
  if (typeof platformSourceLabel === "string" && platformSourceLabel.trim()) {
    return platformSourceLabel.trim()
  }
  return formatPlatformSourceLabel(platformSource || "unknown")
}

const INCIDENT_SUMMARY_SYSTEM_PROMPT = `You are a cybersecurity analyst generating an Incident Summary and Recommendations for a security operations platform.

Output Format: You must respond with valid JSON only, no other text. Use this exact structure:
{
  "summary": "<Single paragraph, 70–90 words>",
  "recommendations": ["<Bullet 1>", "<Bullet 2>", "<Bullet 3>", "<Optional Bullet 4>"]
}

AI Incident Summary rules:
- Write one concise paragraph of approximately 70–90 words.
- Base your analysis only on what is visually observable in the provided incident screenshot (if any) and the supplied incident metadata.
- Do not assume hidden behavior, payloads, technical exploitation, or backend activity.
- Clearly explain how this incident relates to the organization, such as potential brand misuse, impersonation, or user exposure, strictly based on visible evidence.
- Maintain a professional, factual, and neutral tone.
- Avoid definitive claims unless they are clearly supported by what is visible.

Recommendations rules:
- Provide 3–4 bullet points only.
- Recommendations must be generic, practical, and advisory in nature.
- Avoid urgent, alarming, or high-pressure language (e.g. no "immediate," "critical," or "emergency").
- Focus on monitoring, review, validation, and preventive best practices.
- Do not assign blame or imply that a compromise has been confirmed.

Tone & Style: Executive-friendly, SOC-ready, clear and objective, non-stressful for stakeholders. No emojis. No markdown beyond the JSON structure.`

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

async function fetchScreenshotDataUri(
  screenshotUrl: string | undefined,
  screenshotBase64: string | undefined,
  origin: string,
): Promise<string | null> {
  if (screenshotBase64 && screenshotBase64.trim()) {
    const trimmed = screenshotBase64.trim()
    if (trimmed.startsWith("data:")) return trimmed
    return `data:image/png;base64,${trimmed}`
  }
  if (!screenshotUrl || !screenshotUrl.trim()) return null
  const url =
    screenshotUrl.startsWith("http") ? screenshotUrl : `${origin}${screenshotUrl.startsWith("/") ? "" : "/"}${screenshotUrl}`
  try {
    const res = await fetch(url, { cache: "no-store" })
    if (!res.ok) return null
    const buf = Buffer.from(await res.arrayBuffer())
    const base64 = buf.toString("base64")
    const contentType = res.headers.get("content-type") || "image/png"
    return `data:${contentType};base64,${base64}`
  } catch {
    return null
  }
}

function parseAiResponse(content: string): { summary: string; recommendations: string[] } {
  const trimmed = (content || "").trim()
  const jsonMatch = trimmed.match(/\{[\s\S]*\}/)
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]) as { summary?: string; recommendations?: string[] }
      return {
        summary: typeof parsed.summary === "string" ? parsed.summary : "No summary available.",
        recommendations: Array.isArray(parsed.recommendations)
          ? parsed.recommendations.filter((r): r is string => typeof r === "string")
          : [],
      }
    } catch {
      // fallback below
    }
  }
  return {
    summary: trimmed || "No summary available.",
    recommendations: [],
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      organizationName,
      incidentUrl,
      incidentType,
      platformSource,
      platformSourceLabel,
      incidentStatus,
      incidentDate,
      severity,
      screenshotUrl,
      screenshotBase64,
    }: IncidentReportPayload = body

    if (!organizationName || !incidentUrl) {
      return NextResponse.json(
        { error: "organizationName and incidentUrl are required" },
        { status: 400 },
      )
    }

    const origin = request.nextUrl.origin
    const screenshotDataUri = await fetchScreenshotDataUri(
      screenshotUrl,
      screenshotBase64,
      origin,
    )

    const resolvedPlatformSourceLabel = resolvePlatformSourceLabel(platformSource, platformSourceLabel)

    const openaiApiKey = process.env.OPENAI_API_KEY
    if (!openaiApiKey) {
      return NextResponse.json(
        { error: "OpenAI API key is not configured" },
        { status: 500 },
      )
    }

    type ContentPart =
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string } }
    const userContent: ContentPart[] = [
      {
        type: "text",
        text: `Generate an Incident Summary and Recommendations using the following inputs. Respond with JSON only (summary and recommendations).

Organization Name: ${organizationName}
Incident URL: ${incidentUrl}
Incident Type: ${incidentType}
Platform Source: ${resolvedPlatformSourceLabel}
Incident Status: ${incidentStatus}
Severity: ${severity}
${screenshotDataUri ? "An incident screenshot is attached for visual analysis." : "No screenshot was provided; base your analysis only on the metadata above."}`,
      },
    ]
    if (screenshotDataUri && screenshotDataUri.startsWith("data:image")) {
      userContent.push({ type: "image_url", image_url: { url: screenshotDataUri } })
    }

    const openaiRes = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openaiApiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: INCIDENT_SUMMARY_SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
        temperature: 0.3,
        max_tokens: 600,
      }),
    })

    if (!openaiRes.ok) {
      const errText = await openaiRes.text()
      console.error("[Incident Report] OpenAI error:", openaiRes.status, errText)
      return NextResponse.json(
        { error: "Failed to generate AI summary" },
        { status: 500 },
      )
    }

    const openaiData = (await openaiRes.json()) as { choices?: { message?: { content?: string } }[] }
    const rawContent = openaiData.choices?.[0]?.message?.content ?? ""
    const { summary, recommendations } = parseAiResponse(rawContent)

    const incidentDateFormatted =
      incidentDate && incidentDate.trim()
        ? (() => {
            try {
              const d = new Date(incidentDate.trim())
              if (!isNaN(d.getTime())) return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
            } catch {
              //
            }
            return incidentDate.trim()
          })()
        : "—"

    const templateData: IncidentReportData = {
      logoDataUri: getLogoDataUri(),
      incidentSubject: incidentUrl,
      incidentType: incidentType || "—",
      platformSource: resolvedPlatformSourceLabel,
      incidentDate: incidentDateFormatted,
      severity: severity || "—",
      status: incidentStatus || "—",
      screenshotDataUri,
      aiSummary: summary,
      recommendations: recommendations.length ? recommendations : ["Review incident metadata and apply standard triage and monitoring procedures."],
    }

    const html = buildIncidentReportHtml(templateData)
    const pdfBuffer = await htmlToPdfBuffer(html, { landscape: true })

    const safeOrg = (organizationName || "report").replace(/[^a-z0-9]/gi, "-").toLowerCase()
    const safeDate = incidentDateFormatted.replace(/[^a-z0-9-]/gi, "-").slice(0, 20)
    const filename = `cubex-incident-report-${safeOrg}-${safeDate}.pdf`

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(pdfBuffer.length),
      },
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to generate incident report"
    console.error("[Incident Report] Error:", error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
