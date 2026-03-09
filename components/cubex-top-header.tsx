"use client"

import Link from "next/link"
import { Bell, Shield } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PlatformSwitcher } from "@/components/platform-switcher"
import { useOrganizations } from "@/hooks/use-organizations"
import { useThreatHubUI } from "@/hooks/use-threat-hub-ui"
import { OrganizationMultiSelect } from "@/components/organization-multi-select"
import { ProfileMenu } from "@/components/profile-menu"
import { HeaderHomeButton } from "@/components/header-home-button"
import { useSelector } from "react-redux"
import type { RootState } from "@/store"

export function CubeXTopHeader() {
  const { organizations, refetchOrganizations } = useOrganizations()
  const { selectedOrganizations, setSelectedOrganizations } = useThreatHubUI()
  const unreadCount = useSelector((s: RootState) => s.notifications?.unreadCount ?? 0)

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
              organizations={organizations.map((org) => ({ id: org.id, name: org.name }))}
              selectedIds={selectedOrganizations}
              onChange={setSelectedOrganizations}
              onRefetch={refetchOrganizations}
            />
          </div>
          <Button variant="ghost" size="icon" className="relative h-8 w-8 shrink-0" asChild>
            <Link href="/global-settings/notifications" aria-label={`${unreadCount} notifications`}>
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>
          </Button>
          <ProfileMenu />
        </div>
      </header>
      <div className="h-14" />
    </>
  )
}
