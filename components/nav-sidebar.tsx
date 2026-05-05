"use client"

import { memo, useEffect, useState, useMemo, type ComponentType } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTheme } from "next-themes"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  Server,
  Cpu,
  AlertTriangle,
  LineChart,
  ClipboardCheck,
  Activity,
  Globe2,
  Eye,
  TrendingUp,
  ShieldCheck,
  ShieldAlert,
  FileBarChart,
  FileText,
  PanelLeft,
  Menu,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useSidebarState } from "@/hooks/use-sidebar-state"
import { useIsMobile } from "@/components/ui/use-mobile"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { useAuth } from "@/contexts/auth-context"
import { usePermissions } from "@/hooks/use-permissions"
import { useSubscriptionModuleAccess, isModuleAllowed } from "@/hooks/use-subscription-module-access"

// Utility function to calculate user initials
function getUserInitials(user: any | null): string {
  if (!user) return "U"
  
  // Try first_name and last_name first (may exist in stored user data even if not in type)
  const firstName = (user as any).first_name
  const lastName = (user as any).last_name
  
  if (firstName && lastName) {
    return `${firstName[0]}${lastName[0]}`.toUpperCase()
  }
  if (firstName) {
    return firstName.substring(0, 2).toUpperCase()
  }
  if (lastName) {
    return lastName.substring(0, 2).toUpperCase()
  }
  
  // Fallback to username or email
  const name = user.username || user.email || ""
  if (name.includes("@")) {
    // Email: use first letter before @
    return name[0].toUpperCase()
  }
  if (name.length >= 2) {
    return name.substring(0, 2).toUpperCase()
  }
  return name.toUpperCase() || "U"
}

const EASM_PRODUCT = "EASM" as const

/** Module keys that show "Soon" for client users only (TPRM uses subscription module `vendor_risk` instead) */
const SOON_MODULE_KEYS = new Set([
  "technologies",
  "remediation",
  "uptime_monitoring",
  "dns_monitoring",
  "defacement_monitoring",
  "emerging_risks",
  "compliance",
  "risk_reports",
])

type NavItem = {
  icon: ComponentType<{ className?: string }>
  label: string
  href: string
  moduleKey: string
  badge?: number
}

const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: "Dashboard",
    items: [
      { icon: LayoutDashboard, label: "Dashboard", href: "/cubesight/dashboard", moduleKey: "dashboard" },
    ],
  },
  {
    title: "Attack Surface",
    items: [
      { icon: Server, label: "Assets", href: "/cubesight/assets", moduleKey: "assets" },
      { icon: Cpu, label: "Technologies", href: "/cubesight/technologies", moduleKey: "technologies" },
    ],
  },
  {
    title: "Risk & Exposure",
    items: [
      { icon: AlertTriangle, label: "Findings", href: "/cubesight/findings", moduleKey: "issues" },
      { icon: LineChart, label: "Risk Profile", href: "/cubesight/risk-profile", moduleKey: "risk_profile" },
      { icon: ClipboardCheck, label: "Remediation", href: "/cubesight/remediation", moduleKey: "remediation" },
    ],
  },
  {
    title: "Exposure Monitoring",
    items: [
      { icon: Activity, label: "Uptime Monitoring", href: "/cubesight/uptime-monitoring", moduleKey: "uptime_monitoring" },
      { icon: Globe2, label: "DNS Monitoring", href: "/cubesight/dns-monitoring", moduleKey: "dns_monitoring" },
      { icon: Eye, label: "Defacement Monitoring", href: "/cubesight/defacement-monitoring", moduleKey: "defacement_monitoring" },
      { icon: TrendingUp, label: "Emerging Risks", href: "/cubesight/emerging-risks", moduleKey: "emerging_risks" },
    ],
  },
  {
    title: "Governance",
    items: [
      { icon: ShieldAlert, label: "TPRM", href: "/cubesight/vendor-risk", moduleKey: "vendor_risk" },
      { icon: ShieldCheck, label: "Compliance", href: "/cubesight/compliance", moduleKey: "compliance" },
      { icon: FileBarChart, label: "Risk Reports", href: "/cubesight/risk-reports", moduleKey: "risk_reports" },
    ],
  },
  {
    title: "Reporting",
    items: [
      { icon: FileText, label: "Reporting", href: "/cubesight/reporting", moduleKey: "reporting" },
    ],
  },
]

const SidebarContent = memo(function SidebarContent({ 
  pathname, 
  open, 
  onItemClick,
  showToggle = false,
  onToggle
}: { 
  pathname: string
  open: boolean
  onItemClick?: () => void
  showToggle?: boolean
  onToggle?: () => void
}) {
  const { user } = useAuth()
  const { theme } = useTheme()
  const { isInternal } = usePermissions()
  const { allowedByProduct } = useSubscriptionModuleAccess()
  
  const userInitials = useMemo(() => getUserInitials(user), [user])
  const userDisplayName = useMemo(() => {
    if (!user) return "User"
    const firstName = (user as any).first_name
    const lastName = (user as any).last_name
    
    if (firstName && lastName) {
      return `${firstName} ${lastName}`
    }
    if (firstName) {
      return firstName
    }
    if (lastName) {
      return lastName
    }
    return user.username || user.email?.split("@")[0] || "User"
  }, [user])
  
  const userEmail = useMemo(() => {
    return user?.email || ""
  }, [user])
  
  const userRole = useMemo(() => {
    const role = user?.role || "User"
    // Capitalize first letter
    return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase()
  }, [user])
  return (
    <>
      {/* Header */}
      <div className={cn(
        "relative flex h-[92px] items-center border-b border-sidebar-border",
        open ? "justify-start pl-4 pr-2" : "justify-center pl-3 pr-2"
      )}>
        {showToggle && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-3 top-3 h-8 w-8 text-sidebar-foreground shrink-0 touch-manipulation"
            onClick={onToggle}
            aria-label={open ? "Collapse sidebar" : "Expand sidebar"}
          >
            <PanelLeft className={cn("h-4 w-4 transition-transform duration-200", open ? "" : "-scale-x-100")} />
          </Button>
        )}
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

      {/* Navigation */}
      <nav className="flex-1 space-y-6 overflow-y-auto p-4 scrollbar-no-arrows">
        {navGroups
          .filter((group) =>
            group.items.some(
              (item) =>
                isInternal ||
                SOON_MODULE_KEYS.has(item.moduleKey) ||
                isModuleAllowed(allowedByProduct, EASM_PRODUCT, item.moduleKey ?? ""),
            ),
          )
          .map((group) => {
            const allowedItems = group.items.filter(
              (item) =>
                isInternal ||
                SOON_MODULE_KEYS.has(item.moduleKey) ||
                isModuleAllowed(allowedByProduct, EASM_PRODUCT, item.moduleKey ?? ""),
            )
            return (
          <div key={group.title} className="space-y-2">
            <p
              className={cn(
                "px-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-opacity",
                open ? "opacity-100" : "sr-only",
              )}
            >
              {group.title}
            </p>
            <div className="space-y-1">
              {allowedItems
                .map((item) => {
                const Icon = item.icon
                // Active = this item is the most specific match (longest href that matches pathname).
                // Prevents e.g. /monitoring and /monitoring/emerging-risks both being active under Exposure Monitoring.
                const visibleItems = navGroups.flatMap((g) => g.items).filter(
                  (i) =>
                    isInternal ||
                    SOON_MODULE_KEYS.has(i.moduleKey) ||
                    isModuleAllowed(allowedByProduct, EASM_PRODUCT, i.moduleKey ?? ""),
                )
                const matchingItem = pathname
                  ? visibleItems
                      .filter(
                        (i) => pathname === i.href || (i.href !== "/" && pathname.startsWith(i.href + "/")),
                      )
                      .sort((a, b) => b.href.length - a.href.length)[0]
                  : undefined
                const isActive = matchingItem != null && item.href === matchingItem.href
                const isLocked = !isInternal && SOON_MODULE_KEYS.has(item.moduleKey)
                const buttonContent = (
                  <>
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className={cn("min-w-0 flex-1 truncate text-left transition-opacity", open ? "opacity-100" : "sr-only")}>
                      {item.label}
                    </span>
                    {isLocked && open && (
                      <span className="shrink-0 rounded-full border border-border/60 bg-muted/40 px-1.5 py-0 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                        Soon
                      </span>
                    )}
                    {item.badge && open && (
                      <Badge variant="destructive" className="ml-auto h-5 min-w-5 rounded-full px-1 text-xs">
                        {item.badge}
                      </Badge>
                    )}
                  </>
                )
                const buttonClass = cn(
                  "w-full gap-3 text-left text-sidebar-foreground",
                  open ? "justify-start" : "justify-center",
                  isActive && "bg-sidebar-accent text-sidebar-accent-foreground",
                  isLocked && "opacity-70 hover:opacity-70 hover:bg-transparent",
                  !isLocked && "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )
                if (isLocked) {
                  return (
                    <div key={item.href} title="Coming soon">
                      <Button variant={isActive ? "secondary" : "ghost"} className={buttonClass} disabled asChild={false}>
                        {buttonContent}
                      </Button>
                    </div>
                  )
                }
                return (
                  <Link key={item.href} href={item.href} onClick={onItemClick} prefetch={true}>
                    <Button variant={isActive ? "secondary" : "ghost"} className={buttonClass}>
                      {buttonContent}
                    </Button>
                  </Link>
                )
              })}
            </div>
          </div>
            )
          })}
      </nav>

      {/* Footer */}
      <div className={cn("border-t border-sidebar-border", open ? "p-4" : "p-2")}>
        <div className={cn(
          "flex items-center gap-3 rounded-lg bg-sidebar-accent",
          open ? "p-3" : "justify-center rounded-full p-1.5"
        )}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {userInitials}
          </div>
          <div className={cn("flex-1 overflow-hidden", open ? "opacity-100" : "sr-only")}>
            <p className="truncate text-sm font-medium text-sidebar-accent-foreground">{userRole}</p>
            <p className="truncate text-xs text-muted-foreground">{userEmail || userDisplayName}</p>
          </div>
        </div>
      </div>
    </>
  )
})

export const NavSidebar = memo(function NavSidebar() {
  const pathname = usePathname()
  const { open, toggle } = useSidebarState()
  const isMobile = useIsMobile()
  const [mobileOpen, setMobileOpen] = useState(false)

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
        <SheetContent side="left" className="w-64 p-0 bg-sidebar border-sidebar-border">
          <SidebarContent pathname={pathname} open={true} onItemClick={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>
    )
  }

  // On desktop, show fixed sidebar
  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-30 hidden md:flex h-screen flex-col border-r border-border bg-sidebar transition-[width] duration-200 ease-out",
        open ? "w-64" : "w-16",
      )}
    >
      <SidebarContent pathname={pathname} open={open} showToggle={true} onToggle={toggle} />
    </aside>
  )
})
