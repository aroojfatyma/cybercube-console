import type { NotificationItem } from "@/store/slices/notificationsSlice"
import {
  NOTIFICATION_MESSAGE_TEMPLATES,
  EVENT_KEY_TO_TEMPLATE_EVENT,
} from "@/types/notification-center"

/** Normalize event name for fallback template matching (e.g. "New issue identified" -> "new issue") */
export function normalizeEventKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s+(detected|identified)\s*$/, "")
    .replace(/\s+/g, " ")
    .trim()
}

/** Get in-app message from template for this notification, with variables substituted from payload and item */
export function getMessageForNotification(
  item: NotificationItem,
  overrides?: { organizationName?: string }
): string | null {
  const platform = item.platform
  if (!platform) return null

  const payload = item.payload ?? {}
  const rawSeverity = (payload.severity as string) || "High"
  const severity =
    rawSeverity.length > 1 && rawSeverity === rawSeverity.toUpperCase()
      ? rawSeverity.charAt(0) + rawSeverity.slice(1).toLowerCase()
      : rawSeverity
  const source = (payload.source as string) || "scan"
  const org = overrides?.organizationName ?? item.organizationName ?? "—"
  const industry = (payload.industry as string) || ""
  const region = (payload.region as string) || ""
  const country = (payload.country as string) || ""
  const rawSubId = item.subjectIdOrUrl || ""
  const subId =
    !rawSubId || rawSubId.startsWith("/") || rawSubId.includes("/incidents/") || rawSubId.includes("/threathub/")
      ? "—"
      : rawSubId

  let templateEvent: string | null = null
  if (item.eventKey && EVENT_KEY_TO_TEMPLATE_EVENT[item.eventKey]) {
    templateEvent = EVENT_KEY_TO_TEMPLATE_EVENT[item.eventKey]
  }
  if (!templateEvent) {
    const eventName = item.eventName ?? item.title ?? ""
    if (!eventName) return null
    const key = normalizeEventKey(eventName)
    const t = NOTIFICATION_MESSAGE_TEMPLATES.find((t) => {
      if (t.product !== platform) return false
      const tKey = normalizeEventKey(t.event)
      return tKey === key || tKey.includes(key) || key.includes(tKey)
    })
    if (!t) return null
    templateEvent = t.event
  }

  const template = NOTIFICATION_MESSAGE_TEMPLATES.find(
    (t) => t.product === platform && t.event === templateEvent
  )
  if (!template) return null

  let msg = template.message
  msg = msg.replace(/\{org_name\}/g, org)
  msg = msg.replace(/\{severity\}/g, severity)
  msg = msg.replace(/\{incident_id\}/g, subId)
  msg = msg.replace(/\{issue_id\}/g, subId)
  msg = msg.replace(/\{user_name\}/g, "A user")
  msg = msg.replace(/\{source\}/g, source)
  msg = msg.replace(/\{attack_category\}/g, (payload.attack_category as string) || "—")
  msg = msg.replace(/\{claim_category\}/g, (payload.claim_category as string) || "—")
  msg = msg.replace(/\{threat_actor\}/g, (payload.threat_actor as string) || "—")
  msg = msg.replace(/\{victim_name\}/g, (payload.victim_name as string) || "—")
  msg = msg.replace(/\{victim_domain\}/g, (payload.victim_domain as string) || "—")
  msg = msg.replace(/\{news_title\}/g, (payload.news_title as string) || (payload.title as string) || "—")
  msg = msg.replace(/\{news_source\}/g, (payload.news_source as string) || (payload.source as string) || "—")
  msg = msg.replace(/\{industry\}/g, industry || "—")
  msg = msg.replace(/\{region\}/g, region || "—")
  msg = msg.replace(/\{country\}/g, country || "—")

  if (item.eventKey === "NEW_ADVERSARY_CLAIM_MATCH") {
    const metadataParts = [
      industry ? `Industry: ${industry}` : null,
      region ? `Region: ${region}` : null,
      country ? `Country: ${country}` : null,
    ].filter(Boolean)

    const victimName = (payload.victim_name as string) || ""
    const victimDomain = (payload.victim_domain as string) || ""
    const victimParts = [victimName, victimDomain].filter(Boolean)
    const victimSegment = victimParts.length ? victimParts.join(" / ") : "—"
    const metadataSegment = metadataParts.length ? metadataParts.join(", ") : "—"

    return `A new adversary claim (${(payload.claim_category as string) || "—"}) involving ${(payload.threat_actor as string) || "—"} matched your CubeIntel rules for ${victimSegment} (${metadataSegment}).`
  }

  return msg
}

export function getNotificationSubjectTitle(item: NotificationItem): string | null {
  const payload = item.payload ?? {}
  return (
    (payload.claim_title as string) ||
    (payload.news_title as string) ||
    (payload.title as string) ||
    null
  )
}
