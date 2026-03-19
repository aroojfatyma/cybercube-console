/**
 * Shared logic for generating AI-powered Brand Protection Summary.
 * Used by /api/dashboard/ai-summary and /api/cubex/reports/executive-summary
 * so the report can get the summary in-process without an internal HTTP fetch.
 */

export type DashboardDataForSummary = {
  totalIncidents?: number
  statusBreakdown?: Record<string, number>
  platformDistribution?: Record<string, number>
  incidentTypeDistribution?: Record<string, number>
  monitoredIncidents?: { total?: number; breakdown?: Record<string, number> }
  severityDistribution?: { critical?: number; high?: number; medium?: number; low?: number }
}

export type GenerateSummaryParams = {
  dashboardData: DashboardDataForSummary
  brandName?: string
  periodStart?: string
  periodEnd?: string
  /** When "ar", summary is generated entirely in Modern Standard Arabic. Default "en" = unchanged English behavior. */
  outputLanguage?: "en" | "ar"
}

export async function generateBrandProtectionSummary(params: GenerateSummaryParams): Promise<string> {
  const {
    dashboardData,
    brandName = "Organization",
    periodStart = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    periodEnd = new Date().toISOString().split("T")[0],
    outputLanguage = "en",
  } = params

  const {
    totalIncidents = 0,
    statusBreakdown = {},
    platformDistribution = {},
    incidentTypeDistribution = {},
    monitoredIncidents = {},
    severityDistribution = {},
  } = dashboardData

  const incidentTypes = {
    domains: platformDistribution["Domain"] || platformDistribution["domains"] || 0,
    social_media:
      (platformDistribution["Facebook"] || 0) +
      (platformDistribution["Twitter"] || 0) +
      (platformDistribution["Instagram"] || 0) +
      (platformDistribution["LinkedIn"] || 0) +
      (platformDistribution["TikTok"] || 0) +
      (platformDistribution["Social Media"] || 0),
    data_leakage:
      platformDistribution["Data Exposure"] ||
      platformDistribution["Data Leakage"] ||
      platformDistribution["data_leakage"] ||
      0,
    other: Object.entries(platformDistribution).reduce((sum, [key, value]) => {
      const lowerKey = key.toLowerCase()
      if (
        ![
          "domain",
          "domains",
          "facebook",
          "twitter",
          "instagram",
          "linkedin",
          "tiktok",
          "social media",
          "data exposure",
          "data leakage",
          "data_leakage",
        ].includes(lowerKey)
      ) {
        return sum + (typeof value === "number" ? value : 0)
      }
      return sum
    }, 0),
  }

  const dominantType = Object.keys(incidentTypeDistribution).length > 0
    ? Object.entries(incidentTypeDistribution).reduce(
        (max, [key, value]) => (value > max.value ? { key, value } : max),
        { key: "Other", value: 0 },
      ).key
    : Object.entries(incidentTypes).reduce(
        (max, [key, value]) => (value > max.value ? { key, value } : max),
        { key: "other", value: 0 },
      ).key

  const status = {
    resolved:
      statusBreakdown["Takedown Completed"] ||
      statusBreakdown.resolved ||
      statusBreakdown.closed ||
      0,
    pending:
      statusBreakdown["Work In Progress"] ||
      statusBreakdown.inProgress ||
      statusBreakdown.pending ||
      0,
    awaiting_feedback:
      statusBreakdown["Awaiting Feedback"] || statusBreakdown.awaitingFeedback || 0,
    closed: statusBreakdown["Closed"] || statusBreakdown.closed || 0,
  }

  const monitoredBreakdown = monitoredIncidents.breakdown || {}
  const monitoredIncidentsData = {
    total_monitored: monitoredIncidents.total || 0,
    phishing: monitoredBreakdown["Phishing"] || 0,
    impersonation: monitoredBreakdown["Impersonation"] || 0,
    fake_apps: monitoredBreakdown["Fake Apps"] || 0,
    rogue_ads: monitoredBreakdown["Rogue Ads"] || 0,
    fraud_pages: monitoredBreakdown["Fraud Pages"] || 0,
    leaked_docs:
      monitoredBreakdown["Leaked Docs"] || monitoredBreakdown["Leaked Documents"] || 0,
  }

  const severity = {
    critical:
      severityDistribution.critical ?? Math.ceil(totalIncidents * 0.1),
    high: severityDistribution.high ?? Math.ceil(totalIncidents * 0.2),
    medium: severityDistribution.medium ?? Math.ceil(totalIncidents * 0.4),
    low: severityDistribution.low ?? Math.ceil(totalIncidents * 0.3),
  }

  const inputData = {
    brand_name: brandName,
    period_start: periodStart,
    period_end: periodEnd,
    total_incidents: totalIncidents,
    severity,
    incident_types: incidentTypes,
    actual_incident_types: incidentTypeDistribution,
    monitored_incidents: monitoredIncidentsData,
    status,
    dominant_incident_type: dominantType,
  }

  const promptEn = `You are an AI assistant generating a compact Brand Protection Summary for a dashboard pop-up. 
Your response must be short, clear, and based only on the provided JSON. 

Use the structure below: 

**Overview**

Write 1 short sentence summarizing: 
- brand name 
- reporting period 
- total incidents 
- dominant incident type 
- general severity trend 

**Key Highlights**

Provide 2 concise bullets with insights taken directly from the data 
(e.g., severity distribution, most active channels, monitoring coverage, status progress). 

**Focus Areas**

Provide 2 short action-oriented bullets tied to the data. 
If any incidents are in "awaiting_feedback", clearly highlight that the client's input is required. 

**Rules**
- No invented numbers or assumptions 
- No mention of JSON or internal processing 
- No technical words like issues/bugs/flaws 
- Executive tone 
- Maximum 55 words total 
- Section titles must remain unchanged 

**Input (JSON)**

${JSON.stringify(inputData, null, 2)}`

  const promptAr = `أنت مساعد ذكاء اصطناعي تُعدّ ملخصاً تنفيذياً مختصراً لحماية العلامة التجارية. اكتب الحصيلة بالكامل بالعربية الفصحى الحديثة فقط، اعتماداً حصرياً على بيانات JSON أدناه.

استخدم الهيكل التالي حرفياً (مع الحفاظ على علامتي ** حول العناوين):

**نظرة عامة**

جملة واحدة قصيرة تلخص: اسم العلامة، الفترة، إجمالي الحوادث، النوع السائد، واتجاه الخطورة.

**أبرز النقاط**

نقطتان بنقطتين (-) في بداية كل سطر، مأخوذتان مباشرة من البيانات (الخطورة، القنوات، المراقبة، الحالة).

**مجالات التركيز**

نقطتان عمليتان (-)؛ إن وُجدت حوادث في awaiting_feedback فاذكر بوضوح حاجة لمدخلات العميل.

**قواعد**
- لا تخترع أرقاماً
- لا تذكر JSON أو المعالجة الداخلية
- نبرة تنفيذية
- حوالي 60–80 كلمة كحد أقصى
- العناوين بالعربية كما في المثال أعلاه مع **

**البيانات (JSON)**

${JSON.stringify(inputData, null, 2)}`

  const prompt = outputLanguage === "ar" ? promptAr : promptEn

  const openaiApiKey = process.env.OPENAI_API_KEY
  if (!openaiApiKey) {
    throw new Error("OpenAI API key not configured")
  }

  const openaiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${openaiApiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            outputLanguage === "ar"
              ? "أنت خبير في كتابة التقارير التنفيذية لحماية العلامة التجارية والمخاطر الرقمية. تكتب بالعربية الفصحى فقط عند الطلب."
              : "You are an expert executive report writer specializing in brand protection and digital risk management.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.3,
      max_tokens: outputLanguage === "ar" ? 450 : 300,
    }),
  })

  if (!openaiResponse.ok) {
    const errorText = await openaiResponse.text()
    throw new Error(`OpenAI API error: ${openaiResponse.statusText} - ${errorText}`)
  }

  const openaiData = (await openaiResponse.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }
  const summary = openaiData.choices?.[0]?.message?.content?.trim() || ""
  return summary
}
