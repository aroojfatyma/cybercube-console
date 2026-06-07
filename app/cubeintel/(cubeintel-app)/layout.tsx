"use client"

import type React from "react"
import { useEffect } from "react"
import { useRouter, usePathname } from "next/navigation"
import { CubeIntelSidebar } from "@/components/cubeintel-sidebar"
import { CubeIntelTopHeader } from "@/components/cubeintel-top-header"
import { useAuth } from "@/contexts/auth-context"
import { useSubscriptionModuleAccess, hasPlatformAccess } from "@/hooks/use-subscription-module-access"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"
import { useActorRbac } from "@/hooks/use-actor-rbac"

export default function CubeIntelClientLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const { isLoading: rbacLoading } = useActorRbac()
  const { canViewCubeIntel } = usePlatformRbac()
  const { allowedByProduct, isLoading: accessLoading } = useSubscriptionModuleAccess()

  const isNewsRoute = typeof pathname === "string" && pathname.startsWith("/cubeintel/news")

  const hasCubeIntelAccess =
    canViewCubeIntel && hasPlatformAccess(allowedByProduct, "CUBEINTEL")

  // Skip redirect for news routes so feed and article pages can load without subscription gate.
  useEffect(() => {
    if (isNewsRoute || authLoading || accessLoading || rbacLoading || !isAuthenticated) return
    if (!hasCubeIntelAccess) {
      router.replace("/")
    }
  }, [isNewsRoute, isAuthenticated, authLoading, accessLoading, rbacLoading, hasCubeIntelAccess, router])

  const blockRender =
    !isNewsRoute &&
    (accessLoading || rbacLoading || (isAuthenticated && !hasCubeIntelAccess))

  if (blockRender) {
    return null
  }

  return (
    <div className="flex min-h-screen">
      <CubeIntelSidebar />
      <div className="md:ml-64 flex-1 w-full print-reset">
        <CubeIntelTopHeader />
        <main className="space-y-4 sm:space-y-6 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  )
}
