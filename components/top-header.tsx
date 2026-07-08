"use client"

import { memo, useMemo } from "react"
import { Eye } from "lucide-react"
import { useOrganizations } from "@/hooks/use-organizations"
import { useCubeSightUI } from "@/hooks/use-cubesight-ui"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { isInternalStaffUserType } from "@/lib/internal-credit-billing"
import { PlatformSwitcher } from "@/components/platform-switcher"
import { ProfileMenu } from "@/components/profile-menu"
import { HeaderHomeButton } from "@/components/header-home-button"
import { NotificationInboxPopover } from "@/components/notification-inbox-popover"
import type { OrganizationSwitchItem } from "@/components/organization-switch-dialog"
import { toOrganizationSwitchItem } from "@/components/organization-switch-dialog"

export const TopHeader = memo(function TopHeader() {
  const { organizations, refetchOrganizations, isLoading: organizationsLoading } = useOrganizations()
  const { selectedOrganizations, setSelectedOrganizations } = useCubeSightUI()
  const { profile } = useCurrentUserProfile()
  const isInternalUser = isInternalStaffUserType(profile?.userType)

  const organizationSwitchItems = useMemo((): OrganizationSwitchItem[] => {
    return organizations
      .map((org) => toOrganizationSwitchItem(org))
      .filter((o): o is OrganizationSwitchItem => o != null)
  }, [organizations])

  const organizationSwitcher = useMemo(
    () => ({
      organizations: organizationSwitchItems,
      selectedIds: selectedOrganizations,
      onChange: setSelectedOrganizations,
      onRefetch: refetchOrganizations,
      isLoading: organizationsLoading,
      isInternalUser,
    }),
    [
      organizationSwitchItems,
      selectedOrganizations,
      setSelectedOrganizations,
      refetchOrganizations,
      organizationsLoading,
      isInternalUser,
    ],
  )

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
          <NotificationInboxPopover />
          <ProfileMenu organizationSwitcher={organizationSwitcher} />
        </div>
      </header>
      <div className="h-12 sm:h-14" />
    </>
  )
})
