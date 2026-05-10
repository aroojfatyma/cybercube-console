import type { EasmExecutiveSummaryTemplateData } from "./easm-executive-summary-template"

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function formatAiInsights(text: string): string {
  const normalized = (text || "").trim()
  if (!normalized) {
    return `"لا تتوفر رؤى لهذه الفترة."`
  }
  return `"${escapeHtml(normalized).replace(/\n/g, "<br>")}"`
}

function percentWidth(value: number, total: number): number {
  if (total <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((value / total) * 100)))
}

function donutSegments(values: number[]): { first: number; second: number; third: number; fourth: number; offset2: number; offset3: number; offset4: number } {
  const total = values.reduce((sum, value) => sum + value, 0)
  const circumference = 251.2
  if (total <= 0) {
    return { first: 0, second: 0, third: 0, fourth: 0, offset2: 0, offset3: 0, offset4: 0 }
  }
  const first = (values[0] / total) * circumference
  const second = (values[1] / total) * circumference
  const third = (values[2] / total) * circumference
  const fourth = (values[3] / total) * circumference
  return {
    first,
    second,
    third,
    fourth,
    offset2: -first,
    offset3: -(first + second),
    offset4: -(first + second + third),
  }
}

export function buildEasmExecutiveSummaryHtmlArabic(data: EasmExecutiveSummaryTemplateData): string {
  const totalServices = Math.max(0, data.services.total)
  const serviceDenominator = totalServices > 0 ? totalServices : 1
  const totalFindingsSafe = Math.max(0, data.totalFindings)
  const findingsDenominator = totalFindingsSafe > 0 ? totalFindingsSafe : 1
  const categoryValues = [data.categories.misconfiguration, data.categories.vulnerability, data.categories.shadowIt, data.categories.other]
  const donut = donutSegments(categoryValues)

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>التقرير التنفيذي لـ EASM</title>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        @page { size: A4; margin: 0; }
        body {
            font-family: 'Cairo', "Century Gothic", CenturyGothic, AppleGothic, sans-serif;
            background: #F7F8FB; color: #111827; line-height: 1.5; text-align: right;
        }
        .page {
            width: 210mm; min-height: 297mm; background: #F7F8FB;
            page-break-after: always; position: relative; padding: 20mm; padding-bottom: 25mm;
        }
        .cover-page {
            width: 210mm; height: 297mm; background: linear-gradient(135deg, #f8f9fc 0%, #f0f1f7 100%);
            position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-start;
            padding: 40px;
            padding-top: 128px;
            box-sizing: border-box;
        }
        .cover-logo-wrap {
          position: absolute; top: 40px; right: 40px; z-index: 11;
          padding: 12px 16px;
          background: linear-gradient(135deg, #160f39 0%, #2d2159 100%);
          border-radius: 11px; line-height: 0;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .cover-logo-wrap img { width: 260px; height: auto; display: block; vertical-align: top; }
        .cover-decorations { position: absolute; top: 0; left: 0; width: 70%; height: 100%; pointer-events: none; transform: scaleX(-1); }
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
        .cover-content { position: relative; z-index: 10; margin-top: 0; text-align: right; max-width: 100%; }
        .cover-title {
            font-size: 52px; font-weight: 800; color: #160f39; line-height: 1.2; margin-bottom: 16px; letter-spacing: -1px;
            text-transform: uppercase;
        }
        .cover-subtitle { font-size: 24px; color: #6B7280; font-weight: 400; margin-bottom: 32px;}
        .cover-meta {
            font-size: 16px; color: #4B5563; margin-bottom: 8px; font-weight: 500;
        }
        .cover-footer {
            position: absolute; bottom: 30px; right: 40px; left: 40px; z-index: 10;
            display: flex; justify-content: space-between; align-items: center;
            flex-direction: row-reverse;
        }
        .cover-generated { font-size: 14px; color: #160f39; font-weight: 700; }
        .confidential { font-weight: 700; color: #9CA3AF; letter-spacing: 1px; text-transform: uppercase; font-size: 12px; }
        .page-header {
            display: flex; justify-content: space-between; align-items: center;
            margin-bottom: 24px; border-bottom: 2px solid #E5E7EB; padding-bottom: 12px;
        }
        .page-title { font-size: 24px; font-weight: 800; color: #160f39; text-transform: uppercase; }
        .page-subtitle { font-size: 14px; color: #6B7280; font-weight: 600; }
        .card {
            background: white; border-radius: 12px; padding: 20px;
            border: none; box-shadow: none;
            margin-bottom: 20px;
        }
        .card-title {
            font-size: 14px; font-weight: 700; color: #160f39; margin-bottom: 16px;
            text-transform: uppercase; letter-spacing: 0.5px;
        }
        .grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; }
        .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; }
        .kpi-card {
            background: white; border: none; border-radius: 8px;
            padding: 16px; text-align: center; display: flex; flex-direction: column; justify-content: center; min-height: 100px;
        }
        .kpi-val { font-size: 28px; font-weight: 800; color: #160f39; margin-bottom: 4px; direction: ltr; }
        .kpi-lbl { font-size: 11px; color: #6B7280; font-weight: 700; text-transform: uppercase; }
        .chart-container { height: 250px; display: flex; align-items: center; justify-content: center; position: relative; width: 100%; }
        .stacked-bar-container { display: flex; flex-direction: row-reverse; height: 24px; border-radius: 6px; overflow: hidden; margin-top: 10px; width: 100%; }
        .sb-seg { height: 100%; }
        .sb-legend { display: flex; gap: 16px; margin-top: 12px; justify-content: center; flex-direction: row; font-size: 10px; color: #4B5563; flex-wrap: wrap; }
        .sb-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-left: 4px; }
        .insight-card { background: #F3F4F6; padding: 16px; border-radius: 8px; margin-bottom: 16px; border-right: 4px solid #7d5fa8; }
        .insight-text { font-size: 13px; color: #374151; font-weight: 500; font-style: italic; }
        .footer {
            position: absolute; bottom: 20mm; right: 20mm; left: 20mm;
            padding-top: 12px; border-top: 2px solid #362766;
            display: flex; justify-content: space-between; align-items: center;
            font-size: 11px; color: #6B7280;
        }
        .footer-brand { color: #160f39; font-weight: 700; font-size: 14px; }
    </style>
</head>
<body>
    <div class="cover-page">
        <div class="cover-logo-wrap"><img src="${data.logoDataUri}" alt="CyberCube" onerror="this.closest('.cover-logo-wrap').style.display='none'"></div>
        <div class="cover-decorations">
            <div class="cover-shape cover-shape-1"></div>
            <div class="cover-shape cover-shape-2"></div>
            <div class="cover-shape cover-shape-3"></div>
            <div class="cover-curve"></div>
            <div class="cover-dots"><div class="cover-dot-grid">${Array(64).fill('<div class="cover-dot"></div>').join("")}</div></div>
        </div>
        <div class="cover-content">
            <div class="cover-title">التقرير التنفيذي لـ EASM</div>
            <div class="cover-subtitle">نظرة عامة على سطح الهجوم الخارجي والتعرض للمخاطر</div>
            <div style="margin-top: 40px;">
                <div class="cover-meta">تم إنشاؤه لصالح: ${escapeHtml(data.orgName)}</div>
                <div class="cover-meta">إطار زمني: ${escapeHtml(data.timeRangeLabel)}</div>
                <div class="cover-meta">تاريخ الإصدار: ${escapeHtml(data.generatedDate)}</div>
            </div>
        </div>
        <div class="cover-footer">
            <div class="cover-generated">CyberCube | منصة CubeSight</div>
            <div class="confidential">سري</div>
        </div>
    </div>

    <div class="page">
        <header class="page-header">
            <div class="page-title">نظرة عامة تنفيذية</div>
            <div class="page-subtitle">حالة سطح الهجوم الخارجي</div>
        </header>

        <div class="card">
            <div class="card-title">مؤشرات الأداء الرئيسية</div>
            <div class="grid-4">
                <div class="kpi-card"><div class="kpi-val" style="color:#160f39;">${data.totalAssets.toLocaleString("en-US")}</div><div class="kpi-lbl">إجمالي الأصول الرقمية</div></div>
                <div class="kpi-card"><div class="kpi-val" style="color:#160f39;">${data.totalFindings.toLocaleString("en-US")}</div><div class="kpi-lbl">إجمالي النتائج</div></div>
                <div class="kpi-card"><div class="kpi-val" style="color:#160f39;">${data.severity.critical.toLocaleString("en-US")}</div><div class="kpi-lbl">مخاطر حرجة</div></div>
                <div class="kpi-card"><div class="kpi-val" style="color:#160f39;">${data.severity.high.toLocaleString("en-US")}</div><div class="kpi-lbl">مخاطر عالية</div></div>
            </div>
        </div>

        <div class="grid-2" style="grid-template-columns: 1fr 1fr;">
            <div class="card" style="display: flex; flex-direction: column; align-items: center; justify-content: center; position: relative; padding: 30px 20px;">
                <div class="card-title" style="align-self: flex-start; margin-bottom: 0;">نظرة عامة على التصنيف الأمني</div>
                <div style="position: relative; width: 140px; height: 140px; margin: 25px 0 15px 0;">
                    <svg viewBox="0 0 100 100" style="width: 100%; height: 100%; filter: drop-shadow(0 4px 6px rgba(16, 185, 129, 0.2));">
                        <circle cx="50" cy="50" r="40" fill="transparent" stroke="#E5E7EB" stroke-width="12" />
                        <circle cx="50" cy="50" r="40" fill="transparent" stroke="url(#scoreGrad)" stroke-width="12" stroke-linecap="round" stroke-dasharray="251.2" stroke-dashoffset="${(251.2 * (1 - (Math.max(0, Math.min(100, data.severity.critical)) / 100))).toFixed(2)}" transform="rotate(-90 50 50)" />
                        <defs>
                            <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                                <stop offset="0%" stop-color="#DC2626" />
                                <stop offset="100%" stop-color="#EF4444" />
                            </linearGradient>
                        </defs>
                    </svg>
                    <div style="position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;">
                        <div style="font-size: 32px; font-weight: 800; color: #160f39; line-height: 1; margin-top: 6px; direction: ltr;">${data.severity.critical.toLocaleString("en-US")}</div>
                    </div>
                </div>
                <div style="font-size: 14px; font-weight: 800; color: #DC2626; text-transform: uppercase;">مخاطر حرجة</div>
                <div style="font-size: 11px; color: #6B7280; font-weight: 600; margin-top: 4px; text-transform: uppercase;">إجمالي المخاطر الحرجة</div>
            </div>

            <div class="card">
                <div class="card-title">توزيع الخدمات المكشوفة</div>
                <div style="margin-top: 45px; margin-bottom: 20px;">
                    <div style="display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 6px;">
                        <span style="font-weight: 600;">توزيع بروتوكولات الخدمة</span>
                        <span style="color: #6B7280;">الإجمالي: ${data.services.total.toLocaleString("en-US")} خدمة</span>
                    </div>
                    <div class="stacked-bar-container">
                        <div class="sb-seg" style="width: ${percentWidth(data.services.https, serviceDenominator)}%; background: #362766;"></div>
                        <div class="sb-seg" style="width: ${percentWidth(data.services.ssh, serviceDenominator)}%; background: #7d5fa8;"></div>
                        <div class="sb-seg" style="width: ${percentWidth(data.services.rdp, serviceDenominator)}%; background: #ef3a5f;"></div>
                        <div class="sb-seg" style="width: ${percentWidth(data.services.other, serviceDenominator)}%; background: #D1D5DB;"></div>
                    </div>
                    <div class="sb-legend">
                        <div><span class="sb-dot" style="background: #362766;"></span>HTTPS (${data.services.https})</div>
                        <div><span class="sb-dot" style="background: #7d5fa8;"></span>SSH (${data.services.ssh})</div>
                        <div><span class="sb-dot" style="background: #ef3a5f;"></span>RDP (${data.services.rdp})</div>
                        <div><span class="sb-dot" style="background: #D1D5DB;"></span>أخرى (${data.services.other})</div>
                    </div>
                </div>
            </div>
        </div>

        <div class="footer">
            <div class="confidential">سري</div>
            <div>الصفحة 1 من 2</div>
            <div class="footer-brand">CyberCube</div>
        </div>
    </div>

    <div class="page">
       <header class="page-header">
            <div class="page-title">توزيع المخاطر</div>
            <div class="page-subtitle">تحليل التعرض للمخاطر</div>
        </header>

        <div class="grid-2" style="grid-template-columns: 1fr 1fr;">
             <div class="card" style="margin-bottom: 0;">
                <div class="card-title">النتائج حسب الفئة</div>
                <div class="chart-container">
                    <svg width="200" height="200" viewBox="0 0 100 100">
                        <circle cx="50" cy="50" r="40" fill="transparent" stroke="#E5E7EB" stroke-width="20"/>
                        <circle cx="50" cy="50" r="40" fill="transparent" stroke="#ef3a5f" stroke-width="20" stroke-dasharray="${donut.first.toFixed(2)} 251.2" transform="rotate(-90 50 50)"/>
                        <circle cx="50" cy="50" r="40" fill="transparent" stroke="#F59E0B" stroke-width="20" stroke-dasharray="${donut.second.toFixed(2)} 251.2" stroke-dashoffset="${donut.offset2.toFixed(2)}" transform="rotate(-90 50 50)"/>
                        <circle cx="50" cy="50" r="40" fill="transparent" stroke="#362766" stroke-width="20" stroke-dasharray="${donut.third.toFixed(2)} 251.2" stroke-dashoffset="${donut.offset3.toFixed(2)}" transform="rotate(-90 50 50)"/>
                        <circle cx="50" cy="50" r="40" fill="transparent" stroke="#D1D5DB" stroke-width="20" stroke-dasharray="${donut.fourth.toFixed(2)} 251.2" stroke-dashoffset="${donut.offset4.toFixed(2)}" transform="rotate(-90 50 50)"/>
                    </svg>
                    <div style="position: absolute; text-align: center;">
                        <div style="font-size: 24px; font-weight: 800; color: #160f39; direction: ltr;">${data.totalFindings.toLocaleString("en-US")}</div>
                        <div style="font-size: 10px; color: #6B7280; text-transform: uppercase;">نتائج</div>
                    </div>
                </div>
                <div class="sb-legend" style="flex-wrap: wrap;">
                     <div><span class="sb-dot" style="background: #ef3a5f;"></span>تكوين خاطئ (${data.categories.misconfiguration})</div>
                     <div><span class="sb-dot" style="background: #F59E0B;"></span>ثغرات (${data.categories.vulnerability})</div>
                     <div><span class="sb-dot" style="background: #362766;"></span>تقنية معلومات الظل (${data.categories.shadowIt})</div>
                     <div><span class="sb-dot" style="background: #D1D5DB;"></span>أخرى (${data.categories.other})</div>
                </div>
            </div>

            <div class="card" style="margin-bottom: 0;">
                <div class="card-title">تصنيف الخطورة</div>
                 <div style="margin-top: 30px;">
                    <div style="margin-bottom: 15px;">
                        <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:4px; font-weight:700;">
                            <span>حرجة</span><span style="direction: ltr;">${data.severity.critical}</span>
                        </div>
                        <div style="background:#F3F4F6; height:8px; border-radius:4px;"><div style="background:#DC2626; width:${percentWidth(data.severity.critical, findingsDenominator)}%; height:100%; border-radius:4px; margin-right: 0; margin-left: auto;"></div></div>
                    </div>
                    <div style="margin-bottom: 15px;">
                        <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:4px; font-weight:700;">
                            <span>عالية</span><span style="direction: ltr;">${data.severity.high}</span>
                        </div>
                        <div style="background:#F3F4F6; height:8px; border-radius:4px;"><div style="background:#EA580C; width:${percentWidth(data.severity.high, findingsDenominator)}%; height:100%; border-radius:4px; margin-right: 0; margin-left: auto;"></div></div>
                    </div>
                    <div style="margin-bottom: 15px;">
                        <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:4px; font-weight:700;">
                            <span>متوسطة</span><span style="direction: ltr;">${data.severity.medium}</span>
                        </div>
                        <div style="background:#F3F4F6; height:8px; border-radius:4px;"><div style="background:#D97706; width:${percentWidth(data.severity.medium, findingsDenominator)}%; height:100%; border-radius:4px; margin-right: 0; margin-left: auto;"></div></div>
                    </div>
                     <div style="margin-bottom: 15px;">
                        <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:4px; font-weight:700;">
                            <span>منخفضة</span><span style="direction: ltr;">${data.severity.low}</span>
                        </div>
                        <div style="background:#F3F4F6; height:8px; border-radius:4px;"><div style="background:#059669; width:${percentWidth(data.severity.low, findingsDenominator)}%; height:100%; border-radius:4px; margin-right: 0; margin-left: auto;"></div></div>
                    </div>
                     <div style="margin-bottom: 15px;">
                        <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:4px; font-weight:700;">
                            <span>معلوماتية</span><span style="direction: ltr;">${data.severity.info}</span>
                        </div>
                        <div style="background:#F3F4F6; height:8px; border-radius:4px;"><div style="background:#6B7280; width:${percentWidth(data.severity.info, findingsDenominator)}%; height:100%; border-radius:4px; margin-right: 0; margin-left: auto;"></div></div>
                    </div>
                 </div>
            </div>
        </div>

        <div class="card" style="margin-top: 20px;">
            <div class="card-title">رؤى تنفيذية مدعومة بالذكاء الاصطناعي</div>
            <div class="insight-card">
                 <div class="insight-text">${formatAiInsights(data.aiInsights)}</div>
            </div>
        </div>

        <div class="footer">
            <div class="confidential">سري</div>
            <div>الصفحة 2 من 2</div>
            <div class="footer-brand">CyberCube</div>
        </div>
    </div>
</body>
</html>`
}

