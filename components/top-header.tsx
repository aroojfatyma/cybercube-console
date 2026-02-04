"use client"

import { memo } from "react"
import { Bell, Eye } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { PlatformSwitcher } from "@/components/platform-switcher"
import { ProfileMenu } from "@/components/profile-menu"
import { HeaderHomeButton } from "@/components/header-home-button"
import { OrganizationMultiSelect } from "@/components/organization-multi-select"

export const TopHeader = memo(function TopHeader() {
  const { organizations, refetchOrganizations } = useOrganizations()
  const { selectedOrganizations, setSelectedOrganizations } = useCubeSightUI()

  return (
    <>
      <header className="fixed left-0 right-0 top-0 z-30 flex h-12 sm:h-14 items-center justify-between border-b border-border bg-card pl-10 pr-2 sm:pl-5 sm:pr-3 md:left-[var(--sidebar-offset,16rem)] md:pl-3 md:pr-4 lg:pl-4 transition-[left] duration-200 ease-out">
        {/* Left section - Logo/Brand (fixed width so header doesn't shift between platforms) */}
        <div className="flex w-[110px] min-w-[110px] sm:w-[130px] sm:min-w-[130px] items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-primary/15 text-primary flex-shrink-0">
            <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </div>
          <div className="leading-tight min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-foreground truncate">CubeSight</p>
          </div>
        </div>

        {/* Center section - Platform switcher */}
        <div className="flex items-center justify-center gap-1 sm:gap-2 flex-shrink-0">
          <HeaderHomeButton />
          <PlatformSwitcher />
        </div>

        {/* Right section - Actions */}
        <div className="flex items-center justify-end gap-1 sm:gap-2 min-w-0 flex-shrink-0 md:min-w-[140px] lg:min-w-[180px]">
          <div className="hidden md:flex min-w-0 flex-1 max-w-[160px] lg:max-w-[200px] xl:max-w-[240px]">
            <OrganizationMultiSelect
              organizations={organizations.map((org) => ({ id: org.id, name: org.name }))}
              selectedIds={selectedOrganizations}
              onChange={setSelectedOrganizations}
              onRefetch={refetchOrganizations}
            />
          </div>
          <Button variant="ghost" size="icon" className="relative h-8 w-8 flex-shrink-0">
            <Bell className="h-4 w-4" />
            <Badge className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-destructive p-0 text-[10px]">
              3
            </Badge>
          </Button>
          <ProfileMenu />
        </div>
      </header>
      <div className="h-12 sm:h-14" />
    </>
  )
})
