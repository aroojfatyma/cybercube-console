"use client"

import type React from "react"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { CubeXSidebar } from "@/components/cubex-sidebar"
import { CubeXTopHeader } from "@/components/cubex-top-header"
import { ThreatHubUIProvider } from "@/hooks/use-threat-hub-ui"
import { useSidebarState } from "@/hooks/use-sidebar-state"
import { useSubscriptionModuleAccess, hasPlatformAccess } from "@/hooks/use-subscription-module-access"
import { useCubeXRbac } from "@/hooks/use-cubex-rbac"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { useAuth } from "@/contexts/auth-context"
import { withClientSubscriptionQuery } from "@/lib/client-subscription-query"

export default function CubeXClientLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { open } = useSidebarState()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const { canViewCubeX, isLoading: rbacLoading } = useCubeXRbac()
  const { allowedByProduct, isLoading: accessLoading, hasResolvedAccess } = useSubscriptionModuleAccess()

  const hasCubeXAccess =
    canViewCubeX && hasPlatformAccess(allowedByProduct, "DRP")

  useEffect(() => {
    if (authLoading || accessLoading || rbacLoading || !isAuthenticated) return
    if (!hasCubeXAccess) {
      router.replace("/")
    }
  }, [authLoading, accessLoading, rbacLoading, hasCubeXAccess, isAuthenticated, router])

  // Fetch organizations when navigating to cubex route if not already present
  useEffect(() => {
    // Don't fetch if user is not authenticated yet
    if (authLoading || !isAuthenticated) {
      return
    }

    const fetchOrganizationsIfNeeded = async () => {
      // Check if organizations already exist in localStorage
      if (typeof window !== 'undefined') {
        const existingOrgs = localStorage.getItem('cybercube_organizations')
        if (existingOrgs) {
          try {
            const parsed = JSON.parse(existingOrgs)
            if (Array.isArray(parsed) && parsed.length > 0) {
              // Organizations already exist, no need to fetch
              return
            }
          } catch (error) {
            // Invalid data, fetch fresh
          }
        }
      }

      // Fetch organizations if not present (scoped to active subscription for multi-sub clients)
      try {
        const orgResponse = await apiClient.get<any[]>(withClientSubscriptionQuery("/organizations"))
        if (!orgResponse.error && orgResponse.data) {
          const organizations = extractArrayData(orgResponse)
          
          // Save organizations to localStorage in cubex-compatible format
          if (organizations.length > 0 && typeof window !== 'undefined') {
            localStorage.setItem('cybercube_organizations', JSON.stringify(organizations))
          }
        }
      } catch (orgError) {
        console.warn('Failed to fetch organizations on cubex route:', orgError)
        // Don't block navigation if organization fetch fails
      }
    }

    fetchOrganizationsIfNeeded()
  }, [isAuthenticated, authLoading])

  const waitingForInitialAccess = accessLoading && !hasResolvedAccess
  if (rbacLoading || waitingForInitialAccess) {
    return null
  }

  if (isAuthenticated && !accessLoading && !hasCubeXAccess) {
    return null
  }

  return (
    <ThreatHubUIProvider>
      <div className="flex min-h-screen">
        <CubeXSidebar />
        <div
          className={
            open
              ? "min-w-0 flex-1 md:ml-64 md:w-[calc(100%-16rem)]"
              : "min-w-0 flex-1 md:ml-16 md:w-[calc(100%-4rem)]"
          }
        >
          <CubeXTopHeader />
          <main className="p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </ThreatHubUIProvider>
  )
}
