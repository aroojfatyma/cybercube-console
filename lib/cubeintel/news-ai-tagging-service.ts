import OpenAI from "openai"
import {
  NEWS_TAGGING_PROMPT_VERSION,
  buildNewsTaggingPrompt,
} from "@/lib/cubeintel/news-tagging-prompt"
import {
  getNewsArticlesForTaggingByIds,
  getPendingNewsArticlesForTagging,
  markNewsArticleTaggingFailed,
  saveNewsArticleAiTags,
  type NewsArticleForTagging,
  type NewsArticleTags,
} from "@/lib/cubeintel/news-articles"

const NEWS_TAGGING_MODEL = "gpt-4o"

const ALLOWED_CATEGORIES = new Set([
  "Ransomware",
  "Phishing",
  "Malware",
  "Data Breach",
  "Vulnerability",
  "Exploit",
  "Patch / Security Update",
  "Threat Intelligence",
  "Fraud / Scam",
  "APT Activity",
  "Initial Access",
  "Botnet",
  "Credential Theft",
  "Infostealer",
  "DDoS",
  "Supply Chain Attack",
  "Cloud Security",
  "Identity / IAM",
  "Mobile Threat",
  "Web Application Threat",
  "Insider Threat",
  "Regulatory / Compliance",
  "Cybercrime",
  "Espionage",
  "Hacktivism",
  "Nation-State Activity",
  "Security Research",
  "Defensive Guidance",
  "Exposure / Misconfiguration",
])

const ALLOWED_SECTORS = new Set([
  "Government",
  "Finance",
  "Banking",
  "Healthcare",
  "Education",
  "Telecommunications",
  "Energy",
  "Transportation",
  "Aviation",
  "Retail",
  "Manufacturing",
  "Technology",
  "Media",
  "Legal",
  "Insurance",
  "Hospitality",
  "Logistics",
  "Defense",
  "Public Sector",
  "Critical Infrastructure",
])

export type NewsTaggingBatchResult = {
  model: string
  promptVersion: string
  requested: number
  processed: number
  tagged: number
  failed: number
  dryRun: boolean
  articles: Array<{
    id: string
    title: string
    status: "pending" | "tagged" | "failed"
    error?: string
  }>
}

async function processNewsTaggingArticles(params: {
  articles: NewsArticleForTagging[]
  requested: number
  dryRun?: boolean
}): Promise<NewsTaggingBatchResult> {
  const result: NewsTaggingBatchResult = {
    model: NEWS_TAGGING_MODEL,
    promptVersion: NEWS_TAGGING_PROMPT_VERSION,
    requested: params.requested,
    processed: 0,
    tagged: 0,
    failed: 0,
    dryRun: params.dryRun === true,
    articles: [],
  }

  if (params.dryRun) {
    result.articles = params.articles.map((article) => ({
      id: article.id,
      title: article.title,
      status: "pending",
    }))
    return result
  }

  if (params.articles.length === 0) {
    return result
  }

  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured")
  }

  const openai = new OpenAI({ apiKey })

  for (const article of params.articles) {
    result.processed++

    try {
      const tagged = await tagArticle(article, openai)
      await saveNewsArticleAiTags({
        id: article.id,
        tags: tagged.tags,
        rawResponse: tagged.rawResponse,
        promptVersion: NEWS_TAGGING_PROMPT_VERSION,
        model: NEWS_TAGGING_MODEL,
      })
      result.tagged++
      result.articles.push({
        id: article.id,
        title: article.title,
        status: "tagged",
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      await markNewsArticleTaggingFailed({
        id: article.id,
        error: message,
        promptVersion: NEWS_TAGGING_PROMPT_VERSION,
        model: NEWS_TAGGING_MODEL,
      })
      result.failed++
      result.articles.push({
        id: article.id,
        title: article.title,
        status: "failed",
        error: message,
      })
    }
  }

  return result
}

function uniqueStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return []

  const seen = new Set<string>()
  const result: string[] = []

  for (const item of value) {
    if (typeof item !== "string") continue
    const normalized = item.trim().replace(/\s+/g, " ")
    if (!normalized) continue

    const key = normalized.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(normalized)
  }

  return result
}

function uniqueTtps(value: unknown): NewsArticleTags["ttps"] {
  if (!Array.isArray(value)) return []

  const seen = new Set<string>()
  const result: NonNullable<NewsArticleTags["ttps"]> = []

  for (const item of value) {
    if (!item || typeof item !== "object") continue
    const record = item as Record<string, unknown>
    const tactic = typeof record.tactic === "string" ? record.tactic.trim() : ""
    const techniqueId =
      typeof record.technique_id === "string" ? record.technique_id.trim() : ""
    const techniqueName =
      typeof record.technique_name === "string" ? record.technique_name.trim() : ""

    if (!tactic && !techniqueId && !techniqueName) continue

    const key = `${tactic}|${techniqueId}|${techniqueName}`.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push({
      ...(tactic ? { tactic } : {}),
      ...(techniqueId ? { technique_id: techniqueId } : {}),
      ...(techniqueName ? { technique_name: techniqueName } : {}),
    })
  }

  return result
}

function uniqueTechnologies(value: unknown): NewsArticleTags["technologies"] {
  if (!Array.isArray(value)) return []

  const seen = new Set<string>()
  const result: NonNullable<NewsArticleTags["technologies"]> = []

  for (const item of value) {
    if (!item || typeof item !== "object") continue
    const record = item as Record<string, unknown>
    const vendor = typeof record.vendor === "string" ? record.vendor.trim() : ""
    const product = typeof record.product === "string" ? record.product.trim() : ""

    if (!vendor && !product) continue

    const key = `${vendor}|${product}`.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push({
      ...(vendor ? { vendor } : {}),
      ...(product ? { product } : {}),
    })
  }

  return result
}

function extractJsonObject(text: string): string {
  const trimmed = text.trim()
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) return trimmed

  const start = trimmed.indexOf("{")
  const end = trimmed.lastIndexOf("}")
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("GPT response did not contain a JSON object")
  }

  return trimmed.slice(start, end + 1)
}

export function validateNewsArticleTags(raw: unknown): NewsArticleTags {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("GPT response JSON must be an object")
  }

  const record = raw as Record<string, unknown>
  const categories = uniqueStrings(record.categories).filter((item) =>
    ALLOWED_CATEGORIES.has(item),
  )
  const sectors = uniqueStrings(record.sectors).filter((item) => ALLOWED_SECTORS.has(item))

  return {
    categories,
    countries: uniqueStrings(record.countries),
    sectors,
    threat_actors: uniqueStrings(record.threat_actors),
    ttps: uniqueTtps(record.ttps),
    technologies: uniqueTechnologies(record.technologies),
    malware: uniqueStrings(record.malware),
    tools: uniqueStrings(record.tools),
    cves: uniqueStrings(record.cves),
    organizations: uniqueStrings(record.organizations),
  }
}

function buildArticleContent(article: NewsArticleForTagging): string {
  return [
    `Title: ${article.title}`,
    article.description ? `Description: ${article.description}` : "",
    article.content ? `Content: ${article.content}` : "",
  ]
    .filter(Boolean)
    .join("\n\n")
}

async function tagArticle(article: NewsArticleForTagging, openai: OpenAI): Promise<{
  tags: NewsArticleTags
  rawResponse: string
}> {
  const prompt = buildNewsTaggingPrompt(buildArticleContent(article))
  const completion = await openai.chat.completions.create({
    model: NEWS_TAGGING_MODEL,
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
  })

  const rawResponse = completion.choices[0]?.message?.content || ""
  if (!rawResponse.trim()) {
    throw new Error("GPT returned an empty tagging response")
  }

  const parsed = JSON.parse(extractJsonObject(rawResponse))
  return {
    tags: validateNewsArticleTags(parsed),
    rawResponse,
  }
}

export async function processPendingNewsTaggingBatch(params: {
  limit?: number
  includeFailed?: boolean
  dryRun?: boolean
  maxAgeDays?: number
} = {}): Promise<NewsTaggingBatchResult> {
  const limit = Math.max(1, Math.min(Math.trunc(params.limit ?? 5), 25))
  const articles = await getPendingNewsArticlesForTagging({
    limit,
    includeFailed: params.includeFailed === true,
    maxAgeDays: params.maxAgeDays,
  })

  return processNewsTaggingArticles({
    articles,
    requested: limit,
    dryRun: params.dryRun === true,
  })
}

export async function processNewsTaggingBatchByIds(params: {
  ids: string[]
  limit?: number
  dryRun?: boolean
}): Promise<NewsTaggingBatchResult> {
  const uniqueIds = Array.from(new Set(params.ids.map((id) => id.trim()).filter(Boolean)))
  const limit = Math.max(1, Math.min(Math.trunc(params.limit ?? uniqueIds.length), 25))
  const articles = await getNewsArticlesForTaggingByIds({
    ids: uniqueIds,
    limit,
  })

  return processNewsTaggingArticles({
    articles,
    requested: Math.min(limit, uniqueIds.length),
    dryRun: params.dryRun === true,
  })
}
