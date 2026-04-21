export type EasmExecutiveInsightsInput = {
  orgName: string
  timeRange: string
  securityScore: number
  riskLevel: string
  totalAssets: number
  totalFindings: number
  severity: {
    critical: number
    high: number
    medium: number
    low: number
  }
  categories: {
    misconfiguration: number
    vulnerability: number
    shadowIt: number
  }
  services: {
    total: number
    https: number
    ssh: number
    rdp: number
    other: number
  }
  outputLanguage: "en" | "ar"
}

const FALLBACK_INSIGHTS_EN = `The organization currently shows a ${"{{risk}}"} posture with a security score of ${"{{score}}"}/100. Priority should focus on reducing critical and high findings while addressing dominant category-level risks. Exposure from externally accessible services, especially SSH and RDP, should be continuously reviewed and minimized where possible.

- Prioritize remediation for critical and high-severity findings.
- Address the top issue category causing the largest finding concentration.
- Reduce unnecessary externally exposed services, especially SSH and RDP.`

const FALLBACK_INSIGHTS_AR = `تُظهر المؤسسة حالياً مستوى مخاطر ${"{{risk}}"} مع درجة أمنية ${"{{score}}"}/100. يجب أن تركز الأولوية على خفض النتائج الحرجة والعالية ومعالجة الفئة الأكثر تأثيراً في النتائج. كما ينبغي مراجعة الخدمات المكشوفة خارجياً بشكل مستمر وتقليل ما لا يلزم، خصوصاً SSH وRDP.

- أعطِ أولوية لمعالجة النتائج الحرجة وعالية الخطورة.
- عالج الفئة الأكثر تأثيراً في توزيع النتائج.
- خفّض الخدمات المكشوفة غير الضرورية، خاصة SSH وRDP.`

function fallbackInsights(input: EasmExecutiveInsightsInput): string {
  const template = input.outputLanguage === "ar" ? FALLBACK_INSIGHTS_AR : FALLBACK_INSIGHTS_EN
  return template
    .replace("{{risk}}", input.riskLevel)
    .replace("{{score}}", String(input.securityScore))
}

export async function generateEasmExecutiveInsights(input: EasmExecutiveInsightsInput): Promise<string> {
  const openaiApiKey = process.env.OPENAI_API_KEY
  if (!openaiApiKey) {
    return fallbackInsights(input)
  }

  const prompt = `You are a cybersecurity analyst generating a concise executive summary for an External Attack Surface Management (EASM) report.

Output format: Write a short, polished paragraph (3-5 sentences) followed by 2-3 bullet-point recommendations.

The paragraph should cover:
- Overall security posture, starting with the security rating score and risk level.
- The single most standout insight (dominant category or critical/high concentration).
- What the findings breakdown implies (misconfiguration exposure vs. shadow IT risk vs. vulnerability debt).
- A brief sense of asset and service exposure (total assets, exposed services, and risky protocols like RDP or SSH).

Recommendations should:
- Prioritize remediation of critical and high findings.
- Address the dominant finding category.
- Reduce exposure from risky or unnecessary open services (especially RDP, SSH).

Use counts for category and service fields (not percentages).

Input Data:
Organization: ${input.orgName}
Time Range: ${input.timeRange}
Security Rating: ${input.securityScore}/100 — ${input.riskLevel}
Total Assets: ${input.totalAssets}
Total Findings: ${input.totalFindings}
Severity: Critical ${input.severity.critical}, High ${input.severity.high}, Medium ${input.severity.medium}, Low ${input.severity.low}
Findings by Category (counts): Misconfiguration ${input.categories.misconfiguration}, Vulnerability ${input.categories.vulnerability}, Shadow IT ${input.categories.shadowIt}
Exposed Services (counts): Total ${input.services.total} — HTTPS ${input.services.https}, SSH ${input.services.ssh}, RDP ${input.services.rdp}, Other ${input.services.other}

Language requirement: ${input.outputLanguage === "ar" ? "Arabic (Modern Standard Arabic)." : "English."}`

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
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
              input.outputLanguage === "ar"
                ? "أنت محلل أمن سيبراني يكتب ملخصات تنفيذية واضحة ومهنية باللغة العربية الفصحى."
                : "You are a cybersecurity analyst writing concise executive summaries for leadership.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.3,
        max_tokens: input.outputLanguage === "ar" ? 500 : 350,
      }),
    })

    if (!response.ok) {
      return fallbackInsights(input)
    }
    const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> }
    const content = payload.choices?.[0]?.message?.content?.trim()
    if (!content) {
      return fallbackInsights(input)
    }
    return content
  } catch {
    return fallbackInsights(input)
  }
}

