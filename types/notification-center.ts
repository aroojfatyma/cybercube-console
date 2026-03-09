/**
 * Notification Center types and constants (CubeX & CubeSight).
 * Events and delivery methods per product spec.
 */

export type NotificationPlatform = "CubeX" | "CubeSight"

export type DeliveryMethod = "In-App" | "Email"

export interface NotificationEventOption {
  id: string
  label: string
  description: string
  /** Internal-only events are hidden from client users */
  internalOnly?: boolean
}

/** CubeX events: client-facing + internal-only */
export const CUBEX_EVENTS: NotificationEventOption[] = [
  // Client & Internal
  { id: "cx-new-incident", label: "New incident detected", description: "New incident created in Threat Hub." },
  { id: "cx-high-severity", label: "High severity incident detected", description: "Incident severity = High or Critical." },
  { id: "cx-awaiting-feedback", label: "Incident awaiting feedback", description: "Incident status = Awaiting Client Feedback." },
  { id: "cx-wip", label: "Incident moved to work in progress (WIP)", description: "Incident status changed to WIP." },
  { id: "cx-takedown-complete", label: "Takedown completed", description: "Takedown request marked Completed." },
  { id: "cx-closed", label: "Incident closed", description: "Incident status changed to Closed." },
  // Internal only
  { id: "cx-takedown-request", label: "New takedown request submitted", description: "A user submits a takedown request.", internalOnly: true },
  { id: "cx-custom-analysis", label: "New custom analysis request", description: "A custom analysis request is created.", internalOnly: true },
  { id: "cx-comment", label: "New comment added", description: "Comment added to a finding or incident.", internalOnly: true },
]

/** CubeSight events (all client-visible) */
export const CUBESIGHT_EVENTS: NotificationEventOption[] = [
  { id: "cs-asset-new", label: "New asset discovered", description: "New asset detected during discovery." },
  { id: "cs-issue-new", label: "New issue identified", description: "New issue detected during scanning." },
  { id: "cs-issue-high", label: "High severity issue identified", description: "Issue severity = High or Critical." },
  { id: "cs-issue-resolved", label: "Issue resolved", description: "Issue status changed to Resolved." },
]

export const DELIVERY_METHODS: { id: DeliveryMethod; label: string }[] = [
  { id: "In-App", label: "In-App" },
  { id: "Email", label: "Email" },
]

export const ALL_ORGANIZATIONS_VALUE = "__all_organizations__"

/** Rule as configured by user (UI shape; persistence is backend) */
export interface NotificationRuleDraft {
  id?: string
  platform: NotificationPlatform
  eventIds: string[]
  organizationScope: string[] // org ids, or [ALL_ORGANIZATIONS_VALUE] for "All Organizations"
  deliveryMethods: DeliveryMethod[]
  enabled?: boolean
}

/** Inbox notification item (from backend / socket) */
export interface NotificationInboxItem {
  id: string
  platform: NotificationPlatform
  eventName: string
  organizationName: string
  subjectType: string // Incident / Issue / Asset / etc.
  subjectIdOrUrl: string
  timestamp: string
  read: boolean
  /** Optional deep link for email */
  deepLink?: string
}
