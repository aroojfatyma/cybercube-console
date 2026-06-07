"use client"

import { PLATFORM_TO_LABEL } from "@/types/notification-center"
import { cn } from "@/lib/utils"

const PLATFORM_CHIP =
  "inline-flex h-6 items-center justify-center rounded-sm border px-2.5 text-[11px] font-medium leading-none whitespace-nowrap"

function platformChipStyles(platformBackend?: string): string {
  const key = String(platformBackend ?? "").toUpperCase()
  if (key === "CUBEX") {
    return "border-primary/30 bg-primary/10 text-primary"
  }
  if (key === "CUBESIGHT") {
    return "border-border/70 bg-muted/55 text-foreground"
  }
  if (key === "CUBEINTEL") {
    return "border-violet-500/25 bg-violet-500/10 text-violet-300"
  }
  return "border-border/70 bg-muted/40 text-muted-foreground"
}

type NotificationPlatformBadgeProps = {
  /** Backend enum (CUBEX) or display label (CubeX) */
  platform: string
  className?: string
}

export function NotificationPlatformBadge({ platform, className }: NotificationPlatformBadgeProps) {
  const label = PLATFORM_TO_LABEL[platform] ?? platform

  return (
    <span className={cn(PLATFORM_CHIP, platformChipStyles(platform), className)}>
      {label}
    </span>
  )
}
