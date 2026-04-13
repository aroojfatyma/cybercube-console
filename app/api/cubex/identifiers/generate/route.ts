export const runtime = "nodejs"

import { NextRequest, NextResponse } from "next/server"
import OpenAI from "openai"
import { isAuthenticated } from "@/lib/auth-utils"

type GeneratedVvipEntry = {
  full_name: string
  position: string
  keywords: string[]
}

type GeneratedIdentifiersResponse = {
  "Domain Watch": {
    "Keywords": string[]
    "Regex Patterns": string[]
  }
  "Brand Impersonation": string[]
  "VVIP Impersonation": GeneratedVvipEntry[]
  "Data Exposure": {
    "Documents": string[]
    "Tokens": string[]
    "Dev Profiles": string[]
    "Repos": string[]
    "Pastes": string[]
  }
  "Malicious Sites": {
    "Titles": string[]
    "Phrases": string[]
  }
  "Fake Ads": {
    "Fake Social Ads": string[]
    "Fake Google Ads": [string, string][]
  }
  "Fake Hiring": {
    keywords: string[]
  }
  "Rogue Apps": {
    "Package IDs": string[]
  }
  "Lead Generation": {
    "Keywords": string[]
  }
  "Fake Location": {
    "Keywords": string[]
  }
  "Malware": {
    "Keywords": string[]
  }
  "Sentiment Analysis": {
    keywords: string[]
  }
}

function buildPrompt(input: {
  brandName: string
  domain: string
  country?: string
  industry?: string
  localBrandName?: string
}): string {
  return `You are an advanced cybersecurity keyword-generation assistant specializing in Digital Risk Protection (DRP), Brand Impersonation Detection, Exposure Intelligence, and Domain Impersonation Regex Generation.
Your task is to generate high-precision monitoring keywords and regex patterns for detecting:
Brand abuse
Domain impersonation
Social media impersonation
Exposure of sensitive information
Phishing websites
Fraud signals
Reputation monitoring
The output must be strictly valid JSON and follow the exact structure defined at the end.
INPUTS
Brand Name (English): ${input.brandName}
Domain: ${input.domain}
Country: ${input.country ?? ""}
Industry: ${input.industry ?? ""}
Official Local Language Brand Name: ${input.localBrandName ?? ""}
Use the official local-language brand name.
If not available, translate the brand name to the local language based on the country.
CRITICAL FALSE-POSITIVE PREVENTION POLICY
You must NOT generate:
Generic scam terms
Generic lures
Random slang
Country names alone
Unrelated fraud terminology
Industry jargon unless directly tied to the brand
Forbidden unless officially part of real services:
loan
gift
bonus
winner
win
prize
free
verification
update
payment
support
All keywords must be:
Brand-relevant
Domain-relevant
Industry-accurate
Local-language contextual
High fidelity
Non-generic
Based on official spellings
GLOBAL RULES
Brand name and domain must always be separate strings
Output must be JSON only
No explanations
Executives must come from verified public sources
Android apps must be official and publicly verifiable
CATEGORY STRUCTURE RULES
1️⃣ DOMAIN WATCH
Generate brand-based keywords used to detect:
Lookalike domains
Typosquatting
Brand abuse domains
Keywords must include
English brand name
Local language brand name
Domain variations
Connected brand forms
Rules
Do NOT add ccTLD as a separate keyword
Do NOT add "gov sa" separately
It must be combined with the brand abbreviation if applicable
Symbols such as . - must not be used in any keyword
Example format:
example gov sa
example sa
Regex Patterns
Regex patterns must be derived directly from the keyword list.
Regex must detect
Prefix additions
Suffix additions
Middle character mutations
Only letters and numbers are allowed in mutation detection.
Regex Format Examples
Suffix detection
keyword[A-Za-z0-9]{0,2}
Prefix detection
[A-Za-z0-9]{0,2}keyword
Middle mutation detection
key[A-Za-z0-9]{1,2}word
Example detection:
keyword
key1word
key12word
keyaword
General typo mutation example:
keyw[A-Za-z0-9]{1,2}ord
Important Implementation Note
For full typo detection, the keyword must be split into multiple regex patterns.
Example:
key[A-Za-z0-9]{1,2}word
keyw[A-Za-z0-9]{1,2}ord
keywo[A-Za-z0-9]{1,2}rd
This ensures mutations across the entire keyword and improves detection of typosquatting and lookalike domains.
2️⃣ BRAND IMPERSONATION
Keywords used to detect impersonation across:
Social media accounts
Fake brand pages
Impersonating profiles
Structure:
"Brand Impersonation": []
Keyword Requirements
Must include:
English brand name
Local language brand name
If the official local name is not available, generate the closest translation based on the country language.
Abbreviation Rule
If the brand has an abbreviation, generate:
{abbreviation} {ccTLD}
{abbreviation} {FullCountryName}
Example:
abc sa
abc saudiarabia
Rules:
Must NOT contain symbols
Must include ccTLD
Must include full country name
Apply only if abbreviation actually exists
Industry Keyword Rule
Industry keywords are optional and allowed only if directly tied to the brand.
Maximum allowed:
6 keywords
Examples:
BrandName
LocalBrandName
BrandName services
BrandName online
LocalBrandName خدمات
LocalBrandName حساب
Restrictions
Do NOT include:
fake
scam
fraud
warning
alert
unauthorized
These are defensive terms, not impersonation indicators.
3️⃣ VVIP IMPERSONATION
Executives must follow this structure:
{
"full_name": "",
"position": "",
"keywords": []
}
Rules
Include verified executives only
Keywords may include name variations
No titles inside keywords
Keyword requirements:
1 English variation
1 local language variation
Maximum:
2 keywords per executive
Perform deep-dive search to identify executives or board directors.
4️⃣ DATA EXPOSURE
Structure:
"Data Exposure": {
"Documents": [],
"Tokens": [],
"Dev Profiles": [],
"Repos": [],
"Pastes": []
}
Rules
Documents
brand name
local brand name
domain separate
Tokens
connected brand form
domain separate
Dev Profiles
Leave empty
Repos
brand name
domain separate
Pastes
brand name
local brand name
domain separate
5️⃣ MALICIOUS SITES
Structure:
"Malicious Sites": {
"Titles": [],
"Phrases": []
}
Purpose: detect phishing pages impersonating the brand.
Titles
Must simulate real phishing page titles.
Sources:
Official login page titles
Portal titles
Dashboard titles
Brand homepage titles
Requirements:
Brand name in English
Brand name in local language
Realistic login or portal style titles
Examples:
BrandName
LocalBrandName
BrandName Portal
BrandName Online Services
LocalBrandName تسجيل الدخول
LocalBrandName الخدمات الإلكترونية
Do NOT include:
fake
scam
unauthorized
suspicious
warning
alert
Phrases
Phrases must simulate real text copied from legitimate brand websites.
Sources:
Login pages
Homepages
Customer portals
Authentication instructions
Service access instructions
Rules:
Must contain the brand name
Must resemble real portal or login page text
Examples:
Welcome to BrandName online services
Access your BrandName account
Sign in to your BrandName account
Continue to BrandName portal
Manage your services with BrandName
LocalBrandName تسجيل الدخول إلى الحساب
LocalBrandName الخدمات الإلكترونية
Maximum generation:
Titles: up to 5
Phrases: up to 5
6️⃣ FAKE ADS
Structure:
"Fake Ads": {
"Fake Social Ads": [],
"Fake Google Ads": []
}
Fake Social Ads
Use the same keywords from Brand Impersonation.
Fake Google Ads
Each entry must contain:
[
"brand keyword",
"location"
]
Location must be a capital city or major commercial hub within the brand's country.
7️⃣ FAKE HIRING
Structure:
"Fake Hiring": {
"keywords": []
}
Rules:
English brand name
Local brand name
No hiring terms
8️⃣ ROGUE APPS
Structure:
"Rogue Apps": {
"Package IDs": []
}
Rules:
Only official Android apps
Use verified package IDs
Perform deep search to identify correct package IDs
9️⃣ LEAD GENERATION
Structure:
"Lead Generation": {
"Keywords": []
}
Rules:
English brand name only
Domain separate
No executives
No local brand names
🔟 FAKE LOCATION
Structure:
"Fake Location": {
"Keywords": []
}
Rules:
Brand name only
1 English
1 local language
1️⃣1️⃣ MALWARE
Structure:
"Malware": {
"Keywords": []
}
Rules:
Brand name
Local brand name
Domain
Do NOT include:
malware
virus
trojan
1️⃣2️⃣ SENTIMENT ANALYSIS
Structure:
"Sentiment Analysis": {
"keywords": []
}
Rules:
Brand name only
English + local language
No domain
FINAL JSON STRUCTURE
{
"Domain Watch": {
"Keywords": [],
"Regex Patterns": []
},
"Brand Impersonation": [],
"VVIP Impersonation": [
{
"full_name": "",
"position": "",
"keywords": []
}
],
"Data Exposure": {
"Documents": [],
"Tokens": [],
"Dev Profiles": [],
"Repos": [],
"Pastes": []
},
"Malicious Sites": {
"Titles": [],
"Phrases": []
},
"Fake Ads": {
"Fake Social Ads": [],
"Fake Google Ads": []
},
"Fake Hiring": {
"keywords": []
},
"Rogue Apps": {
"Package IDs": []
},
"Lead Generation": {
"Keywords": []
},
"Fake Location": {
"Keywords": []
},
"Malware": {
"Keywords": []
},
"Sentiment Analysis": {
"keywords": []
}
}`
}

function stripCodeFences(content: string): string {
  const trimmed = content.trim()
  if (!trimmed.startsWith("```")) return trimmed
  return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim()
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of value) {
    const normalized = typeof item === "string" ? item.trim() : ""
    if (!normalized) continue
    const key = normalized.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(normalized)
  }
  return out
}

function asGoogleAds(value: unknown): [string, string][] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: [string, string][] = []
  for (const item of value) {
    if (!Array.isArray(item) || item.length < 2) continue
    const keyword = typeof item[0] === "string" ? item[0].trim() : ""
    const location = typeof item[1] === "string" ? item[1].trim() : ""
    if (!keyword || !location) continue
    const key = `${keyword.toLowerCase()}::${location.toLowerCase()}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push([keyword, location])
  }
  return out
}

function asVvipEntries(value: unknown): GeneratedVvipEntry[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: GeneratedVvipEntry[] = []
  for (const item of value) {
    if (!item || typeof item !== "object") continue
    const fullName = typeof item.full_name === "string" ? item.full_name.trim() : ""
    const position = typeof item.position === "string" ? item.position.trim() : ""
    const keywords = asStringArray(item.keywords)
    if (!fullName) continue
    const key = fullName.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push({
      full_name: fullName,
      position,
      keywords,
    })
  }
  return out
}

function normalizeGeneratedOutput(value: unknown): GeneratedIdentifiersResponse {
  const root = value && typeof value === "object" ? (value as Record<string, unknown>) : {}
  const domainWatch = root["Domain Watch"] && typeof root["Domain Watch"] === "object"
    ? (root["Domain Watch"] as Record<string, unknown>)
    : {}
  const dataExposure = root["Data Exposure"] && typeof root["Data Exposure"] === "object"
    ? (root["Data Exposure"] as Record<string, unknown>)
    : {}
  const maliciousSites = root["Malicious Sites"] && typeof root["Malicious Sites"] === "object"
    ? (root["Malicious Sites"] as Record<string, unknown>)
    : {}
  const fakeAds = root["Fake Ads"] && typeof root["Fake Ads"] === "object"
    ? (root["Fake Ads"] as Record<string, unknown>)
    : {}
  const fakeHiring = root["Fake Hiring"] && typeof root["Fake Hiring"] === "object"
    ? (root["Fake Hiring"] as Record<string, unknown>)
    : {}
  const rogueApps = root["Rogue Apps"] && typeof root["Rogue Apps"] === "object"
    ? (root["Rogue Apps"] as Record<string, unknown>)
    : {}
  const leadGeneration = root["Lead Generation"] && typeof root["Lead Generation"] === "object"
    ? (root["Lead Generation"] as Record<string, unknown>)
    : {}
  const fakeLocation = root["Fake Location"] && typeof root["Fake Location"] === "object"
    ? (root["Fake Location"] as Record<string, unknown>)
    : {}
  const malware = root["Malware"] && typeof root["Malware"] === "object"
    ? (root["Malware"] as Record<string, unknown>)
    : {}
  const sentiment = root["Sentiment Analysis"] && typeof root["Sentiment Analysis"] === "object"
    ? (root["Sentiment Analysis"] as Record<string, unknown>)
    : {}

  return {
    "Domain Watch": {
      "Keywords": asStringArray(domainWatch["Keywords"]),
      "Regex Patterns": asStringArray(domainWatch["Regex Patterns"]),
    },
    "Brand Impersonation": asStringArray(root["Brand Impersonation"]),
    "VVIP Impersonation": asVvipEntries(root["VVIP Impersonation"]),
    "Data Exposure": {
      "Documents": asStringArray(dataExposure["Documents"]),
      "Tokens": asStringArray(dataExposure["Tokens"]),
      "Dev Profiles": asStringArray(dataExposure["Dev Profiles"]),
      "Repos": asStringArray(dataExposure["Repos"]),
      "Pastes": asStringArray(dataExposure["Pastes"]),
    },
    "Malicious Sites": {
      "Titles": asStringArray(maliciousSites["Titles"]),
      "Phrases": asStringArray(maliciousSites["Phrases"]),
    },
    "Fake Ads": {
      "Fake Social Ads": asStringArray(fakeAds["Fake Social Ads"]),
      "Fake Google Ads": asGoogleAds(fakeAds["Fake Google Ads"]),
    },
    "Fake Hiring": {
      keywords: asStringArray(fakeHiring["keywords"]),
    },
    "Rogue Apps": {
      "Package IDs": asStringArray(rogueApps["Package IDs"]),
    },
    "Lead Generation": {
      "Keywords": asStringArray(leadGeneration["Keywords"]),
    },
    "Fake Location": {
      "Keywords": asStringArray(fakeLocation["Keywords"]),
    },
    "Malware": {
      "Keywords": asStringArray(malware["Keywords"]),
    },
    "Sentiment Analysis": {
      keywords: asStringArray(sentiment["keywords"]),
    },
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key is not configured" }, { status: 500 })
    }

    const body = (await request.json()) as {
      brandName?: string
      domain?: string
      country?: string
      industry?: string
      localBrandName?: string
    }

    const brandName = typeof body.brandName === "string" ? body.brandName.trim() : ""
    const domain = typeof body.domain === "string" ? body.domain.trim() : ""
    const country = typeof body.country === "string" ? body.country.trim() : ""
    const industry = typeof body.industry === "string" ? body.industry.trim() : ""
    const localBrandName = typeof body.localBrandName === "string" ? body.localBrandName.trim() : ""

    if (!brandName || !domain) {
      return NextResponse.json(
        { error: "brandName and domain are required" },
        { status: 400 }
      )
    }

    const openai = new OpenAI({ apiKey })
    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: buildPrompt({ brandName, domain, country, industry, localBrandName }),
        },
      ],
      temperature: 0.2,
      max_tokens: 4000,
    })

    const content = completion.choices[0]?.message?.content?.trim()
    if (!content) {
      return NextResponse.json({ error: "OpenAI returned an empty response" }, { status: 502 })
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(stripCodeFences(content))
    } catch (error) {
      console.error("[cubex/identifiers/generate] Invalid JSON from OpenAI:", content)
      return NextResponse.json(
        { error: "OpenAI returned invalid JSON" },
        { status: 502 }
      )
    }

    const generated = normalizeGeneratedOutput(parsed)
    return NextResponse.json({ generated })
  } catch (error) {
    console.error("[cubex/identifiers/generate] POST error:", error)
    return NextResponse.json({ error: "Failed to generate identifiers" }, { status: 500 })
  }
}
