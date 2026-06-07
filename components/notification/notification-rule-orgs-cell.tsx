"use client"

import { OrganizationAvatar } from "@/components/organization/organization-avatar"
import { SubscriptionTooltipContent } from "@/components/subscription/subscription-tooltip-content"
import { Tooltip, TooltipTrigger } from "@/components/ui/tooltip"
import {
  getNotificationRuleOrgCount,
  resolveNotificationRuleLinkedOrgs,
  resolveNotificationRuleOrgTooltipLines,
  type NotificationRuleOrgRef,
} from "@/lib/notification-rule-orgs"
import {
  getOrganizationDisplayName,
} from "@/lib/organization-brand"
import type { NotificationRuleApi } from "@/types/notification-center"
import { cn } from "@/lib/utils"

const MAX_VISIBLE_AVATARS = 3

type NotificationRuleOrgsCellProps = {
  rule: Pick<NotificationRuleApi, "platform" | "orgScopeType" | "orgIds">
  orgCatalog?: NotificationRuleOrgRef[]
  accessibleOrgIds?: number[]
  className?: string
}

export function NotificationRuleOrgsCell({
  rule,
  orgCatalog = [],
  accessibleOrgIds = [],
  className,
}: NotificationRuleOrgsCellProps) {
  if (rule.platform === "CUBEINTEL") {
    return <span className="text-xs text-muted-foreground">Not org-scoped</span>
  }

  const accessibleCount = accessibleOrgIds.length
  const linkedOrgs = resolveNotificationRuleLinkedOrgs(rule, orgCatalog, accessibleOrgIds)
  const totalCount = getNotificationRuleOrgCount(rule, linkedOrgs, accessibleCount)
  const tooltipLines = resolveNotificationRuleOrgTooltipLines(rule, orgCatalog, accessibleOrgIds)

  if (totalCount === 0 && linkedOrgs.length === 0) {
    return <span className="text-xs text-muted-foreground">—</span>
  }

  const visibleOrgs = linkedOrgs.slice(0, MAX_VISIBLE_AVATARS)
  const overflowCount = Math.max(0, totalCount - visibleOrgs.length)

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className={cn("flex w-fit cursor-default items-center", className)}>
          <div className="flex shrink-0 items-center">
            {visibleOrgs.length > 0 ? (
              visibleOrgs.map((org, index) => (
                <OrganizationAvatar
                  key={org.id ?? `${getOrganizationDisplayName(org)}-${index}`}
                  organization={org}
                  size="sm"
                  className={cn("ring-2 ring-card", index > 0 && "-ml-2.5")}
                />
              ))
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-muted text-[10px] font-semibold text-muted-foreground">
                {totalCount}
              </div>
            )}
            {overflowCount > 0 && (
              <div
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-[10px] font-semibold text-muted-foreground ring-2 ring-card",
                  visibleOrgs.length > 0 && "-ml-2.5",
                )}
              >
                +{overflowCount}
              </div>
            )}
          </div>
        </div>
      </TooltipTrigger>
      <SubscriptionTooltipContent side="top" align="start" className="max-w-[20rem]">
        {tooltipLines.length > 0 ? (
          <ul className="space-y-1 text-xs">
            {tooltipLines.map((line, index) => (
              <li key={`${line}-${index}`} className="leading-snug">
                {line}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs">
            {totalCount} organization{totalCount === 1 ? "" : "s"}
          </p>
        )}
      </SubscriptionTooltipContent>
    </Tooltip>
  )
}
