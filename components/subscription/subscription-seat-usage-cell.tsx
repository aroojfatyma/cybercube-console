"use client"

import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"

function clampPercent(value: number) {
  return Math.min(100, Math.max(0, Math.round(value)))
}

type SubscriptionSeatUsageCellProps = {
  seatUsed?: number
  seatTotal?: number
  className?: string
}

export function SubscriptionSeatUsageCell({
  seatUsed = 0,
  seatTotal = 0,
  className,
}: SubscriptionSeatUsageCellProps) {
  const used = Math.max(0, seatUsed ?? 0)
  const total = Math.max(0, seatTotal ?? 0)
  const percent = total > 0 ? clampPercent((used / total) * 100) : 0
  const atCapacity = total > 0 && used >= total

  return (
    <div className={cn("min-w-[6.5rem] space-y-1.5", className)}>
      <p className="text-xs tabular-nums leading-snug sm:text-sm">
        <span className="font-semibold text-foreground">{used}</span>
        <span className="text-muted-foreground"> / </span>
        <span className="font-medium text-foreground">{total}</span>
        <span className="text-muted-foreground"> seats</span>
      </p>
      <Progress
        value={percent}
        className={cn(
          "h-1.5",
          atCapacity && "[&_[data-slot=progress-indicator]]:bg-amber-500",
        )}
      />
    </div>
  )
}
