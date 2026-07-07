export type AuthMethod = "otp_dual" | "totp"

export type Organization = {
  id: string
  name: string
  country: string
  regions: string[]
  industry: string
}

export type OrganizationWhitelistSocialProfile = {
  organizationId: string
  platform: string
  url: string
}

export type OrganizationExcludedAsset = {
  organizationId: string
  asset: string
  assetType: "domain" | "ip" | "url" | "app"
}

export type SubscriptionEntitlement = {
  organizationId: string
  platform: "CubeSight" | "CubeX" | "CubeIntel"
  modules: string[]
  accessTier: string
  quota?: string
}

export type User = {
  id: string
  name: string
  email: string
  status: "invited" | "active" | "disabled"
  authMethod: AuthMethod
  lastLogin?: string
}

export type UserOrgMembership = {
  userId: string
  organizationId: string
  role: string
  platformRoles?: Record<string, string>
}

export type UserSubscriptionMembership = {
  scopeId: number
  role?: string | null
  roleClient?: string | null
}

export type NotificationRule = {
  id: string
  organizationId: string
  platform: "CubeSight" | "CubeX" | "CubeIntel"
  modulePath: string
  severities: string[]
  statuses: string[]
  channels: Array<"email" | "whatsapp" | "in_app" | "webhook">
}

export type IntegrationConfig = {
  id: string
  name: string
  enabled: boolean
  config: Record<string, string>
}

export type AuditLog = {
  id: string
  action: string
  actor: string
  scope: string
  timestamp: string
}
