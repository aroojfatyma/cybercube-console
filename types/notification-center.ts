/**
 * Notification Center types and constants (CubeX, CubeSight, CubeIntel).
 * Aligned with drp-be notification-center (platform, channel, orgScopeType, event keys).
 */

/** Display label for platform (UI) */
export type NotificationPlatform = "CubeX" | "CubeSight" | "CubeIntel"

/** Backend enum values (drp-be) */
export const NOTIFICATION_PLATFORM_BACKEND = {
  CUBEX: "CUBEX",
  CUBESIGHT: "CUBESIGHT",
  CUBEINTEL: "CUBEINTEL",
} as const
export type NotificationPlatformBackend = (typeof NOTIFICATION_PLATFORM_BACKEND)[keyof typeof NOTIFICATION_PLATFORM_BACKEND]

/** Map backend platform to display label */
export const PLATFORM_TO_LABEL: Record<string, NotificationPlatform> = {
  CUBEX: "CubeX",
  CUBESIGHT: "CubeSight",
  CUBEINTEL: "CubeIntel",
}

/** Map display label to backend platform */
export const LABEL_TO_PLATFORM: Record<NotificationPlatform, string> = {
  CubeX: "CUBEX",
  CubeSight: "CUBESIGHT",
  CubeIntel: "CUBEINTEL",
}

export type DeliveryMethod = "In-App" | "Email"

/** Backend channel enum */
export const NOTIFICATION_CHANNEL_BACKEND = { IN_APP: "IN_APP", EMAIL: "EMAIL" } as const
export const CHANNEL_TO_BACKEND: Record<DeliveryMethod, string> = {
  "In-App": "IN_APP",
  Email: "EMAIL",
}
export const BACKEND_TO_CHANNEL: Record<string, DeliveryMethod> = {
  IN_APP: "In-App",
  EMAIL: "Email",
}

/** Backend org scope (drp-be) */
export const ORG_SCOPE_BACKEND = { ALL: "ALL", SELECTED: "SELECTED" } as const

export interface NotificationEventOption {
  id: string
  key: string
  label: string
  description: string
  /** Internal-only events are hidden from client users */
  internalOnly?: boolean
}

/** Build event option from backend catalog item (key, label, internalOnly) */
export function eventFromCatalog(item: { key: string; label: string; internalOnly?: boolean }): NotificationEventOption {
  return {
    id: item.key,
    key: item.key,
    label: item.label,
    description: item.label,
    internalOnly: item.internalOnly,
  }
}

/** Fallback CubeX events when catalog not loaded (backend event-catalog keys) */
export const CUBEX_EVENTS_FALLBACK: NotificationEventOption[] = [
  { id: "NEW_INCIDENT_DETECTED", key: "NEW_INCIDENT_DETECTED", label: "New Incident Detected", description: "New incident created in Threat Hub." },
  { id: "HIGH_SEVERITY_INCIDENT", key: "HIGH_SEVERITY_INCIDENT", label: "High Severity Incident Detected", description: "Incident severity = High or Critical." },
  { id: "INCIDENT_AWAITING_FEEDBACK", key: "INCIDENT_AWAITING_FEEDBACK", label: "Incident Awaiting Feedback", description: "Incident status = Awaiting Client Feedback." },
  { id: "INCIDENT_MOVED_TO_WIP", key: "INCIDENT_MOVED_TO_WIP", label: "Incident Moved to Work in Progress", description: "Incident status changed to WIP." },
  { id: "TAKEDOWN_COMPLETED", key: "TAKEDOWN_COMPLETED", label: "Takedown Completed", description: "Takedown request marked Completed." },
  { id: "INCIDENT_CLOSED", key: "INCIDENT_CLOSED", label: "Incident Closed", description: "Incident status changed to Closed." },
  { id: "NEW_TAKEDOWN_REQUEST", key: "NEW_TAKEDOWN_REQUEST", label: "New Takedown Request Submitted", description: "A user submits a takedown request.", internalOnly: true },
  { id: "NEW_CUSTOM_ANALYSIS_REQUEST", key: "NEW_CUSTOM_ANALYSIS_REQUEST", label: "New Custom Analysis Request", description: "A custom analysis request is created.", internalOnly: true },
  { id: "NEW_COMMENT_ADDED", key: "NEW_COMMENT_ADDED", label: "New Comment Added", description: "Comment added to a finding or incident.", internalOnly: true },
  { id: "NEW_LEAKS_FOUND", key: "NEW_LEAKS_FOUND", label: "New Leaks Found", description: "Newly exposed data discovered." },
]

/** Fallback CubeSight events (backend keys) */
export const CUBESIGHT_EVENTS_FALLBACK: NotificationEventOption[] = [
  { id: "NEW_ASSET_DISCOVERED", key: "NEW_ASSET_DISCOVERED", label: "New Asset Discovered", description: "New asset detected during discovery." },
  { id: "NEW_ISSUE_IDENTIFIED", key: "NEW_ISSUE_IDENTIFIED", label: "New Issue Identified", description: "New issue detected during scanning." },
  { id: "HIGH_SEVERITY_ISSUE", key: "HIGH_SEVERITY_ISSUE", label: "High Severity Issue Identified", description: "Issue severity = High or Critical." },
  { id: "ISSUE_RESOLVED", key: "ISSUE_RESOLVED", label: "Issue Resolved", description: "Issue status changed to Resolved." },
  { id: "NEW_ASSIGNMENT", key: "NEW_ASSIGNMENT", label: "New Assignment", description: "Remediation workflow assigned." },
  { id: "UPTIME_INCIDENT_DETECTED", key: "UPTIME_INCIDENT_DETECTED", label: "Uptime Incident Detected", description: "An uptime monitor reports the target is down." },
  { id: "UPTIME_INCIDENT_RESOLVED", key: "UPTIME_INCIDENT_RESOLVED", label: "Uptime Incident Resolved", description: "An uptime monitor reports the target is back up." },
  { id: "UPTIME_WARNING_DETECTED", key: "UPTIME_WARNING_DETECTED", label: "Uptime Warning Detected", description: "An uptime monitor reports sustained high latency or degraded performance." },
  { id: "UPTIME_WARNING_RESOLVED", key: "UPTIME_WARNING_RESOLVED", label: "Uptime Warning Resolved", description: "An uptime monitor reports latency or performance is back to normal." },
]

export interface CubeIntelAdversaryClaimConditions {
  countries?: string[]
  industries?: string[]
  regions?: string[]
  textTerms?: string[]
}

export interface CubeIntelNewsConditions {
  textTerms?: string[]
}

export interface CubeIntelCveConditions {
  vendors?: string[]
  products?: string[]
}

export interface CubeIntelNotificationConditions {
  adversaryClaim?: CubeIntelAdversaryClaimConditions
  news?: CubeIntelNewsConditions
  cve?: CubeIntelCveConditions
  // Legacy root-level fields kept for reading older rules.
  country?: string[]
  industry?: string[]
  region?: string[]
  terms?: string[]
  countries?: string[]
  industries?: string[]
  regions?: string[]
  textTerms?: string[]
}

/** Fallback CubeIntel events (backend keys) */
export const CUBEINTEL_EVENTS_FALLBACK: NotificationEventOption[] = [
  {
    id: "NEW_ADVERSARY_CLAIM_MATCH",
    key: "NEW_ADVERSARY_CLAIM_MATCH",
    label: "New Adversary Claim Match",
    description: "Alerts when an adversary claim matches your rules or mentions your organization.",
  },
  {
    id: "NEW_NEWS_MATCH",
    key: "NEW_NEWS_MATCH",
    label: "New News Match",
    description: "Alerts when news matches your keywords or mentions your organization.",
  },
  {
    id: "CVE_WATCHLIST_NOTIFICATION",
    key: "CVE_WATCHLIST_NOTIFICATION",
    label: "CVE Watchlist Notification",
    description: "Alerts when a newly published CVE matches selected vendors or products.",
  },
  {
    id: "NEW_CLAIMS",
    key: "NEW_CLAIMS",
    label: "New Claims (legacy)",
    description: "Legacy claim event.",
    internalOnly: true,
  },
]

/** Map backend eventKey to display label (for inbox items) */
const _ALL_EVENT_OPTIONS = [
  ...CUBEX_EVENTS_FALLBACK,
  ...CUBESIGHT_EVENTS_FALLBACK,
  ...CUBEINTEL_EVENTS_FALLBACK,
] as const
export const EVENT_KEY_TO_LABEL: Record<string, string> = Object.fromEntries(
  _ALL_EVENT_OPTIONS.map((e) => [e.key, e.label])
)

export const DELIVERY_METHODS: { id: DeliveryMethod; label: string }[] = [
  { id: "In-App", label: "In-App" },
  { id: "Email", label: "Email" },
]

export const ALL_ORGANIZATIONS_VALUE = "__all_organizations__"

/** Backend notification rule (drp-be entity) */
export interface NotificationRuleApi {
  id: string
  platform: string
  orgScopeType?: string
  orgIds?: number[]
  events: string[]
  channels: string[]
  isEnabled: boolean
  cubeIntelConditions?: CubeIntelNotificationConditions
  createdAt?: string
  updatedAt?: string
}

/** Rule as configured by user (UI shape; persistence is backend) */
export interface NotificationRuleDraft {
  id?: string
  platform: NotificationPlatform
  eventIds: string[]
  organizationScope: string[] // org ids, or [ALL_ORGANIZATIONS_VALUE] for "All Organizations"
  deliveryMethods: DeliveryMethod[]
  cubeIntelConditions?: CubeIntelNotificationConditions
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

/** Product name for templates (includes CubeIntel for template reference) */
export type NotificationTemplateProduct = NotificationPlatform | "CubeIntel"

/** In-app notification message template. Variables: {severity}, {org_name}, {source}, {user_name}, {incident_id}, {issue_id}, {attack_category}, {industry}, {country} */
export interface NotificationMessageTemplate {
  product: NotificationTemplateProduct
  event: string
  notificationTitle: string
  message: string
}

/**
 * Official in-app notification templates (Product, Event, Title, Message with variables).
 * Used in the notification inbox popover to resolve message text from event name.
 */
export const NOTIFICATION_MESSAGE_TEMPLATES: NotificationMessageTemplate[] = [
  {
    product: "CubeX",
    event: "New Incident Detected",
    notificationTitle: "New Incident Detected",
    message: "A new {severity} incident related to {org_name} has been identified and logged for review.",
  },
  {
    product: "CubeX",
    event: "Takedown Completed",
    notificationTitle: "Takedown Completed",
    message: "A reported threat related to {org_name} has been successfully taken down.",
  },
  {
    product: "CubeX",
    event: "On-Demand Analysis Submitted",
    notificationTitle: "Analysis Request Submitted",
    message: "Your on-demand analysis request for {org_name} has been submitted and is being processed.",
  },
  {
    product: "CubeX",
    event: "On-Demand Analysis Completed",
    notificationTitle: "Analysis Completed",
    message: "Your on-demand analysis for {org_name} is complete. Results are now available to review.",
  },
  {
    product: "CubeX",
    event: "New Leaks Found",
    notificationTitle: "New Data Leak Detected",
    message: "Newly exposed data related to {org_name} has been discovered from {source}.",
  },
  {
    product: "CubeX",
    event: "New Comment",
    notificationTitle: "New Comment Added",
    message: "{user_name} added a new comment on {incident_id} related to {org_name}.",
  },
  {
    product: "CubeX",
    event: "New Takedown Request Submitted",
    notificationTitle: "New Takedown Request Submitted",
    message: "A new takedown request related to {org_name} has been submitted.",
  },
  {
    product: "CubeX",
    event: "Incident Moved to Work in Progress",
    notificationTitle: "Incident Moved to Work in Progress",
    message: "An incident related to {org_name} has been moved to work in progress.",
  },
  {
    product: "CubeSight",
    event: "New Issue Detected",
    notificationTitle: "New Issue Detected",
    message: "A new {severity} issue related to {org_name} has been identified.",
  },
  {
    product: "CubeSight",
    event: "New Asset Discovered",
    notificationTitle: "New Asset Discovered",
    message: "A new external asset potentially linked to {org_name} has been discovered.",
  },
  {
    product: "CubeSight",
    event: "New Assignment",
    notificationTitle: "Workflow Assigned for Remediation",
    message: "You have been assigned a remediation workflow for issue {issue_id} related to {org_name}.",
  },
  {
    product: "CubeSight",
    event: "Issue Resolved",
    notificationTitle: "Issue Resolved",
    message: "An issue related to {org_name} has been marked as resolved.",
  },
  {
    product: "CubeIntel",
    event: "New Adversary Claim Match",
    notificationTitle: "New Adversary Claim Match",
    message:
      "A new adversary claim ({claim_category}) involving {threat_actor} matched your CubeIntel rules for {victim_name} / {victim_domain} (Industry: {industry}, Region: {region}, Country: {country}).",
  },
  {
    product: "CubeIntel",
    event: "New News Match",
    notificationTitle: "New News Match",
    message: "A news item matched your CubeIntel rules: {news_title} ({news_source}).",
  },
  {
    product: "CubeIntel",
    event: "CVE Watchlist Notification",
    notificationTitle: "CVE Watchlist Notification",
    message: "A newly published CVE matched your CubeIntel watchlist.",
  },
  {
    product: "CubeIntel",
    event: "New Claims",
    notificationTitle: "New Threat Claim Detected",
    message: "A new threat claim related to {attack_category} targeting {industry} in {country} has been identified.",
  },
]

/**
 * Map backend eventKey to template event name for message lookup.
 * Enables correct template matching when API sends eventKey (e.g. HIGH_SEVERITY_INCIDENT) not title.
 */
export const EVENT_KEY_TO_TEMPLATE_EVENT: Record<string, string> = {
  NEW_INCIDENT_DETECTED: "New Incident Detected",
  HIGH_SEVERITY_INCIDENT: "New Incident Detected",
  INCIDENT_AWAITING_FEEDBACK: "New Incident Detected",
  INCIDENT_MOVED_TO_WIP: "Incident Moved to Work in Progress",
  TAKEDOWN_COMPLETED: "Takedown Completed",
  NEW_TAKEDOWN_REQUEST: "New Takedown Request Submitted",
  INCIDENT_CLOSED: "Incident Closed",
  NEW_COMMENT_ADDED: "New Comment",
  NEW_LEAKS_FOUND: "New Leaks Found",
  NEW_ASSET_DISCOVERED: "New Asset Discovered",
  NEW_ISSUE_IDENTIFIED: "New Issue Detected",
  HIGH_SEVERITY_ISSUE: "New Issue Detected",
  ISSUE_RESOLVED: "Issue Resolved",
  NEW_ASSIGNMENT: "New Assignment",
  NEW_ADVERSARY_CLAIM_MATCH: "New Adversary Claim Match",
  NEW_NEWS_MATCH: "New News Match",
  CVE_WATCHLIST_NOTIFICATION: "CVE Watchlist Notification",
  NEW_CLAIMS: "New Claims",
}
