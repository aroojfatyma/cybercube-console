"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import {
  AlertTriangle,
  Bell,
  BookOpen,
  FileText,
  Key,
  Newspaper,
  PanelLeft,
  Plug,
  Radar,
  Shield,
  Settings,
  Sigma,
  Tag,
  Terminal,
  Bug,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useSidebarState } from "@/hooks/use-sidebar-state"

const navItems = [
  { label: "Threat Landscape", href: "/cubeintel", icon: Radar },
  { label: "Adversary Profiles", href: "/cubeintel/adversaries", icon: Shield },
  { label: "Adversary Claims", href: "/cubeintel/adversary-claims", icon: AlertTriangle },
  { label: "Indicators of Compromise", href: "/cubeintel/iocs", icon: Tag },
  { label: "CVE Intelligence", href: "/cubeintel/cve", icon: Bug },
  { label: "News Intelligence", href: "/cubeintel/news", icon: Newspaper },
  { label: "Rules Lab", href: "/cubeintel/rules-lab", icon: Terminal },
  { label: "Sigma Rules", href: "/cubeintel/sigma-rules", icon: Sigma },
  { label: "YARA Rules", href: "/cubeintel/yara-rules", icon: FileText },
  { label: "Notifications", href: "/cubeintel/notifications", icon: Bell },
  { label: "Integrations (TAXII / STIX)", href: "/cubeintel/integrations", icon: Plug },
  { label: "API Keys", href: "/cubeintel/api-keys", icon: Key },
  { label: "Global Settings", href: "/global-settings", icon: Settings },
  { label: "Help", href: "/cubeintel/help", icon: BookOpen },
]

export function CubeIntelSidebar() {
  const pathname = usePathname()
  const { open, toggle } = useSidebarState({ expandedWidth: "18rem", collapsedWidth: "4rem" })

  return (
    <aside
      className={cn(
        "cubeintel-sidebar print-hide fixed left-0 top-0 z-30 flex h-screen flex-col border-r border-border bg-sidebar transition-[width] duration-300",
        open ? "w-72" : "w-16",
      )}
    >
      <div className="relative flex h-[92px] items-center justify-center border-b border-sidebar-border px-6">
        <Button
          variant="ghost"
          size="icon"
          className="absolute right-3 top-3 h-8 w-8 text-sidebar-foreground"
          onClick={toggle}
          aria-label={open ? "Collapse sidebar" : "Expand sidebar"}
        >
          <PanelLeft className={cn("h-4 w-4 transition", open ? "" : "-scale-x-100")} />
        </Button>
        <div className={cn("text-center transition-opacity", open ? "opacity-100" : "sr-only")}>
          <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground">CyberCube</p>
          <p className="text-lg font-semibold text-sidebar-foreground">CubeIntel</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-4">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href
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
      </nav>
    </aside>
  )
}
