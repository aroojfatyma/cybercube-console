"use client"

import { Shield, Search, Globe2, Lock, LayoutGrid, Settings } from "lucide-react"
import Link from "next/link"

export function DashboardSidebar() {
  const menuItems = [
    { icon: LayoutGrid, active: true, href: "/cubesight" },
    { icon: Shield, active: false, href: "/cubesight" },
    { icon: Search, active: false, href: "/cubesight" },
    { icon: Globe2, active: false, href: "/cubesight" },
    { icon: Lock, active: false, href: "/cubesight" },
    { icon: Settings, active: false, href: "/cubesight" },
  ]

  return (
    <div className="flex flex-row items-center justify-between gap-2 overflow-x-auto pb-2 lg:flex-col lg:items-center lg:justify-start lg:gap-6 lg:pb-0 lg:pt-10 no-scrollbar">
      {menuItems.map((item, index) => (
        <Link
          key={index}
          href={item.href}
          className={`group relative flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-300 ${
            item.active
              ? "bg-primary/10 text-primary shadow-inner dark:bg-primary/20"
              : "text-muted-foreground hover:bg-secondary hover:text-foreground hover:-translate-y-0.5"
          }`}
        >
          <item.icon
            className={`h-6 w-6 transition-all duration-300 ${item.active ? "scale-110" : "group-hover:scale-105"}`}
          />
          {item.active && (
            <span className="absolute -right-3 top-1/2 hidden h-8 w-1 -translate-y-1/2 rounded-l-full bg-primary lg:block animate-fade-in" />
          )}
          {item.active && (
            <span className="absolute bottom-[-6px] left-1/2 h-1 w-6 -translate-x-1/2 rounded-t-full bg-primary lg:hidden animate-fade-in" />
          )}
        </Link>
      ))}
    </div>
  )
}
