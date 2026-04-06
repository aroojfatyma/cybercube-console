/**
 * Server-only: POST to drp-be notification center (service-to-service).
 * Requires NOTIFICATION_EVENT_EMIT_TOKEN matching drp-be env of the same name.
 */
import { API_CONFIG } from "@/lib/api-config"

export interface DrpEmitNotificationBody {
  platform: string
  eventKey: string
  orgId?: number | null
  subject: { type: string; id: string; url?: string }
  meta?: Record<string, unknown>
  occurredAt?: string
}

export async function emitDrpNotificationEvent(body: DrpEmitNotificationBody): Promise<void> {
  const token = process.env.NOTIFICATION_EVENT_EMIT_TOKEN
  if (!token) {
    console.warn("[drp-notification-emit] NOTIFICATION_EVENT_EMIT_TOKEN not set; skipping emit")
    return
  }

  const base = API_CONFIG.defaultBaseURL.replace(/\/+$/, "")
  const url = `${base}/notifications/emit-event`

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-notification-emit-token": token,
    },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const text = await res.text().catch(() => "")
    throw new Error(`DRP emit-event failed ${res.status}: ${text || res.statusText}`)
  }
}
