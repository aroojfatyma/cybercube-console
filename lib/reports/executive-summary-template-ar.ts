/**
 * Arabic RTL executive summary PDF HTML (matches samples/arabic version design).
 */

import type { ExecutiveSummaryData } from "./executive-summary-template"

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function formatAiSummaryBodyAr(text: string): string {
  const escaped = escapeHtml(text)
  return escaped.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
}

export function buildExecutiveSummaryHtmlArabic(data: ExecutiveSummaryData): string {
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
                        <div class="bar-value">${item.value}</div>
                        <div class="bar-track">
                            <div class="bar-fill" style="width: ${Math.min(100, item.widthPercent)}%"></div>
                        </div>
                        <div class="bar-label">${escapeHtml(item.label)}</div>
                    </div>`,
          )
          .join("")
      : `<div class="bar-item"><div class="bar-value">0</div><div class="bar-track"><div class="bar-fill" style="width:0%"></div></div><div class="bar-label">لا توجد بيانات</div></div>`

  const donutTotal = Math.max(0, detectionTotal || 0)
  const circ = 2 * Math.PI * 50
  const cyberPct = donutTotal > 0 ? detectionCyberCube / donutTotal : 0.7
  const memberPct = donutTotal > 0 ? detectionMember / donutTotal : 0.3
  const dash1 = `${Math.round(circ * cyberPct * 100) / 100} ${circ}`
  const dash2 = `${Math.round(circ * memberPct * 100) / 100} ${circ}`
  const offset2 = -circ * cyberPct

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>التقرير التنفيذي</title>
    <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        @page { size: A4; margin: 0; }
        body { font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif; background: #F7F8FB; color: #111827; line-height: 1.6; text-align: right; }
        /* No page-break-after on last sheet — avoids blank third page in PDF */
        .page { width: 210mm; background: #F7F8FB; position: relative; }
        /* No trailing page-break; min-height + absolute footer = same pattern as English */
        .page.dashboard-page {
            page-break-after: auto;
            min-height: 297mm;
            box-sizing: border-box;
        }
        .cover-page { width: 210mm; height: 297mm; background: linear-gradient(135deg, #f8f9fc 0%, #f0f1f7 100%); position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: center; padding: 40px 40px 30px 40px; }
        .cover-logo-wrap {
          position: absolute; top: 40px; right: 40px; z-index: 11;
          padding: 11px 15px;
          background: linear-gradient(135deg, #160f39 0%, #2d2159 100%);
          border-radius: 11px; line-height: 0;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .cover-logo-wrap img { width: 200px; height: auto; display: block; vertical-align: top; }
        .cover-decorations { position: absolute; top: 0; left: 0; width: 70%; height: 100%; opacity: 1; pointer-events: none; transform: scaleX(-1); }
        .cover-shape { position: absolute; }
        .cover-shape-1 { width: 380px; height: 380px; top: 50px; right: -80px; background: linear-gradient(135deg, rgba(125, 95, 168, 0.08), rgba(54, 39, 102, 0.08)); border-radius: 30% 70% 70% 30% / 30% 30% 70% 70%; transform: rotate(25deg); }
        .cover-shape-2 { width: 320px; height: 320px; top: 200px; right: 30px; background: linear-gradient(135deg, rgba(125, 95, 168, 0.08), rgba(54, 39, 102, 0.08)); border-radius: 40% 60% 70% 30% / 60% 30% 70% 40%; transform: rotate(-15deg); }
        .cover-shape-3 { width: 450px; height: 250px; bottom: -80px; right: -60px; background: linear-gradient(180deg, rgba(125, 95, 168, 0.08), rgba(54, 39, 102, 0.08)); border-radius: 50% 50% 0 0; }
        .cover-curve { position: absolute; bottom: -120px; right: -140px; width: 700px; height: 400px; border: 3px solid rgba(125, 95, 168, 0.15); border-radius: 50%; transform: rotate(-35deg); }
        .cover-dots { position: absolute; top: 260px; right: 200px; }
        .cover-dot-grid { display: grid; grid-template-columns: repeat(8, 1fr); gap: 10px; }
        .cover-dot { width: 5px; height: 5px; background: rgba(54, 39, 102, 0.15); border-radius: 50%; }
        .cover-content { position: relative; z-index: 10; }
        .cover-title { font-size: 52px; font-weight: 800; color: #160f39; line-height: 1.2; margin-bottom: 16px; }
        .cover-subtitle { font-size: 22px; color: #6B7280; font-weight: 500; margin-bottom: 0; }
        .cover-footer { position: absolute; bottom: 30px; left: 40px; right: 40px; z-index: 10; display: flex; justify-content: space-between; align-items: center; flex-direction: row-reverse; }
        .cover-period { font-size: 16px; color: #6B7280; font-weight: 600; }
        .cover-generated { font-size: 14px; color: #6B7280; }
        .dashboard-page { padding: 14mm 16mm 30mm; position: relative; box-sizing: border-box; }
        .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 12px; align-items: stretch; }
        .kpi-card { background: white; border-radius: 12px; padding: 12px 14px; min-height: 0; display: flex; flex-direction: column; justify-content: center; text-align: right; }
        .kpi-label { font-size: 11px; color: #6B7280; font-weight: 700; margin-bottom: 6px; line-height: 1.4; }
        .kpi-value { font-size: 28px; font-weight: 800; color: #160f39; line-height: 1; direction: ltr; text-align: right; }
        .kpi-trend { font-size: 11px; color: #7d5fa8; margin-top: 6px; font-weight: 500; }
        .section-title { font-size: 14px; font-weight: 800; color: #160f39; margin-bottom: 5px; margin-top: 10px; text-align: right; }
        .ai-summary { background: linear-gradient(135deg, #362766 0%, #7d5fa8 100%); border-radius: 12px; padding: 13px 14px; color: white; margin-bottom: 12px; }
        .ai-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 7px; flex-direction: row-reverse; gap: 8px; }
        .ai-title { font-size: 15px; font-weight: 800; }
        .confidence-badge { padding: 6px 14px; background: rgba(255,255,255,0.2); border-radius: 20px; font-size: 11px; font-weight: 700; white-space: nowrap; }
        .ai-body { font-size: 11px; line-height: 1.55; white-space: pre-wrap; text-align: right; direction: rtl; unicode-bidi: embed; }
        .ai-body strong { font-weight: 800; display: block; margin-top: 7px; margin-bottom: 3px; }
        .ai-body strong:first-child { margin-top: 0; }
        .ai-timestamp { font-size: 10px; opacity: 0.85; margin-top: 10px; direction: ltr; text-align: left; }
        .threat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px; }
        .card { background: white; border-radius: 12px; padding: 11px; min-height: 0; display: flex; flex-direction: column; page-break-inside: avoid; text-align: right; }
        .card-title { font-size: 13px; font-weight: 800; color: #160f39; margin-bottom: 9px; }
        .severity-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; margin-top: 10px; }
        .severity-card { background: white; border-radius: 8px; padding: 9px; text-align: center; }
        .severity-card.critical { background: rgba(239, 58, 95, 0.05); }
        .severity-card.high { background: rgba(255, 107, 107, 0.05); }
        .severity-card.medium { background: rgba(255, 169, 77, 0.05); }
        .severity-card.low { background: rgba(81, 207, 102, 0.05); }
        .severity-label { font-size: 10px; font-weight: 700; color: #6B7280; margin-bottom: 6px; }
        .severity-value { font-size: 22px; font-weight: 800; color: #160f39; direction: ltr; }
        .bar-chart { margin: 10px 0; }
        .bar-item { display: flex; align-items: center; margin-bottom: 8px; flex-direction: row; direction: rtl; }
        .bar-label { flex: 0 0 130px; font-size: 11px; color: #6B7280; font-weight: 600; text-align: right; padding-left: 8px; }
        .bar-track { flex: 1; height: 20px; background: #F7F8FB; border-radius: 6px; overflow: hidden; margin: 0 6px; }
        .bar-fill { height: 100%; background: linear-gradient(-90deg, #362766, #7d5fa8); border-radius: 6px; margin-right: auto; margin-left: 0; }
        .bar-value { flex: 0 0 36px; text-align: left; font-size: 13px; font-weight: 800; color: #160f39; direction: ltr; }
        .donut-container { display: flex; justify-content: center; align-items: center; padding: 6px 0; flex-direction: row-reverse; gap: 12px; }
        .donut-legend { margin: 0; }
        .legend-item { display: flex; align-items: center; margin: 5px 0; font-size: 11px; flex-direction: row-reverse; justify-content: flex-start; gap: 8px; }
        .legend-color { width: 16px; height: 16px; border-radius: 3px; flex-shrink: 0; }
        .legend-label { color: #6B7280; font-weight: 600; }
        .legend-value { font-weight: 800; color: #160f39; direction: ltr; }
        .footer {
            position: absolute;
            bottom: 18px;
            left: 16mm;
            right: 16mm;
            padding-top: 12px;
            border-top: 2px solid #362766;
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-direction: row-reverse;
        }
        .confidential { font-size: 10px; color: #6B7280; font-weight: 700; }
        .footer-brand { font-size: 14px; font-weight: 800; color: #160f39; }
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
            <div class="cover-dots"><div class="cover-dot-grid">${Array(16).fill('<div class="cover-dot"></div>').join("")}</div></div>
        </div>
        <div class="cover-content">
            <div class="cover-title">التقرير<br>التنفيذي</div>
            <div class="cover-subtitle">تم إنشاؤه لصالح: ${escapeHtml(orgName)}</div>
        </div>
        <div class="cover-footer">
            <div class="cover-generated">تاريخ الإصدار: ${escapeHtml(generatedDate)}</div>
            <div class="cover-period">${escapeHtml(periodLabel)}</div>
        </div>
    </div>
    <div class="page dashboard-page">
        <div class="kpi-grid">
            <div class="kpi-card">
                <div class="kpi-label">إجمالي الحوادث</div>
                <div class="kpi-value">${totalIncidents.toLocaleString("en-US")}</div>
                <div class="kpi-trend">&nbsp;</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">إجمالي الإزالات</div>
                <div class="kpi-value">${totalTakedown.toLocaleString("en-US")}</div>
                <div class="kpi-trend">&nbsp;</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">متوسط وقت الاستجابة (MTTR)</div>
                <div class="kpi-value">${escapeHtml(mttr)}</div>
                <div class="kpi-trend">${escapeHtml(mttrTrend)}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">المراقبة النشطة</div>
                <div class="kpi-value">${activeMonitoring.toLocaleString("en-US")}</div>
                <div class="kpi-trend">${escapeHtml(activeMonitoringTrend)}</div>
            </div>
        </div>
        <div class="ai-summary">
            <div class="ai-header">
                <span class="confidence-badge">ثقة 96٪</span>
                <div class="ai-title">رؤى أمنية مدعومة بالذكاء الاصطناعي</div>
            </div>
            <div class="ai-body">${formatAiSummaryBodyAr(aiSummaryText) || escapeHtml("لا تتوفر رؤى لهذه الفترة.")}</div>
            <div class="ai-timestamp">${escapeHtml(aiTimestamp)}</div>
        </div>
        <div class="section-title">نظرة عامة على المشهد التهديدي</div>
        <div class="threat-grid">
            <div class="card">
                <div class="card-title">توزيع الحوادث</div>
                <div class="bar-chart">${barItems}</div>
            </div>
            <div class="card">
                <div class="card-title">توزيع مصادر الكشف</div>
                <div class="donut-container">
                    <div class="donut-legend">
                        <div class="legend-item">
                            <span class="legend-value">${detectionMember.toLocaleString("en-US")}</span>
                            <span class="legend-label">العضو</span>
                            <div class="legend-color" style="background: #7d5fa8"></div>
                        </div>
                        <div class="legend-item">
                            <span class="legend-value">${detectionCyberCube.toLocaleString("en-US")}</span>
                            <span class="legend-label">CyberCube</span>
                            <div class="legend-color" style="background: #362766"></div>
                        </div>
                    </div>
                    <svg width="120" height="120" viewBox="0 0 140 140">
                        <circle cx="70" cy="70" r="50" fill="none" stroke="#362766" stroke-width="25" stroke-dasharray="${dash1}" transform="rotate(-90 70 70)"/>
                        <circle cx="70" cy="70" r="50" fill="none" stroke="#7d5fa8" stroke-width="25" stroke-dasharray="${dash2}" stroke-dashoffset="${offset2}" transform="rotate(-90 70 70)"/>
                        <text x="70" y="70" text-anchor="middle" dy="7" font-size="24" font-weight="800" fill="#160f39">${donutTotal.toLocaleString("en-US")}</text>
                    </svg>
                </div>
            </div>
        </div>
        <div class="severity-grid">
            <div class="severity-card critical">
                <div class="severity-label">حرج</div>
                <div class="severity-value">${severityCritical}</div>
            </div>
            <div class="severity-card high">
                <div class="severity-label">مرتفع</div>
                <div class="severity-value">${severityHigh}</div>
            </div>
            <div class="severity-card medium">
                <div class="severity-label">متوسط</div>
                <div class="severity-value">${severityMedium}</div>
            </div>
            <div class="severity-card low">
                <div class="severity-label">منخفض</div>
                <div class="severity-value">${severityLow}</div>
            </div>
        </div>
        <div class="footer">
            <div class="footer-brand">CyberCube</div>
            <div>${escapeHtml(periodLabel)}</div>
            <div class="confidential">سري</div>
        </div>
    </div>
</body>
</html>`
}
