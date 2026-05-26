"use client"

import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipTrigger } from "@/components/ui/tooltip"
import { SubscriptionTooltipContent } from "@/components/subscription/subscription-tooltip-content"
import {
  collectSubscriptionProductCodes,
  resolveSubscriptionProductDisplayNames,
} from "@/lib/subscription-product-catalog"
import { cn } from "@/lib/utils"

const MAX_VISIBLE_CHIPS = 2

type SubscriptionProductsCellProps = {
  subscription: {
    products?: string[]
    platformAccess?: string[]
    platforms?: string[]
    moduleAccesses?: Array<{ product?: string }>
  }
  maxVisible?: number
  className?: string
}

export function SubscriptionProductsCell({
  subscription,
  maxVisible = MAX_VISIBLE_CHIPS,
  className,
}: SubscriptionProductsCellProps) {
  const productNames = resolveSubscriptionProductDisplayNames(
    collectSubscriptionProductCodes(subscription),
  )

  if (productNames.length === 0) {
    return <span className="text-[10px] sm:text-xs text-muted-foreground">N/A</span>
  }

  const visible = productNames.slice(0, maxVisible)
  const hidden = productNames.slice(maxVisible)
  const overflowCount = hidden.length

  return (
    <div className={cn("flex flex-wrap items-center gap-1", className)}>
      {visible.map((name) => (
        <Badge key={name} variant="outline" className="text-[10px] sm:text-xs">
          {name}
        </Badge>
      ))}
      {overflowCount > 0 ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge
              variant="outline"
              className="cursor-default text-[10px] sm:text-xs text-muted-foreground"
            >
              +{overflowCount} more
            </Badge>
          </TooltipTrigger>
          <SubscriptionTooltipContent side="top" align="start" className="max-w-[14rem]">
            <ul className="space-y-1 text-xs">
              {hidden.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </SubscriptionTooltipContent>
        </Tooltip>
      ) : null}
    </div>
  )
}
