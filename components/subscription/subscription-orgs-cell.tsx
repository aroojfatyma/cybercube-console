"use client"

import { OrganizationAvatar } from "@/components/organization/organization-avatar"
import { Tooltip, TooltipTrigger } from "@/components/ui/tooltip"
import { SubscriptionTooltipContent } from "@/components/subscription/subscription-tooltip-content"
import {
  getOrganizationDisplayName,
  type OrganizationBrandFields,
} from "@/lib/organization-brand"
import {
  getSubscriptionOrgCount,
  resolveSubscriptionLinkedOrgs,
  resolveSubscriptionOrgDisplayNames,
  type SubscriptionOrgRef,
} from "@/lib/subscription-linked-orgs"
import { cn } from "@/lib/utils"

const MAX_VISIBLE_AVATARS = 3

const SUBSCRIPTION_TOOLTIP_CLASS =
  "border border-border bg-popover text-popover-foreground shadow-md [&>svg]:fill-popover [&>svg]:bg-popover"

type SubscriptionOrgsCellProps = {
  subscription: {
    organizations?: SubscriptionOrgRef[]
    organization?: SubscriptionOrgRef
    orgs?: number | unknown[]
    orgNames?: string[]
  }
  orgCatalog?: OrganizationBrandFields[]
  className?: string
}

export function SubscriptionOrgsCell({
  subscription,
  orgCatalog = [],
  className,
}: SubscriptionOrgsCellProps) {
  const linkedOrgs = resolveSubscriptionLinkedOrgs(subscription, orgCatalog)
  const totalCount = getSubscriptionOrgCount(subscription, linkedOrgs)

  if (totalCount === 0 && linkedOrgs.length === 0) {
    return <span className="text-xs text-muted-foreground">N/A</span>
  }

  const visibleOrgs = linkedOrgs.slice(0, MAX_VISIBLE_AVATARS)
  const overflowCount = Math.max(0, totalCount - visibleOrgs.length)
  const tooltipLines = resolveSubscriptionOrgDisplayNames(subscription, orgCatalog)

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          className={cn("flex w-fit cursor-default items-center", className)}
        >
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
