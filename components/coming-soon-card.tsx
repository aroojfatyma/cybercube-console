"use client"

import { type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

interface ComingSoonCardProps {
  title: string
  description?: string
  icon: LucideIcon
  className?: string
  /** Status pill text (default: "Coming soon") */
  badgeText?: string
}

export function ComingSoonCard({
  title,
  description,
  icon: Icon,
  className,
  badgeText = "Coming soon",
}: ComingSoonCardProps) {
  return (
    <div
      className={cn(
        "flex min-h-full flex-1 flex-col items-center justify-center rounded-xl border border-border bg-card p-8 text-center shadow-sm",
        className,
      )}
    >
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 ring-4 ring-primary/5">
        <Icon className="h-8 w-8 text-primary" aria-hidden />
      </div>
      <h2 className="mb-2 text-xl font-semibold tracking-tight text-foreground">{title}</h2>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
        {description ?? "This module is coming soon. We're building something useful for you."}
      </p>
      <div className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
        </span>
        {badgeText}
      </div>
    </div>
  )
}
