"use client"

import { Bell, Database } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { PlatformSwitcher } from "@/components/platform-switcher"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useOrganizations, ALL_ORGS_VALUE } from "@/hooks/use-organizations"
import { ProfileMenu } from "@/components/profile-menu"
import { HeaderHomeButton } from "@/components/header-home-button"

export function CubeIntelTopHeader() {
  const { organizations, selectedOrganization, selectedOrganizationId, selectOrganization } = useOrganizations()

  return (
    <>
      <header className="fixed left-0 right-0 top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card px-2 sm:px-4 md:left-64">
        {/* Left section - same fixed width as Cubesight so header doesn't shift */}
        <div className="flex w-[130px] min-w-[130px] items-center gap-2 flex-shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary flex-shrink-0">
            <Database className="h-4 w-4" />
          </div>
          <div className="leading-tight min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">CubeIntel</p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1 sm:gap-2 flex-shrink-0">
          <HeaderHomeButton />
          <PlatformSwitcher />
        </div>

        <div className="flex items-center justify-end gap-1 sm:gap-2 min-w-[220px] flex-shrink-0">
          <div className="hidden min-w-[220px] md:flex">
            <Select
              value={selectedOrganizationId ?? ALL_ORGS_VALUE}
              onValueChange={selectOrganization}
              disabled={organizations.length === 0}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Select organization">
                  {selectedOrganization?.name ?? "All organizations"}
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
              2
            </Badge>
          </Button>
          <ProfileMenu />
        </div>
      </header>
      <div className="h-14" />
    </>
  )
}
