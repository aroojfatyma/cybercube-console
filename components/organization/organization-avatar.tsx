"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import {
  getOrganizationAvatarVariantClass,
  getOrganizationDisplayName,
  getOrganizationInitials,
  getOrganizationLogoUrl,
  type OrganizationBrandFields,
} from "@/lib/organization-brand"

const sizeClasses = {
  xs: "h-7 w-7 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-base",
  xl: "h-20 w-20 text-xl",
} as const

type OrganizationAvatarProps = {
  organization: OrganizationBrandFields
  size?: keyof typeof sizeClasses
  className?: string
}

export function OrganizationAvatar({
  organization,
  size = "md",
  className,
}: OrganizationAvatarProps) {
  const name = getOrganizationDisplayName(organization)
  const logoUrl = getOrganizationLogoUrl(organization)

  return (
    <Avatar className={cn(sizeClasses[size], "shrink-0 border border-border/60", className)}>
      {logoUrl ? <AvatarImage src={logoUrl} alt={`${name} logo`} className="object-cover" /> : null}
      <AvatarFallback
        className={cn("font-semibold", getOrganizationAvatarVariantClass(name))}
      >
        {getOrganizationInitials(name)}
      </AvatarFallback>
    </Avatar>
  )
}
