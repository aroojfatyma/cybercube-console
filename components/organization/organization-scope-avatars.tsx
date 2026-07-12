"use client"

import { Building2 } from "lucide-react"
import { OrganizationAvatar } from "@/components/organization/organization-avatar"
import type { OrganizationSwitchItem } from "@/components/organization-switch-dialog"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

type OrganizationScopeAvatarsProps = {
  organizations: OrganizationSwitchItem[]
  overflowCount?: number
  /** Full scoped list — used to show hidden organization names on +N hover */
  allOrganizations?: OrganizationSwitchItem[]
  size?: "xs" | "sm"
  className?: string
  /** Threats Hub only — keeps header/profile avatars without tooltips */
  showTooltips?: boolean
  tooltipClassName?: string
}

const overflowSizeClasses = {
  xs: "h-7 w-7 text-[10px]",
  sm: "h-8 w-8 text-[10px]",
} as const

const DEFAULT_TOOLTIP_CLASS =
  "border border-white/10 bg-[#141418] px-2.5 py-1.5 text-[11px] font-medium text-zinc-100 shadow-lg"

export function OrganizationScopeAvatars({
  organizations,
  overflowCount = 0,
  allOrganizations,
  size = "xs",
  className,
  showTooltips = false,
  tooltipClassName = DEFAULT_TOOLTIP_CLASS,
}: OrganizationScopeAvatarsProps) {
  const hiddenOrganizations =
    overflowCount > 0 && allOrganizations && allOrganizations.length > organizations.length
      ? allOrganizations.slice(organizations.length)
      : []

  const overflowTooltip =
    hiddenOrganizations.length > 0
      ? hiddenOrganizations.map((org) => org.name).join(", ")
      : overflowCount > 0
        ? `${overflowCount} more organizations`
        : ""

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
      {organizations.map((org, index) => {
        if (!showTooltips) {
          return (
            <OrganizationAvatar
              key={`org-scope-${org.id}-${index}`}
              organization={org}
              size={size}
              className={cn("ring-2 ring-card", index > 0 && "-ml-2.5")}
            />
          )
        }

        return (
          <Tooltip key={`org-scope-${org.id}-${index}`}>
            <TooltipTrigger asChild>
              <span
                className={cn("inline-flex shrink-0 cursor-default items-center", index > 0 && "-ml-2.5")}
                tabIndex={0}
              >
                <OrganizationAvatar
                  organization={org}
                  size={size}
                  className="ring-2 ring-card"
                />
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={8} showArrow={false} className={tooltipClassName}>
              {org.name}
            </TooltipContent>
          </Tooltip>
        )
      })}
      {overflowCount > 0 ? (
        showTooltips ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                className={cn(
                  "inline-flex shrink-0 cursor-default items-center justify-center rounded-full border border-border bg-muted font-semibold text-muted-foreground ring-2 ring-card",
                  overflowSizeClasses[size],
                  organizations.length > 0 && "-ml-2.5",
                )}
                tabIndex={0}
                aria-label={overflowTooltip}
              >
                +{overflowCount}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={8} showArrow={false} className={tooltipClassName}>
              {overflowTooltip}
            </TooltipContent>
          </Tooltip>
        ) : (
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
        )
      ) : null}
    </span>
  )
}
