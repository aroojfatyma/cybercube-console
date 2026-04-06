import type { NewsFeedItem } from "@/lib/news-feed-cache"

function normHaystackPart(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ")
}

export function joinCubeIntelHaystack(parts: (string | undefined | null)[]): string {
  return parts
    .filter((part) => part != null && String(part).trim() !== "")
    .map((part) => normHaystackPart(String(part)))
    .filter((part) => part.length > 0)
    .join(" ")
}

export function buildNewsNotificationEmit(item: NewsFeedItem): {
  platform: string
  eventKey: string
  orgId: number | null
  subject: { type: string; id: string; url?: string }
  meta: Record<string, unknown>
  occurredAt: string
} {
  const plainContent = item.content
    ? item.content.replace(/<[^>]+>/gi, " ").slice(0, 8000)
    : ""
  const haystack = joinCubeIntelHaystack([
    item.title,
    item.contentSnippet,
    plainContent,
    item.source,
    item.link,
    item.guid,
  ])
  const summary = (item.contentSnippet || "").slice(0, 400)

  return {
    platform: "CUBEINTEL",
    eventKey: "NEW_NEWS_MATCH",
    orgId: null,
    subject: {
      type: "NEWS",
      id: item.id,
      url: `/cubeintel/news/${encodeURIComponent(item.id)}`,
    },
    meta: {
      title: item.title,
      message: summary || item.title,
      news_title: item.title,
      news_summary: summary,
      news_source: item.source,
      news_link: item.link,
      cubeIntel: { haystack },
    },
    occurredAt: item.pubDate || new Date().toISOString(),
  }
}

export interface AdversaryClaimEmitFields {
  id: string
  title: string
  category?: string
  threatActor?: string
  content?: string
  victimRegion?: string
  victimIndustry?: string
  victimName?: string
  victimDomain?: string
  country?: string
  subregion?: string
  tags?: string[]
  source?: string
  claimUrl?: string
}

export function buildAdversaryClaimNotificationEmit(fields: AdversaryClaimEmitFields): {
  platform: string
  eventKey: string
  orgId: number | null
  subject: { type: string; id: string; url?: string }
  meta: Record<string, unknown>
  occurredAt: string
} {
  const tagsStr = Array.isArray(fields.tags) ? fields.tags.join(" ") : ""
  const haystack = joinCubeIntelHaystack([
    fields.title,
    fields.content,
    fields.victimName,
    fields.victimDomain,
    fields.threatActor,
    tagsStr,
    fields.source,
    fields.category,
    fields.country,
    fields.victimRegion,
    fields.subregion,
    fields.claimUrl,
  ])
  const snippet = (fields.content || "").replace(/<[^>]+>/gi, " ").slice(0, 400)
  const region = fields.victimRegion || fields.subregion || ""

  return {
    platform: "CUBEINTEL",
    eventKey: "NEW_ADVERSARY_CLAIM_MATCH",
    orgId: null,
    subject: {
      type: "ADVERSARY_CLAIM",
      id: fields.id,
      url: `/cubeintel/adversary-claims/${encodeURIComponent(fields.id)}`,
    },
    meta: {
      title: fields.title,
      message: snippet || fields.title,
      claim_title: fields.title,
      threat_actor: fields.threatActor ?? "",
      claim_content_snippet: snippet,
      region,
      country: fields.country ?? "",
      industry: fields.victimIndustry ?? "",
      victim_name: fields.victimName ?? "",
      victim_domain: fields.victimDomain ?? "",
      claim_category: fields.category ?? "",
      attack_category: fields.category ?? "",
      cubeIntel: {
        haystack,
        country: fields.country,
        industry: fields.victimIndustry,
        region: region || undefined,
      },
    },
    occurredAt: new Date().toISOString(),
  }
}
