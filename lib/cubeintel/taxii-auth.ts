import crypto from "crypto"
import { NextRequest, NextResponse } from "next/server"
import pool from "@/lib/db/connection"

export type TaxiiClient = {
  id: string
  clientName: string
  subscriptionId: number
  rateLimit: number | null
}

export function hashTaxiiApiKey(apiKey: string): string {
  return crypto.createHash("sha256").update(apiKey).digest("hex")
}

function getBearerToken(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization")
  if (!authHeader?.startsWith("Bearer ")) return null

  const token = authHeader.slice("Bearer ".length).trim()
  return token || null
}

export async function getTaxiiClientFromRequest(request: NextRequest): Promise<TaxiiClient | NextResponse> {
  const apiKey = getBearerToken(request)
  if (!apiKey) {
    return taxiiJson({ error: "Unauthorized" }, { status: 401 })
  }

  const apiKeyHash = hashTaxiiApiKey(apiKey)
  const result = await pool.query<{
    id: string
    client_name: string
    subscription_id: number
    rate_limit: number | null
  }>(
    `
      SELECT c.id, c.client_name, c.subscription_id, c.rate_limit
      FROM cti_taxii_clients c
      WHERE c.api_key_hash = $1
        AND c.status = 'active'
        AND c.revoked_at IS NULL
        AND c.subscription_id IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM subscriptions s
          JOIN module_access ma ON ma."subscriptionId" = s.id
          WHERE s.id = c.subscription_id
            AND s.status = 'active'
            AND 'CUBEINTEL' = ANY(s."platformAccess")
            AND ma.product = 'CUBEINTEL'
            AND ma."subModules" ? 'taxii_stix_api'
        )
      LIMIT 1
    `,
    [apiKeyHash],
  )

  if (result.rows.length === 0) {
    return taxiiJson({ error: "Unauthorized" }, { status: 401 })
  }

  const client = result.rows[0]
  await pool.query(
    `
      UPDATE cti_taxii_clients
      SET last_used_at = NOW(),
          updated_at = NOW()
      WHERE id = $1
        AND (
          last_used_at IS NULL
          OR last_used_at < NOW() - INTERVAL '5 minutes'
        )
    `,
    [client.id],
  )

  return {
    id: client.id,
    clientName: client.client_name,
    subscriptionId: client.subscription_id,
    rateLimit: client.rate_limit,
  }
}

export function taxiiJson(data: unknown, init?: ResponseInit): NextResponse {
  return NextResponse.json(data, {
    ...init,
    headers: {
      "Content-Type": "application/taxii+json;version=2.1",
      ...(init?.headers || {}),
    },
  })
}
