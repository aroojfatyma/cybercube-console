"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

const labelMap: Record<string, string> = {
  "global-settings": "Settings",
  organizations: "Organizations",
  subscriptions: "Subscriptions",
  users: "Users",
  integrations: "Integrations",
  "api-documentation": "API Documentation",
  notifications: "Notification Center",
  tags: "Tag Inventory",
  audit: "Audit Logs",
}

export function GlobalSettingsBreadcrumb() {
  const pathname = usePathname()
  const segments = pathname.split("/").filter(Boolean)
  const section = segments[1]
  const sectionLabel = section ? labelMap[section] ?? section : "Profile"

  return (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs text-muted-foreground">
      <Link href="/" className="hover:text-foreground truncate">
        Home
      </Link>
      <span className="flex-shrink-0">→</span>
      <Link href="/global-settings" className="hover:text-foreground truncate">
        Settings
      </Link>
      {section && (
        <>
          <span className="flex-shrink-0">→</span>
          <span className="text-foreground truncate">{sectionLabel}</span>
        </>
      )}
    </div>
  )
}
