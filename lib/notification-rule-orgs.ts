import {
  getOrganizationDisplayName,
  type OrganizationBrandFields,
} from "@/lib/organization-brand"
import type { NotificationRuleApi } from "@/types/notification-center"

export type NotificationRuleOrgRef = OrganizationBrandFields & { id?: number }

function resolveOrgRefsFromIds(
  ids: number[],
  catalog: NotificationRuleOrgRef[],
): NotificationRuleOrgRef[] {
  return ids.map((id) => {
    const match = catalog.find((org) => org.id === id)
    return match ?? { id, brandName: `Organization #${id}` }
  })
}

export function resolveNotificationRuleLinkedOrgs(
  rule: Pick<NotificationRuleApi, "platform" | "orgScopeType" | "orgIds">,
  catalog: NotificationRuleOrgRef[] = [],
  accessibleOrgIds?: number[],
): NotificationRuleOrgRef[] {
  if (rule.platform === "CUBEINTEL") return []

  if (rule.orgScopeType === "ALL") {
    const ids = accessibleOrgIds ?? catalog.map((o) => o.id).filter((id): id is number => id != null)
    return resolveOrgRefsFromIds(ids, catalog)
  }

  const orgIds = rule.orgIds ?? []
  if (orgIds.length === 0) return []

  return resolveOrgRefsFromIds(orgIds, catalog)
}

export function getNotificationRuleOrgCount(
  rule: Pick<NotificationRuleApi, "platform" | "orgScopeType" | "orgIds">,
  linkedOrgs: NotificationRuleOrgRef[],
  accessibleOrgCount?: number,
): number {
  if (rule.platform === "CUBEINTEL") return 0
  if (rule.orgScopeType === "ALL") {
    return accessibleOrgCount ?? linkedOrgs.length
  }
  return rule.orgIds?.length ?? linkedOrgs.length
}

export function isNotificationRuleAllOrganizations(
  rule: Pick<NotificationRuleApi, "platform" | "orgScopeType" | "orgIds">,
  accessibleOrgCount = 0,
): boolean {
  if (rule.platform === "CUBEINTEL") return false
  if (rule.orgScopeType === "ALL") return true
  const selectedCount = rule.orgIds?.length ?? 0
  return accessibleOrgCount > 0 && selectedCount >= accessibleOrgCount
}

export function resolveNotificationRuleOrgTooltipLines(
  rule: Pick<NotificationRuleApi, "platform" | "orgScopeType" | "orgIds">,
  catalog: NotificationRuleOrgRef[] = [],
  accessibleOrgIds?: number[],
): string[] {
  if (rule.platform === "CUBEINTEL") return []

  const accessibleCount = accessibleOrgIds?.length ?? 0
  if (isNotificationRuleAllOrganizations(rule, accessibleCount)) {
    return ["All Organizations"]
  }

  const linked = resolveNotificationRuleLinkedOrgs(rule, catalog, accessibleOrgIds)
  return linked.map((org) => getOrganizationDisplayName(org))
}
