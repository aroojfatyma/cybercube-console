/**
 * Platform access matrix: Client User, Credit Required, Review Flow.
 * Used to gate UI and (with backend) enforce actions for client vs internal users.
 */

export type ClientAccess = "allowed" | "denied" | "scoped" // scoped = e.g. their subscription only

export interface PermissionRule {
  platform: string
  module: string
  action: string
  /** Client users: allowed, denied, or scoped (e.g. within their subscription) */
  clientAccess: ClientAccess
  /** If true, action is blocked when subscription has no credits */
  creditRequired: boolean
  /** If true, client request goes through review flow */
  reviewFlow: boolean
  notes?: string
}

/** Full permission matrix from product spec */
export const PERMISSION_MATRIX: PermissionRule[] = [
  // CubeSight - Assets
  { platform: "CubeSight", module: "Assets", action: "View assets", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeSight", module: "Assets", action: "Add asset", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Internal direct add" },
  { platform: "CubeSight", module: "Assets", action: "Request asset addition", clientAccess: "allowed", creditRequired: false, reviewFlow: true, notes: "Client request → status = Under Review" },
  { platform: "CubeSight", module: "Assets", action: "Remove asset", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Internal direct removal" },
  { platform: "CubeSight", module: "Assets", action: "Request asset removal", clientAccess: "allowed", creditRequired: false, reviewFlow: true, notes: "Client request → approval required" },
  { platform: "CubeSight", module: "Assets", action: "Edit asset", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  // CubeSight - Issues
  { platform: "CubeSight", module: "Issues", action: "View issues", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeSight", module: "Issues", action: "Create issue", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "CubeSight", module: "Issues", action: "Edit issue", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "CubeSight", module: "Issues", action: "Change severity/status", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "CubeSight", module: "Issues", action: "Re-scan issues", clientAccess: "allowed", creditRequired: true, reviewFlow: false, notes: "Client blocked if no credits" },
  // CubeSight - Remediation
  { platform: "CubeSight", module: "Remediation", action: "View workflows", clientAccess: "allowed", creditRequired: false, reviewFlow: false, notes: "Shared" },
  { platform: "CubeSight", module: "Remediation", action: "Create workflow", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeSight", module: "Remediation", action: "Assign workflow", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeSight", module: "Remediation", action: "Edit workflow", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeSight", module: "Remediation", action: "Update workflow status", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  // Vendor Risk
  { platform: "Vendor Risk", module: "Vendor Risk", action: "View companies", clientAccess: "scoped", creditRequired: false, reviewFlow: false, notes: "Within their sub only" },
  { platform: "Vendor Risk", module: "Vendor Risk", action: "Add company / vendor", clientAccess: "allowed", creditRequired: true, reviewFlow: false, notes: "Client blocked if no credits" },
  { platform: "Vendor Risk", module: "Vendor Risk", action: "Rescan vendor", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Internal only" },
  // CubeX - Threats Hub
  { platform: "CubeX", module: "Threats Hub", action: "View incidents", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Threats Hub", action: "Request takedown", clientAccess: "allowed", creditRequired: true, reviewFlow: false, notes: "Block if no credits" },
  { platform: "CubeX", module: "Threats Hub", action: "Submit threat manually", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Threats Hub", action: "Mark incident as closed", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Threats Hub", action: "Comment on incidents", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Threats Hub", action: "Change incident status", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Internal only" },
  { platform: "CubeX", module: "Threats Hub", action: "Change severity", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Threats Hub", action: "Edit incident details", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Threats Hub", action: "Action button", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Should not be visible" },
  { platform: "CubeX", module: "Threats Hub", action: "Delete incident", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Threats Hub", action: "Bulk tag", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Internal only" },
  { platform: "CubeX", module: "Threats Hub", action: "Change detection source", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Internal only" },
  { platform: "CubeX", module: "Threats Hub", action: "Upload attachment", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Internal only" },
  { platform: "CubeX", module: "Threats Hub", action: "Upload screenshot", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Internal only" },
  { platform: "CubeX", module: "Threats Hub", action: "Capture screenshot", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Internal only" },
  { platform: "CubeX", module: "Threats Hub", action: "Takedown monitor", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Internal only" },
  { platform: "CubeX", module: "Threats Hub", action: "Bulk search", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Internal only" },
  { platform: "CubeX", module: "Threats Hub", action: "View submitted threats", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Threats Hub", action: "Approve or reject submitted threats", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Internal only" },
  // CubeX - Workspace
  { platform: "CubeX", module: "Workspace", action: "View findings", clientAccess: "allowed", creditRequired: false, reviewFlow: false, notes: "Read-only for client" },
  { platform: "CubeX", module: "Workspace", action: "Filter/search findings", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Workspace", action: "Add finding", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Workspace", action: "Edit finding", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Workspace", action: "Approve or reject workspace findings", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Status dropdown, escalate, bulk status" },
  { platform: "CubeX", module: "Workspace", action: "Delete finding", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  // CubeX - Leaks
  { platform: "CubeX", module: "Leaks", action: "View leaks", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Leaks", action: "View leak details", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Leaks", action: "Filter/search leaks", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Leaks", action: "Change leak status", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Leaks", action: "Refresh / re-scan leaks", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Internal only" },
  // CubeX - On-Demand Analysis
  { platform: "CubeX", module: "On-Demand Analysis", action: "View analysis", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "On-Demand Analysis", action: "Request new analysis", clientAccess: "allowed", creditRequired: true, reviewFlow: false, notes: "Block if no credits" },
  { platform: "CubeX", module: "On-Demand Analysis", action: "Edit analysis", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "On-Demand Analysis", action: "Change status", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "On-Demand Analysis", action: "Delete analysis", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  // CubeX - Identifiers
  { platform: "CubeX", module: "Identifiers", action: "View identifiers", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Identifiers", action: "Add identifier", clientAccess: "allowed", creditRequired: false, reviewFlow: true, notes: "In review status until approval" },
  { platform: "CubeX", module: "Identifiers", action: "Approve identifier", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Internal gate" },
  { platform: "CubeX", module: "Identifiers", action: "Edit identifier", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Identifiers", action: "Change status", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Identifiers", action: "Change Configuration/frequency", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "CubeX", module: "Identifiers", action: "Adding VVIP", clientAccess: "allowed", creditRequired: true, reviewFlow: false, notes: "Credit consumed on assignment" },
  { platform: "CubeX", module: "Identifiers", action: "Delete identifier", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  // Settings - Profile
  { platform: "Settings", module: "Profile", action: "Their Profile", clientAccess: "allowed", creditRequired: false, reviewFlow: false },
  // Settings - Organizations
  { platform: "Settings", module: "Organizations", action: "View organizations", clientAccess: "scoped", creditRequired: false, reviewFlow: false, notes: "Their subscribed only" },
  { platform: "Settings", module: "Organizations", action: "Edit organizations", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "Settings", module: "Organizations", action: "Delete organizations", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "Settings", module: "Organizations", action: "Create organizations", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  // Settings - Subscription
  { platform: "Settings", module: "Subscription", action: "View subscription", clientAccess: "scoped", creditRequired: false, reviewFlow: false, notes: "Their own only" },
  { platform: "Settings", module: "Subscription", action: "Edit subscription", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "Settings", module: "Subscription", action: "Delete subscription", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  { platform: "Settings", module: "Subscription", action: "Create subscription", clientAccess: "denied", creditRequired: false, reviewFlow: false },
  // Settings - Users
  { platform: "Settings", module: "Users", action: "View users", clientAccess: "scoped", creditRequired: false, reviewFlow: false, notes: "Within subscription" },
  { platform: "Settings", module: "Users", action: "Invite / add user", clientAccess: "allowed", creditRequired: true, reviewFlow: false, notes: "Seat consumed on acceptance" },
  { platform: "Settings", module: "Users", action: "Suspend user", clientAccess: "allowed", creditRequired: false, reviewFlow: false, notes: "Internal or client admin" },
  // Settings - Tag inventory & Audit (visibility only)
  { platform: "Settings", module: "Tag inventory", action: "Tag inventory", clientAccess: "denied", creditRequired: false, reviewFlow: false, notes: "Should not be visible" },
  { platform: "Settings", module: "Audit logs", action: "Audit logs", clientAccess: "scoped", creditRequired: false, reviewFlow: false, notes: "Client admins with view_full_audit_log" },
]

const key = (platform: string, module: string, action: string) =>
  `${platform}.${module}.${action}`

const ruleByKey = new Map<string, PermissionRule>()
PERMISSION_MATRIX.forEach((r) => ruleByKey.set(key(r.platform, r.module, r.action), r))

export function getPermissionRule(
  platform: string,
  module: string,
  action: string
): PermissionRule | undefined {
  return ruleByKey.get(key(platform, module, action))
}

/** True if client users are allowed (allowed or scoped); internal users always allowed in UI. */
export function isClientAllowed(
  platform: string,
  module: string,
  action: string
): boolean {
  const rule = getPermissionRule(platform, module, action)
  if (!rule) return false
  return rule.clientAccess === "allowed" || rule.clientAccess === "scoped"
}

/** True if the action consumes credits (client blocked when no credits). */
export function isCreditRequired(
  platform: string,
  module: string,
  action: string
): boolean {
  const rule = getPermissionRule(platform, module, action)
  return rule?.creditRequired ?? false
}

/** True if client request goes through review flow. */
export function isReviewFlowRequired(
  platform: string,
  module: string,
  action: string
): boolean {
  const rule = getPermissionRule(platform, module, action)
  return rule?.reviewFlow ?? false
}

/** Settings-specific: may client see Tag inventory nav? */
export function mayClientSeeTagInventory(): boolean {
  return isClientAllowed("Settings", "Tag inventory", "Tag inventory")
}

/** Settings-specific: may client see Audit logs nav? */
export function mayClientSeeAuditLogs(): boolean {
  return isClientAllowed("Settings", "Audit logs", "Audit logs")
}

/** Settings: may client create organization? */
export function mayClientCreateOrganization(): boolean {
  return isClientAllowed("Settings", "Organizations", "Create organizations")
}

/** Settings: may client edit organization? */
export function mayClientEditOrganization(): boolean {
  return isClientAllowed("Settings", "Organizations", "Edit organizations")
}

/** Settings: may client delete organization? */
export function mayClientDeleteOrganization(): boolean {
  return isClientAllowed("Settings", "Organizations", "Delete organizations")
}

/** Settings: may client edit subscription? */
export function mayClientEditSubscription(): boolean {
  return isClientAllowed("Settings", "Subscription", "Edit subscription")
}

/** Settings: may client delete subscription? */
export function mayClientDeleteSubscription(): boolean {
  return isClientAllowed("Settings", "Subscription", "Delete subscription")
}

/** Settings: may client create subscription? */
export function mayClientCreateSubscription(): boolean {
  return isClientAllowed("Settings", "Subscription", "Create subscription")
}
