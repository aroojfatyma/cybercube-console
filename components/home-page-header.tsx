"use client"

import Link from "next/link"
import { Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ProfileMenu } from "@/components/profile-menu"
import { NotificationInboxPopover } from "@/components/notification-inbox-popover"

export function HomePageHeader() {
  return (
    <header className="fixed left-0 right-0 top-0 z-30 flex h-14 items-center justify-end px-4 sm:px-6">
      <div className="flex items-center gap-1 sm:gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 rounded-full text-muted-foreground hover:bg-accent/50 hover:text-foreground"
          asChild
        >
          <Link href="/global-settings" aria-label="Settings">
            <Settings className="h-4 w-4" />
          </Link>
        </Button>
        <NotificationInboxPopover />
        <ProfileMenu triggerVariant="full" hideGlobalSettings />
      </div>
    </header>
  )
}
