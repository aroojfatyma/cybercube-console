/**
 * Executive Summary report HTML template.
 * Matches the exact format from samples/reporting/generate_cybercube_dashboard_pdf.js
 */

export type ExecutiveSummaryData = {
  logoDataUri: string
  orgName: string
  periodLabel: string
  generatedDate: string
  totalIncidents: number
  totalTakedown: number
  mttr: string
  mttrTrend: string
  activeMonitoring: number
  activeMonitoringTrend: string
  aiSummaryText: string
  aiTimestamp: string
  incidentDistribution: { label: string; value: number; widthPercent: number }[]
  detectionTotal: number
  detectionCyberCube: number
  detectionMember: number
  severityCritical: number
  severityHigh: number
  severityMedium: number
  severityLow: number
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

/** Escape HTML and convert markdown bold (**text**) to <strong> for the AI summary body. */
function formatAiSummaryBody(text: string): string {
  const escaped = escapeHtml(text)
  return escaped.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
}

export function buildExecutiveSummaryHtml(data: ExecutiveSummaryData): string {
  const {
    logoDataUri,
    orgName,
    periodLabel,
    generatedDate,
    totalIncidents,
    totalTakedown,
    mttr,
    mttrTrend,
    activeMonitoring,
    activeMonitoringTrend,
    aiSummaryText,
    aiTimestamp,
    incidentDistribution,
    detectionTotal,
    detectionCyberCube,
    detectionMember,
    severityCritical,
    severityHigh,
    severityMedium,
    severityLow,
  } = data

  const barItems =
    incidentDistribution.length > 0
      ? incidentDistribution
          .map(
            (item) => `
                    <div class="bar-item">
                        <div class="bar-label">${escapeHtml(item.label)}</div>
                        <div class="bar-track">
                            <div class="bar-fill" style="width: ${Math.min(100, item.widthPercent)}%"></div>
                        </div>
                        <div class="bar-value">${item.value}</div>
                    </div>`,
          )
          .join("")
      : `<div class="bar-item"><div class="bar-label">No data</div><div class="bar-track"><div class="bar-fill" style="width: 0%"></div></div><div class="bar-value">0</div></div>`

  const donutTotal = Math.max(0, detectionTotal || 0)
  const circ = 2 * Math.PI * 50
  const cyberPct = donutTotal > 0 ? detectionCyberCube / donutTotal : 0.7
  const memberPct = donutTotal > 0 ? detectionMember / donutTotal : 0.3
  const dash1 = `${Math.round(circ * cyberPct * 100) / 100} ${circ}`
  const dash2 = `${Math.round(circ * memberPct * 100) / 100} ${circ}`
  const offset2 = -circ * cyberPct

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>CyberCube Executive Summary</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        @page { size: A4; margin: 0; }
        body { font-family: "Century Gothic", CenturyGothic, AppleGothic, sans-serif; background: #F7F8FB; color: #111827; line-height: 1.5; }
        .page { width: 210mm; min-height: 297mm; background: #F7F8FB; page-break-after: always; position: relative; }
        .cover-page { width: 210mm; height: 297mm; background: linear-gradient(135deg, #f8f9fc 0%, #f0f1f7 100%); position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: center; padding: 40px 40px 30px 40px; }
        /* Wrap: PDF engines often skip background on <img>; white wordmark needs a real block behind it */
        .cover-logo-wrap {
          position: absolute; top: 40px; left: 40px; z-index: 11;
          padding: 11px 15px;
          background: linear-gradient(135deg, #160f39 0%, #2d2159 100%);
          border-radius: 11px; line-height: 0;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .cover-logo-wrap img { width: 200px; height: auto; display: block; vertical-align: top; }
        .cover-decorations { position: absolute; top: 0; right: 0; width: 70%; height: 100%; opacity: 1; pointer-events: none; }
        .cover-shape { position: absolute; }
        .cover-shape-1 { width: 380px; height: 380px; top: 50px; right: -80px; background: linear-gradient(135deg, rgba(125, 95, 168, 0.08), rgba(54, 39, 102, 0.08)); border-radius: 30% 70% 70% 30% / 30% 30% 70% 70%; transform: rotate(25deg); }
        .cover-shape-2 { width: 320px; height: 320px; top: 200px; right: 30px; background: linear-gradient(135deg, rgba(125, 95, 168, 0.08), rgba(54, 39, 102, 0.08)); border-radius: 40% 60% 70% 30% / 60% 30% 70% 40%; transform: rotate(-15deg); }
        .cover-shape-3 { width: 450px; height: 250px; bottom: -80px; right: -60px; background: linear-gradient(180deg, rgba(125, 95, 168, 0.08), rgba(54, 39, 102, 0.08)); border-radius: 50% 50% 0 0; }
        .cover-curve { position: absolute; bottom: -120px; right: -140px; width: 700px; height: 400px; border: 3px solid rgba(125, 95, 168, 0.15); border-radius: 50%; transform: rotate(-35deg); }
        .cover-dots { position: absolute; top: 260px; right: 200px; }
        .cover-dot-grid { display: grid; grid-template-columns: repeat(8, 1fr); gap: 10px; }
        .cover-dot { width: 5px; height: 5px; background: rgba(54, 39, 102, 0.15); border-radius: 50%; }
        .cover-content { position: relative; z-index: 10; }
        .cover-title { font-size: 52px; font-weight: 800; color: #160f39; line-height: 1.2; margin-bottom: 16px; letter-spacing: -1px; }
        .cover-subtitle { font-size: 24px; color: #6B7280; font-weight: 400; margin-bottom: 0; }
        .cover-footer { position: absolute; bottom: 30px; left: 40px; right: 40px; z-index: 10; display: flex; justify-content: space-between; align-items: center; }
        .cover-period { font-size: 16px; color: #6B7280; font-weight: 500; }
        .cover-generated { font-size: 14px; color: #6B7280; }
        .dashboard-page { padding: 20mm; padding-bottom: 35mm; position: relative; min-height: 297mm; }
        .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 16px; align-items: stretch; }
        .kpi-card { background: white; border-radius: 12px; padding: 16px; border: none; box-shadow: none; min-height: 100px; display: flex; flex-direction: column; justify-content: center; }
        .kpi-label { font-size: 12px; color: #6B7280; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600; margin-bottom: 6px; }
        .kpi-value { font-size: 32px; font-weight: 800; color: #160f39; line-height: 1; }
        .kpi-trend { font-size: 11px; color: #7d5fa8; margin-top: 6px; font-weight: 500; }
        .section-title { font-size: 14px; font-weight: 700; color: #160f39; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px; margin-top: 12px; }
        .ai-summary { background: linear-gradient(135deg, #362766 0%, #7d5fa8 100%); border-radius: 12px; padding: 16px; color: white; margin-bottom: 16px; }
        .ai-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
        .ai-title { font-size: 16px; font-weight: 700; }
        .confidence-badge { padding: 6px 14px; background: rgba(255,255,255,0.2); border-radius: 20px; font-size: 11px; font-weight: 600; }
        .ai-body { font-size: 12px; line-height: 1.5; white-space: pre-wrap; }
        .ai-timestamp { font-size: 11px; opacity: 0.8; margin-top: 12px; }
        .threat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
        .card { background: white; border-radius: 12px; padding: 12px; border: none; box-shadow: none; min-height: 220px; display: flex; flex-direction: column; page-break-inside: avoid; }
        .card-title { font-size: 13px; font-weight: 700; color: #160f39; margin-bottom: 12px; }
        .severity-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 12px; }
        .severity-card { background: white; border-radius: 8px; padding: 10px; border: none; text-align: center; }
        .severity-card.critical { border-color: #ef3a5f; background: rgba(239, 58, 95, 0.05); }
        .severity-card.high { border-color: #ff6b6b; background: rgba(255, 107, 107, 0.05); }
        .severity-card.medium { border-color: #ffa94d; background: rgba(255, 169, 77, 0.05); }
        .severity-card.low { border-color: #51cf66; background: rgba(81, 207, 102, 0.05); }
        .severity-label { font-size: 11px; text-transform: uppercase; font-weight: 600; color: #6B7280; margin-bottom: 6px; }
        .severity-value { font-size: 24px; font-weight: 800; color: #160f39; }
        .bar-chart { margin: 20px 0; }
        .bar-item { display: flex; align-items: center; margin-bottom: 12px; }
        .bar-label { width: 120px; font-size: 12px; color: #6B7280; font-weight: 500; }
        .bar-track { flex: 1; height: 24px; background: #F7F8FB; border-radius: 6px; overflow: hidden; margin: 0 12px; }
        .bar-fill { height: 100%; background: linear-gradient(90deg, #362766, #7d5fa8); border-radius: 6px; }
        .bar-value { width: 40px; text-align: right; font-size: 13px; font-weight: 700; color: #160f39; }
        .donut-container { display: flex; justify-content: center; align-items: center; padding: 10px 0; }
        .donut-legend { margin-left: 30px; }
        .legend-item { display: flex; align-items: center; margin: 8px 0; font-size: 12px; }
        .legend-color { width: 16px; height: 16px; border-radius: 3px; margin-right: 8px; }
        .legend-label { color: #6B7280; margin-right: 8px; }
        .legend-value { font-weight: 700; color: #160f39; }
        .footer { position: absolute; bottom: 20px; left: 20mm; right: 20mm; padding-top: 16px; border-top: 2px solid #362766; display: flex; justify-content: space-between; align-items: center; }
        .confidential { font-size: 10px; color: #6B7280; }
        .footer-brand { font-size: 14px; font-weight: 700; color: #160f39; }
    </style>
</head>
<body>
    <div class="cover-page">
        <div class="cover-logo-wrap"><img src="${logoDataUri}" alt="CyberCube"></div>
        <div class="cover-decorations">
            <div class="cover-shape cover-shape-1"></div>
            <div class="cover-shape cover-shape-2"></div>
            <div class="cover-shape cover-shape-3"></div>
            <div class="cover-curve"></div>
            <div class="cover-dots"><div class="cover-dot-grid"><div class="cover-dot"></div><div class="cover-dot"></div><div class="cover-dot"></div><div class="cover-dot"></div><div class="cover-dot"></div><div class="cover-dot"></div><div class="cover-dot"></div><div class="cover-dot"></div><div class="cover-dot"></div><div class="cover-dot"></div><div class="cover-dot"></div><div class="cover-dot"></div><div class="cover-dot"></div><div class="cover-dot"></div><div class="cover-dot"></div><div class="cover-dot"></div></div></div>
        </div>
        <div class="cover-content">
            <div class="cover-title">EXECUTIVE<br>SUMMARY<br>REPORT</div>
            <div class="cover-subtitle">Generated for: ${escapeHtml(orgName)}</div>
        </div>
        <div class="cover-footer">
            <div class="cover-period">${escapeHtml(periodLabel)}</div>
            <div class="cover-generated">Generated: ${escapeHtml(generatedDate)}</div>
        </div>
    </div>
    <div class="page dashboard-page">
        <div class="kpi-grid">
            <div class="kpi-card">
                <div class="kpi-label">Total Incidents</div>
                <div class="kpi-value">${totalIncidents.toLocaleString()}</div>
                <div class="kpi-trend">&nbsp;</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Total Takedown</div>
                <div class="kpi-value">${totalTakedown.toLocaleString()}</div>
                <div class="kpi-trend">&nbsp;</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">MTTR</div>
                <div class="kpi-value">${escapeHtml(mttr)}</div>
                <div class="kpi-trend">${escapeHtml(mttrTrend)}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Active Monitoring</div>
                <div class="kpi-value">${activeMonitoring.toLocaleString()}</div>
                <div class="kpi-trend">${escapeHtml(activeMonitoringTrend)}</div>
            </div>
        </div>
        <div class="ai-summary">
            <div class="ai-header">
                <div class="ai-title">AI-Powered Security Insights</div>
                <span class="confidence-badge">96% Confidence</span>
            </div>
            <div class="ai-body">${formatAiSummaryBody(aiSummaryText) || escapeHtml("No insights available for this period.")}</div>
            <div class="ai-timestamp">${escapeHtml(aiTimestamp)}</div>
        </div>
        <div class="section-title">Threat Landscape Overview</div>
        <div class="threat-grid">
            <div class="card">
                <div class="card-title">Incident Distribution</div>
                <div class="bar-chart">${barItems}</div>
            </div>
            <div class="card">
                <div class="card-title">Detection Source Distribution</div>
                <div class="donut-container">
                    <svg width="140" height="140" viewBox="0 0 140 140">
                        <circle cx="70" cy="70" r="50" fill="none" stroke="#362766" stroke-width="25" stroke-dasharray="${dash1}" transform="rotate(-90 70 70)"/>
                        <circle cx="70" cy="70" r="50" fill="none" stroke="#7d5fa8" stroke-width="25" stroke-dasharray="${dash2}" stroke-dashoffset="${offset2}" transform="rotate(-90 70 70)"/>
                        <text x="70" y="70" text-anchor="middle" dy="7" font-size="24" font-weight="800" fill="#160f39">${donutTotal.toLocaleString()}</text>
                    </svg>
                    <div class="donut-legend">
                        <div class="legend-item">
                            <div class="legend-color" style="background: #362766"></div>
                            <span class="legend-label">CyberCube</span>
                            <span class="legend-value">${detectionCyberCube.toLocaleString()}</span>
                        </div>
                        <div class="legend-item">
                            <div class="legend-color" style="background: #7d5fa8"></div>
                            <span class="legend-label">Member</span>
                            <span class="legend-value">${detectionMember.toLocaleString()}</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        <div class="severity-grid">
            <div class="severity-card critical">
                <div class="severity-label">Critical</div>
                <div class="severity-value">${severityCritical}</div>
            </div>
            <div class="severity-card high">
                <div class="severity-label">High</div>
                <div class="severity-value">${severityHigh}</div>
            </div>
            <div class="severity-card medium">
                <div class="severity-label">Medium</div>
                <div class="severity-value">${severityMedium}</div>
            </div>
            <div class="severity-card low">
                <div class="severity-label">Low</div>
                <div class="severity-value">${severityLow}</div>
            </div>
        </div>
        <div class="footer">
            <div class="confidential">CONFIDENTIAL</div>
            <div>${escapeHtml(periodLabel)}</div>
            <div class="footer-brand">CyberCube</div>
        </div>
    </div>
</body>
</html>`
}
