"use client"

import type { ComponentProps } from "react"
import { TooltipContent } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

type SubscriptionTooltipContentProps = ComponentProps<typeof TooltipContent>

/**
 * Dark popover tooltip with purple border and a small chevron (replaces Radix diamond arrow).
 */
export function SubscriptionTooltipContent({
  className,
  sideOffset = 8,
  children,
  ...props
}: SubscriptionTooltipContentProps) {
  return (
    <TooltipContent
      showArrow={false}
      sideOffset={sideOffset}
      className={cn(
        "relative w-fit overflow-visible rounded-lg border border-primary/50 bg-popover px-3 py-2.5 text-xs text-popover-foreground shadow-lg shadow-primary/20",
        "data-[side=top]:after:pointer-events-none data-[side=top]:after:absolute data-[side=top]:after:bottom-[-5px] data-[side=top]:after:left-1/2 data-[side=top]:after:z-10 data-[side=top]:after:size-2.5 data-[side=top]:after:-translate-x-1/2 data-[side=top]:after:rotate-45 data-[side=top]:after:border-r data-[side=top]:after:border-b data-[side=top]:after:border-primary/50 data-[side=top]:after:bg-popover data-[side=top]:after:content-['']",
        "data-[side=bottom]:after:pointer-events-none data-[side=bottom]:after:absolute data-[side=bottom]:after:top-[-5px] data-[side=bottom]:after:left-1/2 data-[side=bottom]:after:z-10 data-[side=bottom]:after:size-2.5 data-[side=bottom]:after:-translate-x-1/2 data-[side=bottom]:after:rotate-45 data-[side=bottom]:after:border-l data-[side=bottom]:after:border-t data-[side=bottom]:after:border-primary/50 data-[side=bottom]:after:bg-popover data-[side=bottom]:after:content-['']",
        "data-[side=left]:after:pointer-events-none data-[side=left]:after:absolute data-[side=left]:after:right-[-5px] data-[side=left]:after:top-1/2 data-[side=left]:after:z-10 data-[side=left]:after:size-2.5 data-[side=left]:after:-translate-y-1/2 data-[side=left]:after:rotate-45 data-[side=left]:after:border-t data-[side=left]:after:border-r data-[side=left]:after:border-primary/50 data-[side=left]:after:bg-popover data-[side=left]:after:content-['']",
        "data-[side=right]:after:pointer-events-none data-[side=right]:after:absolute data-[side=right]:after:left-[-5px] data-[side=right]:after:top-1/2 data-[side=right]:after:z-10 data-[side=right]:after:size-2.5 data-[side=right]:after:-translate-y-1/2 data-[side=right]:after:rotate-45 data-[side=right]:after:border-b data-[side=right]:after:border-l data-[side=right]:after:border-primary/50 data-[side=right]:after:bg-popover data-[side=right]:after:content-['']",
        className,
      )}
      {...props}
    >
      {children}
    </TooltipContent>
  )
}
