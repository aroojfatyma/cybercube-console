export const runtime = "nodejs"
export const maxDuration = 60

import { NextRequest, NextResponse } from "next/server"
import { requireInternalPermission } from "@/lib/server/internal-rbac-check"
import {
  processNewsTaggingBatchByIds,
  processPendingNewsTaggingBatch,
} from "@/lib/cubeintel/news-ai-tagging-service"

type TagPendingRequestBody = {
  ids?: string[]
  limit?: number
  includeFailed?: boolean
  dryRun?: boolean
  maxAgeDays?: number
}

async function isAuthorized(request: NextRequest): Promise<NextResponse | null> {
  const secret = process.env.CUBEINTEL_INTERNAL_NOTIFICATION_SECRET
  const providedSecret = request.headers.get("x-cubeintel-internal-secret")

  if (secret && providedSecret === secret) {
    return null
  }

  return requireInternalPermission(request, ["create_edit_incidents"])
}

export async function POST(request: NextRequest) {
  const authResponse = await isAuthorized(request)
  if (authResponse) {
    return authResponse
  }

  let body: TagPendingRequestBody = {}
  try {
    const text = await request.text()
    body = text.trim() ? (JSON.parse(text) as TagPendingRequestBody) : {}
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  const ids = Array.isArray(body.ids)
    ? Array.from(
        new Set(
          body.ids
            .filter((id): id is string => typeof id === "string")
            .map((id) => id.trim())
            .filter(Boolean),
        ),
      ).slice(0, 50)
    : []
  const maxLimit = ids.length > 0 ? 25 : 5
  const limit =
    typeof body.limit === "number" && Number.isFinite(body.limit)
      ? Math.max(1, Math.min(Math.trunc(body.limit), maxLimit))
      : Math.min(ids.length || 3, maxLimit)
  const maxAgeDays =
    typeof body.maxAgeDays === "number" && Number.isFinite(body.maxAgeDays)
      ? Math.max(1, Math.min(Math.trunc(body.maxAgeDays), 365))
      : undefined

  try {
    const result =
      ids.length > 0
        ? await processNewsTaggingBatchByIds({
            ids,
            limit,
            dryRun: body.dryRun === true,
          })
        : await processPendingNewsTaggingBatch({
            limit,
            includeFailed: body.includeFailed === true,
            maxAgeDays,
            dryRun: body.dryRun === true,
          })

    return NextResponse.json({
      ok: true,
      ...result,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error("[cubeintel-news-tag-pending]", message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
