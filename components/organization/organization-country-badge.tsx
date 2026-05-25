"use client"

import { Badge } from "@/components/ui/badge"
import { CountryFlag } from "@/components/organization/country-flag"
import { cn } from "@/lib/utils"

type OrganizationCountryBadgeProps = {
  country: string
  className?: string
}

export function OrganizationCountryBadge({ country, className }: OrganizationCountryBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn("inline-flex items-center gap-1.5 text-xs whitespace-normal", className)}
    >
      <CountryFlag country={country} size="sm" />
      <span>{country}</span>
    </Badge>
  )
}
