"use client"

import { memo, useMemo } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Eye, Shield, Database, Lock } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { usePermissions } from "@/hooks/use-permissions"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"
import { useSubscriptionModuleAccess, hasPlatformAccess, type PlatformKey } from "@/hooks/use-subscription-module-access"

const platforms: Array<{
  label: string
  href: string
  icon: typeof Eye
  platformKey?: PlatformKey
  match: (path: string) => boolean
  disabled?: boolean
}> = [
  { label: "CubeSight", href: "/cubesight", icon: Eye, platformKey: "EASM", match: (path: string) => path.startsWith("/cubesight") },
  { label: "CubeX", href: "/cubex", icon: Shield, platformKey: "DRP", match: (path: string) => path.startsWith("/cubex") },
  { label: "CubeIntel", href: "/cubeintel", icon: Database, platformKey: "CUBEINTEL", match: (path: string) => path.startsWith("/cubeintel") },
]

export const PlatformSwitcher = memo(function PlatformSwitcher() {
  const pathname = usePathname()
  const { isInternal } = usePermissions()
  const { canAccessPlatform } = usePlatformRbac()
  const { allowedByProduct } = useSubscriptionModuleAccess()

  const platformItems = useMemo(() => {
    return platforms.map((platform) => {
      let hasAccess = true
      if (platform.platformKey) {
        if (platform.platformKey === "DRP") {
          // CubeX: subscription gate only until CubeX RBAC is wired in the UI
          hasAccess = isInternal || hasPlatformAccess(allowedByProduct, platform.platformKey)
        } else {
          hasAccess =
            canAccessPlatform(platform.platformKey) &&
            hasPlatformAccess(allowedByProduct, platform.platformKey)
        }
      }
      return {
        ...platform,
        isActive: platform.match(pathname),
        isLocked: !platform.disabled && !hasAccess,
      }
    })
  }, [pathname, isInternal, canAccessPlatform, allowedByProduct])

  return (
    <nav className="hidden items-center rounded-full border border-border/70 bg-muted/30 p-1 md:flex">
      {platformItems.map((platform) => {
        const Icon = platform.icon
        const isActive = platform.isActive
        if (platform.disabled) {
          return (
            <Tooltip key={platform.label}>
              <TooltipTrigger asChild>
                <span
                  className="flex min-w-[96px] cursor-default items-center justify-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground opacity-60"
                  aria-label={`${platform.label} (coming soon)`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {platform.label}
                </span>
              </TooltipTrigger>
              <TooltipContent>
                <p>Coming soon</p>
              </TooltipContent>
            </Tooltip>
          )
        }
        if (platform.isLocked) {
          return (
            <Tooltip key={platform.label}>
              <TooltipTrigger asChild>
                <span
                  className="flex min-w-[96px] cursor-default items-center justify-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground opacity-60 pointer-events-auto"
                  aria-label={`${platform.label} (not in subscription)`}
                >
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  {platform.label}
                </span>
              </TooltipTrigger>
              <TooltipContent>
                <p>Not part of your subscription</p>
              </TooltipContent>
            </Tooltip>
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
