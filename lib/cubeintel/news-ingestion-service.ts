import { buildFeed } from "@/lib/news-feed-build"
import { setFeedCache, type NewsFeedBody } from "@/lib/news-feed-cache"
import { buildNewsNotificationEmit } from "@/lib/cubeintel-notification-build"
import { emitDrpNotificationEvent } from "@/lib/drp-notification-emit"
import { trackAndEmitNewNewsItems } from "@/lib/news-notification-tracker"
import {
  listNewsArticles,
  upsertNewsArticlesFromFeed,
  type UpsertNewsArticlesResult,
} from "@/lib/cubeintel/news-articles"
import {
  processPendingNewsTaggingBatch,
  processNewsTaggingBatchByIds,
  type NewsTaggingBatchResult,
} from "@/lib/cubeintel/news-ai-tagging-service"

export type NewsIngestionResult = {
  dryRun: boolean
  rss: {
    total: number
    sources: number
    failed: number
    errors?: NewsFeedBody["errors"]
  }
  persistence: UpsertNewsArticlesResult | null
  tagging: NewsTaggingBatchResult | null
  returnedArticles: number
}

function emptyTaggingResult(params: {
  tagLimit: number
  dryRun: boolean
}): NewsTaggingBatchResult {
  return {
    model: "gpt-5",
    promptVersion: "cubeintel-news-tagging-v1",
    requested: params.tagLimit,
    processed: 0,
    tagged: 0,
    failed: 0,
    dryRun: params.dryRun,
    articles: [],
  }
}

async function processTaggingBatches(params: {
  tagBatchSize: number
  maxTagBatches: number
  includeFailed: boolean
  maxAgeDays?: number
}): Promise<NewsTaggingBatchResult> {
  const combined = emptyTaggingResult({
    tagLimit: params.tagBatchSize,
    dryRun: false,
  })

  for (let batch = 0; batch < params.maxTagBatches; batch++) {
    const result = await processPendingNewsTaggingBatch({
      limit: params.tagBatchSize,
      includeFailed: params.includeFailed,
      maxAgeDays: params.maxAgeDays,
      dryRun: false,
    })

    combined.requested += batch === 0 ? 0 : params.tagBatchSize
    combined.processed += result.processed
    combined.tagged += result.tagged
    combined.failed += result.failed
    combined.articles.push(...result.articles)

    if (result.processed < params.tagBatchSize) {
      break
    }
  }

  return combined
}

export async function ingestCubeIntelNews(params: {
  dryRun?: boolean
  tagAfterIngest?: boolean
  tagLimit?: number
  tagAllPending?: boolean
  tagInsertedOnly?: boolean
  maxTagBatches?: number
  maxAgeDays?: number
  includeFailedTagging?: boolean
} = {}): Promise<NewsIngestionResult> {
  const dryRun = params.dryRun === true
  const rssBody = await buildFeed()

  if (dryRun) {
    return {
      dryRun,
      rss: {
        total: rssBody.news.length,
        sources: rssBody.stats.sources,
        failed: rssBody.stats.failed,
        errors: rssBody.errors,
      },
      persistence: null,
      tagging: null,
      returnedArticles: 0,
    }
  }

  const persistence = await upsertNewsArticlesFromFeed(rssBody.news)

  trackAndEmitNewNewsItems(rssBody, async (item) => {
    await emitDrpNotificationEvent(buildNewsNotificationEmit(item))
  })

  const tagBatchSize = Math.max(1, Math.min(Math.trunc(params.tagLimit ?? 3), 10))
  const maxTagBatches = Math.max(1, Math.min(Math.trunc(params.maxTagBatches ?? 1), 2))
  const tagging =
    params.tagAfterIngest === false
      ? null
      : params.tagInsertedOnly === true
        ? await processNewsTaggingBatchByIds({
            ids: persistence.insertedArticleIds,
            limit: tagBatchSize,
            dryRun: false,
          })
      : params.tagAllPending === true
        ? await processTaggingBatches({
            tagBatchSize,
            maxTagBatches,
            includeFailed: params.includeFailedTagging === true,
            maxAgeDays: params.maxAgeDays,
          })
        : await processPendingNewsTaggingBatch({
            limit: tagBatchSize,
            includeFailed: params.includeFailedTagging === true,
            maxAgeDays: params.maxAgeDays,
            dryRun: false,
          })

  const news = await listNewsArticles({ taggedOnly: true })
  const body: NewsFeedBody = {
    news,
    errors: rssBody.errors,
    stats: {
      total: news.length,
      sources: rssBody.stats.sources,
      failed: rssBody.stats.failed,
    },
  }
  setFeedCache(body)

  return {
    dryRun,
    rss: {
      total: rssBody.news.length,
      sources: rssBody.stats.sources,
      failed: rssBody.stats.failed,
      errors: rssBody.errors,
    },
    persistence,
    tagging,
    returnedArticles: news.length,
  }
}
