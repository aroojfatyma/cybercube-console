import fs from "fs"
import path from "path"

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return

  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#")) continue

    const equalsIndex = trimmed.indexOf("=")
    if (equalsIndex === -1) continue

    const key = trimmed.slice(0, equalsIndex).trim()
    let value = trimmed.slice(equalsIndex + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }

    if (!process.env[key]) {
      process.env[key] = value
    }
  }
}

function getArgValue(name, fallback) {
  const prefix = `--${name}=`
  const arg = process.argv.find((item) => item.startsWith(prefix))
  return arg ? arg.slice(prefix.length) : fallback
}

function getBooleanArg(name, fallback = false) {
  const value = getArgValue(name, undefined)
  if (value === undefined) return fallback
  return value === "true" || value === "1" || value === "yes"
}

async function main() {
  loadEnvFile(path.resolve(process.cwd(), ".env.local"))

  const secret = process.env.CUBEINTEL_INTERNAL_NOTIFICATION_SECRET
  if (!secret) {
    throw new Error("CUBEINTEL_INTERNAL_NOTIFICATION_SECRET is not configured")
  }

  const baseUrl = getArgValue(
    "base-url",
    process.env.CUBEINTEL_NEWS_CRON_BASE_URL || "http://localhost:3000",
  ).replace(/\/+$/, "")

  const params = new URLSearchParams({
    tagAfterIngest: String(getBooleanArg("tag-after-ingest", true)),
    tagAllPending: String(getBooleanArg("tag-all-pending", true)),
    tagInsertedOnly: String(getBooleanArg("tag-inserted-only", false)),
    tagLimit: getArgValue("tag-limit", process.env.CUBEINTEL_NEWS_CRON_TAG_LIMIT || "3"),
    maxTagBatches: getArgValue(
      "max-tag-batches",
      process.env.CUBEINTEL_NEWS_CRON_MAX_TAG_BATCHES || "1",
    ),
    maxAgeDays: getArgValue("max-age-days", process.env.CUBEINTEL_NEWS_CRON_MAX_AGE_DAYS || "7"),
  })

  if (getBooleanArg("dry-run", false)) {
    params.set("dryRun", "true")
  }

  if (getBooleanArg("include-failed", false)) {
    params.set("includeFailedTagging", "true")
  }

  const url = `${baseUrl}/api/internal/cubeintel/news/ingest/?${params.toString()}`
  console.log(`[cubeintel-news-cron] Calling ${url}`)

  const startedAt = Date.now()
  const response = await fetch(url, {
    method: "GET",
    headers: {
      "x-cubeintel-internal-secret": secret,
      Accept: "application/json",
    },
  })

  const responseText = await response.text()
  let body
  try {
    body = responseText ? JSON.parse(responseText) : null
  } catch {
    body = responseText
  }

  if (!response.ok) {
    console.error("[cubeintel-news-cron] Failed:", response.status, response.statusText)
    console.error(body)
    process.exit(1)
  }

  const durationSeconds = ((Date.now() - startedAt) / 1000).toFixed(2)
  console.log(`[cubeintel-news-cron] Completed in ${durationSeconds}s`)
  console.log(
    JSON.stringify(
      {
        rss: body?.rss,
        persistence: body?.persistence,
        tagging: body?.tagging
          ? {
              requested: body.tagging.requested,
              processed: body.tagging.processed,
              tagged: body.tagging.tagged,
              failed: body.tagging.failed,
              dryRun: body.tagging.dryRun,
            }
          : null,
        returnedArticles: body?.returnedArticles,
      },
      null,
      2,
    ),
  )
}

main().catch((error) => {
  console.error("[cubeintel-news-cron] Fatal:", error.message)
  process.exit(1)
})
