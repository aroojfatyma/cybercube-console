"use client"

import type React from "react"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { CubeIntelSidebar } from "@/components/cubeintel-sidebar"
import { CubeIntelTopHeader } from "@/components/cubeintel-top-header"
import { useAuth } from "@/contexts/auth-context"
import { useSubscriptionModuleAccess, hasPlatformAccess } from "@/hooks/use-subscription-module-access"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"
import { useActorRbac } from "@/hooks/use-actor-rbac"

export default function CubeIntelClientLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const { isLoading: rbacLoading, isClientUser } = useActorRbac()
  const { canViewCubeIntel } = usePlatformRbac()
  const { allowedByProduct, isLoading: accessLoading } = useSubscriptionModuleAccess()

  const hasSubscriptionAccess = hasPlatformAccess(allowedByProduct, "CUBEINTEL")
  const hasCubeIntelAccess = isClientUser
    ? hasSubscriptionAccess
    : canViewCubeIntel && hasSubscriptionAccess

  useEffect(() => {
    if (authLoading || accessLoading || rbacLoading || !isAuthenticated) return
    if (!hasCubeIntelAccess) {
      router.replace("/")
    }
  }, [isAuthenticated, authLoading, accessLoading, rbacLoading, hasCubeIntelAccess, router])

  const blockRender = accessLoading || rbacLoading || (isAuthenticated && !hasCubeIntelAccess)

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
