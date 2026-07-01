import {
  ALL_ORGANIZATIONS_VALUE,
  BACKEND_TO_CHANNEL,
  CHANNEL_TO_BACKEND,
  LABEL_TO_PLATFORM,
  PLATFORM_TO_LABEL,
  type CubeIntelNotificationConditions,
  type DeliveryMethod,
  type NotificationPlatform,
  type NotificationRuleApi,
} from "@/types/notification-center"

export type NotificationRuleBuilderSnapshot = {
  platform: NotificationPlatform
  selectedEventIds: Record<string, boolean>
  organizationScope: string[]
  deliveryMethods: Record<DeliveryMethod, boolean>
  cubeIntelAdversaryConditions: {
    countries: string[]
    industries: string[]
    regions: string[]
  }
  cubeIntelAdversaryTermsInput: string
  cubeIntelNewsTermsInput: string
  cubeIntelCveConditions: {
    vendors: string[]
    products: string[]
  }
  isEnabled: boolean
}

export function snapshotFromNotificationRule(rule: NotificationRuleApi): NotificationRuleBuilderSnapshot {
  const platform = (PLATFORM_TO_LABEL[rule.platform] ?? "CubeX") as NotificationPlatform
  const channels = (rule.channels ?? [])
    .map((channel) => BACKEND_TO_CHANNEL[channel] ?? channel)
    .filter((channel): channel is DeliveryMethod => channel === "In-App" || channel === "Email")

  const conditions = rule.cubeIntelConditions
  const adversaryCountries =
    conditions?.adversaryClaim?.countries ?? conditions?.countries ?? conditions?.country ?? []
  const adversaryIndustries =
    conditions?.adversaryClaim?.industries ?? conditions?.industries ?? conditions?.industry ?? []
  const adversaryRegions =
    conditions?.adversaryClaim?.regions ?? conditions?.regions ?? conditions?.region ?? []
  const adversaryTextTerms =
    conditions?.adversaryClaim?.textTerms ?? conditions?.textTerms ?? conditions?.terms ?? []
  const newsTextTerms = conditions?.news?.textTerms ?? []

  let organizationScope: string[] = []
  if (platform !== "CubeIntel") {
    organizationScope =
      rule.orgScopeType === "ALL"
        ? [ALL_ORGANIZATIONS_VALUE]
        : (rule.orgIds ?? []).map((id) => String(id))
  }

  return {
    platform,
    selectedEventIds: Object.fromEntries((rule.events ?? []).map((eventId) => [eventId, true])),
    organizationScope,
    deliveryMethods: {
      "In-App": channels.includes("In-App"),
      Email: channels.includes("Email"),
    },
    cubeIntelAdversaryConditions: {
      countries: adversaryCountries,
      industries: adversaryIndustries,
      regions: adversaryRegions,
    },
    cubeIntelAdversaryTermsInput: adversaryTextTerms.join("\n"),
    cubeIntelNewsTermsInput: newsTextTerms.join("\n"),
    cubeIntelCveConditions: {
      vendors: conditions?.cve?.vendors ?? [],
      products: conditions?.cve?.products ?? [],
    },
    isEnabled: rule.isEnabled,
  }
}

export function buildNotificationRulePayload(input: {
  platform: NotificationPlatform
  eventKeys: string[]
  organizationScope: string[]
  deliveryMethods: Record<DeliveryMethod, boolean>
  cubeIntelConditions?: CubeIntelNotificationConditions
  isEnabled: boolean
}): {
  platform: string
  orgScopeType?: string
  orgIds?: number[]
  events: string[]
  channels: string[]
  cubeIntelConditions?: CubeIntelNotificationConditions
  isEnabled: boolean
} {
  const requiresOrgScope = input.platform !== "CubeIntel"
  const isAllOrgs = requiresOrgScope && input.organizationScope.includes(ALL_ORGANIZATIONS_VALUE)
  const isCubeIntelCveRule =
    input.platform === "CubeIntel" && input.eventKeys.includes("CVE_WATCHLIST_NOTIFICATION")
  const orgIds =
    requiresOrgScope && !isAllOrgs
      ? input.organizationScope.map((id) => Number(id)).filter((n) => !Number.isNaN(n))
      : undefined

  return {
    platform: LABEL_TO_PLATFORM[input.platform],
    ...(requiresOrgScope
      ? { orgScopeType: isAllOrgs ? "ALL" : "SELECTED", orgIds }
      : isCubeIntelCveRule
        ? { orgScopeType: "ALL" }
        : {}),
    events: input.eventKeys,
    channels: (["In-App", "Email"] as const)
      .filter((method) => input.deliveryMethods[method])
      .map((method) => CHANNEL_TO_BACKEND[method]),
    cubeIntelConditions: input.platform === "CubeIntel" ? input.cubeIntelConditions : undefined,
    isEnabled: input.isEnabled,
  }
}
