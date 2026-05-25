"use client"

import { forwardRef, type ComponentProps } from "react"
import type { LucideIcon } from "lucide-react"
import { ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function formatOrganizationFilterValue(
  selected: string[],
  allLabel: string,
): string {
  if (selected.length === 0) return allLabel
  if (selected.length === 1) return selected[0]
  return `${selected.length} selected`
}

type OrganizationFilterFieldTriggerProps = ComponentProps<typeof Button> & {
  label: string
  value: string
  icon: LucideIcon
  compact?: boolean
}

export const OrganizationFilterFieldTrigger = forwardRef<
  HTMLButtonElement,
  OrganizationFilterFieldTriggerProps
>(function OrganizationFilterFieldTrigger(
  { label, value, icon: Icon, compact = false, className, ...props },
  ref,
) {
  return (
    <Button
      ref={ref}
      type="button"
      variant="outline"
      className={cn(
        "h-auto w-full justify-between rounded-lg border-border bg-card/40 font-normal shadow-none hover:bg-muted/50",
        compact
          ? "h-10 gap-1 px-2 py-1.5"
          : "min-h-[3.25rem] gap-2 px-3 py-2",
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          "flex min-w-0 items-center text-left",
          compact ? "gap-1.5" : "gap-2.5",
        )}
      >
        <Icon
          className={cn(
            "shrink-0 text-muted-foreground",
            compact ? "h-3.5 w-3.5" : "h-4 w-4",
          )}
          strokeWidth={1.75}
        />
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "leading-tight text-muted-foreground",
              compact ? "truncate text-[10px]" : "text-[11px]",
            )}
          >
            {label}
          </p>
          <p
            className={cn(
              "truncate font-medium leading-snug text-foreground",
              compact ? "text-xs" : "text-sm",
            )}
          >
            {value}
          </p>
        </div>
      </div>
      <ChevronDown
        className={cn(
          "shrink-0 text-muted-foreground/80",
          compact ? "h-3.5 w-3.5" : "h-4 w-4",
        )}
      />
    </Button>
  )
})
OrganizationFilterFieldTrigger.displayName = "OrganizationFilterFieldTrigger"
