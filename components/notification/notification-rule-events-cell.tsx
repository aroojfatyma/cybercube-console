"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const DEFAULT_VISIBLE = 3
const COMPACT_VISIBLE = 2

type NotificationRuleEventsCellProps = {
  eventIds: string[]
  eventLabels: Map<string, string>
  compact?: boolean
  className?: string
}

export function NotificationRuleEventsCell({
  eventIds,
  eventLabels,
  compact = false,
  className,
}: NotificationRuleEventsCellProps) {
  const [expanded, setExpanded] = useState(false)
  const maxVisible = compact ? COMPACT_VISIBLE : DEFAULT_VISIBLE
  const hasOverflow = eventIds.length > maxVisible
  const visibleIds = expanded || !hasOverflow ? eventIds : eventIds.slice(0, maxVisible)
  const hiddenCount = Math.max(0, eventIds.length - maxVisible)

  if (eventIds.length === 0) {
    return <span className="text-xs text-muted-foreground">—</span>
  }

  return (
    <div className={cn("min-w-0 space-y-1", className)}>
      <div className="flex min-w-0 flex-wrap gap-1">
        {visibleIds.map((eventId) => {
          const label = eventLabels.get(eventId) ?? eventId
          return (
            <Badge
              key={eventId}
              variant="outline"
              className="max-w-full truncate font-normal text-[10px] sm:text-xs"
              title={label}
            >
              {label}
            </Badge>
          )
        })}
      </div>
      {hasOverflow ? (
        <Button
          type="button"
          variant="link"
          className="h-auto p-0 text-xs text-primary"
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? "Show less" : `Show more (${hiddenCount})`}
        </Button>
      ) : null}
    </div>
  )
}
