"use client"

import type React from "react"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { CubeVisionSidebar } from "@/components/cubevision-sidebar"
import { CubeVisionTopHeader } from "@/components/cubevision-top-header"
import { useAuth } from "@/contexts/auth-context"
import { CubeVisionUIProvider } from "@/hooks/use-cubevision-ui"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"
import { useActorRbac } from "@/hooks/use-actor-rbac"
import { useSubscriptionModuleAccess, hasPlatformAccess } from "@/hooks/use-subscription-module-access"

export default function CubeVisionLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const { isLoading: rbacLoading } = useActorRbac()
  const { canViewCubeVision } = usePlatformRbac()
  const { allowedByProduct, isLoading: accessLoading } = useSubscriptionModuleAccess()

  const hasCubeVisionAccess =
    canViewCubeVision && hasPlatformAccess(allowedByProduct, "CUBEVISION")

  useEffect(() => {
    if (authLoading || accessLoading || rbacLoading || !isAuthenticated) return
    if (!hasCubeVisionAccess) {
      router.replace("/")
    }
  }, [isAuthenticated, authLoading, accessLoading, rbacLoading, hasCubeVisionAccess, router])

  if (accessLoading || rbacLoading || (isAuthenticated && !hasCubeVisionAccess)) {
    return null
  }

  return (
    <CubeVisionUIProvider>
      <div className="flex min-h-screen">
        <CubeVisionSidebar />
        <div className="md:ml-64 flex-1 w-full">
          <CubeVisionTopHeader />
          <main className="p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </CubeVisionUIProvider>
  )
}
