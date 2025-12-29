"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

const labelMap: Record<string, string> = {
  "global-settings": "Global Settings",
  organizations: "Organizations",
  subscriptions: "Subscriptions",
  users: "Users",
  integrations: "Integrations",
  notifications: "Notification Center",
  tags: "Tag Inventory",
  audit: "Audit Logs",
}

export function GlobalSettingsBreadcrumb() {
  const pathname = usePathname()
  const segments = pathname.split("/").filter(Boolean)
  const section = segments[1]
  const sectionLabel = section ? labelMap[section] ?? section : "Overview"

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <Link href="/" className="hover:text-foreground">
        Home
      </Link>
      <span>→</span>
      <Link href="/global-settings" className="hover:text-foreground">
        Global Settings
      </Link>
      {section && (
        <>
          <span>→</span>
          <span className="text-foreground">{sectionLabel}</span>
        </>
      )}
    </div>
  )
}
