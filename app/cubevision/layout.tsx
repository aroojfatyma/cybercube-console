"use client"

import type React from "react"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { CubeVisionSidebar } from "@/components/cubevision-sidebar"
import { CubeVisionTopHeader } from "@/components/cubevision-top-header"
import { useAuth } from "@/contexts/auth-context"
import { CubeVisionUIProvider } from "@/hooks/use-cubevision-ui"
import { usePermissions } from "@/hooks/use-permissions"
import { useSubscriptionModuleAccess, hasPlatformAccess } from "@/hooks/use-subscription-module-access"

export default function CubeVisionLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const { isInternal } = usePermissions()
  const { allowedByProduct, isLoading: accessLoading } = useSubscriptionModuleAccess()

  useEffect(() => {
    if (authLoading || accessLoading || !isAuthenticated || isInternal) return
    if (!hasPlatformAccess(allowedByProduct, "CUBEVISION")) {
      router.replace("/")
    }
  }, [isAuthenticated, authLoading, accessLoading, isInternal, allowedByProduct, router])

  if (!isInternal && (accessLoading || (isAuthenticated && !hasPlatformAccess(allowedByProduct, "CUBEVISION")))) {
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
