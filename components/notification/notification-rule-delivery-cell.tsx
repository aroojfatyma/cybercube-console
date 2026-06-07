"use client"

import { Mail, Smartphone } from "lucide-react"
import type { DeliveryMethod } from "@/types/notification-center"
import { cn } from "@/lib/utils"

type NotificationRuleDeliveryCellProps = {
  channels: DeliveryMethod[]
  className?: string
}

export function NotificationRuleDeliveryCell({
  channels,
  className,
}: NotificationRuleDeliveryCellProps) {
  if (channels.length === 0) {
    return <span className="text-[10px] text-muted-foreground sm:text-xs">—</span>
  }

  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      {channels.map((channel) => (
        <span
          key={channel}
          className="inline-flex min-w-0 max-w-full items-center gap-1 text-[10px] text-muted-foreground sm:text-xs"
          title={channel}
        >
          {channel === "In-App" ? (
            <Smartphone className="h-3 w-3 shrink-0" aria-hidden />
          ) : (
            <Mail className="h-3 w-3 shrink-0" aria-hidden />
          )}
          <span className="truncate">{channel}</span>
        </span>
      ))}
    </div>
  )
}
