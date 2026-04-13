/**
 * Detailed Social Media Report — HTML for PDF (EN + AR).
 * Layout aligned with samples/social media reprot/generate_cybercube_impersonation_report*.js
 */

import type { SocialMediaDetailedLocaleStrings } from "./social-media-detailed-strings"

export type SocialMediaDetailedReportData = {
  locale: "en" | "ar"
  strings: SocialMediaDetailedLocaleStrings
  logoDataUri: string
  orgName: string
  periodLabel: string
  generatedDate: string
  kpis: {
    total: number
    inProgress: number
    awaitingFeedback: number
    takedownCompleted: number
  }
  platformRows: Array<{
    label: string
    count: number
    faviconDomain?: string
  }>
  typeDistribution: { brand: number; fakeAds: number }
  severity: { critical: number; high: number; medium: number; low: number }
  tableRows: Array<{
    dateStr: string
    url: string
    sourceLabel: string
    severityLabel: string
    statusLabel: string
    severityClass: "crit" | "high" | "med" | "low"
  }>
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

const COVER_DOTS = Array.from({ length: 64 }, () => '<div class="cover-dot"></div>').join("")

function faviconImg(domain: string | undefined): string {
  if (!domain) {
    return `<div class="favicon-placeholder" aria-hidden="true"></div>`
  }
  const src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=32`
  return `<img src="${src}" alt="" class="favicon-img" />`
}

export function buildSocialMediaDetailedReportHtml(data: SocialMediaDetailedReportData): string {
  const {
    locale,
    strings: s,
    logoDataUri,
    orgName,
    periodLabel,
    generatedDate,
    kpis,
    platformRows,
    typeDistribution,
    severity,
    tableRows,
  } = data

  const isAr = locale === "ar"
  const lang = isAr ? "ar" : "en"
  const dir = isAr ? "rtl" : "ltr"
  const fontLink = isAr
    ? `<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">`
    : ""

  const bodyFont = isAr ? "'Cairo', 'Segoe UI', Tahoma, sans-serif" : '"Century Gothic", CenturyGothic, AppleGothic, sans-serif'
  const textAlign = isAr ? "right" : "left"

  const maxBar = Math.max(1, ...platformRows.map((r) => r.count), 0)
  const barHtml =
    platformRows.length > 0
      ? platformRows
          .map((row) => {
            const wp = maxBar > 0 ? (row.count / maxBar) * 100 : 0
            const fav = faviconImg(row.faviconDomain)
            return `
        <div class="bar-row">
          <div class="bar-label">${fav}<span>${escapeHtml(row.label)}</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, wp)}%"></div></div>
          <div class="bar-val">${row.count}</div>
        </div>`
          })
          .join("")
      : `<div class="bar-row"><div class="bar-label"><span>${isAr ? "لا توجد بيانات" : "No data"}</span></div><div class="bar-track"><div class="bar-fill" style="width:0%"></div></div><div class="bar-val">0</div></div>`

  const totalType = Math.max(0, typeDistribution.brand + typeDistribution.fakeAds)
  const circ = 2 * Math.PI * 40
  const brandPct = totalType > 0 ? typeDistribution.brand / totalType : 0.5
  const fakePct = totalType > 0 ? typeDistribution.fakeAds / totalType : 0.5
  const dash1 = `${Math.round(circ * brandPct * 100) / 100} ${circ}`
  const dash2 = `${Math.round(circ * fakePct * 100) / 100} ${circ}`
  const offset2 = -circ * brandPct
  const pctBrand = totalType > 0 ? Math.round((typeDistribution.brand / totalType) * 100) : 0
  const pctFake = totalType > 0 ? 100 - pctBrand : 0

  const donutCenter = totalType

  const tableBody =
    tableRows.length > 0
      ? tableRows
          .map(
            (row) => `
      <tr class="data-row">
        <td>${escapeHtml(row.dateStr)}</td>
        <td class="url-cell">${escapeHtml(row.url)}</td>
        <td>${escapeHtml(row.sourceLabel)}</td>
        <td><span class="sev-tag sev-tag-${row.severityClass}">${escapeHtml(row.severityLabel)}</span></td>
        <td>${escapeHtml(row.statusLabel)}</td>
      </tr>`,
          )
          .join("")
      : `<tr><td colspan="5" class="empty-table">${isAr ? "لا توجد حوادث في النطاق." : "No incidents in range."}</td></tr>`

  const coverLogoClass = isAr ? "cover-logo cover-logo-rtl" : "cover-logo"
  const decoClass = isAr ? "cover-decorations cover-decorations-rtl" : "cover-decorations"

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(s.docTitle)}</title>
  ${fontLink}
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    @page { size: A4; margin: 0; }
    body {
      font-family: ${bodyFont};
      background: #F7F8FB;
      color: #111827;
      line-height: 1.5;
      text-align: ${textAlign};
    }
    .sheet {
      width: 210mm;
      min-height: 297mm;
      background: #F7F8FB;
      position: relative;
      page-break-after: always;
    }
    .sheet-last { page-break-after: auto; }

    .cover-page {
      width: 210mm;
      min-height: 297mm;
      background: linear-gradient(135deg, #f8f9fc 0%, #f0f1f7 100%);
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: center;
      padding: 40px;
    }
    .cover-logo { position: absolute; top: 40px; left: 40px; width: 200px; height: auto; }
    .cover-logo-rtl { left: auto; right: 40px; }
    .cover-decorations { position: absolute; top: 0; right: 0; width: 70%; height: 100%; pointer-events: none; }
    .cover-decorations-rtl { right: auto; left: 0; transform: scaleX(-1); }
    .cover-shape { position: absolute; }
    .cover-shape-1 {
      width: 380px; height: 380px; top: 50px; right: -80px;
      background: linear-gradient(135deg, rgba(125, 95, 168, 0.08), rgba(54, 39, 102, 0.08));
      border-radius: 30% 70% 70% 30% / 30% 30% 70% 70%; transform: rotate(25deg);
    }
    .cover-shape-2 {
      width: 320px; height: 320px; top: 200px; right: 30px;
      background: linear-gradient(135deg, rgba(125, 95, 168, 0.08), rgba(54, 39, 102, 0.08));
      border-radius: 40% 60% 70% 30% / 60% 30% 70% 40%; transform: rotate(-15deg);
    }
    .cover-shape-3 {
      width: 450px; height: 250px; bottom: -80px; right: -60px;
      background: linear-gradient(180deg, rgba(125, 95, 168, 0.08), rgba(54, 39, 102, 0.08));
      border-radius: 50% 50% 0 0;
    }
    .cover-curve {
      position: absolute; bottom: -120px; right: -140px; width: 700px; height: 400px;
      border: 3px solid rgba(125, 95, 168, 0.15); border-radius: 50%; transform: rotate(-35deg);
    }
    .cover-dots { position: absolute; top: 260px; right: 200px; }
    .cover-dot-grid { display: grid; grid-template-columns: repeat(8, 1fr); gap: 10px; }
    .cover-dot { width: 5px; height: 5px; background: rgba(54, 39, 102, 0.15); border-radius: 50%; }
    .cover-content { position: relative; z-index: 10; }
    .cover-title {
      font-size: 44px; font-weight: 800; color: #160f39; line-height: 1.15; margin-bottom: 16px;
      letter-spacing: -1px; text-transform: uppercase;
    }
    .cover-subtitle { font-size: 22px; color: #6B7280; font-weight: 400; }
    .cover-brand-line { margin-top: 24px; font-size: 18px; font-weight: 600; color: #362766; }
    .cover-footer {
      position: absolute; bottom: 30px; left: 40px; right: 40px; z-index: 10;
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
    }
    .cover-period { font-size: 16px; color: #6B7280; font-weight: 500; }
    .cover-generated { font-size: 14px; color: #6B7280; }

    .page-inner { padding: 20mm; padding-bottom: 28mm; min-height: 297mm; position: relative; }
    .page-header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 24px; border-bottom: 2px solid #E5E7EB; padding-bottom: 12px; gap: 12px;
    }
    .page-title { font-size: 24px; font-weight: 800; color: #160f39; text-transform: uppercase; }
    .page-subtitle { font-size: 14px; color: #6B7280; font-weight: 600; }

    .card {
      background: #fff; border-radius: 12px; padding: 16px; margin-bottom: 16px;
    }
    .card-title {
      font-size: 13px; font-weight: 700; color: #160f39; margin-bottom: 12px;
      text-transform: uppercase; letter-spacing: 0.5px;
    }

    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
    .grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }

    .kpi-card {
      background: #fff; border-radius: 8px; padding: 12px; text-align: center;
      min-height: 90px; display: flex; flex-direction: column; justify-content: center;
      border: 1px solid #eef0f4;
    }
    .kpi-val { font-size: 24px; font-weight: 800; color: #160f39; margin-bottom: 4px; }
    .kpi-val-accent { color: #7d5fa8; }
    .kpi-val-warn { color: #F59E0B; }
    .kpi-val-ok { color: #51cf66; }
    .kpi-lbl { font-size: 10px; color: #6B7280; font-weight: 600; text-transform: uppercase; }

    .bar-row { display: flex; align-items: center; margin-bottom: 8px; font-size: 12px; }
    .bar-label {
      width: 140px; font-weight: 600; color: #4B5563;
      display: flex; align-items: center; gap: 8px; min-width: 0;
    }
    .bar-label span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .favicon-img { width: 14px; height: 14px; border-radius: 2px; flex-shrink: 0; }
    .favicon-placeholder {
      width: 14px; height: 14px; border-radius: 50%; background: #CBD5E1; flex-shrink: 0;
    }
    .bar-track { flex: 1; height: 12px; background: #F3F4F6; border-radius: 4px; overflow: hidden; margin: 0 12px; }
    .bar-fill { height: 100%; background: #362766; border-radius: 4px; }
    .bar-val { width: 40px; text-align: center; font-weight: 700; color: #160f39; flex-shrink: 0; }

    .chart-container {
      min-height: 200px; display: flex; align-items: center; justify-content: center;
      gap: 16px; flex-wrap: wrap;
    }
    .donut-legend { font-size: 10px; display: flex; flex-direction: column; gap: 4px; min-width: 180px; }
    .donut-legend span { color: #4B5563; }
    .dot-brand { color: #362766; font-weight: 700; }
    .dot-fake { color: #7d5fa8; font-weight: 700; }

    .pill-container { display: flex; gap: 8px; flex-wrap: wrap; }
    .sev-pill {
      flex: 1; min-width: 100px; padding: 12px; text-align: center; border-radius: 8px;
      font-weight: 700; font-size: 11px; text-transform: uppercase;
    }
    .sev-pill.crit { background: #fee2e2; color: #991b1b; }
    .sev-pill.high { background: #ffedd5; color: #9a3412; }
    .sev-pill.med { background: #fef3c7; color: #92400e; }
    .sev-pill.low { background: #dcfce7; color: #166534; }
    .sev-pill .num { font-size: 18px; display: block; margin-top: 4px; }

    .footer {
      position: absolute; bottom: 18mm; left: 20mm; right: 20mm;
      padding-top: 12px; border-top: 2px solid #362766;
      display: flex; justify-content: space-between; align-items: center;
      font-size: 11px; color: #6B7280;
    }
    .footer-brand { color: #160f39; font-weight: 700; font-size: 14px; }

    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    thead tr { background: #F3F4F6; text-align: ${textAlign}; color: #4B5563; font-weight: 700; }
    th, td { padding: 10px 12px; border-bottom: 1px solid #E5E7EB; vertical-align: top; }
    .url-cell { color: #362766; font-weight: 600; word-break: break-all; max-width: 220px; }
    .empty-table { text-align: center; color: #6B7280; padding: 24px !important; }
    .sev-tag {
      display: inline-block; padding: 3px 8px; border-radius: 4px; font-weight: 700; font-size: 9px;
      text-transform: uppercase;
    }
    .sev-tag-crit { background: #fee2e2; color: #991b1b; }
    .sev-tag-high { background: #ffedd5; color: #9a3412; }
    .sev-tag-med { background: #fef3c7; color: #92400e; }
    .sev-tag-low { background: #dcfce7; color: #166534; }

    .card-table { padding: 0; overflow: hidden; }
  </style>
</head>
<body>

  <div class="cover-page sheet">
    <img src="${logoDataUri}" alt="CyberCube" class="${coverLogoClass}" />
    <div class="${decoClass}">
      <div class="cover-shape cover-shape-1"></div>
      <div class="cover-shape cover-shape-2"></div>
      <div class="cover-shape cover-shape-3"></div>
      <div class="cover-curve"></div>
      <div class="cover-dots"><div class="cover-dot-grid">${COVER_DOTS}</div></div>
    </div>
    <div class="cover-content">
      <div class="cover-title">${escapeHtml(s.coverTitleLine1)}${s.coverTitleLine2 ? `<br>${escapeHtml(s.coverTitleLine2)}` : ""}</div>
      <div class="cover-subtitle">${escapeHtml(s.coverSubtitle)}</div>
      <div class="cover-brand-line">${escapeHtml(s.generatedFor)} ${escapeHtml(orgName)}</div>
    </div>
    <div class="cover-footer">
      <div class="cover-period">${escapeHtml(periodLabel)}</div>
      <div class="cover-generated">${escapeHtml(generatedDate)}</div>
    </div>
  </div>

  <div class="sheet">
    <div class="page-inner">
      <header class="page-header">
        <div class="page-title">${escapeHtml(s.overviewTitle)}</div>
        <div class="page-subtitle">${escapeHtml(s.overviewSubtitle)}</div>
      </header>

      <div class="card">
        <div class="card-title">${escapeHtml(s.primaryKpis)}</div>
        <div class="grid-4">
          <div class="kpi-card"><div class="kpi-val">${kpis.total}</div><div class="kpi-lbl">${escapeHtml(s.kpiTotal)}</div></div>
          <div class="kpi-card"><div class="kpi-val kpi-val-accent">${kpis.inProgress}</div><div class="kpi-lbl">${escapeHtml(s.kpiInProgress)}</div></div>
          <div class="kpi-card"><div class="kpi-val kpi-val-warn">${kpis.awaitingFeedback}</div><div class="kpi-lbl">${escapeHtml(s.kpiAwaiting)}</div></div>
          <div class="kpi-card"><div class="kpi-val kpi-val-ok">${kpis.takedownCompleted}</div><div class="kpi-lbl">${escapeHtml(s.kpiTakedown)}</div></div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-title">${escapeHtml(s.platformDistribution)}</div>
          ${barHtml}
        </div>
        <div class="card">
          <div class="card-title">${escapeHtml(s.incidentTypeDistribution)}</div>
          <div class="chart-container">
            <svg width="180" height="180" viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="40" fill="transparent" stroke="#362766" stroke-width="20"
                stroke-dasharray="${dash1}" transform="rotate(-90 50 50)"></circle>
              <circle cx="50" cy="50" r="40" fill="transparent" stroke="#7d5fa8" stroke-width="20"
                stroke-dasharray="${dash2}" stroke-dashoffset="${offset2}" transform="rotate(-90 50 50)"></circle>
              <text x="50" y="55" text-anchor="middle" font-size="12" font-weight="700" fill="#160f39">${donutCenter}</text>
            </svg>
            <div class="donut-legend">
              <span class="dot-brand">● ${escapeHtml(s.brandImpersonation)} (${pctBrand}%)</span>
              <span class="dot-fake">● ${escapeHtml(s.fakeSocialMediaAds)} (${pctFake}%)</span>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-title">${escapeHtml(s.incidentSeverity)}</div>
        <div class="pill-container">
          <div class="sev-pill crit">${escapeHtml(s.sevCritical)}<span class="num">${severity.critical}</span></div>
          <div class="sev-pill high">${escapeHtml(s.sevHigh)}<span class="num">${severity.high}</span></div>
          <div class="sev-pill med">${escapeHtml(s.sevMedium)}<span class="num">${severity.medium}</span></div>
          <div class="sev-pill low">${escapeHtml(s.sevLow)}<span class="num">${severity.low}</span></div>
        </div>
      </div>

      <div class="footer">
        <div>${escapeHtml(s.footerConfidential)}</div>
        <div>${escapeHtml(s.footerPage(1, 2))}</div>
        <div class="footer-brand">${escapeHtml(s.footerBrand)}</div>
      </div>
    </div>
  </div>

  <div class="sheet sheet-last">
    <div class="page-inner">
      <header class="page-header">
        <div class="page-title">${escapeHtml(s.page2Title)}</div>
        <div class="page-subtitle">${escapeHtml(s.page2Subtitle)}</div>
      </header>

      <div class="card card-table">
        <table>
          <thead>
            <tr>
              <th>${escapeHtml(s.colDate)}</th>
              <th>${escapeHtml(s.colSubject)}</th>
              <th>${escapeHtml(s.colSource)}</th>
              <th>${escapeHtml(s.colSeverity)}</th>
              <th>${escapeHtml(s.colStatus)}</th>
            </tr>
          </thead>
          <tbody>${tableBody}</tbody>
        </table>
      </div>

      <div class="footer">
        <div>${escapeHtml(s.footerConfidential)}</div>
        <div>${escapeHtml(s.footerPage(2, 2))}</div>
        <div class="footer-brand">${escapeHtml(s.footerBrand)}</div>
      </div>
    </div>
  </div>

</body>
</html>`
}
