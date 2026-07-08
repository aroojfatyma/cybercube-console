"use client"

import { useMemo } from "react"
import { Shield } from "lucide-react"
import { PlatformSwitcher } from "@/components/platform-switcher"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { useCurrentUserProfile } from "@/hooks/use-current-user-profile"
import { isInternalStaffUserType } from "@/lib/internal-credit-billing"
import { ProfileMenu } from "@/components/profile-menu"
import { HeaderHomeButton } from "@/components/header-home-button"
import { NotificationInboxPopover } from "@/components/notification-inbox-popover"
import type { OrganizationSwitchItem } from "@/components/organization-switch-dialog"
import { toOrganizationSwitchItem } from "@/components/organization-switch-dialog"

export function CubeXTopHeader() {
  const { organizations, refetchOrganizations, isLoading: organizationsLoading } = useOrganizations()
  const { selectedOrganizations, setSelectedOrganizations } = useThreatHubUI()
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
      <header className="fixed left-0 right-0 top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card px-2 sm:px-4 md:left-64">
        {/* Left section - same fixed width as Cubesight so header doesn't shift */}
        <div className="flex w-[130px] min-w-[130px] items-center gap-2 shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary shrink-0">
            <Shield className="h-4 w-4" />
          </div>
          <div className="leading-tight min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">CubeX</p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1 sm:gap-2 shrink-0">
          <HeaderHomeButton />
          <PlatformSwitcher />
        </div>

        <div className="flex items-center justify-end gap-1 sm:gap-2 min-w-[220px] shrink-0">
          <NotificationInboxPopover />
          <ProfileMenu organizationSwitcher={organizationSwitcher} />
        </div>
      </header>
      <div className="h-14" />
    </>
  )
}
