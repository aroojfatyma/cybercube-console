export const runtime = "nodejs"
export const maxDuration = 120

import { NextRequest, NextResponse } from "next/server"
import { requireInternalPermission } from "@/lib/server/internal-rbac-check"
import { ingestCubeIntelNews } from "@/lib/cubeintel/news-ingestion-service"

type IngestNewsRequestBody = {
  dryRun?: boolean
  tagAfterIngest?: boolean
  tagLimit?: number
  tagAllPending?: boolean
  tagInsertedOnly?: boolean
  maxTagBatches?: number
  maxAgeDays?: number
  includeFailedTagging?: boolean
}

async function isAuthorized(request: NextRequest): Promise<NextResponse | null> {
  const secret = process.env.CUBEINTEL_INTERNAL_NOTIFICATION_SECRET
  const providedSecret = request.headers.get("x-cubeintel-internal-secret")

  if (secret && providedSecret === secret) {
    return null
  }

  return requireInternalPermission(request, ["create_edit_incidents"])
}

function normalizeTagLimit(value: unknown): number {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) return 3
  return Math.max(1, Math.min(parsed, 10))
}

function normalizeMaxTagBatches(value: unknown): number {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) return 1
  return Math.max(1, Math.min(parsed, 2))
}

function normalizeMaxAgeDays(value: unknown): number | undefined {
  if (value == null || value === "") return undefined
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) return undefined
  return Math.max(1, Math.min(parsed, 365))
}

async function parseBody(request: NextRequest): Promise<IngestNewsRequestBody> {
  try {
    const text = await request.text()
    return text.trim() ? (JSON.parse(text) as IngestNewsRequestBody) : {}
  } catch {
    throw new Error("Invalid JSON")
  }
}

export async function POST(request: NextRequest) {
  const authResponse = await isAuthorized(request)
  if (authResponse) {
    return authResponse
  }

  let body: IngestNewsRequestBody = {}
  try {
    body = await parseBody(request)
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  try {
    const result = await ingestCubeIntelNews({
      dryRun: body.dryRun === true,
      tagAfterIngest: body.tagAfterIngest !== false,
      tagLimit: normalizeTagLimit(body.tagLimit),
      tagAllPending: body.tagAllPending === true,
      tagInsertedOnly: body.tagInsertedOnly === true,
      maxTagBatches: normalizeMaxTagBatches(body.maxTagBatches),
      maxAgeDays: normalizeMaxAgeDays(body.maxAgeDays),
      includeFailedTagging: body.includeFailedTagging === true,
    })

    return NextResponse.json({
      ok: true,
      ...result,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error("[cubeintel-news-ingest]", message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  const authResponse = await isAuthorized(request)
  if (authResponse) {
    return authResponse
  }

  const { searchParams } = new URL(request.url)

  try {
    const result = await ingestCubeIntelNews({
      dryRun: searchParams.get("dryRun") === "true",
      tagAfterIngest: searchParams.get("tagAfterIngest") !== "false",
      tagLimit: normalizeTagLimit(searchParams.get("tagLimit")),
      tagAllPending: searchParams.get("tagAllPending") === "true",
      tagInsertedOnly: searchParams.get("tagInsertedOnly") === "true",
      maxTagBatches: normalizeMaxTagBatches(searchParams.get("maxTagBatches")),
      maxAgeDays: normalizeMaxAgeDays(searchParams.get("maxAgeDays")),
      includeFailedTagging: searchParams.get("includeFailedTagging") === "true",
    })

    return NextResponse.json({
      ok: true,
      ...result,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error("[cubeintel-news-ingest]", message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
