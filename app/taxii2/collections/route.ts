export const runtime = "nodejs"

import { NextRequest } from "next/server"
import { getTaxiiClientFromRequest, taxiiJson } from "@/lib/cubeintel/taxii-auth"
import { listReadableCollections } from "@/lib/cubeintel/taxii-service"

export async function GET(request: NextRequest) {
  const client = await getTaxiiClientFromRequest(request)
  if (client instanceof Response) {
    return client
  }

  const collections = await listReadableCollections(client)

  return taxiiJson({
    collections,
  })
}
