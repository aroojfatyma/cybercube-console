"use client"

import { Shield } from "lucide-react"
import { PlatformSwitcher } from "@/components/platform-switcher"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { OrganizationMultiSelect } from "@/components/organization-multi-select"
import { ProfileMenu } from "@/components/profile-menu"
import { HeaderHomeButton } from "@/components/header-home-button"
import { NotificationInboxPopover } from "@/components/notification-inbox-popover"

export function CubeXTopHeader() {
  const { organizations, refetchOrganizations } = useOrganizations()
  const { selectedOrganizations, setSelectedOrganizations } = useThreatHubUI()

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
          <div className="hidden min-w-[220px] md:flex">
            <OrganizationMultiSelect
              organizations={organizations
                .map((org) => ({
                  id: org.numericId ?? Number(org.id),
                  name: org.name,
                }))
                .filter((o) => Number.isFinite(o.id))}
              selectedIds={selectedOrganizations}
              onChange={setSelectedOrganizations}
              onRefetch={refetchOrganizations}
            />
          </div>
          <NotificationInboxPopover />
          <ProfileMenu />
        </div>
      </header>
      <div className="h-14" />
    </>
  )
}
