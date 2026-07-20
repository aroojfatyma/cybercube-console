"use client"

import type React from "react"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { apiClient } from "@/lib/api-client"
import { extractArrayData } from "@/lib/api-utils"
import { useAuth } from "@/contexts/auth-context"
import { useSubscriptionModuleAccess, hasPlatformAccess } from "@/hooks/use-subscription-module-access"
import { usePlatformRbac } from "@/hooks/use-platform-rbac"
import { useActorRbac } from "@/hooks/use-actor-rbac"
import { withClientSubscriptionQuery } from "@/lib/client-subscription-query"
import { NavSidebar } from "@/components/nav-sidebar"

export default function CubeSightClientLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const { isLoading: rbacLoading } = useActorRbac()
  const { canViewCubeSight, canAccessModule } = usePlatformRbac()
  const { allowedByProduct, isLoading: accessLoading, hasResolvedAccess } = useSubscriptionModuleAccess()

  const canAccessVendorRisk = canAccessModule("EASM", "vendor_risk", allowedByProduct)
  const hasCubeSightAccess =
    (canViewCubeSight && hasPlatformAccess(allowedByProduct, "EASM")) || canAccessVendorRisk

  useEffect(() => {
    if (authLoading || accessLoading || rbacLoading || !isAuthenticated) return
    if (!hasCubeSightAccess) {
      router.replace("/")
    }
  }, [isAuthenticated, authLoading, accessLoading, rbacLoading, hasCubeSightAccess, router])

  // Fetch organizations when navigating to cubesight route if not already present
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
        console.warn('Failed to fetch organizations on cubesight route:', orgError)
        // Don't block navigation if organization fetch fails
      }
    }

    fetchOrganizationsIfNeeded()
  }, [isAuthenticated, authLoading])

  // Block only on the first module-access resolve. Asset loading must not hide the shell.
  const waitingForInitialAccess = accessLoading && !hasResolvedAccess
  if (rbacLoading || waitingForInitialAccess) {
    return null
  }

  if (isAuthenticated && !accessLoading && !hasCubeSightAccess) {
    return null
  }

  // Persist sidebar across CubeSight navigations (same pattern as CubeX/CubeIntel).
  return (
    <div className="flex min-h-screen w-full">
      <NavSidebar />
      <div className="min-h-screen min-w-0 flex-1 md:ml-[var(--sidebar-offset,16rem)] md:w-[calc(100%-var(--sidebar-offset,16rem))] transition-[margin,width] duration-200 ease-out">
        {children}
      </div>
    </div>
  )
}
