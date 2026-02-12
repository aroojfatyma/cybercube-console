"use client"

import type React from "react"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { CubeIntelSidebar } from "@/components/cubeintel-sidebar"
import { CubeIntelTopHeader } from "@/components/cubeintel-top-header"
import { useAuth } from "@/contexts/auth-context"
import { useSubscriptionModuleAccess, hasPlatformAccess } from "@/hooks/use-subscription-module-access"

export default function CubeIntelLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const { allowedByProduct, isLoading: accessLoading } = useSubscriptionModuleAccess()

  useEffect(() => {
    if (authLoading || accessLoading || !isAuthenticated) return
    if (!hasPlatformAccess(allowedByProduct, "CUBEINTEL")) {
      router.replace("/")
    }
  }, [isAuthenticated, authLoading, accessLoading, allowedByProduct, router])

  if (accessLoading || (isAuthenticated && !hasPlatformAccess(allowedByProduct, "CUBEINTEL"))) {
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
