"use client"

import { cn } from "@/lib/utils"

function subscriptionStatusStyles(status: string) {
  const normalized = status.trim().toLowerCase()

  if (normalized === "active") {
    return {
      badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
      dot: "bg-emerald-400",
    }
  }
  if (normalized === "draft") {
    return {
      badge: "border-border/80 bg-muted/50 text-muted-foreground",
      dot: "bg-muted-foreground",
    }
  }
  if (normalized === "poc") {
    return {
      badge: "border-primary/35 bg-primary/15 text-primary",
      dot: "bg-primary",
    }
  }
  if (normalized === "pending") {
    return {
      badge: "border-amber-500/30 bg-amber-500/10 text-amber-400",
      dot: "bg-amber-400",
    }
  }
  if (normalized === "expired") {
    return {
      badge: "border-destructive/30 bg-destructive/10 text-destructive",
      dot: "bg-destructive",
    }
  }
  if (normalized === "closed") {
    return {
      badge: "border-muted-foreground/25 bg-muted/35 text-muted-foreground",
      dot: "bg-muted-foreground/80",
    }
  }
  if (normalized === "suspended") {
    return {
      badge: "border-destructive/30 bg-destructive/10 text-destructive",
      dot: "bg-destructive",
    }
  }

  return {
    badge: "border-border bg-muted/40 text-muted-foreground",
    dot: "bg-muted-foreground",
  }
}

type SubscriptionStatusBadgeProps = {
  status?: string
  className?: string
}

export function SubscriptionStatusBadge({ status, className }: SubscriptionStatusBadgeProps) {
  const label = (status || "N/A").trim() || "N/A"
  const styles = subscriptionStatusStyles(label)

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-medium sm:text-xs",
        styles.badge,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", styles.dot)} aria-hidden />
      {label}
    </span>
  )
}
