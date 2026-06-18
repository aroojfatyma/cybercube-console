"use client"

import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { useTheme } from "next-themes"
import { cn } from "@/lib/utils"
import { useMemo } from "react"
import {
  AlertTriangle,
  Newspaper,
  PanelLeft,
  Plug,
  BarChart3,
  Shield,
  Target,
  Users,
  FlaskConical,
  Search,
  KeyRound,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useSidebarState } from "@/hooks/use-sidebar-state"
import { useAuth } from "@/contexts/auth-context"
import { isCubeIntelEditorialModule } from "@/lib/cubeintel-rbac"
import { useCubeIntelRbac } from "@/hooks/use-cubeintel-rbac"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"
import { useSubscriptionModuleAccess } from "@/hooks/use-subscription-module-access"

type SidebarUser = {
  first_name?: string
  last_name?: string
  username?: string
  email?: string
  role?: string
}

// Utility function to calculate user initials
function getUserInitials(user: SidebarUser | null): string {
  if (!user) return "U"
  
  // Try first_name and last_name first (may exist in stored user data even if not in type)
  const firstName = user.first_name
  const lastName = user.last_name
  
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

const CUBEINTEL_PRODUCT = "CUBEINTEL" as const

const navGroups = [
  {
    title: "Intelligence",
    items: [
      { icon: BarChart3, label: "Threat Landscape", href: "/cubeintel/threat-landscape", moduleKey: "threat_landscape" },
      { icon: Users, label: "Adversary Profiles", href: "/cubeintel/adversaries", moduleKey: "adversary_profiles" },
      { icon: Target, label: "Adversary Claims", href: "/cubeintel/adversary-claims", moduleKey: "adversary_claims" },
      { icon: Shield, label: "IOCs", href: "/cubeintel/iocs", moduleKey: "iocs" },
      { icon: Search, label: "Dark Web Search", href: "/cubeintel/dark-web-search", moduleKey: "dark_web_search" },
    ],
  },
  {
    title: "Resources",
    items: [
      { icon: AlertTriangle, label: "CVE Intelligence", href: "/cubeintel/cve", moduleKey: "cve_intelligence" },
      { icon: Newspaper, label: "News Intelligence", href: "/cubeintel/news", moduleKey: "news_intelligence" },
      { icon: FlaskConical, label: "Rules Lab", href: "/cubeintel/rules-lab", moduleKey: "rules_lab" },
    ],
  },
  {
    title: "Settings",
    items: [
      { icon: KeyRound, label: "API Keys", href: "/global-settings/integrations?integration=taxii", productOnly: true },
      { icon: Plug, label: "Integrations", href: "/cubeintel/integrations", moduleKey: "integrations" },
    ],
  },
]

export function CubeIntelSidebar() {
  const pathname = usePathname()
  const { open, toggle } = useSidebarState()
  const { user } = useAuth()
  const { theme } = useTheme()
  const { canAccessPlatform, canAccessModule } = usePlatformRbac()
  const { canViewEditorial, canManageApiKeys } = useCubeIntelRbac()
  const { allowedByProduct } = useSubscriptionModuleAccess()
  
  const userInitials = useMemo(() => getUserInitials(user), [user])
  const userDisplayName = useMemo(() => {
    if (!user) return "User"
    const firstName = user.first_name
    const lastName = user.last_name
    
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
    <aside
      className={cn(
        "fixed left-0 top-0 z-30 flex h-screen flex-col border-r border-border bg-sidebar transition-[width] duration-300",
        open ? "w-64" : "w-16",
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

      <nav className="flex-1 space-y-6 overflow-y-auto p-4 scrollbar-no-arrows">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-2">
            <p
              className={cn(
                "px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-opacity",
                open ? "opacity-100" : "sr-only",
              )}
            >
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items
                .filter((item) => {
                  if (!canAccessPlatform(CUBEINTEL_PRODUCT)) return false
                  if ("productOnly" in item && item.productOnly) {
                    return canManageApiKeys
                  }
                  const moduleKey = item.moduleKey ?? ""
                  if (isCubeIntelEditorialModule(moduleKey) && !canViewEditorial) {
                    return false
                  }
                  return canAccessModule(CUBEINTEL_PRODUCT, moduleKey, allowedByProduct)
                })
                .map((item) => {
                const Icon = item.icon
                const isActive = pathname === item.href || (pathname === "/cubeintel" && item.href === "/cubeintel") || (item.href !== "/cubeintel" && pathname.startsWith(item.href + "/"))
                return (
                  <Link key={item.href} href={item.href}>
                    <Button
                      variant={isActive ? "secondary" : "ghost"}
                      className={cn(
                        "w-full gap-3 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                        open ? "justify-start" : "justify-center",
                        isActive && "bg-sidebar-accent text-sidebar-accent-foreground",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      <span className={cn("transition-opacity", open ? "opacity-100" : "sr-only")}>{item.label}</span>
                    </Button>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className={cn("border-t border-sidebar-border", open ? "p-4" : "p-2")}>
        <div className={cn(
          "flex items-center gap-3 rounded-lg bg-sidebar-accent",
          open ? "p-3" : "justify-center rounded-full p-1.5"
        )}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground" suppressHydrationWarning>
            {userInitials}
          </div>
          <div className={cn("flex-1 overflow-hidden", open ? "opacity-100" : "sr-only")}>
            <p className="truncate text-sm font-medium text-sidebar-accent-foreground" suppressHydrationWarning>{userRole}</p>
            <p className="truncate text-xs text-muted-foreground" suppressHydrationWarning>{userEmail || userDisplayName}</p>
          </div>
        </div>
      </div>
    </aside>
  )
}
