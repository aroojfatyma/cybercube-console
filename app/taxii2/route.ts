export const runtime = "nodejs"

import { NextRequest } from "next/server"
import { taxiiJson } from "@/lib/cubeintel/taxii-auth"

function getBaseUrl(request: NextRequest): string {
  const url = new URL(request.url)
  return `${url.protocol}//${url.host}`
}

export async function GET(request: NextRequest) {
  const baseUrl = getBaseUrl(request)

  return taxiiJson({
    title: "CyberCube CubeIntel TAXII 2.1",
    description: "TAXII 2.1 API for CubeIntel STIX threat intelligence collections.",
    default: `${baseUrl}/taxii2/`,
    api_roots: [`${baseUrl}/taxii2/`],
  })
}
