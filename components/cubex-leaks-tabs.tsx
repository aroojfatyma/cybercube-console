"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

const leaksTabs = [
  { label: "Infostealer", href: "/cubex/leaks" },
  { label: "Breached Credentials", href: "/cubex/leaks/breached-credentials" },
  { label: "Card Leaks", href: "/cubex/leaks/card-leaks" },
]

export function CubeXLeaksTabs() {
  const pathname = usePathname()

  return (
    <div className="flex flex-wrap items-center gap-2">
      {leaksTabs.map((tab) => {
        const isActive = pathname === tab.href
        return (
          <Link key={tab.href} href={tab.href}>
            <Button
              variant={isActive ? "secondary" : "ghost"}
              className={cn(
                "rounded-full px-4",
                isActive && "bg-primary/15 text-primary hover:bg-primary/20",
              )}
            >
              {tab.label}
            </Button>
          </Link>
        )
      })}
    </div>
  )
}
