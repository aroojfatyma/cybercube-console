"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import {
  AlertTriangle,
  FileText,
  FileSearch,
  Key,
  LayoutDashboard,
  Layers,
  MessageSquareWarning,
  PanelLeft,
  Tag,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useSidebarState } from "@/hooks/use-sidebar-state"

const navGroups = [
  {
    title: "Dashboards",
    items: [
      { icon: LayoutDashboard, label: "Dashboard", href: "/cubex" },
      { icon: AlertTriangle, label: "Threats Hub", href: "/cubex/threats-hub" },
    ],
  },
  {
    title: "Workspace",
    items: [
      { icon: Layers, label: "Workspace", href: "/cubex/workspace" },
      { icon: Key, label: "Leaks", href: "/cubex/leaks" },
      { icon: FileSearch, label: "On-Demand Analysis", href: "/cubex/on-demand-analysis" },
      { icon: MessageSquareWarning, label: "Sentiment Analysis", href: "/cubex/sentiment" },
    ],
  },
  {
    title: "Tools",
    items: [
      { icon: Tag, label: "Identifiers", href: "/cubex/identifiers" },
      { icon: FileText, label: "Generate Reports", href: "/cubex/reports" },
    ],
  },
]

export function CubeXSidebar() {
  const pathname = usePathname()
  const { open, toggle } = useSidebarState()

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-30 flex h-screen flex-col border-r border-border bg-sidebar transition-[width] duration-300",
        open ? "w-64" : "w-16",
      )}
    >
      <div className="relative flex h-[92px] items-center justify-center border-b border-sidebar-border px-4">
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
          <p className="text-lg font-semibold text-sidebar-foreground">CubeX</p>
        </div>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto p-4">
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
              {group.items.map((item) => {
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
                      {item.badge && open && (
                        <Badge variant="outline" className="ml-auto h-5 min-w-5 rounded-full px-2 text-[10px]">
                          {item.badge}
                        </Badge>
                      )}
                    </Button>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  )
}
