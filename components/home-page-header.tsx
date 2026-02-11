"use client"

import Link from "next/link"
import { Bell, SlidersHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ProfileMenu } from "@/components/profile-menu"

const NOTIFICATION_COUNT = 7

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
          <Link href="/global-settings" aria-label="Global Settings">
            <SlidersHorizontal className="h-4 w-4" />
          </Link>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-9 w-9 rounded-full text-muted-foreground hover:bg-accent/50 hover:text-foreground"
          aria-label={`${NOTIFICATION_COUNT} notifications`}
        >
          <Bell className="h-4 w-4" />
          <Badge
            className="absolute -right-0.5 -top-0.5 h-5 min-w-5 rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground"
            variant="secondary"
          >
            {NOTIFICATION_COUNT}
          </Badge>
        </Button>
        <ProfileMenu triggerVariant="full" />
      </div>
    </header>
  )
}
