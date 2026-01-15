"use client"

import { memo, useMemo } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Eye, Shield, Database, Sparkles } from "lucide-react"

const platforms = [
  { label: "CubeSight", href: "/cubesight", icon: Eye, match: (path: string) => path.startsWith("/cubesight") },
  { label: "CubeX", href: "/cubex", icon: Shield, match: (path: string) => path.startsWith("/cubex") },
  { label: "CubeIntel", href: "/cubeintel", icon: Database, match: (path: string) => path.startsWith("/cubeintel") },
  { label: "CubeVISION", href: "/cubevision", icon: Sparkles, match: () => false, disabled: true },
]

export const PlatformSwitcher = memo(function PlatformSwitcher() {
  const pathname = usePathname()

  const platformItems = useMemo(
    () =>
      platforms.map((platform) => ({
        ...platform,
        isActive: platform.match(pathname),
      })),
    [pathname],
  )

  return (
    <nav className="hidden items-center rounded-full border border-border/70 bg-muted/30 p-1 md:flex">
      {platformItems.map((platform) => {
        const Icon = platform.icon
        const isActive = platform.isActive
        if (platform.disabled) {
          return (
            <span
              key={platform.label}
              className="flex min-w-[96px] items-center justify-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground opacity-60"
            >
              <Icon className="h-3.5 w-3.5" />
              {platform.label}
            </span>
          )
        }
        return (
          <Button
            key={platform.label}
            asChild
            variant={isActive ? "secondary" : "ghost"}
            size="sm"
            className="min-w-[96px] rounded-full text-[11px] font-semibold uppercase tracking-wide"
          >
            <Link href={platform.href} prefetch={true} className="flex items-center justify-center gap-2">
              <Icon className="h-3.5 w-3.5" />
              {platform.label}
            </Link>
          </Button>
        )
      })}
    </nav>
  )
})
