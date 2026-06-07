"use client"

import { Badge } from "@/components/ui/badge"
import { SubscriptionTooltipContent } from "@/components/subscription/subscription-tooltip-content"
import { Tooltip, TooltipTrigger } from "@/components/ui/tooltip"
import {
  formatCubeIntelFilterValues,
  getCubeIntelConditionFilters,
} from "@/lib/notification-cubeintel-conditions"
import type { CubeIntelNotificationConditions } from "@/types/notification-center"
import { cn } from "@/lib/utils"

const MAX_VISIBLE_FILTERS = 2

type NotificationRuleCubeIntelConditionsProps = {
  conditions?: CubeIntelNotificationConditions
  className?: string
}

export function NotificationRuleCubeIntelConditions({
  conditions,
  className,
}: NotificationRuleCubeIntelConditionsProps) {
  const filters = getCubeIntelConditionFilters(conditions)
  if (filters.length === 0) return null

  const visible = filters.slice(0, MAX_VISIBLE_FILTERS)
  const hiddenCount = Math.max(0, filters.length - visible.length)

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className={cn("mt-1 flex min-w-0 max-w-full flex-wrap gap-1", className)}>
          {visible.map((filter) => (
            <Badge
              key={filter.id}
              variant="outline"
              className="max-w-full truncate font-normal text-[10px]"
              title={`${filter.label}: ${filter.values.join(", ")}`}
            >
              {filter.label}: {formatCubeIntelFilterValues(filter.values)}
            </Badge>
          ))}
          {hiddenCount > 0 ? (
            <Badge variant="outline" className="font-normal text-[10px] text-muted-foreground">
              +{hiddenCount}
            </Badge>
          ) : null}
        </div>
      </TooltipTrigger>
      <SubscriptionTooltipContent side="top" align="start" className="max-w-[20rem]">
        <ul className="space-y-1.5 text-xs">
          {filters.map((filter) => (
            <li key={filter.id} className="leading-snug">
              <span className="font-medium text-foreground">{filter.label}: </span>
              <span className="text-muted-foreground">{filter.values.join(", ")}</span>
            </li>
          ))}
        </ul>
      </SubscriptionTooltipContent>
    </Tooltip>
  )
}
