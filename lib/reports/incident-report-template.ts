/**
 * Incident Report HTML template (A4 landscape).
 * Matches the format from samples/reporting/generate_cybercube_incident_report.js
 */

export type IncidentReportData = {
  logoDataUri: string
  orgName: string
  generatedDate: string
  incidentSubject: string
  incidentType: string
  platformSource: string
  incidentDate: string
  severity: string
  status: string
  screenshotDataUri: string | null
  aiSummary: string
  recommendations: string[]
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function severityTagClass(severity: string): string {
  const s = (severity || "").toLowerCase()
  if (s === "critical") return "tag-bowl critical"
  if (s === "high") return "tag-bowl high"
  if (s === "medium") return "tag-bowl medium"
  if (s === "low") return "tag-bowl low"
  return "tag-bowl status"
}

export function buildIncidentReportHtml(data: IncidentReportData): string {
  const {
    logoDataUri,
    orgName,
    generatedDate,
    incidentSubject,
    incidentType,
    platformSource,
    incidentDate,
    severity,
    status,
    screenshotDataUri,
    aiSummary,
    recommendations,
  } = data

  const coverDots = Array(64)
    .fill('<div class="cover-dot"></div>')
    .join("")

  const screenshotBlock =
    screenshotDataUri && screenshotDataUri.startsWith("data:")
      ? `<img src="${screenshotDataUri}" alt="Incident screenshot" style="max-width:100%;max-height:100%;object-fit:contain;" />`
      : `<div class="placeholder-ui">
        <div class="ph-line short"></div>
        <div class="ph-img">INCIDENT SCREENSHOT</div>
        <div class="ph-line"></div>
        <div class="ph-line"></div>
      </div>`

  const recItems = (recommendations || []).length
    ? recommendations
        .map((r) => `<li>${escapeHtml(r)}</li>`)
        .join("")
    : "<li>No specific recommendations for this incident.</li>"

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>CyberCube Incident Report</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        @page { size: A4 landscape; margin: 0; }
        body {
            font-family: "Century Gothic", CenturyGothic, AppleGothic, sans-serif;
            background: #F7F8FB; color: #111827; line-height: 1.5;
        }

        .slide {
            width: 297mm; height: 210mm; background: #F7F8FB;
            page-break-after: always; position: relative; overflow: hidden;
            padding: 15mm 20mm;
        }

        .slide-footer {
            position: absolute; bottom: 10mm; left: 20mm; right: 20mm;
            border-top: 2px solid #362766; padding-top: 4mm;
            display: flex; justify-content: space-between; align-items: center;
            font-size: 10px; color: #6B7280; font-weight: 600;
        }
        .slide-footer .footer-platform { font-weight: 600; color: #6B7280; text-transform: none; }
        .slide-footer .footer-confidential { font-weight: 700; color: #9CA3AF; letter-spacing: 1px; text-transform: uppercase; }

        .cover-slide {
            background: linear-gradient(135deg, #f8f9fc 0%, #f0f1f7 100%);
            display: flex; flex-direction: column; justify-content: center;
            padding: 40px;
        }
        .cover-logo-wrap {
            position: absolute; top: 15mm; left: 20mm; z-index: 11;
            padding: 11px 15px;
            background: linear-gradient(135deg, #160f39 0%, #2d2159 100%);
            border-radius: 11px; line-height: 0;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }
        .cover-logo-wrap img { width: 200px; height: auto; display: block; vertical-align: top; }

        .cover-decorations { position: absolute; top: 0; right: 0; width: 70%; height: 100%; pointer-events: none; }
        .cover-shape-1 {
            position: absolute; width: 380px; height: 380px; top: 20px; right: -60px;
            background: linear-gradient(135deg, rgba(125, 95, 168, 0.08), rgba(54, 39, 102, 0.08));
            border-radius: 30% 70% 70% 30% / 30% 30% 70% 70%; transform: rotate(25deg);
        }
        .cover-shape-2 {
            position: absolute; width: 320px; height: 320px; top: 120px; right: 40px;
            background: linear-gradient(135deg, rgba(125, 95, 168, 0.08), rgba(54, 39, 102, 0.08));
            border-radius: 40% 60% 70% 30% / 60% 30% 70% 40%; transform: rotate(-15deg);
        }
        .cover-shape-3 {
            position: absolute; width: 450px; height: 250px; bottom: -70px; right: -40px;
            background: linear-gradient(180deg, rgba(125, 95, 168, 0.08), rgba(54, 39, 102, 0.08));
            border-radius: 50% 50% 0 0;
        }
        .cover-curve {
            position: absolute; bottom: -100px; right: -100px; width: 700px; height: 400px;
            border: 3px solid rgba(125, 95, 168, 0.15); border-radius: 50%; transform: rotate(-35deg);
        }
        .cover-dots { position: absolute; top: 200px; right: 180px; }
        .cover-dot-grid { display: grid; grid-template-columns: repeat(8, 1fr); gap: 10px; }
        .cover-dot { width: 5px; height: 5px; background: rgba(54, 39, 102, 0.15); border-radius: 50%; }

        .cover-content { position: relative; z-index: 10; margin-top: 48px; margin-left: 0; max-width: 72%; }
        .cover-title {
            font-size: 52px; font-weight: 800; color: #160f39; line-height: 1.15; margin-bottom: 16px; letter-spacing: -1px;
            text-transform: uppercase;
        }
        .cover-subtitle { font-size: 22px; color: #6B7280; font-weight: 400; margin-bottom: 28px; }
        .cover-meta { font-size: 15px; color: #4B5563; margin-bottom: 8px; font-weight: 500; }
        .cover-footer-bar {
            position: absolute; bottom: 28px; left: 40px; right: 40px; z-index: 10;
            display: flex; justify-content: space-between; align-items: center;
        }
        .cover-footer-bar .footer-platform { font-size: 14px; color: #6B7280; font-weight: 600; }
        .cover-footer-bar .footer-confidential { font-size: 14px; font-weight: 700; color: #9CA3AF; letter-spacing: 1px; }
        .cover-meta-grid {
            display: grid; grid-template-columns: auto 1fr; gap: 12px 24px; align-items: baseline;
            font-size: 16px; color: #4B5563; max-width: 600px;
        }
        .meta-label { font-weight: 700; color: #7d5fa8; text-transform: uppercase; font-size: 12px; }
        .meta-val { font-weight: 500; font-size: 18px; color: #111827; }

        .slide-header {
            margin-bottom: 8mm;
            display: flex; justify-content: space-between; align-items: center;
        }
        .slide-title { font-size: 28px; font-weight: 800; color: #160f39; text-transform: uppercase; margin-bottom: 4px; }
        .slide-subtitle { font-size: 14px; color: #6B7280; font-weight: 600; }

        .header-tags { display: flex; gap: 12px; }
        .tag-bowl {
            padding: 8px 20px; border-radius: 50px;
            font-size: 12px; font-weight: 700; text-transform: uppercase;
            display: flex; align-items: center; gap: 6px;
        }
        .tag-bowl.critical { background: #fee2e2; color: #991b1b; border: 1px solid #fecaca; }
        .tag-bowl.high { background: #fee2e2; color: #991b1b; border: 1px solid #fecaca; }
        .tag-bowl.medium { background: #fffbeb; color: #92400e; border: 1px solid #fde68a; }
        .tag-bowl.low { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; }
        .tag-bowl.status { background: #fffbeb; color: #92400e; border: 1px solid #fde68a; }

        .content-cols {
            display: grid; grid-template-columns: 1fr 1fr; gap: 20mm; height: 130mm;
        }

        .screenshot-card {
            background: white; border: none; border-radius: 12px;
            height: 100%; width: 100%; display: flex; align-items: center; justify-content: center;
            box-shadow: none; overflow: hidden; position: relative;
        }
        .placeholder-ui {
            width: 80%; height: 60%; background: #F3F4F6; border-radius: 4px;
            display: flex; flex-direction: column; gap: 8px; padding: 16px;
        }
        .ph-line { height: 12px; background: #E5E7EB; border-radius: 6px; width: 100%; }
        .ph-line.short { width: 60%; }
        .ph-img { flex: 1; background: #E5E7EB; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: #9CA3AF; font-size: 12px; font-weight: 600; }

        .ai-summary-card {
            background: white; border: none; border-radius: 12px;
            padding: 24px; box-shadow: none;
            display: flex; flex-direction: column; height: 100%;
        }
        .ai-title {
            font-size: 14px; font-weight: 700; color: #160f39; text-transform: uppercase; margin-bottom: 16px;
            display: flex; align-items: center; gap: 8px;
        }
        .ai-title::before {
            content: ""; display: block; width: 6px; height: 20px; background: linear-gradient(to bottom, #7d5fa8, #362766); border-radius: 3px;
        }
        .ai-text { font-size: 14px; color: #374151; line-height: 1.6; margin-bottom: 24px; }
        .rec-section { margin-top: auto; }
        .rec-title { font-size: 12px; font-weight: 700; color: #160f39; margin-bottom: 12px; text-transform: uppercase; }
        .rec-list { list-style: none; }
        .rec-list li {
            position: relative; padding-left: 20px; margin-bottom: 10px; font-size: 13px; color: #374151; line-height: 1.4;
        }
        .rec-list li::before {
            content: "→"; position: absolute; left: 0; color: #ef3a5f; font-weight: 800; top: 0;
        }
    </style>
</head>
<body>
    <div class="slide cover-slide">
        <div class="cover-logo-wrap"><img src="${logoDataUri}" alt="CyberCube"></div>
        <div class="cover-decorations">
            <div class="cover-shape-1"></div>
            <div class="cover-shape-2"></div>
            <div class="cover-shape-3"></div>
            <div class="cover-curve"></div>
            <div class="cover-dots"><div class="cover-dot-grid">${coverDots}</div></div>
        </div>
        <div class="cover-content">
            <div class="cover-title">INCIDENT<br>REPORT</div>
            <div class="cover-subtitle">Single-incident evidence &amp; remediation overview</div>
            <div style="margin-top: 28px;">
                <div class="cover-meta">Organization: ${escapeHtml(orgName || "—")}</div>
                <div class="cover-meta">Incident date: ${escapeHtml(incidentDate || "—")}</div>
                <div class="cover-meta">Generated On: ${escapeHtml(generatedDate || "—")}</div>
            </div>
            <div class="cover-meta-grid" style="margin-top: 28px;">
                <div class="meta-label">Incident Subject</div>
                <div class="meta-val">${escapeHtml(incidentSubject || "—")}</div>
                <div class="meta-label">Incident Type</div>
                <div class="meta-val">${escapeHtml(incidentType || "—")}</div>
                <div class="meta-label">Platform Source</div>
                <div class="meta-val">${escapeHtml(platformSource || "—")}</div>
            </div>
        </div>
        <div class="cover-footer-bar">
            <div class="footer-platform">CyberCube | CubeSight Platform</div>
            <div class="footer-confidential">CONFIDENTIAL</div>
        </div>
    </div>

    <div class="slide">
        <header class="slide-header">
            <div>
                <div class="slide-title">Incident Details</div>
                <div class="slide-subtitle">Evidence & Analysis</div>
            </div>
            <div class="header-tags">
                <div class="${escapeHtml(severityTagClass(severity))}">Severity: ${escapeHtml(severity || "—")}</div>
                <div class="tag-bowl status">Status: ${escapeHtml(status || "—")}</div>
            </div>
        </header>
        <div class="content-cols">
            <div class="screenshot-card">${screenshotBlock}</div>
            <div class="ai-summary-card">
                <div class="ai-title">AI Incident Summary</div>
                <p class="ai-text">${escapeHtml(aiSummary || "No summary available.")}</p>
                <div class="rec-section">
                    <div class="rec-title">Recommendations</div>
                    <ul class="rec-list">${recItems}</ul>
                </div>
            </div>
        </div>
        <div class="slide-footer">
            <div class="footer-platform">CyberCube | CubeSight Platform</div>
            <div class="footer-confidential">CONFIDENTIAL</div>
        </div>
    </div>
</body>
</html>`
}
