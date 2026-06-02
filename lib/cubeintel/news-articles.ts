import crypto from "crypto"
import pool from "@/lib/db/connection"
import type { NewsFeedBody, NewsFeedItem } from "@/lib/news-feed-cache"

export type NewsTaggingStatus =
  | "pending_tagging"
  | "tagged"
  | "tagging_failed"
  | "retag_required"

export type NewsArticleTags = {
  categories?: string[]
  countries?: string[]
  sectors?: string[]
  threat_actors?: string[]
  ttps?: Array<{
    tactic?: string
    technique_id?: string
    technique_name?: string
  }>
  technologies?: Array<{
    vendor?: string
    product?: string
  }>
  malware?: string[]
  tools?: string[]
  cves?: string[]
  organizations?: string[]
}

type NewsArticleRow = {
  id: string
  feed_guid: string | null
  feed_item_id: string | null
  source_name: string
  article_url: string
  title: string
  description: string | null
  content: string | null
  image_url: string | null
  published_at: Date | string | null
  ai_tagging_status: NewsTaggingStatus
  ai_tags_json: NewsArticleTags | null
  ai_model: string | null
  ai_tagged_at: Date | string | null
}

export type NewsArticleForTagging = {
  id: string
  title: string
  description: string | null
  content: string | null
  sourceName: string
  articleUrl: string
  publishedAt: string | null
}

export type UpsertNewsArticlesResult = {
  attempted: number
  inserted: number
  updated: number
  upserted: number
  skipped: number
  insertedArticleIds: string[]
}

const TRACKING_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id",
  "fbclid",
  "gclid",
  "mc_cid",
  "mc_eid",
]

export function normalizeArticleUrl(link: string): string {
  if (!link) return ""

  try {
    const url = new URL(link)
    url.hash = ""

    for (const key of TRACKING_PARAMS) {
      url.searchParams.delete(key)
    }

    const sortedParams = new URLSearchParams(
      Array.from(url.searchParams.entries()).sort(([a], [b]) => a.localeCompare(b)),
    )
    const pathname = url.pathname.replace(/\/+$/, "") || "/"
    const search = sortedParams.toString()

    return `${url.origin.toLowerCase()}${pathname}${search ? `?${search}` : ""}`
  } catch {
    return link.trim().replace(/\/+$/, "")
  }
}

function hashArticleContent(item: NewsFeedItem): string {
  return crypto
    .createHash("sha256")
    .update([item.title, item.contentSnippet, item.content].join("\n\n"))
    .digest("hex")
}

function toIsoString(value: Date | string | null): string {
  if (!value) return new Date().toISOString()
  if (value instanceof Date) return value.toISOString()
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString()
}

function rowToNewsFeedItem(row: NewsArticleRow): NewsFeedItem {
  return {
    id: row.feed_item_id || row.id,
    title: row.title,
    link: row.article_url,
    pubDate: toIsoString(row.published_at),
    content: row.content || "",
    contentSnippet: row.description || "",
    ...(row.image_url ? { image: row.image_url } : {}),
    source: row.source_name,
    ...(row.feed_guid ? { guid: row.feed_guid } : {}),
    aiTags: row.ai_tags_json || {},
    aiTaggingStatus: row.ai_tagging_status,
    ...(row.ai_model ? { aiModel: row.ai_model } : {}),
    ...(row.ai_tagged_at ? { aiTaggedAt: toIsoString(row.ai_tagged_at) } : {}),
  }
}

export async function upsertNewsArticlesFromFeed(
  items: NewsFeedItem[],
): Promise<UpsertNewsArticlesResult> {
  const rows = []

  for (const item of items) {
    const articleUrl = item.link?.trim()
    const normalizedArticleUrl = normalizeArticleUrl(articleUrl)

    if (!articleUrl || !normalizedArticleUrl) {
      continue
    }

    const publishedAt = new Date(item.pubDate)
    const safePublishedAt = Number.isNaN(publishedAt.getTime()) ? null : publishedAt.toISOString()

    rows.push({
      feed_guid: item.guid || null,
      feed_item_id: item.id || null,
      source_name: item.source || "Unknown",
      article_url: articleUrl,
      normalized_article_url: normalizedArticleUrl,
      title: item.title || "Untitled",
      description: item.contentSnippet || null,
      content: item.content || null,
      content_hash: hashArticleContent(item),
      image_url: item.image || null,
      published_at: safePublishedAt,
    })
  }

  if (rows.length === 0) {
    return {
      attempted: items.length,
      inserted: 0,
      updated: 0,
      upserted: 0,
      skipped: items.length,
      insertedArticleIds: [],
    }
  }

  const result = await pool.query(
    `
      WITH input AS (
        SELECT *
        FROM (
          SELECT
            *,
            ROW_NUMBER() OVER (
              PARTITION BY normalized_article_url
              ORDER BY published_at DESC NULLS LAST
            ) AS normalized_url_rank,
            ROW_NUMBER() OVER (
              PARTITION BY feed_item_id
              ORDER BY published_at DESC NULLS LAST
            ) AS feed_item_rank
          FROM jsonb_to_recordset($1::jsonb) AS x(
            feed_guid text,
            feed_item_id text,
            source_name text,
            article_url text,
            normalized_article_url text,
            title text,
            description text,
            content text,
            content_hash text,
            image_url text,
            published_at timestamptz
          )
        ) ranked_input
        WHERE normalized_url_rank = 1
          AND (feed_item_id IS NULL OR feed_item_rank = 1)
      ),
      matched_input AS (
        SELECT DISTINCT ON (input.normalized_article_url, COALESCE(input.feed_item_id, ''))
          existing.id,
          input.*
        FROM input
        JOIN tip_cubeintel_news_articles existing
          ON existing.normalized_article_url = input.normalized_article_url
          OR (
            input.feed_item_id IS NOT NULL
            AND existing.feed_item_id = input.feed_item_id
          )
        ORDER BY
          input.normalized_article_url,
          COALESCE(input.feed_item_id, ''),
          (existing.normalized_article_url = input.normalized_article_url) DESC,
          existing.updated_at DESC
      ),
      updated AS (
        UPDATE tip_cubeintel_news_articles
        SET
          feed_guid = COALESCE(matched_input.feed_guid, tip_cubeintel_news_articles.feed_guid),
          feed_item_id = CASE
            WHEN tip_cubeintel_news_articles.feed_item_id IS NOT NULL THEN tip_cubeintel_news_articles.feed_item_id
            WHEN matched_input.feed_item_id IS NULL THEN tip_cubeintel_news_articles.feed_item_id
            WHEN NOT EXISTS (
              SELECT 1
              FROM tip_cubeintel_news_articles existing_feed_item
              WHERE existing_feed_item.feed_item_id = matched_input.feed_item_id
                AND existing_feed_item.id <> tip_cubeintel_news_articles.id
            )
            THEN matched_input.feed_item_id
            ELSE tip_cubeintel_news_articles.feed_item_id
          END,
          source_name = matched_input.source_name,
          article_url = matched_input.article_url,
          normalized_article_url = matched_input.normalized_article_url,
          title = matched_input.title,
          description = matched_input.description,
          content = matched_input.content,
          image_url = COALESCE(matched_input.image_url, tip_cubeintel_news_articles.image_url),
          published_at = COALESCE(matched_input.published_at, tip_cubeintel_news_articles.published_at),
          ai_tagging_status = CASE
            WHEN tip_cubeintel_news_articles.content_hash IS DISTINCT FROM matched_input.content_hash
              AND tip_cubeintel_news_articles.ai_tagging_status = 'tagged'
            THEN 'retag_required'::tip_cubeintel_news_tagging_status
            ELSE tip_cubeintel_news_articles.ai_tagging_status
          END,
          content_hash = matched_input.content_hash,
          updated_at = NOW()
        FROM matched_input
        WHERE tip_cubeintel_news_articles.id = matched_input.id
        RETURNING tip_cubeintel_news_articles.id
      ),
      inserted AS (
        INSERT INTO tip_cubeintel_news_articles (
          feed_guid,
          feed_item_id,
          source_name,
          source_url,
          article_url,
          normalized_article_url,
          title,
          description,
          content,
          content_hash,
          image_url,
          published_at,
          updated_at
        )
        SELECT
          input.feed_guid,
          input.feed_item_id,
          input.source_name,
          NULL,
          input.article_url,
          input.normalized_article_url,
          input.title,
          input.description,
          input.content,
          input.content_hash,
          input.image_url,
          input.published_at,
          NOW()
        FROM input
        WHERE NOT EXISTS (
          SELECT 1
          FROM tip_cubeintel_news_articles existing
          WHERE existing.normalized_article_url = input.normalized_article_url
            OR (
              input.feed_item_id IS NOT NULL
              AND existing.feed_item_id = input.feed_item_id
            )
        )
        ON CONFLICT DO NOTHING
        RETURNING id
      )
      SELECT
        (SELECT COUNT(*) FROM inserted) AS inserted,
        (SELECT COUNT(*) FROM updated) AS updated,
        (SELECT COUNT(*) FROM updated) + (SELECT COUNT(*) FROM inserted) AS upserted,
        COALESCE((SELECT jsonb_agg(id::text) FROM inserted), '[]'::jsonb) AS inserted_article_ids
    `,
    [JSON.stringify(rows)],
  )

  return {
    attempted: items.length,
    inserted: Number(result.rows[0]?.inserted ?? 0),
    updated: Number(result.rows[0]?.updated ?? 0),
    upserted: Number(result.rows[0]?.upserted ?? 0),
    skipped: items.length - rows.length,
    insertedArticleIds: Array.isArray(result.rows[0]?.inserted_article_ids)
      ? result.rows[0].inserted_article_ids
      : [],
  }
}

export async function listNewsArticles(params: {
  limit?: number
  taggedOnly?: boolean
} = {}): Promise<NewsFeedItem[]> {
  const safeLimit = Math.max(1, Math.min(Math.trunc(params.limit ?? 300), 1000))
  const result = await pool.query<NewsArticleRow>(
    `
      SELECT
        id,
        feed_guid,
        feed_item_id,
        source_name,
        article_url,
        title,
        description,
        content,
        image_url,
        published_at,
        ai_tagging_status,
        ai_tags_json,
        ai_model,
        ai_tagged_at
      FROM tip_cubeintel_news_articles
      WHERE (
        $2::boolean = FALSE
        OR (
          ai_tagging_status = 'tagged'
          AND (
            jsonb_array_length(COALESCE(ai_tags_json->'categories', '[]'::jsonb)) > 0
            OR jsonb_array_length(COALESCE(ai_tags_json->'countries', '[]'::jsonb)) > 0
            OR jsonb_array_length(COALESCE(ai_tags_json->'sectors', '[]'::jsonb)) > 0
            OR jsonb_array_length(COALESCE(ai_tags_json->'threat_actors', '[]'::jsonb)) > 0
            OR jsonb_array_length(COALESCE(ai_tags_json->'ttps', '[]'::jsonb)) > 0
            OR jsonb_array_length(COALESCE(ai_tags_json->'technologies', '[]'::jsonb)) > 0
            OR jsonb_array_length(COALESCE(ai_tags_json->'malware', '[]'::jsonb)) > 0
            OR jsonb_array_length(COALESCE(ai_tags_json->'tools', '[]'::jsonb)) > 0
            OR jsonb_array_length(COALESCE(ai_tags_json->'cves', '[]'::jsonb)) > 0
            OR jsonb_array_length(COALESCE(ai_tags_json->'organizations', '[]'::jsonb)) > 0
          )
        )
      )
      ORDER BY published_at DESC NULLS LAST, ingested_at DESC
      LIMIT $1
    `,
    [safeLimit, params.taggedOnly === true],
  )

  return result.rows.map(rowToNewsFeedItem)
}

export async function getNewsArticleById(id: string): Promise<NewsFeedItem | null> {
  const result = await pool.query<NewsArticleRow>(
    `
      SELECT
        id,
        feed_guid,
        feed_item_id,
        source_name,
        article_url,
        title,
        description,
        content,
        image_url,
        published_at,
        ai_tagging_status,
        ai_tags_json,
        ai_model,
        ai_tagged_at
      FROM tip_cubeintel_news_articles
      WHERE id::text = $1
        OR feed_item_id = $1
        OR feed_guid = $1
      LIMIT 1
    `,
    [id],
  )

  const row = result.rows[0]
  return row ? rowToNewsFeedItem(row) : null
}

export async function getPendingNewsArticlesForTagging(params: {
  limit?: number
  includeFailed?: boolean
  maxAgeDays?: number
} = {}): Promise<NewsArticleForTagging[]> {
  const safeLimit = Math.max(1, Math.min(Math.trunc(params.limit ?? 5), 25))
  const maxAgeDays =
    typeof params.maxAgeDays === "number" && Number.isFinite(params.maxAgeDays)
      ? Math.max(1, Math.trunc(params.maxAgeDays))
      : null
  const statuses = params.includeFailed
    ? ["pending_tagging", "retag_required", "tagging_failed"]
    : ["pending_tagging", "retag_required"]

  const result = await pool.query<{
    id: string
    title: string
    description: string | null
    content: string | null
    source_name: string
    article_url: string
    published_at: Date | string | null
  }>(
    `
      SELECT
        id,
        title,
        description,
        content,
        source_name,
        article_url,
        published_at
      FROM tip_cubeintel_news_articles
      WHERE ai_tagging_status::text = ANY($1::text[])
        AND ($3::int IS NULL OR published_at >= NOW() - ($3::int * INTERVAL '1 day'))
      ORDER BY published_at DESC NULLS LAST, ingested_at DESC
      LIMIT $2
    `,
    [statuses, safeLimit, maxAgeDays],
  )

  return result.rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    content: row.content,
    sourceName: row.source_name,
    articleUrl: row.article_url,
    publishedAt: row.published_at ? toIsoString(row.published_at) : null,
  }))
}

export async function getNewsArticlesForTaggingByIds(params: {
  ids: string[]
  limit?: number
}): Promise<NewsArticleForTagging[]> {
  const uniqueIds = Array.from(new Set(params.ids.map((id) => id.trim()).filter(Boolean)))
  if (uniqueIds.length === 0) return []

  const safeLimit = Math.max(1, Math.min(Math.trunc(params.limit ?? uniqueIds.length), 25))
  const result = await pool.query<{
    id: string
    title: string
    description: string | null
    content: string | null
    source_name: string
    article_url: string
    published_at: Date | string | null
  }>(
    `
      WITH requested_ids AS (
        SELECT id, ord
        FROM unnest($1::text[]) WITH ORDINALITY AS requested(id, ord)
      )
      SELECT
        articles.id,
        articles.title,
        articles.description,
        articles.content,
        articles.source_name,
        articles.article_url,
        articles.published_at
      FROM requested_ids
      JOIN tip_cubeintel_news_articles articles
        ON articles.id::text = requested_ids.id
      WHERE articles.ai_tagging_status::text = ANY($3::text[])
      ORDER BY requested_ids.ord
      LIMIT $2
    `,
    [uniqueIds, safeLimit, ["pending_tagging", "retag_required"]],
  )

  return result.rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    content: row.content,
    sourceName: row.source_name,
    articleUrl: row.article_url,
    publishedAt: row.published_at ? toIsoString(row.published_at) : null,
  }))
}

export async function saveNewsArticleAiTags(params: {
  id: string
  tags: NewsArticleTags
  rawResponse: string
  promptVersion: string
  model: string
}): Promise<void> {
  await pool.query(
    `
      UPDATE tip_cubeintel_news_articles
      SET ai_tagging_status = 'tagged',
          ai_tags_json = $2::jsonb,
          ai_raw_response = $3,
          ai_prompt_version = $4,
          ai_model = $5,
          ai_tagged_at = NOW(),
          tagging_error = NULL,
          updated_at = NOW()
      WHERE id = $1
    `,
    [
      params.id,
      JSON.stringify(params.tags),
      params.rawResponse,
      params.promptVersion,
      params.model,
    ],
  )
}

export async function markNewsArticleTaggingFailed(params: {
  id: string
  error: string
  rawResponse?: string
  promptVersion?: string
  model?: string
}): Promise<void> {
  await pool.query(
    `
      UPDATE tip_cubeintel_news_articles
      SET ai_tagging_status = 'tagging_failed',
          tagging_error = $2,
          ai_raw_response = COALESCE($3, ai_raw_response),
          ai_prompt_version = COALESCE($4, ai_prompt_version),
          ai_model = COALESCE($5, ai_model),
          updated_at = NOW()
      WHERE id = $1
    `,
    [
      params.id,
      params.error.slice(0, 4000),
      params.rawResponse ?? null,
      params.promptVersion ?? null,
      params.model ?? null,
    ],
  )
}

export async function buildPersistedNewsFeed(
  rssFeed: NewsFeedBody,
): Promise<NewsFeedBody> {
  await upsertNewsArticlesFromFeed(rssFeed.news)
  const news = await listNewsArticles({ taggedOnly: true })

  return {
    news,
    errors: rssFeed.errors,
    stats: {
      total: news.length,
      sources: rssFeed.stats.sources,
      failed: rssFeed.stats.failed,
    },
  }
}
