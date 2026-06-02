"use client"

import { cn } from "@/lib/utils"

/** Compact square-ish chips (rounded-sm, fixed height). */
const CHIP_BADGE =
  "inline-flex h-6 items-center justify-center rounded-sm border px-2.5 text-[11px] font-medium leading-none whitespace-nowrap"

function userTypeStyles(type?: string) {
  const normalized = String(type ?? "").trim().toLowerCase()
  if (!normalized || normalized === "n/a") {
    return "border-transparent bg-transparent text-muted-foreground"
  }
  if (normalized.includes("internal")) {
    return "border-border/70 bg-muted/55 text-foreground"
  }
  if (normalized.includes("client")) {
    return "border-sky-500/25 bg-sky-500/10 text-sky-300"
  }
  return "border-border/70 bg-muted/40 text-muted-foreground"
}

function userRoleStyles(role?: string) {
  const normalized = String(role ?? "").trim().toLowerCase()
  if (!normalized || normalized === "n/a") {
    return null
  }
  if (normalized.includes("super admin")) {
    return "border-primary/35 bg-primary/15 text-primary"
  }
  if (normalized.includes("admin")) {
    return "border-primary/30 bg-primary/10 text-primary"
  }
  if (normalized.includes("analyst") || normalized.includes("trainee")) {
    return "border-border/70 bg-muted/55 text-foreground"
  }
  if (normalized.includes("view")) {
    return "border-border/60 bg-muted/40 text-muted-foreground"
  }
  return "border-border/70 bg-muted/50 text-foreground"
}

function userStatusStyles(status?: string) {
  const normalized = String(status ?? "").trim().toLowerCase()
  if (!normalized || normalized === "n/a") {
    return "border-border/70 bg-muted/40 text-muted-foreground"
  }
  if (normalized === "active") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
  }
  if (normalized === "invited" || normalized === "pending") {
    return "border-primary/35 bg-primary/15 text-primary"
  }
  if (normalized === "suspended" || normalized === "deactivated" || normalized === "disabled") {
    return "border-destructive/30 bg-destructive/10 text-destructive"
  }
  if (normalized === "inactive") {
    return "border-amber-500/30 bg-amber-500/10 text-amber-400"
  }
  return "border-border/70 bg-muted/45 text-muted-foreground"
}

function formatLabel(value?: string) {
  const label = String(value ?? "").trim()
  return label || "N/A"
}

export function UserTypeBadge({ type, className }: { type?: string; className?: string }) {
  const label = formatLabel(type)
  const styles = userTypeStyles(label)
  const isPlain = styles.includes("bg-transparent")

  if (isPlain) {
    return <span className={cn("text-sm text-muted-foreground", className)}>{label}</span>
  }

  return <span className={cn(CHIP_BADGE, "min-w-[4.75rem]", styles, className)}>{label}</span>
}

export function UserRoleBadge({ role, className }: { role?: string; className?: string }) {
  const label = formatLabel(role)
  const styles = userRoleStyles(label)

  if (!styles) {
    return <span className={cn("text-sm text-muted-foreground", className)}>{label}</span>
  }

  return (
    <span className={cn(CHIP_BADGE, "min-w-[5.5rem]", styles, className)}>{label}</span>
  )
}

export function UserStatusBadge({ status, className }: { status?: string; className?: string }) {
  const label = formatLabel(status)
  return (
    <span className={cn(CHIP_BADGE, "min-w-[4.75rem]", userStatusStyles(label), className)}>
      {label}
    </span>
  )
}
