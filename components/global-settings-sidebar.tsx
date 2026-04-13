"use client"

import { useEffect, useState, useMemo } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { useTheme } from "next-themes"
import { cn } from "@/lib/utils"
import { Globe2, PanelLeft, ShieldHalf, Menu } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useSidebarState } from "@/hooks/use-sidebar-state"
import { useIsMobile } from "@/components/ui/use-mobile"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { usePermissions } from "@/hooks/use-permissions"

const ALL_NAV_GROUPS: { label: string; items: { label: string; href: string; permissionKey?: "tag-inventory" | "audit-logs" }[] }[] = [
  {
    label: "General",
    items: [
      { label: "Profile", href: "/global-settings" },
      { label: "Organizations", href: "/global-settings/organizations" },
      { label: "Subscriptions", href: "/global-settings/subscriptions" },
    ],
  },
  {
    label: "Access Management",
    items: [
      { label: "Users", href: "/global-settings/users" },
    ],
  },
  {
    label: "Platform",
    items: [
      { label: "Notification Center", href: "/global-settings/notifications" },
      { label: "Tag Inventory", href: "/global-settings/tags", permissionKey: "tag-inventory" },
      { label: "Integrations", href: "/global-settings/integrations" },
      { label: "Audit Logs", href: "/global-settings/audit", permissionKey: "audit-logs" },
    ],
  },
]

const GlobalSettingsSidebarContent = ({ 
  pathname, 
  open, 
  onItemClick,
  navGroups,
}: { 
  pathname: string
  open: boolean
  onItemClick?: () => void
  navGroups: { label: string; items: { label: string; href: string }[] }[]
}) => {
  const { theme } = useTheme()
  return (
    <>
      <div className={cn(
        "relative flex h-[92px] items-center border-b border-sidebar-border",
        open ? "justify-start pl-4 pr-2" : "justify-center pl-3 pr-2"
      )}>
        <Image
          src={open ? "/cybercube-logo-console.svg" : "/cybercube-logo-icon.png"}
          alt="CyberCube"
          width={open ? 199 : 25}
          height={open ? 84 : 25}
          className={cn(
            "transition-all",
            open ? "h-12 w-auto opacity-100" : "h-7 w-7 opacity-90 mt-8"
          )}
          style={theme === "cyber-light" ? {
            filter: "invert(1) hue-rotate(180deg) saturate(0.8) brightness(0.9)",
          } : undefined}
          priority
        />
      </div>
      <nav className="flex-1 space-y-4 overflow-y-auto p-4 scrollbar-no-arrows">
        {navGroups.map((group) => (
          <div key={group.label} className="space-y-2">
            <p
              className={cn(
                "text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-opacity",
                open ? "opacity-100" : "sr-only",
              )}
            >
              {group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const isActive = pathname === item.href
                return (
                  <Link key={item.href} href={item.href} onClick={onItemClick}>
                    <Button
                      variant={isActive ? "secondary" : "ghost"}
                      className={cn(
                        "w-full text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                        open ? "justify-start" : "justify-center",
                        isActive && "bg-sidebar-accent text-sidebar-accent-foreground",
                      )}
                    >
                      {open ? (
                        <span className="transition-opacity">{item.label}</span>
                      ) : (
                        <span className="text-xs font-semibold text-muted-foreground">
                          {item.label
                            .split(" ")
                            .map((word) => word[0])
                            .join("")}
                        </span>
                      )}
                    </Button>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-sidebar-border p-4 text-xs text-muted-foreground">
        <div className={cn("flex items-center justify-between", open ? "" : "justify-center")}>
          <span className={cn("flex items-center gap-2", open ? "opacity-100" : "sr-only")}>
            <ShieldHalf className="h-4 w-4" />
          </span>
          <Globe2 className="h-4 w-4" />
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
  const { canSeeTagInventory, canSeeAuditLogs } = usePermissions()

  const navGroups = useMemo(() => {
    return ALL_NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.permissionKey === "tag-inventory") return canSeeTagInventory
        if (item.permissionKey === "audit-logs") return canSeeAuditLogs
        return true
      }),
    })).filter((group) => group.items.length > 0)
  }, [canSeeTagInventory, canSeeAuditLogs])

  // Close mobile sidebar when route changes
  useEffect(() => {
    if (isMobile) {
      setMobileOpen(false)
    }
  }, [pathname, isMobile])

  // On mobile, show a sheet/drawer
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
          <GlobalSettingsSidebarContent pathname={pathname} open={true} onItemClick={() => setMobileOpen(false)} navGroups={navGroups} />
        </SheetContent>
      </Sheet>
    )
  }

  // On desktop, show fixed sidebar
  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-30 hidden md:flex h-screen flex-col border-r border-border bg-sidebar transition-[width] duration-300",
        open ? "w-72" : "w-16",
      )}
    >
      <div className={cn(
        "relative flex h-[92px] items-center border-b border-sidebar-border",
        open ? "justify-start pl-4 pr-2" : "justify-center pl-3 pr-2"
      )}>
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
          className={cn(
            "transition-all",
            open ? "h-12 w-auto opacity-100" : "h-7 w-7 opacity-90 mt-8"
          )}
          style={theme === "cyber-light" ? {
            filter: "invert(1) hue-rotate(180deg) saturate(0.8) brightness(0.9)",
          } : undefined}
          priority
        />
      </div>
      <nav className="flex-1 space-y-4 overflow-y-auto p-4 scrollbar-no-arrows">
        {navGroups.map((group) => (
          <div key={group.label} className="space-y-2">
            <p
              className={cn(
                "text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-opacity",
                open ? "opacity-100" : "sr-only",
              )}
            >
              {group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const isActive = pathname === item.href
                return (
                  <Link key={item.href} href={item.href}>
                    <Button
                      variant={isActive ? "secondary" : "ghost"}
                      className={cn(
                        "w-full text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                        open ? "justify-start" : "justify-center",
                        isActive && "bg-sidebar-accent text-sidebar-accent-foreground",
                      )}
                    >
                      {open ? (
                        <span className="transition-opacity">{item.label}</span>
                      ) : (
                        <span className="text-xs font-semibold text-muted-foreground">
                          {item.label
                            .split(" ")
                            .map((word) => word[0])
                            .join("")}
                        </span>
                      )}
                    </Button>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-sidebar-border p-4 text-xs text-muted-foreground">
        <div className={cn("flex items-center justify-between", open ? "" : "justify-center")}>
          <span className={cn("flex items-center gap-2", open ? "opacity-100" : "sr-only")}>
            <ShieldHalf className="h-4 w-4" />
          </span>
          <Globe2 className="h-4 w-4" />
        </div>
      </div>
    </aside>
  )
}
