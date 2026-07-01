"use client"

import { Building2 } from "lucide-react"
import { OrganizationAvatar } from "@/components/organization/organization-avatar"
import type { OrganizationSwitchItem } from "@/components/organization-switch-dialog"
import { cn } from "@/lib/utils"

type OrganizationScopeAvatarsProps = {
  organizations: OrganizationSwitchItem[]
  overflowCount?: number
  size?: "xs" | "sm"
  className?: string
}

const overflowSizeClasses = {
  xs: "h-7 w-7 text-[10px]",
  sm: "h-8 w-8 text-[10px]",
} as const

export function OrganizationScopeAvatars({
  organizations,
  overflowCount = 0,
  size = "xs",
  className,
}: OrganizationScopeAvatarsProps) {
  if (organizations.length === 0) {
    return (
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full border border-border/60 bg-muted text-muted-foreground",
          overflowSizeClasses[size],
          className,
        )}
        aria-hidden
      >
        <Building2 className={size === "xs" ? "h-3.5 w-3.5" : "h-4 w-4"} />
      </span>
    )
  }

  return (
    <span className={cn("flex shrink-0 items-center", className)}>
      {organizations.map((org, index) => (
        <OrganizationAvatar
          key={org.id}
          organization={org}
          size={size}
          className={cn("ring-2 ring-card", index > 0 && "-ml-2.5")}
        />
      ))}
      {overflowCount > 0 && (
        <span
          className={cn(
            "flex shrink-0 items-center justify-center rounded-full border border-border bg-muted font-semibold text-muted-foreground ring-2 ring-card",
            overflowSizeClasses[size],
            organizations.length > 0 && "-ml-2.5",
          )}
          aria-label={`${overflowCount} more organizations`}
        >
          +{overflowCount}
        </span>
      )}
    </span>
  )
}
