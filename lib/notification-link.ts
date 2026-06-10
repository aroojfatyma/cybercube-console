import type { NotificationItem } from "@/store/slices/notificationsSlice"

const INCIDENT_EVENTS = new Set([
  "NEW_INCIDENT_DETECTED",
  "HIGH_SEVERITY_INCIDENT",
  "INCIDENT_AWAITING_FEEDBACK",
  "INCIDENT_MOVED_TO_WIP",
  "TAKEDOWN_COMPLETED",
  "INCIDENT_CLOSED",
  "NEW_TAKEDOWN_REQUEST",
])

function asString(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function normalizeIncidentId(raw: string | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  return trimmed.toLowerCase().startsWith("inc-") ? trimmed.slice(4) : trimmed
}

function parsePathLikeCandidate(candidate: string): { pathname: string; search: string } | null {
  if (candidate.startsWith("/")) {
    const [pathname, query = ""] = candidate.split("?")
    return { pathname, search: query ? `?${query}` : "" }
  }

  if (candidate.startsWith("http://") || candidate.startsWith("https://")) {
    try {
      const parsed = new URL(candidate)
      return { pathname: parsed.pathname, search: parsed.search }
    } catch {
      return null
    }
  }

  return null
}

function extractFromPayload(payload: Record<string, unknown> | undefined, keys: string[]): string | null {
  if (!payload) return null
  for (const key of keys) {
    const value = payload[key]
    if (typeof value === "number" && Number.isFinite(value)) return String(value)
    const str = asString(value)
    if (str) return str
  }
  return null
}

function buildThreatHubHref(params: { incidentId: string; orgId?: number; commentId?: string; openComments?: boolean }): string {
  const search = new URLSearchParams({ incidentId: params.incidentId })
  if (params.orgId != null) search.set("orgIds", String(params.orgId))
  if (params.openComments) search.set("tab", "comments")
  if (params.commentId) search.set("commentId", params.commentId)
  return `/cubex/threats-hub?${search.toString()}`
}

function resolveIncidentIdFromPath(pathname: string): string | null {
  const legacyIncidentMatch = pathname.match(/^\/threathub\/incidents\/([^/?#]+)\/?$/i)
  if (legacyIncidentMatch?.[1]) return normalizeIncidentId(legacyIncidentMatch[1])

  const legacyThreatHubIncidentMatch = pathname.match(/^\/threat-hub\/incidents\/([^/?#]+)\/?$/i)
  if (legacyThreatHubIncidentMatch?.[1]) return normalizeIncidentId(legacyThreatHubIncidentMatch[1])

  return null
}

export function resolveNotificationHref(item: NotificationItem): string | null {
  const payload = item.payload
  const eventKey = asString(item.eventKey)
  const subjectType = (asString(item.subjectType) ?? "").toLowerCase()
  const isCubeX = item.platform === "CubeX"
  const isCommentEvent = eventKey === "NEW_COMMENT_ADDED" || subjectType.includes("comment")
  const explicitCommentId = extractFromPayload(payload, ["commentId", "comment_id", "noteId", "note_id"])

  const incidentIdFromPayload = normalizeIncidentId(
    extractFromPayload(payload, ["incidentId", "incident_id", "threatId", "threat_id", "subjectId", "subject_id"])
  )

  const directValue = asString(item.deepLink) ?? asString(item.subjectIdOrUrl)
  const pathLike = directValue ? parsePathLikeCandidate(directValue) : null
  const incidentIdFromPath = pathLike ? resolveIncidentIdFromPath(pathLike.pathname) : null
  const incidentIdFromSubject = normalizeIncidentId(
    !pathLike && directValue ? directValue : null
  )

  const incidentId =
    incidentIdFromPayload ??
    incidentIdFromPath ??
    (subjectType.includes("incident") ? incidentIdFromSubject : null)

  if (isCubeX && incidentId && (isCommentEvent || INCIDENT_EVENTS.has(eventKey ?? ""))) {
    return buildThreatHubHref({
      incidentId,
      orgId: item.orgId,
      openComments: isCommentEvent,
      commentId: explicitCommentId ?? undefined,
    })
  }

  const isUptimeEvent = eventKey?.startsWith("UPTIME_INCIDENT_") ?? false
  const isUptimeSubject = subjectType === "uptime_monitor"

  if (isUptimeEvent || isUptimeSubject) {
    if (pathLike?.pathname.includes("/uptime-monitoring")) {
      return `${pathLike.pathname}${pathLike.search}`
    }
    const monitorId = extractFromPayload(payload, ["monitor_id", "monitorId", "subjectId", "subject_id"])
    if (monitorId) return `/cubesight/uptime-monitoring?monitor=${encodeURIComponent(monitorId)}`
  }

  if (pathLike) {
    // Never return known legacy paths that lead to 404 in current app.
    if (pathLike.pathname.toLowerCase().startsWith("/threathub/")) {
      return incidentId ? buildThreatHubHref({ incidentId, orgId: item.orgId }) : null
    }
    if (pathLike.pathname.toLowerCase().startsWith("/threat-hub/")) {
      return incidentId ? buildThreatHubHref({ incidentId, orgId: item.orgId }) : null
    }
    return `${pathLike.pathname}${pathLike.search}`
  }

  if (isCubeX && incidentId) {
    return buildThreatHubHref({
      incidentId,
      orgId: item.orgId,
      openComments: isCommentEvent,
      commentId: explicitCommentId ?? undefined,
    })
  }

  return null
}
