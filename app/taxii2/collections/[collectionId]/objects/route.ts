export const runtime = "nodejs"

import { NextRequest } from "next/server"
import { getTaxiiClientFromRequest, taxiiJson } from "@/lib/cubeintel/taxii-auth"
import { getTaxiiCollectionObjects } from "@/lib/cubeintel/taxii-service"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ collectionId: string }> },
) {
  const client = await getTaxiiClientFromRequest(request)
  if (client instanceof Response) {
    return client
  }

  const { collectionId } = await params
  const searchParams = request.nextUrl.searchParams
  const limitParam = searchParams.get("limit")
  const limit = limitParam ? Number(limitParam) : undefined

  try {
    const result = await getTaxiiCollectionObjects({
      client,
      collectionId,
      addedAfter: searchParams.get("added_after"),
      limit: Number.isFinite(limit) ? limit : undefined,
      next: searchParams.get("next"),
    })

    if (result === "not-found") {
      return taxiiJson({ error: "Collection not found" }, { status: 404 })
    }
    if (result === "forbidden") {
      return taxiiJson({ error: "Forbidden" }, { status: 403 })
    }

    return taxiiJson(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const status = message === "Invalid added_after timestamp" ? 400 : 500
    return taxiiJson({ error: message }, { status })
  }
}
