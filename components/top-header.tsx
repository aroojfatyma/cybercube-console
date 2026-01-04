"use client"

import { memo, useMemo } from "react"
import { Bell, Eye } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useOrganizations, ALL_ORGS_VALUE } from "@/hooks/use-organizations"
import { PlatformSwitcher } from "@/components/platform-switcher"
import { ProfileMenu } from "@/components/profile-menu"
import { HeaderHomeButton } from "@/components/header-home-button"

export const TopHeader = memo(function TopHeader() {
  const { organizations, selectedOrganization, selectedOrganizationId, selectOrganization } = useOrganizations()

  const selectValue = useMemo(
    () => selectedOrganizationId ?? ALL_ORGS_VALUE,
    [selectedOrganizationId],
  )

  const displayName = useMemo(
    () => selectedOrganization?.name ?? "All organizations",
    [selectedOrganization?.name],
  )

  return (
    <>
      <header className="fixed left-0 right-0 top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card px-2 sm:px-4 md:left-64">
        {/* Left section - Logo/Brand */}
        <div className="flex items-center gap-2 min-w-0 flex-shrink-0">
          <div className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary flex-shrink-0">
            <Eye className="h-4 w-4" />
          </div>
          <div className="leading-tight min-w-0">
            <p className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground hidden sm:block">CyberCube</p>
            <p className="text-xs sm:text-sm font-semibold text-foreground truncate">CubeSight</p>
          </div>
        </div>

        {/* Center section - Platform switcher */}
        <div className="flex items-center justify-center gap-1 sm:gap-2 flex-shrink-0">
          <HeaderHomeButton />
          <PlatformSwitcher />
        </div>

        {/* Right section - Actions */}
        <div className="flex items-center justify-end gap-1 sm:gap-2 min-w-0 flex-shrink-0">
          <div className="hidden lg:flex min-w-[160px]">
            <Select
              value={selectValue}
              onValueChange={selectOrganization}
              disabled={organizations.length === 0}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Select organization">
                  {displayName}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_ORGS_VALUE}>All organizations</SelectItem>
                {organizations.map((org) => (
                  <SelectItem key={org.id} value={org.id}>
                    {org.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button variant="ghost" size="icon" className="relative h-8 w-8 flex-shrink-0">
            <Bell className="h-4 w-4" />
            <Badge className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-destructive p-0 text-[10px]">
              3
            </Badge>
          </Button>
          <ProfileMenu initials="CS" />
        </div>
      </header>
      <div className="h-14" />
    </>
  )
})
