"use client"

import { useEffect, useState, useMemo } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { useTheme } from "next-themes"
import { cn } from "@/lib/utils"
import type { LucideIcon } from "lucide-react"
import {
  Bell,
  Building2,
  ClipboardList,
  Globe2,
  Menu,
  PanelLeft,
  Plug,
  ShieldCheck,
  ShieldHalf,
  Tag,
  User,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useSidebarState } from "@/hooks/use-sidebar-state"
import { useIsMobile } from "@/components/ui/use-mobile"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { useSettingsRbac } from "@/hooks/use-settings-rbac"

type NavAccessKey =
  | "profile"
  | "organizations"
  | "subscriptions"
  | "users"
  | "notifications"
  | "takedown-monitor"
  | "tag-inventory"
  | "integrations"
  | "audit-logs"

interface GlobalSettingsNavItem {
  label: string
  href: string
  icon: LucideIcon
  accessKey: NavAccessKey
}

interface GlobalSettingsNavGroup {
  label: string
  items: GlobalSettingsNavItem[]
}

const ALL_NAV_GROUPS: GlobalSettingsNavGroup[] = [
  {
    label: "General",
    items: [
      { label: "Profile", href: "/global-settings", icon: User, accessKey: "profile" },
      { label: "Organizations", href: "/global-settings/organizations", icon: Building2, accessKey: "organizations" },
      { label: "Subscriptions", href: "/global-settings/subscriptions", icon: ShieldCheck, accessKey: "subscriptions" },
    ],
  },
  {
    label: "Access Management",
    items: [{ label: "Users", href: "/global-settings/users", icon: Users, accessKey: "users" }],
  },
  {
    label: "Platform",
    items: [
      { label: "Notification Center", href: "/global-settings/notifications", icon: Bell, accessKey: "notifications" },
      { label: "Takedown Monitor", href: "/global-settings/takedown-monitor", icon: ShieldHalf, accessKey: "takedown-monitor" },
      { label: "Tag Inventory", href: "/global-settings/tags", icon: Tag, accessKey: "tag-inventory" },
      { label: "Integrations", href: "/global-settings/integrations", icon: Plug, accessKey: "integrations" },
      { label: "Audit Logs", href: "/global-settings/audit", icon: ClipboardList, accessKey: "audit-logs" },
    ],
  },
]

function canAccessNavItem(accessKey: NavAccessKey, settings: ReturnType<typeof useSettingsRbac>) {
  switch (accessKey) {
    case "profile":
      return settings.canSeeProfile
    case "organizations":
      return settings.canSeeOrganizations
    case "subscriptions":
      return settings.canSeeSubscriptions
    case "users":
      return settings.canSeeUsers
    case "notifications":
      return settings.canSeeNotifications
    case "takedown-monitor":
      return settings.canSeeTakedownMonitor
    case "tag-inventory":
      return settings.canSeeTagInventory
    case "integrations":
      return settings.canSeeIntegrations
    case "audit-logs":
      return settings.canSeeAuditLogs
    default:
      return true
  }
}

function isNavItemActive(pathname: string, href: string) {
  const normalizedPath =
    pathname.endsWith("/") && pathname.length > 1 ? pathname.slice(0, -1) : pathname
  if (href === "/global-settings") return normalizedPath === href
  return normalizedPath === href || normalizedPath.startsWith(`${href}/`)
}

function GlobalSettingsNavLink({
  item,
  pathname,
  open,
  onItemClick,
}: {
  item: GlobalSettingsNavItem
  pathname: string
  open: boolean
  onItemClick?: () => void
}) {
  const Icon = item.icon
  const isActive = isNavItemActive(pathname, item.href)

  return (
    <Link key={item.href} href={item.href} onClick={onItemClick}>
      <Button
        variant="ghost"
        className={cn(
          "h-9 w-full gap-3 rounded-lg text-sidebar-foreground",
          open ? "justify-start px-3" : "justify-center px-0",
          isActive
            ? "bg-primary/15 font-medium text-primary shadow-none hover:bg-primary/15 hover:text-primary dark:bg-primary/20"
            : "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        )}
      >
        <Icon
          className={cn(
            "h-4 w-4 shrink-0",
            isActive ? "text-primary" : "text-muted-foreground",
          )}
          strokeWidth={1.75}
        />
        <span className={cn("truncate text-sm", open ? "opacity-100" : "sr-only")}>{item.label}</span>
      </Button>
    </Link>
  )
}

const GlobalSettingsSidebarContent = ({
  pathname,
  open,
  onItemClick,
  navGroups,
}: {
  pathname: string
  open: boolean
  onItemClick?: () => void
  navGroups: GlobalSettingsNavGroup[]
}) => {
  const { theme } = useTheme()
  return (
    <>
      <div
        className={cn(
          "relative flex h-[92px] items-center border-b border-sidebar-border",
          open ? "justify-start pl-4 pr-2" : "justify-center pl-3 pr-2",
        )}
      >
        <Image
          src={open ? "/cybercube-logo-console.svg" : "/cybercube-logo-icon.png"}
          alt="CyberCube"
          width={open ? 199 : 25}
          height={open ? 84 : 25}
          className={cn("transition-all", open ? "h-12 w-auto opacity-100" : "h-7 w-7 opacity-90 mt-8")}
          style={
            theme === "cyber-light"
              ? {
                  filter: "invert(1) hue-rotate(180deg) saturate(0.8) brightness(0.9)",
                }
              : undefined
          }
          priority
        />
      </div>
      <nav className="flex-1 space-y-4 overflow-y-auto p-4 scrollbar-no-arrows">
        {navGroups.map((group) => (
          <div key={group.label} className="space-y-2">
            <p
              className={cn(
                "px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-opacity",
                open ? "opacity-100" : "sr-only",
              )}
            >
              {group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => (
                <GlobalSettingsNavLink
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  open={open}
                  onItemClick={onItemClick}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-sidebar-border p-4 text-xs text-muted-foreground">
        <div className={cn("flex items-center justify-between", open ? "" : "justify-center")}>
          <span className={cn("flex items-center gap-2", open ? "opacity-100" : "sr-only")}>
            <ShieldHalf className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <Globe2 className="h-4 w-4" strokeWidth={1.75} />
        </div>
      </div>
    </>
  )
}

export function GlobalSettingsSidebar() {
  const pathname = usePathname()
  const { open, toggle } = useSidebarState({ expandedWidth: "18rem", collapsedWidth: "4rem" })
  const isMobile = useIsMobile()
  const [mobileOpen, setMobileOpen] = useState(false)
  const { theme } = useTheme()
  const settingsRbac = useSettingsRbac()

  const navGroups = useMemo(() => {
    if (settingsRbac.isLoading) {
      return ALL_NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter((i) => i.accessKey === "profile") }))
    }
    return ALL_NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => canAccessNavItem(item.accessKey, settingsRbac)),
    })).filter((group) => group.items.length > 0)
  }, [settingsRbac])

  useEffect(() => {
    if (isMobile) {
      setMobileOpen(false)
    }
  }, [pathname, isMobile])

  if (isMobile) {
    return (
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="fixed left-2 top-2 z-40 h-10 w-10 md:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-72 p-0 bg-sidebar border-sidebar-border">
          <GlobalSettingsSidebarContent
            pathname={pathname}
            open={true}
            onItemClick={() => setMobileOpen(false)}
            navGroups={navGroups}
          />
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-30 hidden md:flex h-screen flex-col border-r border-border bg-sidebar transition-[width] duration-300",
        open ? "w-72" : "w-16",
      )}
    >
      <div
        className={cn(
          "relative flex h-[92px] items-center border-b border-sidebar-border",
          open ? "justify-start pl-4 pr-2" : "justify-center pl-3 pr-2",
        )}
      >
        <Button
          variant="ghost"
          size="icon"
          className="absolute right-3 top-3 h-8 w-8 text-sidebar-foreground"
          onClick={toggle}
          aria-label={open ? "Collapse sidebar" : "Expand sidebar"}
        >
          <PanelLeft className={cn("h-4 w-4 transition", open ? "" : "-scale-x-100")} />
        </Button>
        <Image
          src={open ? "/cybercube-logo-console.svg" : "/cybercube-logo-icon.png"}
          alt="CyberCube"
          width={open ? 199 : 25}
          height={open ? 84 : 25}
          className={cn("transition-all", open ? "h-12 w-auto opacity-100" : "h-7 w-7 opacity-90 mt-8")}
          style={
            theme === "cyber-light"
              ? {
                  filter: "invert(1) hue-rotate(180deg) saturate(0.8) brightness(0.9)",
                }
              : undefined
          }
          priority
        />
      </div>
      <nav className="flex-1 space-y-4 overflow-y-auto p-4 scrollbar-no-arrows">
        {navGroups.map((group) => (
          <div key={group.label} className="space-y-2">
            <p
              className={cn(
                "px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-opacity",
                open ? "opacity-100" : "sr-only",
              )}
            >
              {group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => (
                <GlobalSettingsNavLink key={item.href} item={item} pathname={pathname} open={open} />
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-sidebar-border p-4 text-xs text-muted-foreground">
        <div className={cn("flex items-center justify-between", open ? "" : "justify-center")}>
          <span className={cn("flex items-center gap-2", open ? "opacity-100" : "sr-only")}>
            <ShieldHalf className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <Globe2 className="h-4 w-4" strokeWidth={1.75} />
        </div>
      </div>
    </aside>
  )
}
